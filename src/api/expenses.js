import api from "./axios";

// GET /api/trips/{tripId}/expense-categories
export const fetchExpenseCategories = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/expense-categories`);
    return Array.isArray(response.data) ? response.data : [];
};

// GET /api/trips/{tripId}/expense-members
export const fetchExpenseMembers = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/expense-members`);
    return Array.isArray(response.data) ? response.data : [];
};

// GET /api/trips/{tripId}/expenses
export const fetchTripExpenses = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/expenses`);
    return Array.isArray(response.data) ? response.data : [];
};

// GET /api/trips/{tripId}/expenses/{expenseId}
export const fetchTripExpenseById = async (tripId, expenseId) => {
    const response = await api.get(`/trips/${tripId}/expenses/${expenseId}`);
    return response.data;
};

// POST /api/trips/{tripId}/expenses
export const createTripExpense = async (tripId, payload) => {
    const response = await api.post(`/trips/${tripId}/expenses`, payload);
    return response.data;
};

// PUT /api/trips/{tripId}/expenses/{expenseId}
export const updateTripExpense = async (tripId, expenseId, payload) => {
    const response = await api.put(
        `/trips/${tripId}/expenses/${expenseId}`,
        payload
    );
    return response.data;
};

// DELETE /api/trips/{tripId}/expenses/{expenseId}
export const deleteTripExpense = async (tripId, expenseId) => {
    await api.delete(`/trips/${tripId}/expenses/${expenseId}`);
};

// GET /api/trips/{tripId}/expenses/summary/me
export const fetchMyExpenseSummary = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/expenses/summary/me`);
    return response.data;
};

// GET /api/trips/{tripId}/expenses/summary
export const fetchTripExpenseAnalytics = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/expenses/summary`);
    return response.data;
};

// GET /api/trips/{tripId}/balances
export const fetchTripBalances = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/balances`);
    return response.data;
};

// GET /api/trips/{tripId}/settlements
export const fetchTripSettlements = async (tripId) => {
    const response = await api.get(`/trips/${tripId}/settlements`);
    return Array.isArray(response.data) ? response.data : [];
};

// POST /api/trips/{tripId}/settlements
export const recordTripSettlement = async (tripId, payload) => {
    const response = await api.post(`/trips/${tripId}/settlements`, payload);
    return response.data;
};

// POST /api/trips/{tripId}/settlements/{settlementId}/confirm
export const confirmTripSettlement = async (tripId, settlementId, note = "") => {
    const body = note && note.trim() ? { note: note.trim() } : {};
    const response = await api.post(
        `/trips/${tripId}/settlements/${settlementId}/confirm`,
        body
    );
    return response.data;
};

// POST /api/trips/{tripId}/settlements/{settlementId}/reject
export const rejectTripSettlement = async (tripId, settlementId, note = "") => {
    const body = note && note.trim() ? { note: note.trim() } : {};
    const response = await api.post(
        `/trips/${tripId}/settlements/${settlementId}/reject`,
        body
    );
    return response.data;
};
