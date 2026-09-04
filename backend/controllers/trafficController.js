const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const TrafficAnalysis = require("../models/Analysis");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:5001";

// ============================================================
// IMAGE DETECTION
// ============================================================

const detectTrafficImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: "No image uploaded",
    });
  }

  const filePath = req.file.path;

  try {
    const formData = new FormData();

    formData.append("image", fs.createReadStream(filePath), {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    console.log(`Sending image to AI service: ${req.file.originalname}`);

    const aiResponse = await axios.post(`${AI_SERVICE_URL}/detect`, formData, {
      headers: formData.getHeaders(),
      timeout: 300000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });

    const data = aiResponse.data;

    if (!data.success) {
      return res.status(500).json({
        success: false,
        error: data.error || "AI detection failed",
      });
    }

    const analysisId = `AN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    // --------------------------------------------------------
    // SAVE TO MONGODB
    // --------------------------------------------------------

    const analysis = await TrafficAnalysis.create({
      analysisId,

      mediaType: "image",

      vehicles: data.vehicles,

      traffic: data.traffic,

      resultImage: data.result_image || null,
    });

    console.log(`Analysis saved: ${analysis.analysisId}`);

    // --------------------------------------------------------
    // CLEAN TEMPORARY UPLOAD
    // --------------------------------------------------------

    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (cleanupError) {
      console.warn("Could not remove temporary upload:", cleanupError.message);
    }

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return res.json({
      success: true,

      id: analysis.analysisId,

      media_type: "image",

      vehicles: data.vehicles,

      traffic: data.traffic,

      result_image: data.result_image,

      created_at: analysis.createdAt,
    });
  } catch (error) {
    console.error(
      "IMAGE DETECTION ERROR:",
      error.response?.data || error.message,
    );

    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {}

    return res.status(500).json({
      success: false,

      error:
        error.response?.data?.error ||
        error.message ||
        "Failed to process image",
    });
  }
};

// ============================================================
// GET HISTORY
// ============================================================

const getTrafficHistory = async (req, res) => {
  try {
    const history = await TrafficAnalysis.find()
      .sort({ createdAt: -1 })
      .limit(100);

    return res.json({
      success: true,

      count: history.length,

      history,
    });
  } catch (error) {
    console.error("GET HISTORY ERROR:", error.message);

    return res.status(500).json({
      success: false,

      error: "Failed to retrieve traffic history",
    });
  }
};

// ============================================================
// GET LATEST
// ============================================================

const getLatestTrafficAnalysis = async (req, res) => {
  try {
    const latest = await TrafficAnalysis.findOne().sort({ createdAt: -1 });

    return res.json({
      success: true,

      analysis: latest,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,

      error: "Failed to retrieve latest analysis",
    });
  }
};

module.exports = {
  detectTrafficImage,

  getTrafficHistory,

  getLatestTrafficAnalysis,
};
