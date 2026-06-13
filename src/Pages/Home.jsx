import React, { useState, useEffect } from "react";
import { signInWithEmailAndPassword, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs
} from "firebase/firestore";

import { auth, db } from "./firebase.js";
import "../assets/css/home.css";

const Home = ({ onLogin }) => {
  const [username, setUsername] = useState(""); // email
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // 🔁 Persist admin login on refresh
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const q = query(
          collection(db, "admins"),
          where("username", "==", user.email),
          where("role", "==", "admin")
        );

        const snap = await getDocs(q);

        if (!snap.empty) {
          onLogin();
        } else {
          setError("You are not authorized as admin.");
        }
      } catch (err) {
        console.error(err);
        setError("Authorization failed.");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [onLogin]);

  // 🔐 Login submit
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const userCred = await signInWithEmailAndPassword(
        auth,
        username,
        password
      );

      const q = query(
        collection(db, "admin"),
        where("username", "==", userCred.user.email),
        where("role", "==", "admin")
      );

      const snap = await getDocs(q);

      if (!snap.empty) {
        onLogin();
      } else {
        setError("You are not authorized as admin.");
      }
    } catch (err) {
      console.error(err);
      setError("Invalid username or password.");
    }
  };

  if (loading) {
    return <div className="loading">Checking admin access...</div>;
  }

  return (
    <div className="login-container">
      <div className="login-box">

        {/* Illustration */}
        <div className="login-illustration">
          <img
            src="https://static.vecteezy.com/system/resources/thumbnails/009/368/914/small/3d-illustrations-computer-and-account-login-and-password-form-page-on-the-screen-sign-in-to-account-user-authorization-login-page-concept-username-password-fields-data-management-png.png"
            alt="login"
          />
        </div>

        {/* Form */}
        <div className="login-form">
          <h2>Admin Login</h2>

          <form onSubmit={handleLogin}>
            <div className="input-group">
              <input
                type="email"
                placeholder="username (email)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <span className="icon">📧</span>
            </div>

            <div className="input-group">
              <input
                type="password"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <span className="icon">🔒</span>
            </div>

            {error && <p className="error-msg">{error}</p>}

            <button type="submit" className="login-btn">
              LOGIN
            </button>
          </form>

          {/* <p className="terms">
            <a
              href="https://madanimarriage.com/terms"
              target="_blank"
              rel="noreferrer"
            >
              Terms of use
            </a>
            <a
              href="https://madanimarriage.com/PrivacyPolicy"
              target="_blank"
              rel="noreferrer"
              style={{ paddingLeft: "20px" }}
            >
              Privacy policy
            </a>
          </p> */}
        </div>
      </div>
    </div>
  );
};

export default Home;
