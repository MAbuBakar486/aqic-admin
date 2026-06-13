import React from "react";
import { ListGroup } from "react-bootstrap";
import {
  Speedometer2,
  PersonBadge,
  Mortarboard,
  CalendarCheck,
  EnvelopePaper,
  CollectionPlay,
  CashStack,
  CalendarPlus,
  Wallet2
} from "react-bootstrap-icons";

const Sidebar = ({ collapsed, setActivePage, activePage }) => {
  return (
    <div className={`bg-dark text-white sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className={`p-3 fw-bold fs-7 sidebar-title ${collapsed ? "collapsed" : ""}`}>
        💙 <span className="title-text"><a href="/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", color: "white" }}>Admin Panel</a></span></div>
      <ListGroup variant="flush" className="sidebar-menu">
        <br /><br />
        <ListGroup.Item action active={activePage === "Dashboard"} onClick={() => setActivePage("Dashboard")} className="d-flex align-items-center gap-3">
          <Speedometer2 size={20} /> {!collapsed && " Dashboard"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "Profiles"} onClick={() => setActivePage("Profiles")} className="d-flex align-items-center gap-3">
          <PersonBadge size={20} /> {!collapsed && " Teachers"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "Matches"} onClick={() => setActivePage("Matches")} className="d-flex align-items-center gap-3">
          <Mortarboard size={20} /> {!collapsed && " Students"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "Contacts"} onClick={() => setActivePage("Contacts")} className="d-flex align-items-center gap-3">
          <CalendarCheck size={20} /> {!collapsed && " Attendance"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "SalaryDashboard"} onClick={() => setActivePage("SalaryDashboard")} className="d-flex align-items-center gap-3">
          <CashStack size={20} /> {!collapsed && " Salary"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "Finance"} onClick={() => setActivePage("Finance")} className="d-flex align-items-center gap-3">
          <Wallet2 size={20} /> {!collapsed && " Finance"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "HolidayManagement"} onClick={() => setActivePage("HolidayManagement")} className="d-flex align-items-center gap-3">
          <CalendarPlus size={20} /> {!collapsed && " Holidays"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "LeaveRequests"} onClick={() => setActivePage("LeaveRequests")} className="d-flex align-items-center gap-3">
          <EnvelopePaper size={20} /> {!collapsed && " Requests"}
        </ListGroup.Item>
        <ListGroup.Item action active={activePage === "Analytics"} onClick={() => setActivePage("Analytics")} className="d-flex align-items-center gap-3">
          <CollectionPlay size={20} /> {!collapsed && " Analytics"}
        </ListGroup.Item>
      </ListGroup>

      {/* Footer (bottom left corner) */}
      {!collapsed && (
        <div
          className="p-3 text-white"
          style={{
            fontSize: "12px",
            position: "absolute",
            bottom: "10px",
            left: "15px",
          }}
        >
          &copy; 2026 All rights reserved.
        </div>
      )}
    </div>
  );
};

export default Sidebar;
