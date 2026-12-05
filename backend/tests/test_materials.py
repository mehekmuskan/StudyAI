"""
Tests for Study Material Management (/api/materials): PDF, DOCX, TXT uploads & CRUD.
"""
import io
import os
import sys
from unittest.mock import MagicMock, patch

from docx import Document
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import create_app
from services import firestore_client


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDYAI_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    firestore_client.reset_firestore_cache()

    flask_app = create_app()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_create_list_get_and_delete_json_material(client):
    create_resp = client.post(
        "/api/materials",
        json={
            "title": "Thermodynamics Lecture 1",
            "subject": "Physics",
            "content": "The first law of thermodynamics states that energy cannot be created or destroyed.",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.get_json()["data"]
    mat_id = created["material_id"]
    assert created["title"] == "Thermodynamics Lecture 1"
    assert created["subject"] == "Physics"
    assert created["source_type"] == "text"
    assert created["chunk_count"] >= 1

    list_resp = client.get("/api/materials")
    assert list_resp.status_code == 200
    assert len(list_resp.get_json()["data"]["materials"]) == 1

    get_resp = client.get(f"/api/materials/{mat_id}")
    assert get_resp.status_code == 200
    assert get_resp.get_json()["data"]["material_id"] == mat_id

    del_resp = client.delete(f"/api/materials/{mat_id}")
    assert del_resp.status_code == 200
    assert del_resp.get_json()["data"]["deleted"] is True

    get_after = client.get(f"/api/materials/{mat_id}")
    assert get_after.status_code == 404


def test_upload_txt_material(client):
    txt_bytes = b"Newton's second law states that force equals mass times acceleration (F = ma)."
    resp = client.post(
        "/api/materials",
        data={
            "title": "Newton Laws",
            "subject": "Physics",
            "file": (io.BytesIO(txt_bytes), "newton.txt"),
        },
        content_type="multipart/form-data",
    )
    assert resp.status_code == 201
    data = resp.get_json()["data"]
    assert data["source_type"] == "txt"
    assert "F = ma" in data["content"]


def test_upload_docx_material(client):
    doc = Document()
    doc.add_paragraph("DNA replication is semi-conservative and uses DNA polymerase.")
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)

    resp = client.post(
        "/api/materials",
        data={
            "subject": "Genetics",
            "file": (buf, "genetics_notes.docx"),
        },
        content_type="multipart/form-data",
    )
    assert resp.status_code == 201
    data = resp.get_json()["data"]
    assert data["source_type"] == "docx"
    assert data["title"] == "genetics_notes"
    assert "semi-conservative" in data["content"]


def test_upload_pdf_material(client):
    mock_page = MagicMock()
    mock_page.extract_text.return_value = (
        "Mitosis produces two genetically identical daughter cells through prophase, metaphase, anaphase, and telophase."
    )
    mock_reader = MagicMock()
    mock_reader.pages = [mock_page]

    with patch("features.materials.parser.PdfReader", return_value=mock_reader):
        resp = client.post(
            "/api/materials",
            data={
                "title": "Cell Cycle PDF",
                "subject": "Biology",
                "file": (io.BytesIO(b"%PDF-1.4 mock binary content"), "cell_cycle.pdf"),
            },
            content_type="multipart/form-data",
        )

    assert resp.status_code == 201
    data = resp.get_json()["data"]
    assert data["source_type"] == "pdf"
    assert "prophase, metaphase" in data["content"]


def test_upload_validation_errors(client):
    bad_ext = client.post(
        "/api/materials",
        data={"file": (io.BytesIO(b"binary"), "malware.exe")},
        content_type="multipart/form-data",
    )
    assert bad_ext.status_code == 422
    assert bad_ext.get_json()["error"]["code"] == "VALIDATION_ERROR"

    empty_file = client.post(
        "/api/materials",
        data={"file": (io.BytesIO(b""), "empty.txt")},
        content_type="multipart/form-data",
    )
    assert empty_file.status_code == 422
    assert empty_file.get_json()["error"]["code"] == "VALIDATION_ERROR"

    missing_file = client.post(
        "/api/materials",
        data={"title": "No File"},
        content_type="multipart/form-data",
    )
    assert missing_file.status_code == 422
    assert missing_file.get_json()["error"]["code"] == "MISSING_FIELDS"


def test_upload_sanitizes_filename_extracts_docx_tables_and_enforces_size_limit(client):
    # Path traversal prefix stripped from filename
    txt_bytes = b"Thermodynamic entropy measures disorder within a closed physical system."
    sanitized = client.post(
        "/api/materials",
        data={"file": (io.BytesIO(txt_bytes), "../../secrets/entropy_notes.txt")},
        content_type="multipart/form-data",
    )
    assert sanitized.status_code == 201
    assert sanitized.get_json()["data"]["filename"] == "entropy_notes.txt"
    assert sanitized.get_json()["data"]["title"] == "entropy_notes"

    # DOCX table-only notes extracted cleanly
    doc = Document()
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Mitochondria"
    table.rows[0].cells[1].text = "Generates cellular ATP via oxidative phosphorylation."
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    docx_resp = client.post(
        "/api/materials",
        data={"title": "Organelle Table", "file": (buf, "organelles.docx")},
        content_type="multipart/form-data",
    )
    assert docx_resp.status_code == 201
    assert "Mitochondria | Generates cellular ATP" in docx_resp.get_json()["data"]["content"]

    # Over-6MB upload rejected with JSON 413 envelope
    oversized = client.post(
        "/api/materials",
        data={"file": (io.BytesIO(b"a" * (6 * 1024 * 1024 + 1024)), "huge.txt")},
        content_type="multipart/form-data",
    )
    assert oversized.status_code == 413
    assert oversized.get_json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
