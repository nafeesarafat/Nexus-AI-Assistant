from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.document_reader import (
    MAX_FILE_SIZE_MB, SUPPORTED_EXTENSIONS, extract_document, read_document,
)

router = APIRouter(
    prefix="/api/documents",
    tags=["Documents"]
)


class ReadDocumentRequest(BaseModel):
    path: str = Field(min_length=1, max_length=1000)


@router.post("/upload")
def read_uploaded_document(file: UploadFile = File(...)):
    name = (file.filename or "").replace("\\", "/").split("/")[-1]
    extension = Path(name).suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        file.file.close()
        raise HTTPException(status_code=400, detail="This document format is not supported.")

    try:
        limit = MAX_FILE_SIZE_MB * 1024 * 1024
        content = file.file.read(limit + 1)
        if not content:
            raise HTTPException(status_code=400, detail="The document is empty.")
        if len(content) > limit:
            raise HTTPException(status_code=413, detail=f"Document exceeds the {MAX_FILE_SIZE_MB} MB limit.")
        with TemporaryDirectory() as directory:
            path = Path(directory) / ("document" + extension)
            path.write_bytes(content)
            result = extract_document(path)
        return {
            "success": True,
            "document": {
                "name": name,
                "extension": extension,
                "content": result["content"],
                "characters": result["characters"],
            },
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unable to read this document.") from exc
    finally:
        file.file.close()


@router.post("/read")
def read_local_document(request: ReadDocumentRequest):
    try:
        document = read_document(request.path)

        return {
            "success": True,
            "document": document
        }

    except PermissionError as exc:
        raise HTTPException(
            status_code=403,
            detail=str(exc)
        ) from exc

    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc)
        ) from exc

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to read this document."
        ) from exc
