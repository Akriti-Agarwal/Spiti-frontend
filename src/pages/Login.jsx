import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    LuArrowRight,
    LuCircleAlert,
    LuCircleCheck,
    LuEye,
    LuEyeOff,
    LuLock,
    LuMail,
    LuMountain,
} from "react-icons/lu";
import { loginUser } from "../api/auth";
import fallbackLandscape from "../assets/Dashboard-bg.jpg";
import "./Login.css";

const DESTINATION_GALLERY = {
    hero: {
        src: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&h=700&q=80",
        alt: "Dramatic snow-covered mountain peaks rising above mist",
        caption: "High-Altitude Peaks",
    },
    coast: {
        src: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
        alt: "Tropical coastline with clear turquoise ocean waves",
        caption: "Turquoise Coastlines",
    },
    forest: {
        src: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        alt: "Emerald alpine lake framed by evergreen forest and mountains",
        caption: "Forests & Lakes",
    },
};

const getErrorMessage = (error, fallback) => {
    const data = error?.response?.data;
    if (typeof data === "string" && data.trim()) return data;
    if (data?.message) return data.message;
    if (!error?.response) {
        return "Unable to reach the TripSync server. Please check your connection and try again.";
    }
    return fallback;
};

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const registeredNotice = location.state?.registeredMessage || "";

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [authError, setAuthError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const validate = () => {
        const errors = {};
        if (!email.trim()) {
            errors.email = "Please enter your email address.";
        }
        if (!password) {
            errors.password = "Please enter your password.";
        }
        return errors;
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setAuthError("");

        const errors = validate();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setSubmitting(true);
        try {
            const response = await loginUser({
                email: email.trim(),
                password,
            });

            localStorage.setItem("token", response.token);
            localStorage.setItem("globalRole", response.globalRole || "USER");
            localStorage.setItem(
                "authUser",
                JSON.stringify({
                    userId: response.userId ?? null,
                    email: response.email || email.trim(),
                    name: response.name || "",
                    globalRole: response.globalRole || "USER",
                })
            );
            navigate("/explore");
        } catch (error) {
            setAuthError(
                getErrorMessage(error, "Invalid email or password.")
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleImageFallback = (e) => {
        if (e.currentTarget.dataset.fallbackApplied) return;
        e.currentTarget.dataset.fallbackApplied = "true";
        e.currentTarget.src = fallbackLandscape;
    };

    return (
        <div className="ts-login-shell">
            {/* LEFT SECTION (~45%): Brand, Features & Integrated Login Card */}
            <main className="ts-login-left">
                <div className="ts-login-left-inner">
                    <header className="ts-login-brand-row">
                        <div className="ts-login-wordmark" aria-label="TripSync">
                            <span className="ts-login-logo-mark">
                                <LuMountain size={19} />
                            </span>
                            <span className="ts-login-logo-text">TripSync</span>
                        </div>
                        <span className="ts-login-tagline">
                            Travel further. Experience more.
                        </span>
                    </header>

                    <section className="ts-login-intro">
                        <h1>Your next journey starts here.</h1>
                        <p>
                            Discover curated expeditions, explore complete
                            itineraries, and join trusted travel communities.
                        </p>
                    </section>

                    {/* Integrated Login Card */}
                    <section className="ts-login-card" aria-labelledby="login-card-title">
                        <div className="ts-login-card-head">
                            <h2 id="login-card-title">Welcome back</h2>
                            <p>Sign in to continue your journey.</p>
                        </div>

                        {registeredNotice && !authError && (
                            <div className="ts-login-alert is-success" role="status">
                                <LuCircleCheck size={17} />
                                <span>{registeredNotice}</span>
                            </div>
                        )}

                        {authError && (
                            <div className="ts-login-alert is-error" role="alert">
                                <LuCircleAlert size={17} />
                                <span>{authError}</span>
                            </div>
                        )}

                        <form
                            className="ts-login-form"
                            onSubmit={handleLogin}
                            noValidate
                        >
                            <div className="ts-login-field">
                                <label htmlFor="login-email">Email address</label>
                                <div
                                    className={`ts-login-input-wrap ${
                                        fieldErrors.email ? "has-error" : ""
                                    }`}
                                >
                                    <LuMail
                                        size={16}
                                        className="ts-login-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="login-email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={email}
                                        autoComplete="email"
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            if (fieldErrors.email) {
                                                setFieldErrors((prev) => ({
                                                    ...prev,
                                                    email: "",
                                                }));
                                            }
                                        }}
                                    />
                                </div>
                                {fieldErrors.email && (
                                    <span className="ts-login-error-text">
                                        {fieldErrors.email}
                                    </span>
                                )}
                            </div>

                            <div className="ts-login-field">
                                <label htmlFor="login-password">Password</label>
                                <div
                                    className={`ts-login-input-wrap ${
                                        fieldErrors.password ? "has-error" : ""
                                    }`}
                                >
                                    <LuLock
                                        size={16}
                                        className="ts-login-input-icon"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="login-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={password}
                                        autoComplete="current-password"
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            if (fieldErrors.password) {
                                                setFieldErrors((prev) => ({
                                                    ...prev,
                                                    password: "",
                                                }));
                                            }
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="ts-login-eye-btn"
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
                                            <LuEyeOff size={17} />
                                        ) : (
                                            <LuEye size={17} />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.password && (
                                    <span className="ts-login-error-text">
                                        {fieldErrors.password}
                                    </span>
                                )}
                            </div>

                            <button
                                type="submit"
                                className="ts-login-submit"
                                disabled={submitting}
                            >
                                <span>
                                    {submitting ? "Signing in..." : "Sign In"}
                                </span>
                                <LuArrowRight size={16} />
                            </button>
                        </form>

                        <p className="ts-login-register-prompt">
                            New to TripSync?{" "}
                            <Link to="/register">Create an account</Link>
                        </p>
                    </section>

                    <footer className="ts-login-footnote">
                        Made for explorers. Designed for better journeys.
                    </footer>
                </div>
            </main>

            {/* RIGHT SECTION (~55%): Editorial Destination Photography Gallery (3 Photos) */}
            <aside
                className="ts-login-right"
                aria-label="Global expedition destinations"
            >
                <div className="ts-login-collage">
                    {/* 1. Dominant Hero Frame — Snow-Covered Peaks */}
                    <figure className="ts-collage-tile ts-collage-hero">
                        <div className="ts-collage-media">
                            <img
                                src={DESTINATION_GALLERY.hero.src}
                                alt={DESTINATION_GALLERY.hero.alt}
                                onError={handleImageFallback}
                            />
                        </div>

                        <figcaption className="ts-collage-hero-footer">
                            <div className="ts-collage-hero-copy">
                                <span className="ts-collage-caption-tag">
                                    Somewhere worth discovering.
                                </span>
                                <h2>THE WORLD IS WAITING</h2>
                                <p>Find your next expedition.</p>
                            </div>
                            <span className="ts-collage-floating-pill">
                                Explore. Connect. Experience.
                            </span>
                        </figcaption>
                    </figure>

                    {/* 2. Tropical Coastline */}
                    <figure className="ts-collage-tile ts-collage-coast">
                        <div className="ts-collage-media">
                            <img
                                src={DESTINATION_GALLERY.coast.src}
                                alt={DESTINATION_GALLERY.coast.alt}
                                onError={handleImageFallback}
                            />
                        </div>
                        <figcaption className="ts-collage-tile-caption">
                            {DESTINATION_GALLERY.coast.caption}
                        </figcaption>
                    </figure>

                    {/* 3. Forests & Alpine Lakes */}
                    <figure className="ts-collage-tile ts-collage-forest">
                        <div className="ts-collage-media">
                            <img
                                src={DESTINATION_GALLERY.forest.src}
                                alt={DESTINATION_GALLERY.forest.alt}
                                onError={handleImageFallback}
                            />
                        </div>
                        <figcaption className="ts-collage-tile-caption">
                            {DESTINATION_GALLERY.forest.caption}
                        </figcaption>
                    </figure>
                </div>
            </aside>
        </div>
    );
}

export default Login;
