from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..builder_catalog import EXERCISES, MUSCLES
from ..database import get_db
from ..deps import (
    error, get_active_subscription, get_current_user, require_active_subscription,
    require_roles, require_section,
)
from ..models import (
    ClientPermission, Program, ProgramDay, ProgramExercise, Role, Subscription,
    User, WeightLog, WorkoutLog, utcnow,
)
from ..schemas import EditAccessIn, ExerciseCatalogOut, ProgramIn, ProgramOut, WeightLogIn, WorkoutLogIn
from ..volume import analyze, validate_program

router = APIRouter(tags=["builder"])


def program_dict(data: ProgramIn, client_id: int) -> dict:
    return {
        "title": data.title,
        "client_id": client_id,
        "days": [
            {
                "day_index": index,
                "name": day.name,
                "muscles": day.muscles,
                "exercises": [ex.model_dump() for ex in day.exercises],
            }
            for index, day in enumerate(data.days)
        ],
    }


def check_limits(data: ProgramIn, client_id: int) -> None:
    errors = validate_program(program_dict(data, client_id))
    if errors:
        raise HTTPException(status_code=422, detail={"code": "VOLUME_LIMIT", "message": " ".join(errors)})


def get_program(db: Session, program_id: int) -> Program:
    program = db.get(Program, program_id)
    if not program:
        raise error("NOT_FOUND", "Программа не найдена", 404)
    return program


def can_edit(user: User, program: Program, db: Session) -> bool:
    if user.role == Role.trainer:
        if program.owner_id == user.id:
            return True
        return db.scalar(
            select(Subscription).where(
                Subscription.trainer_id == user.id,
                Subscription.client_id == program.client_id,
            )
        ) is not None
    return program.client_id == user.id and user.can_edit_programs


def can_read(user: User, program: Program, db: Session) -> bool:
    if user.role == Role.trainer:
        return can_edit(user, program, db)
    return program.client_id == user.id


def save_days(db: Session, program: Program, data: ProgramIn) -> None:
    program.days.clear()
    db.flush()
    for index, day in enumerate(data.days):
        row = ProgramDay(program_id=program.id, day_index=index, name=day.name, muscles=day.muscles)
        db.add(row)
        db.flush()
        for order, exercise in enumerate(day.exercises):
            db.add(ProgramExercise(
                day_id=row.id,
                catalog_id=exercise.catalog_id,
                name=exercise.name,
                primary_muscle=exercise.primary_muscle,
                secondary=exercise.secondary,
                sets=exercise.sets,
                reps=exercise.reps,
                weight_kg=exercise.weight_kg,
                rir=exercise.rir,
                rest_seconds=exercise.rest_seconds,
                order_index=order,
            ))
    program.updated_at = utcnow()


@router.get("/builder/exercises", response_model=list[ExerciseCatalogOut])
def catalog(user=Depends(require_active_subscription)):
    return EXERCISES


@router.get("/builder/muscles")
def muscles(user=Depends(require_active_subscription)):
    return MUSCLES


@router.get("/builder/analysis")
def preview_analysis(data: ProgramIn, user=Depends(require_section("builder"))):
    check_limits(data, data.client_id or user.id)
    return {"volume": None, "issues": analyze(program_dict(data, data.client_id or user.id))}


@router.get("/programs", response_model=list[ProgramOut])
def list_programs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != Role.trainer:
        if not get_active_subscription(db, user.id):
            raise error("SUBSCRIPTION_EXPIRED", "Доступ истёк")
        permission = db.get(ClientPermission, (user.id, "builder"))
        if not permission or not permission.enabled:
            return []
    query = select(Program)
    if user.role == Role.client:
        query = query.where(Program.client_id == user.id)
    programs = db.scalars(query.order_by(Program.updated_at.desc())).all()
    return [
        {**p.__dict__, "can_edit": can_edit(user, p, db), "days": p.days}
        for p in programs
        if can_read(user, p, db)
    ]


@router.post("/programs", response_model=ProgramOut, status_code=status.HTTP_201_CREATED)
def create_program(
    data: ProgramIn,
    user: User = Depends(require_section("builder")),
    db: Session = Depends(get_db),
):
    if user.role == Role.trainer:
        if not data.client_id:
            raise error("VALIDATION_ERROR", "Укажите подопечного", 422)
        client = db.get(User, data.client_id)
        if not client or client.role != Role.client:
            raise error("NOT_FOUND", "Подопечный не найден", 404)
        client_id = client.id
    else:
        if not user.can_edit_programs:
            raise error("FORBIDDEN", "Тренер не разрешил вам редактировать программы")
        client_id = user.id

    check_limits(data, client_id)
    program = Program(
        title=data.title,
        owner_id=user.id,
        client_id=client_id,
        goal=data.goal,
        level=data.level,
        days_per_week=data.days_per_week,
        split_type=data.split_type,
    )
    db.add(program)
    db.flush()
    save_days(db, program, data)
    db.commit()
    db.refresh(program)
    return {**program.__dict__, "can_edit": True, "days": program.days}


@router.get("/programs/{program_id}", response_model=ProgramOut)
def read_program(
    program_id: int,
    user: User = Depends(require_section("builder")),
    db: Session = Depends(get_db),
):
    program = get_program(db, program_id)
    if not can_read(user, program, db):
        raise error("FORBIDDEN", "Нет доступа к этой программе")
    return {**program.__dict__, "can_edit": can_edit(user, program, db), "days": program.days}


@router.put("/programs/{program_id}", response_model=ProgramOut)
def update_program(
    program_id: int,
    data: ProgramIn,
    user: User = Depends(require_section("builder")),
    db: Session = Depends(get_db),
):
    program = get_program(db, program_id)
    if not can_edit(user, program, db):
        raise error("FORBIDDEN", "Тренер не разрешил вам редактировать эту программу")
    check_limits(data, program.client_id)
    program.title = data.title
    program.goal = data.goal
    program.level = data.level
    program.days_per_week = data.days_per_week
    program.split_type = data.split_type
    save_days(db, program, data)
    db.commit()
    db.refresh(program)
    return {**program.__dict__, "can_edit": True, "days": program.days}


@router.delete("/programs/{program_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_program(
    program_id: int,
    user: User = Depends(require_section("builder")),
    db: Session = Depends(get_db),
):
    program = get_program(db, program_id)
    if not can_edit(user, program, db):
        raise error("FORBIDDEN", "Нет прав на удаление")
    db.delete(program)
    db.commit()


@router.get("/weight-logs")
def list_weight_logs(user=Depends(require_active_subscription), db: Session = Depends(get_db)):
    rows = db.scalars(select(WeightLog).where(WeightLog.user_id == user.id).order_by(WeightLog.date.desc())).all()
    return [
        {"id": row.id, "weight_kg": row.weight_kg, "date": row.date, "note": row.note}
        for row in rows
    ]


@router.post("/weight-logs", status_code=status.HTTP_201_CREATED)
def save_weight_log(
    data: WeightLogIn,
    user=Depends(require_active_subscription),
    db: Session = Depends(get_db),
):
    row = db.get(WeightLog, data.id)
    if row and row.user_id != user.id:
        raise error("FORBIDDEN", "Запись принадлежит другому пользователю")
    if not row:
        row = WeightLog(id=data.id, user_id=user.id, weight_kg=data.weight_kg, date=data.date, note=data.note)
        db.add(row)
    else:
        row.weight_kg = data.weight_kg
        row.date = data.date
        row.note = data.note
    db.commit()
    return {"id": row.id, "weight_kg": row.weight_kg, "date": row.date, "note": row.note}


@router.get("/workout-logs")
def list_workout_logs(user=Depends(require_active_subscription), db: Session = Depends(get_db)):
    rows = db.scalars(select(WorkoutLog).where(WorkoutLog.user_id == user.id)).all()
    return [row.payload for row in rows]


@router.post("/workout-logs", status_code=status.HTTP_201_CREATED)
def save_workout_log(
    data: WorkoutLogIn,
    user=Depends(require_active_subscription),
    db: Session = Depends(get_db),
):
    payload = data.model_dump()
    row = db.get(WorkoutLog, data.id)
    if row and row.user_id != user.id:
        raise error("FORBIDDEN", "Запись принадлежит другому пользователю")
    if not row:
        row = WorkoutLog(id=data.id, user_id=user.id, payload=payload, updated_at=utcnow())
        db.add(row)
    else:
        row.payload = payload
        row.updated_at = utcnow()
    db.commit()
    return payload


@router.post("/trainer/clients/{client_id}/edit-access", response_model=dict)
def set_edit_access(
    client_id: int,
    data: EditAccessIn,
    trainer: User = Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    client = db.get(User, client_id)
    if not client or client.role != Role.client:
        raise error("NOT_FOUND", "Подопечный не найден", 404)
    client.can_edit_programs = data.enabled
    db.commit()
    return {"client_id": client_id, "can_edit_programs": data.enabled}
