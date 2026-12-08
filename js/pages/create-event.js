import { requireRole } from "../services/auth.service.js";
import { createEventWithTickets } from "../services/events.service.js";
import { resolveAssetPath } from "../utils/holder-ui.js";
import { initRoleNavigation } from "../utils/nav-guard.js";

const MAX_BANNER_BYTES = 300 * 1024;

function initCreateEvent() {
    const session = requireRole(["organizer"], { basePath: "../../" });
    if (!session) return;

    initRoleNavigation({ basePath: "../../", currentPage: "organizer-dashboard" });

    const form = document.getElementById("create-event-form");
    const uploadZone = document.getElementById("banner-upload-zone");
    const fileInput = document.getElementById("event-banner-file");
    const browseBtn = document.getElementById("banner-browse-btn");
    const replaceBtn = document.getElementById("banner-replace-btn");
    const removeBtn = document.getElementById("banner-remove-btn");
    const placeholder = document.getElementById("banner-placeholder");
    const bannerActions = document.getElementById("banner-actions");
    const presetSelect = document.getElementById("event-banner-preset");
    const previewImg = document.getElementById("banner-preview");
    const bannerError = document.getElementById("banner-error");
    const statusEl = document.getElementById("create-event-status");
    const publishBtn = document.getElementById("publish-btn");

    let selectedBanner = "";

    function showBannerPreview(src) {
        if (previewImg) {
            previewImg.src = src;
            previewImg.hidden = false;
        }
        if (placeholder) placeholder.hidden = true;
        if (bannerActions) bannerActions.hidden = false;
        if (uploadZone) uploadZone.classList.add("banner-upload-zone--has-image");
    }

    function clearBannerPreview() {
        selectedBanner = "";
        if (previewImg) {
            previewImg.removeAttribute("src");
            previewImg.hidden = true;
        }
        if (placeholder) placeholder.hidden = false;
        if (bannerActions) bannerActions.hidden = true;
        if (uploadZone) uploadZone.classList.remove("banner-upload-zone--has-image");
        if (fileInput) fileInput.value = "";
        if (presetSelect) presetSelect.value = "";
    }

    if (uploadZone && fileInput) {
        uploadZone.addEventListener("click", (e) => {
            if (selectedBanner) return;
            if (e.target === browseBtn) return;
            fileInput.click();
        });
    }

    if (browseBtn && fileInput) {
        browseBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            fileInput.click();
        });
    }

    if (replaceBtn && fileInput) {
        replaceBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            fileInput.click();
        });
    }

    if (removeBtn) {
        removeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            clearBannerPreview();
            if (bannerError) {
                bannerError.hidden = true;
                bannerError.textContent = "";
            }
        });
    }

    if (presetSelect) {
        presetSelect.addEventListener("change", () => {
            const val = presetSelect.value;
            if (!val) {
                clearBannerPreview();
            } else {
                selectedBanner = val;
                showBannerPreview(resolveAssetPath(selectedBanner));
            }
            if (bannerError) {
                bannerError.hidden = true;
                bannerError.textContent = "";
            }
        });
    }

    if (fileInput) {
        fileInput.addEventListener("change", () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;

            if (!file.type.startsWith("image/")) {
                if (bannerError) {
                    bannerError.textContent = "Please select a valid image file (PNG, JPG, or WebP).";
                    bannerError.hidden = false;
                }
                fileInput.value = "";
                return;
            }

            if (file.size > MAX_BANNER_BYTES) {
                if (bannerError) {
                    bannerError.textContent = "Image exceeds 300 KB browser storage limit. Choose a smaller image or demo banner.";
                    bannerError.hidden = false;
                }
                fileInput.value = "";
                return;
            }

            const reader = new FileReader();
            reader.onload = () => {
                if (typeof reader.result === "string") {
                    selectedBanner = reader.result;
                    showBannerPreview(selectedBanner);
                    if (presetSelect) presetSelect.value = "";
                    if (bannerError) {
                        bannerError.hidden = true;
                        bannerError.textContent = "";
                    }
                }
            };
            reader.readAsDataURL(file);
        });
    }

    if (!form) return;

    let isSubmitting = false;

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        if (statusEl) {
            statusEl.hidden = true;
            statusEl.textContent = "";
        }

        const title = document.getElementById("event-title")?.value;
        const description = document.getElementById("event-description")?.value;
        const date = document.getElementById("event-date")?.value;
        const time = document.getElementById("event-time")?.value;
        const venue = document.getElementById("event-location")?.value;
        const capacity = document.getElementById("event-capacity")?.value;

        if (!date || !time) {
            if (statusEl) {
                statusEl.textContent = "Please select both an event date and time.";
                statusEl.hidden = false;
            }
            return;
        }

        isSubmitting = true;
        if (publishBtn) publishBtn.disabled = true;

        const startsAt = `${date}T${time}:00+07:00`;
        const res = createEventWithTickets(session.userId, {
            title,
            description,
            venue,
            startsAt,
            banner: selectedBanner,
            capacity
        });

        if (!res.ok) {
            isSubmitting = false;
            if (publishBtn) publishBtn.disabled = false;
            if (statusEl) {
                statusEl.textContent = res.error;
                statusEl.hidden = false;
            }
            return;
        }

        window.location.assign("dashboard.html");
    });
}

initCreateEvent();
