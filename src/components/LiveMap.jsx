
import { useEffect } from "react";
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    useMap
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";


const icon = new L.Icon({
    iconUrl:
        "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl:
        "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});


// Automatically show all travellers when they join
function FitMapToUsers({ liveLocations, userIds }) {
    const map = useMap();

    useEffect(() => {
        const validLocations = liveLocations.filter(
            location =>
                Number.isFinite(Number(location.latitude)) &&
                Number.isFinite(Number(location.longitude))
        );

        if (validLocations.length === 0) return;

        const bounds = L.latLngBounds(
            validLocations.map(location => [
                Number(location.latitude),
                Number(location.longitude)
            ])
        );

        if (validLocations.length === 1) {
            map.setView(bounds.getCenter(), 13);
        } else {
            map.fitBounds(bounds, {
                padding: [50, 50],
                maxZoom: 13
            });
        }

    }, [map, userIds]);

    return null;
}


function LiveMap({ liveLocations }) {

    if (!liveLocations || liveLocations.length === 0) {
        return (
            <div style={{
                height: "450px",
                width: "100%",
                borderRadius: "20px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                background: "#eee"
            }}>
                Waiting for GPS data...
            </div>
        );
    }

    const validLocations = liveLocations.filter(
        location =>
            Number.isFinite(Number(location.latitude)) &&
            Number.isFinite(Number(location.longitude))
    );

    if (validLocations.length === 0) {
        return <div>Waiting for valid GPS coordinates...</div>;
    }

    const center = [
        Number(validLocations[0].latitude),
        Number(validLocations[0].longitude)
    ];

    const userIds = validLocations
        .map(location => location.userId)
        .sort()
        .join(",");

    return (
        <MapContainer
            center={center}
            zoom={13}
            style={{
                height: "450px",
                width: "100%",
                borderRadius: "20px"
            }}
        >

            <FitMapToUsers
                liveLocations={validLocations}
                userIds={userIds}
            />

            <TileLayer
                attribution="© OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {validLocations.map(location => (
                <Marker
                    key={location.userId}
                    position={[
                        Number(location.latitude),
                        Number(location.longitude)
                    ]}
                    icon={icon}
                >
                    <Popup>
                        <div>
                            <h3>👤 {location.name}</h3>
                            <p>📍 {location.locationName}</p>
                            <p>🚗 Speed: {location.speed} km/h</p>
                            <p>🧭 Heading: {location.heading}°</p>
                            <p>
                                🟢 Status:{" "}
                                {location.online ? "Online" : "Offline"}
                            </p>
                            <p>
                                Updated:{" "}
                                {new Date(
                                    location.updatedAt
                                ).toLocaleTimeString()}
                            </p>
                        </div>
                    </Popup>
                </Marker>
            ))}

        </MapContainer>
    );
}

export default LiveMap;
