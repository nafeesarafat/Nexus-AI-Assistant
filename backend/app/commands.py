"""
Controlled local commands.

detect() only recognises intent; execute() runs a fixed, allow-listed
function. Nothing here ever runs text produced by the AI model.
"""
import logging
import re

from app.automation_engine import (
    get_file_metadata,
    get_system_information,
    launch_application,
    search_local_files,
)

logger = logging.getLogger(__name__)

_PREFIX = re.compile(
    r"^(?:(?:hey |ok )?nexus[, ]+)?(?:(?:can|could|will) you |please )*", re.I
)
_APPS = {"notepad": "notepad", "calculator": "calculator", "calc": "calculator",
         "paint": "paint", "ms paint": "paint"}
_EXT = r"(pdf|docx|xlsx|csv|txt|md)"

_PATTERNS = [
    ("open_app", r"(?:open|launch|start) (?:the )?(notepad|calculator|calc|ms paint|paint)(?: app)?"),
    ("find_files", rf"(?:find|search(?: for)?|locate|list) (?:all )?(?:my )?\.?{_EXT} files?"),
    ("find_files", r"(?:find|search(?: for)?|locate) (?:(?:a|the|my) )?files? (?:(?:named|called) )?(.+)"),
    ("file_info", r"(?:(?:show|get) )?file (?:info|details|metadata) (?:(?:for|of|about) )?(.+)"),
    ("system", r"(?:(?:show|get|what is|what's) )?(?:my |the )?system (?:info|information|status)"),
    ("disk", r"(?:(?:show|check|what is|what's) )?(?:my |the )?(?:free |available )?(?:disk|storage) (?:space|usage)"),
    ("disk", r"how much (?:free )?(?:disk|storage)(?: space)?(?: do i have| is (?:free|left|available))?"),
    ("usage", r"(?:(?:show|check|what is|what's) )?(?:my |the )?(?:cpu|ram|memory)(?: and (?:ram|memory|cpu))? usage"),
]


def detect(message: str) -> tuple[str, str] | None:
    """Whole-sentence matches only, so ordinary chat is left to the AI."""
    text = _PREFIX.sub("", message.strip()).rstrip(" .?!")
    text = re.sub(r" please$", "", text, flags=re.I)

    if "\n" in text or len(text) > 150:
        return None

    for name, pattern in _PATTERNS:
        match = re.fullmatch(pattern, text, re.I)
        if match:
            argument = match.group(1) if match.groups() else ""
            return name, argument.strip(" \"'")
    return None


def _result(success: bool, message: str) -> dict:
    return {"success": success, "message": message}


def _file_list(files: list) -> str:
    return "\n".join(f"- {item['name']}\n  {item['path']}" for item in files[:10])


def _run(name: str, argument: str) -> dict:
    if name == "open_app":
        result = launch_application(_APPS[argument.lower()])
        return _result(result["success"], result["message"])

    if name == "find_files":
        extension = re.fullmatch(_EXT, argument, re.I)
        query = f".{argument.lower()}" if extension else argument
        if len(query) < 2:
            return _result(False, "Please give at least 2 characters to search for.")
        files = search_local_files(query)
        if not files:
            return _result(True, f"No files matching '{query}' were found in Documents, Downloads or Desktop.")
        return _result(True, f"Found {len(files)} file(s):\n{_file_list(files)}")

    if name == "file_info":
        files = search_local_files(argument) if len(argument) >= 2 else []
        exact = [f for f in files if f["name"].lower() == argument.lower()]
        files = exact or files
        if not files:
            return _result(False, f"I could not find a file named '{argument}' in the approved folders.")
        if len(files) > 1:
            return _result(False, f"Several files match. Ask with the full name:\n{_file_list(files)}")
        info = get_file_metadata(files[0]["path"])
        return _result(True, f"{info['name']}\nPath: {info['path']}\nSize: {info['size_mb']} MB\nModified: {info['modified_at']}")

    info = get_system_information()
    disk = f"Disk: {info['disk_free_gb']} GB free of {info['disk_total_gb']} GB ({info['disk_usage_percent']}% used)."
    usage = f"CPU: {info['cpu_usage_percent']}%. RAM: {info['ram_used_gb']} of {info['ram_total_gb']} GB ({info['ram_usage_percent']}%)."
    if name == "disk":
        return _result(True, disk)
    if name == "usage":
        return _result(True, usage)
    return _result(True, f"{info['operating_system']} {info['os_release']} ({info['machine']})\n{usage}\n{disk}")


def execute(name: str, argument: str) -> dict:
    try:
        result = _run(name, argument)
    except Exception:
        logger.exception("Command %s failed", name)
        result = _result(False, "That command failed. Nothing was done.")

    # Only the command name and outcome: no file names or message text.
    logger.info("command=%s success=%s", name, result["success"])
    return result
