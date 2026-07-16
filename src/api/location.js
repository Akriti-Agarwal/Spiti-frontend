import axios from "axios";

export const updateLocation = async(data)=>{
    const token = localStorage.getItem("token");

    console.log("LOCATION TOKEN:", token);

    return axios.post(
        `http://localhost:8080/api/location/update/1`,
        data,
        {
            headers:{
                Authorization:
                `Bearer ${localStorage.getItem("token")}`
            }
        }
    );

};