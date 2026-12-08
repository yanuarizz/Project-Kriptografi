/**
 * Shared in-transaction store helpers for credential revocation and transfer expiry.
 * All functions operate synchronously on a cloned store inside updateStore() or read-only views.
 */

export const TRANSFER_TTL_MS = 5 * 60 * 1000;
export const MAX_TRANSFER_ATTEMPTS = 3;
export const CREDENTIAL_TTL_MS = 30 * 1000;

export function revokeTicketCredentialsInStore(store, ticketId, reason, nowIso) {
    if (!Array.isArray(store.qrCredentials)) {
        store.qrCredentials = [];
        return;
    }
    for (const cred of store.qrCredentials) {
        if (cred.ticketId === ticketId && !cred.revokedAt) {
            cred.revokedAt = nowIso;
            cred.revokedReason = reason;
        }
    }
}

/**
 * Resolves any pending transfers whose expiresAt <= nowMs.
 * Never restores a used ticket to active.
 * Returns true if any record was modified.
 */
export function resolveExpiredTransfersInStore(store, nowMs = Date.now()) {
    if (!Array.isArray(store.transfers)) {
        store.transfers = [];
        return false;
    }

    let changed = false;
    const nowIso = new Date(nowMs).toISOString();

    for (const transfer of store.transfers) {
        if (transfer.status !== "pending") continue;
        const expiresAtMs = new Date(transfer.expiresAt).getTime();
        if (Number.isNaN(expiresAtMs) || expiresAtMs <= nowMs) {
            transfer.status = "expired";
            transfer.resolvedAt = nowIso;
            changed = true;

            const ticket = Array.isArray(store.tickets)
                ? store.tickets.find((t) => t.id === transfer.ticketId)
                : null;
            if (
                ticket &&
                ticket.status === "transfer_pending" &&
                ticket.ownerId === transfer.senderId
            ) {
                ticket.status = "active";
            }
        }
    }

    return changed;
}
