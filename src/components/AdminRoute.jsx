import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { fetchPlatformAdmins } from "../api/admin";

function AdminRoute({ children }) {
    const token = localStorage.getItem("token");
    const storedRole = localStorage.getItem("globalRole");

    const [status, setStatus] = useState(() => {
        if (!token) return "unauthenticated";
        if (storedRole === "PLATFORM_ADMIN") return "authorized";
        if (storedRole) return "forbidden";
        return "verifying";
    });

    useEffect(() => {
        if (status !== "verifying") return;
        let active = true;

        // Legacy session fallback when token predates globalRole storage
        fetchPlatformAdmins()
            .then(() => {
                if (!active) return;
                localStorage.setItem("globalRole", "PLATFORM_ADMIN");
                setStatus("authorized");
            })
            .catch((err) => {
                if (!active) return;
                const code = err?.response?.status;
                if (code === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("globalRole");
                    localStorage.removeItem("authUser");
                    setStatus("unauthenticated");
                } else {
                    if (code === 403) {
                        localStorage.setItem("globalRole", "USER");
                    }
                    setStatus("forbidden");
                }
            });

        return () => {
            active = false;
        };
    }, [status]);

    if (status === "unauthenticated") {
        return <Navigate to="/login" replace />;
    }

    if (status === "forbidden") {
        return <Navigate to="/explore" replace />;
    }

    if (status === "verifying") {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--ts-bg, #f5f7f6)",
                    color: "var(--ts-ink, #0f1f1c)",
                    fontFamily: "var(--ts-font-sans, sans-serif)",
                    fontWeight: 600,
                }}
            >
                Verifying Platform Admin access...
            </div>
        );
    }

    return children;
}

export default AdminRoute;
