import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    LuArrowRight,
    LuCheck,
    LuCircleAlert,
    LuCompass,
    LuEye,
    LuEyeOff,
    LuLock,
    LuMail,
    LuMapPin,
    LuMountain,
    LuPhone,
    LuShieldCheck,
    LuUser,
} from "react-icons/lu";
import { registerUser } from "../api/auth";
import expeditionLandscape from "../assets/Dashboard-bg.jpg";
import "./Register.css";

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

const PASSWORD_RULES = [
    {
        id: "length",
        label: "At least 8 characters",
        test: (pw) => pw.length >= 8,
    },
    {
        id: "upper",
        label: "Uppercase letter (A–Z)",
        test: (pw) => /[A-Z]/.test(pw),
    },
    {
        id: "lower",
        label: "Lowercase letter (a–z)",
        test: (pw) => /[a-z]/.test(pw),
    },
    {
        id: "number",
        label: "Number (0–9)",
        test: (pw) => /\d/.test(pw),
    },
    {
        id: "special",
        label: "Special character (!@#$)",
        test: (pw) => /[^A-Za-z0-9]/.test(pw),
    },
];

const getStrengthMeta = (score) => {
    if (score <= 1) return { label: "Weak", className: "is-weak" };
    if (score <= 3) return { label: "Fair", className: "is-fair" };
    if (score === 4) return { label: "Good", className: "is-good" };
    return { label: "Strong", className: "is-strong" };
};

const getErrorMessage = (error) => {
    if (error?.response?.status === 409) {
        return "An account with this email already exists.";
    }
    const data = error?.response?.data;
    if (typeof data === "string" && data.trim()) return data;
    if (data?.message) return data.message;
    if (!error?.response) {
        return "Unable to reach the TripSync server. Please check your connection and try again.";
    }
    return "Registration failed. Please check your details and try again.";
};

function Register() {
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitError, setSubmitError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const strengthInfo = useMemo(() => {
        const results = PASSWORD_RULES.map((rule) => ({
            ...rule,
            passed: rule.test(password),
        }));
        const score = results.filter((r) => r.passed).length;
        return {
            results,
            score,
            ...getStrengthMeta(score),
        };
    }, [password]);

    const clearFieldError = (field) => {
        if (fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        }
    };

    const validateForm = () => {
        const errors = {};
        if (!name.trim()) {
            errors.name = "Please enter your full name.";
        }
        if (!email.trim()) {
            errors.email = "Please enter your email address.";
        } else if (!EMAIL_REGEX.test(email.trim())) {
            errors.email = "Please enter a valid email address.";
        }

        const trimmedPhone = phoneNumber.trim();
        if (trimmedPhone) {
            const digitsOnly = trimmedPhone.replace(/[\s\-+()]/g, "");
            if (!/^\d{10,15}$/.test(digitsOnly)) {
                errors.phoneNumber =
                    "Enter a valid phone number (10 to 15 digits).";
            }
        }

        if (password.length < 8) {
            errors.password = "Password must be at least 8 characters.";
        }
        if (!confirmPassword) {
            errors.confirmPassword = "Please confirm your password.";
        } else if (password !== confirmPassword) {
            errors.confirmPassword = "Passwords do not match.";
        }

        return errors;
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setSubmitError("");

        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setSubmitting(true);
        try {
            const response = await registerUser({
                name: name.trim(),
                email: email.trim(),
                phoneNumber: phoneNumber.trim(),
                password,
            });

            setName("");
            setEmail("");
            setPhoneNumber("");
            setPassword("");
            setConfirmPassword("");

            navigate("/login", {
                state: {
                    registeredMessage:
                        response?.message ||
                        "Account created successfully! Please sign in to continue.",
                },
            });
        } catch (error) {
            setSubmitError(getErrorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="ts-auth-shell">
            {/* Form Column */}
            <main className="ts-auth-form-panel ts-auth-form-panel--register">
                <div className="ts-auth-form-inner">
                    <div className="ts-auth-brand" aria-label="TripSync 2.0">
                        <span className="ts-auth-brand-mark">
                            <LuMountain size={20} />
                        </span>
                        <span className="ts-auth-brand-name">
                            TripSync{" "}
                            <span className="ts-auth-brand-badge">2.0</span>
                        </span>
                    </div>

                    <div className="ts-auth-heading">
                        <span className="ts-auth-kicker">Create Account</span>
                        <h1>Start your journey with TripSync.</h1>
                        <p>
                            Join our expedition community to browse curated
                            routes, apply to upcoming trips, and coordinate
                            safely.
                        </p>
                    </div>

                    {submitError && (
                        <div className="ts-auth-alert is-error" role="alert">
                            <LuCircleAlert size={18} />
                            <span>{submitError}</span>
                        </div>
                    )}

                    <form
                        className="ts-auth-form ts-auth-form--register"
                        onSubmit={handleRegister}
                        noValidate
                    >
                        <div className="ts-auth-field-row">
                            <div className="ts-auth-field">
                                <label htmlFor="register-name">Full Name</label>
                                <div
                                    className={`ts-auth-input-wrap ${
                                        fieldErrors.name ? "has-error" : ""
                                    }`}
                                >
                                    <LuUser
                                        size={17}
                                        className="ts-auth-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="register-name"
                                        type="text"
                                        name="name"
                                        placeholder="Your full name"
                                        value={name}
                                        autoComplete="name"
                                        onChange={(e) => {
                                            setName(e.target.value);
                                            clearFieldError("name");
                                        }}
                                    />
                                </div>
                                {fieldErrors.name && (
                                    <span className="ts-auth-error-text">
                                        {fieldErrors.name}
                                    </span>
                                )}
                            </div>

                            <div className="ts-auth-field">
                                <label htmlFor="register-phone">
                                    Phone Number
                                </label>
                                <div
                                    className={`ts-auth-input-wrap ${
                                        fieldErrors.phoneNumber
                                            ? "has-error"
                                            : ""
                                    }`}
                                >
                                    <LuPhone
                                        size={17}
                                        className="ts-auth-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="register-phone"
                                        type="tel"
                                        name="phoneNumber"
                                        placeholder="+91 9876543210"
                                        value={phoneNumber}
                                        autoComplete="tel"
                                        onChange={(e) => {
                                            setPhoneNumber(e.target.value);
                                            clearFieldError("phoneNumber");
                                        }}
                                    />
                                </div>
                                {fieldErrors.phoneNumber && (
                                    <span className="ts-auth-error-text">
                                        {fieldErrors.phoneNumber}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="ts-auth-field">
                            <label htmlFor="register-email">Email Address</label>
                            <div
                                className={`ts-auth-input-wrap ${
                                    fieldErrors.email ? "has-error" : ""
                                }`}
                            >
                                <LuMail
                                    size={17}
                                    className="ts-auth-input-icon"
                                    aria-hidden="true"
                                />
                                <input
                                    id="register-email"
                                    type="email"
                                    name="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    autoComplete="email"
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        clearFieldError("email");
                                    }}
                                />
                            </div>
                            {fieldErrors.email && (
                                <span className="ts-auth-error-text">
                                    {fieldErrors.email}
                                </span>
                            )}
                        </div>

                        <div className="ts-auth-field-row">
                            <div className="ts-auth-field">
                                <label htmlFor="register-password">
                                    Password
                                </label>
                                <div
                                    className={`ts-auth-input-wrap ${
                                        fieldErrors.password ? "has-error" : ""
                                    }`}
                                >
                                    <LuLock
                                        size={17}
                                        className="ts-auth-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="register-password"
                                        type={
                                            showPassword ? "text" : "password"
                                        }
                                        name="password"
                                        placeholder="8+ characters"
                                        value={password}
                                        autoComplete="new-password"
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            clearFieldError("password");
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="ts-auth-eye-btn"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showPassword ? (
                                            <LuEyeOff size={18} />
                                        ) : (
                                            <LuEye size={18} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.password && (
                                    <span className="ts-auth-error-text">
                                        {fieldErrors.password}
                                    </span>
                                )}
                            </div>

                            <div className="ts-auth-field">
                                <label htmlFor="register-confirm-password">
                                    Confirm Password
                                </label>
                                <div
                                    className={`ts-auth-input-wrap ${
                                        fieldErrors.confirmPassword
                                            ? "has-error"
                                            : ""
                                    }`}
                                >
                                    <LuLock
                                        size={17}
                                        className="ts-auth-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="register-confirm-password"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        name="confirmPassword"
                                        placeholder="Re-enter password"
                                        value={confirmPassword}
                                        autoComplete="new-password"
                                        onChange={(e) => {
                                            setConfirmPassword(e.target.value);
                                            clearFieldError("confirmPassword");
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="ts-auth-eye-btn"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                (prev) => !prev
                                            )
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirm password"
                                                : "Show confirm password"
                                        }
                                    >
                                        {showConfirmPassword ? (
                                            <LuEyeOff size={18} />
                                        ) : (
                                            <LuEye size={18} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.confirmPassword && (
                                    <span className="ts-auth-error-text">
                                        {fieldErrors.confirmPassword}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Password Strength Indicator & Checklist */}
                        <div className="ts-auth-pw-box">
                            <div className="ts-auth-pw-meter">
                                <div className="ts-auth-pw-track">
                                    <div
                                        className={`ts-auth-pw-fill ${strengthInfo.className}`}
                                        style={{
                                            width: `${
                                                password
                                                    ? (strengthInfo.score /
                                                          PASSWORD_RULES.length) *
                                                      100
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                                <span
                                    className={`ts-auth-pw-label ${strengthInfo.className}`}
                                >
                                    {password
                                        ? strengthInfo.label
                                        : "Strength"}
                                </span>
                            </div>

                            <ul className="ts-auth-pw-list">
                                {strengthInfo.results.map((rule) => (
                                    <li
                                        key={rule.id}
                                        className={rule.passed ? "is-met" : ""}
                                    >
                                        <LuCheck size={12} />
                                        <span>{rule.label}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <button
                            type="submit"
                            className="ts-auth-submit"
                            disabled={submitting}
                        >
                            <span>
                                {submitting
                                    ? "Creating Account..."
                                    : "Register"}
                            </span>
                            <LuArrowRight size={17} />
                        </button>
                    </form>

                    <p className="ts-auth-switch">
                        Already have an account?{" "}
                        <Link to="/login">Sign in</Link>
                    </p>
                </div>
            </main>

            {/* Scenic Expedition Visual Column */}
            <aside className="ts-auth-visual-panel" aria-label="Expedition Showcase">
                <img
                    src={expeditionLandscape}
                    alt="Himalayan alpine trail overlooking dramatic mountain ridges"
                    className="ts-auth-visual-img"
                />
                <div className="ts-auth-visual-scrim" />

                <div className="ts-auth-visual-content">
                    <div className="ts-auth-location-pill">
                        <LuMapPin size={14} />
                        <span>Himalayan Expedition Network</span>
                    </div>

                    <div className="ts-auth-visual-bottom">
                        <h2>
                            Every mile planned, every crew member accounted for.
                        </h2>
                        <p>
                            Create your explorer account to view day-by-day
                            itineraries, submit join requests, and collaborate
                            with verified expedition teams.
                        </p>

                        <div className="ts-auth-highlights">
                            <div className="ts-auth-highlight-item">
                                <LuCompass size={16} />
                                <span>Day-by-Day Itineraries</span>
                            </div>
                            <div className="ts-auth-highlight-item">
                                <LuShieldCheck size={16} />
                                <span>Approved Crew Workspaces</span>
                            </div>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    );
}

export default Register;
