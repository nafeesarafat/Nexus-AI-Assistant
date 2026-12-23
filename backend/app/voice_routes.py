
import logging
import os
import tempfile

from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from starlette.responses import Response

from app.voice_engine import (
    transcribe_audio_file,
    synthesize_speech,
    WHISPER_MODEL_PATH,
    WHISPER_MODEL,
    PIPER_MODEL_PATH,
    PIPER_BN_MODEL_PATH,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/voice",
    tags=["Voice"],
)

MAX_AUDIO_SIZE_MB = int(
    os.getenv("MAX_AUDIO_SIZE_MB", "15")
)

MAX_AUDIO_BYTES = MAX_AUDIO_SIZE_MB * 1024 * 1024

ALLOWED_AUDIO_EXTENSIONS = {
    ".webm",
    ".wav",
    ".mp3",
    ".m4a",
    ".ogg",
    ".mp4",
    ".mpeg",
    ".mpga",
    ".flac",
}


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    language: Literal["auto", "en", "bn"] = "auto"


@router.get("/status")
async def voice_status():
    """
    Check voice configuration without loading models.
    """

    english_model_exists = Path(PIPER_MODEL_PATH).is_file()

    bengali_model_exists = (
        bool(PIPER_BN_MODEL_PATH)
        and Path(PIPER_BN_MODEL_PATH).is_file()
    )

    return {
        "status": "available",
        "speech_to_text": {
            "engine": "faster-whisper",
            "model": WHISPER_MODEL_PATH or WHISPER_MODEL,
        },
        "text_to_speech": {
            "engine": "piper",
            "english_available": english_model_exists,
            "bengali_available": bengali_model_exists,
        },
        "max_audio_size_mb": MAX_AUDIO_SIZE_MB,
    }


@router.post("/transcribe")
async def transcribe(
    audio: UploadFile = File(...),
    language: Literal["auto", "en", "bn"] = Form("auto"),
):
    """
    Receive recorded audio and return Whisper transcript.
    """

    suffix = Path(audio.filename or "").suffix.lower()

    if suffix not in ALLOWED_AUDIO_EXTENSIONS:
        content_type = (audio.content_type or "").lower()

        mime_extensions = {
            "audio/webm": ".webm",
            "audio/wav": ".wav",
            "audio/x-wav": ".wav",
            "audio/ogg": ".ogg",
            "audio/mpeg": ".mp3",
            "audio/mp4": ".m4a",
            "audio/x-m4a": ".m4a",
        }

        suffix = mime_extensions.get(content_type, "")

    if suffix not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported audio format.",
        )

    audio_bytes = await audio.read(MAX_AUDIO_BYTES + 1)

    if not audio_bytes:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty.",
        )

    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Audio exceeds {MAX_AUDIO_SIZE_MB} MB.",
        )

    temporary_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=suffix,
            delete=False,
        ) as temporary_file:
            temporary_file.write(audio_bytes)
            temporary_path = temporary_file.name

        result = await run_in_threadpool(
            transcribe_audio_file,
            temporary_path,
            language,
        )

        if not result["text"]:
            raise HTTPException(
                status_code=422,
                detail="No speech could be recognized.",
            )

        return {
            "success": True,
            "transcript": result["text"],
            "language": result["language"],
            "language_probability": result[
                "language_probability"
            ],
        }

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error),
        )

    except Exception:
        logger.exception("Voice transcription failed.")

        raise HTTPException(
            status_code=500,
            detail="Voice transcription failed.",
        )

    finally:
        await audio.close()

        if temporary_path:
            try:
                os.remove(temporary_path)
            except OSError:
                logger.warning(
                    "Unable to remove temporary audio file."
                )


@router.post("/speak")
async def speak(request: SpeakRequest):
    """
    Generate WAV speech from text using Piper.
    """

    try:
        audio_bytes = await run_in_threadpool(
            synthesize_speech,
            request.text,
            request.language,
        )

        return Response(
            content=audio_bytes,
            media_type="audio/wav",
            headers={
                "Content-Disposition": 'inline; filename="nexus-voice.wav"',
                "Cache-Control": "no-store",
            },
        )

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error),
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception:
        logger.exception("Voice synthesis failed.")

        raise HTTPException(
            status_code=500,
            detail="Voice synthesis failed.",
        )
