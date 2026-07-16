import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./Profile.css";

function Profile() {

    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const token = localStorage.getItem("token");

    const [user, setUser] = useState({
        name: "",
        email: "",
        phoneNumber: "",
        pfp: ""
    });

    useEffect(() => {

        const fetchProfile = async () => {

            try {

                const response = await axios.get(
                    "http://localhost:8080/api/profile/me",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                setUser(response.data);

            } catch (err) {
                console.log(err);
            }

        };

        fetchProfile();

    }, [token]);

    const handleFileChange = async (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const formData = new FormData();
        formData.append("file", file);

        try {

            const response = await axios.post(
                "http://localhost:8080/api/profile/upload-pfp",
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "multipart/form-data"
                    }
                }
            );

            setUser({
                ...user,
                pfp: response.data.pfp
            });

        } catch (err) {
            console.log(err);
        }

    };

    return (

        <div className="profile-container">

            <div className="profile-card">

                <h1>My Profile</h1>

                <p className="welcome">
                    Welcome Back 👋
                </p>

                <div className="avatar-container">

                    <img
                        className="avatar-img"
                        src={
                            user.pfp
                                ? user.pfp
                                : "/images/default-avatar.png"
                        }
                        alt="Profile"
                    />

                </div>

                <input
                    type="file"
                    ref={fileInputRef}
                    hidden
                    accept="image/*"
                    onChange={handleFileChange}
                />

                <button
                    className="upload-btn"
                    onClick={() => fileInputRef.current.click()}
                >
                    Upload Profile Picture
                </button>

                <div className="profile-info">

                    <div className="info-row">
                        <span>Name</span>
                        <span>{user.name || "Not Available"}</span>
                    </div>

                    <div className="info-row">
                        <span>Email</span>
                        <span>{user.email || "Not Available"}</span>
                    </div>

                    <div className="info-row">
                        <span>Phone Number</span>
                        <span>{user.phoneNumber || "Not Added"}</span>
                    </div>

                </div>

                <div className="actions">

                    <button
                        onClick={() => navigate("/update-profile")}
                    >
                        Edit Profile
                    </button>

                    <button
                        onClick={() => navigate("/change-password")}
                    >
                        Change Password
                    </button>

                </div>

                <button
                    className="dashboard-btn"
                    onClick={() => navigate("/dashboard")}
                >
                    Dashboard
                </button>

            </div>

        </div>

    );

}

export default Profile;