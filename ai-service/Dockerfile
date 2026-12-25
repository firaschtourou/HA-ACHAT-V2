
# ============================================
# HA ACHAT - AI SERVICE
# FastAPI + Docling
# ============================================

FROM python:3.11-slim

# ============================================
# SYSTEM DEPENDENCIES
# ============================================

RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgl1 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# ============================================
# WORKING DIRECTORY
# ============================================

WORKDIR /app

# ============================================
# PYTHON DEPENDENCIES
# ============================================

COPY requirements.txt .

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ============================================
# APPLICATION FILES
# ============================================

COPY . .

# ============================================
# UPLOAD DIRECTORIES
# ============================================

RUN mkdir -p /app/uploads/quotes

# ============================================
# ENVIRONMENT
# ============================================

ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# ============================================
# PORT
# ============================================

EXPOSE 8000

# ============================================
# START APPLICATION
# ============================================

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
