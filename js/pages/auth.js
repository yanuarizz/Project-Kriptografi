/**
 * GoodEvent Shared Login (PUB-05)
 * Supports both email/password form and 2x2 quick demo account selection.
 */
import { getRoleHomePath, getSession, login, loginAsUser } from "../services/auth.service.js";
import { resetDemoStore } from "../utils/prototype-store.js";

function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll("[data-password-toggle]");
    toggleButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.getAttribute("data-password-toggle");
            const input = targetId ? document.getElementById(targetId) : null;
            if (!input) return;

            const isHidden = input.type === "password";
            input.type = isHidden ? "text" : "password";
            button.setAttribute("aria-pressed", String(isHidden));
            button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
            button.textContent = isHidden ? "Hide" : "Show";
        });
    });
}

function setFieldError(input, message) {
    const errorEl = document.getElementById(`${input.id}-error`);
    if (!errorEl) return;

    if (message) {
        input.setAttribute("aria-invalid", "true");
        errorEl.textContent = message;
        errorEl.hidden = false;
    } else {
        input.removeAttribute("aria-invalid");
        errorEl.textContent = "";
        errorEl.hidden = true;
    }
}

function getValidationMessage(input) {
    if (input.validity.valueMissing) return "This field is required.";
    if (input.validity.typeMismatch && input.type === "email") return "Enter a valid email address.";
    return "";
}

function showStatus(statusEl, message, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = isError
        ? "auth-status auth-status--error"
        : "auth-status auth-status--info";
    statusEl.hidden = false;
}

function initLoginPage() {
    const existingSession = getSession();
    if (existingSession) {
        window.location.replace(getRoleHomePath(existingSession.role, "../../"));
        return;
    }

    initPasswordToggles();

    const form = document.querySelector("[data-auth-form='login']");
    const statusEl = document.getElementById("auth-status");
    const submitBtn = form ? form.querySelector("button[type='submit']") : null;
    const resetBtn = document.getElementById("demo-reset-btn");
    const quickButtons = document.querySelectorAll(".quick-login-btn[data-user-id]");

    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            const res = resetDemoStore();
            if (res.ok) {
                showStatus(statusEl, "Demo data has been reset to the initial v2.0 seed state.");
            } else if (res.code !== "RESET_CANCELLED") {
                showStatus(statusEl, res.error || "Unable to reset demo data.", true);
            }
        });
    }

    let isSubmitting = false;

    quickButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            if (isSubmitting) return;
            const userId = btn.getAttribute("data-user-id");
            if (!userId) return;

            isSubmitting = true;
            btn.disabled = true;
            const result = loginAsUser(userId);
            if (!result.ok) {
                isSubmitting = false;
                btn.disabled = false;
                showStatus(statusEl, result.error, true);
                return;
            }
            window.location.assign(`../../${result.redirectTo}`);
        });
    });

    if (!form) return;

    const inputs = Array.from(form.querySelectorAll("input"));
    inputs.forEach((input) => {
        input.addEventListener("input", () => {
            if (input.hasAttribute("aria-invalid")) {
                setFieldError(input, getValidationMessage(input));
            }
        });
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        if (statusEl) {
            statusEl.hidden = true;
            statusEl.textContent = "";
        }

        let firstInvalid = null;
        inputs.forEach((input) => {
            const message = getValidationMessage(input);
            setFieldError(input, message);
            if (message && !firstInvalid) firstInvalid = input;
        });

        if (firstInvalid) {
            firstInvalid.focus();
            return;
        }

        isSubmitting = true;
        if (submitBtn) submitBtn.disabled = true;

        const emailInput = document.getElementById("login-email");
        const passwordInput = document.getElementById("login-password");
        const result = login(emailInput?.value, passwordInput?.value);

        if (!result.ok) {
            isSubmitting = false;
            if (submitBtn) submitBtn.disabled = false;
            showStatus(statusEl, result.error, true);
            return;
        }

        window.location.assign(`../../${result.redirectTo}`);
    });
}

initLoginPage();
