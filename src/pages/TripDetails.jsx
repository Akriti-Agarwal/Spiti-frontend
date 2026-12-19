import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    LuArrowLeft,
    LuMapPin,
    LuCalendar,
    LuClock,
    LuMountain,
    LuShieldCheck,
    LuLock,
    LuNavigation,
    LuSend,
    LuRefreshCw,
    LuCompass,
    LuX,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import TripStatusBadge, { UpcomingTimingBadge } from "../components/TripStatusBadge";
import JoinRequestModal from "../components/JoinRequestModal";
import ExpeditionImage from "../components/ExpeditionImage";
import {
    extractApiErrorMessage,
    fetchExpeditionById,
    fetchMyTripRequests,
    fetchPublicItinerary,
    submitJoinRequest,
} from "../api/trips";
import "../styles/tripsync-shared.css";
import "./TripDetails.css";

const formatDate = (val) => {
    if (!val) return "TBD";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function TripDetails() {
    const { tripId } = useParams();
    const navigate = useNavigate();

    const [trip, setTrip] = useState(null);
    const [itinerary, setItinerary] = useState([]);
    const [myRequest, setMyRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [missingDetailEndpoint, setMissingDetailEndpoint] = useState("");

    const [prevTripId, setPrevTripId] = useState(tripId);
    const [showJoinModal, setShowJoinModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState(null);

    if (tripId !== prevTripId) {
        setPrevTripId(tripId);
        setLoading(true);
        setError("");
        setMissingDetailEndpoint("");
    }

    useEffect(() => {
        let active = true;

        Promise.allSettled([
            fetchExpeditionById(tripId),
            fetchPublicItinerary(tripId),
            fetchMyTripRequests(),
        ])
            .then(([tripResult, itinResult, reqsResult]) => {
                if (!active) return;

                if (tripResult.status === "fulfilled") {
                    setTrip(tripResult.value.trip);
                    setMissingDetailEndpoint(tripResult.value.missingEndpoint || "");
                } else {
                    setTrip(null);
                    setError(
                        extractApiErrorMessage(
                            tripResult.reason,
                            "Could not load public expedition details."
                        )
                    );
                }

                if (itinResult.status === "fulfilled") {
                    setItinerary(itinResult.value.days || []);
                } else {
                    setItinerary([]);
                }

                if (reqsResult.status === "fulfilled") {
                    const matchingReq = (reqsResult.value.requests || []).find(
                        (r) => String(r.tripId ?? r.trip?.id) === String(tripId)
                    );
                    setMyRequest(matchingReq || null);
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [tripId]);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(timer);
    }, [toast]);

    const handleConfirmJoin = async (targetTripId, note) => {
        setSubmitting(true);
        try {
            const res = await submitJoinRequest(targetTripId, note);
            setMyRequest({ ...res.request, tripId: targetTripId, trip });
            setShowJoinModal(false);
            setToast({
                type: "success",
                message: "Join request submitted. Status: Pending Approval.",
            });
        } catch (err) {
            setToast({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Failed to submit join request."
                ),
            });
        } finally {
            setSubmitting(false);
        }
    };

    const renderPrimaryAction = () => {
        if (!trip) return null;
        if (myRequest?.status === "APPROVED") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--teal"
                    onClick={() => navigate(`/dashboard/${trip.id}`)}
                >
                    <LuNavigation size={16} />
                    <span>Open Trip Dashboard</span>
                </button>
            );
        }
        if (myRequest?.status === "PENDING") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--secondary"
                    onClick={() => navigate("/my-trips")}
                >
                    <LuClock size={16} />
                    <span>Pending Approval • View in My Trips</span>
                </button>
            );
        }
        if (myRequest?.status === "REJECTED") {
            return (
                <button
                    type="button"
                    className="ts-btn ts-btn--primary"
                    onClick={() => setShowJoinModal(true)}
                >
                    <LuRefreshCw size={16} />
                    <span>Request to Join Again</span>
                </button>
            );
        }
        if (trip.status === "COMPLETED") {
            return (
                <button type="button" className="ts-btn ts-btn--secondary" disabled>
                    <span>Expedition Completed</span>
                </button>
            );
        }
        return (
            <button
                type="button"
                className="ts-btn ts-btn--primary"
                onClick={() => setShowJoinModal(true)}
            >
                <LuSend size={16} />
                <span>Request to Join</span>
            </button>
        );
    };

    return (
        <div className="ts-tripdetails-page">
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
                        aria-label="Dismiss"
                    >
                        <LuX size={15} />
                    </button>
                </div>
            )}

            <main className="ts-tripdetails-container">
                <button
                    type="button"
                    className="ts-back-link"
                    onClick={() => navigate("/explore")}
                >
                    <LuArrowLeft size={16} />
                    <span>Back to Explore Expeditions</span>
                </button>

                {loading ? (
                    <div className="ts-details-loading">
                        <div className="ts-skeleton" style={{ height: 340, borderRadius: 20 }} />
                        <div className="ts-skeleton" style={{ height: 180, borderRadius: 16 }} />
                    </div>
                ) : error || !trip ? (
                    <div className="ts-state-box">
                        <LuCompass size={30} />
                        <h3>{error || "Expedition not found"}</h3>
                        <p>
                            {missingDetailEndpoint
                                ? `The backend endpoint ${missingDetailEndpoint} is not exposed yet, or no matching expedition exists.`
                                : "We couldn't locate public details for this expedition."}
                        </p>
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary ts-btn--sm"
                            onClick={() => navigate("/explore")}
                        >
                            Return to Discovery Dashboard
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Public Expedition Overview */}
                        <section className="ts-details-hero">
                            <div className="ts-details-cover">
                                <ExpeditionImage
                                    src={trip.coverImage}
                                    alt={trip.title}
                                />
                                <div className="ts-details-badges">
                                    <TripStatusBadge status={trip.status} />
                                    <UpcomingTimingBadge
                                        status={trip.status}
                                        startDate={trip.start_date}
                                    />
                                    {myRequest && <TripStatusBadge status={myRequest.status} />}
                                </div>
                            </div>

                            <div className="ts-details-summary">
                                <div className="ts-details-dest">
                                    <LuMapPin size={15} />
                                    <span>{trip.destination}</span>
                                </div>

                                <h1>{trip.title}</h1>

                                <p className="ts-details-desc">{trip.description}</p>

                                <div className="ts-details-specs">
                                    <div>
                                        <LuClock size={16} />
                                        <div>
                                            <span>Duration</span>
                                            <strong>{trip.duration}</strong>
                                        </div>
                                    </div>
                                    <div>
                                        <LuCalendar size={16} />
                                        <div>
                                            <span>Schedule</span>
                                            <strong>
                                                {trip.start_date
                                                    ? `${formatDate(
                                                          trip.start_date
                                                      )} – ${formatDate(trip.end_date)}`
                                                    : "Dates TBD"}
                                            </strong>
                                        </div>
                                    </div>
                                    <div>
                                        <LuMountain size={16} />
                                        <div>
                                            <span>
                                                {trip.altitude || trip.difficulty
                                                    ? "Elevation / Grade"
                                                    : "Expedition Status"}
                                            </span>
                                            <strong>
                                                {trip.altitude || trip.difficulty
                                                    ? [trip.altitude, trip.difficulty]
                                                          .filter(Boolean)
                                                          .join(" • ")
                                                    : trip.status}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                {trip.highlights?.length > 0 && (
                                    <div className="ts-highlight-chips">
                                        {trip.highlights.map((h) => (
                                            <span key={h} className="ts-chip">
                                                {h}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className="ts-details-cta">{renderPrimaryAction()}</div>

                                <div className="ts-details-privacy-note">
                                    {myRequest?.status === "APPROVED" ? (
                                        <>
                                            <LuShieldCheck size={16} />
                                            <span>
                                                You are an approved member of this expedition.
                                                Private squad roster, live GPS map, expenses,
                                                and SOS tools are available inside your Trip
                                                Dashboard.
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <LuLock size={16} />
                                            <span>
                                                This public page shows the route overview and
                                                complete itinerary. Member list, live GPS
                                                tracking, expenses, and SOS unlock only after
                                                admin approval for this expedition.
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Complete Public Itinerary */}
                        <section className="ts-itinerary-section">
                            <div className="ts-itinerary-head">
                                <span className="ts-section-kicker">Public Route Plan</span>
                                <h2>Complete Expedition Itinerary</h2>
                            </div>

                            {itinerary.length === 0 ? (
                                <div className="ts-state-box">
                                    <p>Itinerary details will be published soon.</p>
                                </div>
                            ) : (
                                <div className="ts-itinerary-timeline">
                                    {itinerary.map((day) => (
                                        <article key={day.id || day.dayNumber} className="ts-itin-card">
                                            <div className="ts-itin-img-wrap">
                                                <ExpeditionImage
                                                    src={day.image}
                                                    alt={day.location || day.title}
                                                />
                                            </div>
                                            <div className="ts-itin-body">
                                                <div className="ts-itin-day-row">
                                                    <span className="ts-itin-day-pill">
                                                        Day {day.dayNumber}
                                                    </span>
                                                    {day.location && (
                                                        <span className="ts-itin-loc">
                                                            <LuMapPin size={14} />
                                                            {day.location}
                                                        </span>
                                                    )}
                                                </div>
                                                <h3>{day.title}</h3>
                                                <p>{day.description}</p>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />

            {showJoinModal && trip && (
                <JoinRequestModal
                    trip={trip}
                    isResubmit={myRequest?.status === "REJECTED"}
                    submitting={submitting}
                    onClose={() => setShowJoinModal(false)}
                    onConfirm={handleConfirmJoin}
                />
            )}
        </div>
    );
}

export default TripDetails;
