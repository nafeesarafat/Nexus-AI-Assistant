# NEXUS — AI-Powered Personal Assistant

<p align="center">
  <strong>Your Intelligent Personal AI Assistant</strong>
</p>

<p align="center">
  A locally powered AI assistant designed to help with conversations, voice interactions, coding assistance, and productivity.
</p>

---

## Screenshots

### Main Dashboard

<p align="center">
  <img src="screenshots/nexus (5).png" alt="NEXUS Dashboard" width="100%">
</p>

### AI Chat Interface

<p align="center">
  <img src="screenshots/nexus (1).png" alt="NEXUS AI Chat" width="90%">
</p>

### Voice Assistant

<p align="center">
  <img src="screenshots/nexus (2).png" alt="NEXUS Voice Assistant" width="90%">
</p>

### Settings

<p align="center">
  <img src="screenshots/nexus (4).png" alt="NEXUS Memory System" width="90%">
</p>



## Overview

**NEXUS** is an AI-powered personal assistant built with a modern web interface and a Python-based backend. It is designed to provide an interactive AI experience with text conversations, voice input, voice responses, and intelligent assistance.

The project focuses on local AI processing, privacy, extensibility, and a modern user experience.

## Features

- **AI Chat:** Interactive conversations with an AI assistant.
- **Voice Input:** Speech-to-text using Faster Whisper.
- **Voice Output:** Text-to-speech using Piper.
- **Local AI Engine:** Integration with Ollama for locally running language models.
- **Conversation History:** Store and retrieve previous conversations.
- **Memory System:** Save and retrieve useful information.
- **Modern Interface:** Responsive Next.js-based frontend.
- **FastAPI Backend:** REST API for AI and application services.
- **Privacy Focused:** Designed around local AI processing.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js |
| Programming Language | TypeScript |
| Styling | CSS |
| Backend | Python |
| API Framework | FastAPI |
| AI Runtime | Ollama |
| Speech Recognition | Faster Whisper |
| Text-to-Speech | Piper |
| Database | SQLite |
| API Communication | REST API |

## Project Architecture

```text
Jarvis AI/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── ...
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── ai_engine.py
│   │   ├── voice_engine.py
│   │   ├── database.py
│   │   ├── automation_routes.py
│   │   └── document_routes.py
│   │
│   ├── models/
│   ├── requirements.txt
│   └── ...
│
└── README.md
```

*Note: The architecture above is illustrative. Adjust folder names to match the actual project structure.*

## Requirements

Before running NEXUS, install:

- Python 3.11 or compatible version
- Node.js and npm
- Ollama
- Git

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/nafeesarafat/Jarvis-AI-Chatbot.git
cd Jarvis-AI-Chatbot
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure environment variables using your `.env` file.

Example:

```env
OLLAMA_MODEL=qwen2.5:1.5b
WHISPER_MODEL=base
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

Start the backend:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend URL:

```text
http://127.0.0.1:8000
```

API Documentation:

```text
http://127.0.0.1:8000/docs
```

### 3. Ollama Setup

Install Ollama from:

https://ollama.com/

Pull the AI model:

```bash
ollama pull qwen2.5:1.5b
```

Start Ollama:

```bash
ollama serve
```

Make sure the Ollama service is running before using AI chat functionality.

### 4. Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend environment file (`.env.local`) according to your application configuration.

Example:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:3000
```

## Running the Application

Start both services:

**Terminal 