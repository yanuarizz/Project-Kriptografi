import { requireRole } from "../services/auth.service.js";
import { computeEventStats, getEventById } from "../services/events.service.js";
import { claimTicket, MAX_TICKETS_PER_HOLDER_PER_EVENT } from "../services/tickets.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

function initHolderEventDetail() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-dashboard" });

    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("id");
    const stateEl = document.getElementById("holder-event-state");
    const contentEl = document.getElementById("holder-event-content");

    const res = getEventById(eventId);
    if (!res.ok) {
        renderStatePanel(stateEl, {
            title: "Event Not Found",
            message: res.error,
            actionLabel: "Explore Events",
            actionHref: "dashboard.html"
        });
        return;
    }

    const { event, tickets } = res;
    if (event.status !== "published") {
        renderStatePanel(stateEl, {
            title: "Event Unavailable",
            message: "This event is not currently published.",
            actionLabel: "Explore Events",
            actionHref: "dashboard.html"
        });
        return;
    }

    if (stateEl) stateEl.hidden = true;
    if (contentEl) contentEl.hidden = false;

    const bannerEl = document.getElementById("holder-event-banner");
    if (bannerEl) {
        bannerEl.src = resolveAssetPath(event.banner);
        bannerEl.alt = event.title;
    }

    document.getElementById("holder-event-title").textContent = event.title;
    document.getElementById("holder-event-date").textContent = formatIsoDate(event.startsAt);
    document.getElementById("holder-event-venue").textContent = event.venue;
    document.getElementById("holder-event-desc").textContent = event.description || "";

    const stats = computeEventStats(event, tickets);
    const holderCount = tickets.filter((t) => t.ownerId === session.userId).length;
    const availEl = document.getElementById("holder-event-availability");
    const claimBtn = document.getElementById("claim-ticket-btn");
    const statusEl = document.getElementById("claim-status");

    if (availEl) {
        availEl.textContent = stats.available > 0
            ? `${stats.available} of ${stats.capacity} tickets available (You own ${holderCount}/${MAX_TICKETS_PER_HOLDER_PER_EVENT})`
            : "No tickets remaining";
    }

    if (claimBtn) {
        if (stats.available <= 0) {
            claimBtn.disabled = true;
            claimBtn.textContent = "No Tickets Remaining";
        } else if (holderCount >= MAX_TICKETS_PER_HOLDER_PER_EVENT) {
            claimBtn.disabled = true;
            claimBtn.textContent = `Limit Reached (${MAX_TICKETS_PER_HOLDER_PER_EVENT}/${MAX_TICKETS_PER_HOLDER_PER_EVENT})`;
        }

        let isClaiming = false;
        claimBtn.addEventListener("click", () => {
            if (isClaiming || claimBtn.disabled) return;
            isClaiming = true;
            claimBtn.disabled = true;

            const claimRes = claimTicket(session.userId, event.id);
            if (!claimRes.ok) {
                isClaiming = false;
                claimBtn.disabled = false;
                if (statusEl) {
                    statusEl.textContent = claimRes.error;
                    statusEl.className = "auth-status auth-status--error";
                    statusEl.hidden = false;
                }
                return;
            }

            if (statusEl) {
                statusEl.textContent = "Ticket claimed! Redirecting to Ticket Detail...";
                statusEl.className = "auth-status auth-status--info";
                statusEl.hidden = false;
            }

            window.location.assign(`ticket-detail.html?id=${encodeURIComponent(claimRes.ticket.id)}`);
        });
    }
}

initHolderEventDetail();
