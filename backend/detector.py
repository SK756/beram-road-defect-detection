import base64
import cv2
import numpy as np
from model_loader import load_road_defect_model, normalize_defect_label


class RoadDefectDetector:
    def __init__(self):
        self.model, self.model_mode = load_road_defect_model()

    def _calculate_severity(self, area_ratio: float, confidence: float) -> str:
        if area_ratio >= 0.08 or (area_ratio >= 0.04 and confidence >= 0.75):
            return "High"
        if area_ratio >= 0.02 or confidence >= 0.55:
            return "Medium"
        return "Low"

    def _severity_bgr(self, severity: str) -> tuple:
        # OpenCV uses BGR format
        if severity == "High":
            return (68, 68, 239)     # Red (#ef4444)
        if severity == "Medium":
            return (11, 158, 245)    # Orange (#f59e0b)
        return (129, 185, 16)        # Green (#10b981)

    def analyze_image(self, image_bytes: bytes, conf_threshold: float = 0.25) -> dict:
        np_arr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Invalid or unreadable image file.")

        height, width = img.shape[:2]
        total_area = float(height * width)

        results = self.model.predict(source=img, conf=conf_threshold, verbose=False)
        result = results[0]

        annotated_img = img.copy()
        detections = []

        box_thickness = max(2, int(min(width, height) / 250))
        font_scale = max(0.55, min(width, height) / 900)
        font_thickness = max(1, box_thickness - 1)

        for box in result.boxes:
            x1, y1, x2, y2 = [float(coord) for coord in box.xyxy[0].tolist()]
            conf = float(box.conf[0].item())
            cls_id = int(box.cls[0].item())
            raw_label = result.names.get(cls_id, "road_defect")
            label = normalize_defect_label(raw_label)

            box_area = max(0.0, (x2 - x1) * (y2 - y1))
            area_ratio = box_area / total_area if total_area > 0 else 0.0
            severity = self._calculate_severity(area_ratio, conf)
            color = self._severity_bgr(severity)

            ix1, iy1, ix2, iy2 = int(x1), int(y1), int(x2), int(y2)
            cv2.rectangle(annotated_img, (ix1, iy1), (ix2, iy2), color, box_thickness)

            display_text = f"{label} {int(round(conf * 100))}%"
            (text_w, text_h), baseline = cv2.getTextSize(
                display_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness
            )
            label_y1 = max(0, iy1 - text_h - baseline - 8)
            label_y2 = label_y1 + text_h + baseline + 8
            cv2.rectangle(
                annotated_img, (ix1, label_y1), (ix1 + text_w + 10, label_y2), color, -1
            )
            cv2.putText(
                annotated_img,
                display_text,
                (ix1 + 5, label_y2 - baseline - 3),
                cv2.FONT_HERSHEY_SIMPLEX,
                font_scale,
                (255, 255, 255),
                font_thickness,
                cv2.LINE_AA,
            )

            detections.append({
                "defect_type": label,
                "confidence": round(conf, 3),
                "severity": severity,
                "area_percent": round(area_ratio * 100, 2),
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
            })

        _, buffer = cv2.imencode(".jpg", annotated_img)
        annotated_b64 = base64.b64encode(buffer).decode("utf-8")

        return {
            "model_mode": self.model_mode,
            "image_width": width,
            "image_height": height,
            "total_defects": len(detections),
            "detections": detections,
            "annotated_image_base64": f"data:image/jpeg;base64,{annotated_b64}",
        }