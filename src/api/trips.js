import api, { resolveMediaUrl } from "./axios";
import {
    NEUTRAL_EXPEDITION_FALLBACK,
    getTripCoverImage,
} from "../utils/tripMedia";

export const FALLBACK_COVER_IMAGE = NEUTRAL_EXPEDITION_FALLBACK;

/**
 * Backend endpoints required for full multi-trip discovery & user request tracking.
 * Inspected against Spring Boot controllers:
 * - TripController: exposes GET /api/trip and GET /api/trip/itinerary
 * - TripMembershipController: exposes POST /api/trips/{tripId}/join-requests
 */
export const REQUIRED_BACKEND_ENDPOINTS = [
    {
        method: "GET",
        path: "/api/trips",
        purpose: "List all public expeditions with status, dates, destination, and coverImage.",
        expectedResponse:
            "[{ id, title, destination, description, coverImage, startDate, endDate, status }]",
    },
    {
        method: "GET",
        path: "/api/trips/{tripId}",
        purpose: "Fetch public details of a specific expedition by ID.",
        expectedResponse:
            "{ id, title, destination, description, coverImage, startDate, endDate, status }",
    },
    {
        method: "GET",
        path: "/api/trips/{tripId}/itinerary",
        purpose: "Fetch public day-by-day itinerary for a specific expedition.",
        expectedResponse:
            "[{ id, dayNumber, title, location, description, image }]",
    },
    {
        method: "GET",
        path: "/api/trips/my-requests",
        purpose: "List logged-in user's own membership records (PENDING, APPROVED, REJECTED).",
        expectedResponse:
            "[{ membershipId, tripId, membershipStatus, joinedAt, tripRole, trip? }]",
    },
];

const isEndpointMissingStatus = (error) => {
    const status = error?.response?.status;
    return status === 404 || status === 405 || status === 501;
};

export const extractApiErrorMessage = (error, fallbackMessage) => {
    if (!error) return fallbackMessage;
    if (!error.response) {
        return "Cannot reach the backend server. Please verify the API server is running and try again.";
    }
    const status = error.response.status;
    const data = error.response.data;

    if (typeof data === "string" && data.trim()) {
        return data;
    }
    if (data?.message) {
        return data.message;
    }
    if (data?.error && typeof data.error === "string") {
        return data.error;
    }
    if (status === 401 || status === 403) {
        return "Your session is unauthorized or has expired. Please log in again.";
    }
    return fallbackMessage;
};

/**
 * Normalizes a Trip object returned by `/api/trip` or `/api/trips`.
 */
export const normalizeTrip = (raw, index = 0) => {
    if (!raw) return null;
    const id = raw.id ?? raw.tripId ?? index + 1;
    const startDate = raw.startDate || raw.start_date || null;
    const endDate = raw.endDate || raw.end_date || null;

    let duration = raw.duration || "";
    let durationDays = raw.durationDays || 0;

    if (startDate && endDate) {
        const diffMs = new Date(endDate) - new Date(startDate);
        if (!Number.isNaN(diffMs) && diffMs >= 0) {
            const days = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);
            durationDays = durationDays || days;
            if (!duration) {
                duration = `${days} Days / ${Math.max(0, days - 1)} Nights`;
            }
        }
    }

    const rawCover = raw.coverImage || raw.cover_image || "";
    const status = (raw.status || "UPCOMING").toUpperCase();
    const coverImage = getTripCoverImage({
        rawCoverImage: rawCover,
        destination: raw.destination || "",
        title: raw.title || "",
        status,
        start_date: startDate,
    });

    return {
        id,
        title: raw.title || "Untitled Expedition",
        destination: raw.destination || "Destination TBD",
        region:
            raw.region ||
            (raw.destination ? raw.destination.split(",")[0].trim() : ""),
        description:
            raw.description || "Expedition details provided by TripSync.",
        rawCoverImage: rawCover,
        coverImage,
        start_date: startDate,
        end_date: endDate,
        duration: duration || "Dates TBD",
        durationDays,
        status,
        difficulty: raw.difficulty || "",
        altitude: raw.altitude || "",
        highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
        featured: Boolean(raw.featured),
    };
};

const normalizeMembershipRequest = (item) => {
    if (!item) return null;
    const status = (
        item.membershipStatus ||
        item.status ||
        "PENDING"
    ).toUpperCase();
    const hasFlatTripFields = Boolean(
        item.title || item.tripTitle || item.destination || item.coverImage
    );
    const trip = item.trip
        ? normalizeTrip(item.trip)
        : hasFlatTripFields
        ? normalizeTrip({
              id: item.tripId,
              title: item.title || item.tripTitle,
              destination: item.destination,
              description: item.description,
              coverImage: item.coverImage,
              startDate: item.startDate || item.start_date,
              endDate: item.endDate || item.end_date,
              status: item.tripStatus || "UPCOMING",
          })
        : null;
    const tripId = item.tripId ?? trip?.id ?? null;

    return {
        ...item,
        requestId: item.membershipId ?? item.requestId ?? item.id ?? tripId,
        tripId,
        status,
        requestedAt: item.requestedAt || item.joinedAt || null,
        trip,
    };
};

/**
 * Fetch actual expeditions from the Spring Boot backend.
 * 1. Tries GET /api/trips (multi-trip catalog endpoint).
 * 2. If GET /api/trips is not implemented yet (404/405/501), falls back ONLY to
 *    the live backend endpoint GET /api/trip.
 * Never fabricates mock/fake trips when an API call fails.
 */
export const fetchAllExpeditions = async () => {
    try {
        const response = await api.get("/trips");
        const rawList = Array.isArray(response.data)
            ? response.data
            : Array.isArray(response.data?.trips)
            ? response.data.trips
            : Array.isArray(response.data?.content)
            ? response.data.content
            : [];

        return {
            trips: rawList.map((t, i) => normalizeTrip(t, i)).filter(Boolean),
            missingEndpoints: [],
        };
    } catch (error) {
        if (!isEndpointMissingStatus(error)) {
            throw error;
        }

        // Fallback strictly to existing Spring Boot endpoint GET /api/trip
        try {
            const singleRes = await api.get("/trip");
            const trip = singleRes?.data?.title
                ? normalizeTrip(singleRes.data, 0)
                : null;

            return {
                trips: trip ? [trip] : [],
                missingEndpoints: ["GET /api/trips"],
            };
        } catch (singleErr) {
            if (singleErr?.response?.status === 404) {
                return {
                    trips: [],
                    missingEndpoints: ["GET /api/trips"],
                };
            }
            throw singleErr;
        }
    }
};

/**
 * Fetch public details for a specific expedition from the backend.
 */
export const fetchExpeditionById = async (tripId) => {
    try {
        const response = await api.get(`/trips/${tripId}`);
        return {
            trip: normalizeTrip(response.data),
            missingEndpoint: null,
        };
    } catch (error) {
        if (!isEndpointMissingStatus(error)) {
            throw error;
        }

        // Check existing GET /api/trip if multi-trip detail endpoint does not exist
        try {
            const singleRes = await api.get("/trip");
            const raw = singleRes?.data;
            if (raw && String(raw.id ?? 1) === String(tripId)) {
                return {
                    trip: normalizeTrip(raw),
                    missingEndpoint: `GET /api/trips/${tripId}`,
                };
            }
            return {
                trip: null,
                missingEndpoint: `GET /api/trips/${tripId}`,
            };
        } catch (singleErr) {
            if (singleErr?.response?.status === 404) {
                return {
                    trip: null,
                    missingEndpoint: `GET /api/trips/${tripId}`,
                };
            }
            throw singleErr;
        }
    }
};

/**
 * Fetch public day-by-day itinerary for an expedition from the backend.
 */
export const fetchPublicItinerary = async (tripId) => {
    try {
        const response = await api.get(`/trips/${tripId}/itinerary`);
        const list = Array.isArray(response.data) ? response.data : [];
        return {
            days: list.map((day) => ({
                ...day,
                image: resolveMediaUrl(day.image),
            })),
            missingEndpoint: null,
        };
    } catch (error) {
        if (!isEndpointMissingStatus(error)) {
            throw error;
        }

        if (String(tripId) === "1") {
            try {
                const legacyRes = await api.get("/trip/itinerary");
                const list = Array.isArray(legacyRes.data) ? legacyRes.data : [];
                return {
                    days: list.map((day) => ({
                        ...day,
                        image: resolveMediaUrl(day.image),
                    })),
                    missingEndpoint: null,
                };
            } catch (legacyErr) {
                if (!isEndpointMissingStatus(legacyErr)) {
                    throw legacyErr;
                }
            }
        }

        return {
            days: [],
            missingEndpoint: `GET /api/trips/${tripId}/itinerary`,
        };
    }
};

/**
 * Fetch logged-in user's own membership requests.
 * Returns `{ requests: [], endpointMissing: true }` if GET /api/trips/my-requests
 * is not yet implemented on the backend.
 */
export const fetchMyTripRequests = async () => {
    try {
        const response = await api.get("/trips/my-requests");
        const items = Array.isArray(response.data) ? response.data : [];
        return {
            requests: items.map(normalizeMembershipRequest).filter(Boolean),
            endpointMissing: false,
            missingEndpoint: null,
        };
    } catch (error) {
        if (isEndpointMissingStatus(error)) {
            return {
                requests: [],
                endpointMissing: true,
                missingEndpoint: "GET /api/trips/my-requests",
            };
        }
        throw error;
    }
};

/**
 * Submit (or resubmit after rejection) a join request using the actual
 * Spring Boot TripMembershipController endpoint:
 * POST /api/trips/{tripId}/join-requests
 */
export const submitJoinRequest = async (tripId, note = "") => {
    const payload = note ? { note } : undefined;
    const response = await api.post(`/trips/${tripId}/join-requests`, payload);
    return {
        request: normalizeMembershipRequest(response.data),
    };
};
