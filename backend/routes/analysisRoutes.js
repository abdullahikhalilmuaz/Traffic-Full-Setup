const express = require("express");

const router = express.Router();

const upload = require("../middleware/upload");

const {
  analyzeImage,
  getHistory,
} = require("../controllers/analysisController");

router.post(
  "/image",
  upload.single("image"),
  analyzeImage
);

router.get("/history", getHistory);

module.exports = router;