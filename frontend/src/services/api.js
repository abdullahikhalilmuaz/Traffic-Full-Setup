import axios from "axios";

const API_BASE_URL = "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300000,
});

// ============================================================
// IMAGE DETECTION
// ============================================================

export const detectTraffic = async (imageFile) => {
  const formData = new FormData();

  formData.append("image", imageFile);

  try {
    const response = await api.post("/detect", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },

      timeout: 300000,
    });

    return response.data;
  } catch (error) {
    console.error("Image detection API error:", error);

    throw new Error(
      error.response?.data?.error ||
        error.message ||
        "Failed to analyze image.",
    );
  }
};

// ============================================================
// VIDEO DETECTION
// Video is processed as a background job on the server, since
// a single request can take minutes. This starts the job, then
// polls for status every 2s, calling onProgress(percent) each
// time so the UI can show a live progress bar.
// ============================================================

const VIDEO_POLL_INTERVAL_MS = 2000;

export const detectTrafficVideo = async (videoFile, onProgress) => {
  const formData = new FormData();

  formData.append("video", videoFile);

  let jobId;

  try {
    const startResponse = await api.post("/detect-video/start", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },

      timeout: 60000,
    });

    if (!startResponse.data?.success || !startResponse.data?.job_id) {
      throw new Error(
        startResponse.data?.error || "Failed to start video analysis.",
      );
    }

    jobId = startResponse.data.job_id;
  } catch (error) {
    console.error("Video detection start error:", error);

    throw new Error(
      error.response?.data?.error ||
        error.message ||
        "Failed to start video analysis.",
    );
  }

  return pollVideoJob(jobId, onProgress);
};

const pollVideoJob = (jobId, onProgress) => {
  return new Promise((resolve, reject) => {
    const interval = setInterval(async () => {
      try {
        const response = await api.get(`/detect-video/status/${jobId}`);

        const data = response.data;

        if (typeof onProgress === "function") {
          onProgress(data.progress || 0);
        }

        if (data.status === "done") {
          clearInterval(interval);
          resolve(data.result);
        } else if (data.status === "error") {
          clearInterval(interval);
          reject(new Error(data.error || "Video analysis failed."));
        }
        // otherwise still "queued" or "processing" — keep polling
      } catch (error) {
        clearInterval(interval);

        console.error("Video status poll error:", error);

        reject(
          new Error(
            error.response?.data?.error ||
              error.message ||
              "Lost connection while checking video analysis status.",
          ),
        );
      }
    }, VIDEO_POLL_INTERVAL_MS);
  });
};

// ============================================================
// IMAGE RESULT URL
// ============================================================

export const getResultImageUrl = (resultImagePath) => {
  if (!resultImagePath) {
    return null;
  }

  return `${API_BASE_URL}/${resultImagePath}`;
};

// ============================================================
// VIDEO RESULT URL
// ============================================================

export const getResultVideoUrl = (resultVideoPath) => {
  if (!resultVideoPath) {
    return null;
  }

  return `${API_BASE_URL}/${resultVideoPath}`;
};

// ============================================================
// EXPRESS HEALTH CHECK
// ============================================================

export const checkApiStatus = async () => {
  try {
    const response = await api.get("/");

    return response.status === 200;
  } catch (error) {
    console.error("API status error:", error);

    return false;
  }
};
