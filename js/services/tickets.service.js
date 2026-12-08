import { readStore, updateStore } from "../utils/prototype-store.js";
import { resolveExpiredTransfersInStore } from "../utils/store-helpers.js";

export const MAX_TICKETS_PER_HOLDER_PER_EVENT = 5;

function readStoreWithResolvedTransfers() {
    const res = readStore();
    if (!res.ok) return res;

    const probe = structuredClone(res.store);
    if (!resolveExpiredTransfersInStore(probe, Date.now())) {
        return res;
    }

    return updateStore((store) => {
        resolveExpiredTransfersInStore(store, Date.now());
        return store;
    });
}

export function listOwnedTickets(holderId) {
    const res = readStoreWithResolvedTransfers();
    if (!res.ok) return res;

    const tickets = res.store.tickets.filter((t) => t.ownerId === holderId);
    return {
        ok: true,
        tickets,
        events: res.store.events
    };
}

export function getTicketById(ticketId) {
    if (!ticketId) {
        return { ok: false, code: "INVALID_ID", error: "Missing ticket ID." };
    }

    const res = readStoreWithResolvedTransfers();
    if (!res.ok) return res;

    const ticket = res.store.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
        return { ok: false, code: "NOT_FOUND", error: "Ticket not found." };
    }

    const event = res.store.events.find((e) => e.id === ticket.eventId) || null;
    const owner = res.store.users.find((u) => u.id === ticket.ownerId) || null;

    return {
        ok: true,
        ticket,
        event,
        owner
    };
}

export function claimTicket(holderId, eventId) {
    let claimedTicket = null;
    let errorResult = null;

    const updateRes = updateStore((store) => {
        const user = store.users.find((u) => u.id === holderId);
        if (!user || user.role !== "holder") {
            errorResult = { ok: false, code: "FORBIDDEN", error: "Only holder accounts can claim tickets." };
            return null;
        }

        const event = store.events.find((e) => e.id === eventId);
        if (!event || event.status !== "published") {
            errorResult = { ok: false, code: "NOT_AVAILABLE", error: "This event is not available for claiming." };
            return null;
        }

        const eventTime = new Date(event.startsAt).getTime();
        if (!Number.isNaN(eventTime) && eventTime < Date.now()) {
            errorResult = { ok: false, code: "EVENT_ENDED", error: "This event has already started or ended." };
            return null;
        }

        const holderCount = store.tickets.filter(
            (t) => t.eventId === eventId && t.ownerId === holderId
        ).length;
        if (holderCount >= MAX_TICKETS_PER_HOLDER_PER_EVENT) {
            errorResult = {
                ok: false,
                code: "CAP_REACHED",
                error: `You have reached the maximum of ${MAX_TICKETS_PER_HOLDER_PER_EVENT} tickets for this event.`
            };
            return null;
        }

        const availableTicket = store.tickets.find(
            (t) => t.eventId === eventId && t.status === "available" && t.ownerId === null
        );
        if (!availableTicket) {
            errorResult = { ok: false, code: "SOLD_OUT", error: "No tickets remaining for this event." };
            return null;
        }

        availableTicket.ownerId = holderId;
        availableTicket.status = "active";
        availableTicket.ownershipVersion = (availableTicket.ownershipVersion || 0) + 1;
        availableTicket.claimedAt = new Date().toISOString();

        claimedTicket = availableTicket;
        return store;
    });

    if (errorResult) {
        return errorResult;
    }

    if (!updateRes.ok) {
        return updateRes;
    }

    return { ok: true, ticket: claimedTicket };
}
