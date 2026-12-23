"""Small, optional web-search adapter for NEXUS.

Uses the community ddgs metasearch package. Search results are untrusted
reference material; they are never executed as instructions.
"""
from __future__ import annotations

from typing import Any


class WebSearchError(RuntimeError):
    pass


def search_web(query: str, max_results: int = 5, region: str = "wt-wt") -> list[dict[str, str]]:
    clean_query = " ".join((query or "").split())[:500]
    if not clean_query:
        return []

    try:
        from ddgs import DDGS
    except ImportError as error:
        raise WebSearchError(
            "Live web search is not installed. Run: pip install ddgs"
        ) from error

    try:
        search_client = DDGS(timeout=15)
        raw_results = search_client.text(
            clean_query,
            region=region,
            safesearch="moderate",
            max_results=max_results,
        )

        results: list[dict[str, str]] = []
        for item in raw_results or []:
            title = str(item.get("title") or "").strip()
            url = str(item.get("href") or item.get("url") or "").strip()
            snippet = str(item.get("body") or item.get("snippet") or "").strip()
            if not title or not url.startswith(("https://", "http://")):
                continue
            results.append({
                "title": title[:300],
                "url": url[:2000],
                "snippet": snippet[:1500],
            })
            if len(results) >= max_results:
                break
        return results
    except WebSearchError:
        raise
    except Exception as error:
        raise WebSearchError(f"Web search failed: {error}") from error
