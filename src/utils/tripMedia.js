import { resolveMediaUrl } from "../api/axios";
import expeditionFallbackImg from "../assets/expedition-fallback.svg";
import spitiImg from "../assets/spiti.jpg";
import zanskarImg from "../assets/destinations/zanskar.jpg";
import rajasthanImg from "../assets/destinations/rajasthan.jpg";
import kashmirImg from "../assets/destinations/kashmir.jpg";
import meghalayaImg from "../assets/destinations/meghalaya.jpg";
import uttarakhandImg from "../assets/destinations/uttarakhand.jpg";

export const NEUTRAL_EXPEDITION_FALLBACK = expeditionFallbackImg;

const parseLocalDate = (raw) => {
    if (!raw) return null;
    if (typeof raw === "string") {
        const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            const parsed = new Date(
                Number(match[1]),
                Number(match[2]) - 1,
                Number(match[3])
            );
            if (!Number.isNaN(parsed.getTime())) return parsed;
        }
    }
    const fallback = new Date(raw);
    if (Number.isNaN(fallback.getTime())) return null;
    return new Date(
        fallback.getFullYear(),
        fallback.getMonth(),
        fallback.getDate()
    );
};

const addThreeMonths = (date) => {
    const result = new Date(date.getFullYear(), date.getMonth() + 3, 1);
    const maxDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0
    ).getDate();
    result.setDate(Math.min(date.getDate(), maxDay));
    return result;
};

/**
 * Dynamically calculates the frontend presentation category from backend status and startDate.
 * Never persisted to localStorage.
 */
export const getTripDisplayCategory = (status, startDate) => {
    const normalized = (status || "").toUpperCase();
    if (normalized === "INACTIVE") return "INACTIVE";
    if (normalized === "COMPLETED") return "COMPLETED";
    if (normalized === "ACTIVE" || normalized === "ONGOING") return "ACTIVE";

    if (normalized === "UPCOMING") {
        const start = parseLocalDate(startDate);
        if (!start) return "COMING_SOON";
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        return start > addThreeMonths(today) ? "COMING_LATER" : "COMING_SOON";
    }

    return normalized || "UPCOMING";
};

export const isPlaceholderMediaUrl = (url) => {
    if (!url || typeof url !== "string") return true;
    const trimmed = url.trim().toLowerCase();
    if (!trimmed) return true;
    try {
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            const host = new URL(trimmed).hostname;
            return (
                host === "example.com" ||
                host.endsWith(".example.com") ||
                host === "via.placeholder.com" ||
                host === "placeholder.com"
            );
        }
    } catch {
        return true;
    }
    return false;
};

const DESTINATION_MATCHERS = [
    { keywords: ["zanskar"], image: zanskarImg },
    { keywords: ["rajasthan", "jaisalmer", "thar"], image: rajasthanImg },
    { keywords: ["kashmir", "srinagar", "sonamarg"], image: kashmirImg },
    { keywords: ["meghalaya", "shillong", "nongriat", "dawki"], image: meghalayaImg },
    { keywords: ["uttarakhand", "rishikesh", "dehradun", "joshimath", "garhwal"], image: uttarakhandImg },
    { keywords: ["spiti"], image: spitiImg },
];

/**
 * Resolves a reliable bundled photograph by destination/title keywords (never by array index).
 * Never uses Spiti image for non-Spiti destinations; returns neutral fallback if unmatched.
 */
export const resolveDestinationPhoto = (destination = "", title = "") => {
    const haystack = `${destination} ${title}`.toLowerCase();
    const match = DESTINATION_MATCHERS.find((entry) =>
        entry.keywords.some((kw) => haystack.includes(kw))
    );
    return match ? match.image : NEUTRAL_EXPEDITION_FALLBACK;
};

/**
 * Computes the cover image to display for a trip according to TripSync 2.0 visibility rules:
 * - ACTIVE / COMING SOON / COMPLETED: displays the trip's destination photograph
 *   (uses valid backend coverImage if non-placeholder, otherwise reliable destination asset).
 * - COMING LATER / INACTIVE: deliberately displays the neutral placeholder even if a coverImage exists.
 */
export const getTripCoverImage = (trip, { enforceVisibilityRules = true } = {}) => {
    if (!trip) return NEUTRAL_EXPEDITION_FALLBACK;

    const status = trip.status;
    const startDate = trip.start_date || trip.startDate;
    const category = getTripDisplayCategory(status, startDate);

    if (
        enforceVisibilityRules &&
        (category === "INACTIVE" || category === "COMING_LATER")
    ) {
        return NEUTRAL_EXPEDITION_FALLBACK;
    }

    const rawCover = trip.rawCoverImage ?? trip.coverImage ?? trip.cover_image ?? "";
    const resolvedBackendCover = resolveMediaUrl(rawCover);

    if (resolvedBackendCover && !isPlaceholderMediaUrl(resolvedBackendCover)) {
        return resolvedBackendCover;
    }

    return resolveDestinationPhoto(trip.destination, trip.title);
};
