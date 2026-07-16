import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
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


function LiveMap({ liveLocations }) {


    // No locations yet
    if (!liveLocations || liveLocations.length === 0) {
        return (
            <div
                style={{
                    height: "450px",
                    width: "100%",
                    borderRadius: "20px",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    background: "#eee"
                }}
            >
                Waiting for GPS data...
            </div>
        );
    }


    // Use first traveller as initial map center
    const center = [
        liveLocations[0].latitude,
        liveLocations[0].longitude
    ];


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

            <TileLayer

                attribution="© OpenStreetMap contributors"

                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"

            />


            {
                liveLocations.map((location, index) => (

                    <Marker

                        key={index}

                        position={[
                            location.latitude,
                            location.longitude
                        ]}

                        icon={icon}

                    >

                        <Popup>

                            <div>

                                <h3>
                                    👤 {location.name}
                                </h3>


                                <p>
                                    📍 {location.locationName}
                                </p>


                                <p>
                                    🚗 Speed:
                                    {" "}
                                    {location.speed} km/h
                                </p>


                                <p>
                                    🧭 Heading:
                                    {" "}
                                    {location.heading}°
                                </p>


                                <p>
                                    🟢 Status:
                                    {" "}
                                    {location.online
                                        ? "Online"
                                        : "Offline"}
                                </p>


                                <p>
                                    Updated:
                                    {" "}
                                    {
                                        new Date(
                                            location.updatedAt
                                        ).toLocaleTimeString()
                                    }
                                </p>


                            </div>

                        </Popup>


                    </Marker>

                ))
            }


        </MapContainer>

    );

}


export default LiveMap;