import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    LuArrowDown,
    LuArrowUp,
    LuBedDouble,
    LuCalendarDays,
    LuCircleAlert,
    LuCircleCheck,
    LuCompass,
    LuEye,
    LuEyeOff,
    LuFlag,
    LuListChecks,
    LuMapPin,
    LuNavigation,
    LuPencil,
    LuPlus,
    LuRefreshCw,
    LuTrash2,
    LuX,
} from "react-icons/lu";
import TripStatusBadge from "./TripStatusBadge";
import ExpeditionImage from "./ExpeditionImage";
import {
    createAdminItineraryDay,
    deleteAdminItineraryDay,
    extractAdminError,
    fetchAdminItinerary,
    publishAdminItinerary,
    reorderAdminItineraryDays,
    unpublishAdminItinerary,
    updateAdminItineraryDay,
} from "../api/admin";
import { resolveMediaUrl } from "../api/axios";

const EMPTY_DAY_FORM = {
    dayNumber: "1",
    title: "",
    startingLocation: "",
    destination: "",
    location: "",
    overnightStay: "",
    activities: "",
    description: "",
    image: "",
};

const formatTimestamp = (raw) => {
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const sortDays = (days) =>
    [...(Array.isArray(days) ? days : [])].sort((a, b) => {
        const orderDiff = Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return Number(a.dayNumber ?? 0) - Number(b.dayNumber ?? 0);
    });

function AdminItineraryManager({
    trips = [],
    onAuthFailure,
    onFeedback,
    requestConfirmation,
}) {
    const [selectedTripId, setSelectedTripId] = useState(() =>
        trips[0]?.id ? String(trips[0].id) : ""
    );

    const activeTripId = useMemo(() => {
        if (
            selectedTripId &&
            trips.some((t) => String(t.id) === String(selectedTripId))
        ) {
            return String(selectedTripId);
        }
        return trips[0]?.id ? String(trips[0].id) : "";
    }, [trips, selectedTripId]);

    const selectedTrip = useMemo(
        () => trips.find((t) => String(t.id) === activeTripId) || null,
        [trips, activeTripId]
    );

    const [itineraryData, setItineraryData] = useState(null);
    const [publicationStatuses, setPublicationStatuses] = useState({});
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [busyAction, setBusyAction] = useState(false);

    // Add / Edit Day modal state
    const [dayModal, setDayModal] = useState({
        open: false,
        mode: "create",
        dayId: null,
    });
    const [dayForm, setDayForm] = useState(EMPTY_DAY_FORM);
    const [dayFormErrors, setDayFormErrors] = useState({});
    const [savingDay, setSavingDay] = useState(false);

    const latestRequestIdRef = useRef(0);

    // Prefetch publication status for all expeditions cleanly without failing if one has no parent itinerary
    const refreshAllPublicationStatuses = useCallback(
        async (tripList) => {
            if (!Array.isArray(tripList) || tripList.length === 0) return;
            const results = await Promise.allSettled(
                tripList.map((trip) => fetchAdminItinerary(trip.id))
            );
            const authErr = results.find(
                (r) =>
                    r.status === "rejected" &&
                    (r.reason?.response?.status === 401 ||
                        r.reason?.response?.status === 403)
            );
            if (authErr && onAuthFailure?.(authErr.reason)) return;

            const nextMap = {};
            results.forEach((res, idx) => {
                const tripIdKey = String(tripList[idx].id);
                if (res.status === "fulfilled" && res.value?.publicationStatus) {
                    nextMap[tripIdKey] = res.value.publicationStatus;
                } else {
                    nextMap[tripIdKey] = "UNINITIALIZED";
                }
            });
            setPublicationStatuses(nextMap);
        },
        [onAuthFailure]
    );

    const loadItinerary = useCallback(
        async (tripId) => {
            if (!tripId) {
                setItineraryData(null);
                setLoadError("");
                return;
            }
            const reqId = ++latestRequestIdRef.current;
            setLoading(true);
            setLoadError("");
            try {
                const data = await fetchAdminItinerary(tripId);
                if (latestRequestIdRef.current !== reqId) return;
                setItineraryData(data);
                if (data?.publicationStatus) {
                    setPublicationStatuses((prev) => ({
                        ...prev,
                        [String(tripId)]: data.publicationStatus,
                    }));
                }
            } catch (err) {
                if (latestRequestIdRef.current !== reqId) return;
                if (onAuthFailure?.(err)) return;
                setItineraryData(null);
                setLoadError(
                    extractAdminError(
                        err,
                        "Unable to load official itinerary for this expedition."
                    )
                );
            } finally {
                if (latestRequestIdRef.current === reqId) {
                    setLoading(false);
                }
            }
        },
        [onAuthFailure]
    );

    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active && trips.length > 0) {
                refreshAllPublicationStatuses(trips);
            }
        });
        return () => {
            active = false;
        };
    }, [trips, refreshAllPublicationStatuses]);

    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (active && activeTripId) {
                loadItinerary(activeTripId);
            }
        });
        return () => {
            active = false;
        };
    }, [activeTripId, loadItinerary]);

    const days = useMemo(() => sortDays(itineraryData?.days), [itineraryData]);
    const publicationStatus = (
        itineraryData?.publicationStatus || "DRAFT"
    ).toUpperCase();
    const isPublished = publicationStatus === "PUBLISHED";
    const anyMutationBusy = busyAction || savingDay;

    const handleSelectTrip = (tripId) => {
        if (String(tripId) === activeTripId) return;
        setItineraryData(null);
        setLoadError("");
        setDayModal({ open: false, mode: "create", dayId: null });
        setSelectedTripId(String(tripId));
    };

    const openCreateDayModal = () => {
        const highestDay = days.reduce(
            (max, d) => Math.max(max, Number(d.dayNumber) || 0),
            0
        );
        setDayForm({
            ...EMPTY_DAY_FORM,
            dayNumber: String(highestDay + 1),
        });
        setDayFormErrors({});
        setDayModal({ open: true, mode: "create", dayId: null });
    };

    const openEditDayModal = (day) => {
        setDayForm({
            dayNumber:
                day.dayNumber !== undefined && day.dayNumber !== null
                    ? String(day.dayNumber)
                    : "1",
            title: day.title || "",
            startingLocation: day.startingLocation || "",
            destination: day.destination || "",
            location: day.location || "",
            overnightStay: day.overnightStay || "",
            activities: day.activities || "",
            description: day.description || "",
            image: day.image || "",
        });
        setDayFormErrors({});
        setDayModal({ open: true, mode: "edit", dayId: day.id });
    };

    const validateDayForm = () => {
        const errors = {};
        const parsedDay = Number(dayForm.dayNumber);
        if (
            !String(dayForm.dayNumber).trim() ||
            !Number.isInteger(parsedDay) ||
            parsedDay < 1
        ) {
            errors.dayNumber = "Day number must be a whole number of at least 1.";
        }
        if (!dayForm.title.trim()) {
            errors.title = "Day title is required.";
        } else if (dayForm.title.trim().length > 255) {
            errors.title = "Title must be 255 characters or fewer.";
        }
        if (dayForm.startingLocation.trim().length > 255) {
            errors.startingLocation =
                "Starting location must be 255 characters or fewer.";
        }
        if (dayForm.destination.trim().length > 255) {
            errors.destination = "Destination must be 255 characters or fewer.";
        }
        if (dayForm.location.trim().length > 255) {
            errors.location = "Location must be 255 characters or fewer.";
        }
        if (dayForm.overnightStay.trim().length > 255) {
            errors.overnightStay =
                "Overnight stay must be 255 characters or fewer.";
        }
        if (!dayForm.description.trim()) {
            errors.description = "Description is required.";
        }
        setDayFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSaveDay = async (e) => {
        e.preventDefault();
        if (!activeTripId || savingDay) return;
        if (!validateDayForm()) return;

        setSavingDay(true);
        onFeedback?.(null);

        const targetTripId = activeTripId;
        const payload = {
            dayNumber: Number(dayForm.dayNumber),
            title: dayForm.title.trim(),
            description: dayForm.description.trim(),
            location: dayForm.location.trim(),
            image: dayForm.image.trim() || null,
            startingLocation: dayForm.startingLocation.trim(),
            destination: dayForm.destination.trim(),
            activities: dayForm.activities.trim(),
            overnightStay: dayForm.overnightStay.trim(),
        };

        try {
            if (dayModal.mode === "create") {
                const created = await createAdminItineraryDay(
                    targetTripId,
                    payload
                );
                onFeedback?.({
                    type: "success",
                    message: `Added Day ${created.dayNumber}: "${created.title}".`,
                });
            } else {
                const updated = await updateAdminItineraryDay(
                    targetTripId,
                    dayModal.dayId,
                    payload
                );
                onFeedback?.({
                    type: "success",
                    message: `Updated Day ${updated.dayNumber}: "${updated.title}".`,
                });
            }
            setDayModal({ open: false, mode: "create", dayId: null });
            await loadItinerary(targetTripId);
        } catch (err) {
            if (onAuthFailure?.(err)) return;
            onFeedback?.({
                type: "error",
                message: extractAdminError(err, "Unable to save itinerary day."),
            });
        } finally {
            setSavingDay(false);
        }
    };

    const requestDeleteDay = (day) => {
        if (anyMutationBusy || !activeTripId) return;
        const targetTripId = activeTripId;
        requestConfirmation?.({
            title: "Delete Itinerary Day",
            message: `Delete Day ${day.dayNumber}: "${day.title || "Untitled Day"}" from "${selectedTrip?.title || "this expedition"}"? Travellers will no longer see this day.`,
            confirmLabel: "Delete Day",
            tone: "danger",
            onConfirm: async () => {
                setBusyAction(true);
                try {
                    await deleteAdminItineraryDay(targetTripId, day.id);
                    onFeedback?.({
                        type: "success",
                        message: `Deleted Day ${day.dayNumber}: "${day.title || "Day"}".`,
                    });
                    await loadItinerary(targetTripId);
                } finally {
                    setBusyAction(false);
                }
            },
        });
    };

    const handleMoveDay = async (index, direction) => {
        if (anyMutationBusy || !activeTripId) return;
        const swapIndex = direction === "up" ? index - 1 : index + 1;
        if (swapIndex < 0 || swapIndex >= days.length) return;

        const reorderedIds = days.map((d) => d.id);
        const temp = reorderedIds[index];
        reorderedIds[index] = reorderedIds[swapIndex];
        reorderedIds[swapIndex] = temp;

        // Guard against duplicate or missing IDs before sending
        if (
            reorderedIds.length !== days.length ||
            new Set(reorderedIds).size !== days.length
        ) {
            return;
        }

        const targetTripId = activeTripId;
        setBusyAction(true);
        onFeedback?.(null);

        try {
            const updatedAdminDto = await reorderAdminItineraryDays(
                targetTripId,
                reorderedIds
            );
            setItineraryData(updatedAdminDto);
            onFeedback?.({
                type: "success",
                message: "Itinerary day order updated.",
            });
            await loadItinerary(targetTripId);
        } catch (err) {
            if (onAuthFailure?.(err)) return;
            onFeedback?.({
                type: "error",
                message: extractAdminError(
                    err,
                    "Unable to reorder itinerary days."
                ),
            });
        } finally {
            setBusyAction(false);
        }
    };

    const requestPublishToggle = () => {
        if (anyMutationBusy || !activeTripId || !itineraryData) return;
        const targetTripId = activeTripId;
        const tripTitle = selectedTrip?.title || `Expedition #${targetTripId}`;

        if (isPublished) {
            requestConfirmation?.({
                title: "Unpublish Itinerary",
                message: `Revert "${tripTitle}" itinerary to DRAFT? Ordinary travellers will immediately stop seeing its itinerary days until you publish it again.`,
                confirmLabel: "Unpublish Itinerary",
                tone: "danger",
                onConfirm: async () => {
                    setBusyAction(true);
                    try {
                        const updated = await unpublishAdminItinerary(targetTripId);
                        setItineraryData(updated);
                        setPublicationStatuses((prev) => ({
                            ...prev,
                            [targetTripId]: updated.publicationStatus || "DRAFT",
                        }));
                        onFeedback?.({
                            type: "success",
                            message: `"${tripTitle}" itinerary reverted to DRAFT.`,
                        });
                    } finally {
                        setBusyAction(false);
                    }
                },
            });
        } else {
            requestConfirmation?.({
                title: "Publish Itinerary",
                message: `Publish "${tripTitle}" itinerary? All ${days.length} ${days.length === 1 ? "day" : "days"} will become visible to registered users viewing public expedition details.`,
                confirmLabel: "Publish Itinerary",
                tone: "primary",
                onConfirm: async () => {
                    setBusyAction(true);
                    try {
                        const updated = await publishAdminItinerary(targetTripId);
                        setItineraryData(updated);
                        setPublicationStatuses((prev) => ({
                            ...prev,
                            [targetTripId]:
                                updated.publicationStatus || "PUBLISHED",
                        }));
                        onFeedback?.({
                            type: "success",
                            message: `"${tripTitle}" itinerary is now PUBLISHED.`,
                        });
                    } finally {
                        setBusyAction(false);
                    }
                },
            });
        }
    };

    return (
        <section className="ts-admin-section">
            <div className="ts-admin-section-head">
                <div>
                    <span className="ts-section-kicker">Route Publishing</span>
                    <h2>Manage Itineraries</h2>
                </div>
                <div className="ts-admin-itin-head-actions">
                    <button
                        type="button"
                        className="ts-btn ts-btn--secondary ts-btn--sm"
                        disabled={!activeTripId || loading || anyMutationBusy}
                        onClick={() => loadItinerary(activeTripId)}
                    >
                        <LuRefreshCw size={14} />
                        <span>Refresh</span>
                    </button>
                    {itineraryData && !loadError && (
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary ts-btn--sm"
                            disabled={!activeTripId || anyMutationBusy}
                            onClick={openCreateDayModal}
                        >
                            <LuPlus size={15} />
                            <span>Add Day</span>
                        </button>
                    )}
                </div>
            </div>

            {trips.length === 0 ? (
                <div className="ts-state-box">
                    <LuCompass size={28} />
                    <h3>No expeditions available</h3>
                    <p>
                        Create an expedition first before managing its itinerary.
                    </p>
                </div>
            ) : (
                <div className="ts-admin-split-grid">
                    {/* Expedition Selector */}
                    <div className="ts-admin-card">
                        <h3>Select Expedition</h3>
                        <p className="ts-admin-muted">
                            Choose an expedition from{" "}
                            <code>GET /api/admin/trips</code> to view and edit its
                            official itinerary.
                        </p>

                        <div className="ts-admin-mobile-select-wrap">
                            <label
                                htmlFor="admin-itin-trip-select"
                                className="ts-admin-sr-label"
                            >
                                Expedition
                            </label>
                            <select
                                id="admin-itin-trip-select"
                                className="ts-admin-select ts-admin-select--full"
                                value={activeTripId}
                                disabled={anyMutationBusy}
                                onChange={(e) => handleSelectTrip(e.target.value)}
                            >
                                {trips.map((trip) => (
                                    <option key={trip.id} value={String(trip.id)}>
                                        {trip.title} ({trip.status})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="ts-admin-trip-selector">
                            {trips.map((trip) => {
                                const pubStatus =
                                    publicationStatuses[String(trip.id)];
                                return (
                                    <button
                                        key={trip.id}
                                        type="button"
                                        disabled={anyMutationBusy}
                                        className={`ts-selector-item ${
                                            activeTripId === String(trip.id)
                                                ? "is-selected"
                                                : ""
                                        }`}
                                        onClick={() => handleSelectTrip(trip.id)}
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <strong>{trip.title}</strong>
                                            <span>{trip.destination}</span>
                                        </div>
                                        <div className="ts-itin-selector-badges">
                                            <TripStatusBadge status={trip.status} />
                                            {pubStatus &&
                                                pubStatus !== "UNINITIALIZED" && (
                                                    <span
                                                        className={`ts-pub-badge is-${pubStatus.toLowerCase()}`}
                                                    >
                                                        {pubStatus}
                                                    </span>
                                                )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Selected Expedition Itinerary Workspace */}
                    <div className="ts-admin-itin-workspace">
                        {selectedTrip && (
                            <div className="ts-admin-card">
                                <div className="ts-admin-itin-banner">
                                    <div>
                                        <div className="ts-admin-itin-badges-row">
                                            <TripStatusBadge
                                                status={selectedTrip.status}
                                            />
                                            {itineraryData && (
                                                <span
                                                    className={`ts-pub-badge is-lg is-${publicationStatus.toLowerCase()}`}
                                                >
                                                    {isPublished ? (
                                                        <LuEye size={13} />
                                                    ) : (
                                                        <LuEyeOff size={13} />
                                                    )}
                                                    <span>{publicationStatus}</span>
                                                </span>
                                            )}
                                        </div>
                                        <h3>{selectedTrip.title}</h3>
                                        <p className="ts-admin-muted">
                                            {selectedTrip.destination}
                                            {itineraryData?.publishedAt && isPublished
                                                ? ` • Published ${formatTimestamp(
                                                      itineraryData.publishedAt
                                                  )}`
                                                : itineraryData?.updatedAt
                                                ? ` • Updated ${formatTimestamp(
                                                      itineraryData.updatedAt
                                                  )}`
                                                : ""}
                                        </p>
                                    </div>

                                    {itineraryData && !loadError && (
                                        <div className="ts-admin-itin-pub-actions">
                                            <button
                                                type="button"
                                                className={`ts-btn ts-btn--sm ${
                                                    isPublished
                                                        ? "ts-btn--secondary ts-btn-danger-outline"
                                                        : "ts-btn--teal"
                                                }`}
                                                disabled={anyMutationBusy || loading}
                                                onClick={requestPublishToggle}
                                            >
                                                {isPublished ? (
                                                    <>
                                                        <LuEyeOff size={14} />
                                                        <span>
                                                            Unpublish Itinerary
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <LuCircleCheck size={14} />
                                                        <span>Publish Itinerary</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {itineraryData && !loadError && (
                                    <div
                                        className={`ts-admin-pub-note ${
                                            isPublished ? "is-published" : "is-draft"
                                        }`}
                                    >
                                        {isPublished ? (
                                            <LuCircleCheck size={16} />
                                        ) : (
                                            <LuEyeOff size={16} />
                                        )}
                                        <span>
                                            {isPublished
                                                ? "Published: This itinerary is visible to travellers on Expedition Details and Trip Workspaces. Individual day edits preserve published status."
                                                : "Draft: Travellers cannot view this itinerary yet. Review days and click Publish Itinerary when ready."}
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {loading ? (
                            <div className="ts-admin-loading">
                                <div
                                    className="ts-skeleton"
                                    style={{ height: 140 }}
                                />
                                <div
                                    className="ts-skeleton"
                                    style={{ height: 140 }}
                                />
                            </div>
                        ) : loadError ? (
                            <div className="ts-state-box is-error">
                                <LuCircleAlert size={28} />
                                <h3>Could not load itinerary</h3>
                                <p>{loadError}</p>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    onClick={() => loadItinerary(activeTripId)}
                                >
                                    <LuRefreshCw size={14} />
                                    <span>Retry</span>
                                </button>
                            </div>
                        ) : days.length === 0 ? (
                            <div className="ts-state-box">
                                <LuCalendarDays size={28} />
                                <h3>No itinerary days yet</h3>
                                <p>
                                    Add Day 1 to begin building the route plan for{" "}
                                    <strong>
                                        {selectedTrip?.title || "this expedition"}
                                    </strong>
                                    .
                                </p>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    disabled={anyMutationBusy}
                                    onClick={openCreateDayModal}
                                >
                                    <LuPlus size={15} />
                                    <span>Add First Day</span>
                                </button>
                            </div>
                        ) : (
                            <div className="ts-admin-itin-days-list">
                                {days.map((day, idx) => {
                                    const imgSrc = resolveMediaUrl(day.image);
                                    return (
                                        <article
                                            key={day.id}
                                            className="ts-admin-itin-day-card"
                                        >
                                            <div className="ts-admin-itin-day-media">
                                                <ExpeditionImage
                                                    src={imgSrc}
                                                    alt={
                                                        day.title ||
                                                        `Day ${day.dayNumber}`
                                                    }
                                                />
                                            </div>

                                            <div className="ts-admin-itin-day-body">
                                                <div className="ts-admin-itin-day-top">
                                                    <div className="ts-admin-itin-day-pills">
                                                        <span className="ts-admin-day-num">
                                                            Day {day.dayNumber}
                                                        </span>
                                                        <span className="ts-admin-day-order">
                                                            Order #{idx + 1}
                                                        </span>
                                                        {day.location && (
                                                            <span className="ts-admin-day-loc">
                                                                <LuMapPin size={13} />
                                                                {day.location}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="ts-admin-itin-day-actions">
                                                        <button
                                                            type="button"
                                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                                            disabled={
                                                                idx === 0 ||
                                                                anyMutationBusy
                                                            }
                                                            onClick={() =>
                                                                handleMoveDay(
                                                                    idx,
                                                                    "up"
                                                                )
                                                            }
                                                            title="Move day up"
                                                            aria-label={`Move Day ${day.dayNumber} up`}
                                                        >
                                                            <LuArrowUp size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                                            disabled={
                                                                idx ===
                                                                    days.length -
                                                                        1 ||
                                                                anyMutationBusy
                                                            }
                                                            onClick={() =>
                                                                handleMoveDay(
                                                                    idx,
                                                                    "down"
                                                                )
                                                            }
                                                            title="Move day down"
                                                            aria-label={`Move Day ${day.dayNumber} down`}
                                                        >
                                                            <LuArrowDown size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                                            disabled={anyMutationBusy}
                                                            onClick={() =>
                                                                openEditDayModal(day)
                                                            }
                                                        >
                                                            <LuPencil size={13} />
                                                            <span>Edit</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                            disabled={anyMutationBusy}
                                                            onClick={() =>
                                                                requestDeleteDay(day)
                                                            }
                                                        >
                                                            <LuTrash2 size={13} />
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                <h4>
                                                    {day.title ||
                                                        `Day ${day.dayNumber}`}
                                                </h4>

                                                {(day.startingLocation ||
                                                    day.destination ||
                                                    day.overnightStay) && (
                                                    <div className="ts-admin-itin-facts">
                                                        {day.startingLocation && (
                                                            <span>
                                                                <LuNavigation
                                                                    size={13}
                                                                />
                                                                <strong>Start:</strong>{" "}
                                                                {
                                                                    day.startingLocation
                                                                }
                                                            </span>
                                                        )}
                                                        {day.destination && (
                                                            <span>
                                                                <LuFlag size={13} />
                                                                <strong>
                                                                    Destination:
                                                                </strong>{" "}
                                                                {day.destination}
                                                            </span>
                                                        )}
                                                        {day.overnightStay && (
                                                            <span>
                                                                <LuBedDouble
                                                                    size={13}
                                                                />
                                                                <strong>
                                                                    Overnight:
                                                                </strong>{" "}
                                                                {day.overnightStay}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                {day.description && (
                                                    <p className="ts-admin-itin-desc">
                                                        {day.description}
                                                    </p>
                                                )}

                                                {day.activities && (
                                                    <div className="ts-admin-itin-activities">
                                                        <LuListChecks size={14} />
                                                        <div>
                                                            <strong>
                                                                Activities:
                                                            </strong>{" "}
                                                            {day.activities}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Add / Edit Itinerary Day Modal */}
            {dayModal.open && (
                <div
                    className="ts-modal-backdrop ts-itin-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="itin-day-modal-title"
                    onClick={() =>
                        !savingDay &&
                        setDayModal({ open: false, mode: "create", dayId: null })
                    }
                >
                    <div
                        className="ts-modal-card ts-admin-itin-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ts-itin-modal-header">
                            <div className="ts-itin-modal-title-wrap">
                                <span className="ts-modal-eyebrow">
                                    {dayModal.mode === "create"
                                        ? "New Itinerary Day"
                                        : "Update Itinerary Day"}
                                </span>
                                <h3 id="itin-day-modal-title">
                                    {dayModal.mode === "create"
                                        ? "Add Itinerary Day"
                                        : "Edit Itinerary Day"}
                                </h3>
                                <p className="ts-itin-modal-subtitle">
                                    Add the route, activities and details for this itinerary day.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                disabled={savingDay}
                                onClick={() =>
                                    setDayModal({
                                        open: false,
                                        mode: "create",
                                        dayId: null,
                                    })
                                }
                                aria-label="Close modal"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <form
                            className="ts-itin-modal-form"
                            onSubmit={handleSaveDay}
                            noValidate
                        >
                            <div className="ts-itin-modal-body">
                                <div className="ts-itin-modal-grid">
                                    <div className="ts-field">
                                        <label htmlFor="itin-day-number">
                                            Day Number <span className="ts-req">*</span>
                                        </label>
                                        <input
                                            id="itin-day-number"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={dayForm.dayNumber}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    dayNumber: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    dayNumber: "",
                                                }));
                                            }}
                                            className={
                                                dayFormErrors.dayNumber ? "has-error" : ""
                                            }
                                        />
                                        {dayFormErrors.dayNumber && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.dayNumber}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field">
                                        <label htmlFor="itin-day-title">
                                            Day Title <span className="ts-req">*</span>
                                        </label>
                                        <input
                                            id="itin-day-title"
                                            type="text"
                                            maxLength={255}
                                            value={dayForm.title}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    title: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    title: "",
                                                }));
                                            }}
                                            placeholder="e.g. Leh to Nubra Valley via Khardung La"
                                            className={
                                                dayFormErrors.title ? "has-error" : ""
                                            }
                                        />
                                        {dayFormErrors.title && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.title}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field">
                                        <label htmlFor="itin-start-loc">
                                            Starting Location
                                        </label>
                                        <input
                                            id="itin-start-loc"
                                            type="text"
                                            maxLength={255}
                                            value={dayForm.startingLocation}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    startingLocation: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    startingLocation: "",
                                                }));
                                            }}
                                            placeholder="e.g. Leh Basecamp"
                                            className={
                                                dayFormErrors.startingLocation
                                                    ? "has-error"
                                                    : ""
                                            }
                                        />
                                        {dayFormErrors.startingLocation && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.startingLocation}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field">
                                        <label htmlFor="itin-dest-loc">Destination</label>
                                        <input
                                            id="itin-dest-loc"
                                            type="text"
                                            maxLength={255}
                                            value={dayForm.destination}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    destination: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    destination: "",
                                                }));
                                            }}
                                            placeholder="e.g. Hunder, Nubra"
                                            className={
                                                dayFormErrors.destination
                                                    ? "has-error"
                                                    : ""
                                            }
                                        />
                                        {dayFormErrors.destination && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.destination}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field">
                                        <label htmlFor="itin-loc">Location / Stop</label>
                                        <input
                                            id="itin-loc"
                                            type="text"
                                            maxLength={255}
                                            value={dayForm.location}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    location: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    location: "",
                                                }));
                                            }}
                                            placeholder="e.g. Khardung La (5,359 m)"
                                            className={
                                                dayFormErrors.location ? "has-error" : ""
                                            }
                                        />
                                        {dayFormErrors.location && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.location}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field">
                                        <label htmlFor="itin-stay">Overnight Stay</label>
                                        <input
                                            id="itin-stay"
                                            type="text"
                                            maxLength={255}
                                            value={dayForm.overnightStay}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    overnightStay: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    overnightStay: "",
                                                }));
                                            }}
                                            placeholder="e.g. Eco Camp, Hunder"
                                            className={
                                                dayFormErrors.overnightStay
                                                    ? "has-error"
                                                    : ""
                                            }
                                        />
                                        {dayFormErrors.overnightStay && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.overnightStay}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field ts-itin-field-full">
                                        <label htmlFor="itin-activities">Activities</label>
                                        <textarea
                                            id="itin-activities"
                                            rows={2}
                                            value={dayForm.activities}
                                            onChange={(e) =>
                                                setDayForm((p) => ({
                                                    ...p,
                                                    activities: e.target.value,
                                                }))
                                            }
                                            placeholder="e.g. High-pass crossing, Diskit Monastery visit, evening dunes briefing"
                                        />
                                    </div>

                                    <div className="ts-field ts-itin-field-full">
                                        <label htmlFor="itin-description">
                                            Description <span className="ts-req">*</span>
                                        </label>
                                        <textarea
                                            id="itin-description"
                                            rows={3}
                                            value={dayForm.description}
                                            onChange={(e) => {
                                                setDayForm((p) => ({
                                                    ...p,
                                                    description: e.target.value,
                                                }));
                                                setDayFormErrors((p) => ({
                                                    ...p,
                                                    description: "",
                                                }));
                                            }}
                                            placeholder="Detailed route schedule, altitude notes, and highlights for the day..."
                                            className={
                                                dayFormErrors.description ? "has-error" : ""
                                            }
                                        />
                                        {dayFormErrors.description && (
                                            <span className="ts-field-error">
                                                {dayFormErrors.description}
                                            </span>
                                        )}
                                    </div>

                                    <div className="ts-field ts-itin-field-full">
                                        <label htmlFor="itin-image">
                                            Image URL or Path
                                        </label>
                                        <input
                                            id="itin-image"
                                            type="text"
                                            value={dayForm.image}
                                            onChange={(e) =>
                                                setDayForm((p) => ({
                                                    ...p,
                                                    image: e.target.value,
                                                }))
                                            }
                                            placeholder="https://... or /uploads/..."
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="ts-itin-modal-footer">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary"
                                    disabled={savingDay}
                                    onClick={() =>
                                        setDayModal({
                                            open: false,
                                            mode: "create",
                                            dayId: null,
                                        })
                                    }
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="ts-btn ts-btn--primary"
                                    disabled={savingDay}
                                >
                                    {savingDay
                                        ? "Saving..."
                                        : dayModal.mode === "create"
                                        ? "Add Day"
                                        : "Save Day"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}

export default AdminItineraryManager;
