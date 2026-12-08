import { MOCK_EVENTS } from "../data/events.mock.js";

const detailContainer = document.getElementById("event-detail-content");
const stateContainer = document.getElementById("event-detail-state");
const stateTitle = document.getElementById("event-state-title");
const stateMessage = document.getElementById("event-state-message");

function resolveAssetPath(path) {
    if (!path) return "";
    if (path.startsWith("./")) {
        return `../../${path.slice(2)}`;
    }
    return path;
}

function showState(title, message) {
    if (!detailContainer || !stateContainer || !stateTitle || !stateMessage) return;
    detailContainer.hidden = true;
    detailContainer.replaceChildren();
    stateTitle.textContent = title;
    stateMessage.textContent = message;
    stateContainer.hidden = false;
    document.title = `${title} — GoodEvent`;
}

function createMetaItem(labelText, valueText) {
    const item = document.createElement("div");
    item.className = "event-detail__meta-item";

    const label = document.createElement("span");
    label.className = "event-detail__meta-label";
    label.textContent = labelText;

    const value = document.createElement("span");
    value.className = "event-detail__meta-value";
    value.textContent = valueText;

    item.append(label, value);
    return item;
}

function renderEventDetail(event) {
    if (!detailContainer || !stateContainer) return;

    stateContainer.hidden = true;
    detailContainer.replaceChildren();
    document.title = `${event.title} — GoodEvent`;

    const mainCol = document.createElement("div");
    mainCol.className = "event-detail__main";

    if (event.image) {
        const media = document.createElement("div");
        media.className = "event-detail__media";

        const img = document.createElement("img");
        img.src = resolveAssetPath(event.image);
        img.alt = event.title;
        img.className = "event-detail__image";
        media.append(img);
        mainCol.append(media);
    }

    const header = document.createElement("header");
    header.className = "event-detail__header";

    if (event.category) {
        const category = document.createElement("span");
        category.className = "event-detail__category";
        category.textContent = event.category;
        header.append(category);
    }

    const title = document.createElement("h1");
    title.className = "event-detail__title";
    title.textContent = event.title;
    header.append(title);

    const meta = document.createElement("div");
    meta.className = "event-detail__meta";

    if (event.dateDisplay) {
        meta.append(createMetaItem("Date & Time", event.dateDisplay));
    }
    if (event.location) {
        meta.append(createMetaItem("Location", event.location));
    }

    if (meta.childElementCount > 0) {
        header.append(meta);
    }

    mainCol.append(header);

    const aside = document.createElement("aside");
    aside.className = "ticket-panel";
    aside.setAttribute("aria-label", "Ticket information");

    const panelHeading = document.createElement("h2");
    panelHeading.className = "ticket-panel__heading";
    panelHeading.textContent = "Tickets";
    aside.append(panelHeading);

    const priceText = typeof event.priceDisplay === "string" ? event.priceDisplay.trim() : "";
    if (priceText) {
        const price = document.createElement("p");
        price.className = "ticket-panel__price";
        price.textContent = priceText;
        aside.append(price);
    }

    const note = document.createElement("p");
    note.className = "ticket-panel__note";
    // TODO(Q-07, D-10): Update ticket availability and pricing details once finalized in spec.md.
    note.textContent = "Digital QR pass issued upon checkout.";
    aside.append(note);

    const cta = document.createElement("a");
    cta.className = "btn btn-primary ticket-panel__cta";
    cta.href = `../holder/checkout.html?eventId=${encodeURIComponent(event.id)}`;
    cta.textContent = "Get Tickets";
    aside.append(cta);

    detailContainer.append(mainCol, aside);
    detailContainer.hidden = false;
}

function initEventDetail() {
    const params = new URLSearchParams(window.location.search);
    const rawSlug = params.get("slug");
    const slug = rawSlug ? rawSlug.trim() : "";

    if (!slug) {
        showState(
            "Invalid event link",
            "No event was specified. Browse upcoming events to find what you are looking for."
        );
        return;
    }

    const event = MOCK_EVENTS.find((item) => item.slug === slug);

    if (!event || event.status !== "published") {
        showState(
            "Event not found",
            "This event may have been removed or is not publicly available."
        );
        return;
    }

    const eventTime = Date.parse(event.date);
    if (Number.isNaN(eventTime) || eventTime <= Date.now()) {
        showState(
            "Event unavailable",
            "This event has already passed and is no longer open for discovery."
        );
        return;
    }

    renderEventDetail(event);
}

initEventDetail();
