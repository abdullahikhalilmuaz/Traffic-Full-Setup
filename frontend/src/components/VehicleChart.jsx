import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import "./vehicleChart.css";

const VehicleChart = ({ data }) => {
  const chartData = [
    { name: "Cars", value: data.cars, color: "#3b82f6" },
    { name: "Motorcycles", value: data.motorcycles, color: "#22d3ee" },
    { name: "Buses", value: data.buses, color: "#a855f7" },
    { name: "Trucks", value: data.trucks, color: "#f97316" },
  ].filter((d) => d.value > 0);

  if (chartData.length === 0) {
    return (
      <div className="vehicle-chart-empty">No vehicles detected</div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={80}
          paddingAngle={5}
          dataKey="value"
          cornerRadius={8}
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: "#161923",
            border: "1px solid #2a3142",
            borderRadius: "8px",
          }}
          itemStyle={{ color: "#e4e7eb" }}
        />
        <Legend
          iconType="circle"
          wrapperStyle={{ paddingTop: "20px" }}
          formatter={(value, entry) => (
            <span className="vehicle-chart-legend-item">
              {value} ({entry.payload.value})
            </span>
          )}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};

export default VehicleChart;