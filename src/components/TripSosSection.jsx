import { useState } from "react";
import {
    LuCheck,
    LuCircleAlert,
    LuCircleCheck,
    LuClock,
    LuHistory,
    LuMapPin,
    LuRefreshCw,
    LuShieldAlert,
    LuShieldCheck,
    LuUser,
} from "react-icons/lu";
import {
    acknowledgeSosAlert,
    fetchSosAlertHistory,
    resolveSosAlert,
} from "../api/dashboard";
import { extractApiErrorMessage } from "../api/trips";

const STATUS_FILTERS = [
    { id: "ALL", label: "All Alerts" },
    { id: "ACTIVE", label: "Active" },
    { id: "ACKNOWLEDGED", label: "Acknowledged" },
    { id: "RESOLVED", label: "Resolved" },
];

const formatDateTime = (val) => {
    if (!val) return "Unknown";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

function TripSosSection({
    tripTitle = "Expedition",
    alerts = [],
    loading = false,
    error = "",
    isTripAdmin = false,
    onOpenTriggerModal,
    onRefreshAlerts,
    onToast,
    onSessionEvent,
    onAuthExpired,
}) {
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [busyAlertId, setBusyAlertId] = useState(null);
    const [expandedHistoryId, setExpandedHistoryId] = useState(null);
    const [historyByAlertId, setHistoryByAlertId] = useState({});
    const [historyLoadingId, setHistoryLoadingId] = useState(null);
    const [historyError, setHistoryError] = useState("");

    const counts = {
        active: alerts.filter((a) => a.status === "ACTIVE").length,
        acknowledged: alerts.filter((a) => a.status === "ACKNOWLEDGED").length,
        resolved: alerts.filter((a) => a.status === "RESOLVED").length,
    };

    const filteredAlerts =
        statusFilter === "ALL"
            ? alerts
            : alerts.filter((a) => a.status === statusFilter);

    const handleAcknowledge = async (alert) => {
        if (busyAlertId !== null) return;
        setBusyAlertId(alert.id);
        try {
            await acknowledgeSosAlert(alert.id);
            onToast?.({
                type: "success",
                message: `SOS alert #${alert.id} acknowledged.`,
            });
            onSessionEvent?.(
                "sos",
                `Acknowledged SOS alert from ${
                    alert.reporter?.name || "Member"
                }.`
            );
            await onRefreshAlerts?.();
            if (expandedHistoryId === alert.id) {
                const trail = await fetchSosAlertHistory(alert.id);
                setHistoryByAlertId((p) => ({ ...p, [alert.id]: trail }));
            }
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            onToast?.({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Unable to acknowledge SOS alert."
                ),
            });
        } finally {
            setBusyAlertId(null);
        }
    };

    const handleResolve = async (alert) => {
        if (busyAlertId !== null) return;
        setBusyAlertId(alert.id);
        try {
            await resolveSosAlert(alert.id);
            onToast?.({
                type: "success",
                message: `SOS alert #${alert.id} marked as RESOLVED.`,
            });
            onSessionEvent?.(
                "sos",
                `Resolved SOS alert from ${alert.reporter?.name || "Member"}.`
            );
            await onRefreshAlerts?.();
            if (expandedHistoryId === alert.id) {
                const trail = await fetchSosAlertHistory(alert.id);
                setHistoryByAlertId((p) => ({ ...p, [alert.id]: trail }));
            }
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            onToast?.({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    "Unable to resolve SOS alert."
                ),
            });
        } finally {
            setBusyAlertId(null);
        }
    };

    const toggleHistory = async (alertId) => {
        if (expandedHistoryId === alertId) {
            setExpandedHistoryId(null);
            return;
        }
        setExpandedHistoryId(alertId);
        setHistoryError("");
        setHistoryLoadingId(alertId);
        try {
            const list = await fetchSosAlertHistory(alertId);
            setHistoryByAlertId((prev) => ({ ...prev, [alertId]: list }));
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setHistoryError(
                extractApiErrorMessage(
                    err,
                    "Unable to load status history for this alert."
                )
            );
        } finally {
            setHistoryLoadingId(null);
        }
    };

    return (
        <div className="ts-ws-section-stack">
            {/* Emergency Trigger Banner */}
            <section className="ts-ws-card ts-ws-sos-hero-card">
                <div>
                    <span className="ts-sos-kicker">Emergency Dispatch</span>
                    <h2>Emergency SOS &amp; Incident Response</h2>
                    <p>
                        Triggering an SOS saves a persistent emergency alert for{" "}
                        <strong>{tripTitle}</strong> with your coordinates and
                        broadcasts immediately over{" "}
                        <code>/topic/sos/&#123;tripId&#125;</code>.
                    </p>
                </div>

                <button
                    type="button"
                    className="ts-ws-sos-trigger-lg"
                    onClick={onOpenTriggerModal}
                >
                    <LuShieldAlert size={20} />
                    <span>Trigger SOS Alert</span>
                </button>
            </section>

            {/* SOS Alerts Feed & Management */}
            <section className="ts-ws-card">
                <div className="ts-ws-card-head">
                    <div>
                        <h3>Expedition SOS Alerts</h3>
                        <p>
                            {isTripAdmin
                                ? "Respond to active emergency alerts, review status trails, and resolve incidents."
                                : "Live and historical emergency alerts recorded for this expedition."}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="ts-btn ts-btn--secondary ts-btn--sm"
                        disabled={loading}
                        onClick={onRefreshAlerts}
                    >
                        <LuRefreshCw size={14} />
                        <span>{loading ? "Refreshing..." : "Refresh"}</span>
                    </button>
                </div>

                {/* Urgent Status Counters */}
                <div className="ts-sos-kpi-row">
                    <div className="ts-sos-kpi is-active">
                        <span>Active</span>
                        <strong>{counts.active}</strong>
                    </div>
                    <div className="ts-sos-kpi is-ack">
                        <span>Acknowledged</span>
                        <strong>{counts.acknowledged}</strong>
                    </div>
                    <div className="ts-sos-kpi is-resolved">
                        <span>Resolved</span>
                        <strong>{counts.resolved}</strong>
                    </div>
                </div>

                {/* Filter Tabs */}
                <div className="ts-sos-filters" role="tablist">
                    {STATUS_FILTERS.map((f) => (
                        <button
                            key={f.id}
                            type="button"
                            role="tab"
                            aria-selected={statusFilter === f.id}
                            className={`ts-exp-filter-pill ${
                                statusFilter === f.id ? "is-active" : ""
                            }`}
                            onClick={() => setStatusFilter(f.id)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                {error && (
                    <div
                        className="ts-inline-alert is-error"
                        style={{ marginBottom: 14 }}
                    >
                        <LuCircleAlert size={18} />
                        <span>{error}</span>
                    </div>
                )}

                {loading && alerts.length === 0 ? (
                    <div className="ts-skeleton" style={{ height: 150 }} />
                ) : filteredAlerts.length === 0 ? (
                    <div className="ts-ws-empty-box">
                        <LuShieldCheck size={24} />
                        <p>
                            {alerts.length === 0
                                ? "No SOS alerts have been raised for this expedition."
                                : `No ${statusFilter.toLowerCase()} SOS alerts found.`}
                        </p>
                    </div>
                ) : (
                    <div className="ts-sos-manage-list">
                        {filteredAlerts.map((alert) => {
                            const status = (
                                alert.status || "ACTIVE"
                            ).toUpperCase();
                            const isBusy = busyAlertId === alert.id;
                            const historyOpen = expandedHistoryId === alert.id;
                            const eventsList = historyByAlertId[alert.id] || [];

                            return (
                                <article
                                    key={alert.id}
                                    className={`ts-sos-card is-${status.toLowerCase()}`}
                                >
                                    <div className="ts-sos-card-head">
                                        <div className="ts-sos-reporter">
                                            <span
                                                className={`ts-sos-dot is-${status.toLowerCase()}`}
                                            />
                                            <div>
                                                <strong>
                                                    <LuUser size={14} />{" "}
                                                    {alert.reporter?.name ||
                                                        "Expedition Member"}
                                                </strong>
                                                <span>
                                                    Alert #{alert.id} •{" "}
                                                    {formatDateTime(
                                                        alert.createdAt
                                                    )}
                                                </span>
                                            </div>
                                        </div>

                                        <span
                                            className={`ts-sos-status-pill is-${status.toLowerCase()}`}
                                        >
                                            {status}
                                        </span>
                                    </div>

                                    <div className="ts-sos-card-details">
                                        <div>
                                            <LuMapPin size={14} />
                                            <span>
                                                Location:{" "}
                                                <strong>
                                                    {alert.locationName ||
                                                        "GPS Coordinates"}
                                                </strong>
                                            </span>
                                        </div>
                                        <div>
                                            <LuClock size={14} />
                                            <span>
                                                Coordinates:{" "}
                                                <code>
                                                    {Number(
                                                        alert.latitude
                                                    ).toFixed(5)}
                                                    ,{" "}
                                                    {Number(
                                                        alert.longitude
                                                    ).toFixed(5)}
                                                </code>
                                            </span>
                                        </div>
                                    </div>

                                    {(alert.acknowledgedBy?.name ||
                                        alert.resolvedBy?.name) && (
                                        <div className="ts-sos-audit-summary">
                                            {alert.acknowledgedBy?.name && (
                                                <span>
                                                    Acknowledged by{" "}
                                                    <strong>
                                                        {
                                                            alert.acknowledgedBy
                                                                .name
                                                        }
                                                    </strong>{" "}
                                                    at{" "}
                                                    {formatDateTime(
                                                        alert.acknowledgedAt
                                                    )}
                                                </span>
                                            )}
                                            {alert.resolvedBy?.name && (
                                                <span>
                                                    Resolved by{" "}
                                                    <strong>
                                                        {alert.resolvedBy.name}
                                                    </strong>{" "}
                                                    at{" "}
                                                    {formatDateTime(
                                                        alert.resolvedAt
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    <div className="ts-sos-card-actions">
                                        {isTripAdmin && status === "ACTIVE" && (
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    handleAcknowledge(alert)
                                                }
                                            >
                                                <LuCheck size={14} />
                                                <span>
                                                    {isBusy
                                                        ? "Updating..."
                                                        : "Acknowledge"}
                                                </span>
                                            </button>
                                        )}

                                        {isTripAdmin && status !== "RESOLVED" && (
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--teal ts-btn--sm"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    handleResolve(alert)
                                                }
                                            >
                                                <LuCircleCheck size={14} />
                                                <span>
                                                    {isBusy
                                                        ? "Updating..."
                                                        : "Resolve Alert"}
                                                </span>
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                            onClick={() =>
                                                toggleHistory(alert.id)
                                            }
                                        >
                                            <LuHistory size={14} />
                                            <span>
                                                {historyOpen
                                                    ? "Hide Timeline"
                                                    : "Status Timeline"}
                                            </span>
                                        </button>
                                    </div>

                                    {historyOpen && (
                                        <div className="ts-sos-timeline-box">
                                            {historyLoadingId === alert.id ? (
                                                <span className="ts-sos-timeline-muted">
                                                    Loading timeline...
                                                </span>
                                            ) : historyError ? (
                                                <span className="ts-field-error">
                                                    {historyError}
                                                </span>
                                            ) : eventsList.length === 0 ? (
                                                <span className="ts-sos-timeline-muted">
                                                    No status changes recorded
                                                    yet.
                                                </span>
                                            ) : (
                                                <ul className="ts-sos-timeline-list">
                                                    {eventsList.map((ev) => (
                                                        <li key={ev.id}>
                                                            <strong>
                                                                {ev.previousStatus
                                                                    ? `${ev.previousStatus} → ${ev.status}`
                                                                    : ev.status}
                                                            </strong>{" "}
                                                            by{" "}
                                                            {ev.actor?.name ||
                                                                "Member"}{" "}
                                                            •{" "}
                                                            {formatDateTime(
                                                                ev.createdAt
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

export default TripSosSection;
