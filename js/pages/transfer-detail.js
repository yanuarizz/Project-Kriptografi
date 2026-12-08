import { requireRole } from "../services/auth.service.js";
import {
    declineTransfer,
    getIncomingTransferById,
    verifyAndAcceptTransfer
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

function initTransferDetailPage() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-transfers" });

    const params = new URLSearchParams(window.location.search);
    const transferId = params.get("id");

    const stateEl = document.getElementById("transfer-detail-state");
    const contentEl = document.getElementById("transfer-detail-content");
    const verifySection = document.getElementById("incoming-verify-section");
    const resolvedSection = document.getElementById("incoming-resolved-section");
    const resolvedMsgEl = document.getElementById("incoming-resolved-message");
    const resolvedLinkEl = document.getElementById("incoming-resolved-link");
    const form = document.getElementById("verify-transfer-form");
    const codeInput = document.getElementById("verification-code-input");
    const acceptBtn = document.getElementById("accept-transfer-btn");
    const declineBtn = document.getElementById("decline-transfer-btn");
    const errorEl = document.getElementById("verify-error");
    const successEl = document.getElementById("verify-success");
    const countdownEl = document.getElementById("incoming-countdown");

    let timerId = null;

    function stopTimer() {
        if (timerId !== null) {
            window.clearInterval(timerId);
            timerId = null;
        }
    }

    function renderView() {
        stopTimer();
        const res = getIncomingTransferById(session.userId, transferId);
        if (!res.ok) {
            if (contentEl) contentEl.hidden = true;
            renderStatePanel(stateEl, {
                title: res.code === "FORBIDDEN" ? "Access Denied" : "Transfer Not Found",
                message: res.error,
                actionLabel: "Back to Notifications",
                actionHref: "transfers.html"
            });
            return;
        }

        const { transfer, ticket, event, sender } = res;
        if (stateEl) stateEl.hidden = true;
        if (contentEl) contentEl.hidden = false;

        const badge = document.getElementById("incoming-status-badge");
        if (badge) {
            const variant = transfer.status === "pending"
                ? "pending"
                : transfer.status === "accepted"
                    ? "active"
                    : "used";
            badge.className = `status-badge status-badge--${variant}`;
            badge.textContent = transfer.status;
        }

        document.getElementById("incoming-sender").textContent = sender
            ? `${sender.displayName} (${sender.email})`
            : transfer.senderId;
        document.getElementById("incoming-event").textContent = event ? `${event.title} — ${event.venue}` : (ticket ? ticket.eventId : "—");
        document.getElementById("incoming-event-date").textContent = event ? formatIsoDate(event.startsAt) : "—";
        document.getElementById("incoming-ticket-id").textContent = transfer.ticketId;

        const remainingAttempts = Math.max(0, MAX_TRANSFER_ATTEMPTS - (transfer.failedAttempts || 0));
        document.getElementById("incoming-attempts").textContent = `${remainingAttempts} of ${MAX_TRANSFER_ATTEMPTS}`;

        if (transfer.status === "pending") {
            if (verifySection) verifySection.hidden = false;
            if (resolvedSection) resolvedSection.hidden = true;

            const updateCountdown = () => {
                const remainingMs = new Date(transfer.expiresAt).getTime() - Date.now();
                if (remainingMs <= 0) {
                    renderView();
                    return;
                }
                if (countdownEl) {
                    countdownEl.textContent = `${formatRemainingMmSs(remainingMs)} remaining`;
                }
            };
            updateCountdown();
            timerId = window.setInterval(updateCountdown, 500);
        } else {
            if (verifySection) verifySection.hidden = true;
            if (resolvedSection) resolvedSection.hidden = false;
            if (countdownEl) {
                countdownEl.textContent = transfer.status === "expired" ? "Expired" : "Closed";
            }

            const statusMessages = {
                accepted: "Transfer accepted! Ownership of this ticket has been assigned to your account.",
                expired: "This transfer invitation expired. Ownership remains with the sender.",
                declined: "You declined this transfer invitation. Ownership remains with the sender.",
                cancelled: "This transfer was cancelled. Ownership remains with the sender."
            };
            if (resolvedMsgEl) {
                resolvedMsgEl.textContent = statusMessages[transfer.status] || `Transfer status: ${transfer.status}`;
            }
            if (resolvedLinkEl) {
                if (transfer.status === "accepted") {
                    resolvedLinkEl.href = `ticket-detail.html?id=${encodeURIComponent(transfer.ticketId)}`;
                    resolvedLinkEl.textContent = "Open My Ticket";
                } else {
                    resolvedLinkEl.href = "transfers.html";
                    resolvedLinkEl.textContent = "Back to Notifications";
                }
            }
        }
    }

    if (form) {
        let isSubmitting = false;
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            if (isSubmitting) return;
            if (errorEl) {
                errorEl.hidden = true;
                errorEl.textContent = "";
            }

            isSubmitting = true;
            if (acceptBtn) acceptBtn.disabled = true;

            const res = verifyAndAcceptTransfer(session.userId, transferId, codeInput?.value);
            isSubmitting = false;
            if (acceptBtn) acceptBtn.disabled = false;

            if (!res.ok) {
                if (errorEl) {
                    errorEl.textContent = res.error;
                    errorEl.hidden = false;
                }
                if (res.code === "MAX_ATTEMPTS_EXCEEDED" || res.code === "TRANSFER_EXPIRED" || res.code === "NOT_PENDING") {
                    renderView();
                } else {
                    // Refresh remaining attempts counter
                    const latest = getIncomingTransferById(session.userId, transferId);
                    if (latest.ok) {
                        const rem = Math.max(0, MAX_TRANSFER_ATTEMPTS - (latest.transfer.failedAttempts || 0));
                        const attEl = document.getElementById("incoming-attempts");
                        if (attEl) attEl.textContent = `${rem} of ${MAX_TRANSFER_ATTEMPTS}`;
                    }
                }
                return;
            }

            stopTimer();
            if (successEl) {
                successEl.textContent = "Transfer accepted! Redirecting to your Ticket Detail...";
                successEl.hidden = false;
            }
            if (acceptBtn) acceptBtn.disabled = true;
            if (declineBtn) declineBtn.disabled = true;

            window.setTimeout(() => {
                window.location.assign(`ticket-detail.html?id=${encodeURIComponent(res.ticket.id)}`);
            }, 600);
        });
    }

    if (declineBtn) {
        declineBtn.addEventListener("click", () => {
            if (errorEl) {
                errorEl.hidden = true;
                errorEl.textContent = "";
            }
            const res = declineTransfer(session.userId, transferId);
            if (!res.ok) {
                if (errorEl) {
                    errorEl.textContent = res.error;
                    errorEl.hidden = false;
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

initTransferDetailPage();
