from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import ClientPermission, Role, Subscription, User, utcnow
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def error(code: str, message: str, status_code: int = 403) -> HTTPException:
    return HTTPException(status_code=status_code, detail={"code": code, "message": message})


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if not credentials:
        raise error("UNAUTHORIZED", "Нужен токен доступа", 401)
    try:
        user_id = decode_access_token(credentials.credentials)
    except Exception:
        raise error("UNAUTHORIZED", "Недействительный или просроченный токен", 401)
    user = db.get(User, user_id)
    if not user:
        raise error("UNAUTHORIZED", "Пользователь не найден", 401)
    return user


def require_roles(*roles: Role):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise error("FORBIDDEN", "Недостаточно прав")
        return user
    return dependency


def get_active_subscription(db: Session, client_id: int) -> Subscription | None:
    return (
        db.query(Subscription)
        .filter(
            Subscription.client_id == client_id,
            Subscription.is_active.is_(True),
            Subscription.ends_at > utcnow(),
        )
        .order_by(Subscription.ends_at.desc())
        .first()
    )


def require_section(section: str):
    def dependency(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        if user.role == Role.trainer:
            return user
        if not get_active_subscription(db, user.id):
            raise error("SUBSCRIPTION_EXPIRED", "Доступ истёк")
        permission = db.get(ClientPermission, (user.id, section))
        if not permission or not permission.enabled:
            raise error("ACCESS_DENIED", "Тренер не открыл вам этот раздел")
        return user
    return dependency


def require_active_subscription(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    if user.role == Role.trainer:
        return user
    if not get_active_subscription(db, user.id):
        raise error(
            "SUBSCRIPTION_EXPIRED",
            "Доступ истёк. Обратитесь к тренеру для продления подписки.",
        )
    return user
