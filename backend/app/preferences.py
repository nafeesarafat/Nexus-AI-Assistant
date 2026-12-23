"""Persistent application preferences used by the chat runtime."""
import json

from pydantic import BaseModel, ConfigDict, Field

from app import database
from app.config import settings


class RuntimePreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    web_search_enabled: bool = settings.WEB_SEARCH_ENABLED
    search_result_limit: int = Field(default=settings.WEB_SEARCH_MAX_RESULTS, ge=1, le=8)
    memory_enabled: bool = True
    history_messages: int = Field(default=max(1, min(50, settings.MAX_HISTORY_MESSAGES)), ge=1, le=50)
    temperature: float = Field(default=0.35, ge=0, le=2)
    context_size: int = Field(default=4096, ge=1024, le=32768)


class PreferencesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    web_search_enabled: bool | None = None
    search_result_limit: int | None = Field(default=None, ge=1, le=8)
    memory_enabled: bool | None = None
    history_messages: int | None = Field(default=None, ge=1, le=50)
    temperature: float | None = Field(default=None, ge=0, le=2)
    context_size: int | None = Field(default=None, ge=1024, le=32768)


def read_preferences() -> RuntimePreferences:
    with database.get_connection() as connection:
        row = connection.execute(
            "SELECT value FROM application_preferences WHERE id = 1"
        ).fetchone()
    return RuntimePreferences.model_validate_json(row["value"]) if row else RuntimePreferences()


def update_preferences(update: PreferencesUpdate) -> RuntimePreferences:
    with database.get_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        row = connection.execute(
            "SELECT value FROM application_preferences WHERE id = 1"
        ).fetchone()
        current = RuntimePreferences.model_validate_json(row["value"]) if row else RuntimePreferences()
        values = current.model_dump() | update.model_dump(exclude_none=True)
        result = RuntimePreferences.model_validate(values)
        connection.execute(
            "INSERT INTO application_preferences (id, value) VALUES (1, ?) "
            "ON CONFLICT(id) DO UPDATE SET value = excluded.value",
            (result.model_dump_json(),),
        )
    return result
