import { requireRole } from "../services/auth.service.js";
import {
    cancelTransfer,
    getSenderTransferForTicket,
    initiateTransfer
} from "../services/transfers.service.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";
import { MAX_TRANSFER_ATTEMPTS } from "../utils/store-helpers.js";

function formatRemainingMmSs(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function initTicketTransferPage() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-tickets" });

    const params = new URLSearchParams(window.location.search);
    const ticketId = params.get("id");

    const backLink = document.getElementById("transfer-back-link");
    if (backLink && ticketId) {
        backLink.href = `ticket-detail.html?id=${encodeURIComponent(ticketId)}`;
    }

    const stateEl = document.getElementById("transfer-state");
    const workspaceEl = document.getElementById("transfer-workspace");
    const formSection = document.getElementById("transfer-form-section");
    const pendingSection = document.getElementById("transfer-pending-section");
    const transferForm = document.getElementById("transfer-form");
    const recipientInput = document.getElementById("recipient-input");
    const formErrorEl = document.getElementById("transfer-form-error");
    const startBtn = document.getElementById("start-transfer-btn");
    const cancelBtn = document.getElementById("cancel-transfer-btn");
    const pendingErrorEl = document.getElementById("pending-action-error");
    const countdownEl = document.getElementById("transfer-expiry-countdown");

    let countdownTimerId = null;

    function stopTimer() {
        if (countdownTimerId !== null) {
            window.clearInterval(countdownTimerId);
            countdownTimerId = null;
        }
    }

    function renderView() {
        stopTimer();
        const res = getSenderTransferForTicket(session.userId, ticketId);

        if (!res.ok) {
            if (workspaceEl) workspaceEl.hidden = true;
            renderStatePanel(stateEl, {
                title: res.code === "FORBIDDEN" ? "Access Denied" : "Ticket Not Found",
                message: res.error,
                actionLabel: "Back to My Tickets",
                actionHref: "tickets.html"
            });
            return;
        }

        const { ticket, event, pendingTransfer, recipient } = res;

        if (ticket.status === "used") {
            if (workspaceEl) workspaceEl.hidden = true;
            renderStatePanel(stateEl, {
                title: "Ticket Already Used",
                message: "Used tickets cannot be transferred.",
                actionLabel: "Back to Ticket Detail",
                actionHref: `ticket-detail.html?id=${encodeURIComponent(ticket.id)}`
            });
            return;
        }

        if (stateEl) stateEl.hidden = true;
        if (workspaceEl) workspaceEl.hidden = false;

        document.getElementById("transfer-event-title").textContent = event ? event.title : ticket.eventId;
        document.getElementById("transfer-event-date").textContent = event ? formatIsoDate(event.startsAt) : "—";
        document.getElementById("transfer-ticket-id").textContent = ticket.id;
        document.getElementById("transfer-ticket-status").textContent = ticket.status;

        if (pendingTransfer) {
            if (formSection) formSection.hidden = true;
            if (pendingSection) pendingSection.hidden = false;

            document.getElementById("pending-recipient-name").textContent = recipient
                ? `${recipient.displayName} (${recipient.email})`
                : pendingTransfer.recipientId;
            document.getElementById("sender-verification-code").textContent = pendingTransfer.demoCode;
            const remainingAttempts = Math.max(0, MAX_TRANSFER_ATTEMPTS - (pendingTransfer.failedAttempts || 0));
            document.getElementById("pending-attempts-info").textContent =
                `Failed attempts: ${pendingTransfer.failedAttempts || 0} of ${MAX_TRANSFER_ATTEMPTS} (${remainingAttempts} remaining).`;

            if (cancelBtn) {
                cancelBtn.dataset.transferId = pendingTransfer.id;
            }

            const updateCountdown = () => {
                const remainingMs = new Date(pendingTransfer.expiresAt).getTime() - Date.now();
                if (remainingMs <= 0) {
                    renderView();
                    return;
                }
                if (countdownEl) {
                    countdownEl.textContent = `Expires in ${formatRemainingMmSs(remainingMs)}`;
                }
            };
            updateCountdown();
            countdownTimerId = window.setInterval(updateCountdown, 500);
        } else {
            if (pendingSection) pendingSection.hidden = true;
            if (formSection) formSection.hidden = false;
        }
    }

    if (transferForm) {
        let isSubmitting = false;
        transferForm.addEventListener("submit", (e) => {
            e.preventDefault();
            if (isSubmitting) return;
            if (formErrorEl) {
                formErrorEl.hidden = true;
                formErrorEl.textContent = "";
            }

            isSubmitting = true;
            if (startBtn) startBtn.disabled = true;

            const res = initiateTransfer(session.userId, ticketId, recipientInput?.value);
            isSubmitting = false;
            if (startBtn) startBtn.disabled = false;

            if (!res.ok) {
                if (formErrorEl) {
                    formErrorEl.textContent = res.error;
                    formErrorEl.hidden = false;
                }
                return;
            }

            if (recipientInput) recipientInput.value = "";
            renderView();
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
            const transferId = cancelBtn.dataset.transferId;
            if (!transferId) return;
            if (pendingErrorEl) {
                pendingErrorEl.hidden = true;
                pendingErrorEl.textContent = "";
            }
            const res = cancelTransfer(session.userId, transferId);
            if (!res.ok) {
                if (pendingErrorEl) {
                    pendingErrorEl.textContent = res.error;
                    pendingErrorEl.hidden = false;
                }
                return;
            }
            renderView();
        });
    }

    window.addEventListener("focus", renderView);
    window.addEventListener("storage", renderView);
    window.addEventListener("pagehide", stopTimer);
    renderView();
}

initTicketTransferPage();
