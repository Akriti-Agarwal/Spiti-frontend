import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./Members.css";


function Members() {

    const [members, setMembers] = useState([]);

    const navigate = useNavigate();


    useEffect(() => {

        const token = localStorage.getItem("token");


        axios.get("http://localhost:8080/api/members", {

            headers: {
                Authorization: `Bearer ${token}`
            }

        })
        .then((res) => {

            console.log(res.data);
            setMembers(res.data);

        })
        .catch((err) => {

            console.log(err);

        });


    }, []);



    const viewMember = (member) => {

        navigate(`/members/${member.id}`, {
            state: member
        });

    };



    const changeRole = async (id) => {

        const token = localStorage.getItem("token");


        const role = window.prompt(
            "Enter new role (ADMIN or TRAVELLER)"
        );


        if (!role) return;


        try {


            await axios.put(

                `http://localhost:8080/api/members/${id}/role`,

                {
                    role: role.toUpperCase()
                },

                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }

            );


            alert("Role updated successfully");


            setMembers(prev =>

                prev.map(member =>

                    member.id === id

                    ? {
                        ...member,
                        role: role.toUpperCase()
                    }

                    : member

                )

            );


        }
        catch(err) {

            console.log(err);
            alert("Failed to update role");

        }

    };



    const removeMember = async (id) => {


        const token = localStorage.getItem("token");


        const confirmRemove = window.confirm(
            "Remove this member from expedition?"
        );


        if(!confirmRemove) return;



        try {


            await axios.delete(

                `http://localhost:8080/api/members/${id}`,

                {
                    headers:{
                        Authorization:`Bearer ${token}`
                    }
                }

            );


            setMembers(prev =>

                prev.filter(member => member.id !== id)

            );


            alert("Member removed");


        }
        catch(err){

            console.log(err);
            alert("Failed to remove member");

        }

    };
//     const onlineCount = members.filter(
//     member => member.online === true
// ).length;



    return (

        <div className="members-page">


            <div className="members-overlay">


                <Navbar />


                <div className="members-content">


                    <h1>
                        👥 Trip Members
                    </h1>


                    <p className="subtitle">
                        Meet everyone joining your Spiti Valley Expedition
                    </p>



                    <div className="members-grid">


                        {
                            members.length === 0 ? (

                                <h2 style={{
                                    color:"white",
                                    textAlign:"center"
                                }}>
                                    No members found.
                                </h2>

                            )

                            :

                            (

                                members.map((member)=>(


                                    <div 
                                        className="member-card"
                                        key={member.id}
                                    >



                                        <div className="avatar">


                                            {
                                                member.profilePicture ? (

                                                    <img
                                                        src={member.profilePicture}
                                                        alt={member.name}
                                                    />

                                                )

                                                :

                                                (
                                                    "👤"
                                                )

                                            }


                                        </div>




                                        <h3>
                                            {member.name}
                                        </h3>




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






                                        <div className="member-actions">



                                            <button

                                                className="details-btn"

                                                onClick={() =>
                                                    viewMember(member)
                                                }

                                            >

                                                View Details

                                            </button>





                                            <button

                                                className="role-btn"

                                                onClick={() =>
                                                    changeRole(member.id)
                                                }

                                            >

                                                Change Role

                                            </button>





                                            <button

                                                className="remove-btn"

                                                onClick={() =>
                                                    removeMember(member.id)
                                                }

                                            >

                                                Remove Member

                                            </button>




                                        </div>



                                    </div>



                                ))

                            )

                        }



                    </div>


                </div>


                <Footer />


            </div>


        </div>


    );

}


export default Members;