import { useLocation, useNavigate } from "react-router-dom";
import { resolveMediaUrl } from "../api/axios";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./MemberDetails.css";


function MemberDetails() {


    const location = useLocation();

    const navigate = useNavigate();


    const member = location.state;
    const avatarSrc = resolveMediaUrl(member?.profilePicture);



    if (!member) {

        return (

            <div className="member-details-page">

                <Navbar />

                <h2 className="not-found">
                    Member details not available.
                </h2>

            </div>

        );

    }



    return (

        <div className="member-details-page">


            <div className="member-details-overlay">


                <Navbar />


                <div className="member-details-card">



                    <div className="details-avatar">


                        {

                            avatarSrc ? (

                                <img
                                    src={avatarSrc}
                                    alt={member.name}
                                />

                            )

                            :

                            (

                                "👤"

                            )

                        }


                    </div>




                    <h1>
                        {member.name}
                    </h1>




                    <div className="member-info">


                        <p>
                            <strong>
                                Role:
                            </strong>{" "}
                            {member.role}
                        </p>



                        <p>
                            <strong>
                                Status:
                            </strong>{" "}

                            {
                                member.online

                                ?

                                "🟢 Online"

                                :

                                "⚪ Offline"

                            }

                        </p>




                        <p>
                            <strong>
                                Battery:
                            </strong>{" "}
                            {

                                member.batteryPercentage !== null

                                ?

                                `${member.batteryPercentage}%`

                                :

                                "Not available"

                            }

                        </p>





                        <p>
                            <strong>
                                Speed:
                            </strong>{" "}

                            {

                                member.currentSpeed !== null

                                ?

                                `${member.currentSpeed} km/h`

                                :

                                "Not available"

                            }

                        </p>





                        <p>
                            <strong>
                                Last Updated:
                            </strong>{" "}

                            {

                                member.lastUpdated

                                ?

                                new Date(
                                    member.lastUpdated
                                ).toLocaleString()

                                :

                                "Not available"

                            }

                        </p>



                    </div>




                    <button

                        className="back-btn"

                        onClick={() =>
                            navigate("/members")
                        }

                    >

                        ← Back to Members

                    </button>



                </div>



                <Footer />


            </div>


        </div>

    );

}


export default MemberDetails;