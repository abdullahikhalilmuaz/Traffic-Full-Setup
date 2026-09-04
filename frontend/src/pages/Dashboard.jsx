import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import StatCard from "../components/StatCard";
import TrafficBadge from "../components/TrafficBadge";
import VehicleChart from "../components/VehicleChart";
import { Zap, Car, Bus, Users, Target, Activity } from "lucide-react";

const Dashboard = () => {
  const navigate = useNavigate();
  const [latestAnalysis, setLatestAnalysis] = useState(null);
  const [history, setHistory] = useState([]);

  // Load latest analysis from localStorage
  useEffect(() => {
    const loadData = () => {
      const stored = localStorage.getItem("latestTrafficAnalysis");
      if (stored) {
        try {
          const data = JSON.parse(stored);
          setLatestAnalysis(data);
        } catch (e) {
          console.error("Failed to parse stored analysis:", e);
        }
      }

      // Load history from localStorage
      const historyStored = localStorage.getItem("trafficHistory");
      if (historyStored) {
        try {
          const historyData = JSON.parse(historyStored);
          setHistory(historyData);
        } catch (e) {
          console.error("Failed to parse history:", e);
        }
      }
    };

    loadData();

    // Listen for storage changes (when new analysis is added)
    const handleTrafficUpdate = () => {
      loadData();
    };

    window.addEventListener("trafficAnalysisUpdated", handleTrafficUpdate);

    return () => {
      window.removeEventListener("trafficAnalysisUpdated", handleTrafficUpdate);
    };
  }, []);

  // Get current stats from latest analysis or use defaults
  const currentStats = latestAnalysis?.success
    ? {
        totalVehicles: latestAnalysis.vehicles.total,
        cars: latestAnalysis.vehicles.cars,
        motorcycles: latestAnalysis.vehicles.motorcycles,
        buses: latestAnalysis.vehicles.buses,
        trucks: latestAnalysis.vehicles.trucks,
        trafficLevel: latestAnalysis.traffic.level,
      }
    : {
        totalVehicles: 0,
        cars: 0,
        motorcycles: 0,
        buses: 0,
        trucks: 0,
        trafficLevel: "LOW",
      };

  return (
    <div className="dashboard-content">
      <div className="dashboard-container">
        {/* Header Banner */}
        <div className="dashboard-header">
          <div className="dashboard-header-content">
            <h2 className="dashboard-title">Command Center</h2>
            <p className="dashboard-subtitle">
              Real-time AI traffic surveillance and intelligent network
              analytics dashboard.
            </p>
          </div>
          <div className="dashboard-header-button-wrapper">
            <button
              onClick={() => navigate("/analysis")}
              className="btn-primary"
            >
              <Target className="btn-primary-icon" />
              Run New Analysis
            </button>
          </div>
        </div>

        {/* Main Stats */}
        <div className="dashboard-stats-grid">
          <StatCard
            title="Total Monitored"
            value={currentStats.totalVehicles}
            icon={Users}
            unit="veh."
          />
          <StatCard
            title="Passenger Cars"
            value={currentStats.cars}
            icon={Car}
          />
          <StatCard
            title="Public Transit"
            value={currentStats.buses}
            icon={Bus}
          />
          <div className="dashboard-status-card">
            <p className="dashboard-status-label">Current Status</p>
            <TrafficBadge level={currentStats.trafficLevel} size="lg" />
          </div>
        </div>

        {/* Charts & History */}
        <div className="dashboard-charts-grid">
          <div className="dashboard-chart-card">
            <h3 className="dashboard-section-title">Traffic Distribution</h3>
            <VehicleChart data={currentStats} />
          </div>

          <div className="dashboard-history-card">
            <div className="dashboard-history-header">
              <h3 className="dashboard-section-title">
                Recent AI Analysis History
              </h3>
              <span className="dashboard-auto-update">
                <Activity className="dashboard-auto-update-icon" />
                {history.length > 0
                  ? `${history.length} analyses`
                  : "No analyses yet"}
              </span>
            </div>

            <div className="dashboard-history-list">
              {history.length === 0 ? (
                <div className="dashboard-history-empty">
                  <p>No analysis history yet.</p>
                  <p className="dashboard-history-empty-sub">
                    Run your first analysis in the AI Inspector.
                  </p>
                </div>
              ) : (
                history.map((log, index) => (
                  <div key={index} className="dashboard-history-item">
                    <div className="dashboard-history-item-left">
                      <div className="dashboard-history-icon-wrapper">
                        <Zap className="dashboard-history-icon" />
                      </div>
                      <div>
                        <p className="dashboard-history-vehicles">
                          {log.vehicles?.total || 0} Vehicles Detected
                        </p>
                        <p className="dashboard-history-time">
                          {log.timestamp || "Just now"}
                        </p>
                      </div>
                    </div>
                    <div className="dashboard-history-item-right">
                      <div className="dashboard-history-details">
                        {log.vehicles?.cars || 0} Cars,{" "}
                        {log.vehicles?.trucks || 0} Trucks,{" "}
                        {log.vehicles?.motorcycles || 0} Motor
                      </div>
                      <TrafficBadge
                        level={log.traffic?.level || "LOW"}
                        size="sm"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
