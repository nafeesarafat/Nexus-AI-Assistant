# NEXUS Intelligence + Voice Upgrade

This update keeps the existing local Ollama architecture and adds selective live web search.

## What changed
- Date-aware NEXUS system prompt.
- Selective live search for current/latest/news/weather/prices/public-office questions using `ddgs`.
- Local Ollama summarizes retrieved snippets; source links are returned separately to the UI.
- Search failure is disclosed rather than silently presenting stale model knowledge as current.
- Registered the existing `/api/voice` router so `/status`, `/transcribe`, and `/speak` match the frontend contract.
- Removed duplicate inline voice endpoints from `main.py`.
- Added Piper voice download helper for English and Bangladesh Bengali models.
- Added missing backend requirements (`python-multipart`, `faster-whisper`, `piper-tts`, `ddgs`).

## Important limitations
- `ddgs` is a community metasearch library, not an official guaranteed search API. Providers can rate-limit or change. Keep `WEB_SEARCH_ENABLED=true` to enable it; set false to disable.
- Search results are snippets, not full-page fact checking. For high-stakes information, verify primary sources.
- The local model remains responsible for reasoning and wording; search does not turn it into a hosted frontier model.
- Persistent memories and conversation records continue using the existing SQLite database.

## Install
From `backend/` with the virtual environment activated:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
python scripts/download_piper_voices.py
```

Ensure Ollama is running. For a more capable local model on a 16 GB RAM machine, try:

```powershell
ollama pull qwen2.5:3b
```

Then set `OLLAMA_MODEL=qwen2.5:3b` in `backend/.env`. If it is too slow, keep `qwen2.5:1.5b`.

Start backend:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start frontend in another terminal:

```powershell
cd ..\frontend
npm run dev
```

## API checks
- `GET /api/status`
- `GET /api/voice/status`
- `POST /api/chat`
- `POST /api/voice/transcribe`
- `POST /api/voice/speak`
