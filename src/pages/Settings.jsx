import { useNavigate } from "react-router-dom";
import {
    LuArrowLeft,
    LuInfo,
    LuKeyRound,
    LuLogOut,
    LuPencil,
    LuShieldCheck,
    LuUser,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "../styles/tripsync-shared.css";
import "./UpdateProfile.css";

function Settings() {
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("globalRole");
        localStorage.removeItem("authUser");
        navigate("/login");
    };

    return (
        <div className="ts-subpage">
            <Navbar />

            <main className="ts-subpage-main">
                <div className="ts-subpage-narrow" style={{ maxWidth: 760 }}>
                    <button
                        type="button"
                        className="ts-back-link"
                        onClick={() => navigate("/explore")}
                    >
                        <LuArrowLeft size={16} />
                        <span>Back to Home</span>
                    </button>

                    <div className="ts-form-card">
                        <div className="ts-form-card-head">
                            <span className="ts-section-kicker">Preferences &amp; Access</span>
                            <h1>Account Settings</h1>
                            <p>
                                Manage your profile, password, and active session on
                                TripSync 2.0.
                            </p>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div
                                className="ts-info-item"
                                style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span className="ts-info-icon">
                                        <LuUser size={17} />
                                    </span>
                                    <div>
                                        <strong>Profile &amp; Photograph</strong>
                                        <span style={{ display: "block", fontSize: 13, color: "var(--ts-ink-muted)" }}>
                                            View account information or update your profile photo.
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    onClick={() => navigate("/profile")}
                                >
                                    Open Profile
                                </button>
                            </div>

                            <div
                                className="ts-info-item"
                                style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span className="ts-info-icon">
                                        <LuPencil size={17} />
                                    </span>
                                    <div>
                                        <strong>Personal Details</strong>
                                        <span style={{ display: "block", fontSize: 13, color: "var(--ts-ink-muted)" }}>
                                            Edit your full name and contact phone number.
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    onClick={() => navigate("/update-profile")}
                                >
                                    Edit Profile
                                </button>
                            </div>

                            <div
                                className="ts-info-item"
                                style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span className="ts-info-icon">
                                        <LuKeyRound size={17} />
                                    </span>
                                    <div>
                                        <strong>Password &amp; Security</strong>
                                        <span style={{ display: "block", fontSize: 13, color: "var(--ts-ink-muted)" }}>
                                            Update your account password via authenticated API.
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    onClick={() => navigate("/change-password")}
                                >
                                    Change Password
                                </button>
                            </div>

                            <div className="ts-api-notice" style={{ marginTop: 6 }}>
                                <div className="ts-api-notice-content">
                                    <LuInfo size={18} />
                                    <div>
                                        <strong>Notification &amp; Privacy Preferences:</strong>{" "}
                                        Server-persisted alert preferences require backend
                                        endpoints (<code>GET /api/profile/preferences</code>,{" "}
                                        <code>PUT /api/profile/preferences</code>) which are
                                        not yet exposed by the Spring Boot backend.
                                    </div>
                                </div>
                            </div>

                            <div
                                className="ts-info-item"
                                style={{
                                    justifyContent: "space-between",
                                    flexWrap: "wrap",
                                    marginTop: 6,
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span className="ts-info-icon">
                                        <LuShieldCheck size={17} />
                                    </span>
                                    <div>
                                        <strong>Active Session</strong>
                                        <span style={{ display: "block", fontSize: 13, color: "var(--ts-ink-muted)" }}>
                                            Sign out of this browser and clear your JWT token.
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    style={{ color: "#b91c1c", borderColor: "rgba(185,28,28,0.28)" }}
                                    onClick={handleLogout}
                                >
                                    <LuLogOut size={14} />
                                    <span>Logout</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}

export default Settings;
