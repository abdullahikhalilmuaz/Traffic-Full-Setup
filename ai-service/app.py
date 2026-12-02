
import os
import uuid
import threading
import torch
import cv2
import numpy as np

from pathlib import Path
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from PIL import Image, ImageOps
from ultralytics import YOLO


# ============================================================
# APPLICATION CONFIGURATION
# ============================================================

app = Flask(__name__)

CORS(
    app,
    resources={
        r"/*": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "https://traffic-ai-ui.vercel.app",
            ]
        }
    },
)

BASE_DIR = Path(__file__).resolve().parent

UPLOAD_FOLDER = BASE_DIR / "uploads"
OUTPUT_FOLDER = BASE_DIR / "outputs"

UPLOAD_FOLDER.mkdir(exist_ok=True)
OUTPUT_FOLDER.mkdir(exist_ok=True)

app.config["MAX_CONTENT_LENGTH"] = 300 * 1024 * 1024


# ============================================================
# YOLO MODEL CONFIGURATION
# ============================================================

print("Loading YOLO model...")

MODEL_NAME = "yolov8s.pt"

DEVICE = 0 if torch.cuda.is_available() else "cpu"

model = YOLO(MODEL_NAME)
model.fuse()

# Prevent simultaneous model inference from different threads.
model_lock = threading.Lock()

print(f"YOLO model loaded successfully: {MODEL_NAME}")


# ============================================================
# VEHICLE CLASSES
# ============================================================

VEHICLE_CLASSES = {
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}


# ============================================================
# IMAGE DETECTION SETTINGS
# ============================================================

IMAGE_SIZE = 1536

CONFIDENCE = 0.25

IOU = 0.50


# ============================================================
# VIDEO DETECTION SETTINGS
# ============================================================

VIDEO_IMAGE_SIZE = 640

VIDEO_FRAME_SKIP = 3

VIDEO_MAX_FRAMES = 900

ALLOWED_VIDEO_EXTENSIONS = {
    "mp4",
    "avi",
    "mov",
    "mkv",
    "webm",
}


# ============================================================
# TWO-APPROACH CONFIGURATION
# ============================================================

# The image is divided into two traffic approaches.
#
# Default:
# Left approach  = Left half
# Right approach = Right half
#
# For a fixed camera, you can calibrate the split using:
#
# APPROACH_SPLIT_RATIO=0.52
#
# Or provide an exact pixel position:
#
# APPROACH_SPLIT_X=850

APPROACH_SPLIT_RATIO = float(
    os.getenv("APPROACH_SPLIT_RATIO", "0.50")
)

APPROACH_SPLIT_X = os.getenv("APPROACH_SPLIT_X")

# Signal timing configuration.

MIN_GREEN_TIME = 10

MAX_GREEN_TIME = 50

TOTAL_GREEN_CYCLE = 60

# Vehicle anchor position.
#
# The bottom-centre of the bounding box is used because
# it generally represents where the vehicle touches the road.

USE_BOTTOM_CENTER = True


# ============================================================
# VIDEO JOB STORAGE
# ============================================================

video_jobs = {}

video_jobs_lock = threading.Lock()


# ============================================================
# FILE VALIDATION
# ============================================================

ALLOWED_IMAGE_EXTENSIONS = {
    "jpg",
    "jpeg",
    "png",
    "webp",
}


def allowed_image(filename):

    if "." not in filename:
        return False

    extension = filename.rsplit(".", 1)[1].lower()

    return extension in ALLOWED_IMAGE_EXTENSIONS


def allowed_video(filename):

    if "." not in filename:
        return False

    extension = filename.rsplit(".", 1)[1].lower()

    return extension in ALLOWED_VIDEO_EXTENSIONS


# ============================================================
# IMAGE NORMALIZATION
# ============================================================

def normalize_image(input_path, output_path):

    with Image.open(input_path) as image:

        image = ImageOps.exif_transpose(image)

        if image.mode != "RGB":
            image = image.convert("RGB")

        image.save(
            output_path,
            format="JPEG",
            quality=95,
        )


# ============================================================
# TRAFFIC CLASSIFICATION
# ============================================================

def classify_traffic(total):

    if total < 20:
        return "LOW"

    if total < 50:
        return "MODERATE"

    return "HIGH"


# ============================================================
# DETECT VEHICLES USING YOLO
# ============================================================

def detect_vehicles(source, image_size):

    with model_lock:

        results = model.predict(
            source=source,
            imgsz=image_size,
            conf=CONFIDENCE,
            iou=IOU,
            classes=list(VEHICLE_CLASSES.keys()),
            device=DEVICE,
            verbose=False,
        )

    if not results:
        raise RuntimeError("YOLO returned no detection results.")

    return results[0]


# ============================================================
# PROCESS YOLO DETECTIONS
# ============================================================

def process_detections(result):

    counts = {
        "cars": 0,
        "motorcycles": 0,
        "buses": 0,
        "trucks": 0,
    }

    detections = []

    if result.boxes is None:
        return counts, detections

    for box in result.boxes:

        class_id = int(box.cls[0].item())

        confidence = float(box.conf[0].item())

        if class_id not in VEHICLE_CLASSES:
            continue

        vehicle_type = VEHICLE_CLASSES[class_id]

        if vehicle_type == "car":
            counts["cars"] += 1

        elif vehicle_type == "motorcycle":
            counts["motorcycles"] += 1

        elif vehicle_type == "bus":
            counts["buses"] += 1

        elif vehicle_type == "truck":
            counts["trucks"] += 1

        coordinates = box.xyxy[0].tolist()

        x1, y1, x2, y2 = coordinates

        detections.append({
            "class": vehicle_type,
            "confidence": round(confidence, 4),

            "box": {
                "x1": round(x1, 2),
                "y1": round(y1, 2),
                "x2": round(x2, 2),
                "y2": round(y2, 2),
            }
        })

    return counts, detections


# ============================================================
# GET APPROACH DIVISION POSITION
# ============================================================

def get_approach_split(width):

    if APPROACH_SPLIT_X is not None:

        try:
            split = int(APPROACH_SPLIT_X)

            return max(1, min(width - 1, split))

        except ValueError:
            pass

    ratio = max(
        0.10,
        min(0.90, APPROACH_SPLIT_RATIO)
    )

    return int(width * ratio)


# ============================================================
# DETERMINE VEHICLE POSITION
# ============================================================

def get_vehicle_anchor(detection):

    box = detection["box"]

    x1 = box["x1"]
    y1 = box["y1"]
    x2 = box["x2"]
    y2 = box["y2"]

    center_x = (x1 + x2) / 2

    if USE_BOTTOM_CENTER:

        center_y = y2

    else:

        center_y = (y1 + y2) / 2

    return int(center_x), int(center_y)


# ============================================================
# ASSIGN VEHICLES TO APPROACHES
# ============================================================

def assign_vehicles_to_approaches(
    detections,
    width,
    height
):

    split_x = get_approach_split(width)

    approaches = {

        "Left Approach": {
            "vehicles": 0,
            "cars": 0,
            "motorcycles": 0,
            "buses": 0,
            "trucks": 0,
            "green_time": 0,
            "color": "#ef4444",
        },

        "Right Approach": {
            "vehicles": 0,
            "cars": 0,
            "motorcycles": 0,
            "buses": 0,
            "trucks": 0,
            "green_time": 0,
            "color": "#10b981",
        },

    }

    for detection in detections:

        x, y = get_vehicle_anchor(detection)

        # Ignore invalid coordinates.

        if x < 0 or x >= width:
            continue

        if y < 0 or y >= height:
            continue

        if x < split_x:

            approach_name = "Left Approach"

        else:

            approach_name = "Right Approach"

        approach = approaches[approach_name]

        approach["vehicles"] += 1

        vehicle_type = detection["class"]

        vehicle_count_key = {
        "car": "cars",
        "motorcycle": "motorcycles",
        "bus": "buses",
        "truck": "trucks",
}

        approach[vehicle_count_key[vehicle_type]] += 1

    return approaches, split_x


# ============================================================
# ADAPTIVE TRAFFIC SIGNAL TIMING
# ============================================================

def calculate_signal_timing(approaches):

    left_count = approaches["Left Approach"]["vehicles"]

    right_count = approaches["Right Approach"]["vehicles"]

    total = left_count + right_count

    if total == 0:

        left_time = TOTAL_GREEN_CYCLE // 2

        right_time = TOTAL_GREEN_CYCLE - left_time

        congested = None

        less_congested = None

        status = "NO_TRAFFIC"

    else:

        available_time = (
            TOTAL_GREEN_CYCLE - (2 * MIN_GREEN_TIME)
        )

        left_share = left_count / total

        right_share = right_count / total

        left_time = MIN_GREEN_TIME + round(
            available_time * left_share
        )

        right_time = TOTAL_GREEN_CYCLE - left_time

        left_time = max(
            MIN_GREEN_TIME,
            min(MAX_GREEN_TIME, left_time)
        )

        right_time = TOTAL_GREEN_CYCLE - left_time

        if left_count > right_count:

            congested = "Left Approach"

            less_congested = "Right Approach"

            status = "LEFT_CONGESTED"

        elif right_count > left_count:

            congested = "Right Approach"

            less_congested = "Left Approach"

            status = "RIGHT_CONGESTED"

        else:

            congested = None

            less_congested = None

            status = "BALANCED"

    approaches["Left Approach"]["green_time"] = int(left_time)

    approaches["Right Approach"]["green_time"] = int(right_time)

    return {

        "congested_approach": congested,

        "less_congested_approach": less_congested,

        "status": status,

        "left_green_time": int(left_time),

        "right_green_time": int(right_time),

        "total_green_cycle": TOTAL_GREEN_CYCLE,

        "minimum_green_time": MIN_GREEN_TIME,

        "maximum_green_time": MAX_GREEN_TIME,

    }


# ============================================================
# DRAW APPROACH REGIONS
# ============================================================

def draw_approach_regions(
    image,
    split_x,
    approaches
):

    height, width = image.shape[:2]

    overlay = image.copy()

    # Left approach: Red.

    cv2.rectangle(
        overlay,
        (0, 0),
        (split_x, height),
        (0, 0, 150),
        -1,
    )

    # Right approach: Green.

    cv2.rectangle(
        overlay,
        (split_x, 0),
        (width, height),
        (0, 150, 0),
        -1,
    )

    # Blend overlays with original image.

    annotated = cv2.addWeighted(
        image,
        0.75,
        overlay,
        0.25,
        0,
    )

    # Draw the approach separator.

    cv2.line(
        annotated,
        (split_x, 0),
        (split_x, height),
        (255, 255, 255),
        3,
    )

    # Display approach counts.

    left_count = approaches["Left Approach"]["vehicles"]

    right_count = approaches["Right Approach"]["vehicles"]

    cv2.putText(
        annotated,
        f"LEFT: {left_count}",
        (30, 45),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (255, 255, 255),
        2,
    )

    cv2.putText(
        annotated,
        f"RIGHT: {right_count}",
        (split_x + 20, 45),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (255, 255, 255),
        2,
    )

    return annotated


# ============================================================
# COMPLETE APPROACH PROCESSING
# ============================================================

def process_approaches_and_signals(
    image,
    detections
):

    height, width = image.shape[:2]

    approaches, split_x = assign_vehicles_to_approaches(
        detections,
        width,
        height,
    )

    signal_data = calculate_signal_timing(approaches)

    annotated = draw_approach_regions(
        image,
        split_x,
        approaches,
    )

    return annotated, approaches, signal_data


# ============================================================
# HEALTH CHECK
# ============================================================

@app.route("/", methods=["GET"])
def home():

    return jsonify({

        "success": True,

        "status": "online",

        "service": "Smart Traffic AI Service",

        "model": MODEL_NAME,

        "image_size": IMAGE_SIZE,

        "confidence": CONFIDENCE,

        "device": str(DEVICE),

        "traffic_management": {

            "approaches": [
                "Left Approach",
                "Right Approach"
            ],

            "vehicle_assignment": "Bottom-center bounding box",

            "adaptive_signal_timing": True,

            "minimum_green_time": MIN_GREEN_TIME,

            "maximum_green_time": MAX_GREEN_TIME,

        }

    })


# ============================================================
# IMAGE DETECTION
# ============================================================

@app.route("/detect", methods=["POST"])
def detect_image():

    original_path = None

    clean_path = None

    try:

        if "image" not in request.files:

            return jsonify({
                "success": False,
                "error": "No image file was uploaded."
            }), 400

        image_file = request.files["image"]

        if image_file.filename == "":

            return jsonify({
                "success": False,
                "error": "No image was selected."
            }), 400

        if not allowed_image(image_file.filename):

            return jsonify({
                "success": False,
                "error": "Unsupported image format."
            }), 400

        original_name = secure_filename(
            image_file.filename
        )

        unique_id = uuid.uuid4().hex

        original_path = (
            UPLOAD_FOLDER / f"{unique_id}_{original_name}"
        )

        clean_path = (
            UPLOAD_FOLDER / f"{unique_id}_clean.jpg"
        )

        output_name = f"{unique_id}_detected.jpg"

        output_path = OUTPUT_FOLDER / output_name

        image_file.save(original_path)

        normalize_image(
            original_path,
            clean_path,
        )

        print(f"Analyzing image: {original_name}")

        # YOLO detection.

        result = detect_vehicles(
            str(clean_path),
            IMAGE_SIZE,
        )

        counts, detections = process_detections(result)

        total = sum(counts.values())

        traffic_level = classify_traffic(total)

        # Draw YOLO bounding boxes.

        yolo_annotated = result.plot(
            conf=True,
            labels=True,
            boxes=True,
            line_width=2,
        )

        # Process two traffic approaches.

        annotated, approaches, signal_data = (
            process_approaches_and_signals(
                yolo_annotated,
                detections,
            )
        )

        # Save result.

        annotated_rgb = cv2.cvtColor(
            annotated,
            cv2.COLOR_BGR2RGB,
        )

        Image.fromarray(annotated_rgb).save(
            output_path,
            format="JPEG",
            quality=95,
            optimize=True,
        )

        response = {

            "success": True,

            "media_type": "image",

            "model": MODEL_NAME,

            "settings": {

                "image_size": IMAGE_SIZE,

                "confidence": CONFIDENCE,

                "iou": IOU,

                "approach_split_x": get_approach_split(
                    annotated.shape[1]
                ),

            },

            "vehicles": {

                **counts,

                "total": total,

            },

            "traffic": {

                "level": traffic_level,

            },

            "approaches": approaches,

            "signal_timing": signal_data,

            "detections": detections,

            "result_image": f"outputs/{output_name}",

        }

        print(
            f"Image complete | Vehicles: {total} | "
            f"Congestion: {signal_data['status']}"
        )

        return jsonify(response), 200

    except Exception as error:

        print("IMAGE DETECTION ERROR:", error)

        return jsonify({

            "success": False,

            "error": str(error),

        }), 500

    finally:

        for path in [original_path, clean_path]:

            try:

                if path and path.exists():
                    path.unlink()

            except Exception:
                pass


# ============================================================
# VIDEO DETECTION BACKGROUND PROCESS
# ============================================================

def run_video_detection(
    job_id,
    input_path,
    output_path,
    original_name
):

    cap = None

    writer = None

    try:

        with video_jobs_lock:

            video_jobs[job_id]["status"] = "processing"

        cap = cv2.VideoCapture(str(input_path))

        if not cap.isOpened():

            raise RuntimeError(
                "Could not open the uploaded video."
            )

        fps = cap.get(cv2.CAP_PROP_FPS)

        if not fps or fps <= 0:
            fps = 25

        width = int(
            cap.get(cv2.CAP_PROP_FRAME_WIDTH)
        )

        height = int(
            cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
        )

        raw_total = int(
            cap.get(cv2.CAP_PROP_FRAME_COUNT)
        )

        if width <= 0 or height <= 0:

            raise RuntimeError(
                "Invalid video dimensions."
            )

        expected_frames = (
            min(raw_total, VIDEO_MAX_FRAMES)
            if raw_total > 0
            else VIDEO_MAX_FRAMES
        )

        # Initialize video writer.

        fourcc = cv2.VideoWriter_fourcc(*"mp4v")

        writer = cv2.VideoWriter(
            str(output_path),
            fourcc,
            fps,
            (width, height),
        )

        if not writer.isOpened():

            raise RuntimeError(
                "Could not initialize video output writer."
            )

        frame_index = 0

        frames_processed = 0

        aggregate_counts = {
            "cars": 0,
            "motorcycles": 0,
            "buses": 0,
            "trucks": 0,
        }

        aggregate_approaches = {

            "Left Approach": {
                "vehicles": 0,
                "cars": 0,
                "motorcycles": 0,
                "buses": 0,
                "trucks": 0,
            },

            "Right Approach": {
                "vehicles": 0,
                "cars": 0,
                "motorcycles": 0,
                "buses": 0,
                "trucks": 0,
            },

        }

        last_logged_pct = -1

        # Process video frame by frame.

        while True:

            success, frame = cap.read()

            if not success:
                break

            if frame_index >= VIDEO_MAX_FRAMES:
                break

            output_frame = frame.copy()

            if frame_index % VIDEO_FRAME_SKIP == 0:

                # Run YOLO.

                result = detect_vehicles(
                    frame,
                    VIDEO_IMAGE_SIZE,
                )

                counts, detections = process_detections(
                    result
                )

                for key in aggregate_counts:

                    aggregate_counts[key] += counts[key]

                # Draw YOLO detections.

                yolo_annotated = result.plot(
                    conf=True,
                    labels=True,
                    boxes=True,
                    line_width=2,
                )

                # Analyze approaches.

                (
                    output_frame,
                    approaches,
                    signal_data
                ) = process_approaches_and_signals(
                    yolo_annotated,
                    detections,
                )

                for approach_name in aggregate_approaches:

                    for key in aggregate_approaches[approach_name]:

                        aggregate_approaches[approach_name][key] += (
                            approaches[approach_name][key]
                        )

                frames_processed += 1

            # Write every video frame.

            writer.write(output_frame)

            frame_index += 1

            # Update progress.

            pct = min(
                99,
                int(
                    (frame_index / expected_frames) * 100
                )
            ) if expected_frames else 0

            if pct != last_logged_pct:

                last_logged_pct = pct

                with video_jobs_lock:

                    video_jobs[job_id]["progress"] = pct

        cap.release()

        writer.release()

        cap = None

        writer = None

        if frames_processed == 0:

            raise RuntimeError(
                "No frames could be processed."
            )

        # Calculate average vehicle counts.

        avg_counts = {

            key: round(value / frames_processed)

            for key, value in aggregate_counts.items()

        }

        avg_total = sum(avg_counts.values())

        # Calculate average approach counts.

        avg_approaches = {

            "Left Approach": {},

            "Right Approach": {},

        }

        for approach_name in aggregate_approaches:

            for key, value in aggregate_approaches[approach_name].items():

                avg_approaches[approach_name][key] = round(
                    value / frames_processed
                )

        # Restore approach colors and signal information.

        avg_approaches["Left Approach"]["color"] = "#ef4444"

        avg_approaches["Right Approach"]["color"] = "#10b981"

        # Calculate signal timing using average counts.

        signal_data = calculate_signal_timing(
            avg_approaches
        )

        traffic_level = classify_traffic(avg_total)

        result_payload = {

            "success": True,

            "media_type": "video",

            "model": MODEL_NAME,

            "settings": {

                "image_size": VIDEO_IMAGE_SIZE,

                "confidence": CONFIDENCE,

                "iou": IOU,

                "frame_skip": VIDEO_FRAME_SKIP,

            },

            "vehicles": {

                **avg_counts,

                "total": avg_total,

            },

            "traffic": {

                "level": traffic_level,

            },

            "approaches": avg_approaches,

            "signal_timing": signal_data,

            "frames_processed": frames_processed,

            "result_video": f"outputs/{output_path.name}",

        }

        with video_jobs_lock:

            video_jobs[job_id]["status"] = "done"

            video_jobs[job_id]["progress"] = 100

            video_jobs[job_id]["result"] = result_payload

        print(
            f"Video complete | Frames: {frames_processed} | "
            f"Traffic: {traffic_level} | "
            f"Congestion: {signal_data['status']}"
        )

    except Exception as error:

        print(
            f"[{job_id}] VIDEO DETECTION ERROR:",
            error,
        )

        with video_jobs_lock:

            video_jobs[job_id]["status"] = "error"

            video_jobs[job_id]["error"] = str(error)

    finally:

        try:

            if cap is not None:
                cap.release()

            if writer is not None:
                writer.release()

            if input_path and input_path.exists():
                input_path.unlink()

        except Exception:
            pass


# ============================================================
# START VIDEO DETECTION
# ============================================================

@app.route("/detect-video/start", methods=["POST"])
def start_video_detection():

    if "video" not in request.files:

        return jsonify({

            "success": False,

            "error": "No video file was uploaded."

        }), 400

    video_file = request.files["video"]

    if video_file.filename == "":

        return jsonify({

            "success": False,

            "error": "No video was selected."

        }), 400

    if not allowed_video(video_file.filename):

        return jsonify({

            "success": False,

            "error": "Unsupported video format."

        }), 400

    original_name = secure_filename(
        video_file.filename
    )

    unique_id = uuid.uuid4().hex

    input_path = (
        UPLOAD_FOLDER / f"{unique_id}_{original_name}"
    )

    output_path = (
        OUTPUT_FOLDER / f"{unique_id}_detected.mp4"
    )

    try:

        video_file.save(input_path)

        job_id = unique_id

        with video_jobs_lock:

            video_jobs[job_id] = {

                "status": "queued",

                "progress": 0,

                "result": None,

                "error": None,

            }

        thread = threading.Thread(

            target=run_video_detection,

            args=(
                job_id,
                input_path,
                output_path,
                original_name,
            ),

            daemon=True,

        )

        thread.start()

        return jsonify({

            "success": True,

            "job_id": job_id,

            "message": "Video analysis started successfully.",

        }), 202

    except Exception as error:

        if input_path.exists():
            input_path.unlink()

        return jsonify({

            "success": False,

            "error": str(error),

        }), 500


# ============================================================
# CHECK VIDEO DETECTION STATUS
# ============================================================

@app.route(
    "/detect-video/status/<job_id>",
    methods=["GET"]
)
def video_detection_status(job_id):

    with video_jobs_lock:

        job = video_jobs.get(job_id)

        if not job:

            return jsonify({

                "success": False,

                "error": "Job not found.",

            }), 404

        return jsonify({

            "success": True,

            "status": job["status"],

            "progress": job["progress"],

            "result": job["result"],

            "error": job["error"],

        }), 200


# ============================================================
# SERVE OUTPUT FILES
# ============================================================

@app.route(
    "/outputs/<path:filename>",
    methods=["GET"]
)
def serve_output(filename):

    return send_from_directory(
        OUTPUT_FOLDER,
        filename,
    )


# ============================================================
# SERVE UPLOADED FILES
# ============================================================

@app.route(
    "/uploads/<path:filename>",
    methods=["GET"]
)
def serve_upload(filename):

    return send_from_directory(
        UPLOAD_FOLDER,
        filename,
    )


# ============================================================
# START FLASK SERVER
# ============================================================

if __name__ == "__main__":

    print("")

    print("=" * 60)

    print("SMART TRAFFIC MANAGEMENT AI SYSTEM")

    print("=" * 60)

    print(f"Model: {MODEL_NAME}")

    print(f"Device: {DEVICE}")

    print(f"Image size: {IMAGE_SIZE}")

    print(f"Video image size: {VIDEO_IMAGE_SIZE}")

    print(f"Confidence: {CONFIDENCE}")

    print("Vehicle classes: Car, Motorcycle, Bus, Truck")

    print("Traffic approaches: Left and Right")

    print("Adaptive signal timing: ENABLED")

    print(f"Minimum green time: {MIN_GREEN_TIME}s")

    print(f"Maximum green time: {MAX_GREEN_TIME}s")

    print(f"Approach split ratio: {APPROACH_SPLIT_RATIO}")

    print("Server: http://127.0.0.1:5001")

    print("=" * 60)

    print("")

    app.run(
        host="0.0.0.0",
        port=5001,
        debug=False,
        threaded=True,
    )
