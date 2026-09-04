import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import Dashboard from "./pages/Dashboard";
import Analysis from "./pages/Analysis";
import History from "./pages/History";
import SystemStatus from "./pages/SystemStatus";

import "./components/dashboard.css";
import "./index.css";

function App() {
  return (
    <Router>
      <div className="app-shell">
        <Navbar />

        <div className="app-body">
          <main className="dashboard-main">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/analysis" element={<Analysis />} />
              <Route path="/history" element={<History />} />
              <Route path="/status" element={<SystemStatus />} />
            </Routes>
          </main>

          <footer className="footer">
            Smart Traffic Management System | FYP Project | © 2026
          </footer>
        </div>
      </div>
    </Router>
  );
}

export default App;
