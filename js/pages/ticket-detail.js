import { requireRole } from "../services/auth.service.js";
import { getTicketById } from "../services/tickets.service.js";
import { formatIsoDate, renderStatePanel, resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

function initTicketDetail() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-tickets" });

    const params = new URLSearchParams(window.location.search);
    const ticketId = params.get("id");
    const stateEl = document.getElementById("ticket-detail-state");
    const contentEl = document.getElementById("ticket-detail-content");

    const res = getTicketById(ticketId);
    if (!res.ok) {
        renderStatePanel(stateEl, {
            title: "Ticket Not Found",
            message: res.error,
            actionLabel: "Back to My Tickets",
            actionHref: "tickets.html"
        });
        return;
    }

    const { ticket, event, owner } = res;
    if (ticket.ownerId !== session.userId) {
        renderStatePanel(stateEl, {
            title: "Access Denied",
            message: "You do not own this ticket.",
            actionLabel: "Back to My Tickets",
            actionHref: "tickets.html"
        });
        return;
    }

    if (stateEl) stateEl.hidden = true;
    if (contentEl) contentEl.hidden = false;

    const bannerEl = document.getElementById("ticket-event-banner");
    if (bannerEl) {
        bannerEl.src = resolveAssetPath(event ? event.banner : "./assets/images/a7x.jpg");
        bannerEl.alt = event ? event.title : "Event banner";
    }

    const badge = document.getElementById("ticket-status-badge");
    if (badge) {
        const badgeVariant = ticket.status === "active"
            ? "active"
            : ticket.status === "transfer_pending"
                ? "pending"
                : "used";
        badge.className = `status-badge status-badge--${badgeVariant}`;
        badge.textContent = ticket.status;
    }

    document.getElementById("ticket-event-title").textContent = event ? event.title : ticket.eventId;
    document.getElementById("ticket-event-date").textContent = event ? formatIsoDate(event.startsAt) : "—";
    document.getElementById("ticket-event-venue").textContent = event ? event.venue : "—";
    document.getElementById("ticket-id-value").textContent = ticket.id;
    document.getElementById("ticket-holder-value").textContent = owner
        ? `${owner.displayName} (${owner.email})`
        : session.displayName;

    const qrLink = document.getElementById("generate-qr-link");
    const qrDisabled = document.getElementById("generate-qr-disabled");
    const transferLink = document.getElementById("transfer-ticket-link");
    const transferDisabled = document.getElementById("transfer-ticket-disabled");
    const actionNote = document.getElementById("ticket-action-note");

    const encodedId = encodeURIComponent(ticket.id);

    if (ticket.status === "active") {
        if (qrLink) {
            qrLink.href = `ticket-qr.html?id=${encodedId}`;
            qrLink.hidden = false;
        }
        if (qrDisabled) qrDisabled.hidden = true;
        if (transferLink) {
            transferLink.href = `ticket-transfer.html?id=${encodedId}`;
            transferLink.textContent = "Transfer Ticket";
            transferLink.hidden = false;
        }
        if (transferDisabled) transferDisabled.hidden = true;
        if (actionNote) actionNote.hidden = true;
    } else if (ticket.status === "transfer_pending") {
        if (qrLink) qrLink.hidden = true;
        if (qrDisabled) qrDisabled.hidden = false;
        if (transferLink) {
            transferLink.href = `ticket-transfer.html?id=${encodedId}`;
            transferLink.textContent = "View Pending Transfer";
            transferLink.hidden = false;
        }
        if (transferDisabled) transferDisabled.hidden = true;
        if (actionNote) {
            actionNote.textContent = "Entry QR generation is disabled while a transfer is pending for this ticket.";
            actionNote.hidden = false;
        }
    } else {
        if (qrLink) qrLink.hidden = true;
        if (qrDisabled) qrDisabled.hidden = false;
        if (transferLink) transferLink.hidden = true;
        if (transferDisabled) transferDisabled.hidden = false;
        if (actionNote) {
            actionNote.textContent = ticket.status === "used"
                ? "This ticket has already been redeemed and can no longer generate QR credentials or be transferred."
                : "Actions are unavailable for this ticket status.";
            actionNote.hidden = false;
        }
    }
}

initTicketDetail();
