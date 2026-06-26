from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from .common import JobDict, epoch, feed_epoch, job_id, make_job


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


from . import apify, free


SOURCES = {
    "remoteok": StaticSource(free.remoteok),
    "arbeitnow": StaticSource(free.arbeitnow),
    "weworkremotely": StaticSource(free.weworkremotely),
    "himalayas": StaticSource(free.himalayas),
    "remotive": QuerySource(free.remotive),
    "jobicy": QuerySource(free.jobicy),
    "linkedin": apify.ApifySource("linkedin", apify.map_linkedin),
    "indeed": apify.ApifySource("indeed", apify.map_indeed),
    "wuzzuf": apify.ApifySource("wuzzuf", apify.map_wuzzuf),
    "bayt": apify.ApifySource("bayt", apify.map_bayt),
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
