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
