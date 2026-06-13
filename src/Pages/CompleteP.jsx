import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { db } from "../services/firebase.js";
import { doc, getDoc } from "firebase/firestore";
// import "../Styles/propsals.css";

const mask = (str) => {
    if (!str) return "N/A";
    return str.length > 3
        ? str.slice(0, 2) + "*".repeat(str.length - 4) + str.slice(-2)
        : "*".repeat(str.length);
};

const getProfilePic = (profile) => {
    if (profile.pic) return profile.pic;
    if (profile.gender?.toLowerCase() === "male")
        return "https://png.pngtree.com/png-vector/20230823/ourmid/pngtree-male-face-icon-with-short-haircut-vector-png-image_6913478.png";
    return "https://cdn-icons-png.flaticon.com/512/65/65581.png";
};



const ProfilePage = () => {
    const { userId } = useParams();
    const [profile, setProfile] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const docRef = doc(db, "Candidates", userId);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setProfile(docSnap.data());
                } else {
                    console.log("No such profile!");
                }
            } catch (err) {
                console.error("Error fetching profile:", err);
            }
        };
        fetchProfile();
    }, [userId]);

    const handleCopyLink = () => {
        const link = `https://madanimarriage.com/profiles/${userId}`;
        navigator.clipboard.writeText(link).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
        });
    };

    if (!profile) return <p className="text-center my-5" style={{ PaddingTop: "20px" }}>Loading profile...</p>;

    return (
        <>
            <div className="container my-5 profile-container" style={{ PaddingTop: "20px" }}>
                <div className="profile-card shadow-sm p-4">
                    <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap">
                        <h3 className="mb-0">
                            {profile.name || "Unnamed Profile"} - Detailed Profile
                        </h3>
                        <button
                            onClick={handleCopyLink}
                            style={{
                                        background: "none",
                                        border: "none",
                                        color: "rgb(199 28 153)",
                                        cursor: "pointer",
                                        fontSize: "0.95rem",
                                        paddingRight: "3rem",
                                        fontWeight: "bold",
                                        textShadow: "rgb(124 255 0 / 60%) 0px 0px 5px", // glow effect
                                        animation: "pulseGlow 2s infinite",
                                        transition: "all 0.3s ease-in-out"
                                        }}

                            title="Copy profile link"
                        >
                            🔗 {copied ? "Copied!" : "Copy Profile Link"}
                        </button>
                    </div>

                    {/* Section 1 */}

                    <div className="section mb-4">
                        <h6 className="section-title d-flex justify-content-between align-items-center">
                            Contact Details
                            {/* Share icon (right top corner) */}
                        </h6>

                        <div className="d-flex justify-content-between flex-wrap">
                            {/* Left column – Contact Info */}
                            <ul className="list-unstyled" style={{ flex: "1 1 60%" }}>
                                <li><strong>Contact Person:</strong> {profile.contactPerson || "N/A"}</li>
                                <li><strong>Age:</strong> {profile.age} Years</li>
                                <li><strong>Email:</strong> {profile.email}</li>
                                <li><strong>Phone:</strong> {profile.phone}</li>
                                <li><strong>Alt Phone:</strong> {profile.altPhone}</li>
                                <li><strong>Relation:</strong> {profile.relation}</li>
                                <li><strong>Profile Type:</strong> {profile.type}</li>
                            </ul>

                            {/* Right column – Profile Picture */}
                            <div style={{ flex: "1 1 30%", textAlign: "right", paddingRight: "60px" }}>
                                <div
  onClick={() => {
    if (profile.pic) {
      window.open(profile.pic, '_blank', 'noopener,noreferrer');
    } else {
      alert("No profile photo available."); // You can replace with a toast later
    }
  }}
  style={{
    flex: "1 1 30%",
    textAlign: "right",
    paddingRight: "60px",
    cursor: "pointer"
  }}
  title={profile.pic ? "Click to view full image" : "No profile image"}
>
  <img
    src={getProfilePic(profile)}
    alt="Profile"
    width="160"
    height="160"
    style={{
      objectFit: "cover",
      borderRadius: "60px",
      border: "1px solid #ccc",
      transition: "transform 0.2s"
    }}
    onMouseOver={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
    onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
  />
</div>

                            </div>
                        </div>
                    </div>

                    <hr />
                    {/* Contact */}
                    <div className="section mb-4">
                        <h6 className="section-title">Personal Details</h6>
                        <ul className="list-unstyled">
                            <li><strong>Gender:</strong> {profile.gender}</li>
                            <li><strong>Marital Status:</strong> {profile.maritalStatus}</li>
                            <li><strong>Height:</strong> {profile.height}</li>
                            <li><strong>Caste:</strong> {profile.caste}</li>
                            <li><strong>Religion:</strong> {profile.religion}</li>
                            <li><strong>Occupation:</strong> {profile.occupation}</li>
                            <li><strong>Highest Education:</strong> {profile.qualification}</li>
                            <li><strong>Languages:</strong> {profile.languages}</li>
                            <li><strong>Address:</strong> {profile.address}</li>
                            <li><strong>Natioanlity:</strong> {profile.nationality}</li>
                        </ul>
                    </div>
                    <hr />

                    {/* Partner Preference */}
                    <div className="section mb-4">
                        <h6 className="section-title">Partner Preference</h6>
                        <ul className="list-unstyled">  {/* profile.partnerage */}
                            <li><strong>Preferred Age:</strong>
                                {" "}
                                {Array.isArray(profile.partnerage) ? (
                                    profile.partnerage.map((PA, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {PA} {index < profile.partnerage.length - 1 && ","}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnerage
                                )}
                            </li>
                            <li><strong>Preferred Height:</strong> {profile.partnerheight}</li>
                            <li>
                                <strong>Marital Status:</strong>{" "}
                                {Array.isArray(profile.partnerMStatus) ? (
                                    profile.partnerMStatus.map((PMS, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {PMS}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnerMStatus
                                )}
                            </li>
                            <li>
                                <strong>Education:</strong>{" "}
                                {Array.isArray(profile.partnerEducation) ? (
                                    profile.partnerEducation.map((edu, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {edu}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnerEducation
                                )}
                            </li>
                            <li>
                                <strong>Professional:</strong>{" "}
                                {Array.isArray(profile.partnerProfessional) ? (
                                    profile.partnerProfessional.map((job, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {job}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnerProfessional
                                )}
                            </li>
                            <li><strong>Religion:</strong> {profile.partnerreligion}</li>
                            <li><strong>Maslak:</strong> {profile.partnermaslak}</li>
                            <li>
                                <strong>Partner Cast:</strong>{" "}
                                {Array.isArray(profile.partnercast) ? (
                                    profile.partnercast.map((PC, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {PC}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnercast
                                )}
                            </li>
                            <li>
                                <strong>Partner Country:</strong>{" "}
                                {Array.isArray(profile.partnercountry) ? (
                                    profile.partnercountry.map((PCountry, index) => (
                                        <span key={index} style={{ marginRight: "8px" }}>
                                            {PCountry}
                                        </span>
                                    ))
                                ) : (
                                    profile.partnercountry
                                )}
                            </li>
                            <li><strong>City:</strong> {profile.partnerCity || 'User No Mentioned'}</li>
                            <li><strong>Other Info:</strong> {profile.partnerOtherInfo}</li>
                        </ul>
                    </div>
                    <hr />
                    {/* Additional Info */}
                    <div className="section mb-4">
                        <h6 className="section-title">Additional Information</h6>
                        <ul className="list-unstyled">
                            <li><strong>Hobbies:</strong> {profile.hobbies}</li>
                            <li><strong>Languages:</strong> {profile.languages}</li>
                            <li><strong>Disability:</strong> {profile.disability}</li>
                            <li><strong>Medical Condition:</strong> {profile.medicalCondition}</li>
                            <li><strong>Other Info:</strong> {profile.additionalOtherInfo}</li>
                        </ul>
                    </div>
                    <hr />
                    {/* Property */}
                    <div className="section mb-4">
                        <h6 className="section-title">Property Details</h6>
                        <ul className="list-unstyled">
                            <li><strong>Property Location:</strong> {profile.propertyLocation}</li>
                            <li><strong>Other Assets:</strong> {profile.otherAssets}</li>
                        </ul>
                    </div>

                </div>
            </div>
        </>
    );
};

export default ProfilePage;
