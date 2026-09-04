const mongoose = require("mongoose");

const TrafficAnalysisSchema = new mongoose.Schema(
  {
    analysisId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    mediaType: {
      type: String,
      enum: ["image", "video"],
      required: true,
    },

    vehicles: {
      cars: {
        type: Number,
        default: 0,
      },

      motorcycles: {
        type: Number,
        default: 0,
      },

      buses: {
        type: Number,
        default: 0,
      },

      trucks: {
        type: Number,
        default: 0,
      },

      total: {
        type: Number,
        default: 0,
      },
    },

    traffic: {
      level: {
        type: String,
        enum: ["LOW", "MODERATE", "HIGH", "Severe"],
        default: "LOW",
      },
    },

    resultImage: {
      type: String,
      default: null,
    },

    resultVideo: {
      type: String,
      default: null,
    },

    framesProcessed: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("TrafficAnalysis", TrafficAnalysisSchema);
