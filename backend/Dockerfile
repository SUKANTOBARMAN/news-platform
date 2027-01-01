FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# System deps for mysqlclient/cryptography build
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    default-libmysqlclient-dev \
    pkg-config \
    curl \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-dev.txt requirements-transcribe.txt ./
# true দিলে নিজের সার্ভারে অডিও-থেকে-লেখা (faster-whisper) যুক্ত হয় — ইমেজ বড় হয়
ARG INSTALL_WHISPER=false

# --- development target (used by docker-compose for local dev) ---
FROM base AS development
ARG INSTALL_WHISPER=false
RUN pip install -r requirements-dev.txt && if [ "$INSTALL_WHISPER" = "true" ]; then pip install -r requirements-transcribe.txt; fi
COPY . .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# --- production target ---
FROM base AS production
ARG INSTALL_WHISPER=false
RUN pip install -r requirements.txt && if [ "$INSTALL_WHISPER" = "true" ]; then pip install -r requirements-transcribe.txt; fi
COPY . .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
