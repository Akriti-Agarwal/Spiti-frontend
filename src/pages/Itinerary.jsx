import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    LuArrowLeft,
    LuCalendarDays,
    LuCircleAlert,
    LuCompass,
    LuMapPin,
    LuRefreshCw,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import TripStatusBadge from "../components/TripStatusBadge";
import ExpeditionImage from "../components/ExpeditionImage";
import {
    extractApiErrorMessage,
    fetchAllExpeditions,
    fetchExpeditionById,
    fetchPublicItinerary,
} from "../api/trips";
import "../styles/tripsync-shared.css";
import "./Itinerary.css";

function Itinerary() {
    const { tripId: routeTripId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const queryTripId = searchParams.get("tripId");

    const [trips, setTrips] = useState([]);
    const [selectedTripId, setSelectedTripId] = useState(
        () => routeTripId || queryTripId || ""
    );
    const [selectedTrip, setSelectedTrip] = useState(null);
    const [days, setDays] = useState([]);
    const [loadingTrips, setLoadingTrips] = useState(true);
    const [loadingItinerary, setLoadingItinerary] = useState(false);
    const [error, setError] = useState("");

    const activeTripId = useMemo(() => {
        if (routeTripId) return String(routeTripId);
        if (selectedTripId) return String(selectedTripId);
        if (queryTripId) return String(queryTripId);
        return trips[0]?.id ? String(trips[0].id) : "";
    }, [routeTripId, selectedTripId, queryTripId, trips]);

    useEffect(() => {
        let active = true;
        fetchAllExpeditions()
            .then(({ trips: list }) => {
                if (!active) return;
                setTrips(list);
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    extractApiErrorMessage(
                        err,
                        "Unable to load available expeditions."
                    )
                );
            })
            .finally(() => {
                if (active) setLoadingTrips(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const loadSelectedItinerary = useCallback(async (targetTripId) => {
        if (!targetTripId) {
            setSelectedTrip(null);
            setDays([]);
            return;
        }
        setLoadingItinerary(true);
        setError("");

        try {
            const [tripResult, itinResult] = await Promise.allSettled([
                fetchExpeditionById(targetTripId),
                fetchPublicItinerary(targetTripId),
            ]);

            if (tripResult.status === "fulfilled") {
                setSelectedTrip(tripResult.value.trip);
            } else {
                setSelectedTrip(null);
            }

            if (itinResult.status === "fulfilled") {
                setDays(itinResult.value.days || []);
            } else {
                setDays([]);
                setError(
                    extractApiErrorMessage(
                        itinResult.reason,
                        "Could not load published itinerary."
                    )
                );
            }
        } finally {
            setLoadingItinerary(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active && activeTripId) {
                loadSelectedItinerary(activeTripId);
            }
        });
        return () => {
            active = false;
        };
    }, [activeTripId, loadSelectedItinerary]);

    const handleTripChange = (nextTripId) => {
        setSelectedTripId(nextTripId);
        if (routeTripId) {
            navigate(`/itinerary/${nextTripId}`);
        } else if (nextTripId) {
            setSearchParams({ tripId: nextTripId });
        }
    };

    const sortedDays = useMemo(
        () =>
            [...days].sort(
                (a, b) => Number(a.dayNumber || 0) - Number(b.dayNumber || 0)
            ),
        [days]
    );

    const displayedTrip =
        selectedTrip ||
        trips.find((t) => String(t.id) === String(activeTripId)) ||
        null;

    return (
        <div className="ts-itin-page">
            <Navbar />

            <main className="ts-itin-container">
                <div className="ts-itin-topbar">
                    <button
                        type="button"
                        className="ts-back-link"
                        onClick={() => navigate("/explore")}
                    >
                        <LuArrowLeft size={16} />
                        <span>Back to Explore Expeditions</span>
                    </button>

                    {activeTripId && (
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={() => navigate(`/trips/${activeTripId}`)}
                        >
                            <span>View Expedition Details</span>
                        </button>
                    )}
                </div>

                <header className="ts-itin-header-card">
                    <div>
                        <span className="ts-section-kicker">
                            Published Route Schedule
                        </span>
                        <div className="ts-itin-title-row">
                            <h1>
                                {displayedTrip?.title ||
                                    "Expedition Itinerary"}
                            </h1>
                            {displayedTrip?.status && (
                                <TripStatusBadge status={displayedTrip.status} />
                            )}
                        </div>
                        <p className="ts-itin-subtitle">
                            {displayedTrip?.destination ||
                                "Select an expedition to view its published day-by-day route plan."}
                        </p>
                    </div>

                    {trips.length > 0 && (
                        <div className="ts-itin-selector-box">
                            <label htmlFor="public-itin-trip-select">
                                Select Expedition
                            </label>
                            <select
                                id="public-itin-trip-select"
                                value={activeTripId}
                                onChange={(e) => handleTripChange(e.target.value)}
                            >
                                {trips.map((trip) => (
                                    <option key={trip.id} value={String(trip.id)}>
                                        {trip.title} — {trip.destination}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </header>

                {loadingTrips || loadingItinerary ? (
                    <div className="ts-itin-loading">
                        <div className="ts-skeleton" style={{ height: 180 }} />
                        <div className="ts-skeleton" style={{ height: 180 }} />
                    </div>
                ) : error ? (
                    <div className="ts-state-box is-error">
                        <LuCircleAlert size={28} />
                        <h3>Unable to load itinerary</h3>
                        <p>{error}</p>
                        {activeTripId && (
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={() => loadSelectedItinerary(activeTripId)}
                            >
                                <LuRefreshCw size={14} />
                                <span>Retry</span>
                            </button>
                        )}
                    </div>
                ) : !activeTripId ? (
                    <div className="ts-state-box">
                        <LuCompass size={28} />
                        <h3>No expeditions available</h3>
                        <p>
                            Check back once expeditions are published on
                            TripSync.
                        </p>
                    </div>
                ) : sortedDays.length === 0 ? (
                    <div className="ts-state-box">
                        <LuCalendarDays size={28} />
                        <h3>Itinerary not published yet</h3>
                        <p>
                            No published itinerary days are available for{" "}
                            <strong>
                                {displayedTrip?.title || "this expedition"}
                            </strong>
                            . Draft itineraries stay hidden until published by an
                            administrator.
                        </p>
                    </div>
                ) : (
                    <div className="ts-itin-list">
                        {sortedDays.map((day) => (
                            <article
                                className="ts-itin-public-card"
                                key={day.id || day.dayNumber}
                            >
                                <div className="ts-itin-public-media">
                                    <ExpeditionImage
                                        src={day.image}
                                        alt={day.location || day.title}
                                    />
                                </div>

                                <div className="ts-itin-public-body">
                                    <div className="ts-itin-public-meta">
                                        <span className="ts-itin-public-day">
                                            Day {day.dayNumber}
                                        </span>
                                        {day.location && (
                                            <span className="ts-itin-public-loc">
                                                <LuMapPin size={14} />
                                                {day.location}
                                            </span>
                                        )}
                                    </div>
                                    <h2>{day.title}</h2>
                                    <p>{day.description}</p>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </main>

            <Footer />
        </div>
    );
}

export default Itinerary;
