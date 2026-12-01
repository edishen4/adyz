"""Расчёт коэффициента физической активности (КФА).

Модель: КФА = 1.2 + вклад шагов + вклад тренировок, с защитой от двойного учёта.
Диапазон ограничен 1.2–1.9. Вес используется только для позней коррекции калорий,
но не для КФА (иначе вес учитывался бы дважды через BMR).
"""

import math

TRAINING_TYPE = {"strength": 1.0, "cardio": 0.9, "mixed": 1.0, "light": 0.6}
INTENSITY = {"low": 0.7, "medium": 1.0, "high": 1.35}
BASE = 1.2


def category(kfa: float) -> str:
    if kfa < 1.35:
        return "Минимальная"
    if kfa < 1.5:
        return "Лёгкая"
    if kfa < 1.65:
        return "Умеренная"
    if kfa < 1.8:
        return "Высокая"
    return "Очень высокая"


def calculate_kfa(
    avg_steps: int = 7000,
    workouts_per_week: int = 3,
    workout_minutes: int = 60,
    workout_type: str = "mixed",
    intensity: str = "medium",
) -> dict:
    steps = max(0, int(avg_steps or 0))
    sessions = max(0, int(workouts_per_week or 0))
    minutes = max(0, min(240, int(workout_minutes or 0)))

    # Вклад шагов: насыщающаяся кривая. 3000 шагов ≈ +0.05, 8000 ≈ +0.13, 15000 ≈ +0.19.
    step_contribution = 0.20 * (1 - math.exp(-steps / 9000))

    # Вклад тренировок: частота × длительность × тип × интенсивность.
    # 3×60 мин средней интенсивности ≈ +0.15.
    sessions_factor = 1 - math.exp(-sessions / 3.5)
    minutes_factor = min(1.0, minutes / 60)
    training_contribution = (
        0.20 * sessions_factor * minutes_factor
        * TRAINING_TYPE.get(workout_type, 1.0)
        * INTENSITY.get(intensity, 1.0)
    )

    # Защита от двойного учёта: при очень большом вкладе обоих источников
    # уменьшаем тренировочную часть, но не обнуляем её полностью.
    total_raw = step_contribution + training_contribution
    if total_raw > 0.62:
        training_contribution *= 0.62 / total_raw

    kfa = round(min(1.9, max(1.2, BASE + step_contribution + training_contribution)), 3)

    if step_contribution >= training_contribution:
        explanation = (
            f"Основной вклад — повседневная активность ({steps} шагов/день). "
            f"Тренировки добавляют {sessions}×{minutes} мин ({workout_type}, {intensity})."
        )
    else:
        explanation = (
            f"Основной вклад — тренировки ({sessions} раз в неделю по {minutes} мин, "
            f"{workout_type}, {intensity}). Шаги: {steps} в день."
        )

    return {
        "kfa": kfa,
        "base": BASE,
        "step_contribution": round(step_contribution, 3),
        "training_contribution": round(training_contribution, 3),
        "category": category(kfa),
        "explanation": explanation,
    }
