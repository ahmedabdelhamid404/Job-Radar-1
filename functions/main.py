from firebase_admin import initialize_app
from firebase_functions import https_fn, scheduler_fn
import json
import os
import requests

from pipeline import run_scan
from sources.apify import DEFAULT_ACTORS

initialize_app(
    options={
        "storageBucket": os.environ.get(
            "FIREBASE_STORAGE_BUCKET",
            "job-radar-43817.firebasestorage.app",
        )
    }
)


@https_fn.on_call(region="europe-west1")
def hello(request: https_fn.CallableRequest) -> dict[str, str]:
    return {"message": "hello from Job Radar"}


@https_fn.on_call(region="europe-west1")
def run_scan_now(request: https_fn.CallableRequest) -> dict[str, int]:
    if request.auth is None:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAUTHENTICATED,
            "Authentication is required.",
        )

    result = run_scan(request.auth.uid, "manual")
    return {"gathered": result["gathered"], "new": result["new"]}


@https_fn.on_call(region="europe-west1")
def validate_keys(request: https_fn.CallableRequest) -> dict[str, object]:
    if request.auth is None:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAUTHENTICATED,
            "Authentication is required.",
        )

    from core import store

    data = request.data or {}
    which = data.get("which") or ["apify", "bynara"]
    if isinstance(which, str):
        which = [which]

    secrets = store.get_secrets(request.auth.uid)
    result: dict[str, object] = {
        "apify": None,
        "bynara": None,
        "actors": DEFAULT_ACTORS,
        "errors": {},
    }

    if "apify" in which:
        ok, error = validate_apify(secrets)
        result["apify"] = ok
        if error:
            result["errors"]["apify"] = error

    if "bynara" in which:
        ok, error = validate_bynara(secrets)
        result["bynara"] = ok
        if error:
            result["errors"]["bynara"] = error

    return result


@https_fn.on_call(region="europe-west1")
def sign_cloudinary_upload(request: https_fn.CallableRequest) -> dict[str, object]:
    if request.auth is None:
        raise_auth_error()

    file_name = require_string(request.data or {}, "fileName")
    from core import cloudinary_upload

    try:
        return cloudinary_upload.sign_upload(request.auth.uid, file_name)
    except ValueError as exc:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
            str(exc),
        ) from exc


@https_fn.on_call(region="europe-west1")
def parse_cv(request: https_fn.CallableRequest) -> dict[str, object]:
    if request.auth is None:
        raise_auth_error()

    from core import ai, cv, store

    uid = request.auth.uid
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)

    try:
        parsed_text, storage_path = cv.extract_text_for_user(user)
    except ValueError as exc:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
            str(exc),
        ) from exc

    structured: dict[str, object] | None = None
    user_ai = user.get("ai", {})
    if user_ai.get("enabled", True) and ai.configured(secrets) and parsed_text:
        structured = structure_cv(ai, secrets, user_ai, parsed_text)

    store.update_cv_text(uid, parsed_text, structured)
    return {
        "ok": True,
        "chars": len(parsed_text),
        "storagePath": storage_path,
        "structured": structured or {},
    }


@https_fn.on_call(region="europe-west1")
def ai_cover_letter(request: https_fn.CallableRequest) -> dict[str, str]:
    if request.auth is None:
        raise_auth_error()

    job_id = require_string(request.data or {}, "jobId")
    from core import ai, store

    uid = request.auth.uid
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    job = store.get_job(uid, job_id)
    model = (user.get("ai") or {}).get("model")
    text = ai.chat(
        secrets,
        model,
        [
            {
                "role": "system",
                "content": (
                    "You are a careful job application assistant. Write concise, "
                    "specific application material grounded only in the provided "
                    "profile, CV, and job details."
                ),
            },
            {
                "role": "user",
                "content": (
                    "Write a tailored cover letter for this role.\n\n"
                    f"Candidate:\n{ai.profile_context(user)}\n\n"
                    f"Job:\n{ai.job_context(job)}"
                ),
            },
        ],
        max_tokens=900,
    )
    store.update_job_ai(uid, job_id, "coverLetter", text)
    return {"text": text}


@https_fn.on_call(region="europe-west1")
def ai_interview_prep(request: https_fn.CallableRequest) -> dict[str, str]:
    if request.auth is None:
        raise_auth_error()

    job_id = require_string(request.data or {}, "jobId")
    from core import ai, store

    uid = request.auth.uid
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    job = store.get_job(uid, job_id)
    model = (user.get("ai") or {}).get("model")
    text = ai.chat(
        secrets,
        model,
        [
            {
                "role": "system",
                "content": (
                    "You are a practical interview coach. Ground advice in the "
                    "candidate profile, CV, and job description."
                ),
            },
            {
                "role": "user",
                "content": (
                    "Prepare interview notes: role fit, likely questions, gaps to "
                    "study, and a short talking-points checklist.\n\n"
                    f"Candidate:\n{ai.profile_context(user)}\n\n"
                    f"Job:\n{ai.job_context(job)}"
                ),
            },
        ],
        max_tokens=1200,
    )
    store.update_job_ai(uid, job_id, "interviewPrep", text)
    return {"text": text}


@https_fn.on_call(region="europe-west1")
def ai_chat(request: https_fn.CallableRequest) -> dict[str, str]:
    if request.auth is None:
        raise_auth_error()

    data = request.data or {}
    job_id = require_string(data, "jobId")
    message = require_string(data, "message")[:4000]

    from core import ai, store

    uid = request.auth.uid
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    job = store.get_job(uid, job_id)
    model = (user.get("ai") or {}).get("model")
    history = store.recent_chat(uid, job_id)

    store.add_chat_message(uid, job_id, "user", message)
    messages = [
        {
            "role": "system",
            "content": (
                "You are the user's job-application copilot. Be concrete, honest, "
                "and helpful. Use the provided candidate and job context."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Candidate:\n{ai.profile_context(user)}\n\n"
                f"Job:\n{ai.job_context(job)}"
            ),
        },
    ]
    messages.extend(
        {
            "role": "assistant" if item.get("role") == "assistant" else "user",
            "content": str(item.get("content") or ""),
        }
        for item in history
    )
    messages.append({"role": "user", "content": message})

    reply = ai.chat(secrets, model, messages, max_tokens=1000)
    store.add_chat_message(uid, job_id, "assistant", reply)
    return {"reply": reply}


@https_fn.on_call(region="europe-west1")
def send_test_telegram(request: https_fn.CallableRequest) -> dict[str, object]:
    if request.auth is None:
        raise_auth_error()

    from core import store, telegram

    uid = request.auth.uid
    user = store.get_user(uid)
    secrets = store.get_secrets(uid)
    chat_id = ((user.get("alerts") or {}).get("telegram") or {}).get("chatId", "")
    ok, info = telegram.send_message(secrets, chat_id, telegram.format_test_message())
    return {"ok": ok, "info": info}


@scheduler_fn.on_schedule(schedule="every 60 minutes", region="europe-west1")
def hourly_dispatch(event: scheduler_fn.ScheduledEvent) -> None:
    from core import schedule, store, telegram

    for uid, user in store.iter_users():
        try:
            if not schedule.has_enabled_sources(user):
                continue

            result = run_scan(uid, "scheduled")
            jobs = result.get("jobs") or []
            if not jobs or not schedule.telegram_due(user):
                continue

            secrets = store.get_secrets(uid)
            chat_id = (
                ((user.get("alerts") or {}).get("telegram") or {}).get("chatId", "")
            )
            ok, _info = telegram.send_message(
                secrets,
                chat_id,
                telegram.format_digest(jobs),
            )
            if ok:
                store.mark_telegram_sent(uid)
        except Exception as exc:
            print(f"hourly_dispatch failed for {uid}: {exc}")


def validate_apify(secrets: dict[str, object]) -> tuple[bool, str | None]:
    token = str(secrets.get("apifyToken") or "").strip()
    if not token:
        return False, "Apify token is missing."

    try:
        response = requests.get(
            "https://api.apify.com/v2/users/me",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
        if response.status_code == 200:
            return True, None
        return False, f"Apify returned HTTP {response.status_code}."
    except requests.RequestException as exc:
        return False, str(exc)


def validate_bynara(secrets: dict[str, object]) -> tuple[bool, str | None]:
    key = str(secrets.get("bynaraKey") or "").strip()
    if not key:
        return False, "Bynara key is missing."

    base_url = str(secrets.get("bynaraBaseUrl") or "https://router.bynara.id/v1")
    url = base_url.rstrip("/") + "/models"
    try:
        response = requests.get(
            url,
            headers={"Authorization": f"Bearer {key}"},
            timeout=15,
        )
        if response.status_code == 200:
            return True, None
        return False, f"Bynara returned HTTP {response.status_code}."
    except requests.RequestException as exc:
        return False, str(exc)


def structure_cv(
    ai_module: object,
    secrets: dict[str, object],
    user_ai: dict[str, object],
    parsed_text: str,
) -> dict[str, object] | None:
    prompt = (
        "Extract a compact JSON object from this CV. Include keys: headline, "
        "skills, yearsExperience, recentRoles, education, languages, and notes. "
        "Return only JSON.\n\n"
        f"{parsed_text[:12000]}"
    )
    try:
        raw = ai_module.chat(
            secrets,
            str(user_ai.get("model") or "mimo-v2.5-pro-free"),
            [
                {
                    "role": "system",
                    "content": "You extract CV data as valid JSON only.",
                },
                {"role": "user", "content": prompt},
            ],
            max_tokens=900,
        )
        parsed = json.loads(strip_json_fence(raw))
        return parsed if isinstance(parsed, dict) else {"raw": parsed}
    except Exception:
        return None


def require_string(data: dict[str, object], key: str) -> str:
    value = str(data.get(key) or "").strip()
    if not value:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
            f"{key} is required.",
        )
    return value


def raise_auth_error() -> None:
    raise https_fn.HttpsError(
        https_fn.FunctionsErrorCode.UNAUTHENTICATED,
        "Authentication is required.",
    )


def strip_json_fence(value: str) -> str:
    text = value.strip()
    if text.startswith("```"):
        text = text.removeprefix("```json").removeprefix("```").strip()
        text = text.removesuffix("```").strip()
    return text
