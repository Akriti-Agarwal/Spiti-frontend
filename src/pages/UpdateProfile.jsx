import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuArrowLeft,
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuRefreshCw,
    LuX,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { getProfile, updateProfile } from "../api/auth";
import { extractApiErrorMessage } from "../api/trips";
import "../styles/tripsync-shared.css";
import "./UpdateProfile.css";

const validateFields = ({ name, phoneNumber }) => {
    const errors = {};
    const trimmedName = (name || "").trim();
    if (!trimmedName) {
        errors.name = "Full name is required.";
    } else if (trimmedName.length < 2) {
        errors.name = "Full name must be at least 2 characters.";
    }

    const trimmedPhone = (phoneNumber || "").trim();
    if (trimmedPhone) {
        const digits = trimmedPhone.replace(/[\s\-+()]/g, "");
        if (!/^\d{10,15}$/.test(digits)) {
            errors.phoneNumber =
                "Enter a valid phone number (10 to 15 digits).";
        }
    }
    return errors;
};

function UpdateProfile() {
    const navigate = useNavigate();

    const [user, setUser] = useState({
        name: "",
        email: "",
        phoneNumber: "",
    });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const loadCurrentProfile = async () => {
        setLoading(true);
        setLoadError("");
        try {
            const data = await getProfile();
            setUser({
                name: data?.name || "",
                email: data?.email || "",
                phoneNumber: data?.phoneNumber || "",
            });
        } catch (err) {
            setLoadError(
                extractApiErrorMessage(
                    err,
                    "Unable to load your profile information."
                )
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        getProfile()
            .then((data) => {
                if (!active) return;
                setUser({
                    name: data?.name || "",
                    email: data?.email || "",
                    phoneNumber: data?.phoneNumber || "",
                });
            })
            .catch((err) => {
                if (!active) return;
                setLoadError(
                    extractApiErrorMessage(
                        err,
                        "Unable to load your profile information."
                    )
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setUser((prev) => ({ ...prev, [name]: value }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFeedback(null);

        const errors = validateFields(user);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setSubmitting(true);
        try {
            await updateProfile({
                name: user.name.trim(),
                phoneNumber: user.phoneNumber.trim(),
            });
            window.dispatchEvent(new Event("profileUpdated"));
            setFeedback({
                type: "success",
                message: "Profile updated successfully.",
            });
            setTimeout(() => navigate("/profile"), 900);
        } catch (err) {
            setFeedback({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Unable to update profile. Please try again."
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
                            <span className="ts-section-kicker">Profile Settings</span>
                            <h1>Edit Profile</h1>
                            <p>
                                Keep your name and contact phone number up to date.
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

                        {loading ? (
                            <div className="ts-skeleton" style={{ height: 220 }} />
                        ) : loadError ? (
                            <div className="ts-state-box is-error">
                                <LuCircleAlert size={24} />
                                <h3>Failed to load profile</h3>
                                <p>{loadError}</p>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    onClick={loadCurrentProfile}
                                >
                                    <LuRefreshCw size={14} />
                                    <span>Retry</span>
                                </button>
                            </div>
                        ) : (
                            <form
                                className="ts-stacked-form"
                                onSubmit={handleSubmit}
                                noValidate
                            >
                                <div className="ts-field">
                                    <label htmlFor="edit-name">
                                        Full Name <span className="ts-req">*</span>
                                    </label>
                                    <input
                                        id="edit-name"
                                        type="text"
                                        name="name"
                                        value={user.name}
                                        onChange={handleChange}
                                        placeholder="Enter your full name"
                                        className={
                                            fieldErrors.name ? "has-error" : ""
                                        }
                                    />
                                    {fieldErrors.name && (
                                        <span className="ts-field-error">
                                            {fieldErrors.name}
                                        </span>
                                    )}
                                </div>

                                <div className="ts-field">
                                    <label htmlFor="edit-email">Email Address</label>
                                    <input
                                        id="edit-email"
                                        type="email"
                                        value={user.email}
                                        disabled
                                    />
                                    <span className="ts-field-hint">
                                        Email cannot be modified through profile updates.
                                    </span>
                                </div>

                                <div className="ts-field">
                                    <label htmlFor="edit-phone">Phone Number</label>
                                    <input
                                        id="edit-phone"
                                        type="tel"
                                        name="phoneNumber"
                                        value={user.phoneNumber}
                                        onChange={handleChange}
                                        placeholder="e.g. +91 9876543210"
                                        className={
                                            fieldErrors.phoneNumber ? "has-error" : ""
                                        }
                                    />
                                    {fieldErrors.phoneNumber && (
                                        <span className="ts-field-error">
                                            {fieldErrors.phoneNumber}
                                        </span>
                                    )}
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
                                        <LuCheck size={16} />
                                        <span>
                                            {submitting
                                                ? "Saving..."
                                                : "Save Changes"}
                                        </span>
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}

export default UpdateProfile;
