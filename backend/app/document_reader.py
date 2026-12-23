from pathlib import Path
import csv

from pypdf import PdfReader
from docx import Document
from openpyxl import load_workbook

from app.automation_engine import get_safe_search_roots, MAX_FILE_SIZE_MB


SUPPORTED_EXTENSIONS = {
    ".txt",
    ".md",
    ".pdf",
    ".docx",
    ".csv",
    ".xlsx",
}


def validate_document_path(file_path: str) -> Path:
    path = Path(file_path).expanduser().resolve()

    if not path.is_file():
        raise FileNotFoundError("Document not found.")

    if path.suffix.lower() not in SUPPORTED_EXTENSIONS:
        raise ValueError("This document format is not supported.")

    allowed = False

    for root in get_safe_search_roots():
        try:
            path.relative_to(root)
            allowed = True
            break
        except ValueError:
            continue

    if not allowed:
        raise PermissionError(
            "NEXUS cannot access files outside approved folders."
        )

    max_bytes = MAX_FILE_SIZE_MB * 1024 * 1024

    if path.stat().st_size > max_bytes:
        raise ValueError(
            f"Document exceeds the {MAX_FILE_SIZE_MB} MB limit."
        )

    return path


def read_text_file(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace")


def read_pdf_file(path: Path) -> str:
    reader = PdfReader(str(path))

    pages = []

    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""

        if text.strip():
            pages.append(
                f"\n--- Page {page_number} ---\n{text}"
            )

    return "\n".join(pages)


def read_docx_file(path: Path) -> str:
    document = Document(str(path))

    paragraphs = [
        paragraph.text
        for paragraph in document.paragraphs
        if paragraph.text.strip()
    ]

    table_text = []

    for table in document.tables:
        for row in table.rows:
            table_text.append(
                " | ".join(cell.text for cell in row.cells)
            )

    return "\n".join(paragraphs + table_text)


def read_csv_file(path: Path) -> str:
    rows = []

    with path.open(
        "r",
        encoding="utf-8-sig",
        errors="replace",
        newline=""
    ) as file:
        reader = csv.reader(file)

        for row_number, row in enumerate(reader):
            rows.append(" | ".join(row))

            if row_number >= 499:
                rows.append("[Additional rows omitted]")
                break

    return "\n".join(rows)


def read_xlsx_file(path: Path) -> str:
    workbook = load_workbook(
        filename=str(path),
        read_only=True,
        data_only=True
    )

    output = []

    try:
        for sheet in workbook.worksheets:
            output.append(f"\n--- Sheet: {sheet.title} ---")

            for row_number, row in enumerate(
                sheet.iter_rows(values_only=True)
            ):
                values = [
                    "" if value is None else str(value)
                    for value in row
                ]

                output.append(" | ".join(values))

                if row_number >= 499:
                    output.append("[Additional rows omitted]")
                    break
    finally:
        workbook.close()

    return "\n".join(output)


def extract_document(path: Path) -> dict:
    """Extract a supported document after the caller has validated its source."""
    extension = path.suffix.lower()

    readers = {
        ".txt": read_text_file,
        ".md": read_text_file,
        ".pdf": read_pdf_file,
        ".docx": read_docx_file,
        ".csv": read_csv_file,
        ".xlsx": read_xlsx_file,
    }

    content = readers[extension](path)

    return {
        "name": path.name,
        "path": str(path),
        "extension": extension,
        "content": content,
        "characters": len(content),
    }


def read_document(file_path: str) -> dict:
    return extract_document(validate_document_path(file_path))
