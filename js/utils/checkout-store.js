import { MOCK_EVENTS } from "../data/events.mock.js";
import { MOCK_TICKET_TYPES } from "../data/tickets.mock.js";

export const STORAGE_KEY = "goodevent_demo_store";

function getStorage() {
    try {
        const storage = window.localStorage;
        const testKey = "__goodevent_storage_test__";
        storage.setItem(testKey, "1");
        storage.removeItem(testKey);
        return { ok: true, storage };
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Browser localStorage is unavailable. Demo orders and tickets cannot be saved in this environment."
        };
    }
}

function isValidStoreShape(data) {
    return (
        data !== null &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        Array.isArray(data.orders) &&
        Array.isArray(data.issuedTickets)
    );
}

export function readStore() {
    const storageCheck = getStorage();
    if (!storageCheck.ok) {
        return storageCheck;
    }

    let raw = null;
    try {
        raw = storageCheck.storage.getItem(STORAGE_KEY);
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to read from browser localStorage."
        };
    }

    if (raw === null) {
        return {
            ok: true,
            store: { orders: [], issuedTickets: [] }
        };
    }

    try {
        const parsed = JSON.parse(raw);
        if (!isValidStoreShape(parsed)) {
            return {
                ok: false,
                code: "STORAGE_CORRUPTED",
                error: "Saved demo data has an invalid structure and could not be loaded."
            };
        }
        return { ok: true, store: parsed };
    } catch {
        return {
            ok: false,
            code: "STORAGE_CORRUPTED",
            error: "Saved demo data is corrupted and could not be parsed."
        };
    }
}

export function writeStore(store) {
    if (!isValidStoreShape(store)) {
        return {
            ok: false,
            code: "INVALID_STORE_DATA",
            error: "Cannot save invalid store structure."
        };
    }

    const storageCheck = getStorage();
    if (!storageCheck.ok) {
        return storageCheck;
    }

    try {
        // Single-key update reduces partial-state inconsistency in localStorage.
        storageCheck.storage.setItem(STORAGE_KEY, JSON.stringify(store));
        return { ok: true };
    } catch {
        return {
            ok: false,
            code: "STORAGE_WRITE_FAILED",
            error: "Failed to save demo data to browser localStorage (storage may be full)."
        };
    }
}

export function resetStore() {
    return writeStore({ orders: [], issuedTickets: [] });
}

export function generateOpaqueToken() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `qr_${crypto.randomUUID().replace(/-/g, "")}`;
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        return `qr_${hex}`;
    }
    throw new Error("Secure random generator unavailable for QR token generation.");
}

function generateId(prefix) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isUpcomingEvent(event) {
    if (!event || !event.date) return false;
    const eventTime = new Date(event.date).getTime();
    return Number.isFinite(eventTime) && eventTime > Date.now();
}

export function createPendingOrder(payload) {
    if (!payload || typeof payload !== "object") {
        return { ok: false, code: "INVALID_PAYLOAD", error: "Invalid order request." };
    }

    const { eventId, items } = payload;
    if (typeof eventId !== "string" || !eventId.trim()) {
        return { ok: false, code: "MISSING_EVENT_ID", error: "Event ID is required." };
    }

    const event = MOCK_EVENTS.find((e) => e.id === eventId);
    if (!event) {
        return { ok: false, code: "EVENT_NOT_FOUND", error: "Selected event does not exist." };
    }

    if (event.status !== "published") {
        return { ok: false, code: "EVENT_NOT_PUBLISHED", error: "Tickets are only available for published events." };
    }

    if (!isUpcomingEvent(event)) {
        return { ok: false, code: "EVENT_NOT_UPCOMING", error: "Tickets cannot be ordered for past events." };
    }

    if (!Array.isArray(items) || items.length === 0) {
        return { ok: false, code: "NO_TICKETS_SELECTED", error: "Select at least one ticket to continue." };
    }

    const seenTypeIds = new Set();
    const orderItems = [];

    for (const item of items) {
        if (!item || typeof item !== "object") {
            return { ok: false, code: "INVALID_ITEM", error: "Invalid ticket selection." };
        }

        const { ticketTypeId, quantity } = item;
        if (typeof ticketTypeId !== "string" || !ticketTypeId.trim()) {
            return { ok: false, code: "INVALID_TICKET_TYPE", error: "Ticket type ID is required." };
        }

        if (seenTypeIds.has(ticketTypeId)) {
            return { ok: false, code: "DUPLICATE_TICKET_TYPE", error: "Duplicate ticket types are not allowed." };
        }
        seenTypeIds.add(ticketTypeId);

        if (!Number.isInteger(quantity) || quantity < 1) {
            return { ok: false, code: "INVALID_QUANTITY", error: "Ticket quantities must be positive whole numbers." };
        }

        const ticketType = MOCK_TICKET_TYPES.find((t) => t.id === ticketTypeId);
        if (!ticketType) {
            return { ok: false, code: "TICKET_TYPE_NOT_FOUND", error: "Selected ticket type does not exist." };
        }

        if (ticketType.eventId !== event.id) {
            return { ok: false, code: "TICKET_TYPE_MISMATCH", error: "Selected ticket type does not belong to this event." };
        }

        // Derive names and pricing snapshots from trusted mock data only.
        orderItems.push({
            ticketTypeId: ticketType.id,
            name: ticketType.name,
            quantity,
            unitPrice: ticketType.price ?? null,
            currency: null
        });
    }

    const storeResult = readStore();
    if (!storeResult.ok) {
        return storeResult;
    }

    const order = {
        id: generateId("ord"),
        eventId: event.id,
        eventTitle: event.title,
        status: "pending",
        items: orderItems,
        totalAmount: null,
        currency: null,
        createdAt: new Date().toISOString(),
        confirmedAt: null
    };

    const updatedStore = {
        orders: [...storeResult.store.orders, order],
        issuedTickets: storeResult.store.issuedTickets
    };

    const writeResult = writeStore(updatedStore);
    if (!writeResult.ok) {
        return writeResult;
    }

    return { ok: true, order };
}

export function getOrderById(orderId) {
    if (typeof orderId !== "string" || !orderId.trim()) {
        return { ok: false, code: "MISSING_ORDER_ID", error: "Order ID is required." };
    }

    const storeResult = readStore();
    if (!storeResult.ok) {
        return storeResult;
    }

    const order = storeResult.store.orders.find((o) => o.id === orderId);
    if (!order) {
        return { ok: false, code: "ORDER_NOT_FOUND", error: "Order not found." };
    }

    const tickets = storeResult.store.issuedTickets.filter((t) => t.orderId === order.id);
    return { ok: true, order, tickets };
}

export function confirmOrder(orderId) {
    if (typeof orderId !== "string" || !orderId.trim()) {
        return { ok: false, code: "MISSING_ORDER_ID", error: "Order ID is required." };
    }

    const storeResult = readStore();
    if (!storeResult.ok) {
        return storeResult;
    }

    const { orders, issuedTickets } = storeResult.store;
    const orderIndex = orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) {
        return { ok: false, code: "ORDER_NOT_FOUND", error: "Order not found." };
    }

    const existingOrder = orders[orderIndex];
    if (existingOrder.status === "confirmed") {
        const existingTickets = issuedTickets.filter((t) => t.orderId === existingOrder.id);
        return {
            ok: true,
            alreadyConfirmed: true,
            order: existingOrder,
            tickets: existingTickets
        };
    }

    if (existingOrder.status !== "pending") {
        return {
            ok: false,
            code: "INVALID_ORDER_STATE",
            error: "Only pending orders can be confirmed."
        };
    }

    const nowISO = new Date().toISOString();
    const confirmedOrder = {
        ...existingOrder,
        status: "confirmed",
        confirmedAt: nowISO
    };

    const newTickets = [];
    for (const item of confirmedOrder.items) {
        for (let i = 0; i < item.quantity; i += 1) {
            newTickets.push({
                id: generateId("tkt"),
                orderId: confirmedOrder.id,
                eventId: confirmedOrder.eventId,
                ticketTypeId: item.ticketTypeId,
                ticketTypeName: item.name,
                qrToken: generateOpaqueToken(),
                status: "active",
                issuedAt: nowISO
            });
        }
    }

    const updatedOrders = [...orders];
    updatedOrders[orderIndex] = confirmedOrder;

    const updatedStore = {
        orders: updatedOrders,
        issuedTickets: [...issuedTickets, ...newTickets]
    };

    const writeResult = writeStore(updatedStore);
    if (!writeResult.ok) {
        return writeResult;
    }

    return {
        ok: true,
        alreadyConfirmed: false,
        order: confirmedOrder,
        tickets: newTickets
    };
}

export function getIssuedTickets() {
    const storeResult = readStore();
    if (!storeResult.ok) {
        return storeResult;
    }

    const confirmedOrderIds = new Set(
        storeResult.store.orders
            .filter((o) => o.status === "confirmed")
            .map((o) => o.id)
    );

    const eligibleTickets = storeResult.store.issuedTickets.filter(
        (t) => t.status === "active" && confirmedOrderIds.has(t.orderId)
    );

    return { ok: true, tickets: eligibleTickets };
}

export function getIssuedTicketById(ticketId) {
    if (typeof ticketId !== "string" || !ticketId.trim()) {
        return { ok: false, code: "MISSING_TICKET_ID", error: "Ticket ID is required." };
    }

    const storeResult = readStore();
    if (!storeResult.ok) {
        return storeResult;
    }

    const ticket = storeResult.store.issuedTickets.find((t) => t.id === ticketId);
    if (!ticket) {
        return { ok: false, code: "TICKET_NOT_FOUND", error: "Ticket not found." };
    }

    const parentOrder = storeResult.store.orders.find((o) => o.id === ticket.orderId);
    if (!parentOrder || parentOrder.status !== "confirmed" || ticket.status !== "active") {
        return { ok: false, code: "TICKET_NOT_ELIGIBLE", error: "This ticket is not active or its order is not confirmed." };
    }

    return { ok: true, ticket, order: parentOrder };
}
