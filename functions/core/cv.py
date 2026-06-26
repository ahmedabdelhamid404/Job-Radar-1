from __future__ import annotations

from io import BytesIO
from typing import Any

from docx import Document
from firebase_admin import storage
from pypdf import PdfReader
import requests

MAX_CV_CHARS = 20_000


def extract_text_for_user(user: dict[str, Any]) -> tuple[str, str]:
    cv = user.get("cv", {})
    storage_path = str(cv.get("storagePath") or "").strip()
    file_name = str(cv.get("fileName") or storage_path).strip()
    cloudinary = cv.get("cloudinary") or {}
    cloudinary_url = str(cloudinary.get("secureUrl") or "").strip()

    if cloudinary_url:
        data = download_cloudinary_cv(cloudinary_url)
        source = cloudinary_url
    elif storage_path:
        blob = storage.bucket().blob(storage_path)
        data = blob.download_as_bytes()
        source = storage_path
    else:
        raise ValueError("Upload a CV before parsing.")

    suffix = file_name.lower().rsplit(".", maxsplit=1)[-1] if "." in file_name else ""

    if suffix == "pdf":
        text = extract_pdf(data)
    elif suffix == "docx":
        text = extract_docx(data)
    elif suffix in {"txt", "md"}:
        text = data.decode("utf-8", errors="replace")
    else:
        raise ValueError("Supported CV formats are PDF, DOCX, TXT, and MD.")

    return normalize_text(text), source


def download_cloudinary_cv(url: str) -> bytes:
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    return response.content


def extract_pdf(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n\n".join(pages)


def extract_docx(data: bytes) -> str:
    document = Document(BytesIO(data))
    return "\n".join(paragraph.text for paragraph in document.paragraphs)


def normalize_text(text: str) -> str:
    lines = [line.strip() for line in text.replace("\r\n", "\n").split("\n")]
    compact = "\n".join(line for line in lines if line)
    return compact[:MAX_CV_CHARS]
