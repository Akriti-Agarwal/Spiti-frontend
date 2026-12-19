import { Link, useNavigate } from "react-router-dom";
import { LuMountain, LuMapPin } from "react-icons/lu";
import "./Footer.css";

const FOOTER_DESTINATIONS = [
    "Spiti Valley",
    "Ladakh",
    "Rajasthan",
    "Kashmir",
    "Meghalaya",
    "Uttarakhand",
];

function Footer() {
    const navigate = useNavigate();

    const handleDestinationClick = (destination) => {
        navigate(`/explore?destination=${encodeURIComponent(destination)}#expeditions`);
    };

    return (
        <footer id="contact" className="ts-footer">
            <div className="ts-footer-inner">
                <div className="ts-footer-brand-col">
                    <div className="ts-footer-brand">
                        <span className="ts-footer-brand-icon">
                            <LuMountain size={20} />
                        </span>
                        <div>
                            <h3>TripSync 2.0</h3>
                            <span>Expedition Discovery &amp; Coordination</span>
                        </div>
                    </div>
                    <p className="ts-footer-tagline">
                        Adventure begins where roads end. Discover vetted mountain and
                        wilderness expeditions, submit membership requests, and unlock
                        dedicated crew coordination once approved.
                    </p>
                </div>

                <div className="ts-footer-col">
                    <h4>Navigation</h4>
                    <ul>
                        <li>
                            <Link to="/explore">Home</Link>
                        </li>
                        <li>
                            <Link to="/explore#expeditions">Explore Trips</Link>
                        </li>
                        <li>
                            <Link to="/my-trips">My Trips</Link>
                        </li>
                        <li>
                            <Link to="/explore#how-it-works">About / How It Works</Link>
                        </li>
                        <li>
                            <Link to="/profile">My Profile</Link>
                        </li>
                    </ul>
                </div>

                <div className="ts-footer-col">
                    <h4>Explore Destinations</h4>
                    <ul className="ts-footer-dest-list">
                        {FOOTER_DESTINATIONS.map((dest) => (
                            <li key={dest}>
                                <button
                                    type="button"
                                    onClick={() => handleDestinationClick(dest)}
                                >
                                    {dest}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="ts-footer-col">
                    <h4>Account &amp; Region</h4>
                    <ul>
                        <li>
                            <Link to="/notifications">Notifications</Link>
                        </li>
                        <li>
                            <Link to="/settings">Account Settings</Link>
                        </li>
                        <li>
                            <Link to="/change-password">Change Password</Link>
                        </li>
                    </ul>
                    <div className="ts-footer-contact" style={{ marginTop: "14px" }}>
                        <p>
                            <LuMapPin size={15} />
                            <span>Himachal Pradesh, India</span>
                        </p>
                    </div>
                </div>
            </div>

            <div className="ts-footer-bottom">
                <p>© 2026 TripSync 2.0 — Dreamt, designed & built with ❤️ by Akriti Agarwal</p>
                <span className="ts-footer-note">
                    Private trip dashboards &amp; live telemetry require per-trip approval.
                </span>
            </div>
        </footer>
    );
}

export default Footer;
