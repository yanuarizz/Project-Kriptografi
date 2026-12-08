import { createInitialStore } from "../data/prototype-seed.mock.js";

export const STORAGE_KEY = "goodevent_prototype_v2";
export const SESSION_KEY = "goodevent_prototype_v2_session";
export const SCHEMA_VERSION = 2;

function getStorage() {
    try {
        const storage = window.localStorage;
        const testKey = "__goodevent_v2_storage_test__";
        storage.setItem(testKey, "1");
        storage.removeItem(testKey);
        return { ok: true, storage };
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Browser localStorage is unavailable. Demo state cannot be persisted in this environment."
        };
    }
}

function isValidStoreShape(data) {
    return (
        data !== null &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        data.schemaVersion === SCHEMA_VERSION &&
        Array.isArray(data.users) &&
        Array.isArray(data.events) &&
        Array.isArray(data.tickets) &&
        Array.isArray(data.transfers) &&
        Array.isArray(data.qrCredentials) &&
        Array.isArray(data.scanHistory)
    );
}

export function readStore() {
    const storageCheck = getStorage();
    if (!storageCheck.ok) {
        return storageCheck;
    }

    let raw = null;
    try {
        raw = storageCheck.storage.getItem(STORAGE_KEY);
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to read from browser localStorage."
        };
    }

    if (raw === null) {
        const initial = createInitialStore();
        const writeRes = writeStore(initial);
        if (!writeRes.ok) {
            return writeRes;
        }
        return { ok: true, store: initial };
    }

    try {
        const parsed = JSON.parse(raw);
        if (!isValidStoreShape(parsed)) {
            return {
                ok: false,
                code: "STORAGE_CORRUPTED",
                error: "Stored demo data is malformed or has an unsupported schema version. Use Reset Demo Data to restore."
            };
        }
        return { ok: true, store: parsed };
    } catch {
        return {
            ok: false,
            code: "STORAGE_CORRUPTED",
            error: "Stored demo data could not be parsed. Use Reset Demo Data to restore."
        };
    }
}

export function writeStore(store) {
    const storageCheck = getStorage();
    if (!storageCheck.ok) {
        return storageCheck;
    }

    if (!isValidStoreShape(store)) {
        return {
            ok: false,
            code: "INVALID_STORE",
            error: "Refused to write invalid demo store shape."
        };
    }

    try {
        storageCheck.storage.setItem(STORAGE_KEY, JSON.stringify(store));
        return { ok: true, store };
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to save demo state to browser localStorage."
        };
    }
}

export function updateStore(updater) {
    const current = readStore();
    if (!current.ok) {
        return current;
    }

    const nextStore = updater(structuredClone(current.store));
    if (!nextStore) {
        return {
            ok: false,
            code: "UPDATE_CANCELLED",
            error: "Store update did not return a valid state."
        };
    }

    return writeStore(nextStore);
}

export function resetDemoStore({ confirmed = false } = {}) {
    if (!confirmed) {
        const userConfirmed = window.confirm(
            "Reset all GoodEvent v2.0 demo data? This will restore the seeded events and tickets and sign you out."
        );
        if (!userConfirmed) {
            return { ok: false, code: "RESET_CANCELLED", error: "Demo reset was cancelled." };
        }
    }

    const storageCheck = getStorage();
    if (!storageCheck.ok) {
        return storageCheck;
    }

    try {
        storageCheck.storage.removeItem(SESSION_KEY);
        const initial = createInitialStore();
        storageCheck.storage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return { ok: true, store: initial };
    } catch {
        return {
            ok: false,
            code: "STORAGE_UNAVAILABLE",
            error: "Unable to reset demo data in browser localStorage."
        };
    }
}
