import { getSession, logout } from "../services/auth.service.js";
import { getPendingIncomingCount } from "../services/transfers.service.js";
import { resetDemoStore } from "./prototype-store.js";

const ROLE_LABELS = {
    organizer: "Organizer",
    holder: "Ticket Holder",
    staff: "Staff"
};

function getInitials(displayName) {
    const parts = String(displayName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function createNavLink(href, label, isCurrent = false) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    if (isCurrent) {
        link.setAttribute("aria-current", "page");
    }
    return link;
}

function createActionButton(label, className, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

function createIdentityElement(session) {
    const wrapper = document.createElement("div");
    wrapper.className = "nav-identity";

    const avatar = document.createElement("span");
    avatar.className = "nav-identity__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getInitials(session.displayName);

    const textWrap = document.createElement("div");
    textWrap.className = "nav-identity__text";

    const name = document.createElement("span");
    name.className = "nav-identity__name";
    name.textContent = session.displayName;

    const badge = document.createElement("span");
    badge.className = "nav-identity__role";
    badge.textContent = ROLE_LABELS[session.role] || session.role;

    textWrap.append(name, badge);
    wrapper.append(avatar, textWrap);
    return wrapper;
}

export function initRoleNavigation({ basePath = "../../", currentPage = "", onBeforeLogout = null } = {}) {
    const session = getSession();
    const navMenu = document.getElementById("navMenu");
    const navActions = document.querySelector(".nav-actions");

    if (!navMenu) return;

    const handleLogout = () => {
        if (typeof onBeforeLogout === "function") {
            onBeforeLogout();
        }
        logout();
        window.location.assign(`${basePath}pages/public/login.html`);
    };

    const handleReset = () => {
        const res = resetDemoStore();
        if (res.ok) {
            if (typeof onBeforeLogout === "function") {
                onBeforeLogout();
            }
            window.location.assign(`${basePath}pages/public/login.html`);
        }
    };

    const links = [];
    if (!session) {
        links.push(createNavLink(`${basePath}index.html`, "Home", currentPage === "home"));
    } else if (session.role === "organizer") {
        links.push(createNavLink(`${basePath}pages/organizer/dashboard.html`, "My Events", currentPage === "organizer-dashboard"));
    } else if (session.role === "holder") {
        links.push(createNavLink(`${basePath}pages/holder/dashboard.html`, "Explore Events", currentPage === "holder-dashboard"));
        links.push(createNavLink(`${basePath}pages/holder/tickets.html`, "My Tickets", currentPage === "holder-tickets"));
    } else if (session.role === "staff") {
        links.push(createNavLink(`${basePath}pages/staff/scanner.html`, "Scanner", currentPage === "staff-scanner"));
    }

    const mobileActions = document.createElement("div");
    mobileActions.className = "mobile-actions";

    if (!session) {
        mobileActions.append(createNavLink(`${basePath}pages/public/login.html`, "Log in", currentPage === "login"));
    } else {
        mobileActions.append(createIdentityElement(session));
        if (session.role === "holder") {
            const mobileCount = getPendingIncomingCount(session.userId);
            const mobileTransfersLink = createNavLink(
                `${basePath}pages/holder/transfers.html`,
                mobileCount > 0 ? `Transfers (${mobileCount})` : "Transfers",
                currentPage === "holder-transfers"
            );
            mobileTransfersLink.className = "btn btn-secondary";
            mobileActions.append(mobileTransfersLink);
        }
        mobileActions.append(createActionButton("Reset Demo", "btn btn-secondary", handleReset));
        mobileActions.append(createActionButton("Log out", "btn btn-primary", handleLogout));
    }

    navMenu.replaceChildren(...links, mobileActions);

    if (navActions) {
        if (!session) {
            const loginLink = createNavLink(`${basePath}pages/public/login.html`, "Log in", currentPage === "login");
            loginLink.className = "btn btn-primary";
            navActions.replaceChildren(loginLink);
        } else {
            const elements = [];
            if (session.role === "holder") {
                const bellBtn = document.createElement("a");
                bellBtn.href = `${basePath}pages/holder/transfers.html`;
                bellBtn.className = "nav-bell-btn";

                const bellIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                bellIcon.setAttribute("viewBox", "0 0 24 24");
                bellIcon.setAttribute("width", "18");
                bellIcon.setAttribute("height", "18");
                bellIcon.setAttribute("fill", "none");
                bellIcon.setAttribute("stroke", "currentColor");
                bellIcon.setAttribute("stroke-width", "2");
                bellIcon.setAttribute("aria-hidden", "true");
                const bellPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
                bellPath.setAttribute("d", "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0");
                bellIcon.append(bellPath);

                const countBadge = document.createElement("span");
                countBadge.className = "nav-bell-btn__badge";

                const updateBellState = () => {
                    const unreadCount = getPendingIncomingCount(session.userId);
                    bellBtn.setAttribute(
                        "aria-label",
                        unreadCount > 0 ? `Transfer notifications (${unreadCount} pending)` : "Transfer notifications (none)"
                    );
                    bellBtn.title = unreadCount > 0
                        ? `${unreadCount} incoming transfer notification(s)`
                        : "Transfer notifications";
                    if (unreadCount > 0) {
                        countBadge.textContent = String(unreadCount);
                        countBadge.hidden = false;
                    } else {
                        countBadge.textContent = "";
                        countBadge.hidden = true;
                    }
                };

                bellBtn.append(bellIcon, countBadge);
                updateBellState();
                window.addEventListener("focus", updateBellState);
                window.addEventListener("storage", updateBellState);
                elements.push(bellBtn);
            }

            elements.push(
                createIdentityElement(session),
                createActionButton("Log out", "btn btn-primary", handleLogout)
            );
            navActions.replaceChildren(...elements);
        }
    }
}
