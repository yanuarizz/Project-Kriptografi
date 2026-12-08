import { MOCK_EVENTS } from "../data/events.mock.js";
import { MOCK_TICKET_TYPES } from "../data/tickets.mock.js";
import { createPendingOrder, readStore } from "../utils/checkout-store.js";
import { renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";

const contentSection = document.getElementById("checkout-content");
const stateSection = document.getElementById("checkout-state");
const backLink = document.getElementById("checkout-back-link");
const form = document.getElementById("checkout-form");
const formError = document.getElementById("checkout-form-error");
const ticketTypeList = document.getElementById("ticket-type-list");
const eventSummary = document.getElementById("checkout-event-summary");

function showError(message) {
    if (!formError) return;
    formError.textContent = message;
    formError.hidden = false;
}

function clearError() {
    if (!formError) return;
    formError.textContent = "";
    formError.hidden = true;
}

function renderEventSummary(event) {
    if (!eventSummary) return;
    eventSummary.replaceChildren();

    if (event.image) {
        const media = document.createElement("div");
        media.className = "event-summary__media";
        const img = document.createElement("img");
        img.className = "event-summary__image";
        img.src = resolveAssetPath(event.image);
        img.alt = event.title;
        media.append(img);
        eventSummary.append(media);
    }

    const title = document.createElement("h2");
    title.className = "event-summary__title";
    title.textContent = event.title;

    const meta = document.createElement("p");
    meta.className = "event-summary__meta";
    meta.textContent = `${event.dateDisplay || "Date TBD"} · ${event.location || "Location TBD"}`;

    eventSummary.append(title, meta);
}

function renderTicketTypes(ticketTypes) {
    if (!ticketTypeList) return;
    ticketTypeList.replaceChildren();

    for (const ticketType of ticketTypes) {
        const card = document.createElement("div");
        card.className = "ticket-type-card";

        const info = document.createElement("div");
        info.className = "ticket-type-card__info";

        const name = document.createElement("h2");
        name.className = "ticket-type-card__name";
        name.textContent = ticketType.name;

        const price = document.createElement("p");
        price.className = "ticket-type-card__price";
        price.textContent = ticketType.price === null ? "Pricing not configured (Demo)" : String(ticketType.price);

        info.append(name, price);

        const control = document.createElement("div");
        control.className = "ticket-type-card__control";

        const inputId = `qty-${ticketType.id}`;
        const label = document.createElement("label");
        label.className = "ticket-type-card__label";
        label.htmlFor = inputId;
        label.textContent = "Quantity";

        const input = document.createElement("input");
        input.id = inputId;
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.value = "0";
        input.className = "ticket-type-card__input";
        input.dataset.ticketTypeId = ticketType.id;

        control.append(label, input);
        card.append(info, control);
        ticketTypeList.append(card);
    }
}

function initCheckout() {
    const storeCheck = readStore();
    if (!storeCheck.ok) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: "Demo Storage Issue",
            message: storeCheck.error,
            showResetDemo: storeCheck.code === "STORAGE_CORRUPTED",
            onResetSuccess: initCheckout,
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("eventId");

    if (!eventId) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: "Missing Event",
            message: "No event was specified for checkout. Please select an event first.",
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    if (backLink) {
        backLink.href = `../public/event-detail.html?id=${encodeURIComponent(eventId)}`;
    }

    const event = MOCK_EVENTS.find((e) => e.id === eventId);
    const isUpcoming = event && event.date && new Date(event.date).getTime() > Date.now();

    if (!event || event.status !== "published" || !isUpcoming) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: "Event Unavailable for Checkout",
            message: "This event is either not found, not published, or no longer upcoming.",
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    const ticketTypes = MOCK_TICKET_TYPES.filter((t) => t.eventId === event.id);
    if (ticketTypes.length === 0) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: "No Ticket Types Available",
            message: "There are no ticket types configured for this event.",
            actionLabel: "Back to Event",
            actionHref: `../public/event-detail.html?id=${encodeURIComponent(event.id)}`
        });
        return;
    }

    if (stateSection) stateSection.hidden = true;
    if (contentSection) contentSection.hidden = false;

    renderEventSummary(event);
    renderTicketTypes(ticketTypes);

    if (form) {
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            clearError();

            const inputs = ticketTypeList ? Array.from(ticketTypeList.querySelectorAll("input[data-ticket-type-id]")) : [];
            const selectedItems = [];

            for (const input of inputs) {
                const rawVal = input.value.trim();
                const qty = Number(rawVal);
                if (!Number.isInteger(qty) || qty < 0) {
                    showError("Quantities must be whole numbers (0 or greater).");
                    return;
                }
                if (qty > 0) {
                    selectedItems.push({
                        ticketTypeId: input.dataset.ticketTypeId,
                        quantity: qty
                    });
                }
            }

            if (selectedItems.length === 0) {
                showError("Please select at least one ticket to continue.");
                return;
            }

            const result = createPendingOrder({
                eventId: event.id,
                items: selectedItems
            });

            if (!result.ok) {
                showError(result.error || "Unable to create pending order.");
                return;
            }

            window.location.href = `order-summary.html?id=${encodeURIComponent(result.order.id)}`;
        });
    }
}

initCheckout();
