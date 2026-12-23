from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.automation_engine import (
    launch_application,
    get_system_information,
    search_local_files,
    get_file_metadata,
)

router = APIRouter(prefix="/api/automation", tags=["Automation"])


class LaunchAppRequest(BaseModel):
    app_name: str = Field(min_length=1, max_length=50)


class FileSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=100)


class FileMetadataRequest(BaseModel):
    path: str = Field(min_length=1, max_length=1000)


@router.get("/system")
def system_information():
    try:
        return {
            "success": True,
            "data": get_system_information()
        }
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve system information."
        ) from exc


@router.post("/launch-app")
def launch_app(request: LaunchAppRequest):
    result = launch_application(request.app_name)

    if not result["success"]:
        raise HTTPException(
            status_code=400,
            detail=result["message"]
        )

    return result


@router.post("/search-files")
def search_files(request: FileSearchRequest):
    try:
        results = search_local_files(request.query)

        return {
            "success": True,
            "count": len(results),
            "results": results
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="File search failed."
        ) from exc


@router.post("/file-metadata")
def file_metadata(request: FileMetadataRequest):
    try:
        return {
            "success": True,
            "data": get_file_metadata(request.path)
        }

    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
