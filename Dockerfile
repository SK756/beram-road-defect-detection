FROM python:3.11-slim

WORKDIR /app

# Install system libraries required by OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy backend and frontend source code
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Ensure models directory exists and download pothole weights if missing
RUN mkdir -p backend/models && \
    if [ ! -f backend/models/best.pt ]; then \
        python -c "import urllib.request; urllib.request.urlretrieve('https://huggingface.co/peterhdd/pothole-detection-yolov8/resolve/main/best.pt', 'backend/models/best.pt')"; \
    fi

WORKDIR /app/backend

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
