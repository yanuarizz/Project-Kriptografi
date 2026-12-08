import { requireRole } from "../services/auth.service.js";
import { computeEventStats, listOrganizerEvents } from "../services/events.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

const eventsGrid = document.getElementById("organizer-events-grid");
const statusSection = document.getElementById("organizer-status");

function initOrganizerDashboard() {
    const session = requireRole(["organizer"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "organizer-dashboard" });

    const subtitle = document.getElementById("organizer-subtitle");
    if (subtitle) {
        subtitle.textContent = `Manage events and ticket inventory for ${session.displayName}.`;
    }

    const res = listOrganizerEvents(session.userId);
    if (!res.ok) {
        if (eventsGrid) eventsGrid.hidden = true;
        renderStatePanel(statusSection, {
            title: "Unable to Load Events",
            message: res.error,
            actionLabel: "Create Event",
            actionHref: "create-event.html"
        });
        return;
    }

    const { events, tickets } = res;
    if (events.length === 0) {
        if (eventsGrid) eventsGrid.hidden = true;
        renderStatePanel(statusSection, {
            title: "No Events Created Yet",
            message: "Create your first event to issue demo tickets for holders.",
            actionLabel: "Create Event",
            actionHref: "create-event.html"
        });
        return;
    }

    if (statusSection) statusSection.hidden = true;
    if (!eventsGrid) return;
    eventsGrid.replaceChildren();
    eventsGrid.hidden = false;

    for (const event of events) {
        const eventTickets = tickets.filter((t) => t.eventId === event.id);
        const stats = computeEventStats(event, eventTickets);

        const card = document.createElement("article");
        card.className = "card event-card";

        const img = document.createElement("img");
        img.className = "event-card__image";
        img.src = resolveAssetPath(event.banner);
        img.alt = event.title;
        img.loading = "lazy";

        const body = document.createElement("div");
        body.className = "event-card__body";

        const badge = document.createElement("span");
        badge.className = "status-badge status-badge--active";
        badge.textContent = event.status === "published" ? "Published" : event.status;

        const title = document.createElement("h2");
        title.className = "event-card__title";
        title.textContent = event.title;

        const dateMeta = document.createElement("p");
        dateMeta.className = "event-card__meta";
        dateMeta.textContent = formatIsoDate(event.startsAt);

        const venueMeta = document.createElement("p");
        venueMeta.className = "event-card__meta";
        venueMeta.textContent = event.venue;

        const capMeta = document.createElement("p");
        capMeta.className = "event-card__meta";
        capMeta.textContent = `Claimed: ${stats.claimed} / ${stats.capacity}`;

        const link = document.createElement("a");
        link.className = "btn btn-secondary";
        link.href = `event-detail.html?id=${encodeURIComponent(event.id)}`;
        link.textContent = "View Event";

        body.append(badge, title, dateMeta, venueMeta, capMeta, link);
        card.append(img, body);
        eventsGrid.append(card);
    }
}

initOrganizerDashboard();
