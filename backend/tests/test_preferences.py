import asyncio
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app import database
from app.ai_engine import generate_response
from app.main import app


class PreferencesTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patcher = patch.object(database, "DATABASE_PATH", Path(folder.name) / "preferences.db")
        patcher.start()
        self.addCleanup(patcher.stop)
        database.initialize_database()
        self.client = TestClient(app)

    def test_preferences_persist_and_validate(self):
        self.assertEqual(self.client.get("/api/settings").status_code, 200)
        result = self.client.patch("/api/settings", json={
            "web_search_enabled": False, "search_result_limit": 3,
            "memory_enabled": False, "history_messages": 5,
            "temperature": 0.7, "context_size": 8192,
        })
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.client.get("/api/settings").json(), result.json())
        self.assertEqual(self.client.patch("/api/settings", json={"search_result_limit": 99}).status_code, 422)
        self.assertEqual(self.client.patch("/api/settings", json={"unknown": True}).status_code, 422)

    def test_preferences_affect_generation(self):
        self.client.patch("/api/settings", json={
            "web_search_enabled": False, "memory_enabled": False,
            "history_messages": 1, "temperature": 0.7, "context_size": 8192,
        }).raise_for_status()
        response = MagicMock()
        response.json.return_value = {"message": {"content": "Hello"}}
        client = AsyncMock()
        client.post.return_value = response
        context = MagicMock()
        context.__aenter__ = AsyncMock(return_value=client)
        context.__aexit__ = AsyncMock(return_value=False)
        with patch("app.ai_engine.httpx.AsyncClient", return_value=context), patch("app.ai_engine.search_web") as search:
            result = asyncio.run(generate_response(
                "What is the latest news?",
                [{"role": "user", "content": "older"}, {"role": "assistant", "content": "recent"}],
                [{"content": "saved memory"}],
            ))
        self.assertEqual(result["answer"], "Hello")
        search.assert_not_called()
        payload = client.post.call_args.kwargs["json"]
        self.assertEqual(payload["options"], {"temperature": 0.7, "num_ctx": 8192})
        contents = [m["content"] for m in payload["messages"]]
        self.assertIn("recent", contents)
        self.assertNotIn("older", contents)
        self.assertFalse(any("saved memory" in content for content in contents))


if __name__ == "__main__":
    unittest.main()
