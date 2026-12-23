
from contextlib import asynccontextmanager
import asyncio
import json
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.config import settings
from app import database
from app.preferences import read_preferences
from app.preferences_routes import router as preferences_router
from app.database import initialize_database
from app.document_qa import document_context

from app.ai_engine import (
    AIEngineError,
    check_ollama_status,
    generate_response
)

from app.automation_routes import router as automation_router
from app.document_routes import router as document_router
from app.voice_routes import router as voice_router


# --------------------------------------------------
# APPLICATION LIFESPAN
# --------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    yield


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title=settings.APP_NAME,
    description="Local AI Voice Assistant API",
    version=settings.APP_VERSION,
    lifespan=lifespan
)


# Register existing routers
app.include_router(automation_router)
app.include_router(document_router)
app.include_router(voice_router)
app.include_router(preferences_router)


# --------------------------------------------------
# CORS CONFIGURATION
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "Authorization"]
)


# --------------------------------------------------
# PYDANTIC MODELS
# --------------------------------------------------

class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]

    content: str = Field(
        min_length=1,
        max_length=10000
    )


class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=10000
    )

    history: list[HistoryMessage] = Field(
        default_factory=list,
        max_length=50
    )

    conversation_id: int | None = None
    document_path: str | None = Field(default=None, max_length=1000)


class ChatResponse(BaseModel):
    response: str
    assistant: str = "NEXUS"
    conversation_id: int
    sources: list[dict[str, str]] = Field(default_factory=list)
    web_search_used: bool = False
    document_name: str | None = None
    excerpts_only: bool = False


class ConversationCreate(BaseModel):
    title: str = Field(
        default="New Conversation",
        min_length=1,
        max_length=100
    )


class MemoryCreate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=2000
    )

    category: str = Field(
        default="general",
        min_length=1,
        max_length=50
    )


# --------------------------------------------------
# ROOT & HEALTH ENDPOINTS
# --------------------------------------------------

@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "status": "online",
        "engine": "Ollama",
        "model": settings.OLLAMA_MODEL
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "assistant": "NEXUS"
    }


@app.get("/api/status")
async def api_status():

    ollama_status = await check_ollama_status()
    preferences = read_preferences()

    web_search_available = False
    if preferences.web_search_enabled:
        try:
            from ddgs import DDGS  # noqa: F401
            web_search_available = True
        except ImportError:
            web_search_available = False

    return {
        "backend": "online",
        "assistant": "NEXUS",
        "web_search": {
            "enabled": preferences.web_search_enabled,
            "available": web_search_available,
        },
        **ollama_status
    }


# --------------------------------------------------
# CHAT ENDPOINT
# --------------------------------------------------

@app.post(
    "/api/chat",
    response_model=ChatResponse
)
async def chat(request: ChatRequest):
    return await process_chat(request)


async def process_chat(request: ChatRequest, progress=None):

    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=422,
            detail="Message cannot be empty."
        )

    conversation_id = request.conversation_id

    try:

        context = None
        document = None
        if request.document_path:
            if progress:
                await progress("processing")
            try:
                document = await asyncio.to_thread(document_context, request.document_path, message)
                context = "\n\n".join(document["excerpts"])
            except PermissionError as error:
                raise HTTPException(status_code=403, detail=str(error)) from error
            except Exception as error:
                raise HTTPException(status_code=400, detail="Unable to read this document.") from error

        if conversation_id is None:

            conversation_id = database.create_conversation(
                message[:60]
            )

        else:

            existing = database.get_conversation_messages(
                conversation_id
            )

            if existing is None:
                raise HTTPException(
                    status_code=404,
                    detail="Conversation not found."
                )

        # Database history is the source of truth.
        stored = database.get_conversation_messages(
            conversation_id
        )

        history = [
            {
                "role": item["role"],
                "content": item["content"]
            }
            for item in stored["messages"][-50:]
        ]

        database.save_message(
            conversation_id,
            "user",
            message,
            document_path=request.document_path
        )

        ai_result = await generate_response(
            message,
            history,
            database.list_memories(),
            document_context=context,
            progress=progress,
        )
        answer = ai_result["answer"]

        database.save_message(
            conversation_id,
            "assistant",
            answer,
            ai_result.get("sources", [])
        )

        return {
            "response": answer,
            "assistant": "NEXUS",
            "conversation_id": conversation_id,
            "sources": ai_result.get("sources", []),
            "web_search_used": ai_result.get("web_search_used", False),
            "document_name": document["name"] if document else None,
            "excerpts_only": document["partial"] if document else False,
        }

    except HTTPException:
        raise

    except AIEngineError as error:

        raise HTTPException(
            status_code=503,
            detail=error.message
        ) from error

    except Exception as error:
        print(f"Conversation error: {error}")
        raise HTTPException(status_code=500, detail="Unable to process conversation.") from error


@app.post("/api/chat/stream")
async def chat_stream(request: ChatRequest):
    return stream_operation(lambda progress: process_chat(request, progress))


def stream_operation(operation):
    async def events():
        queue = asyncio.Queue()

        async def progress(stage):
            await queue.put({"type": "status", "stage": stage})

        async def run():
            try:
                result = await operation(progress)
                await queue.put({"type": "result", "data": result})
            except HTTPException as error:
                await queue.put({"type": "error", "message": str(error.detail)})
            except Exception:
                await queue.put({"type": "error", "message": "Unable to complete the response. Please try again."})
            finally:
                await queue.put(None)

        task = asyncio.create_task(run())
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                yield json.dumps(item) + "\n"
        finally:
            if not task.done():
                task.cancel()

    return StreamingResponse(events(), media_type="application/x-ndjson")


@app.post("/api/conversations/{conversation_id}/regenerate")
async def regenerate(conversation_id: int):
    async def operation(progress):
        stored = database.get_conversation_messages(conversation_id)
        if not stored or not stored["messages"]:
            raise HTTPException(status_code=404, detail="Conversation has no messages.")
        items = stored["messages"]
        last = items[-1]
        user_index = len(items) - (2 if last["role"] == "assistant" else 1)
        if user_index < 0 or items[user_index]["role"] != "user":
            raise HTTPException(status_code=400, detail="No user message to regenerate.")
        user = items[user_index]
        history = [{"role": m["role"], "content": m["content"]} for m in items[:user_index][-50:]]
        try:
            context = None
            if user.get("document_path"):
                await progress("processing")
                doc = await asyncio.to_thread(document_context, user["document_path"], user["content"])
                context = "\n\n".join(doc["excerpts"])
            result = await generate_response(user["content"], history, database.list_memories(),
                                             document_context=context, progress=progress)
            database.replace_last_answer(conversation_id, last["id"], result["answer"], result.get("sources", []))
        except (AIEngineError, OSError, ValueError) as error:
            raise HTTPException(status_code=503, detail=getattr(error, "message", str(error))) from error
        return {"response": result["answer"], "conversation_id": conversation_id,
                "sources": result.get("sources", []), "web_search_used": result.get("web_search_used", False)}

    return stream_operation(operation)


# --------------------------------------------------
# CONVERSATION MANAGEMENT
# --------------------------------------------------

@app.get("/api/conversations")
async def get_conversations():

    return {
        "conversations": database.list_conversations()
    }


@app.post("/api/conversations")
async def new_conversation(
    request: ConversationCreate
):

    title = request.title.strip()

    if not title:

        raise HTTPException(
            status_code=422,
            detail="Conversation title cannot be empty."
        )

    conversation_id = database.create_conversation(title)

    return {
        "conversation_id": conversation_id,
        "title": title
    }


@app.get("/api/conversations/{conversation_id}")
async def load_conversation(conversation_id: int):

    result = database.get_conversation_messages(
        conversation_id
    )

    if result is None:

        raise HTTPException(
            status_code=404,
            detail="Conversation not found."
        )

    return result


@app.delete("/api/conversations/{conversation_id}")
async def remove_conversation(conversation_id: int):

    deleted = database.delete_conversation(
        conversation_id
    )

    if not deleted:

        raise HTTPException(
            status_code=404,
            detail="Conversation not found."
        )

    return {
        "success": True
    }


# --------------------------------------------------
# MEMORY MANAGEMENT
# --------------------------------------------------

@app.get("/api/memories")
async def get_memories():

    return {
        "memories": database.list_memories()
    }


@app.post("/api/memories")
async def create_memory(request: MemoryCreate):

    content = request.content.strip()
    category = request.category.strip()

    if not content:

        raise HTTPException(
            status_code=422,
            detail="Memory content cannot be empty."
        )

    memory_id = database.save_memory(
        content,
        category
    )

    return {
        "success": True,
        "memory_id": memory_id
    }


@app.get("/api/memories/search")
async def find_memories(q: str):

    query = q.strip()

    if not query:

        raise HTTPException(
            status_code=422,
            detail="Search query cannot be empty."
        )

    return {
        "results": database.search_memories(query)
    }


@app.delete("/api/memories/{memory_id}")
async def remove_memory(memory_id: int):

    deleted = database.delete_memory(memory_id)

    if not deleted:

        raise HTTPException(
            status_code=404,
            detail="Memory not found."
        )

    return {
        "success": True
    }
