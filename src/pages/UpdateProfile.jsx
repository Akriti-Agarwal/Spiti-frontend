import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./UpdateProfile.css";

function UpdateProfile() {

    const navigate = useNavigate();

    const [user, setUser] = useState({
        name: "",
        email: "",
        phoneNumber: "",
        pfp: ""
    });

    useEffect(() => {

        const fetchProfile = async () => {

            try {

                const token = localStorage.getItem("token");

                const response = await axios.get(
                    "http://localhost:8080/api/users/me",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                setUser(response.data);

            } catch (error) {
                console.log(error);
            }

        };

        fetchProfile();

    }, []);

    const handleChange = (e) => {

        setUser({
            ...user,
            [e.target.name]: e.target.value
        });

    };

    const handleSubmit = async (e) => {

        e.preventDefault();

        try {

            const token = localStorage.getItem("token");

            await axios.put(
                "http://localhost:8080/api/auth/me",
                {
                    name: user.name,
                    phoneNumber: user.phoneNumber
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            alert("Profile Updated Successfully!");

            navigate("/profile");

        } catch (error) {

            console.log(error);

            alert(
                error.response?.data?.message ||
                "Unable to update profile"
            );

        }

    };

    return (

        <div className="update-container">

            <div className="update-card">

                <h1>Update Your Profile</h1>

                <p className="subtitle">
                    Keep your information up to date.
                </p>


                <form onSubmit={handleSubmit}>

                    <div className="input-group">

                        <label>Name</label>

                        <input
                            type="text"
                            name="name"
                            value={user.name}
                            onChange={handleChange}
                        />

                    </div>

                    <div className="input-group">

                        <label>Email</label>

                        <input
                            type="email"
                            value={user.email}
                            disabled
                        />

                    </div>

                    <div className="input-group">

                        <label>Phone Number</label>

                        <input
                            type="text"
                            name="phoneNumber"
                            value={user.phoneNumber}
                            onChange={handleChange}
                        />

                    </div>

                    <div className="button-group">

                        <button
                            className="save-btn"
                            type="submit"
                        >
                            Save Changes
                        </button>

                        <button
                            className="cancel-btn"
                            type="button"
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

export default UpdateProfile;