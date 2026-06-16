
// routes.js
import { Routes, Route } from "react-router-dom";
import { useState, useEffect } from "react";
import ScreenTooSmall from "./Components/ScreenTooSmall.jsx";
import AddTeacher from "./Pages/MarriageProfile.jsx";
import ProfilePage from "./Pages/CompleteP.jsx";
import AddStudent from "./Pages/MarriageProfileWrapper.jsx";
import Home from './Pages/Home.jsx';
import Index from './Pages/Index.jsx';
import VerifySalarySlip from "./Pages/VerifySalarySlip.jsx";

const AppRoutes = () => {
  const [loggedIn, setLoggedIn] = useState(false);
  const [isSmall, setIsSmall] = useState(false);

  const handleSubmit = (data) => {
    console.log('Submitted data:', data);
    // Do something like API call here
  };

  useEffect(() => {
    const checkSize = () => setIsSmall(window.innerWidth < 1024);
    checkSize();
    window.addEventListener("resize", checkSize);
    return () => window.removeEventListener("resize", checkSize);
  }, []);

  if (isSmall) {
    return <ScreenTooSmall />;
  }


  return (
    <Routes>
      <Route
        path="/"
        element={
          loggedIn ? (
            <Index />
          ) : (
            <Home onLogin={() => setLoggedIn(true)} />
          )
        }
      />
      <Route
        path="/finance"
        element={
          loggedIn ? (
            <Index initialPage="Finance" />
          ) : (
            <Home onLogin={() => setLoggedIn(true)} />
          )
        }
      />
      {/* You can add more routes here */}

      <Route path="/add-profile" element={<AddTeacher />} />
      <Route path="/addstudent" element={<AddStudent />} />
      <Route path="/profiles/:userId" element={<ProfilePage />} />
      <Route path="/verify-salary/:teacherId/:monthKey" element={<VerifySalarySlip />} />
    </Routes>
  );
};

export default AppRoutes;
