import React from "react";
import "./stats.css";

const StatCard = ({ title, value, icon: Icon, unit = "" }) => {
  return (
    <div className="dashboard-card stat-card">
      <div className="stat-card-icon-wrapper">
        <Icon className="stat-card-icon" />
      </div>
      <div>
        <p className="stat-card-title">{title}</p>
        <p className="stat-value stat-card-value">
          {value.toLocaleString()}
          {unit && <span className="stat-card-unit">{unit}</span>}
        </p>
      </div>
    </div>
  );
};

export default StatCard;
