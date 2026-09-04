import React, { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Target,
  History,
  Settings2,
  BrainCircuit,
  Activity,
} from "lucide-react";
import { checkApiStatus } from "../services/api";
import "./navbar.css";

const navItems = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Traffic Analysis", path: "/analysis", icon: Target },
  { name: "Analysis History", path: "/history", icon: History },
  { name: "System Status", path: "/status", icon: Settings2 },
];

const Navbar = () => {
  const [apiOnline, setApiOnline] = useState(false);

  useEffect(() => {
    const checkStatus = async () => {
      const isOnline = await checkApiStatus();
      setApiOnline(isOnline);
    };
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <nav className="sidebar">
      {/* 1. Logo Group */}
      <div className="sidebar-logo-group">
        <div className="sidebar-logo-icon">
          <BrainCircuit className="sidebar-brain-icon" />
        </div>
        <div className="sidebar-logo-text">
          <h1 className="sidebar-title">
            Smart<span className="sidebar-title-light">Traffic</span>
          </h1>
          <p className="sidebar-subtitle">AI Management System</p>
        </div>
      </div>

      {/* 2. Nav Links Group */}
      <div className="sidebar-links">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            <item.icon className="sidebar-link-icon" />
            <span>{item.name}</span>
          </NavLink>
        ))}
      </div>

      {/* 3. Status Group (now pinned to bottom) */}
      <div className="sidebar-status-group">
        <div
          className={`sidebar-status-badge ${
            apiOnline ? "sidebar-status-online" : "sidebar-status-offline"
          }`}
        >
          <Activity className="sidebar-status-icon" />
          {apiOnline ? "AI SERVICE ACTIVE" : "AI SERVICE OFFLINE"}
        </div>
        <div className="sidebar-avatar">FYP</div>
      </div>
    </nav>
  );
};

export default Navbar;
