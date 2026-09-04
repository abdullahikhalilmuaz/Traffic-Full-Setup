import { useState } from "react";

import UploadZone from "../components/UploadZone";
import DetectionResult from "../components/DetectionResult";
import "../styles/anals.css"

import { detectTraffic, detectTrafficVideo } from "../services/api";

function Analysis() {
  const [selectedFile, setSelectedFile] = useState(null);

  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [progress, setProgress] = useState(0);

  // ==========================================================
  // FILE SELECTED
  // ==========================================================

  const handleFileSelect = (file) => {
    setSelectedFile(file);

    setResult(null);

    setError("");

    setProgress(0);
  };

  // ==========================================================
  // RUN ANALYSIS
  // ==========================================================

  const handleRunAnalysis = async () => {
    if (!selectedFile) {
      setError("Please select an image or video first.");

      return;
    }

    setLoading(true);

    setError("");

    setResult(null);

    setProgress(0);

    try {
      const isVideo = selectedFile.type.startsWith("video/");

      let response;

      if (isVideo) {
        response = await detectTrafficVideo(selectedFile, (percent) => {
          setProgress(percent);
        });
      } else {
        response = await detectTraffic(selectedFile);
      }

      if (!response?.success) {
        throw new Error(response?.error || "The AI analysis failed.");
      }

      setResult(response);

      // ======================================================
      // SAVE LATEST ANALYSIS
      // ======================================================

      const timestamp = new Date().toISOString();

      const analysisRecord = {
        id: crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,

        timestamp,

        media_type: response.media_type,

        vehicles: response.vehicles,

        traffic: response.traffic,

        result_image: response.result_image,

        result_video: response.result_video,

        frames_processed: response.frames_processed || 0,
      };

      // Latest result

      localStorage.setItem(
        "latestTrafficAnalysis",
        JSON.stringify(analysisRecord),
      );

      // History

      const existingHistory = JSON.parse(
        localStorage.getItem("trafficHistory") || "[]",
      );

      const updatedHistory = [analysisRecord, ...existingHistory].slice(0, 20);

      localStorage.setItem("trafficHistory", JSON.stringify(updatedHistory));

      // Notify dashboard/history

      window.dispatchEvent(new Event("trafficAnalysisUpdated"));

      window.dispatchEvent(new Event("storage"));
    } catch (err) {
      console.error("Analysis error:", err);

      setError(err.message || "Something went wrong while analyzing the file.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================================
  // RESET
  // ==========================================================

  const handleReset = () => {
    setSelectedFile(null);

    setResult(null);

    setError("");

    setProgress(0);
  };

  const isVideoSelected = selectedFile?.type.startsWith("video/");

  return (
    <div className="analysis-page">
      <div className="analysis-header">
        <h1>Traffic Analysis</h1>

        <p>
          Upload a traffic image or video for AI-powered vehicle detection and
          traffic density analysis.
        </p>
      </div>

      {/* ====================================================
          UPLOAD
      ==================================================== */}

      <UploadZone
        selectedFile={selectedFile}
        onFileSelect={handleFileSelect}
        onReset={handleReset}
      />

      {/* ====================================================
          ERROR
      ==================================================== */}

      {error && <div className="analysis-error">{error}</div>}

      {/* ====================================================
          ACTION
      ==================================================== */}

      {selectedFile && !loading && !result && (
        <button className="run-analysis-button" onClick={handleRunAnalysis}>
          Analyze Traffic
        </button>
      )}

      {/* ====================================================
          LOADING
      ==================================================== */}

      {loading && (
        <div className="analysis-loading">
          <div className="loading-spinner" />

          <h3>AI is analyzing your file...</h3>

          {isVideoSelected ? (
            <>
              <p>Detecting vehicles and calculating traffic density.</p>

              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p className="progress-percent">{progress}%</p>
            </>
          ) : (
            <p>Detecting vehicles and calculating traffic density.</p>
          )}
        </div>
      )}

      {/* ====================================================
          RESULT
      ==================================================== */}

      {result && !loading && <DetectionResult result={result} />}

      {/* ====================================================
          ANALYZE AGAIN
      ==================================================== */}

      {result && !loading && (
        <button className="run-analysis-button" onClick={handleReset}>
          Analyze Another File
        </button>
      )}
    </div>
  );
}

export default Analysis;
