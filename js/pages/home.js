import { MOCK_EVENTS } from "../data/events.mock.js";

const MAX_UPCOMING_EVENTS = 6;

function createEventCard(event) {
    const article = document.createElement("article");
    article.className = "event-card";

    const link = document.createElement("a");
    link.className = "event-card__link";
    link.href = `pages/public/event-detail.html?slug=${encodeURIComponent(event.slug)}`;

    const media = document.createElement("div");
    media.className = "event-card__media";
    if (event.image) {
        const image = document.createElement("img");
        image.src = event.image;
        image.alt = event.title;
        image.loading = "lazy";
        image.className = "event-card__image";
        media.append(image);
    } else {
        media.setAttribute("aria-hidden", "true");
    }

    const body = document.createElement("div");
    body.className = "event-card__body";

    const category = document.createElement("span");
    category.className = "event-card__category";
    category.textContent = event.category;

    const title = document.createElement("h3");
    title.className = "event-card__title";
    title.textContent = event.title;

    const meta = document.createElement("div");
    meta.className = "event-card__meta";

    const dateEl = document.createElement("span");
    dateEl.textContent = event.dateDisplay;

    const locationEl = document.createElement("span");
    locationEl.textContent = event.location;

    meta.append(dateEl, locationEl);

    const price = document.createElement("p");
    price.className = "event-card__price";
    price.textContent = event.priceDisplay;

    body.append(category, title, meta, price);
    link.append(media, body);
    article.append(link);

    return article;
}

function renderUpcomingEvents() {
    const grid = document.getElementById("upcoming-events-grid");
    if (!grid) return;

    const now = Date.now();
    const publishedEvents = MOCK_EVENTS
        .filter((event) => {
            if (event.status !== "published") return false;
            const eventTime = Date.parse(event.date);
            return !Number.isNaN(eventTime) && eventTime > now;
        })
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
        .slice(0, MAX_UPCOMING_EVENTS);

    grid.replaceChildren();

    if (publishedEvents.length === 0) {
        const empty = document.createElement("p");
        empty.className = "events-empty";
        empty.textContent = "No upcoming events are available right now.";
        grid.append(empty);
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const event of publishedEvents) {
        fragment.append(createEventCard(event));
    }
    grid.append(fragment);
}

renderUpcomingEvents();