const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://localhost:8000"
  : window.location.origin;

let currentLat = null;
let currentLng = null;
let stream = null;
let allHistoryItems = [];

const video = document.getElementById("camera-stream");
const canvas = document.getElementById("capture-canvas");
const startCamBtn = document.getElementById("start-cam-btn");
const captureBtn = document.getElementById("capture-btn");
const fileInput = document.getElementById("file-input");
const confSlider = document.getElementById("conf-slider");
const confVal = document.getElementById("conf-val");
const statusMsg = document.getElementById("status-msg");
const statusPill = document.getElementById("status-pill");
const resultPreview = document.getElementById("result-preview");
const originalImg = document.getElementById("original-img");
const annotatedImg = document.getElementById("annotated-img");
const defectList = document.getElementById("defect-list");

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true
}).setView([21.1458, 79.0882], 13);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
  maxZoom: 19,
  crossOrigin: true
}).addTo(map);

const markersLayer = L.layerGroup().addTo(map);

function refreshMapSize() {
  setTimeout(() => map.invalidateSize(), 250);
}
window.addEventListener("load", refreshMapSize);
window.addEventListener("resize", refreshMapSize);

confSlider.addEventListener("input", () => {
  confVal.textContent = Number(confSlider.value).toFixed(2);
});

function updateGPS() {
  const badge = document.getElementById("gps-badge");
  if (!navigator.geolocation) {
    badge.textContent = "GPS: Unsupported";
    badge.className = "badge badge-warn";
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
      map.setView([currentLat, currentLng], 16);
      refreshMapSize();
    },
    () => {
      badge.textContent = "GPS: Permission Denied";
      badge.className = "badge badge-warn";
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function getTopSeverity(detections) {
  if (!detections || !detections.length) return "Low";
  if (detections.some(d => d.severity === "High")) return "High";
  if (detections.some(d => d.severity === "Medium")) return "Medium";
  return "Low";
}

function severityColor(sev) {
  if (sev === "High") return "#ef4444";
  if (sev === "Medium") return "#f59e0b";
  return "#10b981";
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
  } catch {
    statusMsg.textContent = "Camera unavailable or blocked. Use 'Upload Photo' instead.";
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
  originalImg.src = URL.createObjectURL(imageBlob);
  statusPill.textContent = "Analyzing...";
  statusMsg.textContent = "Running YOLOv8 road defect inference...";

  const formData = new FormData();
  formData.append("file", imageBlob, filename);
  formData.append("confidence", confSlider.value);
  if (currentLat !== null) formData.append("latitude", currentLat);
  if (currentLng !== null) formData.append("longitude", currentLng);

  try {
    const res = await fetch(`${API_BASE}/api/detect`, { method: "POST", body: formData });
    if (!res.ok) throw new Error(`Server error (${res.status})`);
    const data = await res.json();
    renderResult(data);
    loadDashboardData();
  } catch (err) {
    statusPill.textContent = "Error";
    statusMsg.textContent = `Detection failed: ${err.message}. Ensure backend is running.`;
  }
}

function renderResult(data) {
  resultPreview.hidden = false;
  annotatedImg.src = data.annotated_image_base64;
  statusPill.textContent = `${data.total_defects} defect(s)`;
  statusMsg.textContent = `Inspection #${data.id} complete using threshold ${confSlider.value}.`;

  defectList.innerHTML = data.detections.length
    ? data.detections.map((d) => `
        <div class="defect-item">
          <span><strong>${d.defect_type}</strong> • ${(d.confidence * 100).toFixed(1)}% conf • ${d.area_percent}% frame</span>
          <span class="sev-${d.severity}">${d.severity}</span>
        </div>
      `).join("")
    : `<div class="defect-item">No road defects detected above threshold.</div>`;

  refreshMapSize();
}

async function loadDashboardData() {
  try {
    const res = await fetch(`${API_BASE}/api/detections`);
    const data = await res.json();
    allHistoryItems = data.items || [];

    let totalDefects = 0;
    let highCount = 0;
    let confSum = 0;
    let confCount = 0;

    markersLayer.clearLayers();
    const bounds = [];
    const rows = [];

    allHistoryItems.forEach((item) => {
      const topSev = getTopSeverity(item.detections);
      totalDefects += item.total_defects || 0;
      (item.detections || []).forEach((d) => {
        if (d.severity === "High") highCount++;
        confSum += d.confidence;
        confCount++;
      });

      if (item.latitude && item.longitude) {
        const lat = Number(item.latitude);
        const lng = Number(item.longitude);
        bounds.push([lat, lng]);

        const details = (item.detections || []).length
          ? item.detections.map(d =>
              `• ${d.defect_type} (${(d.confidence * 100).toFixed(0)}%) — <b>${d.severity}</b>`
            ).join("<br>")
          : "Clean road (no defects)";

        L.circleMarker([lat, lng], {
          radius: 10,
          color: "#ffffff",
          weight: 2,
          fillColor: severityColor(topSev),
          fillOpacity: 0.95
        })
          .bindPopup(
            `<div style="min-width:180px;font-family:sans-serif;">
               <strong>Inspection #${item.id}</strong><br>
               <span style="color:${severityColor(topSev)};font-weight:bold;">Top Severity: ${topSev}</span><br><br>
               ${details}<br><br>
               <small><b>Coords:</b> ${lat}, ${lng}<br><b>Time:</b> ${new Date(item.timestamp).toLocaleString()}</small>
             </div>`
          )
          .addTo(markersLayer);
      }

      const coords = (item.latitude && item.longitude) ? `${item.latitude}, ${item.longitude}` : "N/A";
      rows.push(`
        <tr>
          <td><code>${item.id}</code></td>
          <td>${new Date(item.timestamp).toLocaleString()}</td>
          <td>${item.total_defects}</td>
          <td class="sev-${topSev}">${topSev}</td>
          <td>${coords}</td>
        </tr>
      `);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 16);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
    refreshMapSize();

    document.getElementById("kpi-scans").textContent = allHistoryItems.length;
    document.getElementById("kpi-defects").textContent = totalDefects;
    document.getElementById("kpi-high").textContent = highCount;
    document.getElementById("kpi-conf").textContent = confCount ? `${((confSum / confCount) * 100).toFixed(1)}%` : "--";
    document.getElementById("log-count").textContent = `${allHistoryItems.length} record(s)`;
    document.getElementById("history-body").innerHTML = rows.length
      ? rows.reverse().join("")
      : `<tr><td colspan="5" class="muted empty-row">No inspections logged yet.</td></tr>`;
  } catch (_) {}
}

document.getElementById("export-csv-btn").addEventListener("click", () => {
  if (!allHistoryItems.length) return;
  const header = "id,timestamp,latitude,longitude,total_defects,top_severity\n";
  const body = allHistoryItems.map(i =>
    `${i.id},${i.timestamp},${i.latitude ?? ""},${i.longitude ?? ""},${i.total_defects},${getTopSeverity(i.detections)}`
  ).join("\n");
  const blob = new Blob([header + body], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "beram_road_inspections.csv";
  a.click();
});

document.getElementById("refresh-gps-btn").addEventListener("click", updateGPS);
updateGPS();
loadDashboardData();