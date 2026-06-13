import React, { useState, useEffect } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const Profile = () => {
    const [adminData, setAdminData] = useState({
        name: "",
        username: "", // email
        role: "",
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Hardcoded Admin ID as per user context
    const ADMIN_ID = "iQQVtAjj7wLiGk2plFNF";

    useEffect(() => {
        const fetchAdmin = async () => {
            try {
                const docRef = doc(db, "admin", ADMIN_ID);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setAdminData(docSnap.data());
                } else {
                    toast.error("Admin profile not found!");
                }
            } catch (error) {
                console.error("Error fetching admin:", error);
                toast.error("Failed to load profile.");
            } finally {
                setLoading(false);
            }
        };
        fetchAdmin();
    }, []);

    const handleChange = (e) => {
        setAdminData({ ...adminData, [e.target.name]: e.target.value });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const docRef = doc(db, "admin", ADMIN_ID);
            await updateDoc(docRef, {
                name: adminData.name,
            });
            toast.success("Profile updated successfully!");
        } catch (error) {
            console.error("Error updating profile:", error);
            toast.error("Failed to update profile.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ height: "80vh" }}>
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="container-fluid py-5" style={{ fontFamily: "'Inter', sans-serif" }}>
            <ToastContainer />
            <div className="row justify-content-center">
                <div className="col-lg-6">
                    <div className="card border-0 shadow-sm rounded-4">
                        <div className="card-body p-5">
                            <div className="text-center mb-5">
                                <div className="position-relative d-inline-block mb-3">
                                    <img
                                        src="https://img.freepik.com/premium-vector/user-icon-icon_1076610-59410.jpg"
                                        alt="Profile"
                                        className="rounded-circle border border-4 border-white shadow-sm"
                                        style={{ width: "120px", height: "120px", objectFit: "cover" }}
                                    />
                                    <span className="position-absolute bottom-0 end-0 bg-success border border-2 border-white rounded-circle p-2" title="Online"></span>
                                </div>
                                <h4 className="fw-bold mb-1">{adminData.name}</h4>
                                <p className="text-muted mb-0">{adminData.role || "Admin"}</p>
                            </div>

                            <form onSubmit={handleSave}>
                                <div className="mb-4">
                                    <label className="form-label text-muted small fw-bold text-uppercase">Full Name</label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={adminData.name}
                                        onChange={handleChange}
                                        className="form-control form-control-lg bg-light border-0 rounded-3"
                                        placeholder="Enter full name"
                                        required
                                    />
                                </div>

                                <div className="mb-4">
                                    <label className="form-label text-muted small fw-bold text-uppercase">Email Address</label>
                                    <input
                                        type="email"
                                        name="username"
                                        value={adminData.username}
                                        className="form-control form-control-lg bg-light border-0 rounded-3 text-muted"
                                        placeholder="name@example.com"
                                        disabled
                                    />
                                    <div className="form-text ms-1">Email cannot be changed.</div>
                                </div>

                                <div className="d-grid mt-5">
                                    <button
                                        type="submit"
                                        className="btn btn-primary btn-lg rounded-3 fw-bold"
                                        disabled={saving}
                                    >
                                        {saving ? "Saving..." : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Profile;
