import { useEffect, useState } from "react";
import api from "../api/axios";

function Trip(){

    const [trip,setTrip]=useState(null);

    useEffect(() => {

    api.get("/trip")
        .then((res) => setTrip(res.data))
        .catch((error) => {
            console.log("Failed to fetch trip:", error);
        });

}, []);

    if(!trip) return <h2>Loading...</h2>;

    return(

        <div>

            <img
            src={trip.coverImage}
            width="100%"
            />

            <h1>{trip.title}</h1>

            <h3>{trip.destination}</h3>

            <p>{trip.description}</p>

            <p>

                {trip.start_date}
                {" - "}
                {trip.end_date}

            </p>

            <p>Status : {trip.status}</p>

        </div>

    );

}

export default Trip;