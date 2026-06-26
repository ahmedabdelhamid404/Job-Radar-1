import html
import time
from typing import Any

import requests

APP_URL = "https://job-radar-43817.web.app"


def send_message(
    secrets: dict[str, Any],
    chat_id: str,
    text: str,
) -> tuple[bool, str]:
    token = str(secrets.get("telegramBotToken") or "").strip()
    chat_id = str(chat_id or "").strip()
    if not token or not chat_id:
        return False, "Telegram bot token or chat ID is missing."

    try:
        response = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            data={
                "chat_id": chat_id,
                "text": text[:3900],
                "parse_mode": "HTML",
                "disable_web_page_preview": True,
            },
            timeout=15,
        )
        if response.ok:
            return True, "ok"
        return False, response.text[:200]
    except requests.RequestException as exc:
        return False, str(exc)


def format_test_message() -> str:
    return "<b>Job Radar connected</b>\nTelegram alerts are ready."


def format_digest(jobs: list[dict[str, Any]], app_url: str = APP_URL) -> str:
    count = len(jobs)
    title = f"{count} new job match{'es' if count != 1 else ''}"
    lines = [f"<b>{html.escape(title)}</b>", ""]

    for index, job in enumerate(jobs[:20], 1):
        job_title = html.escape(str(job.get("title") or "Untitled role"))
        company = html.escape(str(job.get("company") or "Unknown company"))
        cv = html.escape(str(job.get("cv") or ""))
        market = html.escape(str(job.get("market") or ""))
        score = html.escape(str(job.get("score") or 0))
        posted = format_age(job.get("posted"))
        url = str(job.get("url") or "")

        heading = (
            f'<a href="{html.escape(url, quote=True)}"><b>{job_title}</b></a>'
            if url
            else f"<b>{job_title}</b>"
        )
        meta = f"{company} | {score}% | {cv} CV | {market}"
        if posted:
            meta += f" | {posted}"

        lines.append(f"{index}. {heading}")
        lines.append(f"   {meta}")

    if count > 20:
        lines.append(f"\n+{count - 20} more in the dashboard")
    lines.append(f'\n<a href="{html.escape(app_url, quote=True)}">Open dashboard</a>')
    return "\n".join(lines)


def format_age(posted: Any) -> str:
    if not posted:
        return ""

    try:
        delta = max(0, time.time() - float(posted))
    except (TypeError, ValueError):
        return ""

    if delta < 3600:
        return f"{int(delta // 60)}m"
    if delta < 86400:
        return f"{int(delta // 3600)}h"
    return f"{int(delta // 86400)}d"
