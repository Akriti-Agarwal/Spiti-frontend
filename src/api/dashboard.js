import axios from "axios";

const API = "http://localhost:8080/api/dashboard";

export const fetchDashboard = async () => {

    const token = localStorage.getItem("token");

    const response = await axios.get(API, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    return response.data;
};