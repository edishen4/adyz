"""Generate and analyze base training splits used as starter plans.

Run from repo root:
    python backend/scripts/build_base_plans.py
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.builder_catalog import EXERCISES  # noqa: E402
from app.volume import analyze  # noqa: E402

OUT = ROOT / "backend" / "data" / "base_plans.json"
CATALOG = {item["id"]: item for item in EXERCISES}


def ex(exercise_id, sets, reps, order):
    item = CATALOG[exercise_id]
    return {
        "id": exercise_id,
        "catalog_id": exercise_id,
        "name": item["name"],
        "primary_muscle": item["primary_muscle"],
        "secondary": item["secondary"],
        "sets_count": sets,
        "reps": reps,
        "rest": item["default_rest"],
        "order": order,
    }


def day(name, exercises):
    return {"name": name, "exercises": exercises}


PLANS = [
    {
        "id": "base-upper-lower",
        "title": "Upper / Lower",
        "source": "Базовый план",
        "description": "4 тренировки в неделю: верх и низ тела чередуются.",
        "days": [
            day("Пн — Верх A", [ex("bench_press", 4, "6–10", 0), ex("barbell_row", 4, "8–12", 1), ex("ohp", 3, "8–12", 2), ex("face_pull", 3, "15–20", 3), ex("bicep_curl", 3, "12–15", 4)]),
            day("Вт — Низ A", [ex("squat", 4, "8–12", 0), ex("romanian_deadlift", 3, "10–12", 1), ex("leg_press", 3, "12–15", 2), ex("calf_raise", 4, "15–25", 3), ex("plank", 3, "45 сек", 4)]),
            day("Чт — Верх B", [ex("incline_db_press", 3, "8–12", 0), ex("lat_pulldown", 3, "10–15", 1), ex("seated_row", 3, "10–15", 2), ex("lateral_raise", 3, "12–20", 3), ex("tricep_pushdown", 3, "12–15", 4)]),
            day("Пт — Низ B", [ex("deadlift", 3, "5–8", 0), ex("lunge", 3, "10 на ногу", 1), ex("leg_curl", 3, "12–15", 2), ex("hip_thrust", 3, "10–15", 3), ex("hanging_leg_raise", 3, "10–15", 4)]),
        ],
    },
    {
        "id": "base-full-body",
        "title": "Full Body",
        "source": "Базовый план",
        "description": "3 тренировки в неделю на всё тело — идеально для новичков.",
        "days": [
            day("Пн — Всё тело A", [ex("squat", 3, "8–12", 0), ex("bench_press", 3, "6–10", 1), ex("barbell_row", 3, "8–12", 2), ex("pushup", 3, "12–20", 3), ex("plank", 3, "45 сек", 4)]),
            day("Ср — Всё тело B", [ex("deadlift", 3, "5–8", 0), ex("ohp", 3, "8–12", 1), ex("lat_pulldown", 3, "10–15", 2), ex("bicep_curl", 3, "12–15", 3), ex("cable_crunch", 3, "12–20", 4)]),
            day("Пт — Всё тело C", [ex("goblet_squat", 3, "10–15", 0), ex("incline_db_press", 3, "8–12", 1), ex("seated_row", 3, "10–15", 2), ex("tricep_pushdown", 3, "12–15", 3), ex("hanging_leg_raise", 3, "10–15", 4)]),
        ],
    },
    {
        "id": "base-ppl",
        "title": "Push / Pull / Legs",
        "source": "Базовый план",
        "description": "3–6 тренировок: толкающие, тянущие мышцы и ноги.",
        "days": [
            day("Пн — Push", [ex("bench_press", 4, "6–10", 0), ex("ohp", 3, "8–12", 1), ex("lateral_raise", 3, "12–20", 2), ex("tricep_pushdown", 3, "12–15", 3)]),
            day("Вт — Pull", [ex("pullup", 4, "6–12", 0), ex("barbell_row", 4, "8–12", 1), ex("face_pull", 3, "15–20", 2), ex("bicep_curl", 3, "12–15", 3)]),
            day("Ср — Legs", [ex("squat", 4, "8–12", 0), ex("romanian_deadlift", 3, "10–12", 1), ex("leg_press", 3, "12–15", 2), ex("calf_raise", 4, "15–25", 3)]),
            day("Чт — Push", [ex("incline_db_press", 4, "8–12", 0), ex("lateral_raise", 3, "12–20", 1), ex("skullcrusher", 3, "10–12", 2), ex("pushup", 3, "12–20", 3)]),
            day("Пт — Pull", [ex("lat_pulldown", 4, "10–15", 0), ex("seated_row", 4, "10–15", 1), ex("rear_delt_fly", 3, "12–20", 2), ex("bicep_curl", 3, "12–15", 3)]),
            day("Сб — Legs", [ex("deadlift", 3, "5–8", 0), ex("lunge", 3, "10 на ногу", 1), ex("leg_curl", 3, "12–15", 2), ex("calf_raise", 4, "15–25", 3)]),
        ],
    },
    {
        "id": "base-full-body-ab",
        "title": "Full Body A / B",
        "source": "Базовый план",
        "description": "Чередование двух тренировок; следующая неделя начинается с B.",
        "days": [
            day("Пн — A", [ex("squat", 3, "8–12", 0), ex("bench_press", 3, "6–10", 1), ex("barbell_row", 3, "8–12", 2), ex("plank", 3, "45 сек", 3)]),
            day("Ср — B", [ex("deadlift", 2, "5–8", 0), ex("ohp", 2, "8–12", 1), ex("lat_pulldown", 3, "10–15", 2), ex("cable_crunch", 3, "12–20", 3)]),
            day("Пт — A", [ex("squat", 3, "8–12", 0), ex("bench_press", 3, "6–10", 1), ex("barbell_row", 3, "8–12", 2), ex("plank", 3, "45 сек", 3)]),
            day("Вт — B", [ex("deadlift", 2, "5–8", 0), ex("ohp", 2, "8–12", 1), ex("lat_pulldown", 3, "10–15", 2), ex("cable_crunch", 3, "12–20", 3)]),
            day("Чт — A", [ex("squat", 3, "8–12", 0), ex("bench_press", 3, "6–10", 1), ex("barbell_row", 3, "8–12", 2), ex("plank", 3, "45 сек", 3)]),
            day("Сб — B", [ex("deadlift", 2, "5–8", 0), ex("ohp", 2, "8–12", 1), ex("lat_pulldown", 3, "10–15", 2), ex("cable_crunch", 3, "12–20", 3)]),
        ],
    },
    {
        "id": "base-bro-split",
        "title": "Bro Split",
        "source": "Базовый план",
        "description": "5 тренировок: одна крупная группа мышц в день.",
        "days": [
            day("Пн — Грудь", [ex("bench_press", 4, "6–10", 0), ex("incline_db_press", 3, "8–12", 1), ex("pushup", 3, "12–20", 2)]),
            day("Вт — Спина", [ex("pullup", 4, "6–12", 0), ex("barbell_row", 4, "8–12", 1), ex("seated_row", 3, "10–15", 2)]),
            day("Ср — Плечи", [ex("ohp", 4, "8–12", 0), ex("lateral_raise", 3, "12–20", 1), ex("face_pull", 3, "15–20", 2), ex("rear_delt_fly", 3, "12–20", 3)]),
            day("Чт — Ноги", [ex("squat", 4, "8–12", 0), ex("romanian_deadlift", 3, "10–12", 1), ex("leg_press", 3, "12–15", 2), ex("calf_raise", 4, "15–25", 3)]),
            day("Пт — Руки", [ex("bicep_curl", 4, "12–15", 0), ex("tricep_pushdown", 4, "12–15", 1), ex("skullcrusher", 3, "10–12", 2), ex("hanging_leg_raise", 3, "10–15", 3)]),
        ],
    },
]


def analysis_view(plan):
    return {
        "days": [
            {"day_index": index, "name": d["name"], "exercises": [
                {"sets": item["sets_count"], "primary_muscle": item["primary_muscle"], "secondary": item["secondary"]}
                for item in d["exercises"]
            ]}
            for index, d in enumerate(plan["days"])
        ]
    }


def payload_view(plan):
    result = {key: value for key, value in plan.items() if key != "days"}
    result["days"] = [
        {
            "name": d["name"],
            "muscles": sorted({item["primary_muscle"] for item in d["exercises"]}),
            "exercises": [
                {
                    "id": item["id"],
                    "catalog_id": item["catalog_id"],
                    "name": item["name"],
                    "max_key": None,
                    "sets": [{
                        "percent": None,
                        "reps": item["reps"],
                        "sets": str(item["sets_count"]),
                        "weight": None,
                    }],
                    "primary_muscle": item["primary_muscle"],
                    "secondary": item["secondary"],
                    "rest": item["rest"],
                }
                for item in d["exercises"]
            ],
        }
        for d in plan["days"]
    ]
    return result


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    result = []
    for plan in PLANS:
        issues = analyze(analysis_view(plan))
        result.append(payload_view(plan))
        print(f"{plan['title']}: {len(plan['days'])} дней, замечаний: {len(issues)}")
        for issue in issues[:4]:
            print("  -", issue["message"])

    OUT.write_text(json.dumps({"name": "Базовые планы", "programs": result}, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
