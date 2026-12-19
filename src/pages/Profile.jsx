import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuCamera,
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuKeyRound,
    LuMail,
    LuMap,
    LuPencil,
    LuPhone,
    LuRefreshCw,
    LuUser,
    LuX,
    LuCalendar,
    LuArrowLeft,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import {
    getProfile,
    updateProfile,
    uploadProfilePicture,
} from "../api/auth";
import { resolveMediaUrl } from "../api/axios";
import { extractApiErrorMessage } from "../api/trips";
import "../styles/tripsync-shared.css";
import "./Profile.css";

const MAX_PFP_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const validateProfileForm = ({ name, phoneNumber }) => {
    const errors = {};
    const trimmedName = (name || "").trim();
    if (!trimmedName) {
        errors.name = "Full name is required.";
    } else if (trimmedName.length < 2) {
        errors.name = "Full name must be at least 2 characters.";
    } else if (trimmedName.length > 100) {
        errors.name = "Full name must be 100 characters or fewer.";
    }

    const trimmedPhone = (phoneNumber || "").trim();
    if (trimmedPhone) {
        const digitsOnly = trimmedPhone.replace(/[\s\-+()]/g, "");
        if (!/^\d{10,15}$/.test(digitsOnly)) {
            errors.phoneNumber =
                "Enter a valid phone number (10 to 15 digits).";
        }
    }
    return errors;
};

const formatAccountDate = (rawDate) => {
    if (!rawDate) return null;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return String(rawDate);
    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
};

function Profile() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [user, setUser] = useState({
        name: "",
        email: "",
        phoneNumber: "",
        pfp: "",
        createdAt: null,
    });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [avatarError, setAvatarError] = useState(false);

    // Inline Edit Profile state
    const [isEditing, setIsEditing] = useState(false);
    const [formValues, setFormValues] = useState({
        name: "",
        phoneNumber: "",
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [savingProfile, setSavingProfile] = useState(false);
    const [uploadingPfp, setUploadingPfp] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const loadProfileData = async () => {
        setLoading(true);
        setLoadError("");
        try {
            const data = await getProfile();
            const normalized = {
                name: data?.name || "",
                email: data?.email || "",
                phoneNumber: data?.phoneNumber || "",
                pfp: data?.pfp || "",
                createdAt: data?.createdAt || data?.created_at || null,
            };
            setUser(normalized);
            setFormValues({
                name: normalized.name,
                phoneNumber: normalized.phoneNumber,
            });
            setAvatarError(false);
        } catch (err) {
            setLoadError(
                extractApiErrorMessage(
                    err,
                    "Could not load your profile details right now."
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
                const normalized = {
                    name: data?.name || "",
                    email: data?.email || "",
                    phoneNumber: data?.phoneNumber || "",
                    pfp: data?.pfp || "",
                    createdAt: data?.createdAt || data?.created_at || null,
                };
                setUser(normalized);
                setFormValues({
                    name: normalized.name,
                    phoneNumber: normalized.phoneNumber,
                });
                setAvatarError(false);
            })
            .catch((err) => {
                if (!active) return;
                setLoadError(
                    extractApiErrorMessage(
                        err,
                        "Could not load your profile details right now."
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

    const handleStartEdit = () => {
        setFormValues({
            name: user.name || "",
            phoneNumber: user.phoneNumber || "",
        });
        setFieldErrors({});
        setFeedback(null);
        setIsEditing(true);
    };

    const handleCancelEdit = () => {
        setFormValues({
            name: user.name || "",
            phoneNumber: user.phoneNumber || "",
        });
        setFieldErrors({});
        setIsEditing(false);
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormValues((prev) => ({ ...prev, [name]: value }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setFeedback(null);

        const validation = validateProfileForm(formValues);
        if (Object.keys(validation).length > 0) {
            setFieldErrors(validation);
            return;
        }

        setSavingProfile(true);
        try {
            const payload = {
                name: formValues.name.trim(),
                phoneNumber: formValues.phoneNumber.trim(),
            };
            const updated = await updateProfile(payload);
            const nextUser = {
                ...user,
                name: updated?.name ?? payload.name,
                phoneNumber: updated?.phoneNumber ?? payload.phoneNumber,
            };
            setUser(nextUser);
            setIsEditing(false);
            setFeedback({
                type: "success",
                message: "Profile updated successfully.",
            });
            window.dispatchEvent(new Event("profileUpdated"));
        } catch (err) {
            setFeedback({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Unable to update profile. Please try again."
                ),
            });
        } finally {
            setSavingProfile(false);
        }
    };

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        setFeedback(null);
        if (!file.type.startsWith("image/")) {
            setFeedback({
                type: "error",
                message: "Please select a valid image file (JPG, PNG, or WEBP).",
            });
            return;
        }
        if (file.size > MAX_PFP_SIZE_BYTES) {
            setFeedback({
                type: "error",
                message: "Profile picture must be smaller than 5 MB.",
            });
            return;
        }

        setUploadingPfp(true);
        try {
            const res = await uploadProfilePicture(file);
            if (!res?.pfp) {
                throw new Error("Server did not return an updated image URL.");
            }
            setUser((prev) => ({ ...prev, pfp: res.pfp }));
            setAvatarError(false);
            setFeedback({
                type: "success",
                message: "Profile picture updated successfully.",
            });
            window.dispatchEvent(new Event("profileUpdated"));
        } catch (err) {
            setFeedback({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Failed to upload profile picture. Please try again."
                ),
            });
        } finally {
            setUploadingPfp(false);
        }
    };

    const initials = (user.name || user.email || "E")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("");

    const avatarSrc = resolveMediaUrl(user.pfp);
    const createdLabel = formatAccountDate(user.createdAt);

    return (
        <div className="ts-profile-page">
            <Navbar />

            <main className="ts-profile-main">
                <div className="ts-profile-container">
                    <button
                        type="button"
                        className="ts-back-link"
                        onClick={() => navigate("/explore")}
                    >
                        <LuArrowLeft size={16} />
                        <span>Back to Home</span>
                    </button>

                    <div className="ts-profile-header">
                        <span className="ts-section-kicker">Account Overview</span>
                        <h1>My Profile</h1>
                        <p>
                            Manage your personal details, profile photograph, and account
                            security settings.
                        </p>
                    </div>

                    {feedback && (
                        <div
                            className={`ts-inline-alert ${
                                feedback.type === "error" ? "is-error" : "is-success"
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
                                aria-label="Dismiss message"
                            >
                                <LuX size={15} />
                            </button>
                        </div>
                    )}

                    {loading ? (
                        <div className="ts-profile-card">
                            <div className="ts-skeleton" style={{ height: 280 }} />
                        </div>
                    ) : loadError ? (
                        <div className="ts-state-box is-error">
                            <LuCircleAlert size={26} />
                            <h3>Could not load profile</h3>
                            <p>{loadError}</p>
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={loadProfileData}
                            >
                                <LuRefreshCw size={14} />
                                <span>Retry</span>
                            </button>
                        </div>
                    ) : (
                        <div className="ts-profile-grid">
                            {/* Left Avatar & Quick Actions Card */}
                            <section className="ts-profile-card ts-profile-identity">
                                <div className="ts-avatar-ring">
                                    {avatarSrc && !avatarError ? (
                                        <img
                                            src={avatarSrc}
                                            alt={user.name || "Profile photograph"}
                                            onError={() => setAvatarError(true)}
                                        />
                                    ) : (
                                        <span className="ts-avatar-fallback">
                                            {initials}
                                        </span>
                                    )}
                                </div>

                                <h2>{user.name || "TripSync Explorer"}</h2>
                                <p className="ts-profile-email">{user.email}</p>

                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    hidden
                                    accept="image/*"
                                    onChange={handleFileChange}
                                />

                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--full"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploadingPfp}
                                >
                                    <LuCamera size={16} />
                                    <span>
                                        {uploadingPfp
                                            ? "Uploading Photo..."
                                            : "Change Profile Picture"}
                                    </span>
                                </button>

                                <p className="ts-photo-hint">
                                    JPG, PNG, or WEBP up to 5 MB.
                                </p>

                                <div className="ts-profile-side-links">
                                    <button
                                        type="button"
                                        className="ts-side-nav-btn"
                                        onClick={() => navigate("/change-password")}
                                    >
                                        <LuKeyRound size={16} />
                                        <span>Change Password</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="ts-side-nav-btn"
                                        onClick={() => navigate("/my-trips")}
                                    >
                                        <LuMap size={16} />
                                        <span>My Trips &amp; Requests</span>
                                    </button>
                                </div>
                            </section>

                            {/* Right Account Details & Edit Form */}
                            <section className="ts-profile-card ts-profile-details">
                                <div className="ts-card-top-bar">
                                    <div>
                                        <h3>Personal Information</h3>
                                        <p>
                                            {isEditing
                                                ? "Update your editable profile fields below."
                                                : "Your registered TripSync 2.0 account details."}
                                        </p>
                                    </div>
                                    {!isEditing && (
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--primary ts-btn--sm"
                                            onClick={handleStartEdit}
                                        >
                                            <LuPencil size={14} />
                                            <span>Edit Profile</span>
                                        </button>
                                    )}
                                </div>

                                {isEditing ? (
                                    <form
                                        className="ts-profile-form"
                                        onSubmit={handleSaveProfile}
                                        noValidate
                                    >
                                        <div className="ts-field">
                                            <label htmlFor="profile-name">
                                                Full Name <span className="ts-req">*</span>
                                            </label>
                                            <input
                                                id="profile-name"
                                                name="name"
                                                type="text"
                                                value={formValues.name}
                                                onChange={handleInputChange}
                                                placeholder="Enter your full name"
                                                maxLength={100}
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
                                            <label htmlFor="profile-email">
                                                Email Address
                                            </label>
                                            <input
                                                id="profile-email"
                                                type="email"
                                                value={user.email}
                                                disabled
                                                aria-readonly="true"
                                            />
                                            <span className="ts-field-hint">
                                                Email is your sign-in identifier and cannot be
                                                modified here.
                                            </span>
                                        </div>

                                        <div className="ts-field">
                                            <label htmlFor="profile-phone">
                                                Phone Number
                                            </label>
                                            <input
                                                id="profile-phone"
                                                name="phoneNumber"
                                                type="tel"
                                                value={formValues.phoneNumber}
                                                onChange={handleInputChange}
                                                placeholder="e.g. +91 9876543210"
                                                className={
                                                    fieldErrors.phoneNumber
                                                        ? "has-error"
                                                        : ""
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
                                                onClick={handleCancelEdit}
                                                disabled={savingProfile}
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                className="ts-btn ts-btn--primary"
                                                disabled={savingProfile}
                                            >
                                                <LuCheck size={16} />
                                                <span>
                                                    {savingProfile
                                                        ? "Saving..."
                                                        : "Save Changes"}
                                                </span>
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <div className="ts-info-list">
                                        <div className="ts-info-item">
                                            <span className="ts-info-icon">
                                                <LuUser size={17} />
                                            </span>
                                            <div>
                                                <span className="ts-info-label">
                                                    Full Name
                                                </span>
                                                <strong>
                                                    {user.name || "Not provided"}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="ts-info-item">
                                            <span className="ts-info-icon">
                                                <LuMail size={17} />
                                            </span>
                                            <div>
                                                <span className="ts-info-label">
                                                    Email Address
                                                </span>
                                                <strong>
                                                    {user.email || "Not provided"}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="ts-info-item">
                                            <span className="ts-info-icon">
                                                <LuPhone size={17} />
                                            </span>
                                            <div>
                                                <span className="ts-info-label">
                                                    Phone Number
                                                </span>
                                                <strong>
                                                    {user.phoneNumber || "Not added"}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="ts-info-item">
                                            <span className="ts-info-icon">
                                                <LuCalendar size={17} />
                                            </span>
                                            <div>
                                                <span className="ts-info-label">
                                                    Account Created
                                                </span>
                                                <strong>
                                                    {createdLabel ||
                                                        "Not provided by server profile API"}
                                                </strong>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            </main>

            <Footer />
        </div>
    );
}

export default Profile;
