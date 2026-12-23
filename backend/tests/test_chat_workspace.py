import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import database
from app.main import app


class ChatWorkspaceTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patcher = patch.object(database, "DATABASE_PATH", Path(folder.name) / "chat.db")
        patcher.start()
        self.addCleanup(patcher.stop)
        database.initialize_database()
        self.client = TestClient(app)
        self.source = {"title": "Example", "url": "https://example.com/article", "snippet": "Reference"}

    def test_stream_history_sources_and_regeneration(self):
        async def generate(message, history, memories, document_context=None, progress=None):
            if progress:
                await progress("searching")
                await progress("generating")
            return {"answer": "Answer [1]", "sources": [self.source], "web_search_used": True}

        with patch("app.main.generate_response", generate):
            response = self.client.post("/api/chat/stream", json={"message": "Hello"})
            events = [json.loads(line) for line in response.text.splitlines()]
            self.assertEqual([e["stage"] for e in events if e["type"] == "status"], ["searching", "generating"])
            conversation_id = events[-1]["data"]["conversation_id"]
            path = "/api/conversations/" + str(conversation_id)
            stored = self.client.get(path).json()["messages"]
            self.assertEqual(len(stored), 2)
            self.assertEqual(stored[-1]["sources"], [self.source])
            regenerated = self.client.post(path + "/regenerate")
            self.assertEqual(json.loads(regenerated.text.splitlines()[-1])["type"], "result")
            self.assertEqual(len(self.client.get(path).json()["messages"]), 2)

    def test_failed_generation_can_be_retried_without_duplicate_user_message(self):
        from app.ai_engine import AIEngineError

        async def fail(*args, **kwargs):
            raise AIEngineError("Model unavailable")

        async def succeed(*args, **kwargs):
            return {"answer": "Recovered", "sources": []}

        with patch("app.main.generate_response", fail):
            response = self.client.post("/api/chat/stream", json={"message": "Hello"})
        self.assertEqual(json.loads(response.text.splitlines()[-1])["type"], "error")
        conversation_id = database.list_conversations()[0]["id"]
        path = "/api/conversations/" + str(conversation_id)
        with patch("app.main.generate_response", succeed):
            self.client.post(path + "/regenerate")
        messages = self.client.get(path).json()["messages"]
        self.assertEqual([m["role"] for m in messages], ["user", "assistant"])
        self.assertEqual(messages[-1]["content"], "Recovered")


if __name__ == "__main__":
    unittest.main()

