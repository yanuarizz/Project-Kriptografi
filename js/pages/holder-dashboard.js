import { requireRole } from "../services/auth.service.js";
import { computeEventStats, listPublishedEvents } from "../services/events.service.js";
import { listOwnedTickets } from "../services/tickets.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

function initHolderDashboard() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-dashboard" });

    // Section 2: My Tickets preview
    const ownedGrid = document.getElementById("holder-owned-grid");
    const ownedEmpty = document.getElementById("holder-owned-empty");
    const ownedRes = listOwnedTickets(session.userId);

    if (!ownedRes.ok) {
        renderStatePanel(ownedEmpty, { title: "Unable to Load Tickets", message: ownedRes.error });
    } else if (ownedRes.tickets.length === 0) {
        renderStatePanel(ownedEmpty, {
            title: "No Tickets Claimed Yet",
            message: "Explore upcoming events below to claim your first demo ticket."
        });
    } else if (ownedGrid) {
        ownedEmpty.hidden = true;
        ownedGrid.hidden = false;
        ownedGrid.replaceChildren();

        for (const ticket of ownedRes.tickets.slice(0, 3)) {
            const event = ownedRes.events.find((e) => e.id === ticket.eventId);
            const card = document.createElement("article");
            card.className = "card ticket-card";

            const img = document.createElement("img");
            img.className = "event-card__image";
            img.src = resolveAssetPath(event ? event.banner : "./assets/images/a7x.jpg");
            img.alt = event ? event.title : "Event banner";
            img.loading = "lazy";

            const body = document.createElement("div");
            body.className = "event-card__body";

            const title = document.createElement("h3");
            title.className = "ticket-card__title";
            title.textContent = event ? event.title : ticket.eventId;

            const dateMeta = document.createElement("p");
            dateMeta.className = "ticket-card__meta";
            dateMeta.textContent = event ? formatIsoDate(event.startsAt) : "—";

            const badge = document.createElement("span");
            const badgeVariant = ticket.status === "active"
                ? "active"
                : ticket.status === "transfer_pending"
                    ? "pending"
                    : "used";
            badge.className = `status-badge status-badge--${badgeVariant}`;
            badge.textContent = ticket.status;

            const link = document.createElement("a");
            link.className = "btn btn-secondary";
            link.href = `ticket-detail.html?id=${encodeURIComponent(ticket.id)}`;
            link.textContent = "View Ticket";

            body.append(title, dateMeta, badge, link);
            card.append(img, body);
            ownedGrid.append(card);
        }
    }

    // Section 3: Upcoming Events
    const eventsGrid = document.getElementById("holder-events-grid");
    const eventsEmpty = document.getElementById("holder-events-empty");
    const eventsRes = listPublishedEvents();

    if (!eventsRes.ok) {
        renderStatePanel(eventsEmpty, { title: "Unable to Load Events", message: eventsRes.error });
    } else if (eventsRes.events.length === 0) {
        renderStatePanel(eventsEmpty, {
            title: "No Upcoming Events",
            message: "Check back later for newly published demo events."
        });
    } else if (eventsGrid) {
        eventsEmpty.hidden = true;
        eventsGrid.hidden = false;
        eventsGrid.replaceChildren();

        for (const event of eventsRes.events) {
            const eventTickets = eventsRes.tickets.filter((t) => t.eventId === event.id);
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

            const title = document.createElement("h3");
            title.className = "event-card__title";
            title.textContent = event.title;

            const dateMeta = document.createElement("p");
            dateMeta.className = "event-card__meta";
            dateMeta.textContent = formatIsoDate(event.startsAt);

            const venueMeta = document.createElement("p");
            venueMeta.className = "event-card__meta";
            venueMeta.textContent = event.venue;

            const availMeta = document.createElement("p");
            availMeta.className = "event-card__meta";
            availMeta.textContent = stats.available > 0
                ? `${stats.available} tickets available`
                : "No tickets remaining";

            const link = document.createElement("a");
            link.className = "btn btn-primary";
            link.href = `event-detail.html?id=${encodeURIComponent(event.id)}`;
            link.textContent = "View Event";

            body.append(title, dateMeta, venueMeta, availMeta, link);
            card.append(img, body);
            eventsGrid.append(card);
        }
    }
}

initHolderDashboard();
