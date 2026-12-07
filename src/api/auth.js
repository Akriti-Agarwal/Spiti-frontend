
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

// Get Profile
export const getProfile = async () => {
    const response = await api.get("/profile/me");
    return response.data;
};

// Update Profile
export const updateProfile = async (profileData) => {
    const response = await api.put("/profile/me", profileData);
    return response.data;
};

// Change Password
export const changePassword = async (passwordData) => {
    const response = await api.put("/profile/change-password", passwordData);
    return response.data;
};
