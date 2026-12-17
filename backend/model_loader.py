from pathlib import Path
from ultralytics import YOLO

MODELS_DIR = Path(__file__).resolve().parent / "models"
CUSTOM_WEIGHTS = MODELS_DIR / "best.pt"
FALLBACK_WEIGHTS = "yolov8n.pt"

DEFECT_CLASS_MAP = {
    "0": "Pothole",
    "pothole": "Pothole",
    "D40": "Pothole",
    "longitudinal_crack": "Longitudinal Crack",
    "D00": "Longitudinal Crack",
    "transverse_crack": "Transverse Crack",
    "D10": "Transverse Crack",
    "alligator_crack": "Alligator Crack",
    "D20": "Alligator Crack",
}

def load_road_defect_model() -> tuple[YOLO, str]:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    if CUSTOM_WEIGHTS.exists():
        return YOLO(str(CUSTOM_WEIGHTS)), "custom-road-defect (best.pt)"
    return YOLO(FALLBACK_WEIGHTS), "baseline (yolov8n.pt)"

def normalize_defect_label(raw_label: str) -> str:
    return DEFECT_CLASS_MAP.get(raw_label, raw_label.replace("_", " ").title())
