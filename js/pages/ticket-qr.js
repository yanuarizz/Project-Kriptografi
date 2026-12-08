import { requireRole } from "../services/auth.service.js";
import { getOrRotateCredential } from "../services/qr-credentials.service.js";
import { getTicketById } from "../services/tickets.service.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";
import { getQrCapabilities } from "../utils/qr-adapter.js";
import { CREDENTIAL_TTL_MS } from "../utils/store-helpers.js";

function renderDemoQr(canvas, seedText) {
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 25;
    const cell = 10;
    const padding = 20;

    // Generate a deterministic visual seed.
    let seed = 0;

    for (const char of seedText) {
        seed = (Math.imul(31, seed) +
            char.charCodeAt(0)) >>> 0;
    }

    function nextRandom() {
        seed = (
            Math.imul(seed, 1664525) +
            1013904223
        ) >>> 0;

        return seed / 4294967296;
    }

    // Clear previous pattern.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#111111";

    // Draw simulated QR modules.
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const reserved =
                (x < 8 && y < 8) ||
                (x >= size - 8 && y < 8) ||
                (x < 8 && y >= size - 8);

            if (!reserved && nextRandom() > 0.5) {
                ctx.fillRect(
                    padding + x * cell,
                    padding + y * cell,
                    cell,
                    cell
                );
            }
        }
    }

    // Draw three QR-like corner markers.
    function drawMarker(x, y) {
        const px = padding + x * cell;
        const py = padding + y * cell;

        ctx.fillStyle = "#111111";
        ctx.fillRect(px, py, 70, 70);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px + 10, py + 10, 50, 50);

        ctx.fillStyle = "#111111";
        ctx.fillRect(px + 20, py + 20, 30, 30);
    }

    drawMarker(0, 0);
    drawMarker(size - 7, 0);
    drawMarker(0, size - 7);
}

function initTicketQrPage() {
    const session = requireRole(["holder"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "holder-tickets" });

    const params = new URLSearchParams(window.location.search);
    const ticketId = params.get("id");

    const backLink = document.getElementById("qr-back-link");
    if (backLink && ticketId) {
        backLink.href = `ticket-detail.html?id=${encodeURIComponent(ticketId)}`;
    }

    const stateEl = document.getElementById("qr-state");
    const contentEl = document.getElementById("qr-content");
    const eventTitleEl = document.getElementById("qr-event-title");
    const eventMetaEl = document.getElementById("qr-event-meta");
    const statusBadgeEl = document.getElementById("qr-status-badge");
    const ticketIdEl = document.getElementById("qr-ticket-id");
    const holderEl = document.getElementById("qr-holder-identity");
    const credIdEl = document.getElementById("qr-credential-id");
    const versionEl = document.getElementById("qr-ownership-version");
    const countdownEl = document.getElementById("qr-countdown-text");
    const progressBarEl = document.getElementById("qr-progress-bar");
    const encoderNoticeEl = document.getElementById("qr-encoder-notice");
    const tokenOutputEl = document.getElementById("qr-token-output");
    const copyBtn = document.getElementById("copy-credential-btn");
    const rotateBtn = document.getElementById("rotate-now-btn");
    const copyFeedbackEl = document.getElementById("copy-feedback");

    const caps = getQrCapabilities();
    if (encoderNoticeEl && !caps.encoderAvailable) {
        encoderNoticeEl.hidden = false;
    }

    let activeCredential = null;
    let tickTimerId = null;
    let isStopped = false;

    function stopTimers() {
        if (tickTimerId !== null) {
            window.clearInterval(tickTimerId);
            tickTimerId = null;
        }
    }

    function showBlockedState(title, message) {
        isStopped = true;
        stopTimers();
        if (contentEl) contentEl.hidden = true;
        renderStatePanel(stateEl, {
            title,
            message,
            actionLabel: "Back to My Tickets",
            actionHref: "tickets.html"
        });
    }

    function renderCredential(result) {
        activeCredential = result.credential;
        const { ticket, event, owner } = result;

        if (stateEl) stateEl.hidden = true;
        if (contentEl) contentEl.hidden = false;

        if (eventTitleEl) eventTitleEl.textContent = event ? event.title : ticket.eventId;
        if (eventMetaEl) {
            eventMetaEl.textContent = event
                ? `${formatIsoDate(event.startsAt)} • ${event.venue}`
                : "Event schedule unavailable";
        }
        if (statusBadgeEl) {
            statusBadgeEl.className = "status-badge status-badge--active";
            statusBadgeEl.textContent = "Active Credential";
        }
        if (ticketIdEl) ticketIdEl.textContent = ticket.id;
        if (holderEl) {
            holderEl.textContent = owner
                ? `${owner.displayName} (${owner.email})`
                : `${session.displayName} (${session.email})`;
        }
        if (credIdEl) credIdEl.textContent = activeCredential.id;
        if (versionEl) versionEl.textContent = `v${activeCredential.ownershipVersion}`;
        if (tokenOutputEl) tokenOutputEl.value = activeCredential.demoToken;
        renderDemoQr(
            document.getElementById("demo-qr-canvas"),
            activeCredential.id
        );

        updateCountdownDisplay();
    }

    function ensureValidCredential({ forceRotate = false } = {}) {
        if (isStopped) return;

        const res = getOrRotateCredential(session.userId, ticketId, {
            forceRotate,
            nowMs: Date.now()
        });

        if (!res.ok) {
            const titleMap = {
                FORBIDDEN: "Access Denied",
                ALREADY_USED: "Ticket Already Used",
                TRANSFER_PENDING: "Transfer Pending",
                NOT_FOUND: "Ticket Not Found"
            };
            showBlockedState(titleMap[res.code] || "Credential Unavailable", res.error);
            return;
        }

        renderCredential(res);
    }

    function updateCountdownDisplay() {
        if (isStopped || !activeCredential) return;

        const nowMs = Date.now();
        const expiresAtMs = new Date(activeCredential.expiresAt).getTime();
        const remainingMs = Math.max(0, expiresAtMs - nowMs);

        if (remainingMs <= 0) {
            // Recheck ticket state before rotating
            const checkRes = getTicketById(ticketId);
            if (!checkRes.ok) {
                showBlockedState("Ticket Not Found", checkRes.error);
                return;
            }
            if (checkRes.ticket.ownerId !== session.userId) {
                showBlockedState("Ownership Changed", "You no longer own this ticket.");
                return;
            }
            if (checkRes.ticket.status !== "active") {
                showBlockedState(
                    checkRes.ticket.status === "used" ? "Ticket Redeemed" : "Credential Stopped",
                    `Ticket status is now "${checkRes.ticket.status}". Credential rotation stopped.`
                );
                return;
            }

            ensureValidCredential({ forceRotate: true });
            return;
        }

        const secondsLeft = Math.ceil(remainingMs / 1000);
        const pct = Math.max(0, Math.min(100, (remainingMs / CREDENTIAL_TTL_MS) * 100));

        if (countdownEl) {
            countdownEl.textContent = `Rotates in ${secondsLeft}s`;
        }
        if (progressBarEl) {
            progressBarEl.style.width = `${pct.toFixed(1)}%`;
        }
    }

    function handleVisibilityOrFocus() {
        if (isStopped || document.visibilityState === "hidden") return;
        ensureValidCredential({ forceRotate: false });
    }

    if (copyBtn && tokenOutputEl) {
        copyBtn.addEventListener("click", async () => {
            if (!tokenOutputEl.value) return;
            try {
                if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                    await navigator.clipboard.writeText(tokenOutputEl.value);
                } else {
                    tokenOutputEl.select();
                    document.execCommand("copy");
                }
                if (copyFeedbackEl) {
                    copyFeedbackEl.textContent = "Demo credential copied to clipboard.";
                    copyFeedbackEl.hidden = false;
                }
            } catch {
                if (copyFeedbackEl) {
                    copyFeedbackEl.textContent = "Select and copy the token manually from the field above.";
                    copyFeedbackEl.hidden = false;
                }
            }
        });
    }

    if (rotateBtn) {
        rotateBtn.addEventListener("click", () => {
            ensureValidCredential({ forceRotate: true });
            if (copyFeedbackEl) copyFeedbackEl.hidden = true;
        });
    }

    ensureValidCredential({ forceRotate: false });

    if (!isStopped) {
        tickTimerId = window.setInterval(() => {
            // Periodically verify ticket status/ownership even before 30s expires
            const checkRes = getTicketById(ticketId);
            if (!checkRes.ok || checkRes.ticket.ownerId !== session.userId || checkRes.ticket.status !== "active") {
                ensureValidCredential({ forceRotate: false });
                return;
            }
            updateCountdownDisplay();
        }, 250);

        document.addEventListener("visibilitychange", handleVisibilityOrFocus);
        window.addEventListener("focus", handleVisibilityOrFocus);
        window.addEventListener("storage", handleVisibilityOrFocus);
        window.addEventListener("pagehide", stopTimers);
        window.addEventListener("beforeunload", stopTimers);
    }
}

initTicketQrPage();
