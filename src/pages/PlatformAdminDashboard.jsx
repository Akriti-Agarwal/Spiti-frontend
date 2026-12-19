import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuCalendar,
    LuCalendarDays,
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuCompass,
    LuInbox,
    LuInfo,
    LuLayoutDashboard,
    LuMapPin,
    LuPencil,
    LuPlus,
    LuRefreshCw,
    LuRotateCcw,
    LuSearch,
    LuShieldAlert,
    LuShieldCheck,
    LuShieldOff,
    LuTrash2,
    LuUserCheck,
    LuUserMinus,
    LuUserPlus,
    LuUsers,
    LuX,
} from "react-icons/lu";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import TripStatusBadge, { UpcomingTimingBadge } from "../components/TripStatusBadge";
import ExpeditionImage from "../components/ExpeditionImage";
import AdminItineraryManager from "../components/AdminItineraryManager";
import {
    approveJoinRequest,
    assignTripAdmin,
    createAdminTrip,
    deactivateAdminTrip,
    deleteAdminTrip,
    demotePlatformAdmin,
    extractAdminError,
    fetchAdminTrips,
    fetchPlatformAdmins,
    fetchRegisteredUsers,
    fetchTripJoinRequests,
    fetchTripMembersForAdmin,
    promotePlatformAdmin,
    reactivateAdminTrip,
    rejectJoinRequest,
    removeTripAdmin,
    updateAdminTrip,
} from "../api/admin";
import { getTripCoverImage } from "../utils/tripMedia";
import "../styles/tripsync-shared.css";
import "./PlatformAdminDashboard.css";

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

const NAV_TABS = [
    { id: "overview", label: "Overview", Icon: LuLayoutDashboard },
    { id: "expeditions", label: "Manage Expeditions", Icon: LuCompass },
    { id: "itineraries", label: "Manage Itineraries", Icon: LuCalendarDays },
    { id: "join-requests", label: "Join Requests", Icon: LuInbox },
    { id: "trip-admins", label: "Manage Trip Admins", Icon: LuUsers },
    { id: "platform-admins", label: "Manage Platform Admins", Icon: LuShieldCheck },
];

const EMPTY_TRIP_FORM = {
    title: "",
    destination: "",
    startDate: "",
    endDate: "",
    description: "",
    coverImage: "",
};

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

function PlatformAdminDashboard() {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("overview");
    const [trips, setTrips] = useState([]);
    const [platformAdmins, setPlatformAdmins] = useState([]);
    const [registeredUsers, setRegisteredUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [feedback, setFeedback] = useState(null);

    // Expeditions search & filter
    const [tripSearch, setTripSearch] = useState("");
    const [tripStatusFilter, setTripStatusFilter] = useState("ALL");

    // Create / Edit Expedition modal & Status update loading state
    const [tripModal, setTripModal] = useState({ open: false, mode: "create", tripId: null });
    const [tripForm, setTripForm] = useState(EMPTY_TRIP_FORM);
    const [tripFormErrors, setTripFormErrors] = useState({});
    const [savingTrip, setSavingTrip] = useState(false);
    const [statusUpdatingTripId, setStatusUpdatingTripId] = useState(null);
    const [deletingTripId, setDeletingTripId] = useState(null);
    const [itineraryResetKey, setItineraryResetKey] = useState(0);

    // Manage Trip Admins state
    const [selectedTripId, setSelectedTripId] = useState("");
    const [tripMembers, setTripMembers] = useState([]);
    const [loadingMembers, setLoadingMembers] = useState(false);
    const [membersError, setMembersError] = useState("");
    const [tripAdminEmail, setTripAdminEmail] = useState("");
    const [tripAdminError, setTripAdminError] = useState("");
    const [assigningTripAdmin, setAssigningTripAdmin] = useState(false);

    // Manage Platform Admins state
    const [promoteEmail, setPromoteEmail] = useState("");
    const [promoteError, setPromoteError] = useState("");

    // Join Requests state
    const [joinRequests, setJoinRequests] = useState([]);
    const [joinRequestsLoading, setJoinRequestsLoading] = useState(false);
    const [joinRequestsError, setJoinRequestsError] = useState("");
    const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");
    const [requestTripFilter, setRequestTripFilter] = useState("ALL");
    const [requestSearch, setRequestSearch] = useState("");
    const [processingRequestId, setProcessingRequestId] = useState(null);

    // Shared Confirmation Dialog state
    const [confirmDialog, setConfirmDialog] = useState(null);
    const [confirmTypedText, setConfirmTypedText] = useState("");
    const [confirmBusy, setConfirmBusy] = useState(false);

    const openConfirmDialog = useCallback((dialogConfig) => {
        setConfirmTypedText("");
        setConfirmDialog(dialogConfig);
    }, []);

    const closeConfirmDialog = useCallback(() => {
        if (confirmBusy) return;
        setConfirmDialog(null);
        setConfirmTypedText("");
    }, [confirmBusy]);

    const handleAuthFailure = useCallback(
        (err) => {
            const status = err?.response?.status;
            if (status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("globalRole");
                localStorage.removeItem("authUser");
                navigate("/login", { replace: true });
                return true;
            }
            if (status === 403) {
                localStorage.setItem("globalRole", "USER");
                navigate("/explore", { replace: true });
                return true;
            }
            return false;
        },
        [navigate]
    );

    const loadAllJoinRequests = useCallback(
        async (tripsList) => {
            if (!Array.isArray(tripsList) || tripsList.length === 0) {
                setJoinRequests([]);
                setJoinRequestsError("");
                return;
            }
            setJoinRequestsLoading(true);
            setJoinRequestsError("");
            try {
                const results = await Promise.allSettled(
                    tripsList.map((trip) => fetchTripJoinRequests(trip.id))
                );
                const authErr = results.find(
                    (r) =>
                        r.status === "rejected" &&
                        (r.reason?.response?.status === 401 ||
                            r.reason?.response?.status === 403)
                );
                if (authErr && handleAuthFailure(authErr.reason)) return;

                const collected = [];
                let firstError = "";
                results.forEach((res) => {
                    if (res.status === "fulfilled") {
                        collected.push(...res.value);
                    } else if (!firstError) {
                        firstError = extractAdminError(
                            res.reason,
                            "Some expedition join requests could not be loaded."
                        );
                    }
                });
                setJoinRequests(collected);
                setJoinRequestsError(firstError);
            } finally {
                setJoinRequestsLoading(false);
            }
        },
        [handleAuthFailure]
    );

    const loadCoreAdminData = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const [tripsData, adminsData, usersResult] = await Promise.all([
                fetchAdminTrips(),
                fetchPlatformAdmins(),
                fetchRegisteredUsers().catch(() => []),
            ]);
            setTrips(tripsData);
            setPlatformAdmins(adminsData);
            setRegisteredUsers(usersResult);
            setSelectedTripId((prev) =>
                prev && tripsData.some((t) => String(t.id) === String(prev))
                    ? prev
                    : tripsData[0]?.id
                    ? String(tripsData[0].id)
                    : ""
            );
            await loadAllJoinRequests(tripsData);
        } catch (err) {
            if (handleAuthFailure(err)) return;
            setLoadError(
                extractAdminError(
                    err,
                    "Unable to load Platform Admin data. Please try again."
                )
            );
        } finally {
            setLoading(false);
        }
    }, [handleAuthFailure, loadAllJoinRequests]);

    useEffect(() => {
        let active = true;
        Promise.all([
            fetchAdminTrips(),
            fetchPlatformAdmins(),
            fetchRegisteredUsers().catch(() => []),
        ])
            .then(async ([tripsData, adminsData, usersResult]) => {
                if (!active) return;
                setTrips(tripsData);
                setPlatformAdmins(adminsData);
                setRegisteredUsers(usersResult);
                setSelectedTripId((prev) =>
                    prev && tripsData.some((t) => String(t.id) === String(prev))
                        ? prev
                        : tripsData[0]?.id
                        ? String(tripsData[0].id)
                        : ""
                );

                if (tripsData.length > 0) {
                    const reqResults = await Promise.allSettled(
                        tripsData.map((trip) => fetchTripJoinRequests(trip.id))
                    );
                    if (!active) return;
                    const collected = [];
                    let firstErr = "";
                    reqResults.forEach((res) => {
                        if (res.status === "fulfilled") {
                            collected.push(...res.value);
                        } else if (!firstErr) {
                            firstErr = extractAdminError(
                                res.reason,
                                "Some expedition join requests could not be loaded."
                            );
                        }
                    });
                    setJoinRequests(collected);
                    setJoinRequestsError(firstErr);
                } else {
                    setJoinRequests([]);
                }
            })
            .catch((err) => {
                if (!active) return;
                if (handleAuthFailure(err)) return;
                setLoadError(
                    extractAdminError(
                        err,
                        "Unable to load Platform Admin data. Please try again."
                    )
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [handleAuthFailure]);

    const loadMembersForTrip = useCallback(
        async (tripId) => {
            if (!tripId) {
                setTripMembers([]);
                return;
            }
            setLoadingMembers(true);
            setMembersError("");
            try {
                const list = await fetchTripMembersForAdmin(tripId);
                setTripMembers(list);
            } catch (err) {
                if (handleAuthFailure(err)) return;
                setTripMembers([]);
                setMembersError(
                    extractAdminError(
                        err,
                        "Unable to load expedition members for this trip."
                    )
                );
            } finally {
                setLoadingMembers(false);
            }
        },
        [handleAuthFailure]
    );

    const [prevMembersKey, setPrevMembersKey] = useState("");
    const currentMembersKey =
        activeTab === "trip-admins" && selectedTripId ? String(selectedTripId) : "";

    if (currentMembersKey && currentMembersKey !== prevMembersKey) {
        setPrevMembersKey(currentMembersKey);
        setLoadingMembers(true);
        setMembersError("");
    }

    useEffect(() => {
        if (activeTab !== "trip-admins" || !selectedTripId) return;
        let active = true;
        fetchTripMembersForAdmin(selectedTripId)
            .then((list) => {
                if (!active) return;
                setTripMembers(list);
                setMembersError("");
            })
            .catch((err) => {
                if (!active) return;
                if (handleAuthFailure(err)) return;
                setTripMembers([]);
                setMembersError(
                    extractAdminError(
                        err,
                        "Unable to load expedition members for this trip."
                    )
                );
            })
            .finally(() => {
                if (active) setLoadingMembers(false);
            });

        return () => {
            active = false;
        };
    }, [activeTab, selectedTripId, handleAuthFailure]);

    const overviewStats = useMemo(() => {
        const total = trips.length;
        const active = trips.filter((t) => t.status === "ACTIVE").length;
        const upcoming = trips.filter((t) => t.status === "UPCOMING").length;
        const completed = trips.filter((t) => t.status === "COMPLETED").length;
        const inactive = trips.filter((t) => t.status === "INACTIVE").length;
        return {
            total,
            active,
            upcoming,
            completed,
            inactive,
            platformAdminsCount: platformAdmins.length,
        };
    }, [trips, platformAdmins]);

    const filteredTrips = useMemo(() => {
        const q = tripSearch.trim().toLowerCase();
        return trips.filter((trip) => {
            const matchesStatus =
                tripStatusFilter === "ALL" || trip.status === tripStatusFilter;
            const matchesQuery =
                !q ||
                (trip.title || "").toLowerCase().includes(q) ||
                (trip.destination || "").toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [trips, tripSearch, tripStatusFilter]);

    const selectedTrip = useMemo(
        () => trips.find((t) => String(t.id) === String(selectedTripId)) || null,
        [trips, selectedTripId]
    );

    const tripAdminsList = useMemo(
        () => tripMembers.filter((m) => (m.role || "").toUpperCase() === "ADMIN"),
        [tripMembers]
    );

    const tripTravellersList = useMemo(
        () => tripMembers.filter((m) => (m.role || "").toUpperCase() !== "ADMIN"),
        [tripMembers]
    );

    const registeredEmailSet = useMemo(
        () =>
            new Set(
                registeredUsers
                    .map((u) => (u.email || "").trim().toLowerCase())
                    .filter(Boolean)
            ),
        [registeredUsers]
    );

    const platformAdminEmailSet = useMemo(
        () =>
            new Set(
                platformAdmins
                    .map((a) => (a.email || "").trim().toLowerCase())
                    .filter(Boolean)
            ),
        [platformAdmins]
    );

    const tripsById = useMemo(
        () => new Map(trips.map((t) => [String(t.id), t])),
        [trips]
    );

    const joinRequestStats = useMemo(() => {
        const pending = joinRequests.filter(
            (r) => (r.membershipStatus || "").toUpperCase() === "PENDING"
        ).length;
        const approved = joinRequests.filter(
            (r) => (r.membershipStatus || "").toUpperCase() === "APPROVED"
        ).length;
        const rejected = joinRequests.filter(
            (r) => (r.membershipStatus || "").toUpperCase() === "REJECTED"
        ).length;
        return {
            total: joinRequests.length,
            pending,
            approved,
            rejected,
        };
    }, [joinRequests]);

    const groupedJoinRequests = useMemo(() => {
        const q = requestSearch.trim().toLowerCase();
        const filtered = joinRequests.filter((req) => {
            const status = (req.membershipStatus || "").toUpperCase();
            const matchesStatus =
                requestStatusFilter === "ALL" || status === requestStatusFilter;
            const matchesTrip =
                requestTripFilter === "ALL" ||
                String(req.tripId) === String(requestTripFilter);
            const trip = tripsById.get(String(req.tripId));
            const matchesQuery =
                !q ||
                (req.name || "").toLowerCase().includes(q) ||
                (req.email || "").toLowerCase().includes(q) ||
                (trip?.title || "").toLowerCase().includes(q);
            return matchesStatus && matchesTrip && matchesQuery;
        });

        const groupsMap = new Map();
        filtered.forEach((req) => {
            const key = String(req.tripId);
            if (!groupsMap.has(key)) {
                const trip = tripsById.get(key);
                groupsMap.set(key, {
                    tripId: req.tripId,
                    tripTitle: trip?.title || `Expedition #${req.tripId}`,
                    tripDestination: trip?.destination || "",
                    tripStatus: trip?.status || "",
                    items: [],
                });
            }
            groupsMap.get(key).items.push(req);
        });

        return Array.from(groupsMap.values());
    }, [
        joinRequests,
        requestSearch,
        requestStatusFilter,
        requestTripFilter,
        tripsById,
    ]);

    // ===========================
    // Expedition Create / Edit / Deactivate
    // ===========================
    const openCreateTripModal = () => {
        setTripForm(EMPTY_TRIP_FORM);
        setTripFormErrors({});
        setTripModal({ open: true, mode: "create", tripId: null });
    };

    const openEditTripModal = (trip) => {
        setTripForm({
            title: trip.title || "",
            destination: trip.destination || "",
            startDate: trip.startDate || "",
            endDate: trip.endDate || "",
            description: trip.description || "",
            coverImage: trip.coverImage || "",
        });
        setTripFormErrors({});
        setTripModal({ open: true, mode: "edit", tripId: trip.id });
    };

    const validateTripForm = () => {
        const errors = {};
        if (!tripForm.title.trim()) errors.title = "Expedition title is required.";
        if (!tripForm.destination.trim()) {
            errors.destination = "Destination is required.";
        }
        if (!tripForm.startDate) errors.startDate = "Start date is required.";
        if (!tripForm.endDate) errors.endDate = "End date is required.";
        if (
            tripForm.startDate &&
            tripForm.endDate &&
            tripForm.endDate < tripForm.startDate
        ) {
            errors.endDate = "End date must be on or after start date.";
        }
        if (tripForm.coverImage.trim()) {
            const val = tripForm.coverImage.trim();
            if (
                !val.startsWith("http://") &&
                !val.startsWith("https://") &&
                !val.startsWith("/")
            ) {
                errors.coverImage =
                    "Cover image must be a valid http(s) URL or relative path.";
            }
        }
        return errors;
    };

    const handleSaveTrip = async (e) => {
        e.preventDefault();
        const errors = validateTripForm();
        if (Object.keys(errors).length > 0) {
            setTripFormErrors(errors);
            return;
        }

        setSavingTrip(true);
        setFeedback(null);
        const payload = {
            title: tripForm.title.trim(),
            destination: tripForm.destination.trim(),
            startDate: tripForm.startDate,
            endDate: tripForm.endDate,
            description: tripForm.description.trim(),
            coverImage: tripForm.coverImage.trim() || null,
        };

        try {
            if (tripModal.mode === "create") {
                const created = await createAdminTrip(payload);
                setFeedback({
                    type: "success",
                    message: `Expedition "${created.title}" created successfully.`,
                });
            } else {
                const updated = await updateAdminTrip(tripModal.tripId, payload);
                setFeedback({
                    type: "success",
                    message: `Expedition "${updated.title}" updated successfully.`,
                });
            }
            setTripModal({ open: false, mode: "create", tripId: null });
            await loadCoreAdminData();
        } catch (err) {
            if (handleAuthFailure(err)) return;
            setFeedback({
                type: "error",
                message: extractAdminError(err, "Unable to save expedition."),
            });
        } finally {
            setSavingTrip(false);
        }
    };

    const requestDeactivateTrip = (trip) => {
        if (statusUpdatingTripId !== null) return;
        setConfirmDialog({
            title: "Deactivate Expedition",
            message: `Are you sure you want to deactivate "${trip.title}"? Its status will become INACTIVE and it will be hidden from public trip discovery.`,
            confirmLabel: "Deactivate Expedition",
            tone: "danger",
            onConfirm: async () => {
                setStatusUpdatingTripId(trip.id);
                try {
                    const updated = await deactivateAdminTrip(trip.id);
                    setTrips((prev) =>
                        prev.map((item) =>
                            String(item.id) === String(trip.id) ? updated : item
                        )
                    );
                    setFeedback({
                        type: "success",
                        message: `Expedition "${updated.title}" deactivated. Current status: ${updated.status}.`,
                    });
                    await loadCoreAdminData();
                } finally {
                    setStatusUpdatingTripId(null);
                }
            },
        });
    };

    const requestDeleteTrip = (trip) => {
        if (statusUpdatingTripId !== null || deletingTripId !== null) return;
        openConfirmDialog({
            title: "Delete Expedition Permanently",
            message: `This will permanently remove "${trip.title}" (${trip.destination}). This action cannot be undone and is intended only for unused or test expeditions.`,
            requireExactText: trip.title,
            confirmLabel: "Delete Permanently",
            busyLabel: "Deleting...",
            tone: "danger",
            onConfirm: async () => {
                setDeletingTripId(trip.id);
                try {
                    await deleteAdminTrip(trip.id);
                    const deletedIdStr = String(trip.id);

                    setTrips((prev) =>
                        prev.filter((item) => String(item.id) !== deletedIdStr)
                    );
                    if (String(selectedTripId) === deletedIdStr) {
                        setSelectedTripId("");
                        setTripMembers([]);
                        setMembersError("");
                    }
                    if (String(requestTripFilter) === deletedIdStr) {
                        setRequestTripFilter("ALL");
                    }
                    setJoinRequests((prev) =>
                        prev.filter((req) => String(req.tripId) !== deletedIdStr)
                    );
                    if (tripModal.open && String(tripModal.tripId) === deletedIdStr) {
                        setTripModal({ open: false, mode: "create", tripId: null });
                    }
                    setItineraryResetKey((k) => k + 1);
                    setFeedback({
                        type: "success",
                        message: `Expedition "${trip.title}" has been permanently deleted.`,
                    });
                } catch (err) {
                    if (err?.response?.status === 404) {
                        throw new Error(
                            extractAdminError(
                                err,
                                `Expedition "${trip.title}" was not found on the server (404).`
                            ),
                            { cause: err }
                        );
                    }
                    throw err;
                } finally {
                    setDeletingTripId(null);
                }
            },
        });
    };

    const requestReactivateTrip = (trip) => {
        if (statusUpdatingTripId !== null) return;
        setConfirmDialog({
            title: "Reactivate Expedition",
            message: `Reactivate "${trip.title}"? The backend will automatically recalculate its status (UPCOMING, ACTIVE, or COMPLETED) using its start and end dates (${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}).`,
            confirmLabel: "Reactivate Expedition",
            tone: "primary",
            onConfirm: async () => {
                setStatusUpdatingTripId(trip.id);
                try {
                    const updated = await reactivateAdminTrip(trip.id);
                    setTrips((prev) =>
                        prev.map((item) =>
                            String(item.id) === String(trip.id) ? updated : item
                        )
                    );
                    setFeedback({
                        type: "success",
                        message: `Expedition "${updated.title}" reactivated. Current status: ${updated.status}.`,
                    });
                    await loadCoreAdminData();
                } finally {
                    setStatusUpdatingTripId(null);
                }
            },
        });
    };

    // ===========================
    // Trip Admin Actions
    // ===========================
    const handleAssignTripAdmin = async (e) => {
        e.preventDefault();
        setTripAdminError("");
        setFeedback(null);

        const email = tripAdminEmail.trim();
        if (!selectedTripId) {
            setTripAdminError("Please select an expedition first.");
            return;
        }
        if (!email || !EMAIL_REGEX.test(email)) {
            setTripAdminError("Please enter a valid registered user email.");
            return;
        }
        if (
            registeredEmailSet.size > 0 &&
            !registeredEmailSet.has(email.toLowerCase())
        ) {
            setTripAdminError(
                "Only registered users can be assigned as Trip Admin. This email is not registered."
            );
            return;
        }

        setAssigningTripAdmin(true);
        try {
            const res = await assignTripAdmin(selectedTripId, email);
            setTripAdminEmail("");
            setFeedback({
                type: "success",
                message: `${res?.name || email} assigned as Trip Admin for "${
                    selectedTrip?.title || `Trip #${selectedTripId}`
                }".`,
            });
            await loadMembersForTrip(selectedTripId);
        } catch (err) {
            if (handleAuthFailure(err)) return;
            const msg = extractAdminError(
                err,
                "Failed to assign Trip Admin. Ensure the user email is registered."
            );
            setTripAdminError(msg);
        } finally {
            setAssigningTripAdmin(false);
        }
    };

    const requestRemoveTripAdmin = (member) => {
        setConfirmDialog({
            title: "Remove Trip Admin",
            message: `Remove Trip Admin privileges for ${member.name} on "${
                selectedTrip?.title || `Trip #${selectedTripId}`
            }"? Their role will revert to TRAVELLER.`,
            confirmLabel: "Remove Admin",
            tone: "danger",
            onConfirm: async () => {
                await removeTripAdmin(selectedTripId, member.id);
                setFeedback({
                    type: "success",
                    message: `${member.name} is no longer a Trip Admin for this expedition.`,
                });
                await loadMembersForTrip(selectedTripId);
            },
        });
    };

    // ===========================
    // Join Request Approve / Reject
    // ===========================
    const handleApproveJoinRequest = async (req) => {
        if (processingRequestId !== null) return;
        setProcessingRequestId(req.membershipId);
        setFeedback(null);
        try {
            const updated = await approveJoinRequest(req.membershipId);
            setJoinRequests((prev) =>
                prev.map((item) =>
                    item.membershipId === req.membershipId ? updated : item
                )
            );
            const tripTitle =
                tripsById.get(String(req.tripId))?.title ||
                `Expedition #${req.tripId}`;
            setFeedback({
                type: "success",
                message: `Approved ${req.name} (${req.email}) for "${tripTitle}".`,
            });
        } catch (err) {
            if (handleAuthFailure(err)) return;
            setFeedback({
                type: "error",
                message: extractAdminError(
                    err,
                    "Unable to approve join request. Please try again."
                ),
            });
            if (err?.response?.status === 409) {
                loadAllJoinRequests(trips);
            }
        } finally {
            setProcessingRequestId(null);
        }
    };

    const requestRejectJoinRequest = (req) => {
        if (processingRequestId !== null) return;
        const tripTitle =
            tripsById.get(String(req.tripId))?.title ||
            `Expedition #${req.tripId}`;
        setConfirmDialog({
            title: "Reject Join Request",
            message: `Reject ${req.name} (${req.email})'s request to join "${tripTitle}"? They will not gain access to this expedition's private workspace.`,
            confirmLabel: "Reject Request",
            tone: "danger",
            onConfirm: async () => {
                setProcessingRequestId(req.membershipId);
                try {
                    const updated = await rejectJoinRequest(req.membershipId);
                    setJoinRequests((prev) =>
                        prev.map((item) =>
                            item.membershipId === req.membershipId
                                ? updated
                                : item
                        )
                    );
                    setFeedback({
                        type: "success",
                        message: `Rejected ${req.name}'s request for "${tripTitle}".`,
                    });
                } finally {
                    setProcessingRequestId(null);
                }
            },
        });
    };

    // ===========================
    // Platform Admin Actions
    // ===========================
    const handlePromoteSubmit = (e) => {
        e.preventDefault();
        setPromoteError("");
        setFeedback(null);

        const email = promoteEmail.trim();
        if (!email || !EMAIL_REGEX.test(email)) {
            setPromoteError("Please enter a valid registered user email.");
            return;
        }
        if (
            registeredEmailSet.size > 0 &&
            !registeredEmailSet.has(email.toLowerCase())
        ) {
            setPromoteError(
                "This email is not registered. Only existing registered users can be promoted."
            );
            return;
        }
        if (platformAdminEmailSet.has(email.toLowerCase())) {
            setPromoteError("This user is already a Platform Administrator.");
            return;
        }

        setConfirmDialog({
            title: "Promote to Platform Admin",
            message: `Grant full Platform Administrator privileges to ${email}? They will be able to manage all expeditions, Trip Admins, and Platform Admins.`,
            confirmLabel: "Confirm Promotion",
            tone: "primary",
            onConfirm: async () => {
                await promotePlatformAdmin(email);
                setPromoteEmail("");
                setFeedback({
                    type: "success",
                    message: `${email} has been promoted to PLATFORM_ADMIN.`,
                });
                await loadCoreAdminData();
            },
        });
    };

    const requestDemotePlatformAdmin = (admin) => {
        setConfirmDialog({
            title: "Demote Platform Admin",
            message: `Demote ${admin.name} (${admin.email}) from PLATFORM_ADMIN to regular USER?`,
            confirmLabel: "Confirm Demotion",
            tone: "danger",
            onConfirm: async () => {
                await demotePlatformAdmin(admin.userId);
                let currentAuthEmail;
                try {
                    const raw = localStorage.getItem("authUser");
                    currentAuthEmail = raw ? JSON.parse(raw)?.email || "" : "";
                } catch {
                    currentAuthEmail = "";
                }

                if (
                    currentAuthEmail &&
                    admin.email &&
                    currentAuthEmail.toLowerCase() === admin.email.toLowerCase()
                ) {
                    localStorage.setItem("globalRole", "USER");
                    navigate("/explore", { replace: true });
                    return;
                }

                setFeedback({
                    type: "success",
                    message: `${admin.name} has been demoted to USER.`,
                });
                await loadCoreAdminData();
            },
        });
    };

    const executeConfirmedAction = async () => {
        if (!confirmDialog?.onConfirm || confirmBusy) return;
        if (
            confirmDialog.requireExactText &&
            confirmTypedText !== confirmDialog.requireExactText
        ) {
            return;
        }
        setConfirmBusy(true);
        setFeedback(null);
        try {
            await confirmDialog.onConfirm();
            setConfirmDialog(null);
            setConfirmTypedText("");
        } catch (err) {
            setConfirmDialog(null);
            setConfirmTypedText("");
            if (handleAuthFailure(err)) return;
            setFeedback({
                type: "error",
                message:
                    err instanceof Error && !err.response
                        ? err.message
                        : extractAdminError(err, "Action failed. Please try again."),
            });
        } finally {
            setConfirmBusy(false);
        }
    };

    const currentAdminEmail = (() => {
        try {
            const raw = localStorage.getItem("authUser");
            return raw ? JSON.parse(raw)?.email || "" : "";
        } catch {
            return "";
        }
    })();

    return (
        <div className="ts-admin-page">
            <Navbar />

            <div className="ts-admin-shell">
                {/* Sidebar / Responsive Tab Navigation */}
                <aside className="ts-admin-sidebar" aria-label="Platform Admin Navigation">
                    <div className="ts-admin-sidebar-head">
                        <span className="ts-admin-role-pill">
                            <LuShieldCheck size={13} />
                            <span>PLATFORM_ADMIN</span>
                        </span>
                        <h1>Admin Panel</h1>
                        <p>Manage expeditions, trip leadership, and platform governance.</p>
                    </div>

                    <nav className="ts-admin-nav">
                        {NAV_TABS.map(({ id, label, Icon }) => (
                            <button
                                key={id}
                                type="button"
                                className={`ts-admin-nav-btn ${
                                    activeTab === id ? "is-active" : ""
                                }`}
                                onClick={() => setActiveTab(id)}
                            >
                                <Icon size={17} />
                                <span style={{ flex: 1 }}>{label}</span>
                                {id === "join-requests" && joinRequestStats.pending > 0 && (
                                    <span className="ts-admin-nav-count">
                                        {joinRequestStats.pending}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                </aside>

                {/* Main Content Workspace */}
                <main className="ts-admin-main">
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
                                aria-label="Dismiss notification"
                            >
                                <LuX size={15} />
                            </button>
                        </div>
                    )}

                    {loading ? (
                        <div className="ts-admin-loading">
                            <div className="ts-skeleton" style={{ height: 110 }} />
                            <div className="ts-skeleton" style={{ height: 320 }} />
                        </div>
                    ) : loadError ? (
                        <div className="ts-state-box is-error">
                            <LuShieldAlert size={28} />
                            <h3>Could not load Platform Admin workspace</h3>
                            <p>{loadError}</p>
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={loadCoreAdminData}
                            >
                                <LuRefreshCw size={14} />
                                <span>Retry</span>
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* TAB 1: OVERVIEW */}
                            {activeTab === "overview" && (
                                <section className="ts-admin-section">
                                    <div className="ts-admin-section-head">
                                        <div>
                                            <span className="ts-section-kicker">
                                                Platform Summary
                                            </span>
                                            <h2>Operations Overview</h2>
                                        </div>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                            onClick={loadCoreAdminData}
                                        >
                                            <LuRefreshCw size={14} />
                                            <span>Refresh Data</span>
                                        </button>
                                    </div>

                                    <div className="ts-admin-kpi-grid">
                                        <div className="ts-admin-kpi">
                                            <span>Total Expeditions</span>
                                            <strong>{overviewStats.total}</strong>
                                        </div>
                                        <div className="ts-admin-kpi is-active-kpi">
                                            <span>Active Expeditions</span>
                                            <strong>{overviewStats.active}</strong>
                                        </div>
                                        <div className="ts-admin-kpi is-upcoming-kpi">
                                            <span>Upcoming Expeditions</span>
                                            <strong>{overviewStats.upcoming}</strong>
                                        </div>
                                        <div className="ts-admin-kpi">
                                            <span>Completed Expeditions</span>
                                            <strong>{overviewStats.completed}</strong>
                                        </div>
                                        <div className="ts-admin-kpi is-inactive-kpi">
                                            <span>Inactive Expeditions</span>
                                            <strong>{overviewStats.inactive}</strong>
                                        </div>
                                        <div className="ts-admin-kpi">
                                            <span>Platform Admins</span>
                                            <strong>{overviewStats.platformAdminsCount}</strong>
                                        </div>
                                    </div>

                                    <div className="ts-admin-card">
                                        <div className="ts-admin-card-head">
                                            <div>
                                                <h3>All Expeditions Status</h3>
                                                <p>
                                                    Live catalog summary from{" "}
                                                    <code>GET /api/admin/trips</code>.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--primary ts-btn--sm"
                                                onClick={() => {
                                                    setActiveTab("expeditions");
                                                    openCreateTripModal();
                                                }}
                                            >
                                                <LuPlus size={15} />
                                                <span>Create Expedition</span>
                                            </button>
                                        </div>

                                        {trips.length === 0 ? (
                                            <div className="ts-admin-empty">
                                                No expeditions created yet.
                                            </div>
                                        ) : (
                                            <div className="ts-admin-table-wrap">
                                                <table className="ts-admin-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Expedition</th>
                                                            <th>Destination</th>
                                                            <th>Dates</th>
                                                            <th>Status</th>
                                                            <th>Action</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {trips.map((trip) => (
                                                            <tr key={trip.id}>
                                                                <td>
                                                                    <strong>{trip.title}</strong>
                                                                </td>
                                                                <td>{trip.destination}</td>
                                                                <td>
                                                                    {formatDate(trip.startDate)} –{" "}
                                                                    {formatDate(trip.endDate)}
                                                                </td>
                                                                <td>
                                                                    <div className="ts-admin-status-stack">
                                                                        <TripStatusBadge
                                                                            status={trip.status}
                                                                        />
                                                                        <UpcomingTimingBadge
                                                                            status={trip.status}
                                                                            startDate={trip.startDate}
                                                                        />
                                                                    </div>
                                                                </td>
                                                                <td>
                                                                    <button
                                                                        type="button"
                                                                        className="ts-btn ts-btn--secondary ts-btn--sm"
                                                                        onClick={() => {
                                                                            setSelectedTripId(
                                                                                String(trip.id)
                                                                            );
                                                                            setActiveTab(
                                                                                "trip-admins"
                                                                            );
                                                                        }}
                                                                    >
                                                                        Manage Admins
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* TAB 2: MANAGE EXPEDITIONS */}
                            {activeTab === "expeditions" && (
                                <section className="ts-admin-section">
                                    <div className="ts-admin-section-head">
                                        <div>
                                            <span className="ts-section-kicker">
                                                Expedition Catalog
                                            </span>
                                            <h2>Manage Expeditions</h2>
                                        </div>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--primary"
                                            onClick={openCreateTripModal}
                                        >
                                            <LuPlus size={16} />
                                            <span>New Expedition</span>
                                        </button>
                                    </div>

                                    <div className="ts-admin-toolbar">
                                        <div className="ts-admin-search">
                                            <LuSearch size={16} />
                                            <input
                                                type="text"
                                                placeholder="Search expeditions by title or destination..."
                                                value={tripSearch}
                                                onChange={(e) => setTripSearch(e.target.value)}
                                                aria-label="Search expeditions"
                                            />
                                        </div>

                                        <div className="ts-admin-filter-pills" role="tablist">
                                            {["ALL", "ACTIVE", "UPCOMING", "COMPLETED", "INACTIVE"].map(
                                                (st) => (
                                                    <button
                                                        key={st}
                                                        type="button"
                                                        role="tab"
                                                        aria-selected={tripStatusFilter === st}
                                                        className={`ts-admin-pill ${
                                                            tripStatusFilter === st
                                                                ? "is-active"
                                                                : ""
                                                        }`}
                                                        onClick={() => setTripStatusFilter(st)}
                                                    >
                                                        {st === "ALL" ? "All" : st}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    {filteredTrips.length === 0 ? (
                                        <div className="ts-state-box">
                                            <LuCompass size={26} />
                                            <h3>No expeditions match your filter</h3>
                                            <p>
                                                Adjust your search or create a new expedition to
                                                populate the catalog.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="ts-admin-trips-grid">
                                            {filteredTrips.map((trip) => (
                                                <article
                                                    key={trip.id}
                                                    className={`ts-admin-trip-card ${
                                                        trip.status === "INACTIVE"
                                                            ? "is-inactive"
                                                            : ""
                                                    }`}
                                                >
                                                    <div className="ts-admin-trip-media">
                                                        <ExpeditionImage
                                                            src={getTripCoverImage(trip)}
                                                            alt={trip.title}
                                                        />
                                                        <div className="ts-admin-trip-badge">
                                                            <TripStatusBadge status={trip.status} />
                                                            <UpcomingTimingBadge
                                                                status={trip.status}
                                                                startDate={trip.startDate}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="ts-admin-trip-body">
                                                        <div className="ts-admin-trip-dest">
                                                            <LuMapPin size={14} />
                                                            <span>{trip.destination}</span>
                                                        </div>

                                                        <h3>{trip.title}</h3>

                                                        <p className="ts-admin-trip-desc">
                                                            {trip.description ||
                                                                "No description provided."}
                                                        </p>

                                                        <div className="ts-admin-trip-dates-grid">
                                                            <div>
                                                                <span>Start Date</span>
                                                                <strong>
                                                                    <LuCalendar size={13} />{" "}
                                                                    {formatDate(trip.startDate)}
                                                                </strong>
                                                            </div>
                                                            <div>
                                                                <span>End Date</span>
                                                                <strong>
                                                                    <LuCalendar size={13} />{" "}
                                                                    {formatDate(trip.endDate)}
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        <div className="ts-admin-trip-actions">
                                                            <button
                                                                type="button"
                                                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                                                disabled={
                                                                    statusUpdatingTripId ===
                                                                        trip.id ||
                                                                    deletingTripId ===
                                                                        trip.id
                                                                }
                                                                onClick={() =>
                                                                    openEditTripModal(trip)
                                                                }
                                                            >
                                                                <LuPencil size={14} />
                                                                <span>Edit</span>
                                                            </button>

                                                            {trip.status === "INACTIVE" ? (
                                                                <button
                                                                    type="button"
                                                                    className="ts-btn ts-btn--teal ts-btn--sm"
                                                                    disabled={
                                                                        statusUpdatingTripId ===
                                                                            trip.id ||
                                                                        deletingTripId ===
                                                                            trip.id
                                                                    }
                                                                    onClick={() =>
                                                                        requestReactivateTrip(trip)
                                                                    }
                                                                >
                                                                    <LuRotateCcw size={14} />
                                                                    <span>
                                                                        {statusUpdatingTripId ===
                                                                        trip.id
                                                                            ? "Reactivating..."
                                                                            : "Reactivate"}
                                                                    </span>
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                                    disabled={
                                                                        statusUpdatingTripId ===
                                                                            trip.id ||
                                                                        deletingTripId ===
                                                                            trip.id
                                                                    }
                                                                    onClick={() =>
                                                                        requestDeactivateTrip(trip)
                                                                    }
                                                                >
                                                                    <LuShieldOff size={14} />
                                                                    <span>
                                                                        {statusUpdatingTripId ===
                                                                        trip.id
                                                                            ? "Deactivating..."
                                                                            : "Deactivate"}
                                                                    </span>
                                                                </button>
                                                            )}

                                                            <button
                                                                type="button"
                                                                className="ts-btn ts-btn--sm ts-btn-danger-solid"
                                                                disabled={
                                                                    deletingTripId !== null ||
                                                                    statusUpdatingTripId ===
                                                                        trip.id
                                                                }
                                                                onClick={() =>
                                                                    requestDeleteTrip(trip)
                                                                }
                                                            >
                                                                <LuTrash2 size={14} />
                                                                <span>
                                                                    {deletingTripId === trip.id
                                                                        ? "Deleting..."
                                                                        : "Delete Trip"}
                                                                </span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* TAB 2B: MANAGE ITINERARIES */}
                            {activeTab === "itineraries" && (
                                <AdminItineraryManager
                                    key={itineraryResetKey}
                                    trips={trips}
                                    onAuthFailure={handleAuthFailure}
                                    onFeedback={setFeedback}
                                    requestConfirmation={openConfirmDialog}
                                />
                            )}

                            {/* TAB 3: JOIN REQUESTS MANAGEMENT */}
                            {activeTab === "join-requests" && (
                                <section className="ts-admin-section">
                                    <div className="ts-admin-section-head">
                                        <div>
                                            <span className="ts-section-kicker">
                                                Membership Review
                                            </span>
                                            <h2>Join Requests</h2>
                                        </div>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                            onClick={() => loadAllJoinRequests(trips)}
                                            disabled={joinRequestsLoading}
                                        >
                                            <LuRefreshCw size={14} />
                                            <span>
                                                {joinRequestsLoading
                                                    ? "Refreshing..."
                                                    : "Refresh Requests"}
                                            </span>
                                        </button>
                                    </div>

                                    {/* Summary Cards */}
                                    <div className="ts-admin-req-summary">
                                        <button
                                            type="button"
                                            className={`ts-admin-req-kpi ${
                                                requestStatusFilter === "ALL" ? "is-selected" : ""
                                            }`}
                                            onClick={() => setRequestStatusFilter("ALL")}
                                        >
                                            <span>All Requests</span>
                                            <strong>{joinRequestStats.total}</strong>
                                        </button>
                                        <button
                                            type="button"
                                            className={`ts-admin-req-kpi is-pending ${
                                                requestStatusFilter === "PENDING"
                                                    ? "is-selected"
                                                    : ""
                                            }`}
                                            onClick={() => setRequestStatusFilter("PENDING")}
                                        >
                                            <span>Pending</span>
                                            <strong>{joinRequestStats.pending}</strong>
                                        </button>
                                        <button
                                            type="button"
                                            className={`ts-admin-req-kpi is-approved ${
                                                requestStatusFilter === "APPROVED"
                                                    ? "is-selected"
                                                    : ""
                                            }`}
                                            onClick={() => setRequestStatusFilter("APPROVED")}
                                        >
                                            <span>Approved (Session)</span>
                                            <strong>{joinRequestStats.approved}</strong>
                                        </button>
                                        <button
                                            type="button"
                                            className={`ts-admin-req-kpi is-rejected ${
                                                requestStatusFilter === "REJECTED"
                                                    ? "is-selected"
                                                    : ""
                                            }`}
                                            onClick={() => setRequestStatusFilter("REJECTED")}
                                        >
                                            <span>Rejected (Session)</span>
                                            <strong>{joinRequestStats.rejected}</strong>
                                        </button>
                                    </div>

                                    <div className="ts-api-notice" style={{ marginTop: 0, marginBottom: 18 }}>
                                        <div className="ts-api-notice-content">
                                            <LuInfo size={18} />
                                            <div>
                                                <code>GET /api/trips/&#123;tripId&#125;/join-requests</code>{" "}
                                                retrieves currently <code>PENDING</code> requests from
                                                the backend. Approved and Rejected tabs reflect requests
                                                reviewed during this session.
                                            </div>
                                        </div>
                                    </div>

                                    {/* Filter Toolbar */}
                                    <div className="ts-admin-toolbar">
                                        <div className="ts-admin-search">
                                            <LuSearch size={16} />
                                            <input
                                                type="text"
                                                placeholder="Search by applicant name, email, or expedition..."
                                                value={requestSearch}
                                                onChange={(e) => setRequestSearch(e.target.value)}
                                                aria-label="Search join requests"
                                            />
                                        </div>

                                        <select
                                            className="ts-admin-select"
                                            value={requestTripFilter}
                                            onChange={(e) => setRequestTripFilter(e.target.value)}
                                            aria-label="Filter requests by expedition"
                                        >
                                            <option value="ALL">All Expeditions</option>
                                            {trips.map((t) => (
                                                <option key={t.id} value={String(t.id)}>
                                                    {t.title}
                                                </option>
                                            ))}
                                        </select>

                                        <div className="ts-admin-filter-pills" role="tablist">
                                            {[
                                                { key: "ALL", label: "All" },
                                                { key: "PENDING", label: "Pending" },
                                                { key: "APPROVED", label: "Approved" },
                                                { key: "REJECTED", label: "Rejected" },
                                            ].map((tab) => (
                                                <button
                                                    key={tab.key}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={requestStatusFilter === tab.key}
                                                    className={`ts-admin-pill ${
                                                        requestStatusFilter === tab.key
                                                            ? "is-active"
                                                            : ""
                                                    }`}
                                                    onClick={() => setRequestStatusFilter(tab.key)}
                                                >
                                                    {tab.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {joinRequestsError && (
                                        <div
                                            className="ts-inline-alert is-error"
                                            style={{ marginBottom: 18 }}
                                        >
                                            <LuCircleAlert size={18} />
                                            <span>{joinRequestsError}</span>
                                        </div>
                                    )}

                                    {joinRequestsLoading ? (
                                        <div className="ts-skeleton" style={{ height: 220 }} />
                                    ) : groupedJoinRequests.length === 0 ? (
                                        <div className="ts-state-box">
                                            <LuInbox size={28} />
                                            <h3>No join requests match your filter</h3>
                                            <p>
                                                {joinRequests.length === 0
                                                    ? "There are currently no pending join requests across any expedition."
                                                    : "Try switching status filters or clearing your expedition search."}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="ts-admin-req-groups">
                                            {groupedJoinRequests.map((group) => (
                                                <div
                                                    key={group.tripId}
                                                    className="ts-admin-card"
                                                >
                                                    <div className="ts-admin-card-head">
                                                        <div>
                                                            <h3>{group.tripTitle}</h3>
                                                            {group.tripDestination && (
                                                                <p>{group.tripDestination}</p>
                                                            )}
                                                        </div>
                                                        <div
                                                            style={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 8,
                                                            }}
                                                        >
                                                            {group.tripStatus && (
                                                                <TripStatusBadge
                                                                    status={group.tripStatus}
                                                                />
                                                            )}
                                                            <span className="ts-admin-group-count">
                                                                {group.items.length}{" "}
                                                                {group.items.length === 1
                                                                    ? "request"
                                                                    : "requests"}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="ts-admin-table-wrap">
                                                        <table className="ts-admin-table">
                                                            <thead>
                                                                <tr>
                                                                    <th>Applicant</th>
                                                                    <th>Email</th>
                                                                    <th>Expedition</th>
                                                                    <th>Date</th>
                                                                    <th>Status</th>
                                                                    <th>Actions</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {group.items.map((req) => {
                                                                    const status = (
                                                                        req.membershipStatus ||
                                                                        "PENDING"
                                                                    ).toUpperCase();
                                                                    const isBusy =
                                                                        processingRequestId ===
                                                                        req.membershipId;
                                                                    const dateValue =
                                                                        req.requestedAt ||
                                                                        req.joinedAt;

                                                                    return (
                                                                        <tr key={req.membershipId}>
                                                                            <td>
                                                                                <strong>
                                                                                    {req.name}
                                                                                </strong>
                                                                            </td>
                                                                            <td>{req.email}</td>
                                                                            <td>
                                                                                {group.tripTitle}
                                                                            </td>
                                                                            <td>
                                                                                {dateValue
                                                                                    ? formatDate(
                                                                                          dateValue
                                                                                      )
                                                                                    : "Awaiting review"}
                                                                            </td>
                                                                            <td>
                                                                                <TripStatusBadge
                                                                                    status={status}
                                                                                />
                                                                            </td>
                                                                            <td>
                                                                                {status ===
                                                                                "PENDING" ? (
                                                                                    <div className="ts-admin-req-actions">
                                                                                        <button
                                                                                            type="button"
                                                                                            className="ts-btn ts-btn--teal ts-btn--sm"
                                                                                            disabled={
                                                                                                isBusy ||
                                                                                                processingRequestId !==
                                                                                                    null
                                                                                            }
                                                                                            onClick={() =>
                                                                                                handleApproveJoinRequest(
                                                                                                    req
                                                                                                )
                                                                                            }
                                                                                        >
                                                                                            <LuCheck
                                                                                                size={
                                                                                                    14
                                                                                                }
                                                                                            />
                                                                                            <span>
                                                                                                {isBusy
                                                                                                    ? "Working..."
                                                                                                    : "Approve"}
                                                                                            </span>
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                                                            disabled={
                                                                                                isBusy ||
                                                                                                processingRequestId !==
                                                                                                    null
                                                                                            }
                                                                                            onClick={() =>
                                                                                                requestRejectJoinRequest(
                                                                                                    req
                                                                                                )
                                                                                            }
                                                                                        >
                                                                                            <LuX
                                                                                                size={
                                                                                                    14
                                                                                                }
                                                                                            />
                                                                                            <span>
                                                                                                Reject
                                                                                            </span>
                                                                                        </button>
                                                                                    </div>
                                                                                ) : (
                                                                                    <span className="ts-admin-reviewed-note">
                                                                                        {status ===
                                                                                        "APPROVED"
                                                                                            ? "Member approved"
                                                                                            : "Request rejected"}
                                                                                    </span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* TAB 4: MANAGE TRIP ADMINS */}
                            {activeTab === "trip-admins" && (
                                <section className="ts-admin-section">
                                    <div className="ts-admin-section-head">
                                        <div>
                                            <span className="ts-section-kicker">
                                                Expedition Leadership
                                            </span>
                                            <h2>Manage Trip Admins</h2>
                                        </div>
                                    </div>

                                    {trips.length === 0 ? (
                                        <div className="ts-state-box">
                                            <LuCompass size={26} />
                                            <h3>No expeditions available</h3>
                                            <p>
                                                Create an expedition first before assigning Trip
                                                Admins.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="ts-admin-split-grid">
                                            {/* Expedition Selector */}
                                            <div className="ts-admin-card">
                                                <h3>Select Expedition</h3>
                                                <div className="ts-admin-trip-selector">
                                                    {trips.map((trip) => (
                                                        <button
                                                            key={trip.id}
                                                            type="button"
                                                            className={`ts-selector-item ${
                                                                String(selectedTripId) ===
                                                                String(trip.id)
                                                                    ? "is-selected"
                                                                    : ""
                                                            }`}
                                                            onClick={() => {
                                                                setSelectedTripId(String(trip.id));
                                                                setTripAdminError("");
                                                            }}
                                                        >
                                                            <div>
                                                                <strong>{trip.title}</strong>
                                                                <span>{trip.destination}</span>
                                                            </div>
                                                            <TripStatusBadge status={trip.status} />
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Selected Trip Admin Roster & Assignment */}
                                            <div className="ts-admin-card">
                                                <div className="ts-admin-card-head">
                                                    <div>
                                                        <h3>
                                                            {selectedTrip?.title ||
                                                                "Expedition Admins"}
                                                        </h3>
                                                        <p>
                                                            Assign registered users as{" "}
                                                            <strong>ADMIN</strong> or review{" "}
                                                            <strong>TRAVELLER</strong> members.
                                                        </p>
                                                    </div>
                                                    {selectedTripId && (
                                                        <button
                                                            type="button"
                                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                                            onClick={() =>
                                                                loadMembersForTrip(selectedTripId)
                                                            }
                                                        >
                                                            <LuRefreshCw size={14} />
                                                            <span>Refresh</span>
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Assign Admin Form */}
                                                <form
                                                    className="ts-admin-inline-form"
                                                    onSubmit={handleAssignTripAdmin}
                                                    noValidate
                                                >
                                                    <div className="ts-field" style={{ flex: 1 }}>
                                                        <label htmlFor="assign-trip-admin-email">
                                                            Assign Registered User as Trip Admin
                                                        </label>
                                                        <input
                                                            id="assign-trip-admin-email"
                                                            type="email"
                                                            list="registered-users-list"
                                                            placeholder="registered.user@example.com"
                                                            value={tripAdminEmail}
                                                            onChange={(e) => {
                                                                setTripAdminEmail(e.target.value);
                                                                setTripAdminError("");
                                                            }}
                                                            className={
                                                                tripAdminError ? "has-error" : ""
                                                            }
                                                        />
                                                        {tripAdminError && (
                                                            <span className="ts-field-error">
                                                                {tripAdminError}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="submit"
                                                        className="ts-btn ts-btn--primary"
                                                        disabled={assigningTripAdmin}
                                                    >
                                                        <LuUserPlus size={15} />
                                                        <span>
                                                            {assigningTripAdmin
                                                                ? "Assigning..."
                                                                : "Assign Admin"}
                                                        </span>
                                                    </button>
                                                </form>

                                                {loadingMembers ? (
                                                    <div
                                                        className="ts-skeleton"
                                                        style={{ height: 160, marginTop: 18 }}
                                                    />
                                                ) : membersError ? (
                                                    <div
                                                        className="ts-state-box is-error"
                                                        style={{ marginTop: 18 }}
                                                    >
                                                        <p>{membersError}</p>
                                                    </div>
                                                ) : (
                                                    <div className="ts-admin-roster">
                                                        <h4>
                                                            Assigned Trip Admins (
                                                            {tripAdminsList.length})
                                                        </h4>
                                                        {tripAdminsList.length === 0 ? (
                                                            <div className="ts-admin-empty">
                                                                No Trip Admins assigned to this
                                                                expedition yet.
                                                            </div>
                                                        ) : (
                                                            <div className="ts-admin-member-list">
                                                                {tripAdminsList.map((m) => (
                                                                    <div
                                                                        key={m.id}
                                                                        className="ts-admin-member-row"
                                                                    >
                                                                        <div className="ts-admin-member-info">
                                                                            <strong>{m.name}</strong>
                                                                            <span className="ts-role-badge is-admin">
                                                                                ADMIN
                                                                            </span>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                                            onClick={() =>
                                                                                requestRemoveTripAdmin(
                                                                                    m
                                                                                )
                                                                            }
                                                                        >
                                                                            <LuUserMinus size={14} />
                                                                            <span>Remove Admin</span>
                                                                        </button>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        <h4 style={{ marginTop: 22 }}>
                                                            Approved Travellers (
                                                            {tripTravellersList.length})
                                                        </h4>
                                                        {tripTravellersList.length === 0 ? (
                                                            <div className="ts-admin-empty">
                                                                No approved travellers in this
                                                                expedition yet.
                                                            </div>
                                                        ) : (
                                                            <div className="ts-admin-member-list">
                                                                {tripTravellersList.map((m) => (
                                                                    <div
                                                                        key={m.id}
                                                                        className="ts-admin-member-row"
                                                                    >
                                                                        <div className="ts-admin-member-info">
                                                                            <strong>{m.name}</strong>
                                                                            <span className="ts-role-badge is-traveller">
                                                                                TRAVELLER
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* TAB 4: MANAGE PLATFORM ADMINS */}
                            {activeTab === "platform-admins" && (
                                <section className="ts-admin-section">
                                    <div className="ts-admin-section-head">
                                        <div>
                                            <span className="ts-section-kicker">
                                                Global Governance
                                            </span>
                                            <h2>Manage Platform Admins</h2>
                                        </div>
                                    </div>

                                    <div className="ts-admin-card" style={{ marginBottom: 22 }}>
                                        <div className="ts-admin-card-head">
                                            <div>
                                                <h3>Promote Registered User to Platform Admin</h3>
                                                <p>
                                                    Public registration always creates{" "}
                                                    <code>USER</code> accounts. Only an existing{" "}
                                                    <code>PLATFORM_ADMIN</code> can promote a
                                                    registered user.
                                                </p>
                                            </div>
                                        </div>

                                        <form
                                            className="ts-admin-inline-form"
                                            onSubmit={handlePromoteSubmit}
                                            noValidate
                                        >
                                            <div className="ts-field" style={{ flex: 1 }}>
                                                <label htmlFor="promote-platform-admin-email">
                                                    Registered User Email
                                                </label>
                                                <input
                                                    id="promote-platform-admin-email"
                                                    type="email"
                                                    list="registered-users-list"
                                                    placeholder="user@example.com"
                                                    value={promoteEmail}
                                                    onChange={(e) => {
                                                        setPromoteEmail(e.target.value);
                                                        setPromoteError("");
                                                    }}
                                                    className={promoteError ? "has-error" : ""}
                                                />
                                                {promoteError && (
                                                    <span className="ts-field-error">
                                                        {promoteError}
                                                    </span>
                                                )}
                                            </div>
                                            <button type="submit" className="ts-btn ts-btn--primary">
                                                <LuUserCheck size={15} />
                                                <span>Promote to Platform Admin</span>
                                            </button>
                                        </form>
                                    </div>

                                    <div className="ts-admin-card">
                                        <div className="ts-admin-card-head">
                                            <div>
                                                <h3>
                                                    Current Platform Administrators (
                                                    {platformAdmins.length})
                                                </h3>
                                                <p>
                                                    The system blocks demoting the last remaining
                                                    Platform Admin.
                                                </p>
                                            </div>
                                        </div>

                                        {platformAdmins.length === 0 ? (
                                            <div className="ts-admin-empty">
                                                No Platform Administrators returned by the server.
                                            </div>
                                        ) : (
                                            <div className="ts-admin-table-wrap">
                                                <table className="ts-admin-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Name</th>
                                                            <th>Email</th>
                                                            <th>Global Role</th>
                                                            <th>Action</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {platformAdmins.map((admin) => {
                                                            const isSelf =
                                                                currentAdminEmail &&
                                                                admin.email &&
                                                                currentAdminEmail.toLowerCase() ===
                                                                    admin.email.toLowerCase();
                                                            return (
                                                                <tr key={admin.userId}>
                                                                    <td>
                                                                        <strong>
                                                                            {admin.name}
                                                                        </strong>
                                                                        {isSelf && (
                                                                            <span className="ts-self-tag">
                                                                                You
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td>{admin.email}</td>
                                                                    <td>
                                                                        <span className="ts-role-badge is-platform-admin">
                                                                            PLATFORM_ADMIN
                                                                        </span>
                                                                    </td>
                                                                    <td>
                                                                        <button
                                                                            type="button"
                                                                            className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                                            onClick={() =>
                                                                                requestDemotePlatformAdmin(
                                                                                    admin
                                                                                )
                                                                            }
                                                                        >
                                                                            <LuUserMinus size={14} />
                                                                            <span>Demote to User</span>
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </section>
                            )}
                        </>
                    )}
                </main>
            </div>

            {/* Registered users autocomplete list (from GET /api/auth/get) */}
            <datalist id="registered-users-list">
                {registeredUsers.map((u) => (
                    <option key={u.id || u.email} value={u.email}>
                        {u.name ? `${u.name} (${u.email})` : u.email}
                    </option>
                ))}
            </datalist>

            {/* Create / Edit Expedition Modal */}
            {tripModal.open && (
                <div
                    className="ts-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="trip-modal-title"
                    onClick={() =>
                        !savingTrip && setTripModal({ open: false, mode: "create", tripId: null })
                    }
                >
                    <div
                        className="ts-modal-card ts-admin-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ts-modal-header">
                            <div>
                                <span className="ts-modal-eyebrow">
                                    {tripModal.mode === "create"
                                        ? "New Expedition"
                                        : "Update Expedition"}
                                </span>
                                <h3 id="trip-modal-title">
                                    {tripModal.mode === "create"
                                        ? "Create Expedition"
                                        : "Edit Expedition"}
                                </h3>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                onClick={() =>
                                    setTripModal({ open: false, mode: "create", tripId: null })
                                }
                                disabled={savingTrip}
                                aria-label="Close modal"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <form
                            className="ts-admin-modal-form"
                            onSubmit={handleSaveTrip}
                            noValidate
                        >
                            <div className="ts-field">
                                <label htmlFor="admin-trip-title">
                                    Title <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="admin-trip-title"
                                    type="text"
                                    value={tripForm.title}
                                    onChange={(e) => {
                                        setTripForm((p) => ({ ...p, title: e.target.value }));
                                        setTripFormErrors((p) => ({ ...p, title: "" }));
                                    }}
                                    placeholder="e.g. Alpine Traverse Expedition"
                                    className={tripFormErrors.title ? "has-error" : ""}
                                />
                                {tripFormErrors.title && (
                                    <span className="ts-field-error">{tripFormErrors.title}</span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="admin-trip-dest">
                                    Destination <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="admin-trip-dest"
                                    type="text"
                                    value={tripForm.destination}
                                    onChange={(e) => {
                                        setTripForm((p) => ({
                                            ...p,
                                            destination: e.target.value,
                                        }));
                                        setTripFormErrors((p) => ({ ...p, destination: "" }));
                                    }}
                                    placeholder="e.g. Leh, Ladakh"
                                    className={tripFormErrors.destination ? "has-error" : ""}
                                />
                                {tripFormErrors.destination && (
                                    <span className="ts-field-error">
                                        {tripFormErrors.destination}
                                    </span>
                                )}
                            </div>

                            <div className="ts-admin-date-row">
                                <div className="ts-field">
                                    <label htmlFor="admin-trip-start">
                                        Start Date <span className="ts-req">*</span>
                                    </label>
                                    <input
                                        id="admin-trip-start"
                                        type="date"
                                        value={tripForm.startDate}
                                        onChange={(e) => {
                                            setTripForm((p) => ({
                                                ...p,
                                                startDate: e.target.value,
                                            }));
                                            setTripFormErrors((p) => ({ ...p, startDate: "" }));
                                        }}
                                        className={tripFormErrors.startDate ? "has-error" : ""}
                                    />
                                    {tripFormErrors.startDate && (
                                        <span className="ts-field-error">
                                            {tripFormErrors.startDate}
                                        </span>
                                    )}
                                </div>

                                <div className="ts-field">
                                    <label htmlFor="admin-trip-end">
                                        End Date <span className="ts-req">*</span>
                                    </label>
                                    <input
                                        id="admin-trip-end"
                                        type="date"
                                        value={tripForm.endDate}
                                        onChange={(e) => {
                                            setTripForm((p) => ({
                                                ...p,
                                                endDate: e.target.value,
                                            }));
                                            setTripFormErrors((p) => ({ ...p, endDate: "" }));
                                        }}
                                        className={tripFormErrors.endDate ? "has-error" : ""}
                                    />
                                    {tripFormErrors.endDate && (
                                        <span className="ts-field-error">
                                            {tripFormErrors.endDate}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="ts-field">
                                <label htmlFor="admin-trip-cover">Cover Image URL</label>
                                <input
                                    id="admin-trip-cover"
                                    type="text"
                                    value={tripForm.coverImage}
                                    onChange={(e) => {
                                        setTripForm((p) => ({
                                            ...p,
                                            coverImage: e.target.value,
                                        }));
                                        setTripFormErrors((p) => ({ ...p, coverImage: "" }));
                                    }}
                                    placeholder="https://..."
                                    className={tripFormErrors.coverImage ? "has-error" : ""}
                                />
                                {tripFormErrors.coverImage && (
                                    <span className="ts-field-error">
                                        {tripFormErrors.coverImage}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="admin-trip-desc">Description</label>
                                <textarea
                                    id="admin-trip-desc"
                                    rows={3}
                                    value={tripForm.description}
                                    onChange={(e) =>
                                        setTripForm((p) => ({
                                            ...p,
                                            description: e.target.value,
                                        }))
                                    }
                                    placeholder="Overview of the route, terrain, and expedition highlights..."
                                />
                            </div>

                            <div className="ts-modal-actions">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary"
                                    onClick={() =>
                                        setTripModal({ open: false, mode: "create", tripId: null })
                                    }
                                    disabled={savingTrip}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="ts-btn ts-btn--primary"
                                    disabled={savingTrip}
                                >
                                    {savingTrip
                                        ? "Saving..."
                                        : tripModal.mode === "create"
                                        ? "Create Expedition"
                                        : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            {confirmDialog && (
                <div
                    className="ts-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="confirm-dialog-title"
                    onClick={closeConfirmDialog}
                >
                    <div
                        className="ts-modal-card"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ts-modal-header">
                            <div>
                                <span className="ts-modal-eyebrow">Confirmation Required</span>
                                <h3 id="confirm-dialog-title">{confirmDialog.title}</h3>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                onClick={closeConfirmDialog}
                                disabled={confirmBusy}
                                aria-label="Close confirmation"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <p className="ts-confirm-body">{confirmDialog.message}</p>

                        {confirmDialog.requireExactText && (
                            <div className="ts-confirm-type-wrap">
                                <div className="ts-confirm-warning-box">
                                    <LuShieldAlert size={16} />
                                    <span>
                                        Permanent deletion is irreversible and cannot be undone.
                                    </span>
                                </div>
                                <div className="ts-field">
                                    <label htmlFor="confirm-exact-title-input">
                                        Type{" "}
                                        <strong>{confirmDialog.requireExactText}</strong>{" "}
                                        to confirm:
                                    </label>
                                    <input
                                        id="confirm-exact-title-input"
                                        type="text"
                                        value={confirmTypedText}
                                        disabled={confirmBusy}
                                        autoComplete="off"
                                        onChange={(e) =>
                                            setConfirmTypedText(e.target.value)
                                        }
                                        placeholder={confirmDialog.requireExactText}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="ts-modal-actions">
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary"
                                onClick={closeConfirmDialog}
                                disabled={confirmBusy}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className={`ts-btn ${
                                    confirmDialog.tone === "danger"
                                        ? "ts-btn-danger-solid"
                                        : "ts-btn--primary"
                                }`}
                                onClick={executeConfirmedAction}
                                disabled={
                                    confirmBusy ||
                                    (Boolean(confirmDialog.requireExactText) &&
                                        confirmTypedText !==
                                            confirmDialog.requireExactText)
                                }
                            >
                                {confirmBusy
                                    ? confirmDialog.busyLabel || "Processing..."
                                    : confirmDialog.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}

export default PlatformAdminDashboard;
