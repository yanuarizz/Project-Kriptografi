import { generateSecureHex, generateSecureId } from "../utils/crypto-random.js";
import { readStore, updateStore } from "../utils/prototype-store.js";
import {
    CREDENTIAL_TTL_MS,
    resolveExpiredTransfersInStore,
    revokeTicketCredentialsInStore
} from "../utils/store-helpers.js";

function serializeCredentialPayload(cred) {
    return JSON.stringify({
        credentialId: cred.id,
        ticketId: cred.ticketId,
        eventId: cred.eventId,
        holderId: cred.holderId,
        ownershipVersion: cred.ownershipVersion,
        issuedAt: cred.issuedAt,
        expiresAt: cred.expiresAt,
        nonce: cred.nonce
    });
}

function checkTicketCredentialEligibility(store, holderId, ticketId) {
    const user = store.users.find((u) => u.id === holderId);
    if (!user || user.role !== "holder") {
        return { ok: false, code: "FORBIDDEN", error: "Only holder accounts can generate entry credentials." };
    }

    const ticket = store.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
        return { ok: false, code: "NOT_FOUND", error: "Ticket not found." };
    }

    if (ticket.ownerId !== holderId) {
        return { ok: false, code: "FORBIDDEN", error: "You do not own this ticket." };
    }

    if (ticket.status === "used") {
        return { ok: false, code: "ALREADY_USED", error: "This ticket has already been used for admission." };
    }

    if (ticket.status === "transfer_pending") {
        return {
            ok: false,
            code: "TRANSFER_PENDING",
            error: "Credential generation is blocked while a transfer is pending for this ticket."
        };
    }

    if (ticket.status !== "active") {
        return { ok: false, code: "NOT_ACTIVE", error: "Only active claimed tickets can generate credentials." };
    }

    const event = store.events.find((e) => e.id === ticket.eventId) || null;
    return { ok: true, user, ticket, event };
}

export function issueDemoCredential(holderId, ticketId, nowMs = Date.now()) {
    let errorResult = null;
    let issuedCredential = null;
    let matchedTicket = null;
    let matchedEvent = null;
    let matchedUser = null;

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);

        const check = checkTicketCredentialEligibility(store, holderId, ticketId);
        if (!check.ok) {
            errorResult = check;
            return null;
        }

        const nowIso = new Date(nowMs).toISOString();
        const expiresAtIso = new Date(nowMs + CREDENTIAL_TTL_MS).toISOString();

        revokeTicketCredentialsInStore(store, ticketId, "superseded", nowIso);

        const credentialId = generateSecureId("cred");
        const nonce = generateSecureHex(16);
        const credential = {
            id: credentialId,
            credentialId,
            ticketId: check.ticket.id,
            eventId: check.ticket.eventId,
            holderId: check.user.id,
            ownerId: check.user.id,
            ownershipVersion: check.ticket.ownershipVersion || 1,
            issuedAt: nowIso,
            expiresAt: expiresAtIso,
            nonce,
            demoToken: "",
            revokedAt: null,
            revokedReason: null
        };
        credential.demoToken = serializeCredentialPayload(credential);

        store.qrCredentials.push(credential);

        issuedCredential = credential;
        matchedTicket = check.ticket;
        matchedEvent = check.event;
        matchedUser = check.user;
        return store;
    });

    if (errorResult) return errorResult;
    if (!updateRes.ok) return updateRes;

    return {
        ok: true,
        credential: issuedCredential,
        ticket: matchedTicket,
        event: matchedEvent,
        owner: matchedUser
    };
}

export function getOrRotateCredential(holderId, ticketId, { forceRotate = false, nowMs = Date.now() } = {}) {
    if (!ticketId) {
        return { ok: false, code: "INVALID_ID", error: "Missing ticket ID." };
    }

    if (forceRotate) {
        return issueDemoCredential(holderId, ticketId, nowMs);
    }

    const readRes = readStore();
    if (!readRes.ok) return readRes;

    const tempStore = structuredClone(readRes.store);
    const expiredChanged = resolveExpiredTransfersInStore(tempStore, nowMs);

    const check = checkTicketCredentialEligibility(tempStore, holderId, ticketId);
    if (!check.ok) {
        if (expiredChanged) {
            updateStore((store) => {
                resolveExpiredTransfersInStore(store, nowMs);
                return store;
            });
        }
        return check;
    }

    const existingActive = tempStore.qrCredentials.find((cred) => {
        if (cred.ticketId !== ticketId) return false;
        if ((cred.holderId || cred.ownerId) !== holderId) return false;
        if (cred.ownershipVersion !== (check.ticket.ownershipVersion || 1)) return false;
        if (cred.revokedAt) return false;
        const expMs = new Date(cred.expiresAt).getTime();
        return !Number.isNaN(expMs) && expMs > nowMs;
    });

    if (existingActive && !expiredChanged) {
        return {
            ok: true,
            credential: existingActive,
            ticket: check.ticket,
            event: check.event,
            owner: check.user
        };
    }

    return issueDemoCredential(holderId, ticketId, nowMs);
}
