import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuSearch,
    LuClock,
    LuCircleCheck,
    LuCircleX,
    LuMapPin,
    LuCalendar,
    LuLock,
    LuNavigation,
    LuRefreshCw,
    LuCompass,
    LuArrowRight,
    LuInfo,
    LuX,
    LuTriangleAlert,
    LuLayers,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import TripStatusBadge, { UpcomingTimingBadge } from "../components/TripStatusBadge";
import JoinRequestModal from "../components/JoinRequestModal";
import ExpeditionImage from "../components/ExpeditionImage";
import {
    extractApiErrorMessage,
    fetchAllExpeditions,
    fetchMyTripRequests,
    submitJoinRequest,
} from "../api/trips";
import "../styles/tripsync-shared.css";
import "./MyTrips.css";

const formatShortDate = (val) => {
    if (!val) return "TBD";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function MyTrips() {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [endpointMissing, setEndpointMissing] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState("ALL");

    const [resubmitTarget, setResubmitTarget] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState(null);

    const hydrateRequests = async () => {
        const [reqsRes, tripsResult] = await Promise.all([
            fetchMyTripRequests(),
            fetchAllExpeditions().catch(() => ({ trips: [] })),
        ]);
        const tripsById = new Map(
            (tripsResult.trips || []).map((t) => [String(t.id), t])
        );
        const enriched = (reqsRes.requests || []).map((req) => ({
            ...req,
            trip: tripsById.get(String(req.tripId)) || req.trip || null,
        }));
        return {
            requests: enriched,
            endpointMissing: Boolean(reqsRes.endpointMissing),
        };
    };

    const loadMyTrips = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await hydrateRequests();
            setRequests(data.requests);
            setEndpointMissing(data.endpointMissing);
        } catch (err) {
            setError(
                extractApiErrorMessage(
                    err,
                    "Unable to load your trip requests. Please try again."
                )
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        hydrateRequests()
            .then((data) => {
                if (!active) return;
                setRequests(data.requests);
                setEndpointMissing(data.endpointMissing);
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    extractApiErrorMessage(
                        err,
                        "Unable to load your trip requests. Please try again."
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

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(timer);
    }, [toast]);

    const filteredRequests = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return requests.filter((req) => {
            const matchesCategory =
                activeCategory === "ALL" || req.status === activeCategory;
            const title = req.trip?.title || "";
            const dest = req.trip?.destination || "";
            const matchesQuery =
                !q ||
                title.toLowerCase().includes(q) ||
                dest.toLowerCase().includes(q);
            return matchesCategory && matchesQuery;
        });
    }, [requests, searchQuery, activeCategory]);

    const counts = useMemo(() => {
        return {
            total: requests.length,
            pending: requests.filter((r) => r.status === "PENDING").length,
            approved: requests.filter((r) => r.status === "APPROVED").length,
            rejected: requests.filter((r) => r.status === "REJECTED").length,
        };
    }, [requests]);

    const grouped = useMemo(() => {
        return {
            PENDING: filteredRequests.filter((r) => r.status === "PENDING"),
            APPROVED: filteredRequests.filter((r) => r.status === "APPROVED"),
            REJECTED: filteredRequests.filter((r) => r.status === "REJECTED"),
        };
    }, [filteredRequests]);

    const handleResubmit = async (tripId, note) => {
        setSubmitting(true);
        try {
            const res = await submitJoinRequest(tripId, note);
            setRequests((prev) =>
                prev.map((item) =>
                    String(item.tripId ?? item.trip?.id) === String(tripId)
                        ? { ...item, ...res.request, status: "PENDING" }
                        : item
                )
            );
            setResubmitTarget(null);
            setToast({
                type: "success",
                message: "Your membership request has been resubmitted for approval.",
            });
        } catch (err) {
            setToast({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Failed to resubmit join request. Please try again."
                ),
            });
        } finally {
            setSubmitting(false);
        }
    };

    const renderRequestCard = (req) => {
        const trip = req.trip || {};
        const tripId = trip.id ?? req.tripId;

        return (
            <article
                key={req.requestId || tripId}
                className={`ts-mytrip-card is-${req.status.toLowerCase()}`}
            >
                <div className="ts-mytrip-media">
                    <ExpeditionImage
                        src={trip.coverImage}
                        alt={trip.title || "Expedition"}
                    />
                    <div className="ts-mytrip-media-badge">
                        <TripStatusBadge status={req.status} />
                    </div>
                </div>

                <div className="ts-mytrip-body">
                    <div className="ts-mytrip-top-meta">
                        <span className="ts-mytrip-dest">
                            <LuMapPin size={14} />
                            {trip.destination || "Expedition Region"}
                        </span>
                        {trip.status && (
                            <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
                                <TripStatusBadge status={trip.status} />
                                <UpcomingTimingBadge
                                    status={trip.status}
                                    startDate={trip.start_date}
                                />
                            </div>
                        )}
                    </div>

                    <h3>{trip.title || `Expedition #${tripId}`}</h3>

                    <p className="ts-mytrip-desc">{trip.description}</p>

                    <div className="ts-mytrip-dates">
                        <span>
                            <LuClock size={14} /> {trip.duration || "Multi-day"}
                        </span>
                        <span>
                            <LuCalendar size={14} />{" "}
                            {trip.start_date
                                ? `${formatShortDate(trip.start_date)} – ${formatShortDate(
                                      trip.end_date
                                  )}`
                                : "Dates TBD"}
                        </span>
                    </div>

                    <div className="ts-mytrip-request-log">
                        <span>Requested on {formatShortDate(req.requestedAt)}</span>
                        {req.note && <p className="ts-mytrip-note">&ldquo;{req.note}&rdquo;</p>}
                    </div>

                    {req.status === "PENDING" && (
                        <div className="ts-mytrip-status-box is-pending">
                            <LuLock size={15} />
                            <span>
                                Awaiting admin review. Private expedition dashboard, member
                                roster, and live GPS remain locked until approved.
                            </span>
                        </div>
                    )}

                    {req.status === "APPROVED" && (
                        <div className="ts-mytrip-status-box is-approved">
                            <LuCircleCheck size={15} />
                            <span>
                                {req.reviewComment ||
                                    "Your membership is verified for this expedition."}
                            </span>
                        </div>
                    )}

                    {req.status === "REJECTED" && (
                        <div className="ts-mytrip-status-box is-rejected">
                            <LuCircleX size={15} />
                            <span>
                                {req.reviewComment ||
                                    "This request was not approved for the current cohort."}
                            </span>
                        </div>
                    )}

                    <div className="ts-mytrip-actions">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={() => navigate(`/trips/${tripId}`)}
                        >
                            <span>View Public Details</span>
                        </button>

                        {req.status === "APPROVED" && (
                            <button
                                type="button"
                                className="ts-btn ts-btn--teal ts-btn--sm"
                                onClick={() => navigate(`/dashboard/${tripId}`)}
                            >
                                <LuNavigation size={14} />
                                <span>Open Trip Dashboard</span>
                            </button>
                        )}

                        {req.status === "REJECTED" && (
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={() => setResubmitTarget(trip)}
                            >
                                <LuRefreshCw size={14} />
                                <span>Request Again</span>
                            </button>
                        )}
                    </div>
                </div>
            </article>
        );
    };

    const categoriesToShow =
        activeCategory === "ALL"
            ? ["APPROVED", "PENDING", "REJECTED"]
            : [activeCategory];

    const categoryMeta = {
        APPROVED: {
            title: "Approved Trips",
            subtitle: "Verified expeditions with active access to your private crew workspace.",
            empty: "No approved trips yet. Once an expedition admin approves your request, your workspace button will appear here.",
        },
        PENDING: {
            title: "Pending Approval",
            subtitle: "Requests currently under review by expedition organisers.",
            empty: "You have no pending join requests right now.",
        },
        REJECTED: {
            title: "Rejected Requests",
            subtitle: "Previous requests you can review or resubmit.",
            empty: "No rejected requests.",
        },
    };

    return (
        <div className="ts-mytrips-page">
            <Navbar />

            {toast && (
                <div
                    className={`ts-toast ${
                        toast.type === "error" ? "is-error" : "is-success"
                    }`}
                    role="status"
                >
                    <span>{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label="Dismiss message"
                    >
                        <LuX size={15} />
                    </button>
                </div>
            )}

            <section className="ts-mytrips-header">
                <div className="ts-mytrips-container">
                    <div className="ts-mytrips-header-row">
                        <div>
                            <span className="ts-section-kicker">Membership Hub</span>
                            <h1>My Trips &amp; Join Requests</h1>
                            <p>
                                Manage every expedition you&apos;ve applied for. Open private
                                dashboards for approved trips, monitor pending reviews, or
                                reapply to rejected requests.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="ts-btn ts-btn--primary"
                            onClick={() => navigate("/explore#expeditions")}
                        >
                            <LuCompass size={16} />
                            <span>Explore More Expeditions</span>
                        </button>
                    </div>

                    {endpointMissing && !error && (
                        <div className="ts-api-notice" role="note">
                            <div className="ts-api-notice-content">
                                <LuInfo size={18} />
                                <div>
                                    <strong>Awaiting Backend Endpoint:</strong>{" "}
                                    <code>GET /api/trips/my-requests</code> is not yet
                                    exposed by the Spring Boot backend. Joining expeditions via{" "}
                                    <code>POST /api/trips/&#123;tripId&#125;/join-requests</code>{" "}
                                    is active, and your persisted membership list will appear
                                    here once <code>GET /api/trips/my-requests</code> is added.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Summary Cards */}
                    <div className="ts-summary-grid">
                        <button
                            type="button"
                            className={`ts-kpi-card ${
                                activeCategory === "ALL" ? "is-selected" : ""
                            }`}
                            onClick={() => setActiveCategory("ALL")}
                        >
                            <span className="ts-kpi-icon is-total">
                                <LuLayers size={20} />
                            </span>
                            <div>
                                <span className="ts-kpi-label">Total Requests</span>
                                <strong className="ts-kpi-value">{counts.total}</strong>
                            </div>
                        </button>

                        <button
                            type="button"
                            className={`ts-kpi-card ${
                                activeCategory === "PENDING" ? "is-selected" : ""
                            }`}
                            onClick={() => setActiveCategory("PENDING")}
                        >
                            <span className="ts-kpi-icon is-pending">
                                <LuClock size={20} />
                            </span>
                            <div>
                                <span className="ts-kpi-label">Pending Approval</span>
                                <strong className="ts-kpi-value">{counts.pending}</strong>
                            </div>
                        </button>

                        <button
                            type="button"
                            className={`ts-kpi-card ${
                                activeCategory === "APPROVED" ? "is-selected" : ""
                            }`}
                            onClick={() => setActiveCategory("APPROVED")}
                        >
                            <span className="ts-kpi-icon is-approved">
                                <LuCircleCheck size={20} />
                            </span>
                            <div>
                                <span className="ts-kpi-label">Approved Trips</span>
                                <strong className="ts-kpi-value">{counts.approved}</strong>
                            </div>
                        </button>

                        <button
                            type="button"
                            className={`ts-kpi-card ${
                                activeCategory === "REJECTED" ? "is-selected" : ""
                            }`}
                            onClick={() => setActiveCategory("REJECTED")}
                        >
                            <span className="ts-kpi-icon is-rejected">
                                <LuCircleX size={20} />
                            </span>
                            <div>
                                <span className="ts-kpi-label">Rejected Requests</span>
                                <strong className="ts-kpi-value">{counts.rejected}</strong>
                            </div>
                        </button>
                    </div>
                </div>
            </section>

            <main className="ts-mytrips-main ts-mytrips-container">
                {/* Search & Category Filter Bar */}
                <div className="ts-mytrips-toolbar">
                    <div className="ts-filter-search">
                        <LuSearch size={16} />
                        <input
                            type="text"
                            placeholder="Search your trips by name or destination..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            aria-label="Search my trips"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="ts-clear-search"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear search"
                            >
                                <LuX size={14} />
                            </button>
                        )}
                    </div>

                    <div className="ts-filter-tabs" role="tablist">
                        {[
                            { key: "ALL", label: `All (${counts.total})` },
                            { key: "APPROVED", label: `Approved (${counts.approved})` },
                            { key: "PENDING", label: `Pending (${counts.pending})` },
                            { key: "REJECTED", label: `Rejected (${counts.rejected})` },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={activeCategory === tab.key}
                                className={`ts-filter-tab ${
                                    activeCategory === tab.key ? "is-active" : ""
                                }`}
                                onClick={() => setActiveCategory(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {error ? (
                    <div className="ts-state-box is-error">
                        <LuTriangleAlert size={26} />
                        <h3>Failed to load your trips</h3>
                        <p>{error}</p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary ts-btn--sm"
                            onClick={loadMyTrips}
                        >
                            <LuRefreshCw size={14} />
                            <span>Retry</span>
                        </button>
                    </div>
                ) : loading ? (
                    <div className="ts-mytrips-grid">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="ts-skeleton" style={{ height: 340 }} />
                        ))}
                    </div>
                ) : requests.length === 0 ? (
                    <div className="ts-mytrips-empty">
                        <LuCompass size={34} />
                        <h2>
                            {endpointMissing
                                ? "Membership request list awaiting backend endpoint"
                                : "You haven't requested to join any expeditions yet"}
                        </h2>
                        <p>
                            {endpointMissing
                                ? "Your Spring Boot backend currently supports submitting requests via POST /api/trips/{tripId}/join-requests, while GET /api/trips/my-requests is still required to list your saved request statuses."
                                : "Browse public expeditions, review full itineraries, and submit a membership request to get started."}
                        </p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary"
                            onClick={() => navigate("/explore#expeditions")}
                        >
                            <span>Browse Expeditions</span>
                            <LuArrowRight size={16} />
                        </button>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="ts-mytrips-empty">
                        <LuSearch size={30} />
                        <h2>No matching trip requests</h2>
                        <p>Try adjusting your search text or selecting All Requests.</p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={() => {
                                setSearchQuery("");
                                setActiveCategory("ALL");
                            }}
                        >
                            Reset Filters
                        </button>
                    </div>
                ) : (
                    <div className="ts-mytrips-sections">
                        {categoriesToShow.map((cat) => {
                            const items = grouped[cat] || [];
                            const meta = categoryMeta[cat];
                            return (
                                <section key={cat} className="ts-category-block">
                                    <div className="ts-category-head">
                                        <div>
                                            <h2>
                                                {meta.title}{" "}
                                                <span className="ts-category-count">
                                                    {items.length}
                                                </span>
                                            </h2>
                                            <p>{meta.subtitle}</p>
                                        </div>
                                    </div>

                                    {items.length === 0 ? (
                                        <div className="ts-category-empty">{meta.empty}</div>
                                    ) : (
                                        <div className="ts-mytrips-grid">
                                            {items.map((req) => renderRequestCard(req))}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
            </main>

            <Footer />

            {resubmitTarget && (
                <JoinRequestModal
                    trip={resubmitTarget}
                    isResubmit
                    submitting={submitting}
                    onClose={() => setResubmitTarget(null)}
                    onConfirm={handleResubmit}
                />
            )}
        </div>
    );
}

export default MyTrips;
