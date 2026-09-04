const express = require("express");

const router = express.Router();

const {
  detectTrafficImage,
  getTrafficHistory,
  getLatestTrafficAnalysis,
} = require("../controllers/trafficController");

const {
  imageUpload,
} = require("../middleware/uploadMiddleware");


// Image detection
router.post(
  "/detect",
  imageUpload.single("image"),
  detectTrafficImage
);


// History
router.get(
  "/history",
  getTrafficHistory
);


// Latest analysis
router.get(
  "/latest",
  getLatestTrafficAnalysis
);


module.exports = router;