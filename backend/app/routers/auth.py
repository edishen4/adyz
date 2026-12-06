from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import error, get_active_subscription, get_current_user
from ..models import ClientPermission, PlanAssignment, Role, Subscription, User, UserPreference, WorkoutLog, utcnow
from ..schemas import (
    AccessOut, AvatarIn, LoginIn, PreferencesOut, ProfileUpdateIn, RegisterIn,
    SubscriptionOut, TokenOut, UserOut,
)
from ..security import (
    check_login_attempt, create_access_token, hash_password, normalize_email,
    reset_login_attempts, safe_string, verify_password,
)

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = normalize_email(data.email)
    exists = db.scalar(select(User).where(User.email == email))
    if exists:
        raise error("CONFLICT", "Пользователь с таким email уже существует", 409)
    user = User(
        email=email,
        password_hash=hash_password(data.password),
        full_name=safe_string(data.full_name, 120),
        role=Role.client,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user.id), "token_type": "bearer", "user": user}


@router.post("/auth/login", response_model=TokenOut)
def login(
    data: LoginIn,
    request: Request,
    db: Session = Depends(get_db),
):
    try:
        email = normalize_email(data.email)
    except ValueError:
        raise error("INVALID_CREDENTIALS", "Неверный email или пароль", 401)

    client_ip = request.client.host if request.client else "unknown"
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        client_ip = forwarded.split(",")[0].strip()[:64]

    try:
        check_login_attempt(email, client_ip)
    except PermissionError as exc:
        raise error("TOO_MANY_ATTEMPTS", str(exc), 429)

    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(data.password, user.password_hash):
        raise error("INVALID_CREDENTIALS", "Неверный email или пароль", 401)

    reset_login_attempts(email, client_ip)
    return {"access_token": create_access_token(user.id), "token_type": "bearer", "user": user}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for field, value in data.model_dump(exclude_unset=True).items():
        if field == "full_name":
            value = safe_string(value, 120)
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.get("/me/permissions")
def my_permissions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(ClientPermission).where(ClientPermission.client_id == user.id)).all()
    return {row.section: row.enabled for row in rows}


@router.get("/me/subscription", response_model=SubscriptionOut)
def my_subscription(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = (
        db.scalar(
            select(Subscription)
            .where(Subscription.client_id == user.id)
            .order_by(Subscription.created_at.desc())
        )
    )
    if not sub:
        raise error("NOT_FOUND", "Подписка не найдена", 404)
    return sub


@router.get("/me/access", response_model=AccessOut)
def my_access(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == Role.trainer:
        return {"role": user.role.value, "has_access": True, "reason": None, "subscription": None}
    sub = get_active_subscription(db, user.id)
    return {
        "role": user.role.value,
        "has_access": bool(sub),
        "reason": None if sub else "Доступ истёк. Обратитесь к тренеру для продления подписки.",
        "subscription": sub,
    }


@router.get("/me/preferences", response_model=PreferencesOut)
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(UserPreference, user.id)
    if not row:
        return PreferencesOut()
    return PreferencesOut(
        muscles=row.muscles or [], equipment=row.equipment or [],
        included=row.included or [], excluded=row.excluded or [],
    )


@router.put("/me/preferences", response_model=PreferencesOut)
def save_preferences(
    data: PreferencesOut,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.get(UserPreference, user.id)
    if not row:
        row = UserPreference(user_id=user.id)
        db.add(row)
    row.muscles = data.muscles
    row.equipment = data.equipment
    row.included = data.included
    row.excluded = data.excluded
    row.updated_at = utcnow()
    db.commit()
    return data


@router.patch("/me/avatar", response_model=UserOut)
def save_avatar(
    data: AvatarIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    image = data.image or ""
    # Разрешаем только data URL изображения и ограничиваем размер.
    if not image.startswith("data:image/") or ";base64," not in image or len(image) > 1_500_000:
        raise error("VALIDATION_ERROR", "Некорректное изображение", 422)
    user.avatar_data = image
    db.commit()
    db.refresh(user)
    return user


@router.get("/me/history")
def my_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = []
    logs = db.scalars(select(WorkoutLog).where(WorkoutLog.user_id == user.id)).all()
    for log in logs:
        result.append({
            "id": log.id,
            "title": log.payload.get("exercise_name") or "Подход",
            "date": log.payload.get("date") or log.updated_at.date().isoformat(),
            "exerciseIds": [log.payload.get("exercise_id")] if log.payload.get("exercise_id") else [],
            "completed": True,
        })

    assignments = db.scalars(select(PlanAssignment).where(PlanAssignment.client_id == user.id)).all()
    for assignment in assignments:
        for item in assignment.completed or []:
            result.append({
                "id": f"plan-{assignment.id}-{item.get('day_index')}",
                "title": f"День {item.get('day_index', 0) + 1} плана",
                "date": item.get("date"),
                "exerciseIds": [],
                "completed": True,
            })
    return sorted(result, key=lambda item: item.get("date") or "", reverse=True)
