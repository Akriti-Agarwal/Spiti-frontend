import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { registerUser } from "../api/auth";
import "./Register.css";
function Register() {

    const navigate = useNavigate();
 
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const handleRegister = async (e) => {

        e.preventDefault();

        if (name.trim() === "") {
            alert("Please enter your name.");
            return;
        }

        if (email.trim() === "") {
            alert("Please enter your email.");
            return;
        }

        const emailRegex =
            /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

        if (!emailRegex.test(email)) {
            alert("Please enter a valid email.");
            return;
        }

        if (password.length < 8) {
            alert("Password must be at least 8 characters.");
            return;
        }

        try {

            const response = await registerUser({
                name,
                email,
                phoneNumber,
                password
            });

            alert(response.message || "Registration Successful!");

            setName("");
            setEmail("");
            setPassword("");
            
            navigate("/login");

        } catch (error) {

            if (error.response?.status === 409) {
                alert("Email already exists.");
            } else {
                alert(error.response?.data?.message || "Registration Failed.");
            }
        }      
    };

    return (

<div className="register-page">

    <div className="register-overlay">

        <div className="register-card">

            <h1>Create Account 🌄</h1>

            <p>Join TripSync and start exploring Spiti Valley</p>

            <form onSubmit={handleRegister}>

                <input
                    type="text"
                    name="name"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />

                <input
                    type="email"
                    name="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />

                <input
                    type="password"
                    name="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />

                <input
                   type="tel"
                   placeholder="Phone Number"
                   value={phoneNumber}
                   onChange={(e) => setPhoneNumber(e.target.value)}
                   />

                <button type="submit">

                    Register

                </button>

            </form>

            <div className="login-link">

                Already have an account?

                <a href="/login">

                    Login

                </a>

            </div>

        </div>

    </div>

</div>

);
}

export default Register;