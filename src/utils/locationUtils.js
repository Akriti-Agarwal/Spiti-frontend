const STALE_THRESHOLD_MS = 5 * 60 * 1000;

/**
 * Classifies a member location update as LIVE, STALE (>5 min old or unknown timestamp),
 * OFFLINE (online === false), or NONE (not sharing).
 */
export const getLocationFreshness = (location) => {
    if (!location) return { key: "NONE", label: "Not Sharing" };
    if (location.online === false) {
        return { key: "OFFLINE", label: "Offline" };
    }
    if (!location.updatedAt) {
        return { key: "STALE", label: "Stale" };
    }
    const updatedMs = new Date(location.updatedAt).getTime();
    if (Number.isNaN(updatedMs)) {
        return { key: "STALE", label: "Stale" };
    }
    if (Date.now() - updatedMs > STALE_THRESHOLD_MS) {
        return { key: "STALE", label: "Stale" };
    }
    return { key: "LIVE", label: "Live" };
};
