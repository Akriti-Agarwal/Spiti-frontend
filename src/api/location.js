import api from "./axios";

/**
 * Enable backend live GPS sharing state for the authenticated member on a trip.
 * POST /api/location/sharing/{tripId}/start
 */
export const startSharing = async (tripId) => {
    const response = await api.post(`/location/sharing/${tripId}/start`);
    return response.data;
};

/**
 * Disable backend live GPS sharing state for the authenticated member on a trip.
 * POST /api/location/sharing/{tripId}/stop
 */
export const stopSharing = async (tripId) => {
    const response = await api.post(`/location/sharing/${tripId}/stop`);
    return response.data;
};

/**
 * Fetch current/latest GPS locations for approved members of a trip.
 * GET /api/location/current/{tripId}
 */
export const fetchCurrentLocations = async (tripId) => {
    const response = await api.get(`/location/current/${tripId}`);
    return Array.isArray(response.data) ? response.data : [];
};

/**
 * Send live GPS location update for the authenticated member on a specific trip.
 * Requires sharing to be started first via startSharing(tripId).
 * POST /api/location/update/{tripId}
 */
export const updateLocation = async (tripIdOrData, maybeData) => {
    const hasExplicitTripId =
        typeof tripIdOrData === "string" || typeof tripIdOrData === "number";
    const targetTripId = hasExplicitTripId
        ? tripIdOrData
        : tripIdOrData?.tripId ?? 1;
    const payload = hasExplicitTripId ? maybeData : tripIdOrData;

    const response = await api.post(`/location/update/${targetTripId}`, {
        tripId: Number(targetTripId),
        locationName: payload?.locationName || "Live GPS",
        latitude: payload?.latitude,
        longitude: payload?.longitude,
        speed: payload?.speed ?? null,
        heading: payload?.heading ?? null,
    });
    return response.data;
};
