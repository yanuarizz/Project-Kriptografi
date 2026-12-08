import { MOCK_EVENTS } from "../data/events.mock.js";

const searchForm = document.getElementById("events-search-form");
const searchInput = document.getElementById("events-search-input");
const categoryList = document.getElementById("category-filter-list");
const eventsGrid = document.getElementById("events-grid");
const eventsCount = document.getElementById("events-count");
const emptyState = document.getElementById("events-empty");
const resetFiltersBtn = document.getElementById("reset-filters-btn");

const state = {
    category: "",
    q: ""
};

function slugifyCategory(category) {
    return String(category || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function resolveAssetPath(path) {
    if (!path) return "";
    if (path.startsWith("./")) {
        return `../../${path.slice(2)}`;
    }
    return path;
}

function createEventCard(event) {
    const article = document.createElement("article");
    article.className = "event-card";

    const link = document.createElement("a");
    link.className = "event-card__link";
    link.href = `event-detail.html?slug=${encodeURIComponent(event.slug)}`;

    const media = document.createElement("div");
    media.className = "event-card__media";
    if (event.image) {
        const image = document.createElement("img");
        image.src = resolveAssetPath(event.image);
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

    if (event.dateDisplay) {
        const dateEl = document.createElement("span");
        dateEl.textContent = event.dateDisplay;
        meta.append(dateEl);
    }

    if (event.location) {
        const locationEl = document.createElement("span");
        locationEl.textContent = event.location;
        meta.append(locationEl);
    }

    body.append(category, title, meta);

    const priceText = typeof event.priceDisplay === "string" ? event.priceDisplay.trim() : "";
    if (priceText) {
        const price = document.createElement("p");
        price.className = "event-card__price";
        price.textContent = priceText;
        body.append(price);
    }

    link.append(media, body);
    article.append(link);

    return article;
}

function getFilteredEvents() {
    const now = Date.now();
    const query = state.q.trim().toLowerCase();
    const selectedCategory = slugifyCategory(state.category);

    return MOCK_EVENTS
        .filter((event) => {
            if (event.status !== "published") return false;
            const eventTime = Date.parse(event.date);
            if (Number.isNaN(eventTime) || eventTime <= now) return false;

            if (selectedCategory && slugifyCategory(event.category) !== selectedCategory) {
                return false;
            }

            if (query) {
                const haystack = [
                    event.title,
                    event.category,
                    event.location
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                if (!haystack.includes(query)) {
                    return false;
                }
            }

            return true;
        })
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

function getValidCategorySlugs() {
    if (!categoryList) return new Set([""]);
    const chips = categoryList.querySelectorAll(".category-chip");
    const slugs = new Set();
    chips.forEach((chip) => {
        slugs.add(slugifyCategory(chip.dataset.category || ""));
    });
    return slugs;
}

const VALID_CATEGORIES = getValidCategorySlugs();

function syncUrlParams(historyMode = "replace") {
    const params = new URLSearchParams();
    if (state.category) {
        params.set("category", state.category);
    }
    if (state.q.trim()) {
        params.set("q", state.q.trim());
    }

    const queryString = params.toString();
    const newUrl = queryString
        ? `${window.location.pathname}?${queryString}`
        : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;

    if (newUrl === currentUrl) return;

    if (historyMode === "push") {
        window.history.pushState(null, "", newUrl);
    } else {
        window.history.replaceState(null, "", newUrl);
    }
}

function updateCategoryChips() {
    if (!categoryList) return;
    const chips = categoryList.querySelectorAll(".category-chip");
    const activeSlug = slugifyCategory(state.category);

    chips.forEach((chip) => {
        const chipSlug = slugifyCategory(chip.dataset.category || "");
        const isActive = chipSlug === activeSlug;
        chip.classList.toggle("is-active", isActive);
        chip.setAttribute("aria-pressed", String(isActive));
    });
}

function renderEvents() {
    if (!eventsGrid || !emptyState || !eventsCount) return;

    const events = getFilteredEvents();
    eventsGrid.replaceChildren();

    const countLabel = events.length === 1 ? "1 event found" : `${events.length} events found`;
    eventsCount.textContent = countLabel;

    if (events.length === 0) {
        eventsGrid.hidden = true;
        emptyState.hidden = false;
        return;
    }

    eventsGrid.hidden = false;
    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const event of events) {
        fragment.append(createEventCard(event));
    }
    eventsGrid.append(fragment);
}

function applyStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const rawCategory = params.get("category");
    const normalizedCategory = slugifyCategory(rawCategory || "");
    const isValidCategory = VALID_CATEGORIES.has(normalizedCategory);

    state.category = isValidCategory ? normalizedCategory : "";
    state.q = params.get("q") || "";

    if (rawCategory !== null && !isValidCategory) {
        syncUrlParams("replace");
    }

    if (searchInput) {
        searchInput.value = state.q;
    }

    updateCategoryChips();
    renderEvents();
}

if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        state.q = searchInput.value;
        syncUrlParams("push");
        renderEvents();
    });

    searchInput.addEventListener("input", () => {
        state.q = searchInput.value;
        syncUrlParams("replace");
        renderEvents();
    });
}

if (categoryList) {
    categoryList.addEventListener("click", (event) => {
        const chip = event.target.closest(".category-chip");
        if (!chip) return;

        state.category = slugifyCategory(chip.dataset.category || "");
        updateCategoryChips();
        syncUrlParams("push");
        renderEvents();
    });
}

if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
        state.category = "";
        state.q = "";
        if (searchInput) {
            searchInput.value = "";
        }
        updateCategoryChips();
        syncUrlParams("push");
        renderEvents();
    });
}

window.addEventListener("popstate", () => {
    applyStateFromUrl();
});

applyStateFromUrl();
