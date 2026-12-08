import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../api/auth";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import "./Login.css";
import loginBg from "../assets/dashboard-bg.jpg";

function Login() {

    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async (e) => {

        e.preventDefault();

        try {

            const response = await loginUser({
                email,
                password
            });

            localStorage.setItem("token", response.token);
            navigate("/Dashboard");

        } catch (error) {

            alert(
                error.response?.data?.message ||
                "Invalid Email or Password"
            );

        }

    };

    return (
    <div
    className="login-page"
    style={{
        backgroundImage: `url(${loginBg})`
    }}
>
        <div className="login-overlay">

            <div className="login-card">

                <h1>Login</h1>
                <p>Welcome Back</p>

                <form onSubmit={handleLogin}>

                    <input
                        type="email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />

                    <div className="password-container">

    <input
        type={showPassword ? "text" : "password"}
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
    />

    <button
        type="button"
        className="eye-btn"
        onClick={() => setShowPassword(!showPassword)}
    >
        {showPassword ? <FaEyeSlash /> : <FaEye />}
    </button>

</div>

                    <button type="submit">
                        Login
                    </button>

                </form>

                <div className="register-link">
                    <button onClick={() => navigate("/register")}>
                        Register
                    </button>
                </div>

            </div>

        </div>
    </div>
);
}

export default Login;