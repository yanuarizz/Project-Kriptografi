/**
 * Browser-based random identifier and demo code helpers.
 * Uses Web Crypto APIs (crypto.randomUUID / crypto.getRandomValues).
 * Never uses Math.random(). Random identifiers alone do not prove authenticity.
 */

function getCryptoApi() {
    if (typeof window !== "undefined" && window.crypto) {
        return window.crypto;
    }
    if (typeof globalThis !== "undefined" && globalThis.crypto) {
        return globalThis.crypto;
    }
    throw new Error("Web Crypto API is unavailable in this environment.");
}

export function generateSecureHex(byteLength = 16) {
    const cryptoApi = getCryptoApi();
    const bytes = new Uint8Array(byteLength);
    cryptoApi.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateSecureId(prefix = "id") {
    const cryptoApi = getCryptoApi();
    if (typeof cryptoApi.randomUUID === "function") {
        return `${prefix}-${cryptoApi.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}-${generateSecureHex(6)}`;
}

export function generateSixDigitCode() {
    const cryptoApi = getCryptoApi();
    const maxUnbiased = 4294000000; // Largest multiple of 1,000,000 <= 2^32 - 1
    const buf = new Uint32Array(1);
    let value = 0;
    do {
        cryptoApi.getRandomValues(buf);
        value = buf[0];
    } while (value >= maxUnbiased);

    return String(value % 1000000).padStart(6, "0");
}
