"""Choose which saved memories go into the AI context."""
from app.text_match import words

MAX_MEMORIES = 10
MAX_CHARS = 2000


def select_memories(memories: list[dict], message: str) -> list[dict]:
    query = words(message)

    if len(memories) <= MAX_MEMORIES:
        candidates = list(memories)
    else:
        # Preferences always apply; others need a shared keyword.
        scored = [
            (
                item["category"] == "preferences",
                len(query & words(item["content"])),
                item,
            )
            for item in memories
        ]
        scored.sort(key=lambda row: (row[0], row[1]), reverse=True)
        candidates = [item for pref, score, item in scored if pref or score]

    chosen, used = [], 0
    for item in candidates[:MAX_MEMORIES]:
        used += len(item["content"])
        if used > MAX_CHARS:
            break
        chosen.append(item)
    return chosen
