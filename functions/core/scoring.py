import re
import time
from typing import Any

JobDict = dict[str, Any]

GULF = [
    "uae",
    "u.a.e",
    "united arab",
    "dubai",
    "abu dhabi",
    "saudi",
    "ksa",
    "riyadh",
    "jeddah",
    "qatar",
    "doha",
    "kuwait",
    "bahrain",
    "oman",
    "gulf",
    "gcc",
]
EGYPT = ["egypt", "cairo", "giza", "alexandria", "obour", "october"]
REMOTE_WORDS = [
    "remote",
    "work from home",
    "wfh",
    "anywhere",
    "worldwide",
    "distributed",
]
HYBRID_WORDS = ["hybrid"]
SENIOR = ["senior", "lead", "principal", "staff", "sr."]
JUNIOR = ["junior", "intern", "trainee", "graduate", "apprentice"]
FE = ["frontend", "front-end", "front end"]
JAVA_RE = re.compile(r"\bjava\b", re.I)
OTHER_STACK = [
    "react",
    "vue",
    "svelte",
    "node",
    "nodejs",
    "node.js",
    "next.js",
    "nextjs",
    "nuxt",
    "python",
    "php",
    "ruby",
    "golang",
    "django",
    "rails",
    ".net",
    "java",
]


def criteria(user: dict[str, Any]) -> dict[str, Any]:
    return user.get("profile", {})


def text_of(job: JobDict) -> str:
    return (
        f"{job.get('title', '')} {job.get('location', '')} "
        f"{' '.join(job.get('tags') or [])} {job.get('description', '')}"
    ).lower()


def is_remote(job: JobDict) -> bool:
    if job.get("remote") is True:
        return True
    return any(word in text_of(job) for word in REMOTE_WORDS)


def is_hybrid(job: JobDict) -> bool:
    return any(word in text_of(job) for word in HYBRID_WORDS)


def region(job: JobDict) -> str | None:
    location = str(job.get("location") or "").lower()
    if any(word in location for word in GULF):
        return "gulf"
    if any(word in location for word in EGYPT):
        return "egypt"
    return None


def passes_workstyle(job: JobDict, user: dict[str, Any]) -> bool:
    work_style = criteria(user).get("workStyle", {})
    if is_remote(job) and work_style.get("remote"):
        return True
    return bool(
        is_hybrid(job)
        and work_style.get("hybridEgypt")
        and region(job) == "egypt"
    )


def is_backend_primary(title: str, user: dict[str, Any]) -> bool:
    text = title.lower()
    excluded_stacks = criteria(user).get("excludeStacks", [])
    if any(stack in text for stack in excluded_stacks):
        return True
    return bool(JAVA_RE.search(text))


def relevant(job: JobDict, user: dict[str, Any]) -> bool:
    title = str(job.get("title") or "").lower()
    tags = " ".join(job.get("tags") or []).lower()
    description = str(job.get("description") or "").lower()
    profile = criteria(user)

    if any(term in title for term in profile.get("excludeTerms", [])):
        return False
    if is_backend_primary(str(job.get("title") or ""), user):
        return False

    must_have = profile.get("mustHaveAny", ["angular"])
    if any(term in title or term in tags for term in must_have):
        return True
    return bool(
        any(term in description for term in must_have)
        and any(frontend_word in title for frontend_word in FE)
    )


def fresh(job: JobDict, user: dict[str, Any]) -> bool:
    posted = job.get("posted")
    if posted is None:
        return True
    max_age_days = criteria(user).get("maxAgeDays", 2)
    return float(posted) >= time.time() - int(max_age_days) * 86400


def score(job: JobDict, user: dict[str, Any]) -> tuple[int, list[str], dict[str, Any]]:
    text = text_of(job)
    title = str(job.get("title") or "").lower()
    total = 0
    matched: list[str] = []
    breakdown: dict[str, Any] = {
        "skillHits": matched,
        "skillPoints": 0,
        "angularTitleBonus": 0,
        "angularBodyBonus": 0,
        "cleanAngularTitleBonus": 0,
        "frontendTitleBonus": 0,
        "seniorityBonus": 0,
        "juniorPenalty": 0,
        "remoteBonus": 0,
    }

    for skill in criteria(user).get("skills", []):
        if str(skill).lower() in text:
            matched.append(str(skill))
            total += 6
            breakdown["skillPoints"] += 6

    if "angular" in title:
        total += 25
        breakdown["angularTitleBonus"] = 25
    elif "angular" in text:
        total += 10
        breakdown["angularBodyBonus"] = 10

    if "angular" in title and not any(stack in title for stack in OTHER_STACK):
        total += 20
        breakdown["cleanAngularTitleBonus"] = 20

    if any(frontend_word in title for frontend_word in FE):
        total += 12
        breakdown["frontendTitleBonus"] = 12

    if any(seniority in title for seniority in SENIOR):
        total += 15
        breakdown["seniorityBonus"] = 15
    elif "mid" in title:
        total += 5
        breakdown["seniorityBonus"] = 5

    if any(junior in title for junior in JUNIOR):
        total -= 20
        breakdown["juniorPenalty"] = -20

    if is_remote(job):
        total += 8
        breakdown["remoteBonus"] = 8

    return max(0, min(100, total)), matched, breakdown


def pick_cv(job: JobDict) -> str:
    return {"gulf": "Gulf", "egypt": "Egypt"}.get(region(job) or "", "International")


def market_of(job: JobDict) -> str:
    return region(job) or "remote/intl"


def remote_label(job: JobDict) -> str:
    if is_remote(job):
        return "remote"
    if is_hybrid(job):
        return "hybrid"
    return ""


def pitch(job: JobDict, matched: list[str], cv: str) -> str:
    top = ", ".join(matched[:5]) if matched else "your Angular / front-end stack"
    return f"Matches {top}. Recommended CV: {cv}."


def enrich(job: JobDict, user: dict[str, Any]) -> JobDict:
    scored, matched, score_breakdown = score(job, user)
    cv = pick_cv(job)
    return {
        **job,
        "score": scored,
        "scoreBreakdown": score_breakdown,
        "cv": cv,
        "matched": matched,
        "market": market_of(job),
        "remote": remote_label(job),
        "pitch": pitch(job, matched, cv),
    }
