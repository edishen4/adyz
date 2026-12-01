<div align="center">

<img src="public/images/logo.png" alt="ADYZ" width="260" />

# ADYZ

**build yourself.**

Фитнес-платформа для тренера и подопечных: питание, силовые программы, контроль объёма и прогресса — в одном приложении.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-latest-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Render](https://img.shields.io/badge/Deploy-Render-46E3B7?logo=render&logoColor=black)
![License](https://img.shields.io/badge/license-private-lightgrey)

</div>

---

## Что это

ADYZ — мобильное веб-приложение, в котором тренер ведёт подопечных, назначает программы и контролирует их выполнение. Подопечный видит только то, что разрешил тренер: свою тренировку, питание, историю и мониторинг веса.

Проект работает с реальным backend и готов к деплою на Render.

### Возможности

| Раздел | Что умеет |
| --- | --- |
| **Главная** | приветствие, мотивационные цитаты деятелей Казахстана, быстрый доступ к разделам |
| **Питание** | расчёт БЖУ по Миффлину — Сан Жеору, КФА по шагам и тренировкам, коррекция ±150 ккал по динамике веса, цветная диаграмма, туториал FatSecret |
| **Тренировки** | для подопечного — назначенная тренировка и история; для тренера — конструктор с недельным объёмом и журнал |
| **План Шейко** | 3 периода × 12 дней, WORKOUT с 100–105 %, разгрузка, рабочие веса от 1RM |
| **Профиль** | редактирование, аватар, цели, мониторинг веса с графиком, история |
| **Об авторе** | история Adiyat Zhanturin, подход к безопасности и силе, формула расчёта, соцсети |
| **Тренер** | подопечные, подписки, точечные права на разделы и программы |

---

## Стек

- **Frontend:** React 18, Vite, CSS, Capacitor (iOS-assembly отдельно)
- **Backend:** FastAPI, SQLAlchemy, Pydantic, JWT + bcrypt
- **БД:** PostgreSQL 16 (SQLite локально)
- **Деплой:** Render Blueprint (`render.yaml`), Docker Compose + nginx как альтернатива

---

## Быстрый старт локально

### Backend

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

API: `http://localhost:8000/docs`

### Frontend

```bash
npm install
npm run dev -- --port 3000
```

Сайт: `http://localhost:3000`

`.env` для локальной разработки:

```env
VITE_API_URL=/api/v1
```

Vite проксирует `/api` на локальный FastAPI. На Windows можно запустить `start-local.bat` — он поднимет оба сервера и откроет порты в брандмауэре.

### Тесты

```bash
cd backend && python -m pytest tests -q
npm run build
```

---

## Деплой на Render

В корне лежит `render.yaml` — Blueprint создаёт:

- `adyz-db` — PostgreSQL;
- `adyz-api` — FastAPI с healthcheck `/health`;
- `adyz-web` — статический React-сайт.

### Шаги

1. Render → **New → Blueprint** → подключите `https://github.com/edishen4/adyz.git` → **Apply**.
2. Скопируйте URL backend (`adyz-api`), например `https://adyz-api.onrender.com`.
3. В `adyz-web` → Environment добавьте:
   ```env
   VITE_API_URL=https://adyz-api.onrender.com/api/v1
   ```
4. В `adyz-api` → Environment замените пароли стартовых аккаунтов:
   ```env
   SEED_TRAINER_PASSWORD=...
   SEED_CLIENT_PASSWORD=...
   ```
   и нажмите **Manual Deploy**.
5. Готово — откройте адрес `adyz-web`.

### Переменные окружения backend

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | строка подключения (Blueprint берёт из PostgreSQL) |
| `SECRET_KEY` | подпись JWT (генерируется автоматически) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | срок жизни токена |
| `CORS_ORIGINS` | разрешённые origin |
| `SEED_TRAINER_PASSWORD` | пароль тренера при первом запуске БД |
| `SEED_CLIENT_PASSWORD` | пароль демо-подопечного |

> На free-плане Render сервисы засыпают после 15 минут неактивности — первый запрос может занять до 50 секунд.

### Альтернатива — Docker на своём сервере

```bash
cp deploy.env.example .env.production
# заполните пароли и SECRET_KEY
docker compose --env-file .env.production up --build -d
# с HTTPS:
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.ssl.yml up -d
```

---

## Структура

```
src/
  components/     UI, конструктор, тренерская панель
  context/        AppContext, AuthContext
  data/           контент, справочники, план Шейко
  lib/            расчёт КБЖУ, КФА, объёма, рекомендаций
  screens/        Главная, Питание, Тренировки, Планы, Профиль, Об авторе
  services/       API-клиент, синхронизация, локальная БД
backend/
  app/            модели, схемы, роуты, безопасность, расчёты
  data/           встроенный шаблон плана Шейко
  tests/          API-тесты
deploy/           Caddyfile для HTTPS
```

---

## Безопасность

- SQLAlchemy-параметризованные запросы — пользовательский текст не попадает в SQL.
- Валидация email, паролей, имени, аватара и идентификаторов на Pydantic-уровне.
- Ограничение попыток входа (5 в минуту), bcrypt-хэши, JWT с сроком жизни.
- React экранирует текст, модальные окна рендерятся в `document.body`.
- Ошибки API не раскрывают внутренние детали.

---

## Контакты автора

- Instagram: [@adiyat_zh](https://instagram.com/adiyat_zh)
- TikTok: [@edishen44](https://www.tiktok.com/@edishen44)

<div align="center">

**BUILD YOURSELF. STAY CONSISTENT.**

</div>
