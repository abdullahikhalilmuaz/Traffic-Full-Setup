const trafficRoutes = require("./routes/trafficRoutes.js");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const crypto = require("crypto");
const connectDB = require("./config/db");
const Analysis = require("./models/Analysis");

dotenv.config();

connectDB();

const app = express();

app.use(
  cors({
    origin: ["http://localhost:5173", "https://traffic-ai-ui.vercel.app"],
  }),
);
app.use(express.json());

// ============================================================
// UPLOAD STORAGE
// Single disk-based multer instance shared by every route.
// (Previously there were two multer configs — one diskStorage,
// one implicitly expecting memoryStorage — which broke the
// second /detect handler. Only this one now.)
// ============================================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync("uploads")) {
      fs.mkdirSync("uploads");
    }
    cb(null, "uploads");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300MB, matches Flask side
});

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:5001";

app.get("/", (req, res) => {
  res.json({
    success: true,
    status: "online",
    service: "Smart Traffic Express Backend",
  });
});

// ============================================================
// IMAGE DETECTION
// ============================================================

app.post("/detect", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No image uploaded",
      });
    }

    const formData = new FormData();
    formData.append("image", fs.createReadStream(req.file.path));

    const response = await axios.post(`${AI_SERVICE_URL}/detect`, formData, {
      headers: formData.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 300000,
      responseType: "json",
    });

    const result = response.data;

    const savedAnalysis = await Analysis.create({
      analysisId: crypto.randomUUID(),
      mediaType: "image",
      vehicles: {
        cars: result.vehicles?.cars || 0,
        motorcycles: result.vehicles?.motorcycles || 0,
        buses: result.vehicles?.buses || 0,
        trucks: result.vehicles?.trucks || 0,
        total: result.vehicles?.total || 0,
      },
      traffic: {
        level: result.traffic?.level || "LOW",
      },
      resultImage: result.result_image || null,
    });

    fs.unlink(req.file.path, () => {});

    res.json({
      success: true,
      analysis: savedAnalysis,
      ...result,
    });
  } catch (error) {
    console.error("DETECT ERROR:");

    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    if (error.response) {
      console.error(error.response.data);
      return res.status(500).json({
        success: false,
        error: error.response.data?.error || error.response.data,
      });
    }

    console.error(error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ============================================================
// VIDEO DETECTION (BACKGROUND JOB)
// Flask processes video in a background thread and reports
// progress. Express just proxies the start/status calls.
// savedVideoJobs tracks which jobs we've already written to
// Mongo, since the frontend polls status repeatedly and we
// only want to persist the finished result once.
// ============================================================

const savedVideoJobs = new Set();

app.post("/detect-video/start", upload.single("video"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No video uploaded",
      });
    }

    const formData = new FormData();
    formData.append("video", fs.createReadStream(req.file.path));

    const response = await axios.post(
      `${AI_SERVICE_URL}/detect-video/start`,
      formData,
      {
        headers: formData.getHeaders(),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 60000, // starting the job should be fast; processing happens in the background
      },
    );

    fs.unlink(req.file.path, () => {});

    res.status(response.status).json(response.data);
  } catch (error) {
    console.error("DETECT-VIDEO START ERROR:");

    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    if (error.response) {
      console.error(error.response.data);
      return res.status(500).json({
        success: false,
        error: error.response.data?.error || error.response.data,
      });
    }

    console.error(error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

app.get("/detect-video/status/:jobId", async (req, res) => {
  try {
    const response = await axios.get(
      `${AI_SERVICE_URL}/detect-video/status/${req.params.jobId}`,
    );

    const data = response.data;

    if (
      data.status === "done" &&
      data.result &&
      !savedVideoJobs.has(req.params.jobId)
    ) {
      savedVideoJobs.add(req.params.jobId);

      const result = data.result;

      Analysis.create({
        analysisId: crypto.randomUUID(),
        mediaType: "video",
        vehicles: {
          cars: result.vehicles?.cars || 0,
          motorcycles: result.vehicles?.motorcycles || 0,
          buses: result.vehicles?.buses || 0,
          trucks: result.vehicles?.trucks || 0,
          total: result.vehicles?.total || 0,
        },
        traffic: {
          level: result.traffic?.level || "LOW",
        },
        resultVideo: result.result_video || null,
        framesProcessed: result.frames_processed || null,
      }).catch((err) => {
        console.error("Failed to save video analysis:", err.message);
      });
    }

    res.json(data);
  } catch (error) {
    console.error("DETECT-VIDEO STATUS ERROR:", error.message);

    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================
// FETCH SAVED ANALYSIS BY ID
// ============================================================

app.get("/results/:id", async (req, res) => {
  try {
    const analysis = await Analysis.findOne({ analysisId: req.params.id });

    if (!analysis) {
      return res
        .status(404)
        .json({ success: false, error: "Analysis not found" });
    }

    res.json({ success: true, analysis });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================
// PROXY DETECTED MEDIA (IMAGES + VIDEOS)
// Flask stores/serves the actual files on its own port (5001).
// getResultImageUrl / getResultVideoUrl in the frontend build
// URLs against Express (5000), so Express needs to actually
// serve something at /outputs/:filename — this streams it
// straight through from Flask rather than duplicating storage.
// ============================================================

app.get("/outputs/:filename", async (req, res) => {
  try {
    const upstream = await axios.get(
      `${AI_SERVICE_URL}/outputs/${encodeURIComponent(req.params.filename)}`,
      { responseType: "stream" },
    );

    if (upstream.headers["content-type"]) {
      res.set("Content-Type", upstream.headers["content-type"]);
    }
    if (upstream.headers["content-length"]) {
      res.set("Content-Length", upstream.headers["content-length"]);
    }

    upstream.data.pipe(res);
  } catch (error) {
    console.error("OUTPUTS PROXY ERROR:", error.message);
    res.status(404).json({ success: false, error: "File not found" });
  }
});

app.use("/api/traffic", trafficRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log("======================================");
  console.log(" SMART TRAFFIC EXPRESS BACKEND");
  console.log("======================================");
  console.log(`Server: http://localhost:${PORT}`);
  console.log(`AI Service: ${AI_SERVICE_URL}`);
  console.log("======================================");
});
