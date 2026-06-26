import calendar
import hashlib
from collections.abc import Callable
from dataclasses import dataclass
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


@dataclass(frozen=True)
class StaticSource:
    fetcher: Callable[[], list[JobDict]]

    def fetch(self, user: dict[str, Any], secrets: dict[str, Any]) -> list[JobDict]:
        return self.fetcher()


@dataclass(frozen=True)
class QuerySource:
    fetcher: Callable[[str], list[JobDict]]

    def fetch(self, user: dict[str, Any], secrets: dict[str, Any]) -> list[JobDict]:
        queries = user.get("profile", {}).get("searchQueries", ["angular"])
        jobs: list[JobDict] = []
        for query in queries:
            jobs.extend(self.fetcher(str(query)))
        return jobs


from . import free


SOURCES = {
    "remoteok": StaticSource(free.remoteok),
    "arbeitnow": StaticSource(free.arbeitnow),
    "weworkremotely": StaticSource(free.weworkremotely),
    "himalayas": StaticSource(free.himalayas),
    "remotive": QuerySource(free.remotive),
    "jobicy": QuerySource(free.jobicy),
}


def dedup(jobs: list[JobDict]) -> list[JobDict]:
    seen: set[str] = set()
    unique: list[JobDict] = []

    for job in jobs:
        current_id = str(job.get("id") or "")
        if not current_id or current_id in seen:
            continue
        seen.add(current_id)
        unique.append(job)

    return unique
