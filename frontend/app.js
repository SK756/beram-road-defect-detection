const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://localhost:8000"
  : window.location.origin;

let currentLat = null;
let currentLng = null;
let stream = null;

const video = document.getElementById("camera-stream");
const canvas = document.getElementById("capture-canvas");
const startCamBtn = document.getElementById("start-cam-btn");
const captureBtn = document.getElementById("capture-btn");
const fileInput = document.getElementById("file-input");
const statusMsg = document.getElementById("status-msg");
const resultPreview = document.getElementById("result-preview");
const annotatedImg = document.getElementById("annotated-img");
const defectList = document.getElementById("defect-list");

const map = L.map("map").setView([21.1458, 79.0882], 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);
const markersLayer = L.layerGroup().addTo(map);

function updateGPS() {
  const badge = document.getElementById("gps-badge");
  if (!navigator.geolocation) {
    badge.textContent = "GPS: Unsupported";
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      currentLat = Number(pos.coords.latitude.toFixed(6));
      currentLng = Number(pos.coords.longitude.toFixed(6));
      document.getElementById("lat-val").textContent = currentLat;
      document.getElementById("lng-val").textContent = currentLng;
      badge.textContent = "GPS: Locked";
      badge.className = "badge badge-ok";
      map.setView([currentLat, currentLng], 15);
    },
    () => {
      badge.textContent = "GPS: Permission Denied";
      badge.className = "badge badge-warn";
    },
    { enableHighAccuracy: true }
  );
}

startCamBtn.addEventListener("click", async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    video.srcObject = stream;
    captureBtn.disabled = false;
    startCamBtn.textContent = "Camera Active";
  } catch (err) {
    statusMsg.textContent = "Camera access blocked or unavailable. Use 'Upload Road Photo' instead.";
  }
});

captureBtn.addEventListener("click", () => {
  if (!video.videoWidth) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  canvas.toBlob((blob) => sendFrameForDetection(blob, "camera_capture.jpg"), "image/jpeg", 0.9);
});

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) sendFrameForDetection(file, file.name);
});

async function sendFrameForDetection(imageBlob, filename) {
  statusMsg.textContent = "Running YOLOv8 road defect inference...";
  const formData = new FormData();
  formData.append("file", imageBlob, filename);
  if (currentLat !== null) formData.append("latitude", currentLat);
  if (currentLng !== null) formData.append("longitude", currentLng);

  try {
    const res = await fetch(${API_BASE}/api/detect, { method: "POST", body: formData });
    if (!res.ok) throw new Error(Server error ());
    const data = await res.json();
    renderResult(data);
    loadAllPins();
  } catch (err) {
    statusMsg.textContent = Detection failed: . Ensure backend is running.;
  }
}

function renderResult(data) {
  resultPreview.hidden = false;
  annotatedImg.src = data.annotated_image_base64;
  statusMsg.textContent = Detected  defect(s) [ID: ];

  defectList.innerHTML = data.detections.length
    ? data.detections.map((d) => 
        <div class="defect-item">
          <span><strong></strong> (% | % frame)</span>
          <span class="sev-"> Severity</span>
        </div>
      ).join("")
    : <div class="defect-item">No potholes or road cracks detected above threshold.</div>;
}

async function loadAllPins() {
  try {
    const res = await fetch(${API_BASE}/api/detections);
    const data = await res.json();
    markersLayer.clearLayers();
    data.items.forEach((item) => {
      if (item.latitude && item.longitude) {
        const summary = item.detections.map(d => ${d.defect_type} ()).join(", ") || "Clean road";
        L.marker([item.latitude, item.longitude])
          .bindPopup(<strong>Incident #</strong><br><br><small></small>)
          .addTo(markersLayer);
      }
    });
  } catch (_) {}
}

document.getElementById("refresh-gps-btn").addEventListener("click", updateGPS);
updateGPS();
loadAllPins();
