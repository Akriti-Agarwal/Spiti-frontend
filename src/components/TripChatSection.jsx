import { useEffect, useMemo, useRef, useState } from "react";
import {
    LuCircleAlert,
    LuMessageSquare,
    LuRefreshCw,
    LuSend,
    LuWifi,
    LuWifiOff,
} from "react-icons/lu";
import { resolveMediaUrl } from "../api/axios";

const getInitials = (name) =>
    (name || "M")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("");

const formatChatTime = (val) => {
    if (!val) return "";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
};

function TripChatSection({
    messages = [],
    totalElements = 0,
    hasMoreOlder = false,
    loading = false,
    loadingOlder = false,
    error = "",
    wsStatus = "disconnected",
    currentUserId = null,
    tripMembers = [],
    onLoadOlder,
    onRetryLoad,
    onReconnectWs,
    onSendMessage,
}) {
    const [draft, setDraft] = useState("");
    const [sendError, setSendError] = useState("");
    const endRef = useRef(null);
    const prevCountRef = useRef(0);

    const avatarByUserId = useMemo(
        () =>
            new Map(
                (tripMembers || []).map((m) => [
                    String(m.id ?? m.userId),
                    resolveMediaUrl(m.profilePicture || m.pfp),
                ])
            ),
        [tripMembers]
    );

    const chronologicalMessages = useMemo(
        () =>
            [...messages].sort((a, b) => {
                const ta = new Date(a.createdAt || 0).getTime();
                const tb = new Date(b.createdAt || 0).getTime();
                if (ta !== tb) return ta - tb;
                return Number(a.id || 0) - Number(b.id || 0);
            }),
        [messages]
    );

    useEffect(() => {
        if (
            chronologicalMessages.length > prevCountRef.current &&
            !loadingOlder
        ) {
            endRef.current?.scrollIntoView({ behavior: "smooth" });
        }
        prevCountRef.current = chronologicalMessages.length;
    }, [chronologicalMessages.length, loadingOlder]);

    const wsConnected = wsStatus === "connected";

    const handleSend = (e) => {
        e?.preventDefault();
        setSendError("");
        const text = draft.trim();
        if (!text) return;
        if (text.length > 2000) {
            setSendError("Messages must be 2000 characters or fewer.");
            return;
        }
        if (!wsConnected) {
            setSendError(
                "WebSocket is disconnected. Reconnect before sending messages."
            );
            return;
        }
        try {
            onSendMessage?.(text);
            setDraft("");
        } catch (err) {
            setSendError(
                err?.message || "Unable to send chat message right now."
            );
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <section className="ts-ws-card ts-chat-shell">
            <div className="ts-ws-card-head">
                <div>
                    <h2>Expedition Group Chat</h2>
                    <p>
                        Private real-time messaging for approved expedition
                        members ({totalElements}{" "}
                        {totalElements === 1 ? "message" : "messages"}).
                    </p>
                </div>

                <div className="ts-chat-head-actions">
                    <span
                        className={`ts-ws-conn-pill is-${wsStatus}`}
                        title="WebSocket chat status"
                    >
                        {wsConnected ? (
                            <LuWifi size={14} />
                        ) : (
                            <LuWifiOff size={14} />
                        )}
                        <span>{wsConnected ? "Live Chat" : wsStatus}</span>
                    </span>
                    {!wsConnected && (
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            onClick={onReconnectWs}
                        >
                            <LuRefreshCw size={14} />
                            <span>Reconnect</span>
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div
                    className="ts-inline-alert is-error"
                    style={{ marginBottom: 12 }}
                >
                    <LuCircleAlert size={17} />
                    <span style={{ flex: 1 }}>{error}</span>
                    <button
                        type="button"
                        className="ts-btn ts-btn--secondary ts-btn--sm"
                        onClick={onRetryLoad}
                    >
                        Retry
                    </button>
                </div>
            )}

            <div className="ts-chat-viewport">
                {hasMoreOlder && (
                    <div className="ts-chat-older-wrap">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            disabled={loadingOlder}
                            onClick={onLoadOlder}
                        >
                            {loadingOlder
                                ? "Loading earlier messages..."
                                : "Load Earlier Messages"}
                        </button>
                    </div>
                )}

                {loading && chronologicalMessages.length === 0 ? (
                    <div className="ts-chat-loading">
                        <div className="ts-skeleton" style={{ height: 54 }} />
                        <div className="ts-skeleton" style={{ height: 54 }} />
                    </div>
                ) : chronologicalMessages.length === 0 ? (
                    <div className="ts-ws-empty-box">
                        <LuMessageSquare size={26} />
                        <p>
                            No messages yet. Start coordinating with your trip
                            crew below.
                        </p>
                    </div>
                ) : (
                    <div className="ts-chat-messages">
                        {chronologicalMessages.map((msg) => {
                            const senderId = msg.sender?.userId;
                            const isOwn =
                                currentUserId !== null &&
                                currentUserId !== undefined &&
                                String(senderId) === String(currentUserId);
                            const avatar = avatarByUserId.get(String(senderId));
                            const senderName =
                                msg.sender?.name || "Trip Member";

                            return (
                                <div
                                    key={msg.id}
                                    className={`ts-chat-row ${
                                        isOwn ? "is-own" : "is-other"
                                    }`}
                                >
                                    {!isOwn && (
                                        <div className="ts-chat-avatar">
                                            {avatar ? (
                                                <img
                                                    src={avatar}
                                                    alt={senderName}
                                                />
                                            ) : (
                                                <span>
                                                    {getInitials(senderName)}
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    <div className="ts-chat-bubble-col">
                                        <div className="ts-chat-meta">
                                            <strong>
                                                {isOwn ? "You" : senderName}
                                            </strong>
                                            <span>
                                                {formatChatTime(msg.createdAt)}
                                            </span>
                                        </div>
                                        <div className="ts-chat-bubble">
                                            {msg.content}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={endRef} />
                    </div>
                )}
            </div>

            {sendError && (
                <p className="ts-field-error" style={{ marginTop: 8 }}>
                    {sendError}
                </p>
            )}

            <form className="ts-chat-composer" onSubmit={handleSend}>
                <textarea
                    rows={2}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => {
                        setDraft(e.target.value);
                        if (sendError) setSendError("");
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        wsConnected
                            ? "Write a message to your expedition crew... (Enter to send)"
                            : "Waiting for WebSocket connection to send messages..."
                    }
                />
                <div className="ts-chat-composer-right">
                    <span className="ts-chat-char-count">
                        {draft.length}/2000
                    </span>
                    <button
                        type="submit"
                        className="ts-btn ts-btn--primary ts-btn--sm"
                        disabled={!wsConnected || !draft.trim()}
                    >
                        <LuSend size={14} />
                        <span>Send</span>
                    </button>
                </div>
            </form>
        </section>
    );
}

export default TripChatSection;
