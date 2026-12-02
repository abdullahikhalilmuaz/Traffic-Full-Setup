import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  CloudUpload,
  FileImage,
  FileVideo,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Zap,
} from "lucide-react";

import {
  checkApiStatus,
  detectTraffic,
  detectTrafficVideo,
} from "../services/api";

import DetectionResult from "../components/DetectionResult";
import "../components/analysis.css";

const Analysis = () => {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);

  const [videoProgress, setVideoProgress] = useState({
    progress: null,
    message: "Preparing video analysis...",
  });

  useEffect(() => {
    let mounted = true;

    const checkConnection = async () => {
      const online = await checkApiStatus();

      if (mounted) {
        setApiOnline(online);
      }
    };

    checkConnection();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const isVideo = selectedFile?.type?.startsWith("video/");
  const isImage = selectedFile?.type?.startsWith("image/");

  const validateFile = (file) => {
    if (!file) return false;

    const validImageTypes = ["image/jpeg", "image/png", "image/webp"];

    const validVideoTypes = [
      "video/mp4",
      "video/avi",
      "video/quicktime",
      "video/x-msvideo",
      "video/x-matroska",
      "video/webm",
    ];

    const valid =
      validImageTypes.includes(file.type) ||
      validVideoTypes.includes(file.type);

    if (!valid) {
      setError(
        "Unsupported file. Upload JPG, PNG, WEBP, MP4, AVI, MOV, MKV or WEBM.",
      );
      return false;
    }

    if (file.size > 200 * 1024 * 1024) {
      setError("File size must not exceed 200 MB.");
      return false;
    }

    setError("");
    setResult(null);
    setSelectedFile(file);

    return true;
  };

  const handleFileInput = (event) => {
    const file = event.target.files?.[0];

    if (file) {
      validateFile(file);
    }

    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) {
      validateFile(file);
    }
  };

  const clearAnalysis = () => {
    setSelectedFile(null);
    setResult(null);
    setError("");
    setLoading(false);
    setVideoProgress({
      progress: null,
      message: "Preparing video analysis...",
    });
  };

  const saveAnalysisHistory = (data) => {
    try {
      const record = {
        ...data,
        id: `AN-${Date.now().toString().slice(-6)}`,
        timestamp: new Date().toLocaleString(),
      };

      localStorage.setItem("latestTrafficAnalysis", JSON.stringify(record));

      const previous = JSON.parse(
        localStorage.getItem("trafficHistory") || "[]",
      );

      const history = [
        record,
        ...(Array.isArray(previous) ? previous : []),
      ].slice(0, 20);

      localStorage.setItem("trafficHistory", JSON.stringify(history));

      window.dispatchEvent(new Event("storage"));
    } catch (storageError) {
      console.error("Unable to save analysis history:", storageError);
    }
  };

  const handleRunAnalysis = async () => {
    if (!selectedFile || loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      let data;

      if (selectedFile.type.startsWith("video/")) {
        data = await detectTrafficVideo(selectedFile, (progressData) => {
          setVideoProgress({
            progress: progressData.progress,
            message: progressData.message,
          });
        });
      } else {
        data = await detectTraffic(selectedFile);
      }

      if (data?.success === false) {
        throw new Error(
          data.error || "The AI service could not analyse this file.",
        );
      }

      if (!data || !data.vehicles) {
        throw new Error(
          "The AI service returned an incomplete analysis result.",
        );
      }

      const finalResult = {
        ...data,
        media_type:
          data.media_type ||
          (selectedFile.type.startsWith("video/") ? "video" : "image"),
      };

      setResult(finalResult);
      saveAnalysisHistory(finalResult);
    } catch (err) {
      console.error("Traffic analysis error:", err);

      setError(
        err.message || "An unexpected error occurred during traffic analysis.",
      );
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <main className="traffic-analysis-page">
      <section className="analysis-hero">
        <div className="analysis-hero-content">
          <div className="analysis-eyebrow">
            <span className="analysis-eyebrow-dot" />
            INTELLIGENT TRAFFIC MONITORING
          </div>

          <h1>
            Traffic <span>Analysis</span>
          </h1>

          <p>
            Transform surveillance footage into actionable traffic intelligence.
            Detect vehicles, compare road approaches and generate adaptive
            signal recommendations.
          </p>

          <div className="analysis-hero-features">
            <span>
              <BrainCircuit size={16} />
              YOLO AI Detection
            </span>

            <span>
              <Activity size={16} />
              Congestion Analysis
            </span>

            <span>
              <Zap size={16} />
              Smart Signal Timing
            </span>
          </div>
        </div>

        <div className="analysis-hero-art">
          <div className="analysis-orbit orbit-one" />
          <div className="analysis-orbit orbit-two" />

          <div className="analysis-ai-icon">
            <BrainCircuit size={58} strokeWidth={1.5} />
          </div>

          <div className="analysis-floating-chip chip-top">
            <Activity size={15} />
            Live Intelligence
          </div>

          <div className="analysis-floating-chip chip-bottom">
            <ShieldCheck size={15} />
            AI Powered
          </div>
        </div>
      </section>

      <section className="analysis-status-row">
        <div className="analysis-status-card">
          <div className="analysis-status-icon purple">
            <BrainCircuit size={20} />
          </div>

          <div>
            <strong>YOLOv8</strong>
            <span>Detection Engine</span>
          </div>
        </div>

        <div className="analysis-status-card">
          <div className="analysis-status-icon blue">
            <Activity size={20} />
          </div>

          <div>
            <strong>2 Approaches</strong>
            <span>Traffic Comparison</span>
          </div>
        </div>

        <div className="analysis-status-card">
          <div className="analysis-status-icon green">
            <Zap size={20} />
          </div>

          <div>
            <strong>Adaptive</strong>
            <span>Signal Recommendations</span>
          </div>
        </div>

        <div className="analysis-status-card connection-card">
          <span
            className={`connection-indicator ${
              apiOnline ? "online" : apiOnline === false ? "offline" : ""
            }`}
          />

          <div>
            <strong>
              {apiOnline === null
                ? "Checking..."
                : apiOnline
                  ? "AI Service Online"
                  : "AI Service Offline"}
            </strong>

            <span>Flask connection</span>
          </div>
        </div>
      </section>

      {!result && (
        <section className="analysis-workspace">
          <div className="analysis-section-heading">
            <div>
              <span className="analysis-section-kicker">
                ANALYSIS WORKSPACE
              </span>

              <h2>Upload traffic footage</h2>

              <p>
                Select a road surveillance image or video to begin intelligent
                traffic assessment.
              </p>
            </div>

            <div className="analysis-step-indicator">
              <span className="active">01</span>
              <span className="step-line" />
              <span className={loading ? "active" : ""}>02</span>
              <span className="step-line" />
              <span>03</span>
            </div>
          </div>

          {!loading && (
            <div
              className={`analysis-upload-zone ${
                dragging ? "dragging" : ""
              } ${selectedFile ? "has-file" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => {
                if (!selectedFile) {
                  fileInputRef.current?.click();
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/avi,video/quicktime,video/x-msvideo,video/x-matroska,video/webm"
                onChange={handleFileInput}
                hidden
              />

              {!selectedFile ? (
                <>
                  <div className="upload-icon-wrap">
                    <CloudUpload size={38} />
                  </div>

                  <h3>Drop your traffic footage here</h3>

                  <p>Drag and drop your file or browse your computer</p>

                  <button
                    type="button"
                    className="browse-file-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    <Upload size={17} />
                    Browse Files
                  </button>

                  <div className="upload-supported-formats">
                    <span>JPG</span>
                    <span>PNG</span>
                    <span>WEBP</span>
                    <span>MP4</span>
                    <span>AVI</span>
                    <span>MOV</span>
                  </div>

                  <small>Maximum upload size: 200 MB</small>
                </>
              ) : (
                <div className="selected-file-content">
                  <div className="selected-file-icon">
                    {isVideo ? (
                      <FileVideo size={35} />
                    ) : (
                      <FileImage size={35} />
                    )}
                  </div>

                  <div className="selected-file-details">
                    <span className="selected-file-label">SELECTED MEDIA</span>

                    <h3>{selectedFile.name}</h3>

                    <p>
                      {isVideo ? "Video footage" : "Image footage"} ·{" "}
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="remove-selected-file"
                    onClick={(event) => {
                      event.stopPropagation();
                      clearAnalysis();
                    }}
                    aria-label="Remove selected file"
                  >
                    <X size={20} />
                  </button>
                </div>
              )}
            </div>
          )}

          {selectedFile && !loading && (
            <div className="analysis-preview-card">
              <div className="analysis-preview-heading">
                <div>
                  <strong>Media preview</strong>
                  <span>Verify your footage before processing</span>
                </div>

                <span className="preview-ready">
                  <CheckCircle2 size={14} />
                  Ready
                </span>
              </div>

              <div className="analysis-preview-content">
                {isImage && previewUrl && (
                  <img src={previewUrl} alt="Selected traffic footage" />
                )}

                {isVideo && previewUrl && (
                  <video src={previewUrl} controls preload="metadata" />
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="analysis-error-message">
              <X size={18} />
              <span>{error}</span>
            </div>
          )}

          {selectedFile && !loading && (
            <div className="analysis-action-row">
              <div className="analysis-action-note">
                <ShieldCheck size={18} />
                <span>
                  Your footage will be processed by the AI detection service.
                </span>
              </div>

              <button
                type="button"
                className="run-analysis-button"
                onClick={handleRunAnalysis}
              >
                <BrainCircuit size={19} />
                Analyse Traffic
                <Sparkles size={16} />
              </button>
            </div>
          )}

          {loading && (
            <div className="analysis-processing-card">
              <div className="processing-animation">
                <div className="processing-ring" />
                <BrainCircuit size={38} />
              </div>

              <h3>AI is analysing your footage</h3>

              <p>
                Detecting vehicles, measuring traffic density and calculating
                approach-level signal recommendations.
              </p>

              <div className="processing-progress-track">
                <div
                  className="processing-progress-fill"
                  style={{
                    width:
                      typeof videoProgress.progress === "number"
                        ? `${Math.min(
                            100,
                            Math.max(0, videoProgress.progress),
                          )}%`
                        : "35%",
                  }}
                />
              </div>

              <div className="processing-status-text">
                <Loader2 size={15} className="spin-icon" />
                {videoProgress.message}
              </div>

              <small>
                Video processing may take longer depending on its duration and
                the computer's processing speed.
              </small>
            </div>
          )}
        </section>
      )}

      {result && (
        <section className="analysis-result-section">
          <div className="analysis-section-heading result-heading">
            <div>
              <span className="analysis-section-kicker">
                AI PROCESSING COMPLETE
              </span>

              <h2>Traffic intelligence report</h2>

              <p>
                Review the detected vehicles, approach congestion and
                recommended signal allocation.
              </p>
            </div>

            <button
              type="button"
              className="new-analysis-button"
              onClick={clearAnalysis}
            >
              <RefreshCw size={17} />
              New Analysis
            </button>
          </div>

          <DetectionResult result={result} />
        </section>
      )}
    </main>
  );
};

export default Analysis;
