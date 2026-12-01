from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str = Field(min_length=2)
    role: Literal["client"] = "client"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    gender: str
    birth_date: Optional[date] = None
    height_cm: Optional[int] = None
    weight_kg: Optional[float] = None
    activity: str
    goal: str = "cut"
    workouts_per_week: int = 3
    avg_steps: int = 7000
    workout_minutes: int = 60
    workout_type: str = "mixed"
    intensity: str = "medium"
    can_edit_programs: bool = False
    avatar_data: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ProfileUpdateIn(BaseModel):
    full_name: Optional[str] = None
    gender: Optional[Literal["male", "female"]] = None
    birth_date: Optional[date] = None
    height_cm: Optional[int] = Field(default=None, ge=50, le=250)
    weight_kg: Optional[float] = Field(default=None, ge=20, le=300)
    activity: Optional[Literal["low", "light", "moderate", "high", "veryHigh"]] = None
    goal: Optional[Literal["cut", "maintain", "gain", "strength"]] = None
    workouts_per_week: Optional[int] = Field(default=None, ge=0, le=14)
    avg_steps: Optional[int] = Field(default=None, ge=0, le=50000)
    workout_minutes: Optional[int] = Field(default=None, ge=0, le=240)
    workout_type: Optional[Literal["strength", "cardio", "mixed", "light"]] = None
    intensity: Optional[Literal["low", "medium", "high"]] = None


class SubscriptionOut(BaseModel):
    id: int
    client_id: int
    trainer_id: Optional[int]
    starts_at: datetime
    ends_at: datetime
    months: int
    note: Optional[str]
    status: str
    days_left: int

    model_config = {"from_attributes": True}


class AccessOut(BaseModel):
    role: str
    has_access: bool
    reason: Optional[str] = None
    subscription: Optional[SubscriptionOut] = None


class SubscriptionCreateIn(BaseModel):
    months: int = Field(default=1, ge=1, le=36)
    note: Optional[str] = None


class ClientOut(BaseModel):
    user: UserOut
    subscription: Optional[SubscriptionOut]


class ClientCreateIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str = Field(min_length=2)
    months: int = Field(default=1, ge=1, le=36)


class PreferencesIn(BaseModel):
    muscles: list[str] = Field(default_factory=list)
    equipment: list[str] = Field(default_factory=list)
    included: list[str] = Field(default_factory=list)
    excluded: list[str] = Field(default_factory=list)


class ExerciseOut(BaseModel):
    id: str
    name: str
    muscles: list[str]
    equipment: str
    technique: str
    sets: int
    reps: str
    rest: int


class ProgramOut(BaseModel):
    title: str
    exercises: list[ExerciseOut]


class CalculateIn(BaseModel):
    age: int = Field(ge=1, le=100)
    gender: Literal["male", "female"]
    height_cm: int = Field(ge=50, le=250)
    weight_kg: float = Field(ge=20, le=300)
    goal: Literal["cut", "maintain", "gain", "strength"] = "maintain"
    workouts_per_week: int = Field(default=3, ge=0, le=14)
    avg_steps: int = Field(default=7000, ge=0, le=50000)
    workout_minutes: int = Field(default=60, ge=0, le=240)
    workout_type: Literal["strength", "cardio", "mixed", "light"] = "mixed"
    intensity: Literal["low", "medium", "high"] = "medium"
    weight_trend: Literal["down", "stalled", "up", "fast_up", "fast_down"] = "stalled"


class CalculateOut(BaseModel):
    eligible: bool
    bmr: Optional[int] = None
    tdee: Optional[int] = None
    target: Optional[dict] = None
    adjustment: int = 0
    adjustment_reason: Optional[str] = None
    activity: Optional[dict] = None
    reason: Optional[str] = None
    message: Optional[str] = None
    recommendation: Optional[str] = None
    disclaimer: str = "Расчёт носит информационный характер"

class ProgramExerciseIn(BaseModel):
    catalog_id: Optional[str] = None
    name: str = Field(min_length=1)
    primary_muscle: str
    secondary: dict[str, float] = Field(default_factory=dict)
    sets: int = Field(ge=1, le=20)
    reps: str
    weight_kg: Optional[float] = Field(default=None, ge=0)
    rir: Optional[int] = Field(default=None, ge=0, le=10)
    rest_seconds: int = Field(ge=15, le=600)
    order_index: int = Field(default=0, ge=0)


class ProgramDayIn(BaseModel):
    name: str
    muscles: list[str] = Field(default_factory=list)
    exercises: list[ProgramExerciseIn] = Field(default_factory=list)


class ProgramIn(BaseModel):
    title: str = Field(min_length=2)
    client_id: Optional[int] = None
    goal: Literal["mass", "cut", "strength", "general"] = "general"
    level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    days_per_week: int = Field(ge=1, le=7)
    split_type: Literal["full_body", "upper_lower", "ppl", "bro_split", "custom"] = "custom"
    days: list[ProgramDayIn] = Field(default_factory=list)


class ProgramExerciseOut(ProgramExerciseIn):
    id: int
    model_config = {"from_attributes": True}


class ProgramDayOut(BaseModel):
    id: int
    day_index: int
    name: str
    muscles: list[str]
    exercises: list[ProgramExerciseOut]
    model_config = {"from_attributes": True}


class ProgramOut(BaseModel):
    id: int
    title: str
    owner_id: int
    client_id: int
    goal: str
    level: str
    days_per_week: int
    split_type: str
    can_edit: bool = True
    created_at: datetime
    updated_at: datetime
    days: list[ProgramDayOut] = Field(default_factory=list)
    model_config = {"from_attributes": True}


class WorkoutLogIn(BaseModel):
    id: str = Field(min_length=1, max_length=160)
    program_id: Optional[str] = None
    exercise_id: Optional[str] = None
    sets: int = Field(ge=1, le=50)
    reps: str
    weight_kg: Optional[float] = Field(default=None, ge=0)
    rir: Optional[int] = Field(default=None, ge=0, le=10)
    date: Optional[str] = None
    note: Optional[str] = None


class PreferencesOut(BaseModel):
    muscles: list[str] = Field(default_factory=list)
    equipment: list[str] = Field(default_factory=list)
    included: list[str] = Field(default_factory=list)
    excluded: list[str] = Field(default_factory=list)


class AvatarIn(BaseModel):
    image: str


class ImportedPlanIn(BaseModel):
    id: str = Field(min_length=1, max_length=160, pattern=r"^[A-Za-z0-9_.:-]+$")
    title: str = Field(min_length=1, max_length=200)
    source: str = Field(default="import", max_length=120)
    payload: dict


class MaxesIn(BaseModel):
    squat: float = Field(ge=20, le=400)
    bench: float = Field(ge=20, le=400)
    deadlift: float = Field(ge=20, le=400)


class AssignPlanIn(BaseModel):
    plan_id: str
    enabled: bool = True


class PermissionIn(BaseModel):
    section: str = Field(pattern=r"^[a-z_]+$")
    enabled: bool


class CompleteDayIn(BaseModel):
    day_index: int = Field(ge=0)


class WeightLogIn(BaseModel):
    id: str = Field(min_length=1, max_length=160)
    weight_kg: float = Field(ge=20, le=300)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    note: Optional[str] = None


class EditAccessIn(BaseModel):
    enabled: bool


class ExerciseCatalogOut(BaseModel):
    id: str
    name: str
    category: str
    equipment: str
    primary_muscle: str
    secondary: dict[str, float]
    default_sets: int
    default_reps: str
    default_rest: int
    model_config = {"from_attributes": True}


TokenOut.model_rebuild()
ProgramOut.model_rebuild()
ProgramDayOut.model_rebuild()
