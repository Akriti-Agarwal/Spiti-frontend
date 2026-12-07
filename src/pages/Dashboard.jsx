import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./Dashboard.css";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/axios";
import { updateLocation } from "../api/location";
import { fetchDashboard } from "../api/dashboard";
import LiveMap from "../components/LiveMap";
import {
    connectWebSocket,
    disconnectWebSocket
} from "../services/websocket";

function Dashboard() {
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [trip, setTrip] = useState(null);
    const [members, setMembers] = useState([]);
    const [liveLocations, setLiveLocations] = useState([]);
    const [sosAlert, setSosAlert] = useState(null);

    const loadDashboard = async () => {
        try {
            const data = await fetchDashboard();
            console.log("Dashboard data:", data);
            setDashboard(data);
        } catch (error) {
            console.log(error);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
    loadDashboard();
}, []);
    const sendSOS = async () => {
    navigator.geolocation.getCurrentPosition(async (position) => {
        await axios.post(
            "http://localhost:8080/api/sos",
            {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                locationName: "Near Hikkim"
            },
            {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`
                }
            }
        );
    });
};

    useEffect(() => {
        const token = localStorage.getItem("token");

        api
    .get("/trip")
    .then((response) => setTrip(response.data))
    .catch(console.log);
        api
    .get("/members")
    .then((response) => {
        console.log("Members:", response.data);
        setMembers(response.data);
    })
    .catch(console.log);
    }, []);
    useEffect(() => {

    console.log("GPS tracking started");

    if (!dashboard) return;

    if (!navigator.geolocation) {
        console.log("Geolocation not supported");
        return;
    }


    const watchId = navigator.geolocation.watchPosition(

        async (position) => {

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;


            console.log(
                "Sending location:",
                latitude,
                longitude
            );


            try {

                await updateLocation({
                    latitude,
                    longitude
                });


            } catch(error){

                console.log(
                    "Location update failed",
                    error
                );

            }


        },


        (error)=>{

            console.log(
                "GPS Error:",
                error
            );

        },


        {
            enableHighAccuracy:true,
            timeout:10000,
            maximumAge:0
        }

    );


    return () => {

        navigator.geolocation.clearWatch(watchId);

    };


}, [dashboard]);
   

useEffect(() => {

    if (!dashboard) return;

    connectWebSocket(1, (receivedLocation) => {

        console.log("Received:", receivedLocation);

        setLiveLocations((prev) => [
            ...prev.filter(
                (loc) => loc.userId !== receivedLocation.userId
            ),
            receivedLocation
        ]);

    });

    return () => {
        disconnectWebSocket();
    };

}, [dashboard]);


useEffect(() => {

    if (!dashboard) return;

    api.get("/location/current/1")
        .then((response) => {

            console.log("Initial locations:", response.data);

            setLiveLocations((prev) => {

                const locationsMap = new Map(
                    prev.map((loc) => [loc.userId, loc])
                );

                response.data.forEach((location) => {
                    if (!locationsMap.has(location.userId)) {
                        locationsMap.set(location.userId, location);
                    }
                });

                return Array.from(locationsMap.values());
            });

        })
        .catch((error) => {
            console.log("Failed to fetch initial locations:", error);
        });

}, [dashboard]);

    const logout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    const onlineMembers = members.filter(
        (member) => member.online === true
    ).length;

    if (loading) {
        return <h2>Loading...</h2>;
    }

    return (
        <div className="dashboard">
            <div className="dashboard-overlay">
                <Navbar />

                <div className="dashboard-content">
                    <div className="welcome">
                        <h1>🏔 {dashboard.title}</h1>
                        <p>Expedition Management Dashboard</p>
                    </div>

                    {trip && (
                        <div className="hero-trip-card">
                            <div
                                className="hero-image"
                                style={{
                                    backgroundImage: `url(${trip.coverImage})`
                                }}
                            >
                                <div className="hero-overlay">
                                    <div className="trip-header">
                                        <h2>{trip.title}</h2>

                                        <div className="trip-badges">
                                            <span className="status-badge">
                                                {trip.status}
                                            </span>

                                            <span className="official-badge">
                                                ⭐ Official Expedition
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="overview-grid">
                        <div className="overview-card">
                            <h3>📍</h3>
                            <span>Current Location</span>
                            <strong>
                                {liveLocations.length > 0
    ? liveLocations[liveLocations.length - 1].locationName
    : dashboard.currentLocation}
                            </strong>
                        </div>

                        <div className="overview-card">
                            <h3>📅</h3>
                            <span>Expedition Day</span>
                            <strong>
                                Day {dashboard.currentDay} of {dashboard.totalDays}
                            </strong>
                        </div>

                        <div className="overview-card">
                            <h3>👥</h3>
                            <span>Members Online</span>
                            <strong>
                                {onlineMembers} / {members.length}
                            </strong>
                        </div>

                        <div className="overview-card">
                            <h3>🌤</h3>
                            <span>Weather</span>
                            <strong>{dashboard.weather}</strong>
                        </div>

                        <div className="overview-card">
                            <h3>🚐</h3>
                            <span>Distance</span>
                            <strong>340 km</strong>
                        </div>

                        <div className="overview-card">
                            <h3>⛰</h3>
                            <span>Progress</span>
                            <strong>{dashboard.progress}%</strong>
                        </div>
                    </div>

                    {/* <div className="gps-card">
                        <h3>🚶 Live GPS</h3>
                        {liveLocations.length > 0 ? (

    liveLocations.map((location,index)=>( */}

        {/* // <div key={index} className="gps-member">

        //     <strong>
        //         {location.name}
        //     </strong>

        //     <p>
        //         📍 {location.locationName}
        //     </p>

        //     <p>
        //         Speed : {location.speed} km/h
        //     </p>

        //     <p>
        //         Updated :
        //         {" "}
        //         {new Date( */}
        {/* //             location.updatedAt
        //         ).toLocaleTimeString()}
        //     </p>

        // </div>

//     ))

// ) : (

//     <strong>
//         Waiting for GPS...
//     </strong> */}

{/* // )} */}
                    {/* //</div> */}
                    <div className="map-section">

    <h2 className="section-title">
        Live Expedition Map
    </h2>

    <LiveMap liveLocations={liveLocations} />

</div>

                    <h2 className="section-title">
                        Quick Actions
                    </h2>

                    <div className="quick-actions"></div>
                    <div className="quick-actions">
    <div
        className="action-card"
        onClick={() => navigate("/itinerary")}
    >
        🗺
        <p>Itinerary</p>
    </div>

    <div
        className="action-card"
        onClick={() => navigate("/members")}
    >
        👥
        <p>Members</p>
    </div>

    <div className="action-card">
        💬
        <p>Chat</p>
    </div>

    <div className="action-card">
        💰
        <p>Expenses</p>
    </div>

    <div className="action-card">
        📸
        <p>Gallery</p>
    </div>

    <div className="action-card">
        📢
        <p>Notifications</p>
    </div>
</div>
<div className="dashboard-bottom">
    <div className="side-actions">
        <div
            className="small-card"
            onClick={() => navigate("/profile")}
        >
            👤
            <p>My Profile</p>
        </div>

        <div
            className="small-card"
            onClick={logout}
        >
            🚪
            <p>Logout</p>
        </div>
    </div>
</div>

</div>

<Footer />

</div>
</div>
)}

export default Dashboard;