
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

let stompClient = null;

export const connectWebSocket = (tripId, onLocationReceived) => {
    const wsUrl =
        import.meta.env.VITE_WS_URL || "http://localhost:8080/ws";

    const socket = new SockJS(wsUrl);

    stompClient = new Client({
        webSocketFactory: () => socket,
        reconnectDelay: 5000,

        onConnect: () => {
            console.log("Connected to WebSocket");

            stompClient.subscribe(
                `/topic/location/${tripId}`,
                (message) => {
                    const data = JSON.parse(message.body);
                    onLocationReceived(data);
                }
            );
        }
    });

    stompClient.activate();
};

export const disconnectWebSocket = () => {
    if (stompClient) {
        stompClient.deactivate();
        stompClient = null;
    }
};
