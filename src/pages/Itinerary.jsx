import { useEffect, useState } from "react";
import axios from "axios";
import "./Itinerary.css";

function Itinerary() {

    const [days, setDays] = useState([]);

    useEffect(() => {

        const fetchItinerary = async () => {

            try {

                const token = localStorage.getItem("token");

                const response = await axios.get(
                    "http://localhost:8080/api/trip/itinerary",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                setDays(response.data);

            } catch (error) {

                console.error(error);

            }

        };

        fetchItinerary();

    }, []);

    return (

        <div className="itinerary-container">

            <h1 className="itinerary-title">
                Spiti Valley Expedition Itinerary
            </h1>

            {days.map((day) => (

                <div className="itinerary-card" key={day.id}>

                    {/* Left Image */}

                    <div className="image-section">

                        <img
                            src={day.image}
                            alt={day.location}
                            className="day-image"
                        />

                    </div>

                    {/* Day Number */}

                    <div className="day-section">

                        <span className="day-text">
                            Day
                        </span>

                        <h1>
                            {day.dayNumber}
                        </h1>

                    </div>

                    {/* Description */}

                    <div className="content-section">

                        <h2 className="route-title">

                            📍 {day.title}

                        </h2>

                        <p className="description">

                            {day.description}

                        </p>

                    </div>

                    {/* Location */}

                    <div className="location-card">

                        <div className="location-icon">

                            📍

                        </div>

                        <span>

                            LOCATION

                        </span>

                        <h3>

                            {day.location}

                        </h3>

                    </div>

                </div>

            ))}

        </div>

    );

}

export default Itinerary;