import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

let stompClient = null;

export const connectWebSocket = (tripId, onLocationReceived) => {

    const socket = new SockJS("http://localhost:8080/ws");

    stompClient = new Client({

        webSocketFactory: () => socket,

        reconnectDelay: 5000,

        onConnect: () => {

            console.log("Connected to WebSocket");

            stompClient.subscribe(

                `/topic/location/1`,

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

    if(stompClient){

        stompClient.deactivate();

    }

};