"""
Document text extraction and normalization for PDF, DOCX, TXT, and Markdown uploads.
"""
import io
import os
import re

from docx import Document
from pypdf import PdfReader

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


class MaterialParseError(Exception):
    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def normalize_text(raw: str) -> str:
    """Clean excessive whitespace and control characters while keeping paragraph breaks."""
    cleaned = raw.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", cleaned)
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def chunk_text(text: str, chunk_size: int = 2500, overlap: int = 200) -> list[str]:
    """Split long study text into overlapping character chunks for LLM context safety."""
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    chunks: list[str] = []
    start = 0
    step = max(1, chunk_size - overlap)
    while start < len(text):
        chunks.append(text[start : start + chunk_size])
        if start + chunk_size >= len(text):
            break
        start += step
    return chunks


def extract_text_from_file(filename: str, file_bytes: bytes) -> tuple[str, str]:
    """
    Validate file extension and size, then extract normalized plain text.
    Returns (extracted_text, file_type).
    """
    if not filename:
        raise MaterialParseError("VALIDATION_ERROR", "Uploaded file must have a filename.")

    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise MaterialParseError(
            "VALIDATION_ERROR",
            "Unsupported file type. Allowed extensions: .pdf, .docx, .txt, .md.",
        )

    if not file_bytes:
        raise MaterialParseError("VALIDATION_ERROR", "Uploaded file is empty.")
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise MaterialParseError(
            "VALIDATION_ERROR",
            f"Uploaded file exceeds maximum allowed size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    try:
        if ext == ".pdf":
            reader = PdfReader(io.BytesIO(file_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            extracted = normalize_text("\n\n".join(pages))
        elif ext == ".docx":
            doc = Document(io.BytesIO(file_bytes))
            segments = [p.text for p in doc.paragraphs if p.text and p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    row_cells = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
                    if row_cells:
                        segments.append(" | ".join(row_cells))
            extracted = normalize_text("\n\n".join(segments))
        else:
            try:
                decoded = file_bytes.decode("utf-8")
            except UnicodeDecodeError:
                decoded = file_bytes.decode("latin-1")
            extracted = normalize_text(decoded)
    except MaterialParseError:
        raise
    except Exception as exc:
        raise MaterialParseError(
            "VALIDATION_ERROR",
            f"Unable to extract text from {ext} file: {type(exc).__name__}.",
        )

    if len(extracted) < 20:
        raise MaterialParseError(
            "VALIDATION_ERROR",
            "Extracted study material text must contain at least 20 characters.",
        )

    return extracted, ext.lstrip(".")
