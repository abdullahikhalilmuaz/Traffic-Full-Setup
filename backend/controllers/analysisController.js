const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

const Analysis = require("../models/Analysis");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:5001";

const analyzeImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No image uploaded",
      });
    }

    const formData = new FormData();
    formData.append("image", fs.createReadStream(req.file.path));

    const aiResponse = await axios.post(`${AI_SERVICE_URL}/detect`, formData, {
      headers: formData.getHeaders(),
      maxBodyLength: Infinity,
    });

    const result = aiResponse.data;

    const savedAnalysis = await Analysis.create({
      vehicles: {
        cars: result.vehicles?.cars || 0,
        motorcycles: result.vehicles?.motorcycles || 0,
        buses: result.vehicles?.buses || 0,
        trucks: result.vehicles?.trucks || 0,
        total: result.vehicles?.total || 0,
      },
      traffic: {
        level: result.traffic?.level || "Unknown",
      },
      resultImage: result.resultImage || "",
    });

    // Clean up
    fs.unlink(req.file.path, () => {});

    return res.json({
      success: true,
      analysis: savedAnalysis,
      aiResult: result,
      // Add this line to return the image
      imageWithBoxes: result.resultImage || null,
    });
  } catch (error) {
    console.error("Analyze Image Error:");
    console.error(error.response?.data || error.message);

    // Clean up file if exists
    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    return res.status(500).json({
      success: false,
      error: error.response?.data || error.message || "Analysis failed",
    });
  }
};

const getHistory = async (req, res) => {
  try {
    const history = await Analysis.find().sort({ createdAt: -1 }).limit(50);

    res.json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

module.exports = {
  analyzeImage,
  getHistory,
};
