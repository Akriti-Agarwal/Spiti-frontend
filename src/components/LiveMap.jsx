import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getLocationFreshness } from "../utils/locationUtils";

const markerIcon = new L.Icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
});

const formatTimestamp = (raw) => {
    if (!raw) return "Unknown";
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return String(raw);
    return parsed.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
};

function FitMapToUsers({ validLocations, userIds }) {
    const map = useMap();

    useEffect(() => {
        if (!validLocations.length) return;

        const bounds = L.latLngBounds(
            validLocations.map((loc) => [Number(loc.latitude), Number(loc.longitude)])
        );

        if (validLocations.length === 1) {
            map.setView(bounds.getCenter(), 13);
        } else {
            map.fitBounds(bounds, {
                padding: [48, 48],
                maxZoom: 13,
            });
        }
        // Only refit bounds when the set of tracked userIds changes so user pan/zoom is preserved
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, userIds]);

    return null;
}

function FocusSelectedUser({ selectedLocation }) {
    const map = useMap();

    useEffect(() => {
        if (!selectedLocation) return;
        const lat = Number(selectedLocation.latitude);
        const lng = Number(selectedLocation.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
            map.flyTo([lat, lng], 14, { duration: 0.7 });
        }
    }, [map, selectedLocation]);

    return null;
}

function LiveMap({ liveLocations = [], selectedUserId = null }) {
    const validLocations = useMemo(
        () =>
            (liveLocations || []).filter(
                (loc) =>
                    Number.isFinite(Number(loc?.latitude)) &&
                    Number.isFinite(Number(loc?.longitude))
            ),
        [liveLocations]
    );

    const userIds = useMemo(
        () =>
            validLocations
                .map((loc) => String(loc.userId))
                .sort()
                .join(","),
        [validLocations]
    );

    const selectedLocation = useMemo(() => {
        if (!selectedUserId) return null;
        return (
            validLocations.find(
                (loc) => String(loc.userId) === String(selectedUserId)
            ) || null
        );
    }, [validLocations, selectedUserId]);

    if (validLocations.length === 0) {
        return (
            <div className="ts-map-empty">
                <p>
                    <strong>No live GPS coordinates shared yet.</strong>
                </p>
                <span>
                    Approved expedition members who enable location sharing will appear
                    on this map in real time.
                </span>
            </div>
        );
    }

    const center = [
        Number(validLocations[0].latitude),
        Number(validLocations[0].longitude),
    ];

    return (
        <MapContainer
            center={center}
            zoom={13}
            className="ts-leaflet-container"
            style={{
                height: "440px",
                width: "100%",
                borderRadius: "16px",
            }}
        >
            <FitMapToUsers validLocations={validLocations} userIds={userIds} />
            <FocusSelectedUser selectedLocation={selectedLocation} />

            <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {validLocations.map((location) => {
                const freshness = getLocationFreshness(location);
                return (
                    <Marker
                        key={location.userId}
                        position={[
                            Number(location.latitude),
                            Number(location.longitude),
                        ]}
                        icon={markerIcon}
                    >
                        <Popup>
                            <div className="ts-map-popup">
                                <div className="ts-map-popup-head">
                                    <strong>{location.name || "Expedition Member"}</strong>
                                    <span className={`ts-gps-pill is-${freshness.key.toLowerCase()}`}>
                                        {freshness.label}
                                    </span>
                                </div>
                                <p>{location.locationName || "GPS Position"}</p>
                                <p>
                                    Coords: {Number(location.latitude).toFixed(4)},{" "}
                                    {Number(location.longitude).toFixed(4)}
                                </p>
                                {location.speed !== null && location.speed !== undefined && (
                                    <p>Speed: {Number(location.speed).toFixed(1)} km/h</p>
                                )}
                                {location.heading !== null && location.heading !== undefined && (
                                    <p>Heading: {Math.round(Number(location.heading))}&deg;</p>
                                )}
                                <p className="ts-map-popup-time">
                                    Updated: {formatTimestamp(location.updatedAt)}
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                );
            })}
        </MapContainer>
    );
}

export default LiveMap;
