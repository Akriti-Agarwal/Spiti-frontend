import {
    LuClock,
    LuCircleCheck,
    LuCircleX,
    LuCompass,
    LuCalendarClock,
    LuFlag,
} from "react-icons/lu";

const BADGE_CONFIG = {
    UPCOMING: {
        label: "UPCOMING",
        className: "ts-badge ts-badge--upcoming",
        Icon: LuCalendarClock,
    },
    ACTIVE: {
        label: "ACTIVE",
        className: "ts-badge ts-badge--active",
        Icon: LuCompass,
    },
    ONGOING: {
        label: "ACTIVE",
        className: "ts-badge ts-badge--active",
        Icon: LuCompass,
    },
    COMPLETED: {
        label: "COMPLETED",
        className: "ts-badge ts-badge--completed",
        Icon: LuFlag,
    },
    INACTIVE: {
        label: "INACTIVE",
        className: "ts-badge ts-badge--inactive",
        Icon: LuCircleX,
    },
    PENDING: {
        label: "Pending Approval",
        className: "ts-badge ts-badge--pending",
        Icon: LuClock,
    },
    APPROVED: {
        label: "Approved",
        className: "ts-badge ts-badge--approved",
        Icon: LuCircleCheck,
    },
    REJECTED: {
        label: "Rejected",
        className: "ts-badge ts-badge--rejected",
        Icon: LuCircleX,
    },
};

const parseLocalDate = (raw) => {
    if (!raw) return null;
    if (typeof raw === "string") {
        const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            const year = Number(match[1]);
            const month = Number(match[2]) - 1;
            const day = Number(match[3]);
            const parsed = new Date(year, month, day);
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
 * Frontend-only presentation label for UPCOMING trips:
 * - COMING LATER: startDate is strictly more than 3 months from today
 * - COMING SOON: startDate is within the next 3 months
 */
const getUpcomingTimingMeta = (status, startDate) => {
    if ((status || "").toUpperCase() !== "UPCOMING") return null;
    const start = parseLocalDate(startDate);
    if (!start) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const threeMonthsFromToday = addThreeMonths(today);

    if (start > threeMonthsFromToday) {
        return {
            key: "COMING_LATER",
            label: "COMING LATER",
            title: "Trip starts more than three months from today",
            className: "ts-timing-pill is-later",
        };
    }

    return {
        key: "COMING_SOON",
        label: "COMING SOON",
        title: "Trip starts within the next three months",
        className: "ts-timing-pill is-soon",
    };
};

export function UpcomingTimingBadge({ status, startDate }) {
    const meta = getUpcomingTimingMeta(status, startDate);
    if (!meta) return null;

    return (
        <span className={meta.className} title={meta.title}>
            {meta.label}
        </span>
    );
}

function TripStatusBadge({ status, labelOverride }) {
    const key = (status || "").toUpperCase();
    const config = BADGE_CONFIG[key] || {
        label: status || "Unknown",
        className: "ts-badge ts-badge--neutral",
        Icon: LuCompass,
    };

    const Icon = config.Icon;

    return (
        <span className={config.className}>
            <Icon size={13} aria-hidden="true" />
            <span>{labelOverride || config.label}</span>
        </span>
    );
}

export default TripStatusBadge;
