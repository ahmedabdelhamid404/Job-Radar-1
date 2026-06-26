import calendar
import hashlib
from datetime import datetime, timezone
from typing import Any

JobDict = dict[str, Any]


def epoch(value: Any) -> float | None:
    if value is None or value == "":
        return None
    if isinstance(value, int | float):
        parsed = float(value)
        return parsed / 1000.0 if parsed > 1e12 else parsed

    text = str(value).strip().replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(text).timestamp()
    except ValueError:
        pass

    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return (
                datetime.strptime(text[:19], fmt)
                .replace(tzinfo=timezone.utc)
                .timestamp()
            )
        except ValueError:
            pass

    return None


def feed_epoch(published_parsed: Any) -> float | None:
    return calendar.timegm(published_parsed) if published_parsed else None


def job_id(url: str | None, title: str = "", company: str = "") -> str:
    base = url or title + company
    return hashlib.sha1(base.encode("utf-8", "ignore")).hexdigest()[:16]


def make_job(
    title: str | None,
    company: str | None,
    location: str | None,
    url: str | None,
    description: str | None,
    source: str,
    *,
    remote: bool | None = None,
    tags: list[str | None] | None = None,
    posted: float | None = None,
) -> JobDict:
    return {
        "id": job_id(url, title or "", company or ""),
        "title": (title or "").strip(),
        "company": (company or "").strip(),
        "location": (location or "").strip(),
        "url": (url or "").strip(),
        "description": description or "",
        "source": source,
        "remote": remote,
        "tags": [tag for tag in tags or [] if tag],
        "posted": posted,
    }
