EXERCISES = [
    {"id": "pushup", "name": "Отжимания", "muscles": ["chest", "arms", "core"], "equipment": "bodyweight", "technique": "Ладони на ширине плеч, тело прямое. Опускайтесь до параллели рук с полом.", "sets": 3, "reps": "12–20", "rest": 60},
    {"id": "dumbbell-press", "name": "Жим гантелей лёжа", "muscles": ["chest", "arms", "shoulders"], "equipment": "dumbbells", "technique": "Лёжа на скамье, опускайте гантели под контролем и выжимайте вверх.", "sets": 4, "reps": "8–12", "rest": 90},
    {"id": "bench-press", "name": "Жим штанги лёжа", "muscles": ["chest", "arms", "shoulders"], "equipment": "barbell", "technique": "Лопатки сведены, штанга над грудью. Опускайте и выжимайте без рывков.", "sets": 4, "reps": "6–10", "rest": 120},
    {"id": "pullup", "name": "Подтягивания", "muscles": ["back", "arms", "core"], "equipment": "bodyweight", "technique": "Тянитесь грудью к перекладине, сводя лопатки.", "sets": 3, "reps": "6–12", "rest": 90},
    {"id": "dumbbell-row", "name": "Тяга гантели в наклоне", "muscles": ["back", "arms"], "equipment": "dumbbells", "technique": "Спина прямая, тяните гантель к поясу.", "sets": 3, "reps": "10–12", "rest": 75},
    {"id": "deadlift", "name": "Становая тяга", "muscles": ["back", "glutes", "legs"], "equipment": "barbell", "technique": "Поднимайте за счёт ног и таза, не округляя поясницу.", "sets": 4, "reps": "5–8", "rest": 150},
    {"id": "overhead-press", "name": "Жим гантелей стоя", "muscles": ["shoulders", "arms", "core"], "equipment": "dumbbells", "technique": "Выжимайте гантели вверх дугой, корпус вертикальный.", "sets": 3, "reps": "8–12", "rest": 90},
    {"id": "squat", "name": "Приседания", "muscles": ["legs", "glutes", "core"], "equipment": "bodyweight", "technique": "Садитесь назад-вниз, колени в направлении носков.", "sets": 4, "reps": "15–20", "rest": 75},
    {"id": "goblet-squat", "name": "Приседания с гирей", "muscles": ["legs", "glutes", "core"], "equipment": "kettlebell", "technique": "Гиря у груди, приседайте до параллели.", "sets": 3, "reps": "10–15", "rest": 90},
    {"id": "leg-press", "name": "Жим ногами", "muscles": ["legs", "glutes"], "equipment": "machine", "technique": "Стопы на платформе, выпрямляйте ноги без резкости.", "sets": 4, "reps": "10–15", "rest": 120},
    {"id": "plank", "name": "Планка", "muscles": ["core", "shoulders"], "equipment": "bodyweight", "technique": "Тело прямой линией, напрягите пресс и ягодицы.", "sets": 3, "reps": "30–60 сек", "rest": 60},
    {"id": "kettlebell-swing", "name": "Мах гирей", "muscles": ["glutes", "back", "core"], "equipment": "kettlebell", "technique": "Выпрямитесь через тазобедренные суставы, гиря до уровня груди.", "sets": 4, "reps": "15–20", "rest": 75},
]

MUSCLE_NAMES = {
    "chest": "Грудь", "back": "Спина", "shoulders": "Плечи", "arms": "Руки",
    "legs": "Ноги", "glutes": "Ягодицы", "core": "Кор", "cardio": "Кардио",
}

EQUIPMENT_NAMES = {
    "bodyweight": "Без оборудования", "dumbbells": "Гантели", "barbell": "Штанга",
    "machine": "Тренажёры", "band": "Резинка", "kettlebell": "Гиря",
}


def generate_program(preferences: dict) -> dict | None:
    muscles = preferences.get("muscles", [])
    equipment = preferences.get("equipment", [])
    included = preferences.get("included", [])
    excluded = preferences.get("excluded", [])
    if not muscles or not equipment:
        return None

    available = [
        e for e in EXERCISES
        if e["id"] not in excluded
        and e["equipment"] in equipment
        and any(m in muscles for m in e["muscles"])
    ]
    if not available:
        return None

    def score(e):
        return (10 if e["id"] in included else 0) + sum(2 for m in e["muscles"] if m in muscles) + (2 if e["muscles"][0] in muscles else 0)

    picked = []
    for muscle in muscles:
        options = sorted(
            [e for e in available if muscle in e["muscles"] and e not in picked],
            key=score,
            reverse=True,
        )
        if options:
            picked.append(options[0])
    for e in sorted([e for e in available if e not in picked], key=score, reverse=True):
        if len(picked) >= min(8, max(4, len(muscles) + 2)):
            break
        picked.append(e)

    return {
        "title": "Программа: " + ", ".join(MUSCLE_NAMES.get(m, m) for m in muscles),
        "exercises": [
            {
                **e,
                "muscles": [MUSCLE_NAMES.get(m, m) for m in e["muscles"][:3]],
                "equipment": EQUIPMENT_NAMES.get(e["equipment"], e["equipment"]),
            }
            for e in picked
        ],
    }


def calculate(
    age: int,
    gender: str,
    height_cm: int,
    weight_kg: float,
    goal: str,
    workouts_per_week: int = 3,
    avg_steps: int = 7000,
    workout_minutes: int = 60,
    workout_type: str = "mixed",
    intensity: str = "medium",
    weight_trend: str = "stalled",
) -> dict:
    if age < 18:
        return {
            "eligible": False,
            "reason": "minor",
            "message": "Индивидуальные цели по калориям и БЖУ для несовершеннолетних не рассчитываются.",
            "recommendation": "Обратитесь к квалифицированному специалисту: врачу или диетологу.",
        }
    from .activity import calculate_kfa

    activity_info = calculate_kfa(
        avg_steps=avg_steps,
        workouts_per_week=workouts_per_week,
        workout_minutes=workout_minutes,
        workout_type=workout_type,
        intensity=intensity,
    )
    kfa = activity_info["kfa"]
    goals = {
        "cut": (0.85, 2.0, 0.8),
        "maintain": (1.0, 1.8, 1.0),
        "gain": (1.12, 1.8, 1.0),
        "strength": (1.02, 1.9, 0.9),
    }
    base = 10 * weight_kg + 6.25 * height_cm - 5 * age + (5 if gender == "male" else -161)
    bmr = round(base)
    # TDEE = BMR × КФА. КФА уже учитывает шаги и тренировки без двойного счёта.
    tdee = round(bmr * kfa)
    goal_factor, protein_factor, fat_factor = goals.get(goal, goals["maintain"])

    # Корректировка по динамике веса. При поддержании стабильный вес — это хорошо.
    adjustment = 0
    adjustment_reason = None
    if goal == "maintain":
        if weight_trend == "stalled":
            adjustment_reason = "Вес держится — это хорошо, цель без изменений"
        elif weight_trend == "up":
            adjustment = -150
            adjustment_reason = "Вес растёт — уменьшаем цель на 150 ккал"
        elif weight_trend == "down":
            adjustment = 150
            adjustment_reason = "Вес снижается — добавляем 150 ккал"
    elif goal == "cut":
        if weight_trend in ("stalled", "up", "fast_up"):
            adjustment = -150
            adjustment_reason = (
                "Вес растёт слишком быстро — убавляем 150 ккал"
                if weight_trend == "fast_up"
                else "Вес встал — убавляем 150 ккал"
            )
    elif goal in ("gain", "strength"):
        if weight_trend == "fast_up":
            adjustment = -150
            adjustment_reason = "Вес растёт слишком быстро — убавляем 150 ккал"
        elif weight_trend in ("stalled", "down"):
            adjustment = 150
            adjustment_reason = "Вес встал — добавляем 150 ккал"

    calories = max(1200, round(tdee * goal_factor) + adjustment)
    protein = round(weight_kg * protein_factor)
    fat = round(weight_kg * fat_factor)
    carbs = max(0, round((calories - protein * 4 - fat * 9) / 4))
    return {
        "eligible": True,
        "bmr": bmr,
        "tdee": tdee,
        "adjustment": adjustment,
        "adjustment_reason": adjustment_reason,
        "activity": activity_info,
        "target": {
            "calories": calories,
            "protein_g": protein,
            "fat_g": fat,
            "carbs_g": carbs,
            "goal": goal,
        },
    }
