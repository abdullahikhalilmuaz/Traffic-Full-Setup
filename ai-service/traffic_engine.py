
import cv2
import numpy as np

# Normalized image coordinates.
# These are default camera regions and can be calibrated.
APPROACH_ROIS = {
    "left": [
        (0.0, 0.0),
        (0.50, 0.0),
        (0.50, 1.0),
        (0.0, 1.0)
    ],
    "right": [
        (0.50, 0.0),
        (1.0, 0.0),
        (1.0, 1.0),
        (0.50, 1.0)
    ]
}

VEHICLE_CLASSES = {
    "car", "motorcycle", "bus", "truck"
}

CYCLE_GREEN = 60
MIN_GREEN = 15
MAX_GREEN = 45
YELLOW_TIME = 3
ALL_RED_TIME = 1


def create_polygon(points, width, height):
    points = np.array([
        [
            int(x * (width - 1)),
            int(y * (height - 1))
        ]
        for x, y in points
    ], dtype=np.int32)

    return points.reshape((-1, 1, 2))


def calculate_signal_timing(left_count, right_count):

    total = left_count + right_count

    if total == 0 or left_count == right_count:

        left_green = 30
        right_green = 30
        priority = "balanced"

    else:

        left_green = round(
            CYCLE_GREEN * left_count / total
        )

        left_green = max(
            MIN_GREEN,
            min(MAX_GREEN, left_green)
        )

        right_green = CYCLE_GREEN - left_green

        priority = (
            "left" if left_count > right_count
            else "right"
        )

    clearance = YELLOW_TIME + ALL_RED_TIME

    left_wait = (
        0 if priority in ("left", "balanced")
        else right_green + clearance
    )

    right_wait = (
        0 if priority in ("right", "balanced")
        else left_green + clearance
    )

    return {
        "priority_approach": priority,

        "cycle_green_budget": CYCLE_GREEN,

        "yellow_seconds": YELLOW_TIME,

        "all_red_seconds": ALL_RED_TIME,

        "approaches": {
            "left": {
                "green_seconds": left_green,
                "estimated_wait_until_green": left_wait
            },

            "right": {
                "green_seconds": right_green,
                "estimated_wait_until_green": right_wait
            }
        }
    }


def analyze_traffic(image, detections):

    height, width = image.shape[:2]

    polygons = {
        side: create_polygon(
            points, width, height
        )
        for side, points in APPROACH_ROIS.items()
    }

    counts = {
        "left": 0,
        "right": 0,
        "unassigned": 0
    }

    class_counts = {
        "left": {},
        "right": {}
    }

    assigned = {
        "left": [],
        "right": [],
        "unassigned": []
    }

    for index, detection in enumerate(detections):

        vehicle_class = detection["class"]

        if vehicle_class not in VEHICLE_CLASSES:
            continue

        box = detection["box"]

        # Bottom-centre of vehicle bounding box.
        x = int(
            (box["x1"] + box["x2"]) / 2
        )

        y = int(box["y2"])

        point = (
            max(0, min(width - 1, x)),
            max(0, min(height - 1, y))
        )

        left_inside = cv2.pointPolygonTest(
            polygons["left"], point, False
        ) >= 0

        right_inside = cv2.pointPolygonTest(
            polygons["right"], point, False
        ) >= 0

        if left_inside and not right_inside:
            side = "left"

        elif right_inside and not left_inside:
            side = "right"

        else:
            side = "unassigned"

        counts[side] += 1
        assigned[side].append(index)

        if side != "unassigned":

            class_counts[side][vehicle_class] = (
                class_counts[side].get(vehicle_class, 0) + 1
            )

    left = counts["left"]
    right = counts["right"]

    if left > right:
        congested = "left"
    elif right > left:
        congested = "right"
    else:
        congested = "balanced"

    def congestion_level(current, other):

        if current == 0:
            return "LOW"

        if current >= max(8, other * 1.5):
            return "HIGH"

        if current > other or current >= 5:
            return "MODERATE"

        return "LOW"

    signal = calculate_signal_timing(
        left, right
    )

    analysis = {
        "status": "success",

        "approach_reference": "image_relative",

        "vehicles": {
            "left": left,
            "right": right,
            "unassigned": counts["unassigned"],
            "total": left + right
        },

        "approaches": {
            "left": {
                "vehicles": left,
                "classes": class_counts["left"],
                "congestion": congestion_level(left, right)
            },

            "right": {
                "vehicles": right,
                "classes": class_counts["right"],
                "congestion": congestion_level(right, left)
            }
        },

        "most_congested_approach": congested,

        "signal_plan": signal,

        "warnings": []
    }

    if counts["unassigned"]:
        analysis["warnings"].append(
            "Some vehicles were outside the configured approach regions."
        )

    return analysis, polygons


def draw_traffic_analysis(image, analysis, polygons):

    output = image.copy()
    overlay = output.copy()

    colors = {
        "left": (0, 0, 255),
        "right": (0, 180, 0)
    }

    for side in ("left", "right"):

        cv2.fillPoly(
            overlay,
            [polygons[side]],
            colors[side]
        )

    output = cv2.addWeighted(
        overlay, 0.18,
        output, 0.82, 0
    )

    height, width = output.shape[:2]

    for side in ("left", "right"):

        polygon = polygons[side]

        cv2.polylines(
            output,
            [polygon],
            True,
            colors[side],
            3
        )

        count = analysis["vehicles"][side]

        green = analysis["signal_plan"][
            "approaches"
        ][side]["green_seconds"]

        x = 20 if side == "left" else width // 2 + 20

        label = (
            f"{side.upper()}: {count} vehicles "
            f"| GREEN: {green}s"
        )

        cv2.putText(
            output,
            label,
            (x, 35),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            colors[side],
            2,
            cv2.LINE_AA
        )

    return output
