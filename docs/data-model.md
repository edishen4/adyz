# Модель данных (PostgreSQL)

Проектная схема для этапа с FastAPI. Текущий frontend использует те же имена полей там, где это возможно: `profile`, `history`, `preferences`, `exerciseIds`.

## 1. Сущности и связи

```mermaid
erDiagram
    USERS ||--o{ TRAINER_CLIENTS : "тренер ведёт"
    USERS ||--o{ TRAINER_CLIENTS : "подопечный"
    USERS ||--o| USER_PREFERENCES : "настройки"
    USERS ||--o{ PROGRAMS : "владеет"
    USERS ||--o{ WORKOUTS : "выполняет"
    USERS ||--o{ ARTICLE_READS : "прочитал"

    EXERCISES }o--|| EQUIPMENT : "оборудование"
    EXERCISES ||--o{ EXERCISE_MUSCLES : "рабочие мышцы"
    MUSCLE_GROUPS ||--o{ EXERCISE_MUSCLES : "мышца"

    PROGRAMS ||--o{ PROGRAM_EXERCISES : "упражнения"
    EXERCISES ||--o{ PROGRAM_EXERCISES : "используется"
    PROGRAMS ||--o{ WORKOUTS : "история выполнения"

    ARTICLES ||--o{ ARTICLE_SECTIONS : "разделы"
    ARTICLES ||--o{ ARTICLE_READS : "прочтения"

    USERS {
        uuid id PK
        citext email UK
        text password_hash
        user_role role
        text full_name
        gender gender
        date birth_date
        int height_cm
        numeric weight_kg
        activity_level activity
    }
    TRAINER_CLIENTS {
        uuid trainer_id PK_FK
        uuid client_id PK_FK
        timestamptz created_at
    }
    USER_PREFERENCES {
        uuid user_id PK_FK
        jsonb muscles
        jsonb equipment
        jsonb included
        jsonb excluded
    }
    EXERCISES {
        uuid id PK
        text slug UK
        text name
        text technique
        int sets
        text reps
        int rest_seconds
        uuid equipment_id FK
    }
    EXERCISE_MUSCLES {
        uuid exercise_id PK_FK
        text muscle_group_id PK_FK
        boolean is_primary
    }
    PROGRAMS {
        uuid id PK
        uuid owner_id FK
        uuid client_id FK
        text title
        program_source source
        program_status status
        timestamptz created_at
    }
    PROGRAM_EXERCISES {
        uuid id PK
        uuid program_id FK
        uuid exercise_id FK
        int order_index
        int sets
        text reps
        int rest_seconds
    }
    WORKOUTS {
        uuid id PK
        uuid user_id FK
        uuid program_id FK
        text title_snapshot
        workout_status status
        timestamptz started_at
        timestamptz completed_at
    }
    ARTICLES {
        uuid id PK
        text slug UK
        article_category category
        text title
        text excerpt
        int read_time_min
    }
    ARTICLE_SECTIONS {
        uuid id PK
        uuid article_id FK
        int order_index
        text heading
        text body
        jsonb bullets
    }
    ARTICLE_READS {
        uuid user_id PK_FK
        uuid article_id PK_FK
        timestamptz read_at
    }
```

## 2. Перечисления

| Тип | Значения | Комментарий |
| --- | --- | --- |
| `user_role` | `trainer`, `client` | Роль в системе; у тренера доступ к подопечным |
| `gender` | `male`, `female` | Нужно для формулы Миффлина — Сан Жеора |
| `activity_level` | `low`, `light`, `moderate`, `high`, `veryHigh` | Коэффициенты 1.2 / 1.375 / 1.55 / 1.725 / 1.9 |
| `nutrition_goal` | `cut`, `maintain`, `gain` | Цель расчёта КБЖУ |
| `program_source` | `generated`, `manual`, `assigned` | Кто создал программу |
| `program_status` | `draft`, `active`, `completed`, `archived` | Жизненный цикл плана |
| `workout_status` | `planned`, `in_progress`, `completed` | Статус выполнения тренировки |
| `article_category` | `training`, `anatomy`, `technique`, `nutrition`, `recovery` | Категории базы знаний |

## 3. SQL-схема (основная)

```sql
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('trainer', 'client');
CREATE TYPE gender AS ENUM ('male', 'female');
CREATE TYPE activity_level AS ENUM ('low', 'light', 'moderate', 'high', 'veryHigh');
CREATE TYPE nutrition_goal AS ENUM ('cut', 'maintain', 'gain');
CREATE TYPE program_source AS ENUM ('generated', 'manual', 'assigned');
CREATE TYPE program_status AS ENUM ('draft', 'active', 'completed', 'archived');
CREATE TYPE workout_status AS ENUM ('planned', 'in_progress', 'completed');
CREATE TYPE article_category AS ENUM ('training', 'anatomy', 'technique', 'nutrition', 'recovery');

CREATE TABLE users (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email           citext NOT NULL UNIQUE,
    password_hash   text NOT NULL,
    role            user_role NOT NULL DEFAULT 'client',
    full_name       text NOT NULL,
    gender          gender NOT NULL DEFAULT 'male',
    birth_date      date,
    height_cm       int CHECK (height_cm BETWEEN 50 AND 250),
    weight_kg       numeric(5,2) CHECK (weight_kg BETWEEN 20 AND 300),
    activity        activity_level NOT NULL DEFAULT 'low',
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE trainer_clients (
    trainer_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (trainer_id, client_id),
    CHECK (trainer_id <> client_id)
);

CREATE TABLE user_preferences (
    user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    muscles    jsonb NOT NULL DEFAULT '[]'::jsonb,
    equipment  jsonb NOT NULL DEFAULT '[]'::jsonb,
    included   jsonb NOT NULL DEFAULT '[]'::jsonb,
    excluded   jsonb NOT NULL DEFAULT '[]'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE muscle_groups (
    id    text PRIMARY KEY,   -- chest, back, shoulders, ...
    name  text NOT NULL UNIQUE
);

CREATE TABLE equipment (
    id    text PRIMARY KEY,   -- bodyweight, dumbbells, barbell, ...
    name  text NOT NULL UNIQUE
);

CREATE TABLE exercises (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug          text NOT NULL UNIQUE,
    name          text NOT NULL,
    technique     text NOT NULL,
    sets          smallint NOT NULL CHECK (sets BETWEEN 1 AND 10),
    reps          text NOT NULL,
    rest_seconds  int NOT NULL CHECK (rest_seconds BETWEEN 15 AND 600),
    equipment_id  text NOT NULL REFERENCES equipment(id),
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE exercise_muscles (
    exercise_id     uuid NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    muscle_group_id text NOT NULL REFERENCES muscle_groups(id),
    is_primary      boolean NOT NULL DEFAULT false,
    PRIMARY KEY (exercise_id, muscle_group_id)
);

CREATE TABLE programs (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id     uuid NOT NULL REFERENCES users(id),
    client_id    uuid REFERENCES users(id),
    title        text NOT NULL,
    source       program_source NOT NULL DEFAULT 'generated',
    status       program_status NOT NULL DEFAULT 'draft',
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE program_exercises (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id    uuid NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    exercise_id   uuid NOT NULL REFERENCES exercises(id),
    order_index   int NOT NULL CHECK (order_index >= 0),
    sets          smallint NOT NULL CHECK (sets BETWEEN 1 AND 10),
    reps          text NOT NULL,
    rest_seconds  int NOT NULL CHECK (rest_seconds BETWEEN 15 AND 600),
    UNIQUE (program_id, order_index)
);

CREATE TABLE workouts (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    program_id      uuid REFERENCES programs(id) ON DELETE SET NULL,
    title_snapshot  text NOT NULL,
    status          workout_status NOT NULL DEFAULT 'planned',
    started_at      timestamptz NOT NULL DEFAULT now(),
    completed_at    timestamptz,
    CHECK (completed_at IS NULL OR status = 'completed')
);

CREATE TABLE articles (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            text NOT NULL UNIQUE,
    category        article_category NOT NULL,
    title           text NOT NULL,
    excerpt         text NOT NULL,
    read_time_min   int NOT NULL CHECK (read_time_min > 0),
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE article_sections (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id  uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    order_index int NOT NULL CHECK (order_index >= 0),
    heading     text NOT NULL,
    body        text NOT NULL,
    bullets     jsonb NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (article_id, order_index)
);

CREATE TABLE article_reads (
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    read_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, article_id)
);
```

## 4. Индексы

```sql
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_trainer_clients_client ON trainer_clients(client_id);
CREATE INDEX idx_exercises_equipment ON exercises(equipment_id);
CREATE INDEX idx_exercise_muscles_group ON exercise_muscles(muscle_group_id);
CREATE INDEX idx_programs_client ON programs(client_id, created_at DESC);
CREATE INDEX idx_program_exercises_program ON program_exercises(program_id, order_index);
CREATE INDEX idx_workouts_user_date ON workouts(user_id, started_at DESC);
CREATE INDEX idx_articles_category ON articles(category);
CREATE INDEX idx_article_sections_article ON article_sections(article_id, order_index);
CREATE INDEX idx_preferences_muscles ON user_preferences USING GIN (muscles);
CREATE INDEX idx_preferences_equipment ON user_preferences USING GIN (equipment);
```

## 5. Соответствие frontend-состояния и БД

| Поле frontend | Таблица / поле | Примечание |
| --- | --- | --- |
| `profile.name` | `users.full_name` | — |
| `profile.gender`, `age`, `height`, `weight`, `activity` | `users.*` | Возраст вычисляется из `birth_date`; в демо хранится числом |
| `history[]` | `workouts` + `programs` | `title`, `date`, `completed` → `title_snapshot`, `started_at`, `status` |
| `history[].exerciseIds` | `program_exercises.exercise_id` | Порядок хранится в `order_index` |
| `preferences` | `user_preferences` | Массивы JSONB, валидируются на сервере |
| `readArticles[]` | `article_reads` | Уникальная пара пользователь/статья |
| `exercises` | `exercises` + `exercise_muscles` | Одна запись на упражнение, несколько мышц |
| `articles[].sections` | `article_sections` | `bullets` — JSONB-массив строк |

## 6. Правила целостности и безопасности

- Тренер видит только своих подопечных (`trainer_clients`); проверка прав — на серверном слое FastAPI.
- Удаление пользователя каскадно удаляет его предпочтения и прочтения; программы остаются как назначенные планы с существующим владельцем.
- Для несовершеннолетних (`birth_date`) сервер **не сохраняет и не возвращает** персональные цели КБЖУ. Расчётный эндпоинт возвращает информационную рекомендацию.
- Пароли хранятся только как хэш (Argon2/bcrypt); plaintext в БД недопустим.
- Справочники упражнений и статей изменяются только тренером/админом; подопечным доступен только GET.
- Миграции ведутся через Alembic; версия схемы хранится в `alembic_version`.

## 7. Реализованные таблицы конструктора (текущий этап)

В рабочей БД дополнительно созданы:

| Таблица | Назначение |
| --- | --- |
| `users.can_edit_programs` | флаг: разрешено ли подопечному редактировать программы |
| `exercise_catalog` | справочник упражнений с основной мышцей и коэффициентами дополнительных |
| `programs` | программа: владелец, подопечный, цель, уровень, дней/нед, тип сплита |
| `program_days` | день программы с набором распределённых мышц |
| `program_exercises` | упражнение дня: подходы, повторения, вес, RIR, отдых, коэффициенты |

Сервер проверяет недельный объём перед сохранением (`backend/app/volume.py`) и блокирует превышение жёсткого лимита в 20 эффективных подходов на мышечную группу.

## 8. Что можно добавить позже

- Таблицу `calorie_targets` с ограничением на возраст на уровне сервиса.
- Историю изменений программ (audit log) для тренера.
- Разделение `users` на `accounts` и `profiles`, если появится несколько ролей у одного аккаунта.

