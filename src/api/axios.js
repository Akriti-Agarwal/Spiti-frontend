import axios from "axios";

export const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

/**
 * Resolves a backend-returned image/media path (relative `/uploads/...` or
 * localhost URL) against the configured backend origin so components never
 * hardcode deployment URLs.
 */
export const resolveMediaUrl = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";

    if (trimmed.startsWith("http://localhost:8080")) {
        return trimmed.replace("http://localhost:8080", BACKEND_ORIGIN);
    }
    if (trimmed.startsWith("/")) {
        return `${BACKEND_ORIGIN}${trimmed}`;
    }
    return trimmed;
};

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    const isAuthRequest =
        config.url?.includes("/auth/login") ||
        config.url?.includes("/auth/register");

    if (token && !isAuthRequest) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    // Let the browser set the multipart boundary when sending FormData
    if (config.data instanceof FormData) {
        delete config.headers["Content-Type"];
    }

    return config;
});

export default api;
