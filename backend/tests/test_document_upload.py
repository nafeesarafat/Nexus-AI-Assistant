import io
import unittest

from docx import Document
from fastapi.testclient import TestClient
from openpyxl import Workbook
from pypdf import PdfWriter

from app.main import app


class DocumentUploadTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_supported_formats(self):
        word = Document()
        word.add_paragraph("Document example")
        word_bytes = io.BytesIO()
        word.save(word_bytes)
        sheet = Workbook()
        sheet.active.append(["Spreadsheet example"])
        sheet_bytes = io.BytesIO()
        sheet.save(sheet_bytes)
        pdf = PdfWriter()
        pdf.add_blank_page(width=100, height=100)
        pdf_bytes = io.BytesIO()
        pdf.write(pdf_bytes)
        cases = {
            "notes.txt": (b"Text example", "Text example"),
            "notes.md": (b"# Markdown example", "Markdown example"),
            "data.csv": (b"name,value\nSample,42", "Sample"),
            "report.docx": (word_bytes.getvalue(), "Document example"),
            "sheet.xlsx": (sheet_bytes.getvalue(), "Spreadsheet example"),
            "page.pdf": (pdf_bytes.getvalue(), ""),
        }
        for name, (content, expected) in cases.items():
            with self.subTest(name=name):
                response = self.client.post("/api/documents/upload", files={"file": (name, content)})
                self.assertEqual(response.status_code, 200, response.text)
                document = response.json()["document"]
                self.assertEqual(document["name"], name)
                self.assertIn(expected, document["content"])
                self.assertEqual(document["characters"], len(document["content"]))

    def test_rejects_unsupported_and_empty_files(self):
        for name, content in [("file.bin", b"data"), ("empty.txt", b"")]:
            response = self.client.post("/api/documents/upload", files={"file": (name, content)})
            self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
