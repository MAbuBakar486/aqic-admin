import React, { useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import Sidebar from "../Components/Sidebar.jsx";
import Navbar from "../Components/Navbar.jsx";
import MarriageProfile from "./MarriageProfile.jsx";
import LeaveRequests from "./LeaveRequests.jsx";
import MarriageProfileWrapper from "./MarriageProfileWrapper.jsx";
import ProfileComparison from "../Components/Comparepage.jsx";
import { Helmet } from "react-helmet";
import Dashboard from "../Dashboard.jsx";
import Profiles from "./Profiles.jsx";
import Contacts from "./Contacts.jsx";
import Matches from "./Matches.jsx";
import Analytics from "./Analytics.jsx";
import Profile from "./Profile.jsx";
import SalaryDashboard from "./SalaryDashboard.jsx";
import HolidayManagement from "./HolidayManagement.jsx";
import FinanceManagement from "./FinanceManagement.jsx";

const Index = ({ initialPage = "Dashboard" }) => {
  const [activePage, setActivePage] = useState(initialPage);
  const [collapsed, setCollapsed] = useState(false);

  // Helper for rendering active page
  const renderPage = () => {
    switch (activePage) {
      case "Dashboard": return <Dashboard setActivePage={setActivePage} />;
      case "Profiles": return <Profiles />;
      case "Contacts": return <Contacts />;
      case "SalaryDashboard": return <SalaryDashboard />;
      case "HolidayManagement": return <HolidayManagement />;
      case "Finance": return <FinanceManagement />;
      case "Matches": return <Matches />;
      case "Analytics": return <Analytics />;
      case "LeaveRequests": return <LeaveRequests />;
      case "MarriageProfile": return <MarriageProfileWrapper setActivePage={setActivePage} />;
      case "ProfileComparison": return <ProfileComparison />;
      case "Profile": return <Profile />;
      default: return <Dashboard setActivePage={setActivePage} />;
    }
  };

  return (
    <>
      <Helmet>
        <title>Dashbord - Admin</title>
      </Helmet>
      <div className={`admin-layout ${collapsed ? "is-collapsed" : ""}`}>
        {/* Sidebar (fixed left) */}
        <Sidebar collapsed={collapsed} activePage={activePage} setActivePage={setActivePage} />

        {/* Navbar (fixed top) */}
        <Navbar collapsed={collapsed} setCollapsed={setCollapsed} setActivePage={setActivePage} />

        {/* Main Content (pushes down and right) */}
        <div className="content">
          {renderPage()}
        </div>
      </div>
    </>
  );
};

export default Index;