# BeRAM Road Command Dashboard

A real-time **Smart City Road Defect Detection and Monitoring System** powered by **YOLOv8**, **FastAPI**, **OpenCV**, and **Leaflet.js**. Built for the BeRAM ML Internship submission.

## Live Demo & Links
* **Live App:** https://beram-road-defect-detection.onrender.com
* **GitHub Repository:** https://github.com/SK756/beram-road-defect-detection
* **Demo Video (60–90s):** https://drive.google.com/file/d/1AStlv32NW1HiLGIWAHocH_LfrMDRAa8a/view

---

## Key Features
* **Automated Road Defect Detection:** Detects potholes and cracks from uploaded photos or live camera feeds using YOLOv8.
* **Readable, Severity-Aware Annotations:** Draws clean, color-coded bounding boxes with human-readable labels (e.g., `Pothole 82%`, `Pothole 43%`).
* **Explainable Severity Scoring:** Classifies defects as **High (Red)**, **Medium (Orange)**, or **Low (Green)** using both bounding-box frame area ratio and model confidence.
* **Interactive Geotagged Map:** Displays inspection markers on OpenStreetMap via Leaflet.js with severity-based colors and clickable popups.
* **KPI Dashboard & History Log:** Tracks total inspections, detected defects, high-severity alerts, and average confidence.
* **CSV Report Export:** One-click export of inspection logs for downstream maintenance workflows.

---

## System Architecture

```mermaid
flowchart LR
    A[Road Image / Camera] --> B[FastAPI Backend]
    B --> C[YOLOv8 Model]
    C --> D[Severity & OpenCV Annotation]
    D --> E[GPS Geotagging]
    E --> F[Leaflet.js OpenStreetMap]
    E --> G[Inspection History & KPIs]
    G --> H[CSV Report Export]
```

---

## Tech Stack
* **Backend:** Python, FastAPI, Uvicorn
* **Computer Vision / ML:** Ultralytics YOLOv8, OpenCV, NumPy
* **Frontend:** HTML5, CSS3, Vanilla JavaScript, Leaflet.js (OpenStreetMap)
* **Deployment:** Docker, Render Cloud (Free tier)

---

## Local Setup

```bash
git clone [https://github.com/SK756/beram-road-defect-detection.git](https://github.com/SK756/beram-road-defect-detection.git)
cd beram-road-defect-detection/backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Then open `frontend/index.html` or visit `http://localhost:8000`.

### Docker Run
```bash
docker build -t beram-road-dashboard .
docker run -p 8000:8000 beram-road-dashboard
```

---

## Limitations & Notes
* **Free-tier Hosting:** Deployed on Render Free tier, which spins down after inactivity (cold starts may take ~50 seconds).
* **Storage:** Inspection history is stored in-memory and resets when the container restarts.
