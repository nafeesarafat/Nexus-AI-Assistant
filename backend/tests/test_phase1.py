"""Run from the backend folder:  python -m unittest discover -s tests -v"""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import database, voice_engine, voice_routes
from app.main import app


class Phase1Tests(unittest.TestCase):
    def setUp(self):
        # Never touch the real conversation database.
        self.folder = tempfile.TemporaryDirectory()
        patcher = patch.object(
            database, "DATABASE_PATH", Path(self.folder.name) / "test.db"
        )
        patcher.start()
        self.addCleanup(patcher.stop)
        self.addCleanup(self.folder.cleanup)
        database.initialize_database()
        self.client = TestClient(app)

    def upload(self, language="auto", data=b"audio"):
        return self.client.post(
            "/api/voice/transcribe",
            files={"audio": ("clip.webm", data, "audio/webm")},
            data={"language": language},
        )

    def test_status(self):
        response = self.client.get("/api/voice/status")
        self.assertEqual(response.status_code, 200)

    def test_transcribe_passes_language_and_removes_temp_file(self):
        seen = {}

        def fake(path, language):
            seen.update(path=path, language=language)
            return {"text": "হ্যালো", "language": "bn",
                    "language_probability": 0.9}

        with patch.object(voice_routes, "transcribe_audio_file", fake):
            response = self.upload("bn")

        self.assertEqual(response.json()["transcript"], "হ্যালো")
        self.assertEqual(seen["language"], "bn")
        self.assertFalse(Path(seen["path"]).exists())

    def test_empty_audio_rejected(self):
        self.assertEqual(self.upload(data=b"").status_code, 400)

    def test_missing_whisper_model_is_503(self):
        def missing(path, language):
            raise FileNotFoundError("Whisper model is not downloaded yet.")

        with patch.object(voice_routes, "transcribe_audio_file", missing):
            self.assertEqual(self.upload().status_code, 503)

    def test_missing_bengali_voice_is_503(self):
        voice_engine.get_piper_voice.cache_clear()
        with patch.object(voice_engine, "PIPER_BN_MODEL_PATH", ""):
            response = self.client.post(
                "/api/voice/speak", json={"text": "আমি নেক্সাস"}
            )
        self.assertEqual(response.status_code, 503)

    def test_chat_keeps_one_conversation(self):
        histories = []

        async def fake(message, history, memories):
            histories.append(history)
            return "ok"

        with patch("app.main.generate_response", fake):
            first = self.client.post("/api/chat", json={"message": "one"}).json()
            self.client.post("/api/chat", json={
                "message": "two",
                "conversation_id": first["conversation_id"],
            })

        self.assertEqual(len(histories[1]), 2)
        self.assertEqual(len(database.list_conversations()), 1)


if __name__ == "__main__":
    unittest.main()
