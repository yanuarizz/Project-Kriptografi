import { requireRole } from "../services/auth.service.js";
import { listOwnedTickets } from "../services/tickets.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";
import { resetDemoStore } from "../utils/prototype-store.js";

const ticketsGrid = document.getElementById("tickets-grid");
const stateSection = document.getElementById("tickets-state");

function initMyTickets() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-tickets" });

    const res = listOwnedTickets(session.userId);
    if (!res.ok) {
        if (ticketsGrid) ticketsGrid.hidden = true;
        renderStatePanel(stateSection, {
            title: res.code === "STORAGE_CORRUPTED" ? "Demo Storage Corrupted" : "Unable to Load Tickets",
            message: res.error,
            actionLabel: res.code === "STORAGE_CORRUPTED" ? "Reset Demo Data" : "Explore Events",
            actionHref: res.code === "STORAGE_CORRUPTED" ? null : "dashboard.html",
            onAction: res.code === "STORAGE_CORRUPTED"
                ? () => {
                    const resetRes = resetDemoStore();
                    if (resetRes.ok) window.location.assign("../public/login.html");
                }
                : null
        });
        return;
    }

    const { tickets, events } = res;
    if (tickets.length === 0) {
        if (ticketsGrid) ticketsGrid.hidden = true;
        renderStatePanel(stateSection, {
            title: "No Tickets Yet",
            message: "You do not own any demo tickets yet. Explore events to claim a ticket.",
            actionLabel: "Explore Events",
            actionHref: "dashboard.html"
        });
        return;
    }

    if (stateSection) stateSection.hidden = true;
    if (!ticketsGrid) return;
    ticketsGrid.replaceChildren();
    ticketsGrid.hidden = false;

    for (const ticket of tickets) {
        const event = events.find((e) => e.id === ticket.eventId);

        const card = document.createElement("article");
        card.className = "card event-card";

        const img = document.createElement("img");
        img.className = "event-card__image";
        img.src = resolveAssetPath(event ? event.banner : "./assets/images/a7x.jpg");
        img.alt = event ? event.title : "Event banner";
        img.loading = "lazy";

        const body = document.createElement("div");
        body.className = "event-card__body";

        const badge = document.createElement("span");
        const badgeVariant = ticket.status === "active"
            ? "active"
            : ticket.status === "transfer_pending"
                ? "pending"
                : "used";
        badge.className = `status-badge status-badge--${badgeVariant}`;
        badge.textContent = ticket.status;

        const title = document.createElement("h2");
        title.className = "event-card__title";
        title.textContent = event ? event.title : ticket.eventId;

        const dateMeta = document.createElement("p");
        dateMeta.className = "event-card__meta";
        dateMeta.textContent = event ? formatIsoDate(event.startsAt) : "—";

        const venueMeta = document.createElement("p");
        venueMeta.className = "event-card__meta";
        venueMeta.textContent = event ? event.venue : "—";

        const idMeta = document.createElement("p");
        idMeta.className = "event-card__meta";
        idMeta.textContent = `Ticket ID: ${ticket.id}`;

        const link = document.createElement("a");
        link.className = "btn btn-primary";
        link.href = `ticket-detail.html?id=${encodeURIComponent(ticket.id)}`;
        link.textContent = "View Ticket";

        body.append(badge, title, dateMeta, venueMeta, idMeta, link);
        card.append(img, body);
        ticketsGrid.append(card);
    }
}

initMyTickets();
