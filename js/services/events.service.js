import { generateSecureId } from "../utils/crypto-random.js";
import { readStore, updateStore } from "../utils/prototype-store.js";

function generateId(prefix) {
    return generateSecureId(prefix);
}

export function listPublishedEvents() {
    const res = readStore();
    if (!res.ok) return res;
    const events = res.store.events.filter((e) => e.status === "published");
    return { ok: true, events, tickets: res.store.tickets };
}

export function listOrganizerEvents(organizerId) {
    const res = readStore();
    if (!res.ok) return res;
    const events = res.store.events.filter((e) => e.organizerId === organizerId);
    return { ok: true, events, tickets: res.store.tickets };
}

export function getEventById(eventId) {
    if (!eventId) {
        return { ok: false, code: "INVALID_ID", error: "Missing event ID." };
    }
    const res = readStore();
    if (!res.ok) return res;

    const event = res.store.events.find((e) => e.id === eventId);
    if (!event) {
        return { ok: false, code: "NOT_FOUND", error: "Event not found." };
    }

    return {
        ok: true,
        event,
        tickets: res.store.tickets.filter((t) => t.eventId === event.id),
        users: res.store.users
    };
}

export function computeEventStats(event, eventTickets) {
    const capacity = Number(event.capacity) || eventTickets.length;
    const available = eventTickets.filter((t) => t.status === "available").length;
    const used = eventTickets.filter((t) => t.status === "used").length;
    const claimed = eventTickets.filter((t) => t.status !== "available").length;
    const remainingUnvalidated = Math.max(0, claimed - used);

    return {
        capacity,
        available,
        claimed,
        used,
        remainingUnvalidated
    };
}

export function createEventWithTickets(organizerId, payload) {
    const title = String(payload.title || "").trim();
    const description = String(payload.description || "").trim();
    const venue = String(payload.venue || "").trim();
    const startsAt = String(payload.startsAt || "").trim();
    const banner = String(payload.banner || "./assets/images/a7x.jpg");
    const capacity = Number.parseInt(payload.capacity, 10);

    if (!title || !description || !venue || !startsAt) {
        return { ok: false, code: "VALIDATION_ERROR", error: "Please fill in all required event fields." };
    }

    const parsedDate = new Date(startsAt);
    if (Number.isNaN(parsedDate.getTime())) {
        return { ok: false, code: "VALIDATION_ERROR", error: "Please provide a valid event date and time." };
    }

    if (!Number.isInteger(capacity) || capacity <= 0) {
        return { ok: false, code: "VALIDATION_ERROR", error: "Ticket capacity must be a positive whole number." };
    }

    const eventId = generateId("evt");
    const nowIso = new Date().toISOString();

    const newEvent = {
        id: eventId,
        organizerId,
        title,
        description,
        venue,
        startsAt: parsedDate.toISOString(),
        banner,
        capacity,
        status: "published"
    };

    const newTickets = [];
    for (let i = 0; i < capacity; i += 1) {
        newTickets.push({
            id: `${generateId("tkt")}-${i + 1}`,
            eventId,
            ownerId: null,
            status: "available",
            ownershipVersion: 0,
            issuedAt: nowIso,
            claimedAt: null,
            usedAt: null
        });
    }

    const updateRes = updateStore((store) => {
        store.events.push(newEvent);
        store.tickets.push(...newTickets);
        return store;
    });

    if (!updateRes.ok) {
        return updateRes;
    }

    return { ok: true, event: newEvent, issuedCount: newTickets.length };
}
