import React from "react";
import { ShieldCheck, Zap, AlertTriangle, TrafficCone } from "lucide-react";
import "./traffic.css";

const config = {
  LOW: {
    text: "Low Traffic",
    className: "badge-low",
    icon: ShieldCheck,
  },
  MODERATE: {
    text: "Moderate Traffic",
    className: "badge-moderate",
    icon: TrafficCone,
  },
  HIGH: {
    text: "Heavy Congestion",
    className: "badge-high",
    icon: AlertTriangle,
  },
  DEFAULT: {
    text: "Unknown",
    className: "badge-default",
    icon: Zap,
  },
};

const TrafficBadge = ({ level, size = "md" }) => {
  const status = config[level] || config.DEFAULT;
  const Icon = status.icon;

  return (
    <div className={`traffic-badge traffic-badge-${size} ${status.className}`}>
      <Icon className="traffic-badge-icon" />
      {status.text}
    </div>
  );
};

export default TrafficBadge;