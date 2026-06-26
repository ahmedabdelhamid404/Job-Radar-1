from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from .common import JobDict, epoch, make_job

DEFAULT_ACTORS = {
    "linkedin": "curious_coder/linkedin-jobs-scraper",
    "indeed": "borderline/indeed-scraper",
    "wuzzuf": "blackfalcondata/wuzzuf-scraper",
    "bayt": "blackfalcondata/bayt-scraper",
}

Mapper = Callable[[dict[str, Any], str], JobDict]


@dataclass(frozen=True)
class ApifySource:
    source_id: str
    mapper: Mapper

    def fetch(self, user: dict[str, Any], secrets: dict[str, Any]) -> list[JobDict]:
        token = str(secrets.get("apifyToken") or "").strip()
        if not token:
            raise ValueError("Apify token is missing.")

        source_config = user.get("sources", {}).get(self.source_id, {})
        actor_id = str(source_config.get("actorId") or DEFAULT_ACTORS[self.source_id])
        if actor_id == "<default>":
            actor_id = DEFAULT_ACTORS[self.source_id]

        actor_input = build_actor_input(user, source_config)
        rows = run_actor(token, actor_id, actor_input)
        return [self.mapper(row, self.source_id) for row in rows]


def run_actor(token: str, actor_id: str, run_input: dict[str, Any]) -> list[dict[str, Any]]:
    from apify_client import ApifyClient

    client = ApifyClient(token)
    run = client.actor(actor_id).call(
        run_input=run_input,
        run_timeout=timedelta(seconds=120),
    )
    if not run:
        return []
    dataset_id = run.get("defaultDatasetId") or run.get("default_dataset_id")
    if not dataset_id:
        return []
    return list(client.dataset(dataset_id).list_items().items)


def build_actor_input(
    user: dict[str, Any],
    source_config: dict[str, Any],
) -> dict[str, Any]:
    configured = source_config.get("input", {})
    actor_input = configured.copy() if isinstance(configured, dict) else {}
    queries = user.get("profile", {}).get("searchQueries") or ["angular"]
    first_query = str(queries[0] or "angular")

    if not any(key in actor_input for key in ("query", "keyword", "keywords", "search")):
        actor_input["keyword"] = first_query
    actor_input.setdefault("rows", 50)
    return actor_input


def map_linkedin(item: dict[str, Any], source: str) -> JobDict:
    return map_generic(item, source)


def map_indeed(item: dict[str, Any], source: str) -> JobDict:
    return map_generic(item, source)


def map_wuzzuf(item: dict[str, Any], source: str) -> JobDict:
    return map_generic(item, source)


def map_bayt(item: dict[str, Any], source: str) -> JobDict:
    return map_generic(item, source)


def map_generic(item: dict[str, Any], source: str) -> JobDict:
    title = pick_text(item, "title", "jobTitle", "job_title", "positionName", "name")
    company = pick_text(item, "company", "companyName", "company_name", "employer")
    location = pick_text(item, "location", "jobLocation", "city", "country")
    url = pick_text(item, "url", "jobUrl", "job_url", "link", "applyUrl", "apply_url")
    description = pick_text(
        item,
        "description",
        "jobDescription",
        "job_description",
        "summary",
        "details",
    )
    posted = epoch(
        pick_value(
            item,
            "posted",
            "postedAt",
            "posted_at",
            "datePosted",
            "createdAt",
            "publishedAt",
        )
    )
    tags = pick_tags(item)
    return make_job(
        title,
        company,
        location,
        url,
        description,
        source,
        remote=is_remote(item),
        tags=tags,
        posted=posted,
    )


def pick_value(item: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        value = item.get(key)
        if value not in (None, ""):
            return value
    return None


def pick_text(item: dict[str, Any], *keys: str) -> str:
    value = pick_value(item, *keys)
    if isinstance(value, list):
        return ", ".join(str(part) for part in value if part)
    if isinstance(value, dict):
        return ", ".join(str(part) for part in value.values() if part)
    return str(value or "").strip()


def pick_tags(item: dict[str, Any]) -> list[str]:
    raw = pick_value(item, "tags", "skills", "jobSkills", "keywords")
    if isinstance(raw, list):
        return [str(value) for value in raw if value]
    if isinstance(raw, str):
        return [part.strip() for part in raw.replace("|", ",").split(",") if part.strip()]
    return []


def is_remote(item: dict[str, Any]) -> bool | None:
    text = " ".join(
        pick_text(item, key)
        for key in ("remote", "workplace", "workplaceType", "jobType", "location")
    ).lower()
    if "hybrid" in text or "remote" in text or "work from home" in text:
        return True
    if "onsite" in text or "on-site" in text or "office" in text:
        return False
    return None
