import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "test_adyz.db"
os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH}"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-characters"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    if DB_PATH.exists():
        DB_PATH.unlink()
    with TestClient(app) as test_client:
        yield test_client
    # SQLite может удерживать файл на Windows — файл удалится при следующем запуске тестов.


@pytest.fixture(scope="module")
def tokens(client):
    trainer = client.post(
        "/api/v1/auth/login",
        json={"email": "coach@adyz.app", "password": "adyz2026"},
    ).json()["access_token"]
    registered = client.post(
        "/api/v1/auth/register",
        json={"email": "client@adyz.app", "password": "adyz2026", "full_name": "Test Client"},
    ).json()
    client_user = registered["access_token"]
    client_id = registered["user"]["id"]

    client.post(
        f"/api/v1/trainer/clients/{client_id}/subscription",
        headers=auth(trainer),
        json={"months": 1, "note": "test"},
    )
    client.post(
        f"/api/v1/trainer/clients/{client_id}/assign-plan",
        headers=auth(trainer),
        json={"plan_id": "sheiko-plan", "enabled": True},
    )
    client.put(
        f"/api/v1/trainer/clients/{client_id}/permissions/plans",
        headers=auth(trainer),
        json={"section": "plans", "enabled": True},
    )
    return {"trainer": trainer, "client": client_user, "client_id": client_id}


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_login_and_me(client, tokens):
    response = client.get("/api/v1/me", headers=auth(tokens["client"]))
    assert response.status_code == 200
    assert response.json()["role"] == "client"


def test_role_protection(client, tokens):
    response = client.get("/api/v1/trainer/clients", headers=auth(tokens["client"]))
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "FORBIDDEN"


def test_active_subscription(client, tokens):
    response = client.get("/api/v1/me/access", headers=auth(tokens["client"]))
    assert response.status_code == 200
    assert response.json()["has_access"] is True


def test_preferences_roundtrip(client, tokens):
    payload = {"muscles": ["chest"], "equipment": ["barbell"], "included": ["bench_press"], "excluded": ["pushup"]}
    response = client.put("/api/v1/me/preferences", headers=auth(tokens["client"]), json=payload)
    assert response.status_code == 200
    saved = client.get("/api/v1/me/preferences", headers=auth(tokens["client"])).json()
    assert saved == payload


def test_weight_logs(client, tokens):
    payload = {"id": "test-weight-1", "weight_kg": 89.5, "date": "2026-11-30"}
    assert client.post("/api/v1/workout-logs", headers=auth(tokens["client"]), json={
        "id": "test-log-1", "sets": 3, "reps": "10", "weight_kg": 60, "rir": 2, "date": "2026-11-30",
    }).status_code == 201
    assert client.post("/api/v1/weight-logs", headers=auth(tokens["client"]), json=payload).status_code == 201
    assert payload["id"] in [item["id"] for item in client.get("/api/v1/weight-logs", headers=auth(tokens["client"])).json()]


def test_history(client, tokens):
    items = client.get("/api/v1/me/history", headers=auth(tokens["client"])).json()
    assert isinstance(items, list)
    assert any("test-log-1" in item["id"] for item in items)


def test_program_volume_limit(client, tokens):
    exercise = {
        "name": "Жим грудь", "primary_muscle": "chest", "secondary": {},
        "sets": 12, "reps": "8", "weight_kg": 60, "rir": 2, "rest_seconds": 90, "order_index": 0,
    }
    payload = {
        "id": "test-volume-plan", "title": "Лимит", "goal": "mass", "level": "intermediate",
        "days_per_week": 1, "split_type": "custom",
        "days": [{"name": "День 1", "muscles": ["chest"], "exercises": [exercise, {**exercise, "name": "Отжимания", "order_index": 1}]}],
    }
    response = client.post("/api/v1/programs", headers=auth(tokens["trainer"]), json={**payload, "client_id": tokens["client_id"]})
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "VOLUME_LIMIT"


def test_plan_progress(client, tokens):
    plans = client.get("/api/v1/plans/available", headers=auth(tokens["client"])).json()
    assert any(plan["id"] == "sheiko-plan" for plan in plans)
    before = client.get("/api/v1/plans/sheiko-plan", headers=auth(tokens["client"])).json()
    response = client.post(
        "/api/v1/plans/sheiko-plan/complete-day",
        headers=auth(tokens["client"]),
        json={"day_index": before["current_index"]},
    )
    assert response.status_code == 200
    assert response.json()["current_index"] != before["current_index"]


def test_nutrition_adjustment(client, tokens):
    base = {
        "age": 28, "gender": "male", "height_cm": 182, "weight_kg": 90,
        "activity": "moderate", "workouts_per_week": 4, "avg_steps": 9000,
    }
    cut = client.post(
        "/api/v1/content/nutrition/calculate",
        headers=auth(tokens["client"]),
        json={**base, "goal": "cut", "weight_trend": "stalled"},
    ).json()
    assert cut["adjustment"] == -150

    maintain = client.post(
        "/api/v1/content/nutrition/calculate",
        headers=auth(tokens["client"]),
        json={**base, "goal": "maintain", "weight_trend": "stalled"},
    ).json()
    assert maintain["adjustment"] == 0
    assert "хорошо" in maintain["adjustment_reason"]

    gain = client.post(
        "/api/v1/content/nutrition/calculate",
        headers=auth(tokens["client"]),
        json={**base, "goal": "gain", "weight_trend": "stalled"},
    ).json()
    assert gain["adjustment"] == 150
