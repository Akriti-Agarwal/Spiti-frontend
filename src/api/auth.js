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

// Get Current User Profile (ProfileController: GET /api/profile/me)
export const getProfile = async () => {
    const response = await api.get("/profile/me");
    return response.data;
};

// Update Profile (AuthController: PUT /api/auth/me)
// Supported fields in UpdateProfileRequestDTO: { name, phoneNumber }
export const updateProfile = async (profileData) => {
    const response = await api.put("/auth/me", profileData);
    return response.data;
};

// Upload Profile Picture (ProfileController: POST /api/profile/upload-pfp)
export const uploadProfilePicture = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/profile/upload-pfp", formData);
    return response.data;
};

// Change Password (AuthController: PUT /api/auth/change-password)
// Supported fields in ChangePasswordRequestDTO: { oldPassword, newPassword }
export const changePassword = async (passwordData) => {
    const response = await api.put("/auth/change-password", passwordData);
    return response.data;
};
