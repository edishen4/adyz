"""Расчёт недельного объёма и анализ программы. Серверная проверка лимитов."""

from .builder_catalog import DEFAULT_LIMITS, MUSCLES, MUSCLE_IDS

MUSCLE_NAMES = {m["id"]: m["name"] for m in MUSCLES}
LIMITS = {muscle: dict(DEFAULT_LIMITS) for muscle in MUSCLE_IDS}


def fmt(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def exercise_load(exercise: dict) -> dict:
    load = {exercise["primary_muscle"]: float(exercise.get("sets", 0))}
    for muscle, coefficient in (exercise.get("secondary") or {}).items():
        load[muscle] = load.get(muscle, 0) + float(exercise.get("sets", 0)) * float(coefficient)
    return load


def compute_volume(program: dict) -> dict:
    volume = {muscle: 0.0 for muscle in MUSCLE_IDS}
    for day in program.get("days", []):
        for exercise in day.get("exercises", []):
            for muscle, sets in exercise_load(exercise).items():
                if muscle in volume:
                    volume[muscle] += sets
    return volume


def per_session_volume(program: dict) -> list[dict]:
    result = []
    for day in program.get("days", []):
        volume = {muscle: 0.0 for muscle in MUSCLE_IDS}
        for exercise in day.get("exercises", []):
            for muscle, sets in exercise_load(exercise).items():
                if muscle in volume:
                    volume[muscle] += sets
        result.append({"day_index": day.get("day_index", 0), "name": day.get("name", ""), "volume": volume})
    return result


def validate_program(program: dict) -> list[str]:
    """Возвращает список блокирующих ошибок при превышении жёсткого лимита."""
    errors = []
    volume = compute_volume(program)
    for muscle, value in volume.items():
        limit = LIMITS[muscle]["hard"]
        if value > limit:
            errors.append(
                f"Невозможно сохранить изменение. {MUSCLE_NAMES[muscle]} достиг недельного лимита: "
                f"{fmt(value)} / {limit}"
            )
    return errors


def analyze(program: dict) -> list[dict]:
    issues = []
    volume = compute_volume(program)
    sessions = per_session_volume(program)

    for muscle, value in volume.items():
        name = MUSCLE_NAMES[muscle]
        limits = LIMITS[muscle]
        if value == 0:
            issues.append({
                "type": "missing", "muscle": muscle, "level": "warning",
                "message": f"Отсутствуют упражнения на {name.lower()}.",
                "recommendation": "Добавьте хотя бы одно базовое упражнение на эту мышечную группу.",
            })
        elif value < limits["min"]:
            issues.append({
                "type": "under", "muscle": muscle, "level": "warning",
                "message": f"Недостаточная нагрузка на {name.lower()}. Сейчас {fmt(value)} эффективных подходов в неделю.",
                "recommendation": f"Добавьте подходы до минимального ориентира — {limits['min']}.",
            })
        elif value < limits["recommended_min"]:
            issues.append({
                "type": "low", "muscle": muscle, "level": "warning",
                "message": f"Объём для {name.lower()} ниже рекомендуемого: {fmt(value)} при ориентире {limits['recommended_min']}–{limits['recommended_max']}.",
                "recommendation": "Добавьте 1–2 подхода, чтобы войти в рекомендуемый диапазон.",
            })
        elif value > limits["hard"]:
            issues.append({
                "type": "exceeded", "muscle": muscle, "level": "error",
                "message": f"Превышен жёсткий лимит для {name.lower()}: {fmt(value)} / {limits['hard']}.",
                "recommendation": "Уменьшите количество подходов или смените упражнение.",
            })
        elif value > limits["recommended_max"]:
            issues.append({
                "type": "high", "muscle": muscle, "level": "warning",
                "message": f"Высокий объём для {name.lower()}: {fmt(value)} подходов в неделю.",
                "recommendation": "Следите за восстановлением и не добавляйте подходы без необходимости.",
            })

    trained = {m: v for m, v in volume.items() if v > 0}
    if trained:
        highest = max(trained.values())
        lowest = min(trained.values())
        if highest / max(lowest, 1) >= 3:
            top_muscle = max(trained, key=trained.get)
            low_muscle = min(trained, key=trained.get)
            issues.append({
                "type": "uneven", "muscle": top_muscle, "level": "warning",
                "message": f"Неравномерное распределение: {MUSCLE_NAMES[top_muscle].lower()} — {fmt(highest)}, "
                           f"{MUSCLE_NAMES[low_muscle].lower()} — {fmt(lowest)} подходов.",
                "recommendation": "Перераспределите объём в пользу отстающих мышечных групп.",
            })

    for session in sessions:
        for muscle, value in session["volume"].items():
            if value > 10:
                issues.append({
                    "type": "session_overload", "muscle": muscle, "level": "warning",
                    "message": f"Слишком большая нагрузка на {MUSCLE_NAMES[muscle].lower()} в одной тренировке: {fmt(value)} подходов.",
                    "recommendation": "Разнесите объём на разные дни недели.",
                })

    trained_days = {m: [] for m in MUSCLE_IDS}
    for session in sessions:
        for muscle, value in session["volume"].items():
            if value > 0:
                trained_days[muscle].append(session["day_index"])
    for muscle, days in trained_days.items():
        days.sort()
        for previous, current in zip(days, days[1:]):
            if current - previous <= 1:
                issues.append({
                    "type": "recovery", "muscle": muscle, "level": "warning",
                    "message": f"Недостаточно восстановления: {MUSCLE_NAMES[muscle].lower()} нагружается в соседние дни.",
                    "recommendation": "Оставьте хотя бы один день отдыха между тренировками этой группы.",
                })
                break

    return issues
