from __future__ import annotations

import hashlib
import os
import re
import time
from typing import Any


DEFAULT_CLOUD_NAME = "drabatqab"
DEFAULT_API_KEY = "868595997535573"


def sign_upload(uid: str, file_name: str) -> dict[str, Any]:
    api_secret = os.environ.get("CLOUDINARY_API_SECRET", "").strip()
    if not api_secret:
        raise ValueError("Cloudinary API secret is not configured.")

    cloud_name = os.environ.get("CLOUDINARY_CLOUD_NAME", DEFAULT_CLOUD_NAME).strip()
    api_key = os.environ.get("CLOUDINARY_API_KEY", DEFAULT_API_KEY).strip()
    timestamp = int(time.time())
    public_id = f"{timestamp}-{safe_public_id(file_name)}"
    folder = f"job-radar/cvs/{uid}"
    params = {
        "folder": folder,
        "public_id": public_id,
        "timestamp": timestamp,
    }
    signature = cloudinary_signature(params, api_secret)

    return {
        "cloudName": cloud_name,
        "apiKey": api_key,
        "timestamp": timestamp,
        "folder": folder,
        "publicId": public_id,
        "signature": signature,
        "resourceType": "raw",
    }


def cloudinary_signature(params: dict[str, Any], api_secret: str) -> str:
    serialized = "&".join(
        f"{key}={params[key]}"
        for key in sorted(params)
        if params[key] not in (None, "")
    )
    return hashlib.sha1(f"{serialized}{api_secret}".encode("utf-8")).hexdigest()


def safe_public_id(file_name: str) -> str:
    stem = file_name.rsplit(".", maxsplit=1)[0] if "." in file_name else file_name
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", stem).strip("-")
    return cleaned[:80] or "cv"
