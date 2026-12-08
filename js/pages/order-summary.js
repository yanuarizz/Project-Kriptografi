import { getOrderById } from "../utils/checkout-store.js";
import { formatIsoDate, renderStatePanel } from "../utils/holder-ui.js";

const contentSection = document.getElementById("order-summary-content");
const stateSection = document.getElementById("order-summary-state");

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

function initOrderSummary() {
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

    const result = getOrderById(orderId);
    if (!result.ok) {
        if (contentSection) contentSection.hidden = true;
        renderStatePanel(stateSection, {
            title: result.code === "STORAGE_CORRUPTED" ? "Demo Storage Corrupted" : "Order Not Found",
            message: result.error,
            showResetDemo: result.code === "STORAGE_CORRUPTED",
            onResetSuccess: initOrderSummary,
            actionLabel: "Browse Events",
            actionHref: "../public/events.html"
        });
        return;
    }

    const { order } = result;
    if (stateSection) stateSection.hidden = true;
    if (!contentSection) return;
    contentSection.replaceChildren();
    contentSection.hidden = false;

    const header = document.createElement("header");
    header.className = "holder-header";

    const title = document.createElement("h1");
    title.className = "holder-header__title";
    title.textContent = "Order Summary";

    const subtitle = document.createElement("p");
    subtitle.className = "holder-header__subtitle";
    subtitle.textContent = `Order ${order.id} · ${order.eventTitle}`;

    header.append(title, subtitle);

    const card = document.createElement("div");
    card.className = "card";

    const badge = document.createElement("span");
    badge.className = `status-badge status-badge--${order.status}`;
    badge.textContent = order.status === "confirmed" ? "Confirmed" : "Pending";

    const notice = document.createElement("div");
    notice.className = "holder-notice holder-notice--warning";
    notice.style.marginTop = "var(--space-4)";
    const noticeTitle = document.createElement("p");
    noticeTitle.className = "holder-notice__title";
    noticeTitle.textContent = "Pricing not configured — Demo only";
    const noticeText = document.createElement("p");
    noticeText.className = "holder-notice__text";
    noticeText.textContent = "Total amount is unresolved. No real payment is collected.";
    notice.append(noticeTitle, noticeText);

    const dl = document.createElement("dl");
    dl.className = "detail-list";
    dl.style.marginTop = "var(--space-5)";

    dl.append(createDetailRow("Event", order.eventTitle));
    dl.append(createDetailRow("Order ID", order.id));
    dl.append(createDetailRow("Created", formatIsoDate(order.createdAt)));

    for (const item of order.items) {
        dl.append(createDetailRow(item.name, `${item.quantity} × (Price unresolved)`));
    }

    dl.append(createDetailRow("Total", order.totalAmount === null ? "Unresolved (Demo)" : String(order.totalAmount)));

    const actions = document.createElement("div");
    actions.className = "holder-actions";

    const continueLink = document.createElement("a");
    continueLink.className = "btn btn-primary";
    continueLink.href = `payment-status.html?id=${encodeURIComponent(order.id)}`;
    continueLink.textContent = "Continue to Payment Status";

    actions.append(continueLink);
    card.append(badge, notice, dl, actions);
    contentSection.append(header, card);
}

initOrderSummary();
