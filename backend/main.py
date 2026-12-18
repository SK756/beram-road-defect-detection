from datetime import datetime, timezone
from typing import List, Optional
import uuid

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from detector import RoadDefectDetector

app = FastAPI(
    title="BeRAM Road Defect Detection API",
    description="Real-time pothole & road crack detection with GPS geotagging and severity scoring.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

detector = RoadDefectDetector()
INCIDENT_LOG: List[dict] = []


@app.get("/health")
def health_check():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


@app.post("/api/detect")
async def detect_road_defects(
    file: UploadFile = File(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    confidence: float = Form(0.25),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    image_bytes = await file.read()
    try:
        analysis = detector.analyze_image(image_bytes=image_bytes, conf_threshold=confidence)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    record = {
        "id": str(uuid.uuid4())[:8],
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "latitude": latitude,
        "longitude": longitude,
        "total_defects": analysis["total_defects"],
        "detections": analysis["detections"],
    }
    INCIDENT_LOG.insert(0, record)

    return {
        **record,
        "annotated_image_base64": analysis["annotated_image_base64"],
    }


@app.get("/api/detections")
def list_detections():
    return {"count": len(INCIDENT_LOG), "items": INCIDENT_LOG}
from pathlib import Path
from fastapi.staticfiles import StaticFiles

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")