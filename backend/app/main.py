import json
from datetime import date, timedelta
from pathlib import Path

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, text

from .config import settings
from .database import Base, SessionLocal, engine
from .models import ClientPermission, ImportedPlan, PlanAssignment, Role, Subscription, User, utcnow
from .routers import auth, builder, content, plans, trainer
from .builder_catalog import EXERCISES
from .models import ExerciseCatalog
from .security import hash_password

@asynccontextmanager
async def lifespan(application: FastAPI):
    seed()
    yield


app = FastAPI(title="ADYZ API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    # Токены передаются в Authorization, cookie не используются — можно разрешить любые origin.
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(trainer.router, prefix="/api/v1")
app.include_router(content.router, prefix="/api/v1")
app.include_router(builder.router, prefix="/api/v1")
app.include_router(plans.router, prefix="/api/v1")


def seed() -> None:
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=engine)

        # Простые миграции: CREATE TABLE не добавляет новые колонки в существующую таблицу.
        if settings.DATABASE_URL.startswith("sqlite"):
            columns = {row[1] for row in db.execute(text("PRAGMA table_info(users)"))}
        else:
            columns = {
                row[0] for row in db.execute(
                    text("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'")
                )
            }
        for name, ddl in [
            ("goal", "ALTER TABLE users ADD COLUMN goal VARCHAR(24) DEFAULT 'cut' NOT NULL"),
            ("workouts_per_week", "ALTER TABLE users ADD COLUMN workouts_per_week INTEGER DEFAULT 3 NOT NULL"),
            ("avg_steps", "ALTER TABLE users ADD COLUMN avg_steps INTEGER DEFAULT 7000 NOT NULL"),
            ("avatar_data", "ALTER TABLE users ADD COLUMN avatar_data TEXT"),
            ("workout_minutes", "ALTER TABLE users ADD COLUMN workout_minutes INTEGER DEFAULT 60 NOT NULL"),
            ("workout_type", "ALTER TABLE users ADD COLUMN workout_type VARCHAR(24) DEFAULT 'mixed' NOT NULL"),
            ("intensity", "ALTER TABLE users ADD COLUMN intensity VARCHAR(16) DEFAULT 'medium' NOT NULL"),
        ]:
            if name not in columns:
                db.execute(text(ddl))
        db.commit()

        if not db.scalar(select(ExerciseCatalog).limit(1)):
            db.add_all([
                ExerciseCatalog(
                    id=item["id"],
                    name=item["name"],
                    category=item["category"],
                    equipment=item["equipment"],
                    primary_muscle=item["primary_muscle"],
                    secondary=item["secondary"],
                    default_sets=item["default_sets"],
                    default_reps=item["default_reps"],
                    default_rest=item["default_rest"],
                )
                for item in EXERCISES
            ])
            db.commit()

        coach = db.scalar(select(User).where(User.email == "coach@adyz.app"))
        if not coach:
            coach = User(
                email="coach@adyz.app",
                password_hash=hash_password(settings.SEED_TRAINER_PASSWORD),
                full_name="Adiyat Zhanturin",
                role=Role.trainer,
                gender="male",
                birth_date=date(1998, 4, 12),
                height_cm=182,
                weight_kg=90,
                activity="high",
            )
            db.add(coach)
            db.flush()

        client = db.scalar(select(User).where(User.email == "client@adyz.app"))
        if not client:
            client = User(
                email="client@adyz.app",
                password_hash=hash_password(settings.SEED_CLIENT_PASSWORD),
                full_name="Демо Подопечный",
                role=Role.client,
                gender="male",
                birth_date=date(2000, 3, 15),
                height_cm=178,
                weight_kg=78,
                activity="moderate",
                can_edit_programs=True,
            )
            db.add(client)
            db.flush()
            db.add(
                Subscription(
                    client_id=client.id,
                    trainer_id=coach.id,
                    starts_at=utcnow(),
                    ends_at=utcnow() + timedelta(days=30),
                    months=1,
                    note="Демо-подписка на 1 месяц",
                )
            )

        here = Path(__file__).resolve()
        templates = [
            here.parents[2] / "public" / "imports" / "sheiko.json",  # local run
            here.parents[1] / "data" / "sheiko.json",                # Docker image
        ]
        template = next((path for path in templates if path.exists()), None)
        if template:
            data = json.loads(template.read_text(encoding="utf-8"))
            # Удаляем старые планы по периодам — теперь это один общий план.
            old = db.scalars(
                select(ImportedPlan).where(
                    ImportedPlan.source.in_(["Sheiko Intermediate Medium Load", "План Шейко"])
                )
            ).all()
            for item in old:
                if item.id != "sheiko-plan":
                    db.delete(item)
            db.flush()

            for program in data.get("programs", []):
                current = db.get(ImportedPlan, program["id"])
                if current:
                    current.title = program["title"]
                    current.source = data.get("name", "План Шейко")
                    current.payload = program
                else:
                    db.add(ImportedPlan(
                        id=program["id"],
                        owner_id=coach.id,
                        title=program["title"],
                        source=data.get("name", "План Шейко"),
                        payload=program,
                    ))
                    db.add(PlanAssignment(
                        plan_id=program["id"],
                        client_id=client.id,
                        current_index=0,
                        completed=[],
                        enabled=True,
                    ))
            permission = db.get(ClientPermission, (client.id, "plans"))
            if not permission:
                db.add(ClientPermission(client_id=client.id, section="plans", enabled=True))

        db.commit()
    finally:
        db.close()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    return {"name": "ADYZ API", "docs": "/docs"}
