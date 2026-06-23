# Use a lightweight Python base image
FROM python:3.10-slim

# Set working directory
WORKDIR /app

# Install system dependencies (needed for gevent/eventlet C extensions and general compilation)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install
COPY requirements.txt .
# Install torch CPU-only first (avoids ~2GB of CUDA libs that are unused in Docker)
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir gunicorn

# Copy application code
COPY . .

# Create uploads and logs directories just in case they are missing
RUN mkdir -p uploads logs

# Expose port
EXPOSE 5000

ENTRYPOINT ["python", "/app/docker_entrypoint.py"]
