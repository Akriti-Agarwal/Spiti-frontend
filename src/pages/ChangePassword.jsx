import { useState } from "react";
import api from "../api/axios";
import { useNavigate } from "react-router-dom";
import "./ChangePassword.css";

function ChangePassword() {

    const navigate = useNavigate();

    const [passwords, setPasswords] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
    });

    const handleChange = (e) => {

        setPasswords({
            ...passwords,
            [e.target.name]: e.target.value
        });

    };

    
const handleSubmit = async (e) => {

    e.preventDefault();

    if (passwords.newPassword !== passwords.confirmPassword) {
        alert("New Password and Confirm Password do not match.");
        return;
    }

    try {

        await api.put(
            "/auth/change-password",
            {
                oldPassword: passwords.currentPassword,
                newPassword: passwords.newPassword
            }
        );

        alert("Password Changed Successfully!");

        navigate("/profile");

    } catch (error) {

        console.log(error);

        alert(
            error.response?.data ||
            "Unable to change password."
        );

    }

};


    return (

        <div className="change-password-container">

            <div className="change-password-card">

                <h1>Change Password</h1>

                <p className="subtitle">
                    Keep your account secure.
                </p>

                <form onSubmit={handleSubmit}>

                    <div className="input-group">

                        <label>Current Password</label>

                        <input
                            type="password"
                            name="currentPassword"
                            value={passwords.currentPassword}
                            onChange={handleChange}
                            required
                        />

                    </div>

                    <div className="input-group">

                        <label>New Password</label>

                        <input
                            type="password"
                            name="newPassword"
                            value={passwords.newPassword}
                            onChange={handleChange}
                            required
                        />

                    </div>

                    <div className="input-group">

                        <label>Confirm New Password</label>

                        <input
                            type="password"
                            name="confirmPassword"
                            value={passwords.confirmPassword}
                            onChange={handleChange}
                            required
                        />

                    </div>

                    <div className="button-group">

                        <button
                            className="save-btn"
                            type="submit"
                        >
                            Change Password
                        </button>

                        <button
                            type="button"
                            className="cancel-btn"
                            onClick={() => navigate("/profile")}
                        >
                            Cancel
                        </button>

                    </div>

                </form>

            </div>

        </div>

    );

}

export default ChangePassword;