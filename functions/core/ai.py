from __future__ import annotations

from typing import Any

from openai import OpenAI

DEFAULT_MODEL = "mimo-v2.5-pro-free"
DEFAULT_BASE_URL = "https://router.bynara.id/v1"


def configured(secrets: dict[str, Any]) -> bool:
    return bool(str(secrets.get("bynaraKey") or "").strip())


def client_for(secrets: dict[str, Any]) -> OpenAI:
    api_key = str(secrets.get("bynaraKey") or "").strip()
    if not api_key:
        raise ValueError("Bynara key is missing.")

    base_url = str(secrets.get("bynaraBaseUrl") or DEFAULT_BASE_URL).strip()
    return OpenAI(api_key=api_key, base_url=base_url.rstrip("/"))


def chat(
    secrets: dict[str, Any],
    model: str | None,
    messages: list[dict[str, str]],
    max_tokens: int = 1200,
) -> str:
    response = client_for(secrets).chat.completions.create(
        model=model or DEFAULT_MODEL,
        messages=messages,
        max_tokens=max_tokens,
    )
    content = response.choices[0].message.content
    return content or ""


def profile_context(user: dict[str, Any]) -> str:
    profile = user.get("profile", {})
    cv = user.get("cv", {})
    skills = ", ".join(profile.get("skills") or [])
    queries = ", ".join(profile.get("searchQueries") or [])

    return "\n".join(
        [
            f"Headline: {profile.get('headline') or ''}",
            f"Seniority: {profile.get('seniority') or ''}",
            f"Skills: {skills}",
            f"Search queries: {queries}",
            f"Notes: {profile.get('summaryNotes') or ''}",
            f"CV text: {str(cv.get('parsedText') or '')[:6000]}",
        ]
    )


def job_context(job: dict[str, Any]) -> str:
    return "\n".join(
        [
            f"Title: {job.get('title') or ''}",
            f"Company: {job.get('company') or ''}",
            f"Location: {job.get('location') or ''}",
            f"Market: {job.get('market') or ''}",
            f"Source: {job.get('source') or ''}",
            f"Score: {job.get('score') or 0}",
            f"Matched skills: {', '.join(job.get('matched') or [])}",
            f"Pitch: {job.get('pitch') or ''}",
            f"Description: {str(job.get('description') or '')[:6000]}",
        ]
    )
