import api from "./axios";

/**
 * Fetch dashboard summary for a specific trip (or legacy active trip when omitted).
 * GET /api/trips/{tripId}/dashboard  |  GET /api/dashboard
 */
export const fetchDashboard = async (tripId) => {
    const url = tripId ? `/trips/${tripId}/dashboard` : "/dashboard";
    const response = await api.get(url);
    return response.data;
};

// GET /api/trips/{tripId}
export const fetchTripDetails = async (tripId) => {
    const response = await api.get(`/trips/${tripId}`);
    return response.data;
};

// GET /api/trips/{tripId}/membership
export const fetchTripMembership = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/membership`);
    return response.data;
};

// GET /api/trips/{tripId}/members
export const fetchTripMembers = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/members`);
    return Array.isArray(response.data) ? response.data : [];
};

// GET /api/trips/{tripId}/itinerary
export const fetchTripItinerary = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/itinerary`);
    return Array.isArray(response.data) ? response.data : [];
};

// GET /api/expedition/{tripId}
export const fetchExpeditionProgress = async (tripId) => {
    const response = await api.get(`/expedition/${tripId}`);
    return response.data;
};

// POST /api/sos
export const sendTripSos = async ({ tripId, latitude, longitude, locationName }) => {
    const response = await api.post("/sos", {
        tripId: Number(tripId),
        latitude,
        longitude,
        locationName,
    });
    return response.data;
};

// GET /api/sos/trip/{tripId}?status={ACTIVE|ACKNOWLEDGED|RESOLVED}
export const fetchTripSosHistory = async (tripId, status) => {
    const params = status ? { status } : undefined;
    const response = await api.get(`/sos/trip/${tripId}`, { params });
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/sos/{id}/acknowledge
export const acknowledgeSosAlert = async (alertId) => {
    const response = await api.post(`/sos/${alertId}/acknowledge`);
    return response.data;
};

// POST /api/sos/{id}/resolve
export const resolveSosAlert = async (alertId) => {
    const response = await api.post(`/sos/${alertId}/resolve`);
    return response.data;
};

// GET /api/sos/{id}/history
export const fetchSosAlertHistory = async (alertId) => {
    const response = await api.get(`/sos/${alertId}/history`);
    return Array.isArray(response.data) ? response.data : [];
};

// Trip Admin endpoints (GET/POST /api/trips/{tripId}/join-requests, approve, reject)
export const fetchPendingTripJoinRequests = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/join-requests`);
    return Array.isArray(response.data) ? response.data : [];
};

export const approveTripJoinRequest = async (membershipId) => {
    const response = await api.post(`/trips/join-requests/${membershipId}/approve`);
    return response.data;
};

export const rejectTripJoinRequest = async (membershipId) => {
    const response = await api.post(`/trips/join-requests/${membershipId}/reject`);
    return response.data;
};
