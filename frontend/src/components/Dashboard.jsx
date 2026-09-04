import React from "react";
import { useNavigate } from "react-router-dom";
import StatCard from "../components/StatCard";
import TrafficBadge from "../components/TrafficBadge";
import VehicleChart from "../components/VehicleChart";
import { Zap, Car, Bus, Users, Target, Activity } from "lucide-react";

const mockHistory = [
  {
    id: 1,
    time: "2 mins ago",
    total: 65,
    level: "HIGH",
    cars: 64,
    buses: 0,
    trucks: 1,
    motor: 0,
  },
  {
    id: 2,
    time: "15 mins ago",
    total: 12,
    level: "LOW",
    cars: 10,
    buses: 0,
    trucks: 0,
    motor: 2,
  },
  {
    id: 3,
    time: "45 mins ago",
    total: 38,
    level: "MODERATE",
    cars: 30,
    buses: 2,
    trucks: 1,
    motor: 5,
  },
];

const Dashboard = () => {
  const navigate = useNavigate();

  const currentStats = {
    totalVehicles: 65,
    cars: 64,
    motorcycles: 0,
    buses: 0,
    trucks: 1,
    trafficLevel: "HIGH",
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
                Auto-updating
              </span>
            </div>

            <div className="dashboard-history-list">
              {mockHistory.map((log) => (
                <div key={log.id} className="dashboard-history-item">
                  <div className="dashboard-history-item-left">
                    <div className="dashboard-history-icon-wrapper">
                      <Zap className="dashboard-history-icon" />
                    </div>
                    <div>
                      <p className="dashboard-history-vehicles">
                        {log.total} Vehicles Detected
                      </p>
                      <p className="dashboard-history-time">{log.time}</p>
                    </div>
                  </div>
                  <div className="dashboard-history-item-right">
                    <div className="dashboard-history-details">
                      {log.cars} Cars, {log.trucks} Trucks, {log.motor} Motor
                    </div>
                    <TrafficBadge level={log.level} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
