import {
  Car,
  Bike,
  Bus,
  Truck,
  ScanSearch,
  ImageOff,
  Video,
} from "lucide-react";
import "../components/detection.css";

import { getResultImageUrl, getResultVideoUrl } from "../services/api";

function DetectionResult({ result }) {
  if (!result) {
    return null;
  }

  const isVideo = result.media_type === "video";

  const imageUrl = getResultImageUrl(result.result_image);

  const videoUrl = getResultVideoUrl(result.result_video);

  const vehicles = result.vehicles || {};

  const traffic = result.traffic || {};

  const confidence = result.settings?.confidence;

  const frameSkip = result.settings?.frame_skip;

  const trafficLevel = (traffic.level || "unknown").toLowerCase();

  return (
    <div className="detection-result">
      {/* ====================================================
          HEADER
      ==================================================== */}

      <div className="detection-result-media-header">
        <div>
          <h2 className="detection-result-image-title">
            <ScanSearch
              className="detection-result-image-title-icon"
              size={20}
            />
            Analysis Result
          </h2>

          <span className="detection-result-media-type">
            {isVideo ? "Video" : "Image"} · AI-powered traffic detection
          </span>
        </div>

        <div className={`traffic-badge traffic-badge-${trafficLevel}`}>
          {traffic.level || "UNKNOWN"}
        </div>
      </div>

      <div className="detection-result-grid">
        {/* ====================================================
            MEDIA
        ==================================================== */}

        <div className="detection-result-image-card">
          {!isVideo && (
            <div className="detection-result-image-frame">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="AI detected traffic"
                  className="detection-result-image"
                />
              ) : (
                <div className="detection-result-image-empty">
                  <ImageOff className="detection-result-image-empty-icon" />
                  <span>No image available</span>
                </div>
              )}
            </div>
          )}

          {isVideo && (
            <>
              <div className="detection-result-video-wrapper">
                {videoUrl ? (
                  <video
                    src={videoUrl}
                    controls
                    className="detection-result-video"
                  />
                ) : (
                  <div className="detection-result-unavailable">
                    <Video size={28} />
                    <span>Processed video not available</span>
                  </div>
                )}
              </div>

              {(result.frames_processed || frameSkip) && (
                <div className="detection-result-video-info">
                  {result.frames_processed && (
                    <p>{result.frames_processed} frames analyzed</p>
                  )}

                  {frameSkip && (
                    <p>
                      Every {frameSkip === 1 ? "" : `${frameSkip}th `}frame was
                      analyzed and reused across skipped frames to keep
                      processing fast.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* ====================================================
            SIDEBAR
        ==================================================== */}

        <div className="detection-result-sidebar">
          <div className="detection-result-level-card">
            <div className="detection-result-label">Traffic Level</div>

            <div
              className={`detection-result-total-value traffic-level-${trafficLevel}`}
            >
              {traffic.level || "UNKNOWN"}
            </div>
          </div>

          <div>
            <div className="detection-result-label detection-result-breakdown-label">
              Vehicle Breakdown
            </div>

            <div className="detection-result-stats-grid">
              <div className="detection-result-stat-item">
                <Car className="detection-result-stat-icon stat-icon-blue" />
                <div>
                  <div className="detection-result-stat-value">
                    {vehicles.cars || 0}
                  </div>
                  <div className="detection-result-stat-name">Cars</div>
                </div>
              </div>

              <div className="detection-result-stat-item">
                <Bike className="detection-result-stat-icon stat-icon-cyan" />
                <div>
                  <div className="detection-result-stat-value">
                    {vehicles.motorcycles || 0}
                  </div>
                  <div className="detection-result-stat-name">Motorcycles</div>
                </div>
              </div>

              <div className="detection-result-stat-item">
                <Bus className="detection-result-stat-icon stat-icon-purple" />
                <div>
                  <div className="detection-result-stat-value">
                    {vehicles.buses || 0}
                  </div>
                  <div className="detection-result-stat-name">Buses</div>
                </div>
              </div>

              <div className="detection-result-stat-item">
                <Truck className="detection-result-stat-icon stat-icon-orange" />
                <div>
                  <div className="detection-result-stat-value">
                    {vehicles.trucks || 0}
                  </div>
                  <div className="detection-result-stat-name">Trucks</div>
                </div>
              </div>
            </div>

            <div className="detection-result-total">
              <span className="detection-result-total-label">
                Total Vehicles
              </span>
              <span className="detection-result-total-value">
                {vehicles.total || 0}
              </span>
            </div>
          </div>

          {!isVideo && confidence !== undefined && (
            <div>
              <div className="detection-result-label">Detection Confidence</div>
              <div className="detection-result-total-value confidence-value">
                {(confidence * 100).toFixed(0)}%
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ====================================================
          DETECTION DETAILS (IMAGE ONLY)
      ==================================================== */}

      {!isVideo && result.detections && result.detections.length > 0 && (
        <div className="detection-details">
          <div className="detection-result-label detection-result-breakdown-label">
            Detected Vehicles
          </div>

          <div className="detection-list">
            {result.detections.map((detection, index) => (
              <div
                key={index}
                className="detection-result-stat-item detection-item"
              >
                <span className="detection-item-class">{detection.class}</span>
                <strong>{(detection.confidence * 100).toFixed(1)}%</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DetectionResult;
