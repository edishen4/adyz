import enum
from datetime import datetime, timedelta, timezone

from sqlalchemy import Boolean, Column, Date, Enum, Float, ForeignKey, Integer, JSON, String, DateTime, func
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    # Naive UTC упрощает сравнение дат и в SQLite, и в PostgreSQL.
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Role(str, enum.Enum):
    trainer = "trainer"
    client = "client"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(Role), default=Role.client, nullable=False)
    gender = Column(String(16), default="male", nullable=False)
    birth_date = Column(Date, nullable=True)
    height_cm = Column(Integer, nullable=True)
    weight_kg = Column(Float, nullable=True)
    activity = Column(String(32), default="low", nullable=False)
    goal = Column(String(24), default="cut", nullable=False)
    workouts_per_week = Column(Integer, default=3, nullable=False)
    avg_steps = Column(Integer, default=7000, nullable=False)
    workout_minutes = Column(Integer, default=60, nullable=False)
    workout_type = Column(String(24), default="mixed", nullable=False)
    intensity = Column(String(16), default="medium", nullable=False)
    avatar_data = Column(String, nullable=True)
    can_edit_programs = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    subscriptions = relationship("Subscription", back_populates="client", foreign_keys="Subscription.client_id")


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    trainer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    starts_at = Column(DateTime, default=utcnow, nullable=False)
    ends_at = Column(DateTime, nullable=False)
    months = Column(Integer, default=1, nullable=False)
    note = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    client = relationship("User", back_populates="subscriptions", foreign_keys=[client_id])

    @property
    def status(self) -> str:
        if not self.is_active:
            return "revoked"
        return "active" if self.ends_at > utcnow() else "expired"

    @property
    def days_left(self) -> int:
        if self.status != "active":
            return 0
        return max(0, (self.ends_at - utcnow()).days)


class WeightLog(Base):
    __tablename__ = "weight_logs"

    id = Column(String(160), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    weight_kg = Column(Float, nullable=False)
    date = Column(String(10), nullable=False)
    note = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class WorkoutLog(Base):
    __tablename__ = "workout_logs"

    id = Column(String(160), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    payload = Column(JSON, default=dict, nullable=False)
    updated_at = Column(DateTime, default=utcnow, nullable=False)


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    muscles = Column(JSON, default=list, nullable=False)
    equipment = Column(JSON, default=list, nullable=False)
    included = Column(JSON, default=list, nullable=False)
    excluded = Column(JSON, default=list, nullable=False)
    updated_at = Column(DateTime, default=utcnow, nullable=False)


class ExerciseMax(Base):
    __tablename__ = "exercise_maxes"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    lift_key = Column(String(40), primary_key=True)
    weight_kg = Column(Float, nullable=False)
    updated_at = Column(DateTime, default=utcnow, nullable=False)


class ImportedPlan(Base):
    __tablename__ = "imported_plans"

    id = Column(String(160), primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    source = Column(String(80), default="import", nullable=False)
    payload = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class PlanAssignment(Base):
    __tablename__ = "plan_assignments"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(String(160), ForeignKey("imported_plans.id", ondelete="CASCADE"), nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    current_index = Column(Integer, default=0, nullable=False)
    completed = Column(JSON, default=list, nullable=False)
    enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class ClientPermission(Base):
    __tablename__ = "client_permissions"

    client_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    section = Column(String(80), primary_key=True)
    enabled = Column(Boolean, default=False, nullable=False)


class ExerciseCatalog(Base):
    __tablename__ = "exercise_catalog"

    id = Column(String(80), primary_key=True)
    name = Column(String(255), nullable=False)
    category = Column(String(80), nullable=False)
    equipment = Column(String(80), nullable=False)
    primary_muscle = Column(String(80), nullable=False)
    secondary = Column(JSON, default=dict, nullable=False)
    default_sets = Column(Integer, default=3, nullable=False)
    default_reps = Column(String(40), default="8–12", nullable=False)
    default_rest = Column(Integer, default=90, nullable=False)


class Program(Base):
    __tablename__ = "programs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    goal = Column(String(40), default="general", nullable=False)
    level = Column(String(40), default="beginner", nullable=False)
    days_per_week = Column(Integer, default=3, nullable=False)
    split_type = Column(String(40), default="full_body", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, nullable=False)

    days = relationship("ProgramDay", back_populates="program", cascade="all, delete-orphan", order_by="ProgramDay.day_index")


class ProgramDay(Base):
    __tablename__ = "program_days"

    id = Column(Integer, primary_key=True, index=True)
    program_id = Column(Integer, ForeignKey("programs.id", ondelete="CASCADE"), nullable=False)
    day_index = Column(Integer, nullable=False)
    name = Column(String(120), nullable=False)
    muscles = Column(JSON, default=list, nullable=False)

    program = relationship("Program", back_populates="days")
    exercises = relationship("ProgramExercise", back_populates="day", cascade="all, delete-orphan", order_by="ProgramExercise.order_index")


class ProgramExercise(Base):
    __tablename__ = "program_exercises"

    id = Column(Integer, primary_key=True, index=True)
    day_id = Column(Integer, ForeignKey("program_days.id", ondelete="CASCADE"), nullable=False)
    catalog_id = Column(String(80), nullable=True)
    name = Column(String(255), nullable=False)
    primary_muscle = Column(String(80), nullable=False)
    secondary = Column(JSON, default=dict, nullable=False)
    sets = Column(Integer, nullable=False)
    reps = Column(String(40), nullable=False)
    weight_kg = Column(Float, nullable=True)
    rir = Column(Integer, nullable=True)
    rest_seconds = Column(Integer, nullable=False)
    order_index = Column(Integer, default=0, nullable=False)

    day = relationship("ProgramDay", back_populates="exercises")
