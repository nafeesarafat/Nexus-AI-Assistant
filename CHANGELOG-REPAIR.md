# NEXUS AI source repair notes

This archive contains a source-level stabilization pass based on the supplied ZIP.

## Changes made

- Restored `get_safe_search_roots()` and added a shared `automation_config.py`
  compatibility module so Document Reader imports resolve.
- Kept file/document access restricted to canonical, existing approved roots.
- Reworked system metrics to match the Settings page TypeScript contract.
- Consolidated voice endpoints into `voice_routes.py` and registered that router
  once in `main.py`.
- Aligned voice transcription and speech synthesis request/response contracts
  with the frontend (`audio` + `language`, `transcript`, `{text, language}`).
- Moved blocking Whisper/Piper work into FastAPI's thread pool.
- Centralized audio/document size settings.
- Added the missing Python runtime dependencies to both requirements files.
- Updated the active chat page to send the selected voice language and preserve
  the conversation ID returned by the backend.
- Preserved the existing project-level SQLite database path in development and
  added a configurable user-data directory for packaged desktop builds.
- Removed the duplicate unused Electron window creation implementation and
  aligned the production navigation allowlist with the actual loopback frontend.
- Added safe environment templates and setup documentation.

## Not completed / requires a Windows machine or model assets

- Whisper/Piper model weights are not included.
- English/Bengali speech quality and codec compatibility require real microphone
  and model testing.
- Windows PyInstaller build and Electron NSIS installer have not been run here.
- A full frontend production build has not been run because the dependency
  installation folders were excluded from the supplied source archive.
- Later product phases (advanced tool orchestration, document Q&A/RAG,
  streaming chat, model manager and installer QA) remain future development.

## Environment files

Actual `.env`, `backend/.env` and `frontend/.env.local` files were excluded from
this share archive. Use the supplied `.env.example` templates and re-enter local
configuration. This prevents credentials and machine-specific paths from being
distributed accidentally.
