from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import error, require_roles
from ..models import Role, Subscription, User, utcnow
from ..schemas import ClientCreateIn, ClientOut, SubscriptionCreateIn, SubscriptionOut
from ..security import hash_password

router = APIRouter(prefix="/trainer", tags=["trainer"])


def latest_subscription(db: Session, client_id: int) -> Subscription | None:
    return db.scalar(
        select(Subscription).where(Subscription.client_id == client_id).order_by(Subscription.created_at.desc())
    )


@router.delete("/clients/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    client_id: int,
    db: Session = Depends(get_db),
    trainer: User = Depends(require_roles(Role.trainer)),
):
    client = db.get(User, client_id)
    if not client or client.role != Role.client:
        raise error("NOT_FOUND", "Подопечный не найден", 404)

    linked = db.scalar(
        select(Subscription).where(
            Subscription.client_id == client_id,
            Subscription.trainer_id == trainer.id,
        )
    )
    if not linked:
        raise error("FORBIDDEN", "Подопечный не закреплён за этим тренером")

    db.delete(client)
    db.commit()


@router.get("/clients", response_model=list[ClientOut])
def list_clients(db: Session = Depends(get_db), trainer: User = Depends(require_roles(Role.trainer))):
    client_ids = db.scalars(
        select(Subscription.client_id).where(Subscription.trainer_id == trainer.id)
    ).all()
    clients = db.scalars(select(User).where(User.id.in_(client_ids))).all() if client_ids else []
    return [{"user": client, "subscription": latest_subscription(db, client.id)} for client in clients]


@router.post("/clients", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_client(
    data: ClientCreateIn,
    db: Session = Depends(get_db),
    trainer: User = Depends(require_roles(Role.trainer)),
):
    if db.scalar(select(User).where(User.email == data.email.lower())):
        raise error("CONFLICT", "Пользователь с таким email уже существует", 409)
    client = User(
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role=Role.client,
    )
    db.add(client)
    db.flush()
    sub = Subscription(
        client_id=client.id,
        trainer_id=trainer.id,
        starts_at=utcnow(),
        ends_at=utcnow() + timedelta(days=30 * data.months),
        months=data.months,
        note="Создано тренером",
    )
    db.add(sub)
    db.commit()
    db.refresh(client)
    return {"user": client, "subscription": sub}


@router.post("/clients/{client_id}/subscription", response_model=SubscriptionOut)
def grant_subscription(
    client_id: int,
    data: SubscriptionCreateIn,
    db: Session = Depends(get_db),
    trainer: User = Depends(require_roles(Role.trainer)),
):
    client = db.get(User, client_id)
    if not client or client.role != Role.client:
        raise error("NOT_FOUND", "Подопечный не найден", 404)

    sub = latest_subscription(db, client_id)
    if not sub:
        sub = Subscription(client_id=client_id, trainer_id=trainer.id, starts_at=utcnow(), months=0)
        db.add(sub)

    base = max(utcnow(), sub.ends_at) if sub.ends_at else utcnow()
    sub.trainer_id = trainer.id
    sub.starts_at = utcnow()
    sub.ends_at = base + timedelta(days=30 * data.months)
    sub.months = data.months
    sub.note = data.note
    sub.is_active = True
    db.commit()
    db.refresh(sub)
    return sub


@router.delete("/clients/{client_id}/subscription", status_code=status.HTTP_204_NO_CONTENT)
def revoke_subscription(
    client_id: int,
    db: Session = Depends(get_db),
    trainer: User = Depends(require_roles(Role.trainer)),
):
    sub = latest_subscription(db, client_id)
    if not sub:
        raise error("NOT_FOUND", "Подписка не найдена", 404)
    sub.is_active = False
    db.commit()
