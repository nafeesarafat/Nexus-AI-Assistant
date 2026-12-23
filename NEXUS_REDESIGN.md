# NEXUS frontend redesign

## Run locally

From `E:\Jarvis AI`, start the backend in a separate PowerShell window.

```powershell
Set-Location "E:\Jarvis AI\backend"
.\.venv\Scripts\python.exe run_server.py
```

Then start the frontend.

```powershell
Set-Location "E:\Jarvis AI\frontend"
npm run dev
```

Open http://localhost:3000. The frontend reads `NEXT_PUBLIC_API_URL` from `.env.local`, defaulting to http://127.0.0.1:8000. Ollama and configured speech models must be available for their respective features.

## Changes by phase

All paths below are relative to `E:\Jarvis AI`.

| Phase | Files | Changes |
| --- | --- | --- |
| 1 | Existing `frontend/src` routes and services, `backend/app`, `frontend/electron` | Inspected existing feature structure and response contracts. Retained routes and existing feature implementations. |
| 2 | Modified `frontend/src/components/AppShell.tsx`, `frontend/src/components/app-shell.css`, `frontend/src/components/NexusMark.tsx`, `frontend/src/components/WorkspaceMenu.tsx` | Shared navigation, live status, history, search, profile menu and responsive drawer. Cyan identity and sidebar collapse. |
| 3 | Modified `frontend/src/app/page.tsx`. Created `frontend/src/app/dashboard.css` | Dashboard with animated core, quick actions, live services, conversation history and capabilities. |
| 4 | Modified `frontend/src/lib/useChat.ts`, `frontend/src/lib/api/config.ts`. Created `frontend/src/lib/hooks/useSystemStatus.ts` | Shared JSON requests, timeout handling and history updates. Existing chat streaming, Markdown, playback and document attachment remain in use. |
| 5 | Existing `frontend/src/components/VoiceStudio.tsx`, `frontend/src/components/VoiceOrb.tsx`, `frontend/src/lib/voice.ts` | Existing recording, transcription, playback and audio visualization run inside the shared shell. |
| 6 | Modified `frontend/src/app/settings/page.tsx`, `backend/app/preferences_routes.py` | Settings use the shared JSON client. Added PUT alongside the existing PATCH endpoint for saving preferences. |
| 7 | Modified `frontend/src/app/memory/page.tsx`, `frontend/src/lib/documents.ts`, `frontend/src/lib/automation.ts` | Shared JSON client for tool requests. Existing tool screens and backend actions remain in use. |
| 8 | `frontend/src/components/app-shell.css`, `frontend/src/app/dashboard.css` | Responsive layout, transitions and reduced-motion handling. |
| 9 | Modified `frontend/next.config.js`, `frontend/.gitignore` | Optional `NEXUS_BUILD_DIR` isolates validation builds from an existing development server. Default output remains `.next` for Electron packaging. |

The feature pages retain their existing internal layouts, with duplicate navigation hidden by the shared shell. Electron packaging code was left unchanged.

## Validation

```powershell
Set-Location "E:\Jarvis AI\frontend"
npx tsc --noEmit
npm run build
```

If a development server is using `.next`, run the build separately.

```powershell
$env:NEXUS_BUILD_DIR = ".next-validation"
npm run build
Remove-Item Env:NEXUS_BUILD_DIR
```

TypeScript and the isolated production build passed. The first default build failed while loading a generated Next.js chunk. The browser preview could not reach the local server, so interactive and responsive checks remain unverified.

Backend preferences tests passed. The full backend suite ran 17 tests with four errors. Two test mocks reject the current `document_context` keyword argument. The remaining errors concern missing expected response fields in legacy tests. Live Ollama, speech, document, automation and Electron workflows were not verified end to end.

For Electron development, start the backend and run `npm run desktop` from the frontend directory. For a Windows package, use the existing `npm run dist:win` workflow after preparing the backend executable.
