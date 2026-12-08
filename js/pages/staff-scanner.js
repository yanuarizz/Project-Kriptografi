import { requireRole } from "../services/auth.service.js";
import { computeEventStats, listPublishedEvents } from "../services/events.service.js";
import {
    VALIDATION_FIXTURES,
    runAllValidationFixtures,
    runValidationFixture
} from "../services/validation-fixtures.service.js";
import {
    listScanHistory,
    validateAndConsumeCredential
} from "../services/validation.service.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";
import { createBarcodeDetector, getQrCapabilities } from "../utils/qr-adapter.js";

let activeStream = null;
let decodeTimerId = null;
let lastDecodedToken = "";
let lastDecodedAtMs = 0;

function stopCameraStream() {
    if (decodeTimerId !== null) {
        window.clearInterval(decodeTimerId);
        decodeTimerId = null;
    }

    if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
        activeStream = null;
    }

    const videoEl = document.getElementById("scanner-video");
    const placeholderEl = document.getElementById("scanner-placeholder");
    const startBtn = document.getElementById("start-camera-btn");
    const stopBtn = document.getElementById("stop-camera-btn");

    if (videoEl) {
        videoEl.srcObject = null;
        videoEl.hidden = true;
    }
    if (placeholderEl) placeholderEl.hidden = false;
    if (startBtn) {
        startBtn.hidden = false;
        startBtn.disabled = false;
    }
    if (stopBtn) stopBtn.hidden = true;
}

function getToneIcon(tone) {
    if (tone === "success") return "\u2713";
    if (tone === "warning") return "!";
    return "\u2715";
}

function renderValidationResult(result, { modeLabel = "DEMO VALIDATION" } = {}) {
    const panel = document.getElementById("validation-result-panel");
    const iconEl = document.getElementById("validation-result-icon");
    const badgeEl = document.getElementById("validation-sim-badge");
    const statusEl = document.getElementById("validation-result-status");
    const decisionEl = document.getElementById("validation-result-decision");
    const descEl = document.getElementById("validation-result-desc");
    const infoEl = document.getElementById("validation-ticket-info");
    const eventEl = document.getElementById("validation-ticket-event");
    const ticketIdEl = document.getElementById("validation-ticket-id");
    const holderEl = document.getElementById("validation-ticket-holder");
    const timestampEl = document.getElementById("validation-timestamp");

    if (panel) {
        panel.className = `validation-result validation-result--${result.tone}`;
    }
    if (iconEl) iconEl.textContent = getToneIcon(result.tone);
    if (badgeEl) {
        badgeEl.textContent = result.isSimulatedSignature
            ? `${modeLabel} • SIMULATED SIGNATURE`
            : modeLabel;
        badgeEl.hidden = false;
    }
    if (statusEl) statusEl.textContent = result.code;
    if (decisionEl) {
        decisionEl.textContent = result.decision;
        decisionEl.hidden = false;
    }
    if (descEl) descEl.textContent = result.explanation;

    if (infoEl) {
        if (result.ticket || result.event || result.validatedAt) {
            if (eventEl) eventEl.textContent = result.event ? result.event.title : "—";
            if (ticketIdEl) ticketIdEl.textContent = result.ticket ? result.ticket.id : "—";
            if (holderEl) {
                holderEl.textContent = result.holder
                    ? `${result.holder.displayName} (${result.holder.email})`
                    : "—";
            }
            if (timestampEl) {
                timestampEl.textContent = result.validatedAt ? formatIsoDate(result.validatedAt) : "—";
            }
            infoEl.hidden = false;
        } else {
            infoEl.hidden = true;
        }
    }
}

function resetValidationResult() {
    const panel = document.getElementById("validation-result-panel");
    const iconEl = document.getElementById("validation-result-icon");
    const badgeEl = document.getElementById("validation-sim-badge");
    const statusEl = document.getElementById("validation-result-status");
    const decisionEl = document.getElementById("validation-result-decision");
    const descEl = document.getElementById("validation-result-desc");
    const infoEl = document.getElementById("validation-ticket-info");
    const singleSummary = document.getElementById("fixture-single-summary");
    const allResults = document.getElementById("fixture-all-results");

    if (panel) {
        panel.className = "validation-result validation-result--waiting";
    }
    if (iconEl) iconEl.textContent = "\u23F3";
    if (badgeEl) badgeEl.hidden = true;
    if (statusEl) statusEl.textContent = "Waiting for Scan";
    if (decisionEl) {
        decisionEl.textContent = "";
        decisionEl.hidden = true;
    }
    if (descEl) {
        descEl.textContent = "Start the camera, paste a demo credential token, or run a test fixture below.";
    }
    if (infoEl) infoEl.hidden = true;
    if (singleSummary) singleSummary.hidden = true;
    if (allResults) allResults.hidden = true;
}

function refreshStatsAndHistory() {
    const res = listPublishedEvents();
    if (res.ok) {
        const totalCap = res.events.reduce((sum, evt) => sum + (Number(evt.capacity) || 0), 0);
        const claimed = res.tickets.filter((t) => t.status !== "available").length;
        const used = res.tickets.filter((t) => t.status === "used").length;
        const remaining = Math.max(0, claimed - used);

        const totalEl = document.getElementById("staff-stat-total");
        const claimedEl = document.getElementById("staff-stat-claimed");
        const usedEl = document.getElementById("staff-stat-used");
        const remainingEl = document.getElementById("staff-stat-remaining");
        if (totalEl) totalEl.textContent = String(totalCap || res.tickets.length);
        if (claimedEl) claimedEl.textContent = String(claimed);
        if (usedEl) usedEl.textContent = String(used);
        if (remainingEl) remainingEl.textContent = String(remaining);
    }

    const histRes = listScanHistory();
    const grantedEl = document.getElementById("scan-count-granted");
    const rejectedEl = document.getElementById("scan-count-rejected");
    const emptyEl = document.getElementById("scan-history-empty");
    const wrapEl = document.getElementById("scan-history-table-wrap");
    const tbody = document.getElementById("scan-history-tbody");

    if (!histRes.ok) return;

    if (grantedEl) grantedEl.textContent = String(histRes.grantedCount);
    if (rejectedEl) rejectedEl.textContent = String(histRes.rejectedCount);

    if (histRes.history.length === 0) {
        if (emptyEl) emptyEl.hidden = false;
        if (wrapEl) wrapEl.hidden = true;
        return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (wrapEl) wrapEl.hidden = false;
    if (!tbody) return;

    tbody.replaceChildren();
    for (const entry of histRes.history.slice(0, 20)) {
        const tr = document.createElement("tr");

        const tdId = document.createElement("td");
        tdId.textContent = entry.id;

        const tdTicket = document.createElement("td");
        tdTicket.textContent = entry.ticketId || "—";

        const tdEvent = document.createElement("td");
        tdEvent.textContent = entry.eventTitle || entry.eventId || "—";

        const tdStaff = document.createElement("td");
        tdStaff.textContent = entry.staffId || "—";

        const tdOutcome = document.createElement("td");
        tdOutcome.textContent = entry.outcome;

        const tdDecision = document.createElement("td");
        tdDecision.textContent = entry.decision;

        const tdTime = document.createElement("td");
        tdTime.textContent = formatIsoDate(entry.scannedAt);

        tr.append(tdId, tdTicket, tdEvent, tdStaff, tdOutcome, tdDecision, tdTime);
        tbody.append(tr);
    }
}

function initStaffScanner() {
    const session = requireRole(["staff"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({
        basePath: "../../",
        currentPage: "staff-scanner",
        onBeforeLogout: stopCameraStream
    });

    window.addEventListener("pagehide", stopCameraStream);

    const caps = getQrCapabilities();
    const decoderNoteEl = document.getElementById("scanner-decoder-note");
    if (decoderNoteEl) {
        decoderNoteEl.textContent = caps.decoderAvailable
            ? "Browser BarcodeDetector is available for live camera QR decoding, or use manual token input below."
            : "Camera preview works, but browser-native QR decoding (BarcodeDetector) is unavailable here. Use the manual credential input below.";
    }

    let isValidating = false;

    function handleCredentialSubmission(rawToken) {
        if (isValidating) return;
        isValidating = true;

        const validateBtn = document.getElementById("validate-ticket-btn");
        if (validateBtn) validateBtn.disabled = true;

        const res = validateAndConsumeCredential(session.userId, rawToken);

        isValidating = false;
        if (validateBtn) validateBtn.disabled = false;

        if (!res.ok) {
            renderStatePanel(document.getElementById("staff-error"), {
                title: "Validation Storage Error",
                message: res.error
            });
            return;
        }

        renderValidationResult(res.result, { modeLabel: "DEMO VALIDATION" });
        refreshStatsAndHistory();
    }

    async function startCameraStream() {
        const statusEl = document.getElementById("camera-status");
        const videoEl = document.getElementById("scanner-video");
        const placeholderEl = document.getElementById("scanner-placeholder");
        const startBtn = document.getElementById("start-camera-btn");
        const stopBtn = document.getElementById("stop-camera-btn");

        if (statusEl) {
            statusEl.hidden = true;
            statusEl.textContent = "";
        }

        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
            if (statusEl) {
                statusEl.textContent = "Camera preview is unavailable in this browser or context.";
                statusEl.hidden = false;
            }
            return;
        }

        if (startBtn) startBtn.disabled = true;

        try {
            activeStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
                audio: false
            });

            if (videoEl) {
                videoEl.srcObject = activeStream;
                videoEl.hidden = false;
                await videoEl.play();
            }
            if (placeholderEl) placeholderEl.hidden = true;
            if (startBtn) startBtn.hidden = true;
            if (stopBtn) stopBtn.hidden = false;

            const detector = createBarcodeDetector();
            if (detector && videoEl) {
                decodeTimerId = window.setInterval(async () => {
                    if (!activeStream || videoEl.readyState < 2 || isValidating) return;
                    try {
                        const barcodes = await detector.detect(videoEl);
                        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                            const rawValue = barcodes[0].rawValue;
                            const now = Date.now();
                            // Prevent rapid duplicate submissions of the same frame
                            if (rawValue === lastDecodedToken && now - lastDecodedAtMs < 3000) {
                                return;
                            }
                            lastDecodedToken = rawValue;
                            lastDecodedAtMs = now;
                            handleCredentialSubmission(rawValue);
                        }
                    } catch {
                        // Ignore transient frame decode errors
                    }
                }, 400);
            }
        } catch (err) {
            stopCameraStream();
            if (statusEl) {
                const isDenied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
                statusEl.textContent = isDenied
                    ? "Camera permission was denied. Allow camera access in your browser settings to preview."
                    : "No camera was found or it could not be started.";
                statusEl.hidden = false;
            }
        }
    }

    const startBtn = document.getElementById("start-camera-btn");
    const stopBtn = document.getElementById("stop-camera-btn");
    if (startBtn) startBtn.addEventListener("click", startCameraStream);
    if (stopBtn) stopBtn.addEventListener("click", stopCameraStream);

    const manualForm = document.getElementById("manual-validation-form");
    const manualInput = document.getElementById("manual-token-input");
    if (manualForm && manualInput) {
        manualForm.addEventListener("submit", (e) => {
            e.preventDefault();
            handleCredentialSubmission(manualInput.value);
        });
    }

    // Isolated 11-case fixture runner
    const fixtureSelect = document.getElementById("fixture-select");
    const runTestBtn = document.getElementById("run-test-btn");
    const runAllBtn = document.getElementById("run-all-tests-btn");
    const resetBtn = document.getElementById("reset-result-btn");
    const singleSummaryEl = document.getElementById("fixture-single-summary");
    const allResultsEl = document.getElementById("fixture-all-results");

    if (fixtureSelect) {
        fixtureSelect.replaceChildren();
        for (const fixture of VALIDATION_FIXTURES) {
            const opt = document.createElement("option");
            opt.value = fixture.id;
            opt.textContent = fixture.label;
            fixtureSelect.append(opt);
        }
    }

    function renderSingleFixtureOutcome(outcome) {
        if (!outcome) return;
        renderValidationResult(outcome.actual, { modeLabel: `TEST MODE • ${outcome.id}` });

        if (allResultsEl) allResultsEl.hidden = true;
        if (singleSummaryEl) {
            singleSummaryEl.hidden = false;
            singleSummaryEl.replaceChildren();

            const badge = document.createElement("span");
            badge.className = `status-badge ${outcome.passed ? "status-badge--active" : "status-badge--used"}`;
            badge.textContent = outcome.passed ? "PASS" : "FAIL";

            const text = document.createElement("span");
            const actualSummary = outcome.firstAttempt
                ? `${outcome.firstAttempt.code} -> ${outcome.actual.code}`
                : `${outcome.actual.code} (${outcome.actual.decision})`;
            text.textContent = ` ${outcome.label} — Expected: ${outcome.expectedCode} (${outcome.expectedDecision}) | Actual: ${actualSummary}`;

            singleSummaryEl.append(badge, text);
        }
    }

    if (runTestBtn && fixtureSelect) {
        runTestBtn.addEventListener("click", () => {
            const outcome = runValidationFixture(fixtureSelect.value);
            renderSingleFixtureOutcome(outcome);
        });
    }

    if (runAllBtn && allResultsEl) {
        runAllBtn.addEventListener("click", () => {
            const outcomes = runAllValidationFixtures();
            if (singleSummaryEl) singleSummaryEl.hidden = true;
            allResultsEl.hidden = false;
            allResultsEl.replaceChildren();

            const passCount = outcomes.filter((o) => o.passed).length;
            const summaryP = document.createElement("p");
            summaryP.className = "fixture-summary__banner";
            summaryP.textContent = `TEST MODE: ${passCount} / ${outcomes.length} isolated validation fixtures passed.`;

            const tableWrap = document.createElement("div");
            tableWrap.className = "inventory-table-wrap";

            const table = document.createElement("table");
            table.className = "inventory-table";

            const thead = document.createElement("thead");
            const headRow = document.createElement("tr");
            for (const h of ["Scenario", "Expected", "Actual", "Status"]) {
                const th = document.createElement("th");
                th.textContent = h;
                headRow.append(th);
            }
            thead.append(headRow);

            const tbody = document.createElement("tbody");
            for (const item of outcomes) {
                const tr = document.createElement("tr");

                const tdLabel = document.createElement("td");
                tdLabel.textContent = item.label;

                const tdExpected = document.createElement("td");
                tdExpected.textContent = `${item.expectedCode} (${item.expectedDecision})`;

                const tdActual = document.createElement("td");
                tdActual.textContent = item.firstAttempt
                    ? `${item.firstAttempt.code} -> ${item.actual.code}`
                    : `${item.actual.code} (${item.actual.decision})`;

                const tdStatus = document.createElement("td");
                const statusBadge = document.createElement("span");
                statusBadge.className = `status-badge ${item.passed ? "status-badge--active" : "status-badge--used"}`;
                statusBadge.textContent = item.passed ? "PASS" : "FAIL";
                tdStatus.append(statusBadge);

                tr.append(tdLabel, tdExpected, tdActual, tdStatus);
                tbody.append(tr);
            }

            table.append(thead, tbody);
            tableWrap.append(table);
            allResultsEl.append(summaryP, tableWrap);

            if (outcomes.length > 0) {
                renderValidationResult(outcomes[outcomes.length - 1].actual, {
                    modeLabel: `TEST MODE • ${passCount}/${outcomes.length} PASS`
                });
            }
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener("click", resetValidationResult);
    }

    refreshStatsAndHistory();
    window.addEventListener("focus", refreshStatsAndHistory);
    window.addEventListener("storage", refreshStatsAndHistory);
}

initStaffScanner();
