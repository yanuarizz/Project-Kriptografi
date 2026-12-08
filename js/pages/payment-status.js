import { confirmOrder, getOrderById } from "../utils/checkout-store.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";

const contentSection = document.getElementById("payment-status-content");
const stateSection = document.getElementById("payment-status-state");
const backLink = document.getElementById("payment-back-link");

function createDetailRow(termText, descText) {
    const row = document.createElement("div");
    row.className = "detail-list__row";
    const dt = document.createElement("dt");
    dt.className = "detail-list__term";
    dt.textContent = termText;
    const dd = document.createElement("dd");
    dd.className = "detail-list__desc";
    dd.textContent = descText;
    row.append(dt, dd);
    return row;
}

function renderOrderStatus(order, tickets) {
    if (!contentSection) return;
    contentSection.replaceChildren();
    contentSection.hidden = false;

    const isConfirmed = order.status === "confirmed";

    const header = document.createElement("header");
    header.className = "holder-header";

    const title = document.createElement("h1");
    title.className = "holder-header__title";
    title.textContent = "Payment Status";

    const subtitle = document.createElement("p");
    subtitle.className = "holder-header__subtitle";
    subtitle.textContent = `Order ${order.id} · ${order.eventTitle}`;

    header.append(title, subtitle);

    const card = document.createElement("div");
    card.className = "card";

    const badge = document.createElement("span");
    badge.className = `status-badge status-badge--${order.status}`;
    badge.textContent = isConfirmed ? "✓ Confirmed" : "⏳ Pending";

    const notice = document.createElement("div");
    notice.className = `holder-notice ${isConfirmed ? "holder-notice--success" : "holder-notice--warning"}`;
    notice.style.marginTop = "var(--space-4)";

    const noticeTitle = document.createElement("p");
    noticeTitle.className = "holder-notice__title";
    noticeTitle.textContent = isConfirmed
        ? "Demo Confirmation Complete"
        : "Frontend-Only Demonstration";

    const noticeText = document.createElement("p");
    noticeText.className = "holder-notice__text";
    noticeText.textContent = isConfirmed
        ? `No real payment was processed. ${tickets.length} active demo ticket(s) have been issued.`
        : "This is a frontend-only demonstration. Clicking the button below simulates order confirmation without any real payment or money transfer.";

    notice.append(noticeTitle, noticeText);

    const errorBox = document.createElement("div");
    errorBox.className = "holder-notice holder-notice--danger";
    errorBox.setAttribute("role", "alert");
    errorBox.style.marginTop = "var(--space-4)";
    errorBox.hidden = true;

    const dl = document.createElement("dl");
    dl.className = "detail-list";
    dl.style.marginTop = "var(--space-5)";
    dl.append(createDetailRow("Event", order.eventTitle));
    dl.append(createDetailRow("Status", isConfirmed ? "Confirmed (Demo)" : "Pending"));
    if (isConfirmed && order.confirmedAt) {
        dl.append(createDetailRow("Confirmed At", formatIsoDate(order.confirmedAt)));
        dl.append(createDetailRow("Tickets Issued", String(tickets.length)));
    }

    const actions = document.createElement("div");
    actions.className = "holder-actions";

    if (!isConfirmed) {
        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "btn btn-primary";
        confirmBtn.textContent = "Simulate Demo Confirmation — No Real Payment";
        confirmBtn.addEventListener("click", () => {
            errorBox.hidden = true;
            const res = confirmOrder(order.id);
            if (!res.ok) {
                errorBox.textContent = res.error || "Unable to confirm order.";
                errorBox.hidden = false;
                return;
            }
            renderOrderStatus(res.order, res.tickets);
        });
        actions.append(confirmBtn);
    } else {
        const ticketsLink = document.createElement("a");
        ticketsLink.className = "btn btn-primary";
        ticketsLink.href = "tickets.html";
        ticketsLink.textContent = "Go to My Tickets";
        actions.append(ticketsLink);
    }

    card.append(badge, notice, errorBox, dl, actions);
    contentSection.append(header, card);
}

function initPaymentStatus() {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("id");

    if (!orderId) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: "Missing Order ID",
            message: "No order ID was provided in the URL.",
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    if (backLink) {
        backLink.href = `order-summary.html?id=${encodeURIComponent(orderId)}`;
    }

    const result = getOrderById(orderId);
    if (!result.ok) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: result.code === "STORAGE_CORRUPTED" ? "Demo Storage Corrupted" : "Order Not Found",
            message: result.error,
            showResetDemo: result.code === "STORAGE_CORRUPTED",
            onResetSuccess: initPaymentStatus,
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    if (stateSection) stateSection.hidden = true;
    renderOrderStatus(result.order, result.tickets);
}

initPaymentStatus();
