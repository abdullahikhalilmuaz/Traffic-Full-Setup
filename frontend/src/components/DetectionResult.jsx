import React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bus,
  Car,
  CheckCircle2,
  Clock3,
  Gauge,
  Lightbulb,
  Bike,
  ShieldCheck,
  Truck,
  Video,
  Image as ImageIcon,
  Zap,
} from "lucide-react";

import { getResultImageUrl, getResultVideoUrl } from "../services/api";

import "./detection.css";

const VEHICLE_TYPES = [
  {
    key: "cars",
    label: "Cars",
    icon: Car,
    color: "#6366f1",
  },
  {
    key: "motorcycles",
    label: "Motorcycles",
    icon: Bike,
    color: "#0ea5e9",
  },
  {
    key: "buses",
    label: "Buses",
    icon: Bus,
    color: "#a855f7",
  },
  {
    key: "trucks",
    label: "Trucks",
    icon: Truck,
    color: "#f59e0b",
  },
];

const formatName = (value) => {
  if (!value) return "Unknown";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getTrafficLevel = (level) => {
  const normalized = String(level || "UNKNOWN").toUpperCase();

  if (normalized.includes("HIGH")) {
    return {
      label: normalized,
      className: "high",
      description: "Heavy vehicle concentration detected.",
    };
  }

  if (normalized.includes("MODERATE")) {
    return {
      label: normalized,
      className: "moderate",
      description: "Moderate vehicle concentration detected.",
    };
  }

  if (normalized.includes("LOW")) {
    return {
      label: normalized,
      className: "low",
      description: "Traffic flow is relatively light.",
    };
  }

  return {
    label: normalized,
    className: "unknown",
    description: "Traffic classification was not provided.",
  };
};

const getApproachCount = (approach) => {
  return Number(
    approach?.vehicles ?? approach?.total ?? approach?.vehicle_count ?? 0,
  );
};

const getSignalTime = (approach, signalTiming, name) => {
  const directTime = Number(approach?.green_time);

  if (Number.isFinite(directTime) && directTime > 0) {
    return directTime;
  }

  const normalizedName = name.toLowerCase();

  if (normalizedName.includes("left")) {
    return Number(
      signalTiming?.left_green_time ?? signalTiming?.left_time ?? 0,
    );
  }

  if (normalizedName.includes("right")) {
    return Number(
      signalTiming?.right_green_time ?? signalTiming?.right_time ?? 0,
    );
  }

  return 0;
};

const getApproachRecommendation = ({
  name,
  count,
  greenTime,
  congestedApproach,
  lessCongestedApproach,
}) => {
  const normalizedName = name.toLowerCase();
  const congested = String(congestedApproach || "").toLowerCase();
  const lessCongested = String(lessCongestedApproach || "").toLowerCase();

  const isCongested =
    congested &&
    (congested === normalizedName ||
      normalizedName.includes(congested) ||
      congested.includes(normalizedName));

  const isLessCongested =
    lessCongested &&
    (lessCongested === normalizedName ||
      normalizedName.includes(lessCongested) ||
      lessCongested.includes(normalizedName));

  if (isCongested) {
    return {
      type: "priority",
      title: "Give this approach priority",
      description:
        "This approach has the higher detected vehicle count. The system recommends allocating more green time here to help clear the queue.",
      action: greenTime
        ? `Recommended green phase: ${greenTime} seconds.`
        : "Prioritise this approach during the next signal cycle.",
    };
  }

  if (isLessCongested) {
    return {
      type: "normal",
      title: "Use a shorter green phase",
      description:
        "This approach has comparatively fewer detected vehicles. A shorter green phase is recommended while maintaining sufficient time for vehicles to pass.",
      action: greenTime
        ? `Recommended green phase: ${greenTime} seconds.`
        : "Use a shorter phase and reassess during the next cycle.",
    };
  }

  return {
    type: "balanced",
    title: "Maintain balanced signal allocation",
    description:
      "The backend has not identified this approach as the congested or less congested side. Maintain a balanced allocation and reassess traffic conditions.",
    action: greenTime
      ? `Current recommended green phase: ${greenTime} seconds.`
      : "Monitor this approach during the next assessment.",
  };
};

const DetectionResult = ({ result }) => {
  if (!result) return null;

  const isVideo = result.media_type === "video";

  const vehicles = result.vehicles || {};
  const traffic = result.traffic || {};
  const approaches = result.approaches || {};
  const signalTiming = result.signal_timing || {};

  const trafficStatus = getTrafficLevel(traffic.level);

  const totalVehicles = Number(
    vehicles.total ??
      Object.values(vehicles).reduce((total, value) => {
        return typeof value === "number" ? total + value : total;
      }, 0),
  );

  const imageUrl = getResultImageUrl(result.result_image);
  const videoUrl = getResultVideoUrl(result.result_video);

  const approachEntries = Object.entries(approaches).filter(
    ([, data]) => data && typeof data === "object",
  );

  const congestedApproach =
    signalTiming.congested_approach || signalTiming.most_congested || "";

  const lessCongestedApproach =
    signalTiming.less_congested_approach || signalTiming.least_congested || "";

  const cycleTime = Number(
    signalTiming.total_cycle ?? signalTiming.cycle_time ?? 0,
  );

  const hasSignalTiming = Object.keys(signalTiming).length > 0;

  return (
    <div className="traffic-report">
      {/* SUMMARY HEADER */}
      <div className="report-overview">
        <div className="report-overview-main">
          <div className="report-complete-icon">
            <CheckCircle2 size={22} />
          </div>

          <div>
            <span className="report-overline">ANALYSIS REPORT</span>

            <h3>Detection completed successfully</h3>

            <p>
              {isVideo
                ? "Vehicle detection and traffic assessment from video footage."
                : "Vehicle detection and traffic assessment from the uploaded image."}
            </p>
          </div>
        </div>

        <div className={`report-traffic-status ${trafficStatus.className}`}>
          <span className="traffic-status-dot" />
          {trafficStatus.label} TRAFFIC
        </div>
      </div>

      {/* KEY METRICS */}
      <div className="report-metrics-grid">
        <div className="report-metric-card total-metric">
          <div className="report-metric-top">
            <span>Total Vehicles</span>
            <div className="metric-icon purple">
              <Car size={20} />
            </div>
          </div>

          <strong>{totalVehicles}</strong>

          <small>Vehicles detected by YOLOv8</small>
        </div>

        <div className="report-metric-card">
          <div className="report-metric-top">
            <span>Traffic Condition</span>
            <div className="metric-icon orange">
              <Gauge size={20} />
            </div>
          </div>

          <strong className={`metric-level ${trafficStatus.className}`}>
            {trafficStatus.label}
          </strong>

          <small>{trafficStatus.description}</small>
        </div>

        <div className="report-metric-card">
          <div className="report-metric-top">
            <span>Approaches Analysed</span>
            <div className="metric-icon blue">
              <Activity size={20} />
            </div>
          </div>

          <strong>{approachEntries.length || 0}</strong>

          <small>Traffic approaches returned by AI</small>
        </div>

        <div className="report-metric-card">
          <div className="report-metric-top">
            <span>Signal Cycle</span>
            <div className="metric-icon green">
              <Clock3 size={20} />
            </div>
          </div>

          <strong>{cycleTime > 0 ? `${cycleTime}s` : "—"}</strong>

          <small>Recommended total cycle duration</small>
        </div>
      </div>

      {/* MEDIA AND VEHICLE BREAKDOWN */}
      <div className="report-main-grid">
        <section className="report-panel report-media-panel">
          <div className="report-panel-heading">
            <div>
              <span className="report-section-label">VISUAL EVIDENCE</span>

              <h3>{isVideo ? "Processed video" : "Detection image"}</h3>
            </div>

            <span className="report-panel-icon">
              {isVideo ? <Video size={19} /> : <ImageIcon size={19} />}
            </span>
          </div>

          <div className="report-media-frame">
            {isVideo && videoUrl ? (
              <video controls playsInline preload="metadata" key={videoUrl} className="report-video">
                <source src={videoUrl} type="video/mp4" />
                Your browser does not support this video.
              </video>
            ) : !isVideo && imageUrl ? (
              <img
                src={imageUrl}
                alt="YOLOv8 traffic detection output"
                className="report-image"
              />
            ) : (
              <div className="report-media-empty">
                <ImageIcon size={34} />
                <strong>Media preview unavailable</strong>
                <span>The AI service did not return a media file path.</span>
              </div>
            )}
          </div>

          {isVideo && (
            <div className="report-video-meta">
              <span>
                <Video size={15} />
                Video analysis
              </span>

              {result.frames_processed !== undefined && (
                <span>{result.frames_processed} frames processed</span>
              )}
            </div>
          )}
        </section>

        <section className="report-panel">
          <div className="report-panel-heading">
            <div>
              <span className="report-section-label">
                VEHICLE CLASSIFICATION
              </span>

              <h3>Vehicle breakdown</h3>
            </div>

            <span className="report-panel-icon">
              <Car size={19} />
            </span>
          </div>

          <div className="vehicle-breakdown-list">
            {VEHICLE_TYPES.map((vehicle) => {
              const Icon = vehicle.icon;
              const count = Number(vehicles[vehicle.key] || 0);
              const percentage =
                totalVehicles > 0 ? (count / totalVehicles) * 100 : 0;

              return (
                <div className="vehicle-breakdown-item" key={vehicle.key}>
                  <div className="vehicle-breakdown-top">
                    <div className="vehicle-breakdown-name">
                      <span
                        className="vehicle-type-icon"
                        style={{
                          color: vehicle.color,
                          background: `${vehicle.color}15`,
                        }}
                      >
                        <Icon size={19} />
                      </span>

                      <span>{vehicle.label}</span>
                    </div>

                    <strong>{count}</strong>
                  </div>

                  <div className="vehicle-progress-track">
                    <div
                      className="vehicle-progress-fill"
                      style={{
                        width: `${percentage}%`,
                        background: vehicle.color,
                      }}
                    />
                  </div>

                  <small>{percentage.toFixed(1)}% of total vehicles</small>
                </div>
              );
            })}
          </div>

          <div className="vehicle-total-row">
            <span>Total detected vehicles</span>
            <strong>{totalVehicles}</strong>
          </div>
        </section>
      </div>

      {/* APPROACH COMPARISON */}
      <section className="report-panel approach-panel">
        <div className="report-panel-heading">
          <div>
            <span className="report-section-label">
              APPROACH-LEVEL ANALYSIS
            </span>

            <h3>Traffic comparison</h3>

            <p>
              Vehicle distribution across the approaches identified by the AI
              service.
            </p>
          </div>

          <span className="report-panel-icon">
            <Activity size={19} />
          </span>
        </div>

        {approachEntries.length > 0 ? (
          <>
            <div className="approach-comparison-grid">
              {approachEntries.map(([name, data], index) => {
                const count = getApproachCount(data);

                const greenTime = getSignalTime(data, signalTiming, name);

                const recommendation = getApproachRecommendation({
                  name,
                  count,
                  greenTime,
                  congestedApproach,
                  lessCongestedApproach,
                });

                const percentage =
                  totalVehicles > 0 ? (count / totalVehicles) * 100 : 0;

                const isPriority = recommendation.type === "priority";

                return (
                  <article
                    className={`approach-card ${
                      isPriority ? "approach-priority" : ""
                    }`}
                    key={name}
                  >
                    <div className="approach-card-top">
                      <div className="approach-number">
                        APPROACH 0{index + 1}
                      </div>

                      <span
                        className={`approach-condition ${recommendation.type}`}
                      >
                        {isPriority
                          ? "HIGHER CONGESTION"
                          : recommendation.type === "normal"
                            ? "LOWER CONGESTION"
                            : "COMPARISON"}
                      </span>
                    </div>

                    <h4>{formatName(name)}</h4>

                    <div className="approach-vehicle-count">
                      <strong>{count}</strong>
                      <span>vehicles detected</span>
                    </div>

                    <div className="approach-share">
                      <div className="approach-share-heading">
                        <span>Share of total traffic</span>
                        <strong>{percentage.toFixed(1)}%</strong>
                      </div>

                      <div className="approach-share-track">
                        <div
                          className="approach-share-fill"
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="approach-vehicle-types">
                      {[
                        ["Cars", data.cars],
                        ["Motorcycles", data.motorcycles],
                        ["Buses", data.buses],
                        ["Trucks", data.trucks],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <span>{label}</span>
                          <strong>{Number(value || 0)}</strong>
                        </div>
                      ))}
                    </div>

                    <div className="approach-green-time">
                      <div className="green-time-icon">
                        <Zap size={20} />
                      </div>

                      <div>
                        <span>Recommended green time</span>

                        <strong>
                          {greenTime > 0
                            ? `${greenTime} seconds`
                            : "Not provided"}
                        </strong>
                      </div>
                    </div>

                    <div
                      className={`approach-recommendation ${recommendation.type}`}
                    >
                      <div className="recommendation-heading">
                        <Lightbulb size={17} />
                        <strong>{recommendation.title}</strong>
                      </div>

                      <p>{recommendation.description}</p>

                      <small>{recommendation.action}</small>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasSignalTiming && (
              <div className="signal-summary">
                <div className="signal-summary-icon">
                  <Zap size={22} />
                </div>

                <div className="signal-summary-content">
                  <span>ADAPTIVE SIGNAL RECOMMENDATION</span>

                  <h4>
                    {congestedApproach
                      ? `${formatName(congestedApproach)} receives priority`
                      : "Signal allocation calculated"}
                  </h4>

                  <p>
                    {signalTiming.status ||
                      "The backend has calculated signal timing based on the detected traffic distribution."}
                  </p>
                </div>

                <div className="signal-summary-cycle">
                  <strong>{cycleTime > 0 ? `${cycleTime}s` : "—"}</strong>
                  <span>Total cycle</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="approach-not-available">
            <AlertTriangle size={23} />

            <div>
              <strong>Approach-level results unavailable</strong>
              <p>
                The AI response did not contain an approaches object. Vehicle
                detection results are still displayed above. Check that the
                Python service is returning
                <code> approaches </code>
                and
                <code> signal_timing </code>.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* SIGNAL TIMING */}
      {hasSignalTiming && (
        <section className="report-panel signal-panel">
          <div className="report-panel-heading">
            <div>
              <span className="report-section-label">SIGNAL MANAGEMENT</span>

              <h3>Adaptive green-light allocation</h3>

              <p>
                Signal durations returned by the backend's traffic allocation
                calculation.
              </p>
            </div>

            <span className="report-panel-icon">
              <Zap size={19} />
            </span>
          </div>

          <div className="signal-timing-grid">
            {[
              {
                name: "Left Approach",
                time: Number(
                  signalTiming.left_green_time ?? signalTiming.left_time ?? 0,
                ),
              },
              {
                name: "Right Approach",
                time: Number(
                  signalTiming.right_green_time ?? signalTiming.right_time ?? 0,
                ),
              },
            ].map((signal) => {
              const share = cycleTime > 0 ? (signal.time / cycleTime) * 100 : 0;

              return (
                <div className="signal-time-card" key={signal.name}>
                  <div className="signal-time-card-heading">
                    <span>{signal.name}</span>
                    <Clock3 size={18} />
                  </div>

                  <strong>{signal.time > 0 ? `${signal.time}s` : "—"}</strong>

                  <div className="signal-time-track">
                    <div
                      className="signal-time-fill"
                      style={{
                        width: `${Math.min(100, share)}%`,
                      }}
                    />
                  </div>

                  <small>
                    {signal.time > 0
                      ? `${share.toFixed(1)}% of signal cycle`
                      : "No timing returned"}
                  </small>
                </div>
              );
            })}
          </div>

          <div className="signal-disclaimer">
            <ShieldCheck size={17} />
            <p>
              These are software-generated timing recommendations for the
              analysed footage. They do not represent commands sent to a
              physical traffic-light controller.
            </p>
          </div>
        </section>
      )}

      {/* DETECTION DETAILS */}
      {Array.isArray(result.detections) && result.detections.length > 0 && (
        <section className="report-panel detections-panel">
          <div className="report-panel-heading">
            <div>
              <span className="report-section-label">MODEL OUTPUT</span>

              <h3>Individual vehicle detections</h3>

              <p>Objects identified by the YOLO detection model.</p>
            </div>

            <span className="detection-count-badge">
              {result.detections.length} detections
            </span>
          </div>

          <div className="detection-table-wrapper">
            <table className="detection-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Vehicle type</th>
                  <th>Confidence</th>
                  <th>Detection status</th>
                </tr>
              </thead>

              <tbody>
                {result.detections.map((detection, index) => {
                  const confidence = Number(detection.confidence || 0);

                  return (
                    <tr key={index}>
                      <td>{String(index + 1).padStart(2, "0")}</td>

                      <td>
                        <strong>{formatName(detection.class)}</strong>
                      </td>

                      <td>{(confidence * 100).toFixed(1)}%</td>

                      <td>
                        <span className="detection-verified">
                          <CheckCircle2 size={14} />
                          Detected
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* FOOTER */}
      <div className="report-footer">
        <div>
          <ShieldCheck size={18} />
          <span>AI traffic assessment complete</span>
        </div>

        <span>Smart Traffic Management System · YOLOv8</span>
      </div>
    </div>
  );
};

export default DetectionResult;
