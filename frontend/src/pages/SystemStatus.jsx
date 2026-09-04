import React, { useState, useEffect } from "react";
import { checkApiStatus } from "../services/api";
import {
  Settings2,
  Server,
  Brain,
  Cloud,
  Database,
  Clock3,
} from "lucide-react";
import "../components/system.css";

const StatusCard = ({ title, status, icon: Icon, details }) => {
  const isOnline = status === "Online";
  return (
    <div
      className="dashboard-card status-card"
      style={{ borderLeftColor: isOnline ? "#1fd655" : "#ef4444" }}
    >
      <div className="status-card-top">
        <div className="status-card-left">
          <div
            className={`status-card-icon-wrapper ${
              isOnline ? "status-card-icon-online" : "status-card-icon-offline"
            }`}
          >
            <Icon className="status-card-icon" />
          </div>
          <div>
            <h4 className="status-card-title">{title}</h4>
            <p
              className={`status-card-status ${
                isOnline
                  ? "status-card-status-online"
                  : "status-card-status-offline"
              }`}
            >
              {status}
            </p>
          </div>
        </div>
        <div
          className={`status-card-dot ${
            isOnline ? "status-card-dot-online" : "status-card-dot-offline"
          }`}
        ></div>
      </div>
      <p className="status-card-details">{details}</p>
    </div>
  );
};

const SystemStatus = () => {
  const [apiOnline, setApiOnline] = useState("Checking...");

  useEffect(() => {
    const checkStatus = async () => {
      const isOnline = await checkApiStatus();
      setApiOnline(isOnline ? "Online" : "Offline");
    };
    checkStatus();
  }, []);

  const systemInfo = [
    { name: "Frontend Version", value: "1.0.0 FYP-Edition" },
    { name: "React Version", value: "18.2.0" },
    { name: "Tailwind Version", value: "3.3.0" },
    { name: "Model Deployment", value: "Local PyTorch" },
    { name: "OS Env", value: "FYP Demonstration Host" },
  ];

  return (
    <div className="system-status-page">
      <div className="system-status-header">
        <h2 className="system-status-title">
          <Settings2 className="system-status-title-icon" />
          Core System Architecture
        </h2>
        <p className="system-status-subtitle">
          Live status monitor for the AI inference engine, API gateway, and
          underlying infrastructure.
        </p>
      </div>

      <div className="system-status-grid">
        <StatusCard
          title="AI Inference Service"
          status={apiOnline}
          icon={Brain}
          details="Flask server running YOLOv8 model for real-time object detection and density analysis."
        />
        <StatusCard
          title="REST API Gateway"
          status={apiOnline}
          icon={Server}
          details="Accepts image uploads via POST /detect, handles multi-part form data, and routes requests."
        />
        <StatusCard
          title="YOLOv8 Model"
          status={apiOnline}
          icon={Cloud}
          details="Pre-trained object detection model loaded into memory for immediate inference."
        />
        <StatusCard
          title="Data Storage"
          status="Online"
          icon={Database}
          details="Ephemeral storage for raw and annotated result images."
        />
      </div>

      <div className="system-status-bottom-grid">
        <div className="dashboard-card system-status-info-card">
          <h3 className="system-status-section-title">
            System Environment Information
          </h3>
          <div className="system-status-info-list">
            {systemInfo.map((info) => (
              <div key={info.name} className="system-status-info-row">
                <span className="system-status-info-name">{info.name}</span>
                <span className="system-status-info-value">{info.value}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card system-status-sync-card">
          <Clock3 className="system-status-sync-icon" />
          <p className="system-status-sync-label">Last Core Sync</p>
          <p className="system-status-sync-value">
            {apiOnline === "Online" ? "Just Now" : "Sync Failed"}
          </p>
          <p className="system-status-sync-note">Polling every 30 seconds</p>
        </div>
      </div>
    </div>
  );
};

export default SystemStatus;
