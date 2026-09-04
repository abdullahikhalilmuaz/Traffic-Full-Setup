import React, { useState, useEffect } from "react";
import TrafficBadge from "../components/TrafficBadge";
import {
  Search,
  Filter,
  CalendarDays,
  Car,
  Bike,
  Bus,
  Truck,
} from "lucide-react";
import "../components/history.css";

const VehIcon = ({ icon: Icon }) => <Icon className="history-veh-icon" />;

const History = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [historyData, setHistoryData] = useState([]);

  // Load history from localStorage
  useEffect(() => {
    const loadHistory = () => {
      const stored = localStorage.getItem("trafficHistory");
      if (stored) {
        try {
          const data = JSON.parse(stored);
          setHistoryData(data);
        } catch (e) {
          console.error("Failed to parse history:", e);
          setHistoryData([]);
        }
      } else {
        setHistoryData([]);
      }
    };

    loadHistory();

    // Listen for storage changes
    const handleStorageChange = (e) => {
      if (e.key === "trafficHistory") {
        loadHistory();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Filter history based on search
  const filteredData = historyData.filter((item) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      (item.id && item.id.toLowerCase().includes(searchLower)) ||
      (item.timestamp && item.timestamp.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="history-page">
      <div className="history-header">
        <div>
          <h2 className="history-title">Analysis Archives</h2>
          <p className="history-subtitle">
            Review historical traffic detection reports and system logs.
          </p>
        </div>
        <div className="history-controls">
          <div className="history-search-wrapper">
            <Search className="history-search-icon" />
            <input
              type="text"
              placeholder="Search by ID or Date..."
              className="history-search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button className="history-filter-button">
            <Filter className="history-filter-icon" />
          </button>
        </div>
      </div>

      <div className="dashboard-card history-table-card">
        {filteredData.length === 0 ? (
          <div className="history-empty">
            <p className="history-empty-title">No analysis history found</p>
            <p className="history-empty-sub">
              {historyData.length === 0
                ? "Run your first analysis in the AI Inspector to see results here."
                : "No results match your search criteria."}
            </p>
          </div>
        ) : (
          <table className="history-table">
            <thead className="history-table-head">
              <tr>
                <th className="history-th">Analysis ID</th>
                <th className="history-th">Timestamp</th>
                <th className="history-th">Vehicle Breakdown</th>
                <th className="history-th history-th-center">Total</th>
                <th className="history-th history-th-right">Traffic Level</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((item, index) => (
                <tr key={item.id || index} className="history-row">
                  <td className="history-td history-td-id">
                    {item.id || `AN-${index + 1}`}
                  </td>
                  <td className="history-td history-td-date">
                    <CalendarDays className="history-veh-icon" />
                    {item.timestamp || "Unknown time"}
                  </td>
                  <td className="history-td">
                    <div className="history-breakdown">
                      <div className="history-breakdown-item">
                        <VehIcon icon={Car} /> {item.vehicles?.cars || 0}
                      </div>
                      <div className="history-breakdown-item">
                        <VehIcon icon={Bike} />{" "}
                        {item.vehicles?.motorcycles || 0}
                      </div>
                      <div className="history-breakdown-item">
                        <VehIcon icon={Bus} /> {item.vehicles?.buses || 0}
                      </div>
                      <div className="history-breakdown-item">
                        <VehIcon icon={Truck} /> {item.vehicles?.trucks || 0}
                      </div>
                    </div>
                  </td>
                  <td className="history-td history-td-total">
                    {item.vehicles?.total || 0}
                  </td>
                  <td className="history-td history-td-badge">
                    <TrafficBadge
                      level={item.traffic?.level || "LOW"}
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default History;
