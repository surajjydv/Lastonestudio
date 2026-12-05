import json
import os
import sys
from unittest.mock import AsyncMock, patch
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app

client = TestClient(app)
SERVICE_TOKEN = "test-service-token-long-enough"


def auth_headers() -> dict[str, str]:
    return {"x-service-token": SERVICE_TOKEN}


def test_health_is_public() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "ai-fastapi"}


def test_ai_endpoints_require_internal_service_token() -> None:
    with patch.dict(os.environ, {"AI_SERVICE_TOKEN": SERVICE_TOKEN}):
        response = client.post(
            "/v1/tutor",
            json={"question": "How do I plan a short film?"},
        )
    assert response.status_code == 401


def test_missing_provider_configuration_returns_service_unavailable(monkeypatch) -> None:
    monkeypatch.setenv("AI_SERVICE_TOKEN", SERVICE_TOKEN)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with TestClient(app) as test_client:
        response = test_client.post(
            "/v1/tutor",
            headers=auth_headers(),
            json={"question": "How do I plan a short film?"},
        )
    assert response.status_code == 503


def test_tutor_returns_provider_response() -> None:
    with (
        patch.dict(os.environ, {"AI_SERVICE_TOKEN": SERVICE_TOKEN}),
        patch("app.complete", new=AsyncMock(return_value="Start with a clear story goal.")),
    ):
        response = client.post(
            "/v1/tutor",
            headers=auth_headers(),
            json={"question": "How do I plan a short film?"},
        )
    assert response.status_code == 200
    assert response.json() == {"answer": "Start with a clear story goal."}


def test_curriculum_draft_validates_provider_output_and_requested_counts() -> None:
    result = {
        "title": "Short Film Basics",
        "learning_outcomes": ["Plan a short film"],
        "chapters": [
            {
                "title": "Story planning",
                "summary": "Develop a focused story idea for a short film.",
                "duration": "20 min",
                "quiz": [
                    {
                        "question": "What should a short film idea establish?",
                        "options": ["A clear story goal", "A large cast"],
                        "correct_index": 0,
                        "explanation": "A clear goal makes a short story easier to shape.",
                    },
                    {
                        "question": "What helps keep a short film focused?",
                        "options": ["One central conflict", "Many unrelated scenes"],
                        "correct_index": 0,
                        "explanation": "A central conflict keeps limited runtime purposeful.",
                    },
                ],
            }
        ],
    }
    with (
        patch.dict(os.environ, {"AI_SERVICE_TOKEN": SERVICE_TOKEN}),
        patch("app.complete", new=AsyncMock(return_value=json.dumps(result))),
    ):
        response = client.post(
            "/v1/curriculum/draft",
            headers=auth_headers(),
            json={
                "topic": "Short film basics",
                "audience": "New filmmakers",
                "chapter_count": 1,
                "questions_per_chapter": 2,
            },
        )
    assert response.status_code == 200
    assert response.json()["chapters"][0]["quiz"][0]["correct_index"] == 0


def test_invalid_quiz_answer_from_provider_is_rejected() -> None:
    result = {
        "title": "Short Film Basics",
        "learning_outcomes": ["Plan a short film"],
        "chapters": [
            {
                "title": "Story planning",
                "summary": "Develop a focused story idea for a short film.",
                "duration": "20 min",
                "quiz": [
                    {
                        "question": "What should a short film idea establish?",
                        "options": ["A clear story goal", "A large cast"],
                        "correct_index": 5,
                        "explanation": "A clear goal makes a short story easier to shape.",
                    },
                    {
                        "question": "What helps keep a short film focused?",
                        "options": ["One central conflict", "Many unrelated scenes"],
                        "correct_index": 0,
                        "explanation": "A central conflict keeps limited runtime purposeful.",
                    },
                ],
            }
        ],
    }
    with (
        patch.dict(os.environ, {"AI_SERVICE_TOKEN": SERVICE_TOKEN}),
        patch("app.complete", new=AsyncMock(return_value=json.dumps(result))),
    ):
        response = client.post(
            "/v1/curriculum/draft",
            headers=auth_headers(),
            json={
                "topic": "Short film basics",
                "audience": "New filmmakers",
                "chapter_count": 1,
                "questions_per_chapter": 2,
            },
        )
    assert response.status_code == 502
