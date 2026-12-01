import hashlib
import re
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from threading import Lock

import bcrypt
import jwt

from .config import settings

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
_LOGIN_ATTEMPTS: dict[tuple[str, str], tuple[int, float]] = {}
_LOGIN_LOCK = Lock()
MAX_LOGIN_ATTEMPTS = 5
LOGIN_WINDOW_SECONDS = 60


def normalize_email(value: str) -> str:
    email = (value or "").strip().lower()
    if not EMAIL_RE.fullmatch(email) or len(email) > 255:
        raise ValueError("Некорректный email")
    return email


def hash_password(password: str) -> str:
    if not isinstance(password, str) or not 6 <= len(password) <= 128:
        raise ValueError("Пароль должен быть от 6 до 128 символов")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def check_login_attempt(email: str, client_ip: str) -> None:
    """Простая защита от перебора паролей: 5 попыток в минуту."""
    now = time.monotonic()
    key = (email, client_ip)
    with _LOGIN_LOCK:
        count, first = _LOGIN_ATTEMPTS.get(key, (0, now))
        if now - first > LOGIN_WINDOW_SECONDS:
            count, first = 0, now
        if count >= MAX_LOGIN_ATTEMPTS:
            raise PermissionError("Слишком много попыток входа. Попробуйте позже.")
        _LOGIN_ATTEMPTS[key] = (count + 1, first)
        if len(_LOGIN_ATTEMPTS) > 5000:
            for old_key in list(_LOGIN_ATTEMPTS)[:1000]:
                _LOGIN_ATTEMPTS.pop(old_key, None)


def reset_login_attempts(email: str, client_ip: str) -> None:
    with _LOGIN_LOCK:
        _LOGIN_ATTEMPTS.pop((email, client_ip), None)


def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str) -> int:
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
    return int(payload["sub"])


def safe_string(value: str | None, max_length: int = 500) -> str:
    """Очистка пользовательского текста от управляющих символов и лишней длины."""
    if value is None:
        return ""
    cleaned = "".join(ch for ch in value if ch in "\n\t" or ord(ch) >= 32)
    return cleaned.strip()[:max_length]


def fingerprint(value: str) -> str:
    """Короткий хэш для логов — без самого текста."""
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:12]
