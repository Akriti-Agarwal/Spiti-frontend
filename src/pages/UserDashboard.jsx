import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    LuSearch,
    LuMapPin,
    LuCalendar,
    LuClock,
    LuArrowRight,
    LuCompass,
    LuSend,
    LuShieldCheck,
    LuLayers,
    LuRadio,
    LuWallet,
    LuTriangleAlert,
    LuLock,
    LuSlidersHorizontal,
    LuRefreshCw,
    LuInfo,
    LuX,
    LuBookOpen,
    LuNavigation,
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
import {
    DESTINATIONS_CATALOG,
    EDITORIAL_STORIES,
} from "../data/mockExpeditions";
import heroImg from "../assets/Dashboard-bg.jpg";
import "../styles/tripsync-shared.css";
import "./UserDashboard.css";

const formatDateRange = (start, end) => {
    if (!start && !end) return "Dates announced soon";
    const fmt = (val) => {
        if (!val) return "";
        const parsed = new Date(val);
        if (Number.isNaN(parsed.getTime())) return val;
        return parsed.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };
    if (start && end) return `${fmt(start)} – ${fmt(end)}`;
    return fmt(start || end);
};

function UserDashboard() {
    const navigate = useNavigate();
    const location = useLocation();

    const [trips, setTrips] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [missingEndpoints, setMissingEndpoints] = useState([]);
    const [showSyncNotice, setShowSyncNotice] = useState(true);

    const destParam = new URLSearchParams(location.search).get("destination") || "";

    // Search, Filter & Sort state
    const [heroSearch, setHeroSearch] = useState(destParam);
    const [searchQuery, setSearchQuery] = useState(destParam);
    const [prevDestParam, setPrevDestParam] = useState(destParam);
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [sortBy, setSortBy] = useState("DATE_ASC");

    if (destParam !== prevDestParam) {
        setPrevDestParam(destParam);
        if (destParam) {
            setSearchQuery(destParam);
            setHeroSearch(destParam);
        }
    }

    // Join Modal & Toast Feedback
    const [selectedTripForJoin, setSelectedTripForJoin] = useState(null);
    const [submittingJoin, setSubmittingJoin] = useState(false);
    const [feedbackToast, setFeedbackToast] = useState(null);

    const loadDiscoveryData = async () => {
        setLoading(true);
        setError("");
        try {
            const [tripsResult, reqsResult] = await Promise.allSettled([
                fetchAllExpeditions(),
                fetchMyTripRequests(),
            ]);

            if (tripsResult.status === "fulfilled") {
                console.log("EXPEDITION API RESULT:", tripsResult.value);
                console.log("NORMALIZED TRIPS:", tripsResult.value.trips);
                setTrips(tripsResult.value.trips || []);
                setMissingEndpoints(tripsResult.value.missingEndpoints || []);
            } else {
                setTrips([]);
                setError(
                    extractApiErrorMessage(
                        tripsResult.reason,
                        "Unable to load expeditions right now. Please try again."
                    )
                );
            }

            if (reqsResult.status === "fulfilled") {
                setRequests(reqsResult.value.requests || []);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        Promise.allSettled([fetchAllExpeditions(), fetchMyTripRequests()])
            .then(([tripsResult, reqsResult]) => {
                if (!active) return;

                if (tripsResult.status === "fulfilled") {
                    setTrips(tripsResult.value.trips || []);
                    setMissingEndpoints(tripsResult.value.missingEndpoints || []);
                } else {
                    setTrips([]);
                    setError(
                        extractApiErrorMessage(
                            tripsResult.reason,
                            "Unable to load expeditions right now. Please try again."
                        )
                    );
                }

                if (reqsResult.status === "fulfilled") {
                    setRequests(reqsResult.value.requests || []);
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    // Scroll to anchor hash (#expeditions, #how-it-works)
    useEffect(() => {
        if (location.hash) {
            const targetId = location.hash.replace("#", "");
            const timer = setTimeout(() => {
                const el = document.getElementById(targetId);
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 120);
            return () => clearTimeout(timer);
        }
    }, [location.hash, location.key]);

    // Map tripId -> user's request object (enforces per-trip status check)
    const requestByTripId = useMemo(() => {
        const map = new Map();
        requests.forEach((req) => {
            const key = String(req.tripId ?? req.trip?.id);
            if (key) map.set(key, req);
        });
        return map;
    }, [requests]);

    const featuredTrip = useMemo(() => {
        if (!trips.length) return null;
        return (
            trips.find((t) => t.featured) ||
            trips.find((t) => t.status === "UPCOMING") ||
            trips[0]
        );
    }, [trips]);

    const filteredTrips = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        const list = trips.filter((trip) => {
            const matchesStatus =
                statusFilter === "ALL" ||
                trip.status === statusFilter ||
                (statusFilter === "ACTIVE" && trip.status === "ONGOING");
            const matchesQuery =
                !q ||
                trip.title.toLowerCase().includes(q) ||
                trip.destination.toLowerCase().includes(q) ||
                (trip.region && trip.region.toLowerCase().includes(q)) ||
                trip.description.toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });

        const sorted = [...list];
        sorted.sort((a, b) => {
            if (sortBy === "DATE_ASC") {
                const da = a.start_date ? new Date(a.start_date).getTime() : Number.MAX_SAFE_INTEGER;
                const db = b.start_date ? new Date(b.start_date).getTime() : Number.MAX_SAFE_INTEGER;
                return da - db;
            }
            if (sortBy === "DATE_DESC") {
                const da = a.start_date ? new Date(a.start_date).getTime() : 0;
                const db = b.start_date ? new Date(b.start_date).getTime() : 0;
                return db - da;
            }
            if (sortBy === "DURATION") {
                return (a.durationDays || 0) - (b.durationDays || 0);
            }
            return 0;
        });

        return sorted;
    }, [trips, searchQuery, statusFilter, sortBy]);

    const requestCounts = useMemo(() => {
        const pending = requests.filter((r) => r.status === "PENDING").length;
        const approved = requests.filter((r) => r.status === "APPROVED").length;
        const rejected = requests.filter((r) => r.status === "REJECTED").length;
        return { pending, approved, rejected, total: requests.length };
    }, [requests]);

    const handleHeroSearchSubmit = (e) => {
        e.preventDefault();
        setSearchQuery(heroSearch);
        const el = document.getElementById("expeditions");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const handleDestinationSelect = (destinationName) => {
        setSearchQuery(destinationName);
        setHeroSearch(destinationName);
        setStatusFilter("ALL");
        const el = document.getElementById("expeditions");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const handleConfirmJoin = async (tripId, note) => {
        setSubmittingJoin(true);
        try {
            const res = await submitJoinRequest(tripId, note);
            const targetTrip = trips.find((t) => String(t.id) === String(tripId));
            setRequests((prev) => {
                const filtered = prev.filter(
                    (r) => String(r.tripId ?? r.trip?.id) !== String(tripId)
                );
                return [
                    {
                        ...res.request,
                        tripId,
                        trip: targetTrip || null,
                    },
                    ...filtered,
                ];
            });
            setSelectedTripForJoin(null);
            setFeedbackToast({
                type: "success",
                message: `Join request submitted for "${targetTrip?.title || "Expedition"}". Status: Pending Approval.`,
            });
        } catch (err) {
            setFeedbackToast({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Could not submit join request. Please try again."
                ),
            });
        } finally {
            setSubmittingJoin(false);
        }
    };

    useEffect(() => {
        if (!feedbackToast) return;
        const timer = setTimeout(() => setFeedbackToast(null), 5000);
        return () => clearTimeout(timer);
    }, [feedbackToast]);

    const renderTripCardAction = (trip) => {
        const req = requestByTripId.get(String(trip.id));
        if (req?.status === "APPROVED") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--teal ts-btn--sm"
                    onClick={() => navigate(`/dashboard/${trip.id}`)}
                >
                    <LuNavigation size={14} />
                    <span>Open Dashboard</span>
                </button>
            );
        }

        if (req?.status === "PENDING") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-pending-state"
                    onClick={() => navigate("/my-trips")}
                >
                    <LuClock size={14} />
                    <span>Pending Approval</span>
                </button>
            );
        }

        if (req?.status === "REJECTED") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--primary ts-btn--sm"
                    onClick={() => setSelectedTripForJoin({ trip, isResubmit: true })}
                >
                    <LuRefreshCw size={14} />
                    <span>Request Again</span>
                </button>
            );
        }

        if (trip.status === "COMPLETED") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--secondary ts-btn--sm"
                    disabled
                >
                    <span>Expedition Completed</span>
                </button>
            );
        }

        return (
            <button
                type="button"
                className="ts-btn ts-btn--primary ts-btn--sm"
                onClick={() => setSelectedTripForJoin({ trip, isResubmit: false })}
            >
                <LuSend size={14} />
                <span>Request to Join</span>
            </button>
        );
    };

    return (
        <div className="ts-user-dashboard">
            <Navbar />

            {feedbackToast && (
                <div
                    className={`ts-toast ${
                        feedbackToast.type === "error" ? "is-error" : "is-success"
                    }`}
                    role="status"
                >
                    <span>{feedbackToast.message}</span>
                    <button
                        type="button"
                        onClick={() => setFeedbackToast(null)}
                        aria-label="Dismiss notification"
                    >
                        <LuX size={15} />
                    </button>
                </div>
            )}

            {/* B. HERO SECTION */}
            <section className="ts-hero">
                <img
                    src={heroImg}
                    alt="Himalayan mountain expedition trail"
                    className="ts-hero-bg"
                />
                <div className="ts-hero-scrim" />

                <div className="ts-hero-inner">
                    <div className="ts-hero-eyebrow">
                        <LuCompass size={15} />
                        <span>TripSync 2.0 • Curated Expedition Platform</span>
                    </div>

                    <h1 className="ts-hero-title">Your next adventure starts here.</h1>

                    <p className="ts-hero-subtitle">
                        Discover extraordinary expeditions, explore new destinations and
                        find your place in the journey.
                    </p>

                    <form className="ts-hero-search" onSubmit={handleHeroSearchSubmit}>
                        <div className="ts-hero-search-input-wrap">
                            <LuSearch size={18} className="ts-search-icon" />
                            <input
                                type="text"
                                placeholder="Search by destination or expedition name (e.g. Spiti, Ladakh, Kashmir)..."
                                value={heroSearch}
                                onChange={(e) => setHeroSearch(e.target.value)}
                                aria-label="Search trips by destination or expedition name"
                            />
                        </div>
                        <button type="submit" className="ts-btn ts-btn--primary">
                            <span>Search Trips</span>
                            <LuArrowRight size={16} />
                        </button>
                    </form>

                    <div className="ts-hero-cta-row">
                        <button
                            type="button"
                            className="ts-btn ts-btn--teal"
                            onClick={() => {
                                const el = document.getElementById("expeditions");
                                if (el) el.scrollIntoView({ behavior: "smooth" });
                            }}
                        >
                            <LuCompass size={16} />
                            <span>Explore Expeditions</span>
                        </button>

                        <button
                            type="button"
                            className="ts-btn ts-btn--hero-outline"
                            onClick={() => navigate("/my-trips")}
                        >
                            <span>My Trips</span>
                            {requestCounts.total > 0 && (
                                <span className="ts-hero-count-pill">
                                    {requestCounts.total}
                                </span>
                            )}
                        </button>
                    </div>
                </div>
            </section>

            {/* Transparent Notice when multi-trip GET /api/trips is not yet exposed */}
            {missingEndpoints.length > 0 && showSyncNotice && !error && (
                <div className="ts-container">
                    <div className="ts-api-notice" role="note">
                        <div className="ts-api-notice-content">
                            <LuInfo size={18} />
                            <div>
                                <strong>Backend Notice:</strong> Multi-trip endpoint{" "}
                                <code>GET /api/trips</code> is not exposed on the backend
                                yet. Showing live expedition data from{" "}
                                <code>GET /api/trip</code>.
                            </div>
                        </div>
                        <button
                            type="button"
                            className="ts-api-notice-close"
                            onClick={() => setShowSyncNotice(false)}
                            aria-label="Dismiss notice"
                        >
                            <LuX size={16} />
                        </button>
                    </div>
                </div>
            )}

            {/* C. FEATURED EXPEDITION */}
            {(loading || featuredTrip) && (
                <section
                    className="ts-section ts-section--featured ts-container"
                    aria-labelledby="featured-heading"
                >
                    <div className="ts-section-header">
                        <div>
                            <span className="ts-section-kicker">Spotlight Route</span>
                            <h2 id="featured-heading">Featured Expedition</h2>
                        </div>
                    </div>

                    {loading ? (
                        <div className="ts-featured-skeleton">
                            <div className="ts-skeleton ts-skel-img" />
                            <div className="ts-skel-body">
                                <div className="ts-skeleton ts-skel-line short" />
                                <div className="ts-skeleton ts-skel-line title" />
                                <div className="ts-skeleton ts-skel-line" />
                                <div className="ts-skeleton ts-skel-line" />
                            </div>
                        </div>
                    ) : featuredTrip ? (
                        <article className="ts-featured-card">
                            <div className="ts-featured-media">
                                <ExpeditionImage
                                    src={featuredTrip.coverImage}
                                    alt={featuredTrip.title}
                                />
                                <div className="ts-featured-media-badges">
                                    <TripStatusBadge status={featuredTrip.status} />
                                    <UpcomingTimingBadge
                                        status={featuredTrip.status}
                                        startDate={featuredTrip.start_date}
                                    />
                                    {featuredTrip.altitude && (
                                        <span className="ts-meta-pill">
                                            {featuredTrip.altitude}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="ts-featured-body">
                                <div className="ts-featured-destination">
                                    <LuMapPin size={15} />
                                    <span>{featuredTrip.destination}</span>
                                </div>

                                <h3>{featuredTrip.title}</h3>

                                <p className="ts-featured-desc">{featuredTrip.description}</p>

                                <div className="ts-featured-facts">
                                    <div className="ts-fact">
                                        <LuClock size={16} />
                                        <div>
                                            <span>Duration</span>
                                            <strong>{featuredTrip.duration}</strong>
                                        </div>
                                    </div>
                                    <div className="ts-fact">
                                        <LuCalendar size={16} />
                                        <div>
                                            <span>Travel Dates</span>
                                            <strong>
                                                {formatDateRange(
                                                    featuredTrip.start_date,
                                                    featuredTrip.end_date
                                                )}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                {featuredTrip.highlights?.length > 0 && (
                                    <div className="ts-highlight-chips">
                                        {featuredTrip.highlights.slice(0, 4).map((spot) => (
                                            <span key={spot} className="ts-chip">
                                                {spot}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className="ts-featured-actions">
                                    <button
                                        type="button"
                                        className="ts-btn ts-btn--primary"
                                        onClick={() => navigate(`/trips/${featuredTrip.id}`)}
                                    >
                                        <span>View Details &amp; Itinerary</span>
                                        <LuArrowRight size={16} />
                                    </button>
                                    {renderTripCardAction(featuredTrip)}
                                </div>
                            </div>
                        </article>
                    ) : null}
                </section>
            )}

            {/* D. EXPLORE ALL EXPEDITIONS */}
            <section
                id="expeditions"
                className="ts-section ts-container"
                aria-labelledby="explore-heading"
            >
                <div className="ts-section-header">
                    <div>
                        <span className="ts-section-kicker">Open Catalog</span>
                        <h2 id="explore-heading">Explore All Expeditions</h2>
                        <p className="ts-section-desc">
                            Browse public routes, review complete day-by-day itineraries, and
                            request to join expeditions that match your schedule.
                        </p>
                    </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div className="ts-filter-toolbar">
                    <div className="ts-filter-search">
                        <LuSearch size={16} />
                        <input
                            type="text"
                            placeholder="Filter by destination or expedition name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            aria-label="Filter expeditions"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="ts-clear-search"
                                onClick={() => {
                                    setSearchQuery("");
                                    setHeroSearch("");
                                }}
                                aria-label="Clear search"
                            >
                                <LuX size={14} />
                            </button>
                        )}
                    </div>

                    <div className="ts-filter-tabs" role="tablist" aria-label="Expedition status filter">
                        {[
                            { key: "ALL", label: "All Trips" },
                            { key: "UPCOMING", label: "Upcoming" },
                            { key: "ACTIVE", label: "Active" },
                            { key: "COMPLETED", label: "Completed" },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={statusFilter === tab.key}
                                className={`ts-filter-tab ${
                                    statusFilter === tab.key ? "is-active" : ""
                                }`}
                                onClick={() => setStatusFilter(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="ts-sort-wrap">
                        <LuSlidersHorizontal size={15} />
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label="Sort expeditions"
                        >
                            <option value="DATE_ASC">Sort: Soonest Date</option>
                            <option value="DATE_DESC">Sort: Latest Date</option>
                            <option value="DURATION">Sort: Shortest Duration</option>
                        </select>
                    </div>
                </div>

                {error ? (
                    <div className="ts-state-box is-error">
                        <LuTriangleAlert size={24} />
                        <h3>Could not load expeditions</h3>
                        <p>{error}</p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary ts-btn--sm"
                            onClick={loadDiscoveryData}
                        >
                            <LuRefreshCw size={14} />
                            <span>Retry</span>
                        </button>
                    </div>
                ) : loading ? (
                    <div className="ts-expeditions-grid">
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                            <div key={n} className="ts-trip-card ts-trip-card-skeleton">
                                <div className="ts-skeleton ts-card-skel-img" />
                                <div className="ts-card-skel-body">
                                    <div className="ts-skeleton ts-skel-line short" />
                                    <div className="ts-skeleton ts-skel-line title" />
                                    <div className="ts-skeleton ts-skel-line" />
                                    <div className="ts-skeleton ts-skel-line" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : trips.length === 0 ? (
                    <div className="ts-state-box">
                        <LuCompass size={28} />
                        <h3>No expeditions published yet</h3>
                        <p>
                            The backend did not return any expeditions right now. Check back
                            soon or refresh to sync with the server.
                        </p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={loadDiscoveryData}
                        >
                            <LuRefreshCw size={14} />
                            <span>Refresh</span>
                        </button>
                    </div>
                ) : filteredTrips.length === 0 ? (
                    <div className="ts-state-box">
                        <LuCompass size={28} />
                        <h3>No matching expeditions found</h3>
                        <p>
                            Try clearing your search filter or switching to another status
                            category.
                        </p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={() => {
                                setSearchQuery("");
                                setHeroSearch("");
                                setStatusFilter("ALL");
                            }}
                        >
                            Reset Filters
                        </button>
                    </div>
                ) : (
                    <div className="ts-expeditions-grid">
                        {filteredTrips.map((trip) => {
                            const req = requestByTripId.get(String(trip.id));
                            return (
                                <article key={trip.id} className="ts-trip-card">
                                    <div className="ts-trip-card-media">
                                        <ExpeditionImage
                                            src={trip.coverImage}
                                            alt={trip.title}
                                        />
                                        <div className="ts-trip-card-badges">
                                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                                <TripStatusBadge status={trip.status} />
                                                <UpcomingTimingBadge
                                                    status={trip.status}
                                                    startDate={trip.start_date}
                                                />
                                            </div>
                                            {req && <TripStatusBadge status={req.status} />}
                                        </div>
                                    </div>

                                    <div className="ts-trip-card-body">
                                        <div className="ts-trip-location">
                                            <LuMapPin size={14} />
                                            <span>{trip.destination}</span>
                                        </div>

                                        <h3 className="ts-trip-title">{trip.title}</h3>

                                        <p className="ts-trip-desc">{trip.description}</p>

                                        <div className="ts-trip-meta-list">
                                            <span>
                                                <LuClock size={14} />
                                                {trip.duration}
                                            </span>
                                            <span>
                                                <LuCalendar size={14} />
                                                {formatDateRange(
                                                    trip.start_date,
                                                    trip.end_date
                                                )}
                                            </span>
                                        </div>

                                        <div className="ts-trip-card-footer">
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                                onClick={() =>
                                                    navigate(`/trips/${trip.id}`)
                                                }
                                            >
                                                <span>View Details</span>
                                            </button>
                                            {renderTripCardAction(trip)}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* E. DISCOVER DESTINATIONS */}
            <section className="ts-section ts-band-muted" aria-labelledby="destinations-heading">
                <div className="ts-container">
                    <div className="ts-section-header">
                        <div>
                            <span className="ts-section-kicker">Regions Across India</span>
                            <h2 id="destinations-heading">Discover Destinations</h2>
                            <p className="ts-section-desc">
                                Select a destination to filter open expeditions and seasonal
                                routes.
                            </p>
                        </div>
                    </div>

                    <div className="ts-destinations-grid">
                        {DESTINATIONS_CATALOG.map((dest) => (
                            <button
                                key={dest.name}
                                type="button"
                                className="ts-dest-card"
                                onClick={() => handleDestinationSelect(dest.name)}
                            >
                                <ExpeditionImage
                                    src={dest.image}
                                    alt={dest.name}
                                />
                                <div className="ts-dest-scrim" />
                                <div className="ts-dest-content">
                                    <span className="ts-dest-season">{dest.season}</span>
                                    <h3>{dest.name}</h3>
                                    <p className="ts-dest-subtitle">{dest.subtitle}</p>
                                    <span className="ts-dest-tagline">{dest.tagline}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {/* F. HOW TRIPSYNC WORKS */}
            <section
                id="how-it-works"
                className="ts-section ts-container"
                aria-labelledby="how-heading"
            >
                <div className="ts-section-header ts-section-header-center">
                    <div>
                        <span className="ts-section-kicker">Simple, Verified Flow</span>
                        <h2 id="how-heading">How TripSync Works</h2>
                        <p className="ts-section-desc">
                            From public discovery to private crew coordination in three
                            clear stages.
                        </p>
                    </div>
                </div>

                <div className="ts-steps-grid">
                    <div className="ts-step-card">
                        <div className="ts-step-top">
                            <span className="ts-step-num">01</span>
                            <span className="ts-step-icon">
                                <LuCompass size={22} />
                            </span>
                        </div>
                        <h3>Discover</h3>
                        <p>
                            Explore available expeditions across high-altitude passes, coastal
                            trails, and desert circuits with complete public itineraries.
                        </p>
                    </div>

                    <div className="ts-step-card">
                        <div className="ts-step-top">
                            <span className="ts-step-num">02</span>
                            <span className="ts-step-icon">
                                <LuSend size={22} />
                            </span>
                        </div>
                        <h3>Request</h3>
                        <p>
                            Apply to join an expedition that fits your dates and track your
                            Pending, Approved, or Rejected status anytime in My Trips.
                        </p>
                    </div>

                    <div className="ts-step-card">
                        <div className="ts-step-top">
                            <span className="ts-step-num">03</span>
                            <span className="ts-step-icon">
                                <LuShieldCheck size={22} />
                            </span>
                        </div>
                        <h3>Experience</h3>
                        <p>
                            Once approved for a specific trip, unlock its exclusive expedition
                            workspace with live map telemetry, squad roster, and SOS tools.
                        </p>
                    </div>
                </div>
            </section>

            {/* G. WHY TRIPSYNC? */}
            <section className="ts-section ts-band-dark" aria-labelledby="why-heading">
                <div className="ts-container">
                    <div className="ts-why-layout">
                        <div className="ts-why-intro">
                            <span className="ts-section-kicker is-light">
                                Built for Real Expeditions
                            </span>
                            <h2 id="why-heading">Why TripSync?</h2>
                            <p>
                                TripSync separates open travel discovery from private crew
                                safety tools. Everyone can browse routes and itineraries, while
                                sensitive operational features remain locked to approved members
                                of each expedition.
                            </p>

                            <div className="ts-access-callout">
                                <LuLock size={18} />
                                <div>
                                    <strong>Per-Trip Access Protection</strong>
                                    <span>
                                        Approval for one expedition grants access solely to
                                        that expedition&apos;s private dashboard—never to other
                                        trips.
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="ts-features-grid">
                            <div className="ts-feature-item">
                                <LuCompass size={20} />
                                <div>
                                    <h4>Multiple Expedition Discovery</h4>
                                    <p>
                                        Search and compare upcoming, ongoing, and completed
                                        journeys across regions.
                                    </p>
                                </div>
                            </div>

                            <div className="ts-feature-item">
                                <LuLayers size={20} />
                                <div>
                                    <h4>Organised Itineraries</h4>
                                    <p>
                                        Day-by-day route plans, altitudes, and stopovers visible
                                        before you apply.
                                    </p>
                                </div>
                            </div>

                            <div className="ts-feature-item">
                                <LuShieldCheck size={20} />
                                <div>
                                    <h4>Verified Membership Approval</h4>
                                    <p>
                                        Admins vet every join request so expedition cohorts stay
                                        safe and coordinated.
                                    </p>
                                </div>
                            </div>

                            <div className="ts-feature-item is-private">
                                <LuLock size={20} />
                                <div>
                                    <div className="ts-feature-title-row">
                                        <h4>Private Expedition Coordination</h4>
                                        <span className="ts-private-tag">Approved Only</span>
                                    </div>
                                    <p>
                                        Member directory, crew roles, and trip updates strictly
                                        for verified participants.
                                    </p>
                                </div>
                            </div>

                            <div className="ts-feature-item is-private">
                                <LuRadio size={20} />
                                <div>
                                    <div className="ts-feature-title-row">
                                        <h4>Live Location Tracking</h4>
                                        <span className="ts-private-tag">Approved Only</span>
                                    </div>
                                    <p>
                                        Real-time convoy map and GPS updates shared only inside
                                        your approved trip workspace.
                                    </p>
                                </div>
                            </div>

                            <div className="ts-feature-item is-private">
                                <LuWallet size={20} />
                                <div>
                                    <div className="ts-feature-title-row">
                                        <h4>Expense Management &amp; SOS</h4>
                                        <span className="ts-private-tag">Approved Only</span>
                                    </div>
                                    <p>
                                        Shared trip expense tracking and one-tap emergency SOS
                                        reserved exclusively for active approved members.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* G. UPCOMING ADVENTURES / TRAVEL INSPIRATION */}
            <section className="ts-section ts-band-muted" aria-labelledby="editorial-heading">
                <div className="ts-container">
                    <div className="ts-section-header">
                        <div>
                            <span className="ts-section-kicker">Field Notes &amp; Stories</span>
                            <h2 id="editorial-heading">
                                Upcoming Adventures &amp; Travel Inspiration
                            </h2>
                            <p className="ts-section-desc">
                                Route dispatches, acclimatisation guides, and seasonal trail
                                highlights from our expedition leads.
                            </p>
                        </div>
                    </div>

                    <div className="ts-editorial-grid">
                        {EDITORIAL_STORIES.map((story) => {
                            const matchedTrip =
                                trips.find((t) => String(t.id) === String(story.tripId)) ||
                                trips.find((t) =>
                                    t.destination
                                        .toLowerCase()
                                        .includes(story.region.toLowerCase())
                                );

                            return (
                                <article key={story.id} className="ts-editorial-card">
                                    <div className="ts-editorial-media">
                                        <ExpeditionImage
                                            src={story.image}
                                            alt={story.title}
                                        />
                                        <span className="ts-editorial-tag">{story.tag}</span>
                                    </div>
                                    <div className="ts-editorial-body">
                                        <div className="ts-editorial-meta">
                                            <span>{story.region}</span>
                                            <span>•</span>
                                            <span>
                                                <LuBookOpen size={13} /> {story.readTime}
                                            </span>
                                        </div>
                                        <h3>{story.title}</h3>
                                        <p>{story.excerpt}</p>
                                        <button
                                            type="button"
                                            className="ts-editorial-link"
                                            onClick={() =>
                                                matchedTrip
                                                    ? navigate(`/trips/${matchedTrip.id}`)
                                                    : handleDestinationSelect(story.region)
                                            }
                                        >
                                            <span>
                                                {matchedTrip
                                                    ? "Explore Related Route"
                                                    : `Filter ${story.region} Expeditions`}
                                            </span>
                                            <LuArrowRight size={15} />
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* J. FOOTER */}
            <Footer />

            {/* Join Request Modal */}
            {selectedTripForJoin && (
                <JoinRequestModal
                    trip={selectedTripForJoin.trip}
                    isResubmit={selectedTripForJoin.isResubmit}
                    submitting={submittingJoin}
                    onClose={() => setSelectedTripForJoin(null)}
                    onConfirm={handleConfirmJoin}
                />
            )}
        </div>
    );
}

export default UserDashboard;
