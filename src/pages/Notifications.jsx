import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuArrowLeft,
    LuBell,
    LuCircleAlert,
    LuCircleCheck,
    LuCircleX,
    LuClock,
    LuCompass,
    LuInfo,
    LuNavigation,
    LuRefreshCw,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import {
    extractApiErrorMessage,
    fetchAllExpeditions,
    fetchMyTripRequests,
} from "../api/trips";
import "../styles/tripsync-shared.css";
import "./UpdateProfile.css";

function Notifications() {
    const navigate = useNavigate();

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [endpointMissing, setEndpointMissing] = useState(false);

    const loadNotifications = async () => {
        setLoading(true);
        setError("");
        try {
            const [reqsRes, tripsRes] = await Promise.all([
                fetchMyTripRequests(),
                fetchAllExpeditions().catch(() => ({ trips: [] })),
            ]);
            const tripsById = new Map(
                (tripsRes.trips || []).map((t) => [String(t.id), t])
            );
            const mapped = (reqsRes.requests || []).map((req) => ({
                ...req,
                trip: req.trip || tripsById.get(String(req.tripId)) || null,
            }));
            setItems(mapped);
            setEndpointMissing(Boolean(reqsRes.endpointMissing));
        } catch (err) {
            setError(
                extractApiErrorMessage(
                    err,
                    "Unable to check notifications right now."
                )
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        Promise.all([
            fetchMyTripRequests(),
            fetchAllExpeditions().catch(() => ({ trips: [] })),
        ])
            .then(([reqsRes, tripsRes]) => {
                if (!active) return;
                const tripsById = new Map(
                    (tripsRes.trips || []).map((t) => [String(t.id), t])
                );
                const mapped = (reqsRes.requests || []).map((req) => ({
                    ...req,
                    trip: req.trip || tripsById.get(String(req.tripId)) || null,
                }));
                setItems(mapped);
                setEndpointMissing(Boolean(reqsRes.endpointMissing));
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    extractApiErrorMessage(
                        err,
                        "Unable to check notifications right now."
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

    const renderStatusIcon = (status) => {
        if (status === "APPROVED") return <LuCircleCheck size={18} color="#047857" />;
        if (status === "REJECTED") return <LuCircleX size={18} color="#b91c1c" />;
        return <LuClock size={18} color="#b45309" />;
    };

    return (
        <div className="ts-subpage">
            <Navbar />

            <main className="ts-subpage-main">
                <div className="ts-subpage-narrow" style={{ maxWidth: 820 }}>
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
                            <span className="ts-section-kicker">Activity Feed</span>
                            <h1>Notifications</h1>
                            <p>
                                Membership approval updates and expedition status notices
                                for your account.
                            </p>
                        </div>

                        {endpointMissing && !error && (
                            <div className="ts-api-notice" style={{ marginTop: 0, marginBottom: 20 }}>
                                <div className="ts-api-notice-content">
                                    <LuInfo size={18} />
                                    <div>
                                        <strong>Awaiting Backend Support:</strong>{" "}
                                        Dedicated notification endpoints (
                                        <code>GET /api/notifications</code>) and{" "}
                                        <code>GET /api/trips/my-requests</code> are not yet
                                        exposed by the Spring Boot backend. Real
                                        notifications will appear here once added.
                                    </div>
                                </div>
                            </div>
                        )}

                        {error ? (
                            <div className="ts-state-box is-error">
                                <LuCircleAlert size={24} />
                                <h3>Could not load notifications</h3>
                                <p>{error}</p>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    onClick={loadNotifications}
                                >
                                    <LuRefreshCw size={14} />
                                    <span>Retry</span>
                                </button>
                            </div>
                        ) : loading ? (
                            <div className="ts-skeleton" style={{ height: 180 }} />
                        ) : items.length === 0 ? (
                            <div className="ts-state-box">
                                <LuBell size={28} />
                                <h3>No notifications yet</h3>
                                <p>
                                    {endpointMissing
                                        ? "Once the backend notification or membership-status endpoints are implemented, your expedition updates will be displayed here."
                                        : "You have no membership updates right now. Explore expeditions to request joining a trip."}
                                </p>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    onClick={() => navigate("/explore#expeditions")}
                                >
                                    <LuCompass size={14} />
                                    <span>Explore Expeditions</span>
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                {items.map((req) => {
                                    const tripId = req.trip?.id ?? req.tripId;
                                    const title =
                                        req.trip?.title || `Expedition #${tripId}`;
                                    return (
                                        <div
                                            key={req.requestId || tripId}
                                            className="ts-info-item"
                                            style={{ justifyContent: "space-between", flexWrap: "wrap" }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                                {renderStatusIcon(req.status)}
                                                <div>
                                                    <strong>{title}</strong>
                                                    <span
                                                        style={{
                                                            display: "block",
                                                            fontSize: 13,
                                                            color: "var(--ts-ink-muted)",
                                                        }}
                                                    >
                                                        Membership Status: {req.status}
                                                    </span>
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", gap: 8 }}>
                                                <button
                                                    type="button"
                                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                                    onClick={() => navigate("/my-trips")}
                                                >
                                                    View in My Trips
                                                </button>
                                                {req.status === "APPROVED" && (
                                                    <button
                                                        type="button"
                                                        className="ts-btn ts-btn--teal ts-btn--sm"
                                                        onClick={() =>
                                                            navigate(`/dashboard/${tripId}`)
                                                        }
                                                    >
                                                        <LuNavigation size={14} />
                                                        <span>Open Dashboard</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}

export default Notifications;
