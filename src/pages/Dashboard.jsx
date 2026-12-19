import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    LuArrowLeft,
    LuBell,
    LuCalendar,
    LuCalendarDays,
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuClock,
    LuImages,
    LuLayoutDashboard,
    LuLock,
    LuMap,
    LuMapPin,
    LuMessageSquare,
    LuMountain,
    LuNavigation,
    LuRadio,
    LuRefreshCw,
    LuShieldAlert,
    LuShieldCheck,
    LuUsers,
    LuWallet,
    LuWifi,
    LuWifiOff,
    LuX,
} from "react-icons/lu";
import LiveMap from "../components/LiveMap";
import TripExpensesSection from "../components/TripExpensesSection";
import TripSosSection from "../components/TripSosSection";
import TripChatSection from "../components/TripChatSection";
import TripGallerySection from "../components/TripGallerySection";
import { getLocationFreshness } from "../utils/locationUtils";
import { formatInr } from "../utils/expenseUtils";
import TripStatusBadge, { UpcomingTimingBadge } from "../components/TripStatusBadge";
import ExpeditionImage from "../components/ExpeditionImage";
import {
    approveTripJoinRequest,
    fetchDashboard,
    fetchExpeditionProgress,
    fetchPendingTripJoinRequests,
    fetchTripDetails,
    fetchTripItinerary,
    fetchTripMembers,
    fetchTripMembership,
    fetchTripSosHistory,
    rejectTripJoinRequest,
    sendTripSos,
} from "../api/dashboard";
import { fetchTripChatHistory } from "../api/chat";
import { fetchTripGallery } from "../api/gallery";
import {
    fetchCurrentLocations,
    startSharing,
    stopSharing,
    updateLocation,
} from "../api/location";
import {
    fetchExpenseMembers,
    fetchMyExpenseSummary,
    fetchTripBalances,
    fetchTripExpenseAnalytics,
    fetchTripExpenses,
    fetchTripSettlements,
} from "../api/expenses";
import { resolveMediaUrl } from "../api/axios";
import { extractApiErrorMessage } from "../api/trips";
import { getTripCoverImage } from "../utils/tripMedia";
import { connectWebSocket, disconnectWebSocket, sendTripChatMessage } from "../services/websocket";
import "../styles/tripsync-shared.css";
import "../components/TripWorkspaceModules.css";
import "./Dashboard.css";

const WORKSPACE_TABS = [
    { id: "overview", label: "Overview", Icon: LuLayoutDashboard },
    { id: "map", label: "Live Map", Icon: LuMap },
    { id: "itinerary", label: "Itinerary", Icon: LuCalendarDays },
    { id: "expenses", label: "Expenses", Icon: LuWallet },
    { id: "chat", label: "Group Chat", Icon: LuMessageSquare },
    { id: "gallery", label: "Gallery", Icon: LuImages },
    { id: "members", label: "Members", Icon: LuUsers },
    { id: "sos", label: "SOS", Icon: LuShieldAlert },
];

const formatDate = (val) => {
    if (!val) return "TBD";
    const match = typeof val === "string" && val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const computeDayDate = (startDate, dayNumber) => {
    if (!startDate || !dayNumber) return null;
    const match =
        typeof startDate === "string" &&
        startDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    const base = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(startDate);
    if (Number.isNaN(base.getTime())) return null;
    base.setDate(base.getDate() + Math.max(0, Number(dayNumber) - 1));
    return base.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
    });
};

const formatDateTime = (val) => {
    if (!val) return "Just now";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const getInitials = (name) =>
    (name || "E")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("");

function Dashboard() {
    const { tripId: routeTripId } = useParams();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("overview");
    const [resolvedTripId, setResolvedTripId] = useState(routeTripId || null);

    const [trip, setTrip] = useState(null);
    const [dashboardMeta, setDashboardMeta] = useState(null);
    const [progressMeta, setProgressMeta] = useState(null);
    const [membership, setMembership] = useState(null);
    const [members, setMembers] = useState([]);
    const [itinerary, setItinerary] = useState([]);
    const [liveLocations, setLiveLocations] = useState([]);
    const [pendingJoinRequests, setPendingJoinRequests] = useState([]);

    const [loading, setLoading] = useState(true);
    const [accessDenied, setAccessDenied] = useState(false);
    const [error, setError] = useState("");
    const [toast, setToast] = useState(null);

    // WebSocket & Live GPS state
    const [wsStatus, setWsStatus] = useState("disconnected");
    const [wsError, setWsError] = useState("");
    const [gpsSharing, setGpsSharing] = useState(false);
    const [gpsTransitioning, setGpsTransitioning] = useState(null); // "starting" | "stopping" | null
    const [browserGpsState, setBrowserGpsState] = useState(() =>
        typeof navigator !== "undefined" && "geolocation" in navigator
            ? "ready"
            : "unsupported"
    ); // "ready" | "unsupported" | "requesting" | "receiving" | "denied" | "unavailable" | "timeout"
    const [backendSharingState, setBackendSharingState] = useState("inactive"); // "inactive" | "starting" | "active" | "stopping" | "sync_needed" | "error"
    const [gpsStatusText, setGpsStatusText] = useState("Location sharing off");
    const [gpsError, setGpsError] = useState("");
    const [selectedMapUserId, setSelectedMapUserId] = useState(null);
    const watchIdRef = useRef(null);
    const lastSentAtRef = useRef(0);
    const gpsIntentRef = useRef(false);
    const backendSharingRef = useRef(false);
    const startPromiseRef = useRef(null);
    const stopPromiseRef = useRef(null);
    const updatingLocationRef = useRef(false);
    const tripDestinationRef = useRef("");

    // SOS & Session Notifications state
    const [sosAlerts, setSosAlerts] = useState([]);
    const [sosLoading, setSosLoading] = useState(false);
    const [sosError, setSosError] = useState("");
    const [sosModalOpen, setSosModalOpen] = useState(false);
    const [sosLocationNote, setSosLocationNote] = useState("");
    const [sendingSos, setSendingSos] = useState(false);
    const [sosModalError, setSosModalError] = useState("");
    const [sessionEvents, setSessionEvents] = useState([]);

    // Group Chat state
    const [chatMessages, setChatMessages] = useState([]);
    const [chatPage, setChatPage] = useState(0);
    const [chatTotalElements, setChatTotalElements] = useState(0);
    const [chatTotalPages, setChatTotalPages] = useState(0);
    const [chatLoading, setChatLoading] = useState(false);
    const [chatLoadingOlder, setChatLoadingOlder] = useState(false);
    const [chatError, setChatError] = useState("");

    // Shared Gallery state
    const [galleryPhotos, setGalleryPhotos] = useState([]);
    const [galleryPage, setGalleryPage] = useState(0);
    const [galleryTotalElements, setGalleryTotalElements] = useState(0);
    const [galleryLoading, setGalleryLoading] = useState(false);
    const [galleryLoadingMore, setGalleryLoadingMore] = useState(false);
    const [galleryError, setGalleryError] = useState("");

    // Trip Admin Join Request actions
    const [processingRequestId, setProcessingRequestId] = useState(null);
    const [rejectConfirmReq, setRejectConfirmReq] = useState(null);

    // Expenses & Settlements state
    const [expenseMembers, setExpenseMembers] = useState([]);
    const [expensesList, setExpensesList] = useState([]);
    const [expenseSummaryMe, setExpenseSummaryMe] = useState(null);
    const [expenseAnalytics, setExpenseAnalytics] = useState(null);
    const [expenseBalances, setExpenseBalances] = useState(null);
    const [settlementsList, setSettlementsList] = useState([]);
    const [expensesLoading, setExpensesLoading] = useState(false);
    const [expensesError, setExpensesError] = useState("");

    const isPlatformAdmin =
        localStorage.getItem("globalRole") === "PLATFORM_ADMIN";

    const currentUserEmail = useMemo(() => {
        try {
            const raw = localStorage.getItem("authUser");
            return raw ? JSON.parse(raw)?.email || "" : "";
        } catch {
            return "";
        }
    }, []);

    const storedAuthUserId = useMemo(() => {
        try {
            const raw = localStorage.getItem("authUser");
            return raw ? JSON.parse(raw)?.userId ?? null : null;
        } catch {
            return null;
        }
    }, []);

    const currentUserId =
        membership?.userId ?? expenseSummaryMe?.userId ?? storedAuthUserId ?? null;

    const isTripAdmin = useMemo(() => {
        if (isPlatformAdmin) return true;
        const role = (
            membership?.tripRole ||
            dashboardMeta?.userRole ||
            ""
        ).toUpperCase();
        return role === "ADMIN";
    }, [isPlatformAdmin, membership, dashboardMeta]);

    const pushSessionEvent = useCallback((type, text) => {
        setSessionEvents((prev) => [
            {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                type,
                text,
                time: new Date().toISOString(),
            },
            ...prev.slice(0, 14),
        ]);
    }, []);

    useEffect(() => {
        tripDestinationRef.current = trip?.destination || "";
    }, [trip?.destination]);

    const clearGeolocationWatch = useCallback(() => {
        if (
            watchIdRef.current !== null &&
            typeof navigator !== "undefined" &&
            navigator.geolocation
        ) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
    }, []);

    const ensureBackendSharing = useCallback(
        (targetTripId) => {
            if (!targetTripId) {
                return Promise.reject(new Error("Missing expedition ID."));
            }
            if (backendSharingRef.current) {
                return Promise.resolve();
            }
            if (startPromiseRef.current) {
                return startPromiseRef.current;
            }

            setBackendSharingState("starting");
            const promise = startSharing(targetTripId)
                .then(() => {
                    backendSharingRef.current = true;
                    setBackendSharingState("active");
                })
                .catch((err) => {
                    backendSharingRef.current = false;
                    if (err?.response?.status === 401) {
                        localStorage.removeItem("token");
                        navigate("/login", { replace: true });
                    } else {
                        setBackendSharingState("error");
                    }
                    throw err;
                })
                .finally(() => {
                    startPromiseRef.current = null;
                });

            startPromiseRef.current = promise;
            return promise;
        },
        [navigate]
    );

    const stopGpsSharing = useCallback(
        ({ targetTripId = resolvedTripId, permissionDeniedMessage = "" } = {}) => {
            // Stop browser geolocation watcher immediately
            gpsIntentRef.current = false;
            clearGeolocationWatch();

            if (!permissionDeniedMessage && typeof navigator !== "undefined") {
                setBrowserGpsState(
                    "geolocation" in navigator ? "ready" : "unsupported"
                );
            }

            if (!targetTripId) {
                backendSharingRef.current = false;
                setBackendSharingState("inactive");
                setGpsSharing(false);
                setGpsStatusText("Location sharing off");
                return Promise.resolve();
            }

            if (stopPromiseRef.current) {
                return stopPromiseRef.current;
            }

            setGpsTransitioning("stopping");
            setBackendSharingState("stopping");
            setGpsStatusText("Stopping sharing session...");

            const promise = stopSharing(targetTripId)
                .then(() => {
                    backendSharingRef.current = false;
                    setBackendSharingState("inactive");
                    setGpsSharing(false);
                    setGpsStatusText("Location sharing off");
                    setGpsError(permissionDeniedMessage || "");
                    if (!permissionDeniedMessage) {
                        pushSessionEvent("gps", "Stopped live GPS sharing.");
                    }
                    fetchCurrentLocations(targetTripId)
                        .then((locs) => setLiveLocations(locs))
                        .catch(() => {});
                })
                .catch((err) => {
                    if (err?.response?.status === 401) {
                        localStorage.removeItem("token");
                        navigate("/login", { replace: true });
                        return;
                    }
                    setBackendSharingState("error");
                    setGpsStatusText(
                        "Browser GPS stopped — server stop confirmation failed"
                    );
                    setGpsError(
                        extractApiErrorMessage(
                            err,
                            "Unable to stop location sharing on the server. Click Stop Sharing to retry."
                        )
                    );
                })
                .finally(() => {
                    stopPromiseRef.current = null;
                    setGpsTransitioning(null);
                });

            stopPromiseRef.current = promise;
            return promise;
        },
        [resolvedTripId, clearGeolocationWatch, navigate, pushSessionEvent]
    );

    // Cleanup geolocation watcher on unmount
    useEffect(() => {
        return () => {
            gpsIntentRef.current = false;
            backendSharingRef.current = false;
            clearGeolocationWatch();
        };
    }, [clearGeolocationWatch]);

    // Auto-dismiss toast
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(t);
    }, [toast]);

    const loadSosWorkspace = useCallback(
        async (tripIdToLoad = resolvedTripId) => {
            if (!tripIdToLoad) return;
            setSosLoading(true);
            setSosError("");
            try {
                const list = await fetchTripSosHistory(tripIdToLoad);
                setSosAlerts(list);
            } catch (err) {
                if (err?.response?.status === 401) {
                    localStorage.removeItem("token");
                    navigate("/login", { replace: true });
                    return;
                }
                setSosError(
                    extractApiErrorMessage(err, "Unable to load SOS alerts.")
                );
            } finally {
                setSosLoading(false);
            }
        },
        [resolvedTripId, navigate]
    );

    const loadChatWorkspace = useCallback(
        async (tripIdToLoad = resolvedTripId) => {
            if (!tripIdToLoad) return;
            setChatLoading(true);
            setChatError("");
            try {
                const data = await fetchTripChatHistory(tripIdToLoad, 0, 50);
                setChatMessages(data.messages);
                setChatPage(data.page);
                setChatTotalElements(data.totalElements);
                setChatTotalPages(data.totalPages);
            } catch (err) {
                if (err?.response?.status === 401) {
                    localStorage.removeItem("token");
                    navigate("/login", { replace: true });
                    return;
                }
                setChatError(
                    extractApiErrorMessage(err, "Unable to load group chat messages.")
                );
            } finally {
                setChatLoading(false);
            }
        },
        [resolvedTripId, navigate]
    );

    const handleLoadOlderChat = useCallback(async () => {
        if (!resolvedTripId || chatLoadingOlder || chatPage + 1 >= chatTotalPages) {
            return;
        }
        setChatLoadingOlder(true);
        try {
            const nextData = await fetchTripChatHistory(
                resolvedTripId,
                chatPage + 1,
                50
            );
            setChatMessages((prev) => {
                const seen = new Set(prev.map((m) => String(m.id)));
                const appended = nextData.messages.filter(
                    (m) => !seen.has(String(m.id))
                );
                return [...prev, ...appended];
            });
            setChatPage(nextData.page);
            setChatTotalElements(nextData.totalElements);
            setChatTotalPages(nextData.totalPages);
        } catch (err) {
            setChatError(
                extractApiErrorMessage(err, "Unable to load earlier messages.")
            );
        } finally {
            setChatLoadingOlder(false);
        }
    }, [resolvedTripId, chatLoadingOlder, chatPage, chatTotalPages]);

    const loadGalleryWorkspace = useCallback(
        async (tripIdToLoad = resolvedTripId) => {
            if (!tripIdToLoad) return;
            setGalleryLoading(true);
            setGalleryError("");
            try {
                const data = await fetchTripGallery(tripIdToLoad, 0, 24);
                setGalleryPhotos(data.photos);
                setGalleryPage(data.page);
                setGalleryTotalElements(data.totalElements);
            } catch (err) {
                if (err?.response?.status === 401) {
                    localStorage.removeItem("token");
                    navigate("/login", { replace: true });
                    return;
                }
                setGalleryError(
                    extractApiErrorMessage(err, "Unable to load trip gallery photos.")
                );
            } finally {
                setGalleryLoading(false);
            }
        },
        [resolvedTripId, navigate]
    );

    const handleLoadMoreGallery = useCallback(async () => {
        if (
            !resolvedTripId ||
            galleryLoadingMore ||
            galleryPhotos.length >= galleryTotalElements
        ) {
            return;
        }
        setGalleryLoadingMore(true);
        try {
            const next = await fetchTripGallery(
                resolvedTripId,
                galleryPage + 1,
                24
            );
            setGalleryPhotos((prev) => {
                const seen = new Set(prev.map((p) => String(p.id)));
                const appended = next.photos.filter(
                    (p) => !seen.has(String(p.id))
                );
                return [...prev, ...appended];
            });
            setGalleryPage(next.page);
            setGalleryTotalElements(next.totalElements);
        } catch (err) {
            setGalleryError(
                extractApiErrorMessage(err, "Unable to load more photos.")
            );
        } finally {
            setGalleryLoadingMore(false);
        }
    }, [
        resolvedTripId,
        galleryLoadingMore,
        galleryPhotos.length,
        galleryTotalElements,
        galleryPage,
    ]);

    const loadExpenseWorkspace = useCallback(
        async (tripIdToLoad = resolvedTripId) => {
            if (!tripIdToLoad) return;
            setExpensesLoading(true);
            setExpensesError("");
            try {
                const [
                    membersRes,
                    expensesRes,
                    summaryRes,
                    analyticsRes,
                    balancesRes,
                    settlementsRes,
                ] = await Promise.allSettled([
                    fetchExpenseMembers(tripIdToLoad),
                    fetchTripExpenses(tripIdToLoad),
                    fetchMyExpenseSummary(tripIdToLoad),
                    fetchTripExpenseAnalytics(tripIdToLoad),
                    fetchTripBalances(tripIdToLoad),
                    fetchTripSettlements(tripIdToLoad),
                ]);

                const allResults = [
                    membersRes,
                    expensesRes,
                    summaryRes,
                    analyticsRes,
                    balancesRes,
                    settlementsRes,
                ];
                const unauth = allResults.find(
                    (r) =>
                        r.status === "rejected" &&
                        r.reason?.response?.status === 401
                );
                if (unauth) {
                    localStorage.removeItem("token");
                    navigate("/login", { replace: true });
                    return;
                }

                if (membersRes.status === "fulfilled") {
                    setExpenseMembers(membersRes.value);
                }
                if (expensesRes.status === "fulfilled") {
                    setExpensesList(expensesRes.value);
                }
                if (summaryRes.status === "fulfilled") {
                    setExpenseSummaryMe(summaryRes.value);
                }
                if (analyticsRes.status === "fulfilled") {
                    setExpenseAnalytics(analyticsRes.value);
                }
                if (balancesRes.status === "fulfilled") {
                    setExpenseBalances(balancesRes.value);
                }
                if (settlementsRes.status === "fulfilled") {
                    setSettlementsList(settlementsRes.value);
                }

                const firstFailure = allResults.find(
                    (r) => r.status === "rejected"
                );
                if (firstFailure) {
                    setExpensesError(
                        extractApiErrorMessage(
                            firstFailure.reason,
                            "Some expense data could not be loaded."
                        )
                    );
                }
            } finally {
                setExpensesLoading(false);
            }
        },
        [resolvedTripId, navigate]
    );

    const loadWorkspaceData = useCallback(async () => {
        setLoading(true);
        setError("");
        setAccessDenied(false);

        try {
            let targetId = routeTripId;
            let initialDash = null;

            if (!targetId) {
                try {
                    initialDash = await fetchDashboard();
                    targetId = initialDash?.tripId
                        ? String(initialDash.tripId)
                        : null;
                } catch (dashErr) {
                    if (dashErr?.response?.status === 401) {
                        localStorage.removeItem("token");
                        navigate("/login", { replace: true });
                        return;
                    }
                    throw new Error(
                        extractApiErrorMessage(
                            dashErr,
                            "No active trip found. Open an approved expedition from My Trips."
                        ),
                        { cause: dashErr }
                    );
                }
            }

            if (!targetId) {
                throw new Error(
                    "Unable to determine which expedition workspace to open."
                );
            }

            setResolvedTripId(String(targetId));

            const [
                tripRes,
                membershipRes,
                membersRes,
                itinRes,
                locsRes,
                dashRes,
                progressRes,
            ] = await Promise.allSettled([
                fetchTripDetails(targetId),
                fetchTripMembership(targetId),
                fetchTripMembers(targetId),
                fetchTripItinerary(targetId),
                fetchCurrentLocations(targetId),
                initialDash
                    ? Promise.resolve(initialDash)
                    : fetchDashboard(targetId),
                fetchExpeditionProgress(targetId),
            ]);

            const allResults = [
                tripRes,
                membershipRes,
                membersRes,
                locsRes,
                dashRes,
                progressRes,
            ];
            const unauth = allResults.find(
                (r) => r.status === "rejected" && r.reason?.response?.status === 401
            );
            if (unauth) {
                localStorage.removeItem("token");
                navigate("/login", { replace: true });
                return;
            }

            const forbidden = [membersRes, locsRes, dashRes, progressRes].find(
                (r) => r.status === "rejected" && r.reason?.response?.status === 403
            );
            const membershipData =
                membershipRes.status === "fulfilled" ? membershipRes.value : null;

            if (
                forbidden ||
                (!isPlatformAdmin &&
                    membershipData &&
                    (membershipData.membershipStatus || "").toUpperCase() !==
                        "APPROVED")
            ) {
                setMembership(membershipData);
                setTrip(tripRes.status === "fulfilled" ? tripRes.value : null);
                setAccessDenied(true);
                return;
            }

            if (tripRes.status === "rejected" && dashRes.status === "rejected") {
                throw tripRes.reason;
            }

            const dashValue =
                dashRes.status === "fulfilled" ? dashRes.value : null;
            const tripValue =
                tripRes.status === "fulfilled"
                    ? tripRes.value
                    : dashValue
                    ? {
                          id: dashValue.tripId,
                          title: dashValue.title,
                          destination: dashValue.destination,
                          status: dashValue.status,
                          coverImage: dashValue.coverImage,
                          description: "",
                          startDate: null,
                          endDate: null,
                      }
                    : null;

            setTrip(tripValue);
            setDashboardMeta(dashValue);
            setProgressMeta(
                progressRes.status === "fulfilled" ? progressRes.value : null
            );
            setMembership(membershipData);
            setMembers(membersRes.status === "fulfilled" ? membersRes.value : []);
            setItinerary(itinRes.status === "fulfilled" ? itinRes.value : []);
            setLiveLocations(locsRes.status === "fulfilled" ? locsRes.value : []);

            const userIsAdmin =
                isPlatformAdmin ||
                (
                    membershipData?.tripRole ||
                    dashValue?.userRole ||
                    ""
                ).toUpperCase() === "ADMIN";

            if (userIsAdmin) {
                fetchPendingTripJoinRequests(targetId)
                    .then((reqs) => setPendingJoinRequests(reqs))
                    .catch(() => setPendingJoinRequests([]));
            } else {
                setPendingJoinRequests([]);
            }

            loadExpenseWorkspace(targetId);
            loadSosWorkspace(targetId);
            loadChatWorkspace(targetId);
            loadGalleryWorkspace(targetId);
        } catch (err) {
            setError(
                extractApiErrorMessage(
                    err,
                    "Unable to open this expedition workspace right now."
                )
            );
        } finally {
            setLoading(false);
        }
    }, [
        routeTripId,
        isPlatformAdmin,
        navigate,
        loadExpenseWorkspace,
        loadSosWorkspace,
        loadChatWorkspace,
        loadGalleryWorkspace,
    ]);

    useEffect(() => {
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) {
                loadWorkspaceData();
            }
        });
        return () => {
            cancelled = true;
        };
    }, [loadWorkspaceData]);

    const beginGeolocationWatch = useCallback(
        (targetTripId) => {
            if (typeof navigator === "undefined" || !navigator.geolocation) {
                setBrowserGpsState("unsupported");
                setGpsError(
                    "Geolocation is not supported by your current browser."
                );
                return false;
            }
            // Prevent duplicate geolocation watchers
            if (watchIdRef.current !== null) {
                return true;
            }

            setBrowserGpsState("requesting");

            const watchId = navigator.geolocation.watchPosition(
                async (position) => {
                    if (!gpsIntentRef.current) return;

                    setBrowserGpsState("receiving");

                    const now = Date.now();
                    // Avoid flooding backend if OS emits rapid bursts
                    if (now - lastSentAtRef.current < 4000) return;

                    // Do not send updates unless backend sharing session is confirmed active
                    if (!backendSharingRef.current || updatingLocationRef.current) {
                        return;
                    }

                    lastSentAtRef.current = now;
                    updatingLocationRef.current = true;

                    const { latitude, longitude, speed, heading } = position.coords;

                    try {
                        const updated = await updateLocation(targetTripId, {
                            latitude,
                            longitude,
                            speed:
                                typeof speed === "number" && !Number.isNaN(speed)
                                    ? Number((speed * 3.6).toFixed(1))
                                    : null,
                            heading:
                                typeof heading === "number" && !Number.isNaN(heading)
                                    ? Math.round(heading)
                                    : null,
                            locationName:
                                tripDestinationRef.current || "Live GPS",
                        });
                        if (gpsIntentRef.current) {
                            setGpsStatusText(
                                `Sharing live (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
                            );
                        }
                        if (updated?.userId) {
                            setLiveLocations((prev) => [
                                updated,
                                ...prev.filter(
                                    (loc) =>
                                        String(loc.userId) !== String(updated.userId)
                                ),
                            ]);
                        }
                        setGpsError("");
                    } catch (err) {
                        const httpStatus = err?.response?.status;
                        if (httpStatus === 401) {
                            localStorage.removeItem("token");
                            navigate("/login", { replace: true });
                            return;
                        }
                        if (httpStatus === 409) {
                            backendSharingRef.current = false;
                            setBackendSharingState("sync_needed");
                            setGpsStatusText(
                                "Backend sharing paused — re-establishing session..."
                            );
                            setGpsError(
                                extractApiErrorMessage(
                                    err,
                                    "Start location sharing before sending updates."
                                )
                            );
                            if (gpsIntentRef.current) {
                                ensureBackendSharing(targetTripId)
                                    .then(() => {
                                        setGpsError("");
                                        setGpsStatusText(
                                            "Backend sharing active — waiting for next GPS update..."
                                        );
                                    })
                                    .catch((reErr) => {
                                        setGpsError(
                                            extractApiErrorMessage(
                                                reErr,
                                                "Unable to re-establish backend location sharing."
                                            )
                                        );
                                    });
                            }
                        } else {
                            setGpsStatusText(
                                "Browser GPS active — awaiting server confirmation"
                            );
                            setGpsError(
                                extractApiErrorMessage(
                                    err,
                                    "Unable to send GPS update to the server."
                                )
                            );
                        }
                    } finally {
                        updatingLocationRef.current = false;
                    }
                },
                (geoErr) => {
                    if (geoErr.code === geoErr.PERMISSION_DENIED) {
                        setBrowserGpsState("denied");
                        stopGpsSharing({
                            targetTripId,
                            permissionDeniedMessage:
                                "Location permission was denied. Enable browser location access to share live GPS.",
                        });
                    } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
                        setBrowserGpsState("unavailable");
                        setGpsError(
                            "GPS position is currently unavailable on this device."
                        );
                    } else if (geoErr.code === geoErr.TIMEOUT) {
                        setBrowserGpsState("timeout");
                        setGpsError("GPS signal request timed out. Retrying...");
                    } else {
                        setBrowserGpsState("unavailable");
                        setGpsError("Unable to retrieve GPS coordinates.");
                    }
                },
                {
                    enableHighAccuracy: true,
                    timeout: 12000,
                    maximumAge: 5000,
                }
            );

            watchIdRef.current = watchId;
            return true;
        },
        [ensureBackendSharing, navigate, stopGpsSharing]
    );

    const connectRealtime = useCallback(
        (targetTripId) => {
            if (!targetTripId) return;
            connectWebSocket({
                tripId: targetTripId,
                onStatusChange: (status, errMsg) => {
                    setWsStatus(status);
                    setWsError(errMsg || "");
                    if (status === "reconnecting" || status === "error") {
                        // Backend disconnect handler marks online = false when WS drops
                        backendSharingRef.current = false;
                        setBackendSharingState((prev) => {
                            if (prev === "stopping" || prev === "inactive") {
                                return prev;
                            }
                            return gpsIntentRef.current ? "sync_needed" : "inactive";
                        });
                        if (gpsIntentRef.current) {
                            setGpsStatusText(
                                "WebSocket disconnected — sharing will resume on reconnect"
                            );
                        }
                    }
                },
                onConnected: ({ tripId: connectedTripId, isReconnect }) => {
                    if (gpsIntentRef.current) {
                        ensureBackendSharing(connectedTripId)
                            .then(() => {
                                beginGeolocationWatch(connectedTripId);
                                setGpsError("");
                                setGpsStatusText(
                                    "Backend sharing re-established — sending next GPS update..."
                                );
                                if (isReconnect) {
                                    pushSessionEvent(
                                        "gps",
                                        "WebSocket reconnected and backend sharing resumed."
                                    );
                                }
                                return fetchCurrentLocations(connectedTripId)
                                    .then((locs) => setLiveLocations(locs))
                                    .catch(() => {});
                            })
                            .catch((err) => {
                                setGpsError(
                                    extractApiErrorMessage(
                                        err,
                                        "WebSocket reconnected, but server sharing could not be restarted."
                                    )
                                );
                            });
                    } else if (isReconnect) {
                        fetchCurrentLocations(connectedTripId)
                            .then((locs) => setLiveLocations(locs))
                            .catch(() => {});
                    }
                },
                onLocationReceived: (received) => {
                    if (!received?.userId) return;
                    setLiveLocations((prev) => {
                        const filtered = prev.filter(
                            (loc) => String(loc.userId) !== String(received.userId)
                        );
                        return [received, ...filtered];
                    });
                    pushSessionEvent(
                        "gps",
                        `${received.name || "Member"} updated live GPS position.`
                    );
                },
                onSosReceived: (broadcast) => {
                    loadSosWorkspace(targetTripId);
                    setToast({
                        type: "error",
                        message: `SOS Alert from ${broadcast.user || "Expedition Member"} at ${
                            broadcast.locationName || "GPS location"
                        }`,
                    });
                    pushSessionEvent(
                        "sos",
                        `Emergency SOS triggered by ${broadcast.user || "a member"} (${
                            broadcast.locationName || "coordinates attached"
                        }).`
                    );
                },
                onChatReceived: (incomingMsg) => {
                    if (!incomingMsg?.id) return;
                    setChatMessages((prev) => {
                        if (prev.some((m) => String(m.id) === String(incomingMsg.id))) {
                            return prev;
                        }
                        setChatTotalElements((count) => count + 1);
                        return [...prev, incomingMsg];
                    });
                },
            });
        },
        [beginGeolocationWatch, ensureBackendSharing, pushSessionEvent, loadSosWorkspace]
    );

    useEffect(() => {
        if (loading || accessDenied || error || !resolvedTripId) return;
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) {
                connectRealtime(resolvedTripId);
            }
        });
        return () => {
            cancelled = true;
            disconnectWebSocket();
        };
    }, [loading, accessDenied, error, resolvedTripId, connectRealtime]);

    const startGpsSharing = async () => {
        if (!resolvedTripId || gpsTransitioning || startPromiseRef.current) {
            return;
        }
        setGpsError("");

        if (typeof navigator === "undefined" || !navigator.geolocation) {
            setBrowserGpsState("unsupported");
            setGpsError("Geolocation is not supported by your current browser.");
            return;
        }

        setGpsTransitioning("starting");
        setGpsStatusText("Enabling backend sharing session...");

        try {
            await ensureBackendSharing(resolvedTripId);
            gpsIntentRef.current = true;
            lastSentAtRef.current = 0;
            setGpsSharing(true);
            setGpsStatusText("Waiting for GPS signal...");
            pushSessionEvent("gps", "Started live GPS sharing.");
            beginGeolocationWatch(resolvedTripId);
        } catch (err) {
            gpsIntentRef.current = false;
            backendSharingRef.current = false;
            setGpsSharing(false);
            setGpsStatusText("Location sharing off");
            setGpsError(
                extractApiErrorMessage(
                    err,
                    "Unable to start location sharing with the server."
                )
            );
        } finally {
            setGpsTransitioning(null);
        }
    };

    const handleToggleGps = () => {
        if (gpsTransitioning) return;
        if (gpsSharing) {
            stopGpsSharing();
        } else {
            startGpsSharing();
        }
    };

    const openSosModal = () => {
        setSosModalError("");
        setSosLocationNote(
            dashboardMeta?.currentLocation &&
                dashboardMeta.currentLocation !== "Location not available"
                ? dashboardMeta.currentLocation
                : trip?.destination || ""
        );
        setSosModalOpen(true);
    };

    const getCurrentCoordsForSos = () =>
        new Promise((resolve, reject) => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (pos) =>
                        resolve({
                            latitude: pos.coords.latitude,
                            longitude: pos.coords.longitude,
                        }),
                    () => {
                        const myLoc = liveLocations.find(
                            (l) =>
                                String(l.userId) === String(membership?.userId) &&
                                Number.isFinite(Number(l.latitude)) &&
                                Number.isFinite(Number(l.longitude))
                        );
                        if (myLoc) {
                            resolve({
                                latitude: Number(myLoc.latitude),
                                longitude: Number(myLoc.longitude),
                            });
                        } else {
                            reject(
                                new Error(
                                    "GPS coordinates are unavailable. Please allow location access or start GPS sharing first."
                                )
                            );
                        }
                    },
                    { enableHighAccuracy: true, timeout: 8000 }
                );
            } else {
                reject(
                    new Error("Geolocation is not supported by your browser.")
                );
            }
        });

    const handleConfirmSos = async (e) => {
        e.preventDefault();
        if (!resolvedTripId) return;
        setSendingSos(true);
        setSosModalError("");

        try {
            const coords = await getCurrentCoordsForSos();
            const label = sosLocationNote.trim() || trip?.destination || "Emergency SOS";
            await sendTripSos({
                tripId: resolvedTripId,
                latitude: coords.latitude,
                longitude: coords.longitude,
                locationName: label,
            });
            setSosModalOpen(false);
            loadSosWorkspace(resolvedTripId);
            setToast({
                type: "success",
                message: "Emergency SOS alert sent to your expedition crew.",
            });
            pushSessionEvent(
                "sos",
                `You sent an emergency SOS alert (${label}).`
            );
        } catch (err) {
            setSosModalError(
                err instanceof Error && !err.response
                    ? err.message
                    : extractApiErrorMessage(err, "Failed to send SOS alert.")
            );
        } finally {
            setSendingSos(false);
        }
    };

    const handleApproveMemberRequest = async (req) => {
        if (processingRequestId !== null) return;
        setProcessingRequestId(req.membershipId);
        try {
            await approveTripJoinRequest(req.membershipId);
            setPendingJoinRequests((prev) =>
                prev.filter((r) => r.membershipId !== req.membershipId)
            );
            const updatedMembers = await fetchTripMembers(resolvedTripId);
            setMembers(updatedMembers);
            setToast({
                type: "success",
                message: `${req.name} approved and added to the expedition roster.`,
            });
            pushSessionEvent("member", `Approved ${req.name} to join this expedition.`);
        } catch (err) {
            setToast({
                type: "error",
                message: extractApiErrorMessage(err, "Failed to approve request."),
            });
        } finally {
            setProcessingRequestId(null);
        }
    };

    const handleRejectMemberRequest = async (req) => {
        if (processingRequestId !== null) return;
        setProcessingRequestId(req.membershipId);
        try {
            await rejectTripJoinRequest(req.membershipId);
            setPendingJoinRequests((prev) =>
                prev.filter((r) => r.membershipId !== req.membershipId)
            );
            setRejectConfirmReq(null);
            setToast({
                type: "success",
                message: `Rejected ${req.name}'s join request.`,
            });
        } catch (err) {
            setRejectConfirmReq(null);
            setToast({
                type: "error",
                message: extractApiErrorMessage(err, "Failed to reject request."),
            });
        } finally {
            setProcessingRequestId(null);
        }
    };

    // Derived metrics strictly from backend responses
    const locationsByUserId = useMemo(
        () => new Map(liveLocations.map((loc) => [String(loc.userId), loc])),
        [liveLocations]
    );

    const sharingStats = useMemo(() => {
        let liveCount = 0;
        let staleCount = 0;
        liveLocations.forEach((loc) => {
            const f = getLocationFreshness(loc);
            if (f.key === "LIVE") liveCount += 1;
            else if (f.key === "STALE") staleCount += 1;
        });
        return {
            totalWithCoords: liveLocations.length,
            liveCount,
            staleCount,
        };
    }, [liveLocations]);

    const sortedItinerary = useMemo(
        () =>
            [...itinerary].sort(
                (a, b) => Number(a.dayNumber || 0) - Number(b.dayNumber || 0)
            ),
        [itinerary]
    );

    const upcomingActivity = useMemo(() => {
        if (dashboardMeta?.nextTitle) {
            return {
                dayNumber: dashboardMeta.nextDay,
                title: dashboardMeta.nextTitle,
                location: dashboardMeta.nextLocation,
            };
        }
        return sortedItinerary[0] || null;
    }, [dashboardMeta, sortedItinerary]);

    const currentDayNumber =
        progressMeta?.currentDay ?? dashboardMeta?.currentDay ?? null;
    const totalDaysCount =
        progressMeta?.totalDays ??
        dashboardMeta?.totalDays ??
        (sortedItinerary.length > 0 ? sortedItinerary.length : null);
    const progressPercent =
        progressMeta?.progress ?? dashboardMeta?.progress ?? null;

    const tripHeroImage = getTripCoverImage(trip, { enforceVisibilityRules: false });

    if (loading) {
        return (
            <div className="ts-ws-page">
                <div className="ts-ws-loading-shell">
                    <div className="ts-skeleton" style={{ height: 64 }} />
                    <div className="ts-skeleton" style={{ height: 220, borderRadius: 20 }} />
                    <div className="ts-ws-loading-grid">
                        <div className="ts-skeleton" style={{ height: 120 }} />
                        <div className="ts-skeleton" style={{ height: 120 }} />
                        <div className="ts-skeleton" style={{ height: 120 }} />
                        <div className="ts-skeleton" style={{ height: 120 }} />
                    </div>
                </div>
            </div>
        );
    }

    if (accessDenied) {
        return (
            <div className="ts-ws-page">
                <div className="ts-ws-guard-wrap">
                    <div className="ts-state-box is-error" style={{ maxWidth: 520 }}>
                        <LuLock size={32} />
                        <h2>Private Expedition Workspace Locked</h2>
                        <p>
                            Only approved members of{" "}
                            <strong>{trip?.title || "this expedition"}</strong> can access
                            its live GPS map, squad roster, and SOS tools.
                        </p>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={() => navigate("/my-trips")}
                            >
                                View My Trips
                            </button>
                            {resolvedTripId && (
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    onClick={() => navigate(`/trips/${resolvedTripId}`)}
                                >
                                    View Public Details
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !trip) {
        return (
            <div className="ts-ws-page">
                <div className="ts-ws-guard-wrap">
                    <div className="ts-state-box is-error" style={{ maxWidth: 520 }}>
                        <LuCircleAlert size={32} />
                        <h2>Could not open expedition workspace</h2>
                        <p>{error || "Trip details were not found."}</p>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary ts-btn--sm"
                                onClick={loadWorkspaceData}
                            >
                                <LuRefreshCw size={14} />
                                <span>Retry</span>
                            </button>
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                onClick={() => navigate("/my-trips")}
                            >
                                Back to My Trips
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="ts-ws-page">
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
                        aria-label="Dismiss notification"
                    >
                        <LuX size={15} />
                    </button>
                </div>
            )}

            {/* Dedicated Trip Workspace Top Bar (separate from global TripSync Navbar) */}
            <header className="ts-ws-topbar">
                <div className="ts-ws-topbar-inner">
                    <div className="ts-ws-topbar-left">
                        <button
                            type="button"
                            className="ts-ws-back-btn"
                            onClick={() => navigate("/my-trips")}
                        >
                            <LuArrowLeft size={16} />
                            <span>My Trips</span>
                        </button>

                        <div className="ts-ws-brand-divider" />

                        <div className="ts-ws-top-title">
                            <span className="ts-ws-brand-chip">
                                <LuMountain size={14} />
                                <span>Trip Workspace</span>
                            </span>
                            <strong>{trip.title}</strong>
                        </div>
                    </div>

                    <div className="ts-ws-topbar-right">
                        <span
                            className={`ts-ws-role-chip ${
                                isTripAdmin ? "is-admin" : ""
                            }`}
                        >
                            <LuShieldCheck size={14} />
                            <span>
                                {isPlatformAdmin && !membership
                                    ? "PLATFORM_ADMIN"
                                    : (membership?.tripRole ||
                                          dashboardMeta?.userRole ||
                                          "TRAVELLER")}
                            </span>
                        </span>

                        <span
                            className={`ts-ws-conn-pill is-${wsStatus}`}
                            title={wsError || `Realtime connection: ${wsStatus}`}
                        >
                            {wsStatus === "connected" ? (
                                <LuWifi size={14} />
                            ) : (
                                <LuWifiOff size={14} />
                            )}
                            <span>
                                {wsStatus === "connected"
                                    ? "Realtime Live"
                                    : wsStatus === "connecting"
                                    ? "Connecting..."
                                    : "Reconnecting"}
                            </span>
                        </span>

                        <button
                            type="button"
                            className={`ts-btn ts-btn--sm ${
                                gpsSharing ? "ts-btn--teal" : "ts-btn--secondary"
                            }`}
                            disabled={Boolean(gpsTransitioning)}
                            onClick={handleToggleGps}
                        >
                            <LuRadio size={14} />
                            <span>
                                {gpsTransitioning === "starting"
                                    ? "Starting..."
                                    : gpsTransitioning === "stopping"
                                    ? "Stopping..."
                                    : gpsSharing
                                    ? "GPS Sharing On"
                                    : "Share GPS"}
                            </span>
                        </button>

                        <button
                            type="button"
                            className="ts-ws-sos-btn"
                            onClick={openSosModal}
                        >
                            <LuShieldAlert size={15} />
                            <span>SOS</span>
                        </button>
                    </div>
                </div>
            </header>

            <div className="ts-ws-container">
                {/* Expedition Destination Hero Header */}
                <section className="ts-ws-hero">
                    <ExpeditionImage
                        src={tripHeroImage}
                        alt={trip.title}
                        className="ts-ws-hero-bg"
                    />
                    <div className="ts-ws-hero-scrim" />

                    <div className="ts-ws-hero-content">
                        <div className="ts-ws-hero-badges">
                            <TripStatusBadge status={trip.status} />
                            <UpcomingTimingBadge
                                status={trip.status}
                                startDate={trip.startDate || trip.start_date}
                            />
                        </div>

                        <h1>{trip.title}</h1>

                        <div className="ts-ws-hero-meta">
                            <span>
                                <LuMapPin size={15} />
                                {trip.destination}
                            </span>
                            {(trip.startDate || trip.endDate) && (
                                <span>
                                    <LuCalendar size={15} />
                                    {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                                </span>
                            )}
                            <span>
                                <LuUsers size={15} />
                                {members.length} Approved{" "}
                                {members.length === 1 ? "Member" : "Members"}
                            </span>
                        </div>

                        {progressPercent !== null && (
                            <div className="ts-ws-progress-wrap">
                                <div className="ts-ws-progress-labels">
                                    <span>
                                        {currentDayNumber && totalDaysCount
                                            ? `Day ${currentDayNumber} of ${totalDaysCount}`
                                            : "Expedition Progress"}
                                    </span>
                                    <strong>{progressPercent}%</strong>
                                </div>
                                <div className="ts-ws-progress-track">
                                    <div
                                        className="ts-ws-progress-fill"
                                        style={{
                                            width: `${Math.min(
                                                100,
                                                Math.max(0, Number(progressPercent))
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* Workspace Shell: Sidebar/Tabs + Main Panel */}
                <div className="ts-ws-body">
                    <aside className="ts-ws-sidebar" aria-label="Trip sections">
                        <nav className="ts-ws-nav">
                            {WORKSPACE_TABS.map(({ id, label, Icon }) => {
                                const pendingExpenseConfirmCount = (
                                    expenseBalances?.pendingSettlements || []
                                ).filter(
                                    (s) =>
                                        currentUserId &&
                                        String(s.receiver?.userId) ===
                                            String(currentUserId)
                                ).length;
                                const activeSosCount = sosAlerts.filter(
                                    (a) => (a.status || "ACTIVE").toUpperCase() === "ACTIVE"
                                ).length;
                                const badgeCount =
                                    id === "sos"
                                        ? activeSosCount
                                        : id === "members" && isTripAdmin
                                        ? pendingJoinRequests.length
                                        : id === "expenses"
                                        ? pendingExpenseConfirmCount
                                        : 0;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        className={`ts-ws-nav-btn ${
                                            activeTab === id ? "is-active" : ""
                                        } ${id === "sos" ? "is-sos-tab" : ""}`}
                                        onClick={() => setActiveTab(id)}
                                    >
                                        <Icon size={17} />
                                        <span style={{ flex: 1 }}>{label}</span>
                                        {badgeCount > 0 && (
                                            <span
                                                className={`ts-ws-nav-badge ${
                                                    id === "sos" ? "is-danger" : ""
                                                }`}
                                            >
                                                {badgeCount}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </nav>

                        {currentUserEmail && (
                            <div className="ts-ws-user-card">
                                <span className="ts-ws-user-label">Signed in member</span>
                                <strong>
                                    {dashboardMeta?.userName ||
                                        membership?.name ||
                                        "Approved Member"}
                                </strong>
                                <span>{currentUserEmail}</span>
                            </div>
                        )}
                    </aside>

                    <main className="ts-ws-main">
                        {/* SECTION 1: OVERVIEW */}
                        {activeTab === "overview" && (
                            <div className="ts-ws-section-stack">
                                <div className="ts-ws-kpi-grid">
                                    <div className="ts-ws-kpi-card">
                                        <span>Approved Members</span>
                                        <strong>{members.length}</strong>
                                        <small>Verified crew in this trip</small>
                                    </div>
                                    <div className="ts-ws-kpi-card">
                                        <span>Sharing GPS</span>
                                        <strong>{sharingStats.liveCount}</strong>
                                        <small>
                                            {sharingStats.totalWithCoords} total with coordinates
                                        </small>
                                    </div>
                                    <div className="ts-ws-kpi-card">
                                        <span>Itinerary Days</span>
                                        <strong>{sortedItinerary.length}</strong>
                                        <small>
                                            {currentDayNumber
                                                ? `Current: Day ${currentDayNumber}`
                                                : "Published route"}
                                        </small>
                                    </div>
                                    <div
                                        className={`ts-ws-kpi-card ${
                                            sosAlerts.some(
                                                (a) =>
                                                    (a.status || "ACTIVE").toUpperCase() ===
                                                    "ACTIVE"
                                            )
                                                ? "is-alert"
                                                : ""
                                        }`}
                                    >
                                        <span>Active SOS Alerts</span>
                                        <strong>
                                            {
                                                sosAlerts.filter(
                                                    (a) =>
                                                        (a.status || "ACTIVE").toUpperCase() ===
                                                        "ACTIVE"
                                                ).length
                                            }
                                        </strong>
                                        <small>
                                            {sosAlerts.length} total recorded
                                        </small>
                                    </div>
                                </div>

                                {/* Quick Actions */}
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>Quick Actions</h2>
                                            <p>
                                                Jump directly to live crew coordination and
                                                safety controls.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="ts-ws-quick-grid">
                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            disabled={Boolean(gpsTransitioning)}
                                            onClick={handleToggleGps}
                                        >
                                            <LuRadio size={18} />
                                            <div>
                                                <strong>
                                                    {gpsTransitioning === "starting"
                                                        ? "Starting GPS Sharing..."
                                                        : gpsTransitioning === "stopping"
                                                        ? "Stopping GPS Sharing..."
                                                        : gpsSharing
                                                        ? "Stop GPS Sharing"
                                                        : "Start GPS Sharing"}
                                                </strong>
                                                <span>{gpsStatusText}</span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            onClick={() => setActiveTab("map")}
                                        >
                                            <LuMap size={18} />
                                            <div>
                                                <strong>Open Live Map</strong>
                                                <span>
                                                    {sharingStats.totalWithCoords} member{" "}
                                                    {sharingStats.totalWithCoords === 1
                                                        ? "pin"
                                                        : "pins"}
                                                </span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            onClick={() => setActiveTab("itinerary")}
                                        >
                                            <LuCalendarDays size={18} />
                                            <div>
                                                <strong>View Itinerary</strong>
                                                <span>
                                                    {sortedItinerary.length} planned days
                                                </span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            onClick={() => setActiveTab("expenses")}
                                        >
                                            <LuWallet size={18} />
                                            <div>
                                                <strong>Expenses &amp; Split</strong>
                                                <span>
                                                    {expenseAnalytics?.totalSpent
                                                        ? `Trip total: ${formatInr(
                                                              expenseAnalytics.totalSpent
                                                          )}`
                                                        : "Add bills & settle balances"}
                                                </span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            onClick={() => setActiveTab("chat")}
                                        >
                                            <LuMessageSquare size={18} />
                                            <div>
                                                <strong>Group Chat</strong>
                                                <span>
                                                    {chatTotalElements} trip messages
                                                </span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn"
                                            onClick={() => setActiveTab("gallery")}
                                        >
                                            <LuImages size={18} />
                                            <div>
                                                <strong>Trip Gallery</strong>
                                                <span>
                                                    {galleryTotalElements} shared photos
                                                </span>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            className="ts-ws-quick-btn is-sos"
                                            onClick={openSosModal}
                                        >
                                            <LuShieldAlert size={18} />
                                            <div>
                                                <strong>Trigger Emergency SOS</strong>
                                                <span>Send live coordinates to crew</span>
                                            </div>
                                        </button>
                                    </div>
                                </section>

                                {/* Two-Column Overview Details */}
                                <div className="ts-ws-two-col">
                                    {/* Upcoming Itinerary Activity */}
                                    <section className="ts-ws-card">
                                        <div className="ts-ws-card-head">
                                            <div>
                                                <h2>Upcoming Itinerary Activity</h2>
                                                <p>Next scheduled route segment.</p>
                                            </div>
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                                onClick={() => setActiveTab("itinerary")}
                                            >
                                                Full Timeline
                                            </button>
                                        </div>

                                        {upcomingActivity ? (
                                            <div className="ts-ws-next-stop">
                                                <span className="ts-ws-day-pill">
                                                    Day {upcomingActivity.dayNumber}
                                                </span>
                                                <h3>{upcomingActivity.title}</h3>
                                                {upcomingActivity.location && (
                                                    <p className="ts-ws-next-loc">
                                                        <LuMapPin size={14} />
                                                        <span>{upcomingActivity.location}</span>
                                                    </p>
                                                )}
                                                {upcomingActivity.description && (
                                                    <p className="ts-ws-next-desc">
                                                        {upcomingActivity.description}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="ts-ws-empty-box">
                                                <LuCalendarDays size={22} />
                                                <p>No upcoming itinerary activities published yet.</p>
                                            </div>
                                        )}
                                    </section>

                                    {/* Live Alerts & Session Notifications */}
                                    <section className="ts-ws-card">
                                        <div className="ts-ws-card-head">
                                            <div>
                                                <h2>Expedition Alerts &amp; Activity</h2>
                                                <p>Real-time SOS &amp; crew updates.</p>
                                            </div>
                                        </div>

                                        {sosAlerts.filter((a) => a.status === "ACTIVE").length ===
                                            0 && sessionEvents.length === 0 ? (
                                            <div className="ts-ws-empty-box">
                                                <LuBell size={22} />
                                                <p>
                                                    No active SOS alerts or new realtime events in
                                                    this session.
                                                </p>
                                            </div>
                                        ) : (
                                            <ul className="ts-ws-feed-list">
                                                {sosAlerts
                                                    .filter((a) => a.status === "ACTIVE")
                                                    .slice(0, 3)
                                                    .map((alert) => (
                                                    <li
                                                        key={alert.id}
                                                        className="ts-ws-feed-item is-sos"
                                                    >
                                                        <LuShieldAlert size={16} />
                                                        <div>
                                                            <strong>
                                                                SOS: {alert.reporter?.name || alert.user || "Member"}
                                                            </strong>
                                                            <span>
                                                                {alert.locationName} •{" "}
                                                                {formatDateTime(alert.createdAt || alert.time)}
                                                            </span>
                                                        </div>
                                                    </li>
                                                ))}
                                                {sessionEvents.slice(0, 5).map((ev) => (
                                                    <li key={ev.id} className="ts-ws-feed-item">
                                                        <LuBell size={15} />
                                                        <div>
                                                            <span>{ev.text}</span>
                                                            <small>
                                                                {formatDateTime(ev.time)}
                                                            </small>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </section>
                                </div>

                                {/* Trip Details */}
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>About This Expedition</h2>
                                        </div>
                                    </div>
                                    <p className="ts-ws-desc">
                                        {trip.description ||
                                            "No expedition description provided."}
                                    </p>
                                </section>

                                {/* Compact Expenses Snapshot */}
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>Expenses Overview</h2>
                                            <p>
                                                Your personal balance and shared
                                                expenditure for this trip.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--primary ts-btn--sm"
                                            onClick={() => setActiveTab("expenses")}
                                        >
                                            Manage Expenses
                                        </button>
                                    </div>

                                    <div className="ts-exp-summary-grid">
                                        <div className="ts-exp-stat-card">
                                            <span>Paid by Me</span>
                                            <strong>
                                                {formatInr(
                                                    expenseSummaryMe?.totalPaid || 0
                                                )}
                                            </strong>
                                        </div>
                                        <div className="ts-exp-stat-card">
                                            <span>My Expense Share</span>
                                            <strong>
                                                {formatInr(
                                                    expenseSummaryMe?.totalShareOwed ||
                                                        0
                                                )}
                                            </strong>
                                        </div>
                                        <div
                                            className={`ts-exp-stat-card ${
                                                Number(
                                                    expenseSummaryMe?.netBalance || 0
                                                ) > 0.005
                                                    ? "is-positive"
                                                    : Number(
                                                          expenseSummaryMe?.netBalance ||
                                                              0
                                                      ) < -0.005
                                                    ? "is-negative"
                                                    : ""
                                            }`}
                                        >
                                            <span>My Net Balance</span>
                                            <strong>
                                                {formatInr(
                                                    expenseSummaryMe?.netBalance ||
                                                        0
                                                )}
                                            </strong>
                                        </div>
                                        <div className="ts-exp-stat-card">
                                            <span>Total Trip Spent</span>
                                            <strong>
                                                {formatInr(
                                                    expenseAnalytics?.totalSpent ||
                                                        0
                                                )}
                                            </strong>
                                        </div>
                                    </div>
                                </section>
                            </div>
                        )}

                        {/* SECTION 2: LIVE MAP */}
                        {activeTab === "map" && (
                            <div className="ts-ws-section-stack">
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>Live Convoy Map</h2>
                                            <p>
                                                Real-time GPS positions of approved members on{" "}
                                                <code>/topic/location/{resolvedTripId}</code>.
                                            </p>
                                        </div>

                                        <div className="ts-ws-map-controls">
                                            <button
                                                type="button"
                                                className={`ts-btn ts-btn--sm ${
                                                    gpsSharing
                                                        ? "ts-btn--teal"
                                                        : "ts-btn--primary"
                                                }`}
                                                disabled={Boolean(gpsTransitioning)}
                                                onClick={handleToggleGps}
                                            >
                                                <LuNavigation size={14} />
                                                <span>
                                                    {gpsTransitioning === "starting"
                                                        ? "Starting..."
                                                        : gpsTransitioning === "stopping"
                                                        ? "Stopping..."
                                                        : gpsSharing
                                                        ? "Stop Sharing Location"
                                                        : "Start Sharing Location"}
                                                </span>
                                            </button>

                                            {wsStatus !== "connected" && (
                                                <button
                                                    type="button"
                                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                                    onClick={() => connectRealtime(resolvedTripId)}
                                                >
                                                    <LuRefreshCw size={14} />
                                                    <span>Reconnect WebSocket</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="ts-ws-gps-status-bar">
                                        <div className="ts-ws-gps-state-grid">
                                            <span className={`ts-ws-state-chip is-${
                                                browserGpsState === "receiving"
                                                    ? "ok"
                                                    : browserGpsState === "requesting" || browserGpsState === "timeout"
                                                    ? "warn"
                                                    : browserGpsState === "denied" ||
                                                      browserGpsState === "unavailable" ||
                                                      browserGpsState === "unsupported"
                                                    ? "err"
                                                    : "muted"
                                            }`}>
                                                <strong>Browser GPS:</strong>{" "}
                                                {browserGpsState === "receiving"
                                                    ? "Signal Active"
                                                    : browserGpsState === "requesting"
                                                    ? "Acquiring Signal..."
                                                    : browserGpsState === "denied"
                                                    ? "Permission Denied"
                                                    : browserGpsState === "unavailable"
                                                    ? "Unavailable"
                                                    : browserGpsState === "timeout"
                                                    ? "Signal Timeout"
                                                    : browserGpsState === "unsupported"
                                                    ? "Not Supported"
                                                    : "Ready"}
                                            </span>

                                            <span className={`ts-ws-state-chip is-${
                                                backendSharingState === "active"
                                                    ? "ok"
                                                    : backendSharingState === "starting" ||
                                                      backendSharingState === "stopping" ||
                                                      backendSharingState === "sync_needed"
                                                    ? "warn"
                                                    : backendSharingState === "error"
                                                    ? "err"
                                                    : "muted"
                                            }`}>
                                                <strong>Backend Sharing:</strong>{" "}
                                                {backendSharingState === "active"
                                                    ? "Active"
                                                    : backendSharingState === "starting"
                                                    ? "Starting..."
                                                    : backendSharingState === "stopping"
                                                    ? "Stopping..."
                                                    : backendSharingState === "sync_needed"
                                                    ? "Waiting for Reconnect"
                                                    : backendSharingState === "error"
                                                    ? "Error"
                                                    : "Inactive"}
                                            </span>

                                            <span className={`ts-ws-state-chip is-${
                                                wsStatus === "connected"
                                                    ? "ok"
                                                    : wsStatus === "connecting" || wsStatus === "reconnecting"
                                                    ? "warn"
                                                    : wsStatus === "error"
                                                    ? "err"
                                                    : "muted"
                                            }`}>
                                                <strong>WebSocket:</strong>{" "}
                                                {wsStatus === "connected"
                                                    ? "Connected"
                                                    : wsStatus === "connecting"
                                                    ? "Connecting..."
                                                    : wsStatus === "reconnecting"
                                                    ? "Disconnected / Reconnecting"
                                                    : wsStatus === "error"
                                                    ? "Connection Error"
                                                    : "Disconnected"}
                                            </span>
                                        </div>

                                        <span className="ts-ws-gps-summary">
                                            <strong>Update Status:</strong> {gpsStatusText}
                                        </span>
                                    </div>

                                    {gpsError && (
                                        <div
                                            className="ts-inline-alert is-error"
                                            style={{ marginBottom: 14 }}
                                        >
                                            <LuCircleAlert size={18} />
                                            <span>{gpsError}</span>
                                        </div>
                                    )}

                                    {wsError && wsStatus !== "connected" && (
                                        <div
                                            className="ts-inline-alert is-error"
                                            style={{ marginBottom: 14 }}
                                        >
                                            <LuWifiOff size={18} />
                                            <span>{wsError}</span>
                                        </div>
                                    )}

                                    <LiveMap
                                        liveLocations={liveLocations}
                                        members={members}
                                        selectedUserId={selectedMapUserId}
                                    />
                                </section>

                                {/* Member Location Status List */}
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h3>Member GPS Status</h3>
                                            <p>
                                                Click a member with an active pin to center the
                                                map. Live = updated within 5 mins; Stale = older
                                                than 5 mins; Offline = member offline.
                                            </p>
                                        </div>
                                    </div>

                                    {members.length === 0 ? (
                                        <div className="ts-ws-empty-box">
                                            <LuUsers size={22} />
                                            <p>No approved members found for this trip.</p>
                                        </div>
                                    ) : (
                                        <div className="ts-ws-gps-list">
                                            {members.map((member) => {
                                                const loc = locationsByUserId.get(
                                                    String(member.id)
                                                );
                                                const freshness = getLocationFreshness(loc);
                                                const hasCoords =
                                                    loc &&
                                                    Number.isFinite(Number(loc.latitude)) &&
                                                    Number.isFinite(Number(loc.longitude));

                                                return (
                                                    <div
                                                        key={member.id}
                                                        className={`ts-ws-gps-row ${
                                                            String(selectedMapUserId) ===
                                                            String(member.id)
                                                                ? "is-selected"
                                                                : ""
                                                        }`}
                                                    >
                                                        <div className="ts-ws-gps-user">
                                                            <strong>{member.name}</strong>
                                                            <span>
                                                                {hasCoords
                                                                    ? `${
                                                                          loc.locationName ||
                                                                          "GPS Position"
                                                                      } • Updated ${formatDateTime(
                                                                          loc.updatedAt
                                                                      )}`
                                                                    : "Member is not sharing their location yet."}
                                                            </span>
                                                        </div>

                                                        <div className="ts-ws-gps-right">
                                                            <span
                                                                className={`ts-gps-pill is-${freshness.key.toLowerCase()}`}
                                                            >
                                                                {freshness.label}
                                                            </span>
                                                            {hasCoords && (
                                                                <button
                                                                    type="button"
                                                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                                                    onClick={() =>
                                                                        setSelectedMapUserId(
                                                                            member.id
                                                                        )
                                                                    }
                                                                >
                                                                    Locate
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* SECTION 3: ITINERARY */}
                        {activeTab === "itinerary" && (
                            <div className="ts-ws-section-stack">
                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>Day-by-Day Expedition Itinerary</h2>
                                            <p>
                                                Complete route schedule from{" "}
                                                <code>GET /api/trips/{resolvedTripId}/itinerary</code>.
                                            </p>
                                        </div>
                                    </div>

                                    {isTripAdmin && (
                                        <div
                                            className="ts-api-notice"
                                            style={{ marginTop: 0, marginBottom: 18 }}
                                        >
                                            <div className="ts-api-notice-content">
                                                <LuCircleAlert size={18} />
                                                <div>
                                                    <strong>Admin Notice:</strong> Itinerary write
                                                    endpoints (<code>POST</code>/<code>PUT</code>/
                                                    <code>DELETE /api/trips/&#123;tripId&#125;/itinerary</code>)
                                                    are not yet implemented on the Spring Boot
                                                    backend. Displaying live read-only timeline.
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {sortedItinerary.length === 0 ? (
                                        <div className="ts-ws-empty-box">
                                            <LuCalendarDays size={26} />
                                            <p>No itinerary days have been published yet.</p>
                                        </div>
                                    ) : (
                                        <div className="ts-ws-itin-list">
                                            {sortedItinerary.map((day) => {
                                                const dayDate = computeDayDate(
                                                    trip.startDate,
                                                    day.dayNumber
                                                );
                                                return (
                                                    <article
                                                        key={day.id || day.dayNumber}
                                                        className="ts-ws-itin-card"
                                                    >
                                                        <div className="ts-ws-itin-media">
                                                            <ExpeditionImage
                                                                src={resolveMediaUrl(day.image)}
                                                                alt={day.location || day.title}
                                                            />
                                                        </div>
                                                        <div className="ts-ws-itin-body">
                                                            <div className="ts-ws-itin-meta">
                                                                <span className="ts-ws-day-pill">
                                                                    Day {day.dayNumber}
                                                                </span>
                                                                {dayDate && (
                                                                    <span className="ts-ws-itin-date">
                                                                        <LuClock size={13} />
                                                                        {dayDate}
                                                                    </span>
                                                                )}
                                                                {day.location && (
                                                                    <span className="ts-ws-itin-loc">
                                                                        <LuMapPin size={13} />
                                                                        {day.location}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <h3>{day.title}</h3>
                                                            <p>{day.description}</p>
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* SECTION 4: EXPENSES & SETTLEMENTS */}
                        {activeTab === "expenses" && (
                            <TripExpensesSection
                                tripId={resolvedTripId}
                                currentUserId={currentUserId}
                                isTripAdmin={isTripAdmin}
                                expenseMembers={expenseMembers}
                                tripMembers={members}
                                expenses={expensesList}
                                summaryMe={expenseSummaryMe}
                                analytics={expenseAnalytics}
                                balances={expenseBalances}
                                settlements={settlementsList}
                                loading={expensesLoading}
                                error={expensesError}
                                onRefreshExpenses={() =>
                                    loadExpenseWorkspace(resolvedTripId)
                                }
                                onToast={setToast}
                                onSessionEvent={pushSessionEvent}
                                onAuthExpired={() => {
                                    localStorage.removeItem("token");
                                    navigate("/login", { replace: true });
                                }}
                            />
                        )}

                        {/* SECTION 5: GROUP CHAT */}
                        {activeTab === "chat" && (
                            <TripChatSection
                                messages={chatMessages}
                                totalElements={chatTotalElements}
                                hasMoreOlder={chatPage + 1 < chatTotalPages}
                                loading={chatLoading}
                                loadingOlder={chatLoadingOlder}
                                error={chatError}
                                wsStatus={wsStatus}
                                currentUserId={currentUserId}
                                tripMembers={members}
                                onLoadOlder={handleLoadOlderChat}
                                onRetryLoad={() => loadChatWorkspace(resolvedTripId)}
                                onReconnectWs={() => connectRealtime(resolvedTripId)}
                                onSendMessage={(text) =>
                                    sendTripChatMessage(resolvedTripId, text)
                                }
                            />
                        )}

                        {/* SECTION 6: SHARED TRIP GALLERY */}
                        {activeTab === "gallery" && (
                            <TripGallerySection
                                tripId={resolvedTripId}
                                photos={galleryPhotos}
                                totalElements={galleryTotalElements}
                                loading={galleryLoading}
                                loadingMore={galleryLoadingMore}
                                error={galleryError}
                                currentUserId={currentUserId}
                                isTripAdmin={isTripAdmin}
                                onRefreshGallery={() =>
                                    loadGalleryWorkspace(resolvedTripId)
                                }
                                onLoadMore={handleLoadMoreGallery}
                                onToast={setToast}
                                onAuthExpired={() => {
                                    localStorage.removeItem("token");
                                    navigate("/login", { replace: true });
                                }}
                            />
                        )}

                        {/* SECTION 7: MEMBERS (and Trip Admin Join Request Approvals) */}
                        {activeTab === "members" && (
                            <div className="ts-ws-section-stack">
                                {isTripAdmin && (
                                    <section className="ts-ws-card">
                                        <div className="ts-ws-card-head">
                                            <div>
                                                <h2>
                                                    Pending Join Requests (
                                                    {pendingJoinRequests.length})
                                                </h2>
                                                <p>
                                                    Trip Admin review queue for{" "}
                                                    <strong>{trip.title}</strong>.
                                                </p>
                                            </div>
                                        </div>

                                        {pendingJoinRequests.length === 0 ? (
                                            <div className="ts-ws-empty-box">
                                                <LuCircleCheck size={22} />
                                                <p>No pending join requests for this trip.</p>
                                            </div>
                                        ) : (
                                            <div className="ts-ws-req-list">
                                                {pendingJoinRequests.map((req) => {
                                                    const busy =
                                                        processingRequestId ===
                                                        req.membershipId;
                                                    return (
                                                        <div
                                                            key={req.membershipId}
                                                            className="ts-ws-req-row"
                                                        >
                                                            <div>
                                                                <strong>{req.name}</strong>
                                                                <span>{req.email}</span>
                                                            </div>
                                                            <div className="ts-ws-req-actions">
                                                                <button
                                                                    type="button"
                                                                    className="ts-btn ts-btn--teal ts-btn--sm"
                                                                    disabled={
                                                                        busy ||
                                                                        processingRequestId !==
                                                                            null
                                                                    }
                                                                    onClick={() =>
                                                                        handleApproveMemberRequest(
                                                                            req
                                                                        )
                                                                    }
                                                                >
                                                                    <LuCheck size={14} />
                                                                    <span>
                                                                        {busy
                                                                            ? "Working..."
                                                                            : "Approve"}
                                                                    </span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="ts-btn ts-btn--secondary ts-btn--sm ts-ws-danger-outline"
                                                                    disabled={
                                                                        busy ||
                                                                        processingRequestId !==
                                                                            null
                                                                    }
                                                                    onClick={() =>
                                                                        setRejectConfirmReq(req)
                                                                    }
                                                                >
                                                                    <LuX size={14} />
                                                                    <span>Reject</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </section>
                                )}

                                <section className="ts-ws-card">
                                    <div className="ts-ws-card-head">
                                        <div>
                                            <h2>Approved Expedition Crew ({members.length})</h2>
                                            <p>
                                                Verified members with access to this expedition
                                                workspace.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                            onClick={loadWorkspaceData}
                                        >
                                            <LuRefreshCw size={14} />
                                            <span>Refresh</span>
                                        </button>
                                    </div>

                                    {members.length === 0 ? (
                                        <div className="ts-ws-empty-box">
                                            <LuUsers size={24} />
                                            <p>No approved members found.</p>
                                        </div>
                                    ) : (
                                        <div className="ts-ws-members-grid">
                                            {members.map((member) => {
                                                const loc = locationsByUserId.get(
                                                    String(member.id)
                                                );
                                                const freshness = getLocationFreshness(loc);
                                                const isAdmin =
                                                    (member.role || "").toUpperCase() ===
                                                    "ADMIN";
                                                const pfpUrl = resolveMediaUrl(
                                                    member.profilePicture
                                                );

                                                return (
                                                    <article
                                                        key={member.id}
                                                        className="ts-ws-member-card"
                                                    >
                                                        <div className="ts-ws-member-head">
                                                            <div className="ts-ws-member-avatar">
                                                                {pfpUrl ? (
                                                                    <ExpeditionImage
                                                                        src={pfpUrl}
                                                                        alt={member.name}
                                                                    />
                                                                ) : (
                                                                    <span>
                                                                        {getInitials(
                                                                            member.name
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div>
                                                                <h3>{member.name}</h3>
                                                                <span
                                                                    className={`ts-ws-member-role ${
                                                                        isAdmin
                                                                            ? "is-admin"
                                                                            : ""
                                                                    }`}
                                                                >
                                                                    {isAdmin
                                                                        ? "ADMIN • Trip Lead"
                                                                        : "TRAVELLER"}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="ts-ws-member-meta">
                                                            <div>
                                                                <span>Connection</span>
                                                                <strong>
                                                                    {member.online
                                                                        ? "Online"
                                                                        : "Offline"}
                                                                </strong>
                                                            </div>
                                                            <div>
                                                                <span>GPS Sharing</span>
                                                                <strong
                                                                    className={`ts-gps-text is-${freshness.key.toLowerCase()}`}
                                                                >
                                                                    {freshness.label}
                                                                </strong>
                                                            </div>
                                                        </div>
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}

                        {/* SECTION 8: SOS EMERGENCY & MANAGEMENT */}
                        {activeTab === "sos" && (
                            <TripSosSection
                                tripTitle={trip.title}
                                alerts={sosAlerts}
                                loading={sosLoading}
                                error={sosError}
                                isTripAdmin={isTripAdmin}
                                onOpenTriggerModal={openSosModal}
                                onRefreshAlerts={() =>
                                    loadSosWorkspace(resolvedTripId)
                                }
                                onToast={setToast}
                                onSessionEvent={pushSessionEvent}
                                onAuthExpired={() => {
                                    localStorage.removeItem("token");
                                    navigate("/login", { replace: true });
                                }}
                            />
                        )}
                    </main>
                </div>
            </div>

            {/* SOS Confirmation Modal */}
            {sosModalOpen && (
                <div
                    className="ts-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="sos-modal-title"
                    onClick={() => !sendingSos && setSosModalOpen(false)}
                >
                    <div className="ts-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="ts-modal-header">
                            <div>
                                <span
                                    className="ts-modal-eyebrow"
                                    style={{ color: "#b91c1c" }}
                                >
                                    Emergency Action
                                </span>
                                <h3 id="sos-modal-title">Confirm Emergency SOS</h3>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                onClick={() => setSosModalOpen(false)}
                                disabled={sendingSos}
                                aria-label="Close SOS confirmation"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <p className="ts-ws-sos-confirm-text">
                            This will immediately dispatch a real emergency alert with your
                            GPS coordinates to all approved members of{" "}
                            <strong>{trip.title}</strong>.
                        </p>

                        {sosModalError && (
                            <div
                                className="ts-inline-alert is-error"
                                style={{ marginTop: 12, marginBottom: 0 }}
                            >
                                <LuCircleAlert size={17} />
                                <span>{sosModalError}</span>
                            </div>
                        )}

                        <form
                            className="ts-modal-form"
                            style={{ marginTop: 14 }}
                            onSubmit={handleConfirmSos}
                        >
                            <label htmlFor="sos-location-note">
                                Location Note / Landmark <span>(sent with alert)</span>
                            </label>
                            <input
                                id="sos-location-note"
                                type="text"
                                className="ts-ws-modal-input"
                                value={sosLocationNote}
                                onChange={(e) => setSosLocationNote(e.target.value)}
                                placeholder="e.g. Ridge Camp, Mile 14"
                                maxLength={140}
                            />

                            <div className="ts-modal-actions">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary"
                                    onClick={() => setSosModalOpen(false)}
                                    disabled={sendingSos}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="ts-btn ts-ws-sos-confirm-btn"
                                    disabled={sendingSos}
                                >
                                    <LuShieldAlert size={15} />
                                    <span>
                                        {sendingSos ? "Sending SOS..." : "Send SOS Alert"}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reject Join Request Confirmation Modal (Trip Admin) */}
            {rejectConfirmReq && (
                <div
                    className="ts-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="reject-req-title"
                    onClick={() =>
                        processingRequestId === null && setRejectConfirmReq(null)
                    }
                >
                    <div className="ts-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="ts-modal-header">
                            <div>
                                <span className="ts-modal-eyebrow">Confirmation Required</span>
                                <h3 id="reject-req-title">Reject Join Request</h3>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                onClick={() => setRejectConfirmReq(null)}
                                disabled={processingRequestId !== null}
                                aria-label="Close"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <p className="ts-ws-sos-confirm-text">
                            Reject <strong>{rejectConfirmReq.name}</strong> (
                            {rejectConfirmReq.email}) from joining{" "}
                            <strong>{trip.title}</strong>?
                        </p>

                        <div className="ts-modal-actions">
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary"
                                onClick={() => setRejectConfirmReq(null)}
                                disabled={processingRequestId !== null}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="ts-btn ts-ws-sos-confirm-btn"
                                onClick={() => handleRejectMemberRequest(rejectConfirmReq)}
                                disabled={processingRequestId !== null}
                            >
                                {processingRequestId !== null
                                    ? "Rejecting..."
                                    : "Reject Request"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Dashboard;
