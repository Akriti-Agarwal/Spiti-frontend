import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuArrowLeft,
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuEye,
    LuEyeOff,
    LuKeyRound,
    LuShieldCheck,
    LuX,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { changePassword } from "../api/auth";
import { extractApiErrorMessage } from "../api/trips";
import "../styles/tripsync-shared.css";
import "./UpdateProfile.css";
import "./ChangePassword.css";

const PASSWORD_CHECKS = [
    {
        id: "length",
        label: "At least 8 characters",
        test: (pw) => pw.length >= 8,
    },
    {
        id: "upper",
        label: "One uppercase letter (A–Z)",
        test: (pw) => /[A-Z]/.test(pw),
    },
    {
        id: "lower",
        label: "One lowercase letter (a–z)",
        test: (pw) => /[a-z]/.test(pw),
    },
    {
        id: "number",
        label: "One number (0–9)",
        test: (pw) => /\d/.test(pw),
    },
    {
        id: "special",
        label: "One special character (!@#$%^&*)",
        test: (pw) => /[^A-Za-z0-9]/.test(pw),
    },
];

const getStrengthMeta = (score) => {
    if (score <= 1) return { label: "Weak", className: "is-weak" };
    if (score <= 3) return { label: "Fair", className: "is-fair" };
    if (score === 4) return { label: "Good", className: "is-good" };
    return { label: "Strong", className: "is-strong" };
};

function ChangePassword() {
    const navigate = useNavigate();

    const [passwords, setPasswords] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [visibility, setVisibility] = useState({
        current: false,
        next: false,
        confirm: false,
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const strengthInfo = useMemo(() => {
        const pw = passwords.newPassword;
        const results = PASSWORD_CHECKS.map((rule) => ({
            ...rule,
            passed: rule.test(pw),
        }));
        const score = results.filter((r) => r.passed).length;
        return {
            results,
            score,
            ...getStrengthMeta(score),
        };
    }, [passwords.newPassword]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setPasswords((prev) => ({ ...prev, [name]: value }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const toggleVisibility = (key) => {
        setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const validateForm = () => {
        const errors = {};
        if (!passwords.currentPassword) {
            errors.currentPassword = "Current password is required.";
        }
        if (!passwords.newPassword) {
            errors.newPassword = "New password is required.";
        } else if (passwords.newPassword.length < 8) {
            errors.newPassword =
                "New password must be at least 8 characters long.";
        } else if (
            passwords.currentPassword &&
            passwords.newPassword === passwords.currentPassword
        ) {
            errors.newPassword =
                "New password must be different from your current password.";
        }

        if (!passwords.confirmPassword) {
            errors.confirmPassword = "Please confirm your new password.";
        } else if (passwords.newPassword !== passwords.confirmPassword) {
            errors.confirmPassword =
                "New password and confirmation do not match.";
        }
        return errors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFeedback(null);

        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setSubmitting(true);
        try {
            await changePassword({
                oldPassword: passwords.currentPassword,
                newPassword: passwords.newPassword,
            });
            setPasswords({
                currentPassword: "",
                newPassword: "",
                confirmPassword: "",
            });
            setFeedback({
                type: "success",
                message:
                    "Your password has been updated successfully.",
            });
        } catch (err) {
            setFeedback({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Unable to change password. Please verify your current password."
                ),
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="ts-subpage">
            <Navbar />

            <main className="ts-subpage-main">
                <div className="ts-subpage-narrow">
                    <button
                        type="button"
                        className="ts-back-link"
                        onClick={() => navigate("/profile")}
                    >
                        <LuArrowLeft size={16} />
                        <span>Back to My Profile</span>
                    </button>

                    <div className="ts-form-card">
                        <div className="ts-form-card-head">
                            <span className="ts-section-kicker">
                                Account Security
                            </span>
                            <h1>Change Password</h1>
                            <p>
                                Choose a strong, unique password to protect your
                                TripSync account and expedition memberships.
                            </p>
                        </div>

                        {feedback && (
                            <div
                                className={`ts-inline-alert ${
                                    feedback.type === "error"
                                        ? "is-error"
                                        : "is-success"
                                }`}
                                role="status"
                            >
                                {feedback.type === "error" ? (
                                    <LuCircleAlert size={18} />
                                ) : (
                                    <LuCircleCheck size={18} />
                                )}
                                <span>{feedback.message}</span>
                                <button
                                    type="button"
                                    onClick={() => setFeedback(null)}
                                    aria-label="Dismiss"
                                >
                                    <LuX size={15} />
                                </button>
                            </div>
                        )}

                        <form
                            className="ts-stacked-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >
                            <div className="ts-field">
                                <label htmlFor="current-password">
                                    Current Password{" "}
                                    <span className="ts-req">*</span>
                                </label>
                                <div className="ts-pw-input-wrap">
                                    <input
                                        id="current-password"
                                        type={
                                            visibility.current
                                                ? "text"
                                                : "password"
                                        }
                                        name="currentPassword"
                                        value={passwords.currentPassword}
                                        onChange={handleChange}
                                        placeholder="Enter your current password"
                                        autoComplete="current-password"
                                        className={
                                            fieldErrors.currentPassword
                                                ? "has-error"
                                                : ""
                                        }
                                    />
                                    <button
                                        type="button"
                                        className="ts-pw-toggle"
                                        onClick={() =>
                                            toggleVisibility("current")
                                        }
                                        aria-label={
                                            visibility.current
                                                ? "Hide current password"
                                                : "Show current password"
                                        }
                                    >
                                        {visibility.current ? (
                                            <LuEyeOff size={17} />
                                        ) : (
                                            <LuEye size={17} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.currentPassword && (
                                    <span className="ts-field-error">
                                        {fieldErrors.currentPassword}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="new-password">
                                    New Password <span className="ts-req">*</span>
                                </label>
                                <div className="ts-pw-input-wrap">
                                    <input
                                        id="new-password"
                                        type={
                                            visibility.next ? "text" : "password"
                                        }
                                        name="newPassword"
                                        value={passwords.newPassword}
                                        onChange={handleChange}
                                        placeholder="Enter at least 8 characters"
                                        autoComplete="new-password"
                                        className={
                                            fieldErrors.newPassword
                                                ? "has-error"
                                                : ""
                                        }
                                    />
                                    <button
                                        type="button"
                                        className="ts-pw-toggle"
                                        onClick={() => toggleVisibility("next")}
                                        aria-label={
                                            visibility.next
                                                ? "Hide new password"
                                                : "Show new password"
                                        }
                                    >
                                        {visibility.next ? (
                                            <LuEyeOff size={17} />
                                        ) : (
                                            <LuEye size={17} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.newPassword && (
                                    <span className="ts-field-error">
                                        {fieldErrors.newPassword}
                                    </span>
                                )}

                                {/* Password Strength Guidance */}
                                <div className="ts-pw-strength-box">
                                    <div className="ts-pw-meter-row">
                                        <div className="ts-pw-meter-track">
                                            <div
                                                className={`ts-pw-meter-fill ${strengthInfo.className}`}
                                                style={{
                                                    width: `${
                                                        passwords.newPassword
                                                            ? (strengthInfo.score /
                                                                  PASSWORD_CHECKS.length) *
                                                              100
                                                            : 0
                                                    }%`,
                                                }}
                                            />
                                        </div>
                                        <span
                                            className={`ts-pw-strength-label ${strengthInfo.className}`}
                                        >
                                            {passwords.newPassword
                                                ? strengthInfo.label
                                                : "Strength"}
                                        </span>
                                    </div>

                                    <ul className="ts-pw-checklist">
                                        {strengthInfo.results.map((item) => (
                                            <li
                                                key={item.id}
                                                className={
                                                    item.passed ? "is-met" : ""
                                                }
                                            >
                                                <LuCheck size={13} />
                                                <span>{item.label}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            <div className="ts-field">
                                <label htmlFor="confirm-password">
                                    Confirm New Password{" "}
                                    <span className="ts-req">*</span>
                                </label>
                                <div className="ts-pw-input-wrap">
                                    <input
                                        id="confirm-password"
                                        type={
                                            visibility.confirm
                                                ? "text"
                                                : "password"
                                        }
                                        name="confirmPassword"
                                        value={passwords.confirmPassword}
                                        onChange={handleChange}
                                        placeholder="Re-enter your new password"
                                        autoComplete="new-password"
                                        className={
                                            fieldErrors.confirmPassword
                                                ? "has-error"
                                                : ""
                                        }
                                    />
                                    <button
                                        type="button"
                                        className="ts-pw-toggle"
                                        onClick={() =>
                                            toggleVisibility("confirm")
                                        }
                                        aria-label={
                                            visibility.confirm
                                                ? "Hide confirm password"
                                                : "Show confirm password"
                                        }
                                    >
                                        {visibility.confirm ? (
                                            <LuEyeOff size={17} />
                                        ) : (
                                            <LuEye size={17} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.confirmPassword && (
                                    <span className="ts-field-error">
                                        {fieldErrors.confirmPassword}
                                    </span>
                                )}
                            </div>

                            <div className="ts-pw-security-note">
                                <LuShieldCheck size={16} />
                                <span>
                                    Your password is sent directly over the
                                    authenticated API and is never stored locally.
                                </span>
                            </div>

                            <div className="ts-form-actions">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary"
                                    onClick={() => navigate("/profile")}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="ts-btn ts-btn--primary"
                                    disabled={submitting}
                                >
                                    <LuKeyRound size={15} />
                                    <span>
                                        {submitting
                                            ? "Updating Password..."
                                            : "Update Password"}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}

export default ChangePassword;
