import { useNavigate } from "react-router-dom";

function Home() {

    const navigate = useNavigate();
    const token = localStorage.getItem("token");

    return (

        <div
            className="flex flex-col items-center justify-center min-h-screen text-white"
        >

            <h1 className="text-5xl font-bold">
                TripSync ✈️
            </h1>

            <p className="mt-3 text-gray-300">
                Your Travel Companion
            </p>

            <div className="mt-8 flex gap-4">

                {token ? (

                    <>
                        <button
                            onClick={() => navigate("/dashboard")}
                            className="bg-blue-600 px-5 py-2 rounded"
                        >
                            Dashboard
                        </button>

                        <button
                            onClick={() => navigate("/profile")}
                            className="bg-green-600 px-5 py-2 rounded"
                        >
                            Profile
                        </button>

                    </>

                ) : (

                    <>
                        <button
                            onClick={() => navigate("/login")}
                            className="bg-blue-600 px-5 py-2 rounded"
                        >
                            Login
                        </button>

                        <button
                            onClick={() => navigate("/register")}
                            className="bg-green-600 px-5 py-2 rounded"
                        >
                            Register
                        </button>

                    </>

                )}

            </div>

        </div>

    );
}

export default Home;