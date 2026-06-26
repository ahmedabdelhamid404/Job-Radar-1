from typing import Any

import feedparser
import requests

from .base import JobDict, epoch, feed_epoch, make_job

HEADERS = {"User-Agent": "job-radar/2.0 (personal job search)"}
TIMEOUT = 20


def _get_json(url: str, *, params: dict[str, Any] | None = None) -> Any:
    response = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
    response.raise_for_status()
    return response.json()


def remoteok() -> list[JobDict]:
    data = _get_json("https://remoteok.com/api")
    jobs: list[JobDict] = []
    for item in data:
        if not isinstance(item, dict) or "position" not in item:
            continue
        jobs.append(
            make_job(
                item.get("position"),
                item.get("company"),
                item.get("location") or "Remote",
                item.get("url") or item.get("apply_url"),
                item.get("description"),
                "RemoteOK",
                remote=True,
                tags=item.get("tags"),
                posted=epoch(item.get("epoch") or item.get("date")),
            )
        )
    return jobs


def remotive(query: str) -> list[JobDict]:
    data = _get_json(
        "https://remotive.com/api/remote-jobs",
        params={"search": query, "limit": 100},
    )
    jobs: list[JobDict] = []
    for item in data.get("jobs", []):
        jobs.append(
            make_job(
                item.get("title"),
                item.get("company_name"),
                item.get("candidate_required_location") or "Remote",
                item.get("url"),
                item.get("description"),
                "Remotive",
                remote=True,
                tags=[item.get("category")],
                posted=epoch(item.get("publication_date")),
            )
        )
    return jobs


def arbeitnow() -> list[JobDict]:
    data = _get_json("https://www.arbeitnow.com/api/job-board-api")
    jobs: list[JobDict] = []
    for item in data.get("data", []):
        jobs.append(
            make_job(
                item.get("title"),
                item.get("company_name"),
                item.get("location"),
                item.get("url"),
                item.get("description"),
                "Arbeitnow",
                remote=bool(item.get("remote")),
                tags=item.get("tags"),
                posted=epoch(item.get("created_at")),
            )
        )
    return jobs


def jobicy(query: str) -> list[JobDict]:
    data = _get_json(
        "https://jobicy.com/api/v2/remote-jobs",
        params={"count": 50, "tag": query},
    )
    jobs: list[JobDict] = []
    for item in data.get("jobs", []):
        raw_industry = item.get("jobIndustry")
        tags = raw_industry if isinstance(raw_industry, list) else [raw_industry]
        jobs.append(
            make_job(
                item.get("jobTitle"),
                item.get("companyName"),
                item.get("jobGeo") or "Remote",
                item.get("url"),
                item.get("jobExcerpt"),
                "Jobicy",
                remote=True,
                tags=tags,
                posted=epoch(item.get("pubDate") or item.get("date")),
            )
        )
    return jobs


def weworkremotely() -> list[JobDict]:
    feed = feedparser.parse(
        "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss"
    )
    jobs: list[JobDict] = []
    for entry in feed.entries:
        jobs.append(
            make_job(
                entry.get("title"),
                "",
                "Remote",
                entry.get("link"),
                entry.get("summary"),
                "WeWorkRemotely",
                remote=True,
                posted=feed_epoch(entry.get("published_parsed")),
            )
        )
    return jobs


def himalayas() -> list[JobDict]:
    data = _get_json("https://himalayas.app/jobs/api", params={"limit": 50})
    jobs: list[JobDict] = []
    for item in data.get("jobs", []):
        location_restrictions = item.get("locationRestrictions") or []
        location = (
            ", ".join(location_restrictions)
            if isinstance(location_restrictions, list)
            else str(location_restrictions) or "Remote"
        )
        jobs.append(
            make_job(
                item.get("title"),
                item.get("companyName"),
                location,
                item.get("applicationLink") or item.get("guid"),
                item.get("description"),
                "Himalayas",
                remote=True,
                tags=item.get("categories"),
                posted=epoch(item.get("pubDate") or item.get("publishedDate")),
            )
        )
    return jobs
