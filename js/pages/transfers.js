import { requireRole } from "../services/auth.service.js";
import { listIncomingTransfers } from "../services/transfers.service.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

function getTransferBadgeClass(status) {
    if (status === "pending") return "status-badge status-badge--pending";
    if (status === "accepted") return "status-badge status-badge--active";
    return "status-badge status-badge--used";
}

function initTransfersPage() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-transfers" });

    const stateEl = document.getElementById("transfers-state");
    const listEl = document.getElementById("transfers-list");

    function renderList() {
        const res = listIncomingTransfers(session.userId);
        if (!res.ok) {
            if (listEl) listEl.hidden = true;
            renderStatePanel(stateEl, {
                title: "Unable to Load Transfers",
                message: res.error,
                actionLabel: "Back to My Tickets",
                actionHref: "tickets.html"
            });
            return;
        }

        if (res.items.length === 0) {
            if (listEl) listEl.hidden = true;
            renderStatePanel(stateEl, {
                title: "No Transfer Invitations",
                message: "You have no incoming ticket transfer invitations right now.",
                actionLabel: "Explore Events",
                actionHref: "dashboard.html"
            });
            return;
        }

        if (stateEl) stateEl.hidden = true;
        if (!listEl) return;
        listEl.replaceChildren();
        listEl.hidden = false;

        for (const item of res.items) {
            const { transfer, ticket, event, sender } = item;
            const card = document.createElement("article");
            card.className = "card transfer-item";

            const top = document.createElement("div");
            top.className = "holder-header holder-header--split";

            const info = document.createElement("div");
            const badge = document.createElement("span");
            badge.className = getTransferBadgeClass(transfer.status);
            badge.textContent = transfer.status;

            const title = document.createElement("h2");
            title.className = "event-card__title";
            title.textContent = event ? event.title : (ticket ? ticket.eventId : "Ticket Transfer");

            const meta1 = document.createElement("p");
            meta1.className = "event-card__meta";
            meta1.textContent = `From: ${sender ? `${sender.displayName} (${sender.email})` : transfer.senderId}`;

            const meta2 = document.createElement("p");
            meta2.className = "event-card__meta";
            meta2.textContent = `Ticket ID: ${transfer.ticketId} • Created: ${formatIsoDate(transfer.createdAt)}`;

            info.append(badge, title, meta1, meta2);

            const link = document.createElement("a");
            link.className = transfer.status === "pending" ? "btn btn-primary" : "btn btn-secondary";
            link.href = `transfer-detail.html?id=${encodeURIComponent(transfer.id)}`;
            link.textContent = transfer.status === "pending" ? "Verify & Accept" : "View Details";

            top.append(info, link);
            card.append(top);
            listEl.append(card);
        }
    }

    window.addEventListener("focus", renderList);
    window.addEventListener("storage", renderList);
    renderList();
}

initTransfersPage();
