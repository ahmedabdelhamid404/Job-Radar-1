from typing import Any

from firebase_admin import firestore

JobDict = dict[str, Any]


def db() -> firestore.Client:
    return firestore.client()


def get_user(uid: str) -> dict[str, Any]:
    snapshot = db().collection("users").document(uid).get()
    if not snapshot.exists:
        raise ValueError(f"User profile not found for uid {uid}")
    return snapshot.to_dict() or {}


def get_secrets(uid: str) -> dict[str, Any]:
    snapshot = db().collection("secrets").document(uid).get()
    return snapshot.to_dict() or {}


def iter_users() -> list[tuple[str, dict[str, Any]]]:
    return [
        (snapshot.id, snapshot.to_dict() or {})
        for snapshot in db().collection("users").stream()
    ]


def start_run(uid: str, trigger: str) -> str:
    run_ref = db().collection("users").document(uid).collection("runs").document()
    run_ref.set(
        {
            "trigger": trigger,
            "startedAt": firestore.SERVER_TIMESTAMP,
            "finishedAt": None,
            "sourceCounts": {},
            "sourceErrors": {},
            "gathered": 0,
            "newCount": 0,
            "error": None,
        }
    )
    return run_ref.id


def finish_run(
    uid: str,
    run_id: str,
    source_counts: dict[str, int],
    source_errors: dict[str, str],
    gathered: int,
    new_count: int,
    *,
    error: str | None = None,
) -> None:
    run_ref = (
        db().collection("users").document(uid).collection("runs").document(run_id)
    )
    run_ref.update(
        {
            "finishedAt": firestore.SERVER_TIMESTAMP,
            "sourceCounts": source_counts,
            "sourceErrors": source_errors,
            "gathered": gathered,
            "newCount": new_count,
            "error": error,
        }
    )


def job_exists(uid: str, job_id: str) -> bool:
    snapshot = (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(job_id)
        .get()
    )
    return snapshot.exists


def insert_job(uid: str, job: JobDict) -> None:
    payload = {
        **job,
        "id": job["id"],
        "status": "new",
        "firstSeen": firestore.SERVER_TIMESTAMP,
        "lastSeen": firestore.SERVER_TIMESTAMP,
        "ai": {
            "coverLetter": None,
            "interviewPrep": None,
            "lastChatAt": None,
        },
    }
    (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(str(job["id"]))
        .set(payload, merge=True)
    )


def get_job(uid: str, job_id: str) -> dict[str, Any]:
    snapshot = (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(job_id)
        .get()
    )
    if not snapshot.exists:
        raise ValueError("Job not found.")
    return snapshot.to_dict() or {}


def update_cv_text(
    uid: str,
    parsed_text: str,
    structured: dict[str, Any] | None = None,
) -> None:
    payload: dict[str, Any] = {
        "cv.parsedText": parsed_text,
        "cv.parsedAt": firestore.SERVER_TIMESTAMP,
        "updatedAt": firestore.SERVER_TIMESTAMP,
    }
    if structured is not None:
        payload["cv.structured"] = structured

    db().collection("users").document(uid).update(payload)


def update_job_ai(uid: str, job_id: str, field: str, text: str) -> None:
    if field not in {"coverLetter", "interviewPrep"}:
        raise ValueError("Unsupported AI field.")

    (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(job_id)
        .update(
            {
                f"ai.{field}": text,
                "ai.lastChatAt": firestore.SERVER_TIMESTAMP,
            }
        )
    )


def add_chat_message(uid: str, job_id: str, role: str, content: str) -> None:
    if role not in {"user", "assistant"}:
        raise ValueError("Unsupported chat role.")

    (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(job_id)
        .collection("chat")
        .document()
        .set(
            {
                "role": role,
                "content": content,
                "createdAt": firestore.SERVER_TIMESTAMP,
            }
        )
    )


def recent_chat(uid: str, job_id: str, limit: int = 8) -> list[dict[str, Any]]:
    snapshots = (
        db()
        .collection("users")
        .document(uid)
        .collection("jobs")
        .document(job_id)
        .collection("chat")
        .order_by("createdAt", direction=firestore.Query.DESCENDING)
        .limit(limit)
        .stream()
    )
    messages = [snapshot.to_dict() or {} for snapshot in snapshots]
    return list(reversed(messages))


def mark_telegram_sent(uid: str) -> None:
    db().collection("users").document(uid).update(
        {
            "alerts.telegram.lastSentAt": firestore.SERVER_TIMESTAMP,
            "updatedAt": firestore.SERVER_TIMESTAMP,
        }
    )
