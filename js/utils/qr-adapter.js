/**
 * QR Encoding & Decoding Adapter.
 * Kept separate from credential creation and validation logic.
 *
 * Inventory status:
 * - Local QR encoder library: NOT available (no bundled QR generator in repository).
 * - Browser BarcodeDetector API: checked dynamically at runtime.
 */

export function getQrCapabilities() {
    const decoderAvailable =
        typeof window !== "undefined" && typeof window.BarcodeDetector === "function";

    return {
        encoderAvailable: false,
        decoderAvailable
    };
}

export function createBarcodeDetector() {
    if (typeof window === "undefined" || typeof window.BarcodeDetector !== "function") {
        return null;
    }
    try {
        return new window.BarcodeDetector({ formats: ["qr_code"] });
    } catch {
        return null;
    }
}
