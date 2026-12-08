import { resetStore } from "./checkout-store.js";

export function resolveAssetPath(path) {
    if (!path) return "";
    if (path.startsWith("./")) {
        return `../../${path.slice(2)}`;
    }
    return path;
}

export function formatIsoDate(isoString) {
    if (!isoString) return "—";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

export function renderStatePanel(container, { title, message, actionLabel, actionHref, onAction, showResetDemo = false, onResetSuccess }) {
    if (!container) return;
    container.replaceChildren();
    container.hidden = false;

    const heading = document.createElement("h1");
    heading.className = "holder-state__title";
    heading.textContent = title;

    const desc = document.createElement("p");
    desc.className = "holder-state__message";
    desc.textContent = message;

    const actions = document.createElement("div");
    actions.className = "holder-state__actions";

    if (showResetDemo) {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "btn btn-primary";
        resetBtn.textContent = "Reset Demo Data";
        resetBtn.addEventListener("click", () => {
            const res = resetStore();
            if (res.ok && typeof onResetSuccess === "function") {
                onResetSuccess();
            } else if (!res.ok) {
                desc.textContent = res.error || "Unable to reset demo data.";
            }
        });
        actions.append(resetBtn);
    }

    if (actionLabel && actionHref) {
        const link = document.createElement("a");
        link.className = showResetDemo ? "btn btn-secondary" : "btn btn-primary";
        link.href = actionHref;
        link.textContent = actionLabel;
        actions.append(link);
    } else if (actionLabel && typeof onAction === "function") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-primary";
        btn.textContent = actionLabel;
        btn.addEventListener("click", onAction);
        actions.append(btn);
    }

    container.append(heading, desc);
    if (actions.childElementCount > 0) {
        container.append(actions);
    }
}
