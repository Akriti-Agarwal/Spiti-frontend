import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { BACKEND_ORIGIN } from "../api/axios";

let stompClient = null;

/**
 * Connects STOMP over SockJS for real-time trip GPS, SOS, and Group Chat broadcasts.
 * Supports both legacy positional signature `connectWebSocket(tripId, onLocation)`
 * and options object `{ tripId, onLocationReceived, onSosReceived, onChatReceived, onStatusChange, onConnected }`.
 */
export const connectWebSocket = (tripIdOrOptions, legacyOnLocation) => {
    const options =
        typeof tripIdOrOptions === "object" && tripIdOrOptions !== null
            ? tripIdOrOptions
            : {
                  tripId: tripIdOrOptions,
                  onLocationReceived: legacyOnLocation,
              };

    const {
        tripId,
        onLocationReceived,
        onSosReceived,
        onChatReceived,
        onStatusChange,
        onConnected,
    } = options;
    if (!tripId) return;

    if (stompClient) {
        stompClient.deactivate();
        stompClient = null;
    }

    const rawWsUrl = (import.meta.env.VITE_WS_URL || "")
        .trim()
        .replace(/\/+$/, "");
    const wsUrl = rawWsUrl
        ? rawWsUrl.endsWith("/ws")
            ? rawWsUrl
            : `${rawWsUrl}/ws`
        : `${BACKEND_ORIGIN}/ws`;
    const initialToken = localStorage.getItem("token");

    let hasConnectedOnce = false;
    let lastErrorMessage = "";

    onStatusChange?.("connecting", "");

    const client = new Client({
        webSocketFactory: () => new SockJS(wsUrl),
        connectHeaders: initialToken
            ? { Authorization: `Bearer ${initialToken}` }
            : {},
        reconnectDelay: 5000,
        beforeConnect: () => {
            const latestToken = localStorage.getItem("token");
            client.connectHeaders = latestToken
                ? { Authorization: `Bearer ${latestToken}` }
                : {};
        },
        onConnect: () => {
            const isReconnect = hasConnectedOnce;
            hasConnectedOnce = true;
            lastErrorMessage = "";
            onStatusChange?.("connected", "");

            if (onLocationReceived) {
                client.subscribe(`/topic/location/${tripId}`, (message) => {
                    try {
                        const data = JSON.parse(message.body);
                        onLocationReceived(data);
                    } catch {
                        // ignore malformed frame
                    }
                });
            }

            if (onSosReceived) {
                client.subscribe(`/topic/sos/${tripId}`, (message) => {
                    try {
                        const data = JSON.parse(message.body);
                        onSosReceived(data);
                    } catch {
                        // ignore malformed frame
                    }
                });
            }

            if (onChatReceived) {
                client.subscribe(`/topic/chat/${tripId}`, (message) => {
                    try {
                        const data = JSON.parse(message.body);
                        onChatReceived(data);
                    } catch {
                        // ignore malformed frame
                    }
                });
            }

            onConnected?.({ tripId, isReconnect });
        },
        onWebSocketClose: () => {
            onStatusChange?.("reconnecting", lastErrorMessage);
        },
        onStompError: (frame) => {
            lastErrorMessage =
                frame?.headers?.message || "WebSocket authorization error";
            onStatusChange?.("error", lastErrorMessage);
        },
        onWebSocketError: () => {
            lastErrorMessage = "WebSocket connection failed";
            onStatusChange?.("error", lastErrorMessage);
        },
    });

    stompClient = client;
    client.activate();
};

/**
 * Publishes a group chat message to STOMP destination `/app/chat/{tripId}/send`.
 */
export const sendTripChatMessage = (tripId, content) => {
    if (!stompClient || !stompClient.connected) {
        throw new Error("Real-time WebSocket is not connected yet.");
    }
    stompClient.publish({
        destination: `/app/chat/${tripId}/send`,
        body: JSON.stringify({ content }),
    });
};

export const disconnectWebSocket = () => {
    if (stompClient) {
        const current = stompClient;
        stompClient = null;
        current.deactivate();
    }
};
