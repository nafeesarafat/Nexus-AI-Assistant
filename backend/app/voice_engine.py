
import io
import os
import wave
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from faster_whisper import WhisperModel
from piper import PiperVoice

load_dotenv()

BACKEND_DIR = Path(__file__).resolve().parents[1]

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base")
WHISPER_MODEL_PATH = os.getenv("WHISPER_MODEL_PATH", "").strip()
WHISPER_DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
WHISPER_COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

def _resolve_model_path(value: str, default_name: str = "") -> str:
    raw = (value or default_name).strip()
    if not raw:
        return ""
    path = Path(raw).expanduser()
    if not path.is_absolute():
        path = BACKEND_DIR / path
    return str(path.resolve())


PIPER_MODEL_PATH = _resolve_model_path(
    os.getenv("PIPER_MODEL_PATH", ""),
    "models/piper/en_US-lessac-medium.onnx",
)
PIPER_BN_MODEL_PATH = _resolve_model_path(
    os.getenv("PIPER_BN_MODEL_PATH", "")
)


@lru_cache(maxsize=1)
def get_whisper_model() -> WhisperModel:
    """
    Load Whisper once and reuse it.
    """

    model_path = WHISPER_MODEL_PATH or WHISPER_MODEL

    if WHISPER_MODEL_PATH and not Path(WHISPER_MODEL_PATH).exists():
        raise FileNotFoundError(
            f"Whisper model not found: {WHISPER_MODEL_PATH}"
        )

    return WhisperModel(
        model_path,
        device=WHISPER_DEVICE,
        compute_type=WHISPER_COMPUTE_TYPE,
    )


@lru_cache(maxsize=2)
def get_piper_voice(language: str) -> PiperVoice:
    """
    Load the Piper model for the requested language.
    """

    if language == "bn":
        if not PIPER_BN_MODEL_PATH:
            raise FileNotFoundError(
                "Bengali Piper model is not configured."
            )

        model_path = Path(PIPER_BN_MODEL_PATH)

    else:
        model_path = Path(PIPER_MODEL_PATH)

    if not model_path.is_file():
        raise FileNotFoundError(
            f"Piper model not found: {model_path}"
        )

    return PiperVoice.load(str(model_path))


def transcribe_audio_file(
    audio_path: str,
    language: str = "auto",
) -> dict:
    """
    Convert recorded audio into text using Whisper.

    language:
        auto -> detect language
        en   -> English
        bn   -> Bengali
    """

    whisper = get_whisper_model()

    selected_language = (
        language if language in {"en", "bn"} else None
    )

    segments, info = whisper.transcribe(
        audio_path,
        language=selected_language,
        beam_size=5,
        vad_filter=True,
    )

    transcript_parts = [
        segment.text.strip()
        for segment in segments
        if segment.text.strip()
    ]

    transcript = " ".join(transcript_parts).strip()

    return {
        "text": transcript,
        "language": info.language,
        "language_probability": info.language_probability,
    }


def detect_tts_language(text: str, requested_language: str) -> str:
    """
    Select Bengali or English Piper voice.
    """

    if requested_language in {"en", "bn"}:
        return requested_language

    if any("\u0980" <= character <= "\u09FF" for character in text):
        return "bn"

    return "en"


def synthesize_speech(
    text: str,
    language: str = "auto",
) -> bytes:
    """
    Convert text into WAV audio using Piper.
    """

    clean_text = text.strip()

    if not clean_text:
        raise ValueError("Speech text cannot be empty.")

    if len(clean_text) > 5000:
        raise ValueError("Speech text is too long.")

    selected_language = detect_tts_language(
        clean_text,
        language,
    )

    voice = get_piper_voice(selected_language)

    audio_buffer = io.BytesIO()

    with wave.open(audio_buffer, "wb") as wav_file:
        voice.synthesize_wav(clean_text, wav_file)

    audio_buffer.seek(0)

    return audio_buffer.getvalue()
