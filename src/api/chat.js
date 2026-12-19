import api from "./axios";

/**
 * Fetch paginated group chat history for an approved trip member.
 * GET /api/trips/{tripId}/chat/messages?page={page}&size={size}
 */
export const fetchTripChatHistory = async (tripId, page = 0, size = 50) => {
    const response = await api.get(`/trips/${tripId}/chat/messages`, {
        params: { page, size },
    });
    return {
        messages: Array.isArray(response.data?.messages)
            ? response.data.messages
            : [],
        page: Number(response.data?.page ?? page),
        size: Number(response.data?.size ?? size),
        totalElements: Number(response.data?.totalElements ?? 0),
        totalPages: Number(response.data?.totalPages ?? 0),
    };
};
