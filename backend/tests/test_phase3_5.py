import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import automation_engine, commands, database
from app.main import app


class Phase3To5Tests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / "approved"
        self.root.mkdir()
        self.outside = Path(folder.name) / "outside.txt"
        self.outside.write_text("secret")

        for patcher in (
            patch.object(database, "DATABASE_PATH", Path(folder.name) / "t.db"),
            patch.object(automation_engine, "ALLOWED_SEARCH_ROOTS", [self.root]),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

        database.initialize_database()
        self.client = TestClient(app)
        self.calls = []

        async def fake(message, history, memories, document=None):
            self.calls.append((memories, document))
            return "model answer"

        patcher = patch("app.main.generate_response", fake)
        patcher.start()
        self.addCleanup(patcher.stop)

    def chat(self, message, **extra):
        return self.client.post("/api/chat", json={"message": message, **extra})

    def test_memory_duplicates_and_deletion(self):
        add = lambda text: self.client.post(
            "/api/memories", json={"content": text}
        ).json()
        first = add("I like tea.")
        self.assertTrue(add("i  like tea")["duplicate"])
        self.chat("what do I like?")
        self.assertEqual(len(self.calls[-1][0]), 1)
        self.client.delete(f"/api/memories/{first['memory_id']}")
        self.chat("what do I like?")
        self.assertEqual(self.calls[-1][0], [])

    def test_intent_detection(self):
        self.assertEqual(commands.detect("Please open Notepad."), ("open_app", "Notepad"))
        self.assertEqual(commands.detect("find all pdf files"), ("find_files", "pdf"))
        self.assertEqual(commands.detect("system status")[0], "system")
        for ordinary in (
            "how do I open notepad in python?",
            "find the bug in this code",
            "open cmd",
            "what is a file system?",
        ):
            self.assertIsNone(commands.detect(ordinary), ordinary)

    def test_commands_do_not_use_the_model(self):
        (self.root / "budget.txt").write_text("x")
        self.assertIn("budget.txt", self.chat("find file budget").json()["response"])
        self.assertIn("RAM", self.chat("system status").json()["response"])
        self.assertEqual(self.calls, [])

    def test_document_question_uses_matching_part(self):
        path = self.root / "report.txt"
        filler = "ordinary filler sentence. " * 600
        path.write_text(filler + "The launch codename is Bluebird. " + filler)
        response = self.chat("What is the launch codename?", document_path=str(path)).json()
        self.assertTrue(response["excerpts_only"])
        self.assertIn("Bluebird", " ".join(self.calls[-1][1]["excerpts"]))

    def test_document_errors(self):
        self.assertEqual(self.chat("read", document_path=str(self.outside)).status_code, 403)
        broken = self.root / "broken.pdf"
        broken.write_bytes(b"not a pdf")
        self.assertEqual(self.chat("read", document_path=str(broken)).status_code, 400)
        self.assertEqual(database.list_conversations(), [])


if __name__ == "__main__":
    unittest.main()
