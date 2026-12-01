from fastapi import APIRouter, Depends

from ..catalog import EXERCISES, EQUIPMENT_NAMES, MUSCLE_NAMES, calculate, generate_program
from ..deps import require_active_subscription
from ..schemas import CalculateIn, CalculateOut, ExerciseOut, PreferencesIn, ProgramOut

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/exercises", response_model=list[ExerciseOut])
def exercises(user=Depends(require_active_subscription)):
    return [
        {
            **e,
            "muscles": [MUSCLE_NAMES.get(m, m) for m in e["muscles"][:3]],
            "equipment": EQUIPMENT_NAMES.get(e["equipment"], e["equipment"]),
        }
        for e in EXERCISES
    ]


@router.get("/muscle-groups")
def muscle_groups(user=Depends(require_active_subscription)):
    return [{"id": key, "name": value} for key, value in MUSCLE_NAMES.items()]


@router.post("/programs/generate", response_model=ProgramOut)
def generate(data: PreferencesIn, user=Depends(require_active_subscription)):
    from fastapi import HTTPException

    program = generate_program(data.model_dump())
    if not program:
        raise HTTPException(
            status_code=422,
            detail={"code": "NO_EXERCISES_MATCH", "message": "Измените оборудование или уберите исключения"},
        )
    return program


@router.post("/nutrition/calculate", response_model=CalculateOut)
def nutrition_calculate(data: CalculateIn, user=Depends(require_active_subscription)):
    return calculate(
        age=data.age,
        gender=data.gender,
        height_cm=data.height_cm,
        weight_kg=data.weight_kg,
        goal=data.goal,
        workouts_per_week=data.workouts_per_week,
        avg_steps=data.avg_steps,
        workout_minutes=data.workout_minutes,
        workout_type=data.workout_type,
        intensity=data.intensity,
        weight_trend=data.weight_trend,
    )
