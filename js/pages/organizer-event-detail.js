import { requireRole } from "../services/auth.service.js";
import { computeEventStats, getEventById } from "../services/events.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

function initOrganizerEventDetail() {
    const session = requireRole(["organizer"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "organizer-dashboard" });

    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("id");
    const stateEl = document.getElementById("org-event-state");
    const contentEl = document.getElementById("org-event-content");

    const res = getEventById(eventId);
    if (!res.ok) {
        renderStatePanel(stateEl, {
            title: "Event Not Found",
            message: res.error,
            actionLabel: "Back to My Events",
            actionHref: "dashboard.html"
        });
        return;
    }

    const { event, tickets, users } = res;
    if (event.organizerId !== session.userId) {
        renderStatePanel(stateEl, {
            title: "Access Denied",
            message: "You do not have permission to view this organizer event.",
            actionLabel: "Back to My Events",
            actionHref: "dashboard.html"
        });
        return;
    }

    if (stateEl) stateEl.hidden = true;
    if (contentEl) contentEl.hidden = false;

    const bannerEl = document.getElementById("org-event-banner");
    if (bannerEl) {
        bannerEl.src = resolveAssetPath(event.banner);
        bannerEl.alt = event.title;
    }

    document.getElementById("org-event-title").textContent = event.title;
    document.getElementById("org-event-status").textContent = event.status === "published" ? "Published" : event.status;
    document.getElementById("org-event-date").textContent = formatIsoDate(event.startsAt);
    document.getElementById("org-event-venue").textContent = event.venue;
    document.getElementById("org-event-desc").textContent = event.description || "";

    const stats = computeEventStats(event, tickets);
    document.getElementById("stat-capacity").textContent = String(stats.capacity);
    document.getElementById("stat-available").textContent = String(stats.available);
    document.getElementById("stat-claimed").textContent = String(stats.claimed);
    document.getElementById("stat-used").textContent = String(stats.used);

    const tbody = document.getElementById("inventory-tbody");
    if (tbody) {
        tbody.replaceChildren();
        for (const ticket of tickets) {
            const tr = document.createElement("tr");

            const tdId = document.createElement("td");
            tdId.textContent = ticket.id;

            const tdHolder = document.createElement("td");
            if (ticket.ownerId) {
                const holder = users.find((u) => u.id === ticket.ownerId);
                tdHolder.textContent = holder ? `${holder.displayName} (${holder.email})` : ticket.ownerId;
            } else {
                tdHolder.textContent = "Unassigned";
            }

            const tdStatus = document.createElement("td");
            tdStatus.textContent = ticket.status;

            tr.append(tdId, tdHolder, tdStatus);
            tbody.append(tr);
        }
    }
}

initOrganizerEventDetail();
