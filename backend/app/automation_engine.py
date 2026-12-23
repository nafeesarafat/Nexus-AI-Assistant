
from pathlib import Path
import os
import platform
import subprocess
import shutil
from datetime import datetime


# --------------------------------------------------
# SECURITY CONFIGURATION
# --------------------------------------------------

# Only these folders can be searched by NEXUS.
ALLOWED_SEARCH_ROOTS = [
    Path.home() / "Documents",
    Path.home() / "Downloads",
    Path.home() / "Desktop",
]


# Only explicitly listed applications can be launched.
ALLOWED_APPS = {
    "notepad": {
        "path": os.path.join(
            os.environ.get("WINDIR", r"C:\Windows"),
            "System32",
            "notepad.exe"
        ),
        "args": [],
    },

    "calculator": {
        "path": os.path.join(
            os.environ.get("WINDIR", r"C:\Windows"),
            "System32",
            "calc.exe"
        ),
        "args": [],
    },

    "paint": {
        "path": os.path.join(
            os.environ.get("WINDIR", r"C:\Windows"),
            "System32",
            "mspaint.exe"
        ),
        "args": [],
    },
}


MAX_SEARCH_RESULTS = 30
MAX_FILE_SIZE_MB = 10


def get_safe_search_roots() -> list[Path]:
    """Return the resolved directories NEXUS is allowed to read/search."""
    safe_roots = []

    for root in ALLOWED_SEARCH_ROOTS:
        try:
            resolved_root = root.expanduser().resolve()
            if resolved_root.exists() and resolved_root.is_dir():
                safe_roots.append(resolved_root)
        except (OSError, RuntimeError):
            continue

    return safe_roots


# --------------------------------------------------
# APPLICATION LAUNCHER
# --------------------------------------------------

def launch_application(app_name: str) -> dict:

    app_name = app_name.strip().lower()

    app_config = ALLOWED_APPS.get(app_name)

    if not app_config:
        return {
            "success": False,
            "message": (
                f"Application '{app_name}' is not allowed."
            )
        }

    app_path = app_config["path"]

    if not os.path.isfile(app_path):
        return {
            "success": False,
            "message": "Application executable was not found."
        }

    try:

        subprocess.Popen(
            [app_path, *app_config["args"]],
            shell=False,
            close_fds=True
        )

        return {
            "success": True,
            "message": f"{app_name.title()} launched successfully.",
            "application": app_name
        }

    except OSError:
        return {
            "success": False,
            "message": "Unable to launch the application."
        }


# --------------------------------------------------
# SYSTEM INFORMATION
# --------------------------------------------------

def get_system_information() -> dict:

    try:

        system_info = {
            "operating_system": platform.system(),
            "os_release": platform.release(),
            "os_version": platform.version(),
            "architecture": platform.machine(),
            "processor": platform.processor(),
            "cpu_cores": os.cpu_count(),
            "python_version": platform.python_version(),
            "computer_name": platform.node(),
        }

        disk_info = []

        for drive in ["C:\\", "D:\\", "E:\\"]:

            if os.path.exists(drive):

                try:
                    usage = shutil.disk_usage(drive)

                    disk_info.append({
                        "drive": drive,
                        "total_gb": round(
                            usage.total / (1024 ** 3), 2
                        ),
                        "used_gb": round(
                            usage.used / (1024 ** 3), 2
                        ),
                        "free_gb": round(
                            usage.free / (1024 ** 3), 2
                        )
                    })

                except OSError:
                    continue

        system_info["disks"] = disk_info

        return system_info

    except Exception as exc:
        raise RuntimeError(
            "Unable to collect system information."
        ) from exc


# --------------------------------------------------
# SEARCH ROOT VALIDATION
# --------------------------------------------------

def _is_allowed_path(path: Path) -> bool:

    try:

        resolved_path = path.resolve()

        for root in ALLOWED_SEARCH_ROOTS:

            resolved_root = root.resolve()

            try:
                resolved_path.relative_to(resolved_root)
                return True

            except ValueError:
                continue

        return False

    except (OSError, RuntimeError):
        return False


# --------------------------------------------------
# LOCAL FILE SEARCH
# --------------------------------------------------

def search_local_files(query: str) -> list:

    query = query.strip().lower()

    if len(query) < 2:
        raise ValueError(
            "Search query must contain at least 2 characters."
        )

    results = []

    for root in ALLOWED_SEARCH_ROOTS:

        if not root.exists() or not root.is_dir():
            continue

        try:

            for current_path in root.rglob("*"):

                if len(results) >= MAX_SEARCH_RESULTS:
                    return results

                try:

                    if not current_path.is_file():
                        continue

                    if not _is_allowed_path(current_path):
                        continue

                    if query not in current_path.name.lower():
                        continue

                    stat = current_path.stat()

                    results.append({
                        "name": current_path.name,
                        "path": str(current_path),
                        "extension": current_path.suffix,
                        "size_bytes": stat.st_size,
                        "modified_at": datetime.fromtimestamp(
                            stat.st_mtime
                        ).isoformat()
                    })

                except (OSError, PermissionError):
                    continue

        except (OSError, PermissionError):
            continue

    return results


# --------------------------------------------------
# FILE METADATA
# --------------------------------------------------

def get_file_metadata(file_path: str) -> dict:

    requested_path = Path(file_path).expanduser()

    if not _is_allowed_path(requested_path):
        raise PermissionError(
            "Access denied. This path is outside allowed folders."
        )

    if not requested_path.exists():
        raise FileNotFoundError(
            "Requested file or folder does not exist."
        )

    try:

        resolved_path = requested_path.resolve()

        stat = resolved_path.stat()

        return {
            "name": resolved_path.name,
            "path": str(resolved_path),
            "type": (
                "directory"
                if resolved_path.is_dir()
                else "file"
            ),
            "extension": resolved_path.suffix,
            "size_bytes": (
                stat.st_size
                if resolved_path.is_file()
                else None
            ),
            "size_mb": (
                round(stat.st_size / (1024 ** 2), 2)
                if resolved_path.is_file()
                else None
            ),
            "created_at": datetime.fromtimestamp(
                stat.st_ctime
            ).isoformat(),
            "modified_at": datetime.fromtimestamp(
                stat.st_mtime
            ).isoformat()
        }

    except PermissionError:
        raise

    except FileNotFoundError:
        raise

    except OSError as exc:
        raise RuntimeError(
            "Unable to retrieve file metadata."
        ) from exc
