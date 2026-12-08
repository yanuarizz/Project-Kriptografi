import { generateSecureId, generateSixDigitCode } from "../utils/crypto-random.js";
import { readStore, updateStore } from "../utils/prototype-store.js";
import {
    MAX_TRANSFER_ATTEMPTS,
    TRANSFER_TTL_MS,
    resolveExpiredTransfersInStore,
    revokeTicketCredentialsInStore
} from "../utils/store-helpers.js";
import { MAX_TICKETS_PER_HOLDER_PER_EVENT } from "./tickets.service.js";

function sanitizeTransferForRecipient(transfer) {
    if (!transfer) return null;
    const { demoCode: _omitted, ...safe } = transfer;
    return safe;
}

export function resolveExpiredTransfers(nowMs = Date.now()) {
    const readRes = readStore();
    if (!readRes.ok) return readRes;

    const probe = structuredClone(readRes.store);
    if (!resolveExpiredTransfersInStore(probe, nowMs)) {
        return { ok: true, store: readRes.store, resolvedAny: false };
    }

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);
        return store;
    });
    if (!updateRes.ok) return updateRes;
    return { ok: true, store: updateRes.store, resolvedAny: true };
}

export function getSenderTransferForTicket(senderId, ticketId, nowMs = Date.now()) {
    if (!ticketId) {
        return { ok: false, code: "INVALID_ID", error: "Missing ticket ID." };
    }

    const res = resolveExpiredTransfers(nowMs);
    if (!res.ok) return res;

    const { store } = res;
    const ticket = store.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
        return { ok: false, code: "NOT_FOUND", error: "Ticket not found." };
    }
    if (ticket.ownerId !== senderId) {
        return { ok: false, code: "FORBIDDEN", error: "You do not own this ticket." };
    }

    const event = store.events.find((e) => e.id === ticket.eventId) || null;
    const pendingTransfer = store.transfers.find(
        (tr) => tr.ticketId === ticketId && tr.senderId === senderId && tr.status === "pending"
    ) || null;
    const recipient = pendingTransfer
        ? store.users.find((u) => u.id === pendingTransfer.recipientId) || null
        : null;

    return {
        ok: true,
        ticket,
        event,
        pendingTransfer,
        recipient
    };
}

export function initiateTransfer(senderId, ticketId, recipientQuery, nowMs = Date.now()) {
    const query = String(recipientQuery || "").trim().toLowerCase();
    if (!query) {
        return { ok: false, code: "VALIDATION_ERROR", error: "Enter the recipient's email or username." };
    }

    let errorResult = null;
    let createdTransfer = null;
    let matchedRecipient = null;
    let matchedTicket = null;

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);

        const sender = store.users.find((u) => u.id === senderId);
        if (!sender || sender.role !== "holder") {
            errorResult = { ok: false, code: "FORBIDDEN", error: "Only holder accounts can transfer tickets." };
            return null;
        }

        const ticket = store.tickets.find((t) => t.id === ticketId);
        if (!ticket) {
            errorResult = { ok: false, code: "NOT_FOUND", error: "Ticket not found." };
            return null;
        }

        if (ticket.ownerId !== senderId) {
            errorResult = { ok: false, code: "FORBIDDEN", error: "You do not own this ticket." };
            return null;
        }

        if (ticket.status === "used") {
            errorResult = { ok: false, code: "ALREADY_USED", error: "Used tickets cannot be transferred." };
            return null;
        }

        if (ticket.status === "transfer_pending") {
            errorResult = {
                ok: false,
                code: "TRANSFER_PENDING",
                error: "A pending transfer already exists for this ticket."
            };
            return null;
        }

        if (ticket.status !== "active") {
            errorResult = { ok: false, code: "NOT_ACTIVE", error: "Only active tickets can be transferred." };
            return null;
        }

        const existingPending = store.transfers.find(
            (tr) => tr.ticketId === ticketId && tr.status === "pending"
        );
        if (existingPending) {
            errorResult = {
                ok: false,
                code: "TRANSFER_PENDING",
                error: "A pending transfer already exists for this ticket."
            };
            return null;
        }

        const recipient = store.users.find(
            (u) => u.email.toLowerCase() === query || u.username.toLowerCase() === query
        );
        if (!recipient || recipient.role !== "holder") {
            errorResult = {
                ok: false,
                code: "INVALID_RECIPIENT",
                error: "No eligible Holder account matches that email or username."
            };
            return null;
        }

        if (recipient.id === senderId) {
            errorResult = {
                ok: false,
                code: "SELF_TRANSFER",
                error: "You cannot transfer a ticket to your own account."
            };
            return null;
        }

        const recipientEventCount = store.tickets.filter(
            (t) => t.eventId === ticket.eventId && t.ownerId === recipient.id
        ).length;
        if (recipientEventCount >= MAX_TICKETS_PER_HOLDER_PER_EVENT) {
            errorResult = {
                ok: false,
                code: "RECIPIENT_CAP_REACHED",
                error: `Recipient has reached the limit of ${MAX_TICKETS_PER_HOLDER_PER_EVENT} tickets for this event.`
            };
            return null;
        }

        const nowIso = new Date(nowMs).toISOString();
        const expiresAtIso = new Date(nowMs + TRANSFER_TTL_MS).toISOString();

        const transfer = {
            id: generateSecureId("trf"),
            ticketId: ticket.id,
            senderId: sender.id,
            recipientId: recipient.id,
            demoCode: generateSixDigitCode(),
            status: "pending",
            createdAt: nowIso,
            expiresAt: expiresAtIso,
            failedAttempts: 0,
            resolvedAt: null,
            recipientReadAt: null
        };

        ticket.status = "transfer_pending";
        revokeTicketCredentialsInStore(store, ticket.id, "transfer_started", nowIso);
        store.transfers.push(transfer);

        createdTransfer = transfer;
        matchedRecipient = recipient;
        matchedTicket = ticket;
        return store;
    });

    if (errorResult) return errorResult;
    if (!updateRes.ok) return updateRes;

    return {
        ok: true,
        transfer: createdTransfer,
        recipient: matchedRecipient,
        ticket: matchedTicket
    };
}

export function cancelTransfer(senderId, transferId, nowMs = Date.now()) {
    let errorResult = null;
    let updatedTransfer = null;

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);

        const transfer = store.transfers.find((tr) => tr.id === transferId);
        if (!transfer) {
            errorResult = { ok: false, code: "NOT_FOUND", error: "Transfer not found." };
            return null;
        }

        if (transfer.senderId !== senderId) {
            errorResult = { ok: false, code: "FORBIDDEN", error: "Only the sender can cancel this transfer." };
            return null;
        }

        if (transfer.status !== "pending") {
            errorResult = {
                ok: false,
                code: "NOT_PENDING",
                error: `This transfer is already ${transfer.status}.`
            };
            return null;
        }

        const nowIso = new Date(nowMs).toISOString();
        transfer.status = "cancelled";
        transfer.cancelReason = "sender_cancelled";
        transfer.resolvedAt = nowIso;

        const ticket = store.tickets.find((t) => t.id === transfer.ticketId);
        if (ticket && ticket.status === "transfer_pending" && ticket.ownerId === transfer.senderId) {
            ticket.status = "active";
        }

        updatedTransfer = transfer;
        return store;
    });

    if (errorResult) return errorResult;
    if (!updateRes.ok) return updateRes;
    return { ok: true, transfer: updatedTransfer };
}

export function declineTransfer(recipientId, transferId, nowMs = Date.now()) {
    let errorResult = null;
    let updatedTransfer = null;

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);

        const transfer = store.transfers.find((tr) => tr.id === transferId);
        if (!transfer) {
            errorResult = { ok: false, code: "NOT_FOUND", error: "Transfer invitation not found." };
            return null;
        }

        if (transfer.recipientId !== recipientId) {
            errorResult = { ok: false, code: "FORBIDDEN", error: "You are not the designated recipient." };
            return null;
        }

        if (transfer.status !== "pending") {
            errorResult = {
                ok: false,
                code: "NOT_PENDING",
                error: `This transfer is already ${transfer.status}.`
            };
            return null;
        }

        const nowIso = new Date(nowMs).toISOString();
        transfer.status = "declined";
        transfer.resolvedAt = nowIso;
        transfer.recipientReadAt = transfer.recipientReadAt || nowIso;

        const ticket = store.tickets.find((t) => t.id === transfer.ticketId);
        if (ticket && ticket.status === "transfer_pending" && ticket.ownerId === transfer.senderId) {
            ticket.status = "active";
        }

        updatedTransfer = sanitizeTransferForRecipient(transfer);
        return store;
    });

    if (errorResult) return errorResult;
    if (!updateRes.ok) return updateRes;
    return { ok: true, transfer: updatedTransfer };
}

export function verifyAndAcceptTransfer(recipientId, transferId, submittedCode, nowMs = Date.now()) {
    const cleanCode = String(submittedCode || "").trim();
    if (!/^\d{6}$/.test(cleanCode)) {
        return {
            ok: false,
            code: "VALIDATION_ERROR",
            error: "Enter a valid 6-digit verification code."
        };
    }

    let errorResult = null;
    let acceptedTicket = null;
    let acceptedTransfer = null;

    const updateRes = updateStore((store) => {
        resolveExpiredTransfersInStore(store, nowMs);

        const transfer = store.transfers.find((tr) => tr.id === transferId);
        if (!transfer) {
            errorResult = { ok: false, code: "NOT_FOUND", error: "Transfer invitation not found." };
            return null;
        }

        if (transfer.recipientId !== recipientId) {
            errorResult = { ok: false, code: "FORBIDDEN", error: "You are not the designated recipient." };
            return null;
        }

        if (transfer.status === "expired") {
            errorResult = {
                ok: false,
                code: "TRANSFER_EXPIRED",
                error: "This transfer invitation has expired. Ownership remains with the sender."
            };
            return store;
        }

        if (transfer.status !== "pending") {
            errorResult = {
                ok: false,
                code: "NOT_PENDING",
                error: `This transfer cannot be accepted because it is ${transfer.status}.`
            };
            return null;
        }

        const recipient = store.users.find((u) => u.id === recipientId);
        if (!recipient || recipient.role !== "holder") {
            errorResult = { ok: false, code: "FORBIDDEN", error: "Only holder accounts can accept ticket transfers." };
            return null;
        }

        const ticket = store.tickets.find((t) => t.id === transfer.ticketId);
        if (!ticket || ticket.ownerId !== transfer.senderId || ticket.status !== "transfer_pending") {
            errorResult = {
                ok: false,
                code: "TICKET_INELIGIBLE",
                error: "This ticket is no longer eligible for transfer."
            };
            return null;
        }

        const recipientEventCount = store.tickets.filter(
            (t) => t.eventId === ticket.eventId && t.ownerId === recipientId
        ).length;
        if (recipientEventCount >= MAX_TICKETS_PER_HOLDER_PER_EVENT) {
            errorResult = {
                ok: false,
                code: "RECIPIENT_CAP_REACHED",
                error: `You have reached the maximum of ${MAX_TICKETS_PER_HOLDER_PER_EVENT} tickets for this event.`
            };
            return null;
        }

        if ((transfer.failedAttempts || 0) >= MAX_TRANSFER_ATTEMPTS) {
            errorResult = {
                ok: false,
                code: "MAX_ATTEMPTS_EXCEEDED",
                error: "Maximum verification attempts exceeded. This transfer has been cancelled."
            };
            return null;
        }

        const nowIso = new Date(nowMs).toISOString();

        if (cleanCode !== transfer.demoCode) {
            transfer.failedAttempts = (transfer.failedAttempts || 0) + 1;
            const remaining = Math.max(0, MAX_TRANSFER_ATTEMPTS - transfer.failedAttempts);

            if (transfer.failedAttempts >= MAX_TRANSFER_ATTEMPTS) {
                transfer.status = "cancelled";
                transfer.cancelReason = "max_attempts";
                transfer.resolvedAt = nowIso;
                if (ticket.status === "transfer_pending" && ticket.ownerId === transfer.senderId) {
                    ticket.status = "active";
                }
                errorResult = {
                    ok: false,
                    code: "MAX_ATTEMPTS_EXCEEDED",
                    failedAttempts: transfer.failedAttempts,
                    remainingAttempts: 0,
                    error: "Incorrect code. 3 failed attempts reached — transfer cancelled and ticket restored to sender."
                };
            } else {
                errorResult = {
                    ok: false,
                    code: "INVALID_CODE",
                    failedAttempts: transfer.failedAttempts,
                    remainingAttempts: remaining,
                    error: `Incorrect verification code. ${remaining} attempt(s) remaining.`
                };
            }
            return store;
        }

        // Verification succeeded: atomic single-store ownership transfer
        ticket.ownerId = recipientId;
        ticket.ownershipVersion = (ticket.ownershipVersion || 0) + 1;
        ticket.status = "active";

        transfer.status = "accepted";
        transfer.resolvedAt = nowIso;
        transfer.recipientReadAt = transfer.recipientReadAt || nowIso;

        revokeTicketCredentialsInStore(store, ticket.id, "transfer_accepted", nowIso);

        acceptedTicket = ticket;
        acceptedTransfer = sanitizeTransferForRecipient(transfer);
        return store;
    });

    if (!updateRes.ok) return updateRes;
    if (errorResult) return errorResult;

    return {
        ok: true,
        ticket: acceptedTicket,
        transfer: acceptedTransfer
    };
}

export function listIncomingTransfers(recipientId, nowMs = Date.now()) {
    const res = resolveExpiredTransfers(nowMs);
    if (!res.ok) return res;

    const { store } = res;
    const incoming = store.transfers
        .filter((tr) => tr.recipientId === recipientId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((tr) => {
            const ticket = store.tickets.find((t) => t.id === tr.ticketId) || null;
            const event = ticket ? store.events.find((e) => e.id === ticket.eventId) || null : null;
            const sender = store.users.find((u) => u.id === tr.senderId) || null;
            return {
                transfer: sanitizeTransferForRecipient(tr),
                ticket,
                event,
                sender
            };
        });

    const unreadCount = incoming.filter((item) => item.transfer.status === "pending").length;
    return { ok: true, items: incoming, unreadCount };
}

export function getIncomingTransferById(recipientId, transferId, nowMs = Date.now()) {
    if (!transferId) {
        return { ok: false, code: "INVALID_ID", error: "Missing transfer ID." };
    }

    const res = resolveExpiredTransfers(nowMs);
    if (!res.ok) return res;

    const { store } = res;
    const transfer = store.transfers.find((tr) => tr.id === transferId);
    if (!transfer) {
        return { ok: false, code: "NOT_FOUND", error: "Transfer invitation not found." };
    }
    if (transfer.recipientId !== recipientId) {
        return { ok: false, code: "FORBIDDEN", error: "You are not authorized to view this transfer." };
    }

    const ticket = store.tickets.find((t) => t.id === transfer.ticketId) || null;
    const event = ticket ? store.events.find((e) => e.id === ticket.eventId) || null : null;
    const sender = store.users.find((u) => u.id === transfer.senderId) || null;

    return {
        ok: true,
        transfer: sanitizeTransferForRecipient(transfer),
        ticket,
        event,
        sender
    };
}

export function getPendingIncomingCount(recipientId, nowMs = Date.now()) {
    const readRes = readStore();
    if (!readRes.ok) return 0;

    const probe = structuredClone(readRes.store);
    resolveExpiredTransfersInStore(probe, nowMs);
    return probe.transfers.filter(
        (tr) => tr.recipientId === recipientId && tr.status === "pending"
    ).length;
}
