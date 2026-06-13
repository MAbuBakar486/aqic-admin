import React, { useState, useRef, useEffect } from "react";
import { signOut } from "firebase/auth";
import { auth, db } from "../Pages/firebase.js";
import { doc, onSnapshot } from "firebase/firestore";
import {
  Navbar as BSNavbar,
  Container,
  Form,
  FormControl,
  Button,
  Dropdown,
} from "react-bootstrap";

const Navbar = ({ collapsed, setCollapsed, setActivePage }) => {
  const notificationRef = useRef(null);
  const bellRef = useRef(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [admin, setAdmin] = useState({ name: "Admin User", username: "admin@madani.com", role: "admin" });

  // 1. Real-time Admin Data Listener
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "admin", "iQQVtAjj7wLiGk2plFNF"), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        setAdmin({
          name: data.name || "Admin",
          username: data.username || "admin@madani.com",
          role: data.role
        });
      }
    });
    return () => unsub();
  }, []);

  // 2. Click Outside & Esc Listener for Notifications
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        showNotifications &&
        notificationRef.current &&
        !notificationRef.current.contains(event.target) &&
        bellRef.current &&
        !bellRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };

    const handleEsc = (event) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [showNotifications]);


  const handleLogout = () => {
    console.log("Logged out");
    // Add actual logout logic here if needed
    signOut(auth).then(() => window.location.reload());
  };

  return (
    <>
      <BSNavbar
        bg="dark"
        expand="lg"
        sticky="top"
        className="admin-navbar shadow-sm"
        style={{
          left: collapsed ? "70px" : "220px",
          right: 0,
          position: "fixed",
          transition: "left 0.3s ease",
          zIndex: 1030,
        }}
      >
        <Container fluid>
          <div className="d-flex align-items-center">
            <Button
              variant="link"
              className="text-light p-0 me-3 border-0"
              onClick={() => setCollapsed(!collapsed)}
            >
              <i className="bi bi-list fs-4"></i>
            </Button>
            <BSNavbar.Brand href="#" className="fw-bold text-white" style={{ fontSize: '1.2rem', color: '#333' }}>
              Al-Quddos Islamic Center Admin App
            </BSNavbar.Brand>
          </div>

          <Form className="d-none d-md-flex mx-auto search-form" style={{ width: '400px' }}>
            <FormControl
              type="search"
              placeholder="Search profiles..."
              className="rounded-pill border-0 bg-secondary bg-opacity-10 px-4 py-2 text-light"
              aria-label="Search"
            />
          </Form>

          <div className="d-flex align-items-center gap-3">
            {/* 🔔 Notification Button */}
            <div className="position-relative">
              <Button
                ref={bellRef}
                variant="light"
                className="btn-icon rounded-circle position-relative bg-transparent border-0 p-2"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                }}
              >
                <i className="bi bi-bell fs-5 text-secondary"></i>
                {/* <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger border border-light" style={{ fontSize: '0.65rem', padding: '0.35em 0.5em', marginTop: '5px', marginLeft: '-5px' }}>
                  4
                  <span className="visually-hidden">unread messages</span>
                </span> */}
              </Button>
            </div>

            {/* User Profile Dropdown */}
            <Dropdown align="end">
              <Dropdown.Toggle variant="link" id="dropdown-profile" className="p-0 border-0 no-caret text-decoration-none">
                <div className="avatar px-0">
                  <img
                    src="https://img.freepik.com/premium-vector/user-icon-icon_1076610-59410.jpg"
                    alt="User"
                    className="rounded-circle border border-2 border-white shadow-sm"
                    style={{ width: '40px', height: '40px', objectFit: 'cover' }}
                  />
                  <span className="position-absolute bottom-0 end-0 bg-success border border-2 border-white rounded-circle p-1" style={{ width: '12px', height: '12px', marginRight: '2px', marginBottom: '2px' }}></span>
                </div>
              </Dropdown.Toggle>

              <Dropdown.Menu className="border-0 shadow-lg rounded-4 p-2 mt-2" style={{ minWidth: '260px' }}>
                <div className="px-3 py-2 border-bottom mb-2">
                  <h6 className="mb-0 fw-bold">{admin.name}</h6>
                  <small className="text-secondary text-truncate d-block" style={{ fontSize: '0.8rem', maxWidth: '200px' }}>{admin.username}</small>
                </div>
                <Dropdown.Item onClick={() => setActivePage && setActivePage("Profile")} className="rounded-3 px-3 py-2 mb-1 d-flex align-items-center gap-2">
                  <i className="bi bi-person"></i> My Profile
                </Dropdown.Item>
                <div className="dropdown-divider my-2"></div>
                <Dropdown.Item onClick={handleLogout} className="rounded-3 px-3 py-2 text-danger d-flex align-items-center gap-2">
                  <i className="bi bi-box-arrow-right"></i> Logout
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </div>
        </Container>
      </BSNavbar>

      <style>{`
         .btn-icon:hover { background-color: rgba(0,0,0,0.05) !important; color: #000 !important; }
         .no-caret::after { display: none !important; }
      `}</style>

      {/* Notification Panel */}
      <div
        ref={notificationRef}
        className={`notification-panel ${showNotifications ? "open" : ""}`}
        style={{
          position: "fixed",
          top: "0",
          right: showNotifications ? "0" : "-455px",
          height: "100vh",
          width: "455px",
          background: "#0d1321",
          boxShadow: "-2px 0 5px rgba(0,0,0,0.2)",
          transition: "right 0.3s ease",
          zIndex: 1050,
          padding: "15px",
          overflowY: "auto",
        }}
      >
        <h5>Notifications</h5>
        <hr />
        <div className="notification-item mb-3 p-2 border rounded" style={{ backgroundColor: '#111827' }}>
          <strong>New User Registered</strong>
          <p className="mb-0">A new user has signed up.</p>
          <small className="text-muted">2 min ago</small>
        </div>

        <div className="notification-item mb-3 p-2 border rounded" style={{ backgroundColor: '#111827' }}>
          <strong>Payment Received</strong>
          <p className="mb-0">User John has completed payment.</p>
          <small className="text-muted">10 min ago</small>
        </div>
      </div>
    </>
  );
};

export default Navbar;
