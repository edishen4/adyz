from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import error, get_current_user, require_roles
from ..security import safe_string
from ..models import (
    ClientPermission, ExerciseMax, ImportedPlan, PlanAssignment, Role, User, utcnow,
)
from ..schemas import (
    AssignPlanIn, CompleteDayIn, ImportedPlanIn, MaxesIn, PermissionIn,
)

router = APIRouter(tags=["plans"])

LIFT_KEYS = ("squat", "bench", "deadlift")


def get_maxes(db: Session, user_id: int) -> dict:
    rows = db.scalars(select(ExerciseMax).where(ExerciseMax.user_id == user_id)).all()
    return {row.lift_key: row.weight_kg for row in rows}


def with_weights(payload: dict, maxes: dict) -> dict:
    result = {**payload, "days": []}
    for day in payload.get("days", []):
        new_day = {**day, "exercises": []}
        for exercise in day.get("exercises", []):
            new_exercise = {**exercise, "sets": []}
            base = maxes.get(exercise.get("max_key"))
            for item in exercise.get("sets", []):
                percent = item.get("percent")
                weight = round(base * float(percent), 2) if base and percent else None
                new_exercise["sets"].append({**item, "weight": weight})
            new_day["exercises"].append(new_exercise)
        result["days"].append(new_day)
    return result


@router.get("/trainer/imported-plans")
def list_imported_plans(trainer=Depends(require_roles(Role.trainer)), db: Session = Depends(get_db)):
    plans = db.scalars(select(ImportedPlan).where(ImportedPlan.owner_id == trainer.id)).all()
    return [{"id": p.id, "title": p.title, "source": p.source, "days": len(p.payload.get("days", []))} for p in plans]


@router.post("/trainer/imported-plans", status_code=status.HTTP_201_CREATED)
def create_imported_plan(
    data: ImportedPlanIn,
    trainer=Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    plan = ImportedPlan(
        id=data.id,
        owner_id=trainer.id,
        title=safe_string(data.title, 200),
        source=safe_string(data.source, 120),
        payload=data.payload,
    )
    db.add(plan)
    db.commit()
    return {"id": plan.id, "title": plan.title}


@router.get("/trainer/clients/{client_id}/permissions")
def get_permissions(
    client_id: int,
    trainer=Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(ClientPermission).where(ClientPermission.client_id == client_id)).all()
    return {row.section: row.enabled for row in rows}


@router.put("/trainer/clients/{client_id}/permissions/{section}")
def set_permission(
    client_id: int,
    section: str,
    data: PermissionIn,
    trainer=Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    client = db.get(User, client_id)
    if not client or client.role != Role.client:
        raise error("NOT_FOUND", "Подопечный не найден", 404)
    row = db.get(ClientPermission, (client_id, section))
    if not row:
        row = ClientPermission(client_id=client_id, section=section, enabled=data.enabled)
        db.add(row)
    else:
        row.enabled = data.enabled
    db.commit()
    return {"client_id": client_id, "section": section, "enabled": data.enabled}


@router.get("/trainer/clients/{client_id}/assignments")
def client_assignments(
    client_id: int,
    trainer=Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(PlanAssignment).where(PlanAssignment.client_id == client_id)
    ).all()
    return [
        {
            "plan_id": row.plan_id,
            "enabled": row.enabled,
            "current_index": row.current_index,
            "completed": row.completed or [],
        }
        for row in rows
    ]


@router.post("/trainer/clients/{client_id}/assign-plan")
def assign_plan(
    client_id: int,
    data: AssignPlanIn,
    trainer=Depends(require_roles(Role.trainer)),
    db: Session = Depends(get_db),
):
    plan = db.get(ImportedPlan, data.plan_id)
    if not plan or plan.owner_id != trainer.id:
        raise error("NOT_FOUND", "План не найден", 404)
    client = db.get(User, client_id)
    if not client or client.role != Role.client:
        raise error("NOT_FOUND", "Подопечный не найден", 404)
    assignment = db.scalar(
        select(PlanAssignment).where(
            PlanAssignment.plan_id == data.plan_id,
            PlanAssignment.client_id == client_id,
        )
    )
    if not assignment:
        assignment = PlanAssignment(plan_id=data.plan_id, client_id=client_id, current_index=0, completed=[])
        db.add(assignment)
    assignment.enabled = data.enabled
    db.commit()
    return {"plan_id": data.plan_id, "client_id": client_id, "enabled": data.enabled}


@router.get("/plans/available")
def available_plans(user=Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == Role.trainer:
        plans = db.scalars(select(ImportedPlan)).all()
        return [{"id": p.id, "title": p.title, "source": p.source} for p in plans]
    result = []
    # Базовые планы доступны всем без назначения.
    base_plans = db.scalars(
        select(ImportedPlan).where(ImportedPlan.source == "Базовый план")
    ).all()
    for plan in base_plans:
        item = {"id": plan.id, "title": plan.title, "source": plan.source}
        own = db.scalar(
            select(PlanAssignment).where(
                PlanAssignment.plan_id == plan.id,
                PlanAssignment.client_id == user.id,
            )
        )
        if own:
            item.update({
                "current_index": own.current_index or 0,
                "completed": own.completed or [],
            })
        result.append(item)

    assignments = db.scalars(
        select(PlanAssignment).where(PlanAssignment.client_id == user.id, PlanAssignment.enabled.is_(True))
    ).all()
    for assignment in assignments:
        plan = db.get(ImportedPlan, assignment.plan_id)
        if plan and plan.source != "Базовый план":
            result.append({
                "id": plan.id,
                "title": plan.title,
                "source": plan.source,
                "current_index": assignment.current_index,
                "completed": assignment.completed or [],
            })
    return result


@router.get("/plans/{plan_id}")
def read_plan(plan_id: str, user=Depends(get_current_user), db: Session = Depends(get_db)):
    plan = db.get(ImportedPlan, plan_id)
    if not plan:
        raise error("NOT_FOUND", "План не найден", 404)
    assignment = None
    if user.role != Role.trainer:
        assignment = db.scalar(
            select(PlanAssignment).where(
                PlanAssignment.client_id == user.id,
                PlanAssignment.plan_id == plan_id,
                PlanAssignment.enabled.is_(True),
            )
        )
        if not assignment and plan.source != "Базовый план":
            raise error("ACCESS_DENIED", "План не назначен вам")
    maxes = get_maxes(db, user.id)
    result = with_weights(plan.payload, maxes)
    result["id"] = plan.id
    result["title"] = plan.title
    result["maxes"] = maxes
    result["current_index"] = assignment.current_index if assignment else 0
    result["completed"] = assignment.completed if assignment else []
    return result


@router.put("/plans/{plan_id}/maxes")
def save_maxes(
    plan_id: str,
    data: MaxesIn,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for key, value in data.model_dump().items():
        row = db.get(ExerciseMax, (user.id, key))
        if not row:
            row = ExerciseMax(user_id=user.id, lift_key=key, weight_kg=value)
            db.add(row)
        else:
            row.weight_kg = value
            row.updated_at = utcnow()
    db.commit()
    return get_maxes(db, user.id)


@router.post("/plans/{plan_id}/complete-day")
def complete_day(
    plan_id: str,
    data: CompleteDayIn,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.get(ImportedPlan, plan_id)
    if not plan:
        raise error("NOT_FOUND", "План не найден", 404)
    days = plan.payload.get("days", [])
    if data.day_index >= len(days):
        raise error("VALIDATION_ERROR", "Неверный день программы", 422)
    assignment = db.scalar(
        select(PlanAssignment).where(
            PlanAssignment.client_id == user.id,
            PlanAssignment.plan_id == plan_id,
        )
    )
    if not assignment:
        if plan.source != "Базовый план":
            raise error("ACCESS_DENIED", "План не назначен вам")
        assignment = PlanAssignment(plan_id=plan_id, client_id=user.id, current_index=0, completed=[])
        db.add(assignment)
    completed = list(assignment.completed or [])
    completed.append({"day_index": data.day_index, "date": date.today().isoformat()})
    assignment.completed = completed
    assignment.current_index = (data.day_index + 1) % max(len(days), 1)
    db.commit()
    return {
        "current_index": assignment.current_index,
        "completed": completed,
        "next_day": days[assignment.current_index].get("name"),
    }
