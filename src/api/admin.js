import api from "./axios";

/**
 * Extract readable error message from Spring Boot ResponseStatusException /
 * GlobalExceptionHandler / Axios network failures.
 */
export const extractAdminError = (error, fallbackMessage) => {
    if (!error) return fallbackMessage;
    if (!error.response) {
        return "Cannot reach the TripSync backend server. Please check your connection.";
    }
    const status = error.response.status;
    const data = error.response.data;

    if (typeof data === "string" && data.trim()) {
        return data;
    }
    if (data?.message && typeof data.message === "string") {
        return data.message;
    }
    if (data?.detail && typeof data.detail === "string") {
        return data.detail;
    }
    if (data?.error && typeof data.error === "string") {
        if (status === 403) {
            return "Access denied: Platform Admin privileges are required.";
        }
        return data.error;
    }
    if (status === 401) {
        return "Your session has expired. Please sign in again.";
    }
    if (status === 403) {
        return "Access denied: Platform Admin privileges are required.";
    }
    return fallbackMessage;
};

// ===========================
// Expeditions (PlatformAdminController)
// ===========================

// GET /api/admin/trips
export const fetchAdminTrips = async () => {
    const response = await api.get("/admin/trips");
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/admin/trips
export const createAdminTrip = async (tripData) => {
    const response = await api.post("/admin/trips", tripData);
    return response.data;
};

// DELETE /api/admin/trips/{tripId}
export const deleteAdminTrip = async (tripId) => {
    await api.delete(`/admin/trips/${tripId}`);
};

// PUT /api/admin/trips/{tripId}
export const updateAdminTrip = async (tripId, tripData) => {
    const response = await api.put(`/admin/trips/${tripId}`, tripData);
    return response.data;
};

// PATCH /api/admin/trips/{tripId}/deactivate
export const deactivateAdminTrip = async (tripId) => {
    const response = await api.patch(`/admin/trips/${tripId}/deactivate`);
    return response.data;
};

// PATCH /api/admin/trips/{tripId}/reactivate
export const reactivateAdminTrip = async (tripId) => {
    const response = await api.patch(`/admin/trips/${tripId}/reactivate`);
    return response.data;
};

// ===========================
// Trip Admin Assignments
// ===========================

// GET /api/trips/{tripId}/members (TripController; permits PLATFORM_ADMIN via TripAccessService)
export const fetchTripMembersForAdmin = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/members`);
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/admin/trips/{tripId}/admins?email={email}
export const assignTripAdmin = async (tripId, email) => {
    const response = await api.post(`/admin/trips/${tripId}/admins`, null, {
        params: { email },
    });
    return response.data;
};

// DELETE /api/admin/trips/{tripId}/admins/{userId}
export const removeTripAdmin = async (tripId, userId) => {
    await api.delete(`/admin/trips/${tripId}/admins/${userId}`);
};

// ===========================
// Trip Join Requests (TripMembershipController)
// ===========================

// GET /api/trips/{tripId}/join-requests
export const fetchTripJoinRequests = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/join-requests`);
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/trips/join-requests/{membershipId}/approve
export const approveJoinRequest = async (membershipId) => {
    const response = await api.post(
        `/trips/join-requests/${membershipId}/approve`
    );
    return response.data;
};

// POST /api/trips/join-requests/{membershipId}/reject
export const rejectJoinRequest = async (membershipId) => {
    const response = await api.post(
        `/trips/join-requests/${membershipId}/reject`
    );
    return response.data;
};

// ===========================
// Platform Admin Management
// ===========================

// GET /api/admin/platform-admins
export const fetchPlatformAdmins = async () => {
    const response = await api.get("/admin/platform-admins");
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/admin/platform-admins?email={email}
export const promotePlatformAdmin = async (email) => {
    await api.post("/admin/platform-admins", null, {
        params: { email },
    });
};

// DELETE /api/admin/platform-admins/{userId}
export const demotePlatformAdmin = async (userId) => {
    await api.delete(`/admin/platform-admins/${userId}`);
};

// GET /api/auth/get (AuthController; protected by PLATFORM_ADMIN in AuthConfiguration)
export const fetchRegisteredUsers = async () => {
    const response = await api.get("/auth/get");
    return Array.isArray(response.data) ? response.data : [];
};

// ===========================
// Itinerary Management (AdminItineraryController)
// ===========================

// GET /api/admin/trips/{tripId}/itinerary
export const fetchAdminItinerary = async (tripId) => {
    const response = await api.get(`/admin/trips/${tripId}/itinerary`);
    return response.data;
};

// POST /api/admin/trips/{tripId}/itinerary/days
export const createAdminItineraryDay = async (tripId, dayData) => {
    const response = await api.post(`/admin/trips/${tripId}/itinerary/days`, dayData);
    return response.data;
};

// PUT /api/admin/trips/{tripId}/itinerary/days/{dayId}
export const updateAdminItineraryDay = async (tripId, dayId, dayData) => {
    const response = await api.put(
        `/admin/trips/${tripId}/itinerary/days/${dayId}`,
        dayData
    );
    return response.data;
};

// DELETE /api/admin/trips/{tripId}/itinerary/days/{dayId}
export const deleteAdminItineraryDay = async (tripId, dayId) => {
    await api.delete(`/admin/trips/${tripId}/itinerary/days/${dayId}`);
};

// PUT /api/admin/trips/{tripId}/itinerary/reorder
export const reorderAdminItineraryDays = async (tripId, orderedDayIds) => {
    const response = await api.put(
        `/admin/trips/${tripId}/itinerary/reorder`,
        orderedDayIds
    );
    return response.data;
};

// PATCH /api/admin/trips/{tripId}/itinerary/publish
export const publishAdminItinerary = async (tripId) => {
    const response = await api.patch(`/admin/trips/${tripId}/itinerary/publish`);
    return response.data;
};

// PATCH /api/admin/trips/{tripId}/itinerary/unpublish
export const unpublishAdminItinerary = async (tripId) => {
    const response = await api.patch(`/admin/trips/${tripId}/itinerary/unpublish`);
    return response.data;
};
