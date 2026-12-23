import sqlite3
import json
from pathlib import Path
from contextlib import closing, contextmanager

from app.config import settings


BACKEND_DIR = Path(__file__).resolve().parent.parent
DATABASE_PATH = BACKEND_DIR / "data" / "nexus.db"


def initialize_database():
    DATABASE_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with closing(sqlite3.connect(DATABASE_PATH)) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL DEFAULT 'New Conversation',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL CHECK (
                    role IN ('user', 'assistant')
                ),
                content TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id)
                    REFERENCES conversations(id)
                    ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'general',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS application_preferences (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                value TEXT NOT NULL
            )
        """)

        columns = {row[1] for row in connection.execute("PRAGMA table_info(messages)")}
        if "sources" not in columns:
            connection.execute("ALTER TABLE messages ADD COLUMN sources TEXT NOT NULL DEFAULT '[]'")
        if "document_path" not in columns:
            connection.execute("ALTER TABLE messages ADD COLUMN document_path TEXT")

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_messages_conversation
            ON messages(conversation_id, id)
        """)

        connection.commit()


@contextmanager
def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    try:
        connection.execute("PRAGMA foreign_keys = ON")
        yield connection
        connection.commit()
    finally:
        connection.close()


def create_conversation(title: str = "New Conversation"):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO conversations (title)
            VALUES (?)
            """,
            (title,)
        )

        return cursor.lastrowid


def list_conversations():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT c.id, c.title, c.created_at, c.updated_at,
                   (
                       SELECT m.content
                       FROM messages m
                       WHERE m.conversation_id = c.id
                       ORDER BY m.id DESC
                       LIMIT 1
                   ) AS last_message
            FROM conversations c
            ORDER BY c.updated_at DESC, c.id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]


def get_conversation_messages(conversation_id: int):
    with get_connection() as connection:
        conversation = connection.execute(
            """
            SELECT id, title
            FROM conversations
            WHERE id = ?
            """,
            (conversation_id,)
        ).fetchone()

        if conversation is None:
            return None

        messages = connection.execute(
            """
            SELECT id, role, content, created_at, sources, document_path
            FROM messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,)
        ).fetchall()

        return {
            "conversation": dict(conversation),
            "messages": [{**dict(row), "sources": json.loads(row["sources"])} for row in messages]
        }


def save_message(
    conversation_id: int,
    role: str,
    content: str,
    sources: list | None = None,
    document_path: str | None = None
):
    with get_connection() as connection:
        exists = connection.execute(
            "SELECT id FROM conversations WHERE id = ?",
            (conversation_id,)
        ).fetchone()

        if exists is None:
            raise ValueError("Conversation not found.")

        connection.execute(
            """
            INSERT INTO messages (
                conversation_id,
                role,
                content, sources, document_path
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (conversation_id, role, content, json.dumps(sources or []), document_path)
        )

        connection.execute(
            """
            UPDATE conversations
            SET updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (conversation_id,)
        )


def replace_last_answer(conversation_id: int, expected_id: int, content: str, sources: list):
    with get_connection() as connection:
        last = connection.execute(
            "SELECT id, role FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1",
            (conversation_id,),
        ).fetchone()
        if not last or last["id"] != expected_id:
            raise ValueError("Conversation changed. Reload it and try again.")
        if last["role"] == "assistant":
            connection.execute("UPDATE messages SET content = ?, sources = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?",
                               (content, json.dumps(sources), expected_id))
        else:
            connection.execute("INSERT INTO messages (conversation_id, role, content, sources) VALUES (?, 'assistant', ?, ?)",
                               (conversation_id, content, json.dumps(sources)))
        connection.execute("UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (conversation_id,))


def delete_conversation(conversation_id: int):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,)
        )

        return cursor.rowcount > 0


def save_memory(content: str, category: str = "general"):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO memories (content, category)
            VALUES (?, ?)
            """,
            (content, category)
        )

        return cursor.lastrowid


def list_memories():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, content, category, created_at
            FROM memories
            ORDER BY id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]


def search_memories(query: str):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, content, category
            FROM memories
            WHERE content LIKE ?
            ORDER BY id DESC
            LIMIT 20
            """,
            (f"%{query}%",)
        ).fetchall()

        return [dict(row) for row in rows]


def delete_memory(memory_id: int):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM memories WHERE id = ?",
            (memory_id,)
        )

        return cursor.rowcount > 0
