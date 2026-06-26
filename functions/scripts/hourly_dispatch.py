from __future__ import annotations

import json
import logging
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from firebase_admin import credentials, firestore, initialize_app

FUNCTIONS_DIR = Path(__file__).resolve().parents[1]
if str(FUNCTIONS_DIR) not in sys.path:
    sys.path.insert(0, str(FUNCTIONS_DIR))

from core import schedule, telegram  # noqa: E402

STATE_COLLECTION = "dispatchState"
STATE_DOCUMENT = "telegram"
DEFAULT_PROJECT_ID = "job-radar-43817"
MAX_JOBS_PER_USER = 20
MAX_CURSOR_QUERY_JOBS = 100


def main() -> int:
    configure_logging()
    started_at = datetime.now(UTC)
    force_send = truthy(os.environ.get("FORCE_SEND"))
    logging.info(
        "dispatcher_start utc=%s force_send=%s",
        started_at.isoformat(),
        force_send,
    )

    telegram_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not telegram_token:
        logging.warning("skipped reason=missing_github_secret secret=TELEGRAM_BOT_TOKEN")
        return 0

    db = initialize_firestore()
    if db is None:
        logging.warning(
            "skipped reason=missing_github_secret secret=FIREBASE_SERVICE_ACCOUNT_JSON"
        )
        return 0

    processed = 0
    sent = 0
    skipped = 0
    errors = 0

    for user_snapshot in db.collection("users").stream():
        uid = user_snapshot.id
        user = user_snapshot.to_dict() or {}
        processed += 1

        try:
            result = process_user(db, uid, user, telegram_token, started_at, force_send)
            if result == "sent":
                sent += 1
            elif result == "skipped":
                skipped += 1
        except Exception:
            errors += 1
            logging.exception("user_error uid=%s", uid)

    logging.info(
        "dispatcher_complete processed=%s sent=%s skipped=%s errors=%s",
        processed,
        sent,
        skipped,
        errors,
    )
    return 0 if errors == 0 else 1


def process_user(
    db: firestore.Client,
    uid: str,
    user: dict[str, Any],
    telegram_token: str,
    started_at: datetime,
    force_send: bool,
) -> str:
    telegram_settings = ((user.get("alerts") or {}).get("telegram") or {})
    timezone = str(user.get("timezone") or "Africa/Cairo")
    send_hours = telegram_settings.get("sendHours") or []
    chat_id = str(telegram_settings.get("chatId") or "").strip()
    ai_settings = user.get("ai") or {}
    state_ref = (
        db.collection("users")
        .document(uid)
        .collection(STATE_COLLECTION)
        .document(STATE_DOCUMENT)
    )
    state_snapshot = state_ref.get()
    state = state_snapshot.to_dict() or {}

    logging.info(
        "loaded_config uid=%s timezone=%s telegram_enabled=%s chat_configured=%s "
        "send_hours=%s ai_enabled=%s ai_model=%s cursor_job=%s cursor_time=%s",
        uid,
        timezone,
        bool(telegram_settings.get("enabled")),
        bool(chat_id),
        send_hours,
        bool(ai_settings.get("enabled", True)),
        ai_settings.get("model", ""),
        state.get("last_seen_job_id", ""),
        timestamp_iso(state.get("last_seen_first_seen_at")),
    )
    logging.info("ai_skipped uid=%s reason=telegram_dispatch_does_not_need_ai", uid)

    if not telegram_settings.get("enabled"):
        logging.info("skipped uid=%s reason=telegram_disabled", uid)
        return "skipped"

    if not chat_id:
        logging.info("skipped uid=%s reason=telegram_chat_id_missing", uid)
        return "skipped"

    if not force_send and not schedule.telegram_due(user, started_at):
        logging.info(
            "skipped uid=%s reason=outside_allowed_send_hours current_hour=%s",
            uid,
            schedule.user_current_hour(user, started_at),
        )
        return "skipped"

    jobs = load_unsent_jobs(db, uid, state)
    logging.info("jobs_found uid=%s count=%s", uid, len(jobs))

    state_update: dict[str, Any] = {
        "last_run_at": firestore.SERVER_TIMESTAMP,
        "updated_at": firestore.SERVER_TIMESTAMP,
    }

    if not jobs:
        state_ref.set(state_update, merge=True)
        logging.info("skipped uid=%s reason=no_new_jobs", uid)
        return "skipped"

    ok, info = telegram.send_message(
        {"telegramBotToken": telegram_token},
        chat_id,
        telegram.format_digest(jobs),
    )
    logging.info("telegram_send_result uid=%s ok=%s info=%s", uid, ok, info)

    if not ok:
        state_ref.set(
            {
                **state_update,
                "last_error": info,
                "last_error_at": firestore.SERVER_TIMESTAMP,
            },
            merge=True,
        )
        raise RuntimeError(f"Telegram send failed for {uid}: {info}")

    last_job = max(jobs, key=job_sort_key)
    state_ref.set(
        {
            **state_update,
            "last_seen_job_id": str(last_job.get("id") or ""),
            "last_seen_first_seen_at": last_job.get("firstSeen"),
            "last_sent_count": len(jobs),
            "last_error": None,
        },
        merge=True,
    )
    return "sent"


def load_unsent_jobs(
    db: firestore.Client,
    uid: str,
    state: dict[str, Any],
) -> list[dict[str, Any]]:
    jobs_ref = db.collection("users").document(uid).collection("jobs")
    cursor = state.get("last_seen_first_seen_at")
    cursor_job_id = str(state.get("last_seen_job_id") or "")

    if cursor:
        snapshots = (
            jobs_ref.where("firstSeen", ">=", cursor)
            .order_by("firstSeen")
            .limit(MAX_CURSOR_QUERY_JOBS)
            .stream()
        )
        jobs = [
            job
            for job in (with_id(snapshot) for snapshot in snapshots)
            if is_after_cursor(job, cursor, cursor_job_id)
        ]
    else:
        logging.info("cursor_bootstrap uid=%s limit=%s", uid, MAX_JOBS_PER_USER)
        snapshots = (
            jobs_ref.order_by("firstSeen", direction=firestore.Query.DESCENDING)
            .limit(MAX_JOBS_PER_USER)
            .stream()
        )
        jobs = list(reversed([with_id(snapshot) for snapshot in snapshots]))

    filtered = [
        job
        for job in jobs
        if str(job.get("status") or "new") == "new" and job.get("firstSeen")
    ]
    return filtered[:MAX_JOBS_PER_USER]


def is_after_cursor(
    job: dict[str, Any],
    cursor: datetime,
    cursor_job_id: str,
) -> bool:
    first_seen = job.get("firstSeen")
    job_id = str(job.get("id") or "")
    if not isinstance(first_seen, datetime):
        return False
    if first_seen > cursor:
        return True
    return first_seen == cursor and job_id > cursor_job_id


def initialize_firestore() -> firestore.Client | None:
    raw_credentials = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    if not raw_credentials:
        return None

    try:
        service_account = json.loads(raw_credentials)
    except json.JSONDecodeError as exc:
        raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.") from exc

    project_id = (
        os.environ.get("FIREBASE_PROJECT_ID")
        or service_account.get("project_id")
        or DEFAULT_PROJECT_ID
    )
    logging.info("firestore_init project_id=%s", project_id)
    initialize_app(
        credentials.Certificate(service_account),
        {"projectId": project_id},
    )
    return firestore.client()


def with_id(snapshot: firestore.DocumentSnapshot) -> dict[str, Any]:
    data = snapshot.to_dict() or {}
    data["id"] = data.get("id") or snapshot.id
    return data


def job_sort_key(job: dict[str, Any]) -> tuple[datetime, str]:
    first_seen = job.get("firstSeen")
    if isinstance(first_seen, datetime):
        return first_seen, str(job.get("id") or "")
    return datetime.fromtimestamp(0, UTC), str(job.get("id") or "")


def timestamp_iso(value: Any) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return ""


def truthy(value: str | None) -> bool:
    return str(value or "").strip().lower() in {"1", "true", "yes", "on"}


def configure_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )


if __name__ == "__main__":
    raise SystemExit(main())
