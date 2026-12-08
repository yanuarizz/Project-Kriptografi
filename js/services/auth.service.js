import { SEED_DEMO_PASSWORDS } from "../data/prototype-seed.mock.js";
import { readStore, SESSION_KEY } from "../utils/prototype-store.js";

export const ROLE_HOME = {
    organizer: "pages/organizer/dashboard.html",
    holder: "pages/holder/dashboard.html",
    staff: "pages/staff/scanner.html"
};

export function getRoleHomePath(role, basePath = "../../") {
    const target = ROLE_HOME[role];
    if (!target) {
        return `${basePath}pages/public/login.html`;
    }
    return `${basePath}${target}`;
}

export function getSession() {
    let raw = null;
    try {
        raw = window.localStorage.getItem(SESSION_KEY);
    } catch {
        return null;
    }

    if (!raw) {
        return null;
    }

    try {
        const parsed = JSON.parse(raw);
        if (
            !parsed ||
            typeof parsed !== "object" ||
            typeof parsed.userId !== "string" ||
            typeof parsed.role !== "string" ||
            !ROLE_HOME[parsed.role]
        ) {
            window.localStorage.removeItem(SESSION_KEY);
            return null;
        }

        const storeRes = readStore();
        if (!storeRes.ok) {
            return null;
        }

        const user = storeRes.store.users.find(
            (u) => u.id === parsed.userId && u.role === parsed.role
        );
        if (!user) {
            window.localStorage.removeItem(SESSION_KEY);
            return null;
        }

        return {
            userId: user.id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            role: user.role,
            loggedInAt: parsed.loggedInAt || null
        };
    } catch {
        try {
            window.localStorage.removeItem(SESSION_KEY);
        } catch {
            // Ignore storage removal errors
        }
        return null;
    }
}

export function login(email, password) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password || "");

    if (!normalizedEmail || !rawPassword) {
        return {
            ok: false,
            code: "VALIDATION_ERROR",
            error: "Enter both email address and password."
        };
    }

    const storeRes = readStore();
    if (!storeRes.ok) {
        return {
            ok: false,
            code: storeRes.code,
            error: storeRes.error
        };
    }

    const user = storeRes.store.users.find(
        (u) => u.email.toLowerCase() === normalizedEmail
    );
    const expectedPassword = user ? SEED_DEMO_PASSWORDS[user.email.toLowerCase()] : null;

    if (!user || !expectedPassword || rawPassword !== expectedPassword) {
        return {
            ok: false,
            code: "INVALID_CREDENTIALS",
            error: "Invalid demo email or password. Use one of the four seeded prototype accounts."
        };
    }

    const session = {
        userId: user.id,
        role: user.role,
        loggedInAt: new Date().toISOString()
    };

    try {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to save demo session in browser localStorage."
        };
    }

    return {
        ok: true,
        session: {
            ...session,
            username: user.username,
            email: user.email,
            displayName: user.displayName
        },
        redirectTo: ROLE_HOME[user.role]
    };
}

export function loginAsUser(userId) {
    const storeRes = readStore();
    if (!storeRes.ok) {
        return {
            ok: false,
            code: storeRes.code,
            error: storeRes.error
        };
    }

    const user = storeRes.store.users.find((u) => u.id === userId);
    if (!user || !ROLE_HOME[user.role]) {
        return {
            ok: false,
            code: "INVALID_ACCOUNT",
            error: "Selected demo account was not found."
        };
    }

    const session = {
        userId: user.id,
        role: user.role,
        loggedInAt: new Date().toISOString()
    };

    try {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to save demo session in browser localStorage."
        };
    }

    return {
        ok: true,
        session: {
            ...session,
            username: user.username,
            email: user.email,
            displayName: user.displayName
        },
        redirectTo: ROLE_HOME[user.role]
    };
}

export function logout() {
    try {
        window.localStorage.removeItem(SESSION_KEY);
    } catch {
        // Ignore storage removal errors
    }
}

export function requireRole(allowedRoles, { basePath = "../../" } = {}) {
    const session = getSession();
    if (!session) {
        window.location.replace(`${basePath}pages/public/login.html`);
        return null;
    }

    if (Array.isArray(allowedRoles) && !allowedRoles.includes(session.role)) {
        window.location.replace(getRoleHomePath(session.role, basePath));
        return null;
    }

    return session;
}
