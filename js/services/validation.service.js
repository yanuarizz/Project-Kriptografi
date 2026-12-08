import { generateSecureId } from "../utils/crypto-random.js";
import { readStore, updateStore } from "../utils/prototype-store.js";
import { resolveExpiredTransfersInStore } from "../utils/store-helpers.js";

export const RESULT_CODES = {
    VALID: "VALID",
    EXPIRED: "EXPIRED",
    INVALID_SIGNATURE: "INVALID_SIGNATURE",
    INVALID_CREDENTIAL: "INVALID_CREDENTIAL",
    ALREADY_USED: "ALREADY_USED",
    REVOKED: "REVOKED",
    TRANSFER_PENDING: "TRANSFER_PENDING",
    NOT_FOUND: "NOT_FOUND",
    MALFORMED_QR: "MALFORMED_QR",
    UNAUTHORIZED: "UNAUTHORIZED"
};

/**
 * Deterministic validation failure priority order:
 * 1. MALFORMED_QR         - Invalid JSON or missing required credential fields
 * 2. UNAUTHORIZED (staff) - Caller is not an authenticated staff user
 * 3. NOT_FOUND            - Referenced ticketId or eventId does not exist
 * 4. INVALID_SIGNATURE    - Simulated signature verification returned false
 * 5. INVALID_CREDENTIAL   - Credential missing from store or payload fields tampered
 * 6. ALREADY_USED         - Ticket is already redeemed (replay protection)
 * 7. REVOKED              - Credential was revoked/superseded or ownership changed
 * 8. TRANSFER_PENDING     - Ticket is currently locked in a pending transfer
 * 9. EXPIRED              - Current timestamp >= credential expiresAt
 * 10. UNAUTHORIZED (event)- Event authorization check failed (when configured)
 */
export const VALIDATION_PRIORITY_ORDER = [
    RESULT_CODES.MALFORMED_QR,
    RESULT_CODES.NOT_FOUND,
    RESULT_CODES.INVALID_SIGNATURE,
    RESULT_CODES.INVALID_CREDENTIAL,
    RESULT_CODES.ALREADY_USED,
    RESULT_CODES.REVOKED,
    RESULT_CODES.TRANSFER_PENDING,
    RESULT_CODES.EXPIRED,
    RESULT_CODES.UNAUTHORIZED
];

const REQUIRED_CREDENTIAL_FIELDS = [
    "credentialId",
    "ticketId",
    "eventId",
    "holderId",
    "ownershipVersion",
    "issuedAt",
    "expiresAt",
    "nonce"
];

export function parsePresentedCredential(rawInput) {
    if (rawInput === null || rawInput === undefined) {
        return { ok: false, error: "Credential payload is empty." };
    }

    let parsed = rawInput;
    if (typeof rawInput === "string") {
        const trimmed = rawInput.trim();
        if (!trimmed) {
            return { ok: false, error: "Credential payload is empty." };
        }
        try {
            parsed = JSON.parse(trimmed);
        } catch {
            return { ok: false, error: "Credential payload is not valid JSON." };
        }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "Credential payload must be a structured object." };
    }

    for (const field of REQUIRED_CREDENTIAL_FIELDS) {
        const val = parsed[field];
        if (field === "ownershipVersion") {
            if (typeof val !== "number" || !Number.isInteger(val) || val < 1) {
                return { ok: false, error: "Credential ownershipVersion is missing or invalid." };
            }
        } else if (typeof val !== "string" || !val.trim()) {
            return { ok: false, error: `Credential field "${field}" is missing or invalid.` };
        }
    }

    return { ok: true, credential: parsed };
}

function buildResult({
    code,
    decision,
    tone,
    title,
    explanation,
    ticket = null,
    event = null,
    holder = null,
    validatedAt,
    isSimulatedSignature = false
}) {
    return {
        code,
        decision,
        tone,
        title,
        explanation,
        isSimulatedSignature,
        ticket: ticket
            ? {
                id: ticket.id,
                status: ticket.status,
                ownerId: ticket.ownerId,
                ownershipVersion: ticket.ownershipVersion
            }
            : null,
        event: event
            ? {
                id: event.id,
                title: event.title,
                venue: event.venue,
                startsAt: event.startsAt
            }
            : null,
        holder: holder
            ? {
                id: holder.id,
                displayName: holder.displayName,
                email: holder.email
            }
            : null,
        validatedAt
    };
}

function appendScanRecord(store, { ticketId, eventId, staffId, result }) {
    if (!Array.isArray(store.scanHistory)) {
        store.scanHistory = [];
    }
    store.scanHistory.push({
        id: generateSecureId("scn"),
        ticketId: ticketId || null,
        eventId: eventId || null,
        staffId: staffId || null,
        outcome: result.code,
        decision: result.decision,
        reason: result.explanation,
        scannedAt: result.validatedAt
    });
}

/**
 * Centralized validation engine.
 * Can operate against either a live store clone (persisted) or an isolated in-memory fixture store.
 */
export function validateCredentialInStore(store, rawInput, context = {}) {
    const nowMs = typeof context.nowMs === "number" ? context.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const staffId = context.staffId || null;
    const mutateOnValid = context.mutateOnValid !== false;
    const recordScan = context.recordScan === true;

    resolveExpiredTransfersInStore(store, nowMs);

    const finalize = (res, ticket = null, event = null) => {
        if (recordScan) {
            appendScanRecord(store, {
                ticketId: ticket ? ticket.id : (res.ticket?.id || null),
                eventId: event ? event.id : (res.event?.id || null),
                staffId,
                result: res
            });
        }
        return res;
    };

    // 1. Format & required fields
    const parsedRes = parsePresentedCredential(rawInput);
    if (!parsedRes.ok) {
        return finalize(
            buildResult({
                code: RESULT_CODES.MALFORMED_QR,
                decision: "Admission Denied",
                tone: "danger",
                title: "MALFORMED QR",
                explanation: parsedRes.error,
                validatedAt: nowIso
            })
        );
    }
    const presented = parsedRes.credential;

    // Staff authorization check when staffId is provided
    if (staffId) {
        const staffUser = Array.isArray(store.users)
            ? store.users.find((u) => u.id === staffId)
            : null;
        if (!staffUser || staffUser.role !== "staff") {
            return finalize(
                buildResult({
                    code: RESULT_CODES.UNAUTHORIZED,
                    decision: "Admission Denied",
                    tone: "danger",
                    title: "UNAUTHORIZED",
                    explanation: "Only authenticated staff accounts can perform admission validation.",
                    validatedAt: nowIso
                })
            );
        }
    }

    // 2. Ticket and event existence
    const ticket = Array.isArray(store.tickets)
        ? store.tickets.find((t) => t.id === presented.ticketId)
        : null;
    if (!ticket) {
        return finalize(
            buildResult({
                code: RESULT_CODES.NOT_FOUND,
                decision: "Admission Denied",
                tone: "danger",
                title: "NOT FOUND",
                explanation: "Ticket identifier does not exist.",
                validatedAt: nowIso
            })
        );
    }

    const event = Array.isArray(store.events)
        ? store.events.find((e) => e.id === ticket.eventId) || null
        : null;
    const holder = ticket.ownerId && Array.isArray(store.users)
        ? store.users.find((u) => u.id === ticket.ownerId) || null
        : null;

    if (!event || presented.eventId !== ticket.eventId) {
        return finalize(
            buildResult({
                code: RESULT_CODES.INVALID_CREDENTIAL,
                decision: "Admission Denied",
                tone: "danger",
                title: "INVALID CREDENTIAL",
                explanation: "Credential event association does not match the ticket record.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 3. Simulated cryptographic signature verification hook
    const signatureCheckPasses =
        context.simulateSignatureValid !== false &&
        presented.simulatedSignatureValid !== false;
    if (!signatureCheckPasses) {
        return finalize(
            buildResult({
                code: RESULT_CODES.INVALID_SIGNATURE,
                decision: "Admission Denied",
                tone: "danger",
                title: "INVALID SIGNATURE (SIMULATED)",
                explanation: "Simulated signature verification failed. Real Ed25519 verification requires backend integration.",
                ticket,
                event,
                holder,
                validatedAt: nowIso,
                isSimulatedSignature: true
            }),
            ticket,
            event
        );
    }

    // 4. Authoritative prototype credential record consistency
    const storedCred = Array.isArray(store.qrCredentials)
        ? store.qrCredentials.find(
            (c) => c.id === presented.credentialId || c.credentialId === presented.credentialId
        )
        : null;

    const storedHolderId = storedCred ? (storedCred.holderId || storedCred.ownerId) : null;
    const matchesStoredRecord =
        storedCred &&
        storedCred.ticketId === presented.ticketId &&
        storedCred.eventId === presented.eventId &&
        storedHolderId === presented.holderId &&
        Number(storedCred.ownershipVersion) === Number(presented.ownershipVersion) &&
        storedCred.issuedAt === presented.issuedAt &&
        storedCred.expiresAt === presented.expiresAt &&
        storedCred.nonce === presented.nonce;

    if (!matchesStoredRecord) {
        return finalize(
            buildResult({
                code: RESULT_CODES.INVALID_CREDENTIAL,
                decision: "Admission Denied",
                tone: "danger",
                title: "INVALID CREDENTIAL",
                explanation: "Presented credential does not match any stored prototype credential record.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 5. Already redeemed check (must run before revoked check so replayed consumed credentials return ALREADY_USED)
    if (ticket.status === "used") {
        return finalize(
            buildResult({
                code: RESULT_CODES.ALREADY_USED,
                decision: "Admission Denied",
                tone: "danger",
                title: "ALREADY USED",
                explanation: "This ticket has previously been redeemed.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 6. Revoked or ownership mismatch check
    const ownershipMismatch =
        !ticket.ownerId ||
        presented.holderId !== ticket.ownerId ||
        Number(presented.ownershipVersion) !== Number(ticket.ownershipVersion);

    if (storedCred.revokedAt || ownershipMismatch) {
        const reason = ownershipMismatch
            ? "The previous holder's credential is no longer authorized."
            : "This credential was revoked or superseded by a newer credential.";
        return finalize(
            buildResult({
                code: RESULT_CODES.REVOKED,
                decision: "Admission Denied",
                tone: "danger",
                title: "REVOKED",
                explanation: reason,
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 7. Pending transfer lock
    if (ticket.status === "transfer_pending") {
        return finalize(
            buildResult({
                code: RESULT_CODES.TRANSFER_PENDING,
                decision: "Admission Denied",
                tone: "warning",
                title: "TRANSFER PENDING",
                explanation: "Admission is blocked during a pending ownership transfer.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 8. Expiration check (timestamp-based)
    const expiresAtMs = new Date(presented.expiresAt).getTime();
    if (Number.isNaN(expiresAtMs) || nowMs >= expiresAtMs) {
        return finalize(
            buildResult({
                code: RESULT_CODES.EXPIRED,
                decision: "Admission Denied",
                tone: "warning",
                title: "EXPIRED",
                explanation: "QR credential has exceeded its 30-second validity period.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 9. Active status check
    if (ticket.status !== "active") {
        return finalize(
            buildResult({
                code: RESULT_CODES.INVALID_CREDENTIAL,
                decision: "Admission Denied",
                tone: "danger",
                title: "INVALID CREDENTIAL",
                explanation: `Ticket status "${ticket.status}" is not eligible for admission.`,
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 10. Event / staff authorization context check
    if (event.status !== "published") {
        return finalize(
            buildResult({
                code: RESULT_CODES.UNAUTHORIZED,
                decision: "Admission Denied",
                tone: "danger",
                title: "UNAUTHORIZED",
                explanation: "This event is not published for admission.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    if (Array.isArray(context.allowedEventIds) && !context.allowedEventIds.includes(event.id)) {
        return finalize(
            buildResult({
                code: RESULT_CODES.UNAUTHORIZED,
                decision: "Admission Denied",
                tone: "danger",
                title: "UNAUTHORIZED",
                explanation: "Staff account is not authorized to validate tickets for this event.",
                ticket,
                event,
                holder,
                validatedAt: nowIso
            }),
            ticket,
            event
        );
    }

    // 11. Admission Granted
    if (mutateOnValid) {
        ticket.status = "used";
        ticket.usedAt = nowIso;
        storedCred.revokedAt = nowIso;
        storedCred.revokedReason = "consumed";
    }

    return finalize(
        buildResult({
            code: RESULT_CODES.VALID,
            decision: "Admission Granted",
            tone: "success",
            title: "VALID",
            explanation: "Ticket credential is valid, active, and unused.",
            ticket,
            event,
            holder,
            validatedAt: nowIso
        }),
        ticket,
        event
    );
}

export function validateAndConsumeCredential(staffId, rawInput, options = {}) {
    let validationResult = null;
    const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();

    const updateRes = updateStore((store) => {
        validationResult = validateCredentialInStore(store, rawInput, {
            nowMs,
            staffId,
            allowedEventIds: options.allowedEventIds || null,
            simulateSignatureValid: options.simulateSignatureValid !== false,
            mutateOnValid: true,
            recordScan: true
        });
        return store;
    });

    if (!updateRes.ok) {
        return {
            ok: false,
            code: updateRes.code,
            error: updateRes.error
        };
    }

    return {
        ok: true,
        result: validationResult
    };
}

export function listScanHistory() {
    const res = readStore();
    if (!res.ok) return res;

    const { store } = res;
    const history = [...(store.scanHistory || [])]
        .sort((a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime())
        .map((entry) => {
            const event = entry.eventId
                ? store.events.find((e) => e.id === entry.eventId) || null
                : null;
            return {
                ...entry,
                eventTitle: event ? event.title : null
            };
        });

    const grantedCount = history.filter((item) => item.outcome === RESULT_CODES.VALID).length;
    const rejectedCount = history.length - grantedCount;

    return {
        ok: true,
        history,
        grantedCount,
        rejectedCount
    };
}
