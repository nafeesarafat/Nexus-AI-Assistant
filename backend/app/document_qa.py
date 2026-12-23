"""Chunk a document and pick the parts that match a question."""
from functools import lru_cache
from pathlib import Path

from app.document_reader import read_document, validate_document_path
from app.text_match import words

CHUNK_SIZE = 1000
OVERLAP = 150
TOP_CHUNKS = 4


def split_chunks(text: str) -> list[str]:
    chunks, start = [], 0
    while start < len(text):
        end = min(start + CHUNK_SIZE, len(text))
        if end < len(text):
            # Prefer to cut at a line or word boundary.
            cut = max(text.rfind("\n", start, end), text.rfind(" ", start, end))
            if cut > start + CHUNK_SIZE // 2:
                end = cut
        chunks.append(text[start:end].strip())
        if end >= len(text):
            break
        start = end - OVERLAP
    return [chunk for chunk in chunks if chunk]


@lru_cache(maxsize=4)
def _cached_text(path: str, modified: float, size: int) -> str:
    return read_document(path)["content"]


def select_excerpts(chunks: list[str], question: str) -> list[str]:
    if len(chunks) <= TOP_CHUNKS:
        return chunks

    query = words(question)
    tokens = [words(chunk) for chunk in chunks]
    # Rare words count for more than common ones.
    weight = {
        word: 1 / max(1, sum(word in found for found in tokens))
        for word in query
    }
    scores = [sum(weight[w] for w in query & found) for found in tokens]
    best = sorted(range(len(chunks)), key=lambda i: -scores[i])[:TOP_CHUNKS]
    best = [i for i in best if scores[i] > 0]

    if not best:  # e.g. "summarise this": sample across the document
        step = (len(chunks) - 1) / (TOP_CHUNKS - 1)
        best = [round(i * step) for i in range(TOP_CHUNKS)]

    return [chunks[i] for i in sorted(set(best))]


def document_context(file_path: str, question: str) -> dict:
    """Path is re-validated on every question."""
    path: Path = validate_document_path(file_path)
    stat = path.stat()
    text = _cached_text(str(path), stat.st_mtime, stat.st_size)
    chunks = split_chunks(text)
    excerpts = select_excerpts(chunks, question)

    return {
        "name": path.name,
        "excerpts": excerpts,
        "partial": len(excerpts) < len(chunks),
    }
