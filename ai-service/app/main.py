
import logging
import tempfile
import time

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile, Request
from fastapi.responses import JSONResponse

from .extraction_service import extract_quote
from .schemas import QuoteExtractionResponse


# =========================================================
# LOGGING CONFIGURATION
# =========================================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)

logger = logging.getLogger("HA.AI-Service")


# =========================================================
# CONFIGURATION
# =========================================================

SERVICE_NAME = "HA IT Resource Management - Quote AI"
SERVICE_VERSION = "1.0.0"

MAX_FILE_SIZE = 20 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".pdf",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
}


# =========================================================
# APPLICATION LIFECYCLE
# =========================================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    logger.info("=" * 65)
    logger.info("STARTING HA AI SERVICE")
    logger.info("=" * 65)

    try:
        logger.info("Initializing FastAPI application...")
        logger.info("API configuration loaded successfully.")
        logger.info("Maximum upload size: 20 MB")
        logger.info("Allowed formats: PDF, JPG, JPEG, PNG, WEBP")

        logger.info("AI extraction service: configured")

        logger.info("=" * 65)
        logger.info("HA AI SERVICE STARTED SUCCESSFULLY")
        logger.info("Status       : READY")
        logger.info("API          : http://127.0.0.1:8000")
        logger.info("Health       : http://127.0.0.1:8000/health")
        logger.info("Swagger Docs : http://127.0.0.1:8000/docs")
        logger.info("=" * 65)

        yield

    except Exception:
        logger.exception("CRITICAL ERROR DURING AI SERVICE LIFECYCLE")
        raise

    finally:
        logger.info("=" * 65)
        logger.info("HA AI SERVICE STOPPED")
        logger.info("=" * 65)


# =========================================================
# FASTAPI APPLICATION
# =========================================================

app = FastAPI(
    title=SERVICE_NAME,
    description="AI-powered supplier quotation document extraction",
    version=SERVICE_VERSION,
    lifespan=lifespan,
)


# =========================================================
# HTTP REQUEST MONITORING
# =========================================================

@app.middleware("http")
async def monitor_requests(request: Request, call_next):

    start_time = time.perf_counter()

    method = request.method
    path = request.url.path

    try:
        response = await call_next(request)

        duration = (time.perf_counter() - start_time) * 1000

        status_code = response.status_code

        if status_code >= 500:
            logger.error(
                "%s %s | HTTP %s | %.2f ms",
                method,
                path,
                status_code,
                duration,
            )

        elif status_code >= 400:
            logger.warning(
                "%s %s | HTTP %s | %.2f ms",
                method,
                path,
                status_code,
                duration,
            )

        else:
            logger.info(
                "%s %s | HTTP %s | %.2f ms",
                method,
                path,
                status_code,
                duration,
            )

        return response

    except Exception:
        duration = (time.perf_counter() - start_time) * 1000

        logger.exception(
            "UNHANDLED REQUEST ERROR | %s %s | %.2f ms",
            method,
            path,
            duration,
        )

        raise


# =========================================================
# ROOT ENDPOINT
# =========================================================

@app.get("/")
def root():

    return {
        "success": True,
        "service": "quote-ai",
        "name": SERVICE_NAME,
        "version": SERVICE_VERSION,
        "status": "running",
        "health_url": "/health",
        "documentation_url": "/docs",
    }


# =========================================================
# HEALTH CHECK
# =========================================================

@app.get("/health")
def health():

    return {
        "success": True,
        "service": "quote-ai",
        "status": "ready",
        "version": SERVICE_VERSION,
        "message": "HA AI Service is running correctly.",
    }


# =========================================================
# QUOTE DOCUMENT EXTRACTION
# =========================================================

@app.post(
    "/extract",
    response_model=QuoteExtractionResponse,
)
def extract_document(
    file: UploadFile = File(...),
):

    filename = Path(file.filename or "").name
    extension = Path(filename).suffix.lower()

    temporary_path = None

    start_time = time.perf_counter()

    try:

        # -------------------------------------------------
        # FILE VALIDATION
        # -------------------------------------------------

        if not filename:
            raise HTTPException(
                status_code=400,
                detail="Nom de fichier manquant.",
            )

        if extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Format non autorisé. Utilisez PDF, JPG, PNG ou WEBP.",
            )

        logger.info("-" * 65)
        logger.info("NEW QUOTE EXTRACTION REQUEST")
        logger.info("Filename : %s", filename)
        logger.info("Format   : %s", extension)

        # -------------------------------------------------
        # READ FILE
        # -------------------------------------------------

        content = file.file.read(MAX_FILE_SIZE + 1)

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Le fichier est vide.",
            )

        file_size = len(content)

        if file_size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Fichier trop volumineux : maximum 20 Mo.",
            )

        logger.info(
            "File received successfully | Size: %.2f MB",
            file_size / (1024 * 1024),
        )

        # -------------------------------------------------
        # TEMPORARY FILE CREATION
        # -------------------------------------------------

        with tempfile.NamedTemporaryFile(
            prefix="quote_",
            suffix=extension,
            delete=False,
        ) as temporary_file:

            temporary_file.write(content)

            temporary_path = Path(temporary_file.name)

        logger.info("Temporary file created successfully.")

        # -------------------------------------------------
        # AI EXTRACTION
        # -------------------------------------------------

        logger.info("Starting AI document extraction...")
        logger.info("Extraction engine: Docling / OCR pipeline")

        result = extract_quote(temporary_path)

        result.filename = filename

        # -------------------------------------------------
        # EXTRACTION SUCCESS
        # -------------------------------------------------

        duration = time.perf_counter() - start_time

        logger.info("AI EXTRACTION COMPLETED SUCCESSFULLY")
        logger.info("Filename : %s", filename)
        logger.info("Duration : %.2f seconds", duration)
        logger.info("-" * 65)

        return result

    except HTTPException as error:

        logger.warning(
            "EXTRACTION REQUEST REJECTED | %s | %s",
            filename or "Unknown file",
            error.detail,
        )

        raise

    except Exception:

        logger.exception(
            "AI EXTRACTION FAILED | Filename: %s",
            filename or "Unknown file",
        )

        raise HTTPException(
            status_code=500,
            detail="L'extraction a échoué. Vérifiez le document et les logs.",
        )

    finally:

        # -------------------------------------------------
        # CLEANUP
        # -------------------------------------------------

        if temporary_path and temporary_path.exists():

            try:
                temporary_path.unlink(missing_ok=True)
                logger.info("Temporary file cleaned successfully.")

            except OSError:
                logger.exception("Unable to delete temporary file.")

        try:
            file.file.close()

        except Exception:
            logger.exception("Unable to close uploaded file.")
