import api from "./axios";

// Register
export const registerUser = async (userData) => {
    const response = await api.post("/auth/register", userData);
    return response.data;
};

// Login
export const loginUser = async (loginData) => {
    const response = await api.post("/auth/login", loginData);
    return response.data;
};

export const getProfile = async () => {
     const token = localStorage.getItem("token");
    const response = await api.get("/profile/me", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });
    return response.data;
};

export const updateProfile = async (profileData) => {
    const token = localStorage.getItem("token");
    const response = await api.put("/profile/me", profileData, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });
    return response.data;
};

export const changePassword = async (passwordData) => {
    const token = localStorage.getItem("token");
    const response = await api.put("/profile/change-password", passwordData, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });
    return response.data;
};