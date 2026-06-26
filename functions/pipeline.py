from typing import Any

from core import scoring, store
from sources.base import SOURCES, JobDict, dedup


def gather(user: dict[str, Any], secrets: dict[str, Any]) -> tuple[list[JobDict], dict[str, int], dict[str, str]]:
    jobs: list[JobDict] = []
    counts: dict[str, int] = {}
    errors: dict[str, str] = {}

    configured_sources = user.get("sources", {})
    for source_id, config in configured_sources.items():
        if not config.get("enabled"):
            continue

        source = SOURCES.get(source_id)
        if source is None:
            continue

        try:
            fetched = source.fetch(user, secrets)
            counts[source_id] = len(fetched)
            jobs.extend(fetched)
        except Exception as exc:
            counts[source_id] = 0
            errors[source_id] = str(exc)

    return jobs, counts, errors


def run_scan(uid: str, trigger: str = "manual") -> dict[str, Any]:
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    run_id = store.start_run(uid, trigger)
    raw, counts, errors = gather(user, secrets)
    new_jobs: list[JobDict] = []

    try:
        for job in dedup(raw):
            if not scoring.relevant(job, user):
                continue
            if not scoring.fresh(job, user):
                continue
            if not scoring.passes_workstyle(job, user):
                continue
            if store.job_exists(uid, str(job["id"])):
                continue

            enriched = scoring.enrich(job, user)
            store.insert_job(uid, enriched)
            new_jobs.append(enriched)

        store.finish_run(uid, run_id, counts, errors, len(raw), len(new_jobs))
    except Exception as exc:
        store.finish_run(
            uid,
            run_id,
            counts,
            errors,
            len(raw),
            len(new_jobs),
            error=str(exc),
        )
        raise

    new_jobs.sort(key=lambda job: (job["score"], job.get("posted") or 0), reverse=True)
    return {"gathered": len(raw), "new": len(new_jobs), "jobs": new_jobs}
