# API-контракт (FastAPI, planned)

Документ описывает целевой контракт для этапа с backend. Текущий frontend ещё не делает HTTP-запросов: демо-адаптер находится в `src/services/demoRepository.js`.

## 1. Общие правила

- Base URL: `/api/v1`
- Формат: `application/json`; даты — ISO 8601 (`2026-11-29T18:30:00Z`).
- Идентификаторы — UUID (`uuid4`).
- Авторизация: `Authorization: Bearer <access_token>` (возможна замена на HttpOnly cookie при реализации).
- Роли: `trainer`, `client`. Тренер видит только своих подопечных.
- Пагинация списков: `?limit=20&offset=0`, максимум `limit=100`.
- Ошибки: единый формат `{ "detail": { "code": "...", "message": "..." } }`.
- Валидация: FastAPI/Pydantic, ошибки 422 с указанием полей.
- Несовершеннолетние: эндпоинт расчёта возвращает безопасную рекомендацию вместо персональных чисел КБЖУ.

### Формат ошибки

```json
{
  "detail": {
    "code": "FORBIDDEN",
    "message": "Подопечный не закреплён за этим тренером"
  }
}
```

| Код | Статус | Когда |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | некорректные поля |
| `UNAUTHORIZED` | 401 | нет/просрочен токен |
| `FORBIDDEN` | 403 | недостаточно прав |
| `NOT_FOUND` | 404 | сущность не найдена |
| `CONFLICT` | 409 | дубликат email/slug |
| `NO_EXERCISES_MATCH` | 422 | подбор не дал ни одного упражнения |

## 2. Авторизация

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | регистрация подопечного | все |
| POST | `/api/v1/auth/login` | получение access/refresh_token | все |
| POST | `/api/v1/auth/refresh` | обновление access_token | авторизованные |
| POST | `/api/v1/auth/logout` | отзыв refresh_token | авторизованные |

```json
// POST /auth/register
{
  "email": "client@example.com",
  "password": "strong-password",
  "full_name": "Алексей",
  "role": "client",
  "gender": "male",
  "birth_date": "1998-04-12",
  "height_cm": 182,
  "weight_kg": 78,
  "activity": "moderate"
}
```

```json
// POST /auth/login → 200
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "bearer",
  "expires_in": 900
}
```

## 3. Профиль

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| GET | `/api/v1/me` | текущий профиль | все авторизованные |
| PATCH | `/api/v1/me` | обновление личных данных | владелец |
| GET | `/api/v1/trainers/{trainer_id}/clients` | список подопечных | тренер |
| POST | `/api/v1/trainers/{trainer_id}/clients` | прикрепить подопечного | тренер |
| DELETE | `/api/v1/trainers/{trainer_id}/clients/{client_id}` | открепить подопечного | тренер |

```json
// GET /me → 200
{
  "id": "c0f8...",
  "email": "client@example.com",
  "role": "client",
  "full_name": "Алексей",
  "gender": "male",
  "age": 28,
  "height_cm": 182,
  "weight_kg": 78,
  "activity": "moderate",
  "created_at": "2026-11-01T10:00:00Z"
}
```

## 4. Питание

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| GET | `/api/v1/nutrition/macros` | белки/жиры/углеводы, роли, источники | все |
| GET | `/api/v1/nutrition/foods` | таблица продуктов | все |
| POST | `/api/v1/nutrition/calculate` | расчёт КБЖУ | авторизованные |

```json
// POST /nutrition/calculate — запрос
{
  "age": 28,
  "gender": "male",
  "height_cm": 182,
  "weight_kg": 78,
  "activity": "moderate",
  "goal": "maintain"
}
```

```json
// ответ для совершеннолетнего — 200
{
  "eligible": true,
  "bmr": 1762,
  "tdee": 2731,
  "target": {
    "calories": 2731,
    "protein_g": 140,
    "fat_g": 78,
    "carbs_g": 350,
    "goal": "maintain"
  },
  "disclaimer": "Расчёт носит информационный характер"
}
```

```json
// ответ для несовершеннолетнего — 200, без чисел
{
  "eligible": false,
  "reason": "minor",
  "message": "Индивидуальные цели по калориям и БЖУ для несовершеннолетних не рассчитываются.",
  "recommendation": "Обратитесь к квалифицированному специалисту: врачу или диетологу."
}
```

Сервер обязан проверять возраст сам и не доверять флагу из клиента. При расхождении возраста из профиля и запроса приоритет у `birth_date` профиля.

## 5. Упражнения и программы

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| GET | `/api/v1/exercises` | справочник упражнений (фильтры `muscle`, `equipment`, `q`) | все |
| GET | `/api/v1/exercises/{id}` | упражнение с мышцами и техникой | все |
| GET | `/api/v1/muscle-groups` | группы мышц | все |
| GET | `/api/v1/equipment` | оборудование | все |
| POST | `/api/v1/programs/generate` | подобрать программу по предпочтениям | client, trainer |
| POST | `/api/v1/programs` | сохранить программу | client, trainer |
| GET | `/api/v1/programs` | мои программы / истории | все авторизованные |
| GET | `/api/v1/programs/{id}` | программа с упражнениями | владелец или тренер |
| PATCH | `/api/v1/programs/{id}` | изменить статус/название | владелец или тренер |
| DELETE | `/api/v1/programs/{id}` | удалить программу | владелец или тренер |
| POST | `/api/v1/programs/{id}/assign` | назначить план подопечному | тренер |

```json
// POST /programs/generate — запрос
{
  "muscles": ["chest", "back"],
  "equipment": ["bodyweight", "dumbbells"],
  "included": ["pushup"],
  "excluded": ["dumbbell-press"]
}
```

```json
// POST /programs/generate — ответ
{
  "title": "Программа: Грудь, Спина",
  "exercises": [
    {
      "id": "7f1c...",
      "name": "Отжимания",
      "muscles": ["Грудь", "Руки", "Кор"],
      "equipment": "Без оборудования",
      "technique": "Ладони на ширине плеч, тело прямое...",
      "sets": 3,
      "reps": "12–20",
      "rest_seconds": 60
    }
  ]
}
```

Запрещено возвращать упражнения из `excluded`. При пустом результате — `422 NO_EXERCISES_MATCH` с подсказкой изменить оборудование.

```json
// POST /programs — сохранить результат генерации
{
  "title": "Программа: Грудь, Спина",
  "client_id": null,
  "source": "generated",
  "exercises": [
    { "exercise_id": "7f1c...", "sets": 3, "reps": "12–20", "rest_seconds": 60 }
  ]
}
```

## 6. История тренировок

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| GET | `/api/v1/workouts` | история с фильтром `?status=completed` | владелец, тренер подопечного |
| POST | `/api/v1/workouts` | начать/запланировать тренировку | владелец |
| PATCH | `/api/v1/workouts/{id}` | отметить выполненной | владелец |
| DELETE | `/api/v1/workouts/{id}` | удалить запись | владелец |

```json
// GET /workouts → элемент списка
{
  "id": "a912...",
  "title": "Программа: Грудь, Спина",
  "program_id": "c33f...",
  "status": "completed",
  "started_at": "2026-11-29T18:30:00Z",
  "completed_at": "2026-11-29T19:20:00Z",
  "exercise_count": 4
}
```

## 7. База знаний

| Метод | Путь | Описание | Доступ |
| --- | --- | --- | --- |
| GET | `/api/v1/articles?category=training&q=сон` | список статей с поиском | все |
| GET | `/api/v1/articles/{id}` | статья с секциями | все |
| POST | `/api/v1/articles/{id}/read` | отметить прочитанной | авторизованные |
| GET | `/api/v1/me/read-articles` | список прочитанных | владелец |

```json
// GET /articles/{id} → 200
{
  "id": "e4b1...",
  "slug": "sleep",
  "category": "recovery",
  "title": "Сон и восстановление",
  "excerpt": "Почему сон важнее дополнительной тренировки.",
  "read_time_min": 4,
  "sections": [
    {
      "heading": "Сколько спать",
      "body": "Взрослым обычно рекомендуют 7–9 часов сна...",
      "bullets": []
    }
  ]
}
```

Поиск ищет по `title`, `excerpt`, `heading` и `body`. Содержимое статей отдаётся структурированными секциями, а не HTML — так клиент не вставляет произвольную разметку.

## 8. Предпочтения пользователя

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/api/v1/me/preferences` | получить текущие предпочтения |
| PUT | `/api/v1/me/preferences` | сохранить preferences целиком |

```json
{
  "muscles": ["chest", "back"],
  "equipment": ["bodyweight", "dumbbells"],
  "included": ["pushup"],
  "excluded": ["dumbbell-press"]
}
```

## 9. Ограничения и наблюдение

- Лимит запросов: 100 запросов в минуту на эндпоинты авторизации, 300 — на остальные.
- Все ответы с персональными данными — только владельцу или его тренеру.
- Логирование: request_id, user_id, endpoint, status, latency; пароли и токены в логи не попадают.
- Версионирование: при изменении контракта вводится `/api/v2`, старый префикс сохраняется минимум один релиз.

## 10. Конструктор программ и права (реализовано)

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/api/v1/builder/exercises` | каталог упражнений с коэффициентами |
| GET | `/api/v1/builder/muscles` | 13 мышечных групп |
| GET/POST | `/api/v1/programs` | список программ / создание |
| GET/PUT/DELETE | `/api/v1/programs/{id}` | чтение, обновление, удаление |
| POST | `/api/v1/trainer/clients/{id}/edit-access` | `{ "enabled": true }` — разрешить/запретить редактирование |

Структура программы:

```json
{
  "title": "Моя программа",
  "client_id": 2,
  "goal": "mass",
  "level": "intermediate",
  "days_per_week": 3,
  "split_type": "custom",
  "days": [
    {
      "name": "Верх тела",
      "muscles": ["chest", "back"],
      "exercises": [
        {
          "catalog_id": "bench_press",
          "name": "Жим штанги лёжа",
          "primary_muscle": "chest",
          "secondary": { "triceps": 0.5, "front_delts": 0.5 },
          "sets": 4,
          "reps": "6–10",
          "weight_kg": 80,
          "rir": 2,
          "rest_seconds": 120,
          "order_index": 0
        }
      ]
    }
  ]
}
```

При превышении лимита сервер возвращает `422` с кодом `VOLUME_LIMIT` и сообщением, в какой мышце достигнут лимит. Тренер может редактировать программы подопечных всегда; подопечный — только если `can_edit_programs = true`.
