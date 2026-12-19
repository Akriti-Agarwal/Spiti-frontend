import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
    LuMountain,
    LuChevronDown,
    LuUser,
    LuSettings,
    LuKeyRound,
    LuCompass,
    LuLogOut,
    LuMenu,
    LuX,
    LuMap,
    LuBell,
    LuPencil,
    LuInfo,
    LuShieldCheck,
} from "react-icons/lu";
import { getProfile } from "../api/auth";
import { resolveMediaUrl } from "../api/axios";
import "./Navbar.css";

function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
    const dropdownRef = useRef(null);

    const [user, setUser] = useState(null);
    const [avatarError, setAvatarError] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [isPlatformAdmin, setIsPlatformAdmin] = useState(
        () => localStorage.getItem("globalRole") === "PLATFORM_ADMIN"
    );

    useEffect(() => {
        let isMounted = true;
        const token = localStorage.getItem("token");
        if (!token) return;

        const loadUser = () => {
            setIsPlatformAdmin(
                localStorage.getItem("globalRole") === "PLATFORM_ADMIN"
            );
            getProfile()
                .then((data) => {
                    if (isMounted && data) {
                        setUser(data);
                        setAvatarError(false);
                    }
                })
                .catch(() => {
                    // Gracefully degrade if profile endpoint is temporarily unreachable
                });
        };

        loadUser();
        window.addEventListener("profileUpdated", loadUser);

        return () => {
            isMounted = false;
            window.removeEventListener("profileUpdated", loadUser);
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleNavigate = (path) => {
        setDropdownOpen(false);
        setMobileOpen(false);
        navigate(path);
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("globalRole");
        localStorage.removeItem("authUser");
        setIsPlatformAdmin(false);
        setDropdownOpen(false);
        setMobileOpen(false);
        navigate("/login");
    };

    const navigateToSection = (sectionId) => {
        setDropdownOpen(false);
        setMobileOpen(false);
        navigate(`/explore#${sectionId}`);
    };

    const initials = (user?.name || "Explorer")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

    const avatarSrc = resolveMediaUrl(user?.pfp);

    return (
        <header className="ts-navbar">
            <div className="ts-navbar-inner">
                <button
                    type="button"
                    className="ts-brand"
                    onClick={() => handleNavigate("/explore")}
                    aria-label="TripSync 2.0 Home"
                >
                    <span className="ts-brand-mark">
                        <LuMountain size={20} />
                    </span>
                    <span className="ts-brand-text">
                        TripSync <span className="ts-brand-version">2.0</span>
                    </span>
                </button>

                <nav className="ts-nav-links" aria-label="Primary Navigation">
                    <NavLink
                        to="/explore"
                        end
                        className={({ isActive }) =>
                            `ts-nav-link ${isActive && !location.hash ? "is-active" : ""}`
                        }
                    >
                        Home
                    </NavLink>

                    <button
                        type="button"
                        className={`ts-nav-link ts-nav-btn ${
                            location.hash === "#expeditions" ? "is-active" : ""
                        }`}
                        onClick={() => navigateToSection("expeditions")}
                    >
                        Explore Trips
                    </button>

                    <NavLink
                        to="/my-trips"
                        className={({ isActive }) =>
                            `ts-nav-link ${isActive ? "is-active" : ""}`
                        }
                    >
                        My Trips
                    </NavLink>

                    <button
                        type="button"
                        className={`ts-nav-link ts-nav-btn ${
                            location.hash === "#how-it-works" ? "is-active" : ""
                        }`}
                        onClick={() => navigateToSection("how-it-works")}
                    >
                        About / How It Works
                    </button>

                    {isPlatformAdmin && (
                        <NavLink
                            to="/admin"
                            className={({ isActive }) =>
                                `ts-nav-link ts-nav-admin-link ${isActive ? "is-active" : ""}`
                            }
                        >
                            Admin Panel
                        </NavLink>
                    )}
                </nav>

                <div className="ts-nav-actions">
                    <div className="ts-profile-dropdown" ref={dropdownRef}>
                        <button
                            type="button"
                            className="ts-profile-trigger"
                            onClick={() => setDropdownOpen((prev) => !prev)}
                            aria-expanded={dropdownOpen}
                            aria-haspopup="menu"
                        >
                            <span className="ts-avatar-circle">
                                {avatarSrc && !avatarError ? (
                                    <img
                                        src={avatarSrc}
                                        alt={user?.name || "Profile"}
                                        onError={() => setAvatarError(true)}
                                    />
                                ) : (
                                    initials
                                )}
                            </span>
                            <span className="ts-profile-name">
                                {user?.name || "Traveller"}
                            </span>
                            <LuChevronDown
                                size={15}
                                className={`ts-chevron ${dropdownOpen ? "is-open" : ""}`}
                            />
                        </button>

                        {dropdownOpen && (
                            <div className="ts-dropdown-menu" role="menu">
                                <div className="ts-dropdown-header">
                                    <strong>{user?.name || "Registered Explorer"}</strong>
                                    <span>{user?.email || "TripSync Member"}</span>
                                </div>

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/profile")}
                                >
                                    <LuUser size={16} />
                                    <span>My Profile</span>
                                </button>

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/my-trips")}
                                >
                                    <LuMap size={16} />
                                    <span>My Trips &amp; Requests</span>
                                </button>

                                {isPlatformAdmin && (
                                    <button
                                        type="button"
                                        className="ts-dropdown-item"
                                        role="menuitem"
                                        onClick={() => handleNavigate("/admin")}
                                    >
                                        <LuShieldCheck size={16} />
                                        <span>Admin Panel</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/notifications")}
                                >
                                    <LuBell size={16} />
                                    <span>Notifications</span>
                                </button>

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/update-profile")}
                                >
                                    <LuPencil size={16} />
                                    <span>Edit Profile</span>
                                </button>

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/change-password")}
                                >
                                    <LuKeyRound size={16} />
                                    <span>Change Password</span>
                                </button>

                                <button
                                    type="button"
                                    className="ts-dropdown-item"
                                    role="menuitem"
                                    onClick={() => handleNavigate("/settings")}
                                >
                                    <LuSettings size={16} />
                                    <span>Account Settings</span>
                                </button>

                                <div className="ts-dropdown-divider" />

                                <button
                                    type="button"
                                    className="ts-dropdown-item is-danger"
                                    role="menuitem"
                                    onClick={handleLogout}
                                >
                                    <LuLogOut size={16} />
                                    <span>Logout</span>
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        className="ts-logout-pill"
                        onClick={handleLogout}
                        title="Logout"
                    >
                        <LuLogOut size={15} />
                        <span>Logout</span>
                    </button>

                    <button
                        type="button"
                        className="ts-mobile-toggle"
                        onClick={() => setMobileOpen((prev) => !prev)}
                        aria-label="Toggle navigation menu"
                        aria-expanded={mobileOpen}
                    >
                        {mobileOpen ? <LuX size={22} /> : <LuMenu size={22} />}
                    </button>
                </div>
            </div>

            {mobileOpen && (
                <div className="ts-mobile-drawer">
                    <div className="ts-mobile-user">
                        <span className="ts-avatar-circle">
                            {avatarSrc && !avatarError ? (
                                <img
                                    src={avatarSrc}
                                    alt={user?.name || "Profile"}
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                initials
                            )}
                        </span>
                        <div>
                            <strong>{user?.name || "Registered Explorer"}</strong>
                            <span>{user?.email || "TripSync 2.0"}</span>
                        </div>
                    </div>

                    <NavLink
                        to="/explore"
                        end
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuCompass size={17} />
                        <span>Home</span>
                    </NavLink>

                    <button
                        type="button"
                        className="ts-mobile-link"
                        onClick={() => navigateToSection("expeditions")}
                    >
                        <LuMountain size={17} />
                        <span>Explore Trips</span>
                    </button>

                    <NavLink
                        to="/my-trips"
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuMap size={17} />
                        <span>My Trips</span>
                    </NavLink>

                    {isPlatformAdmin && (
                        <NavLink
                            to="/admin"
                            className="ts-mobile-link"
                            onClick={() => setMobileOpen(false)}
                        >
                            <LuShieldCheck size={17} />
                            <span>Admin Panel</span>
                        </NavLink>
                    )}

                    <button
                        type="button"
                        className="ts-mobile-link"
                        onClick={() => navigateToSection("how-it-works")}
                    >
                        <LuInfo size={17} />
                        <span>About / How It Works</span>
                    </button>

                    <NavLink
                        to="/notifications"
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuBell size={17} />
                        <span>Notifications</span>
                    </NavLink>

                    <NavLink
                        to="/profile"
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuUser size={17} />
                        <span>My Profile</span>
                    </NavLink>

                    <NavLink
                        to="/change-password"
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuKeyRound size={17} />
                        <span>Change Password</span>
                    </NavLink>

                    <NavLink
                        to="/settings"
                        className="ts-mobile-link"
                        onClick={() => setMobileOpen(false)}
                    >
                        <LuSettings size={17} />
                        <span>Account Settings</span>
                    </NavLink>

                    <button
                        type="button"
                        className="ts-mobile-link is-danger"
                        onClick={handleLogout}
                    >
                        <LuLogOut size={17} />
                        <span>Logout</span>
                    </button>
                </div>
            )}
        </header>
    );
}

export default Navbar;
