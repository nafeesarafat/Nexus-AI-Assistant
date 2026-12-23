
import os
from pathlib import Path

from dotenv import load_dotenv

# Load environment variables from backend/.env
BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


class Settings:
    APP_NAME = "NEXUS AI"
    APP_VERSION = "1.0.0"

    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        "sqlite:///./data/nexus.db"
    )

    SECRET_KEY = os.getenv(
        "SECRET_KEY",
        "dev-secret-change-this-before-deployment"
    )

    OLLAMA_URL = os.getenv(
        "OLLAMA_URL",
        "http://127.0.0.1:11434"
    ).rstrip("/")

    OLLAMA_MODEL = os.getenv(
        "OLLAMA_MODEL",
        "qwen2.5:1.5b"
    )

    OLLAMA_TIMEOUT = float(
        os.getenv("OLLAMA_TIMEOUT", "120")
    )

    MAX_HISTORY_MESSAGES = int(
        os.getenv("MAX_HISTORY_MESSAGES", "10")
    )

    WEB_SEARCH_ENABLED = os.getenv("WEB_SEARCH_ENABLED", "true").lower() in {"1", "true", "yes", "on"}
    WEB_SEARCH_MAX_RESULTS = max(1, min(8, int(os.getenv("WEB_SEARCH_MAX_RESULTS", "5"))))
    WEB_SEARCH_REGION = os.getenv("WEB_SEARCH_REGION", "wt-wt")
WHISPER_MODEL = os.getenv(
    "WHISPER_MODEL",
    "base"
)

WHISPER_DEVICE = os.getenv(
    "WHISPER_DEVICE",
    "cpu"
)

WHISPER_COMPUTE_TYPE = os.getenv(
    "WHISPER_COMPUTE_TYPE",
    "int8"
)

PIPER_MODEL_PATH = os.getenv(
    "PIPER_MODEL_PATH",
    str(BACKEND_DIR / "models" / "piper" /
        "en_US-lessac-medium.onnx")
)

MAX_AUDIO_SIZE_MB = int(
    os.getenv("MAX_AUDIO_SIZE_MB", "20")
)

settings = Settings()
