# Архитектура

## 1. Назначение и статус

Приложение помогает подопечным разбираться в питании, изучать основы тренировок и получать персональные программы. Тренер в будущем управляет подопечными и назначает планы.

| Аспект | Сейчас | Целевое состояние |
| --- | --- | --- |
| Клиент | React SPA (Vite), Mobile First | тот же SPA, расширенный авторизацией и ролями |
| Данные | демо-массивы + `localStorage` | FastAPI + PostgreSQL |
| Бизнес-логика | в браузере (`src/lib/`) | частично на сервере, с сохранением клиентского расчёта как быстрого предпросмотра |
| Пользователи | один демонстрационный профиль | тренер и подопечные, роли и права |

Принципы: минимализм интерфейса, переиспользуемые компоненты, изоляция слоя данных, отказ от лишней сложности, безопасность для несовершеннолетних.

## 2. Контекст системы

```mermaid
flowchart LR
    U[Подопечный / тренер] --> B[Браузер: React SPA]
    B --> D[Адаптер данных<br/>src/services/demoRepository.js]
    D --> L[(localStorage<br/>демо-состояние)]
    D --> M[Демо-данные<br/>src/data/]

    B -. после подключения backend .-> A[FastAPI REST API]
    A --> P[(PostgreSQL)]
    A --> J[JWT / роли]
```

В текущей версии браузер никогда не обращается к серверу: все данные доступны локально. Это позволяет полностью тестировать UX до появления backend.

## 3. Слои frontend

| Слой | Файлы | Ответственность | Что НЕ делает |
| --- | --- | --- | --- |
| Представление | `src/screens/`, `src/components/` | Экраны, вёрстка, взаимодействия, модальные окна | Не хранит бизнес-правила и не знает о источнике данных |
| Состояние | `src/context/AppContext.jsx` | Единое состояние приложения и действия над ним | Не работает напрямую с `localStorage` и не знает о HTTP |
| Домен | `src/lib/calculator.js`, `src/lib/programGenerator.js`, `src/lib/format.js` | Чистые функции: расчёт КБЖУ, подбор программы, форматирование | Не зависят от React, не имеют побочных эффектов |
| Данные | `src/services/demoRepository.js`, `src/data/` | Демо-данные и адаптер хранения; точка замены на API | Не содержит компонентов |
| Инфраструктура | `src/main.jsx`, `src/App.jsx`, `vite.config.js`, `src/styles/global.css` | Точка входа, маршрутизация экранов, сборка, дизайн-система | — |

### Карта модулей

```mermaid
flowchart TB
    main[main.jsx] --> app[App.jsx]
    app --> provider[AppContext.jsx]
    app --> shell[AppShell.jsx]
    app --> modal[ArticleModal.jsx]

    shell --> nav[BottomNav / Sidebar / TopBar]
    app --> home[HomeScreen]
    app --> nutrition[NutritionScreen]
    app --> workouts[WorkoutsScreen]
    app --> knowledge[KnowledgeScreen]
    app --> about[AboutScreen]
    app --> profile[ProfileScreen]

    nutrition --> calc[NutritionCalculator]
    workouts --> prefs[PreferencesPanel]
    workouts --> pv[ProgramView]
    pv --> ec[ExerciseCard]

    home --> ui[UI: Card / Button / Chip / Modal]
    nutrition --> ui
    workouts --> ui
    knowledge --> ui
    profile --> ui

    provider --> repo[demoRepository.js]
    repo --> data[(Демо-данные)]
    calc --> calculator[lib/calculator.js]
    prefs --> generator[lib/programGenerator.js]
```

## 4. Состояние приложения

`AppContext` — единственный источник правды для пользовательских данных.

```js
{
  profile: { name, gender, age, height, weight, activity },
  history: [{ id, title, date, exerciseIds, completed }],
  preferences: { muscles, equipment, included, excluded },
  readArticles: [articleId]
}
```

| Действие | Назначение |
| --- | --- |
| `updateProfile(patch)` | редактирование личных данных |
| `updatePreferences(patch)` | выбор мышц, оборудования, любимых/исключённых упражнений |
| `saveProgram(program)` | сохранение программы в историю, возвращает `id` |
| `toggleProgramCompleted(id)` | смена статуса тренировки |
| `deleteProgram(id)` | удаление программы из истории |
| `markArticleRead(id)` | учёт прочитанных статей (идемпотентно) |
| `resetDemo()` | возврат к исходным демо-данным |

Почему не Redux/Zustand: состояние небольшое, а действия — функции контекста; дополнительный слой дал бы сложность без выгоды (см. [ADR-0002](decisions/0002-state-management.md)).

## 5. Ключевые потоки данных

### 5.1 Старт приложения

```mermaid
sequenceDiagram
    participant UI as React SPA
    participant Ctx as AppContext
    participant Repo as demoRepository
    participant LS as localStorage
    UI->>Ctx: AppProvider mount
    Ctx->>Repo: loadState()
    Repo->>LS: getItem()
    LS-->>Repo: JSON или null
    Repo-->>Ctx: состояние (демо по умолчанию)
    Ctx-->>UI: рендер экранов
    Ctx->>Repo: saveState(state) при каждом изменении
    Repo->>LS: setItem()
```

### 5.2 Генерация и сохранение программы

```mermaid
sequenceDiagram
    participant U as Подопечный
    participant P as PreferencesPanel
    participant G as programGenerator
    participant C as AppContext
    participant V as ProgramView
    U->>P: выбирает мышцы/оборудование/упражнения
    P->>C: updatePreferences()
    U->>P: «Создать программу»
    P->>G: generateProgram(preferences)
    G-->>P: { title, exercises[] }
    P->>V: показать программу
    U->>V: «Сохранить в историю»
    V->>C: saveProgram(program) → id
    C-->>V: id новой записи
    V->>V: открыть сохранённую запись
    U->>V: «Отметить выполненной»
    V->>C: toggleProgramCompleted(id)
```

Правила генератора:
1. Доступны только упражнения с выбранным оборудованием.
2. Исключённые упражнения не попадают в результат никогда.
3. Предпочитаемые упражнения получают максимальный вес при сортировке.
4. Сначала покрываются выбранные группы мышц, затем добавляются лучшие остальные до 8 упражнений.
5. Если подходящих упражнений нет — показывается понятное сообщение, а не пустой экран.

### 5.3 Калькулятор питания

```mermaid
flowchart TD
    A[Возраст, рост, вес, пол,<br/>активность, цель] --> B{Возраст < 18?}
    B -- да --> C[Без персональных целей:<br/>рекомендация к специалисту]
    B -- нет --> D[Проверка заполненности полей]
    D -- не заполнены --> E[Подсказка: заполните поля]
    D -- заполнены --> F[Миффлин — Сан Жеор:<br/>BMR → TDEE → цель]
    F --> G[Ккал + белки/жиры/углеводы]
    G --> H[Дисклеймер: информация не заменяет врача]
```

Молчаливое правило безопасности: для несовершеннолетних никогда не показываются числа КБЖУ, даже если остальные поля заполнены.

### 5.4 Чтение статьи

Пользователь открывает статью с главной или из базы знаний → `ArticleModal` → `markArticleRead(id)` → счётчик на главной и в профиле обновляется. Повторное открытие не вызывает лишнего изменения состояния.

## 6. Адаптивность

| Ширина | Поведение |
| --- | --- |
| < 700 px | телефон: одна колонка, нижняя навигация, модальное окно как «шторка» снизу |
| 700–1023 px | планшет: широкий контент, сетки по 2–3 колонки, модальное окно по центру |
| ≥ 1024 px | компьютер: боковая панель 252 px, нижняя навигация скрыта |
| ≥ 1440 px | увеличенные отступы контента |

Поддержка `safe-area-inset-bottom` для iPhone, `prefers-reduced-motion` для чувствительных пользователей.

## 7. Целевая архитектура с FastAPI

```mermaid
flowchart TB
    subgraph Client
        SPA[React SPA]
    end
    subgraph Server[FastAPI]
        AUTH[/auth: JWT, роли]
        USERS[/me, /trainers, /clients]
        TRAIN[/exercises, /programs, /workouts]
        NUTRI[/nutrition/calculate]
        CONTENT[/articles]
        GEN[Генератор программ]
    end
    DB[(PostgreSQL)]
    MIG[Alembic-миграции]

    SPA --> AUTH
    SPA --> USERS
    SPA --> TRAIN
    SPA --> NUTRI
    SPA --> CONTENT
    TRAIN --> GEN
    AUTH --> DB
    USERS --> DB
    TRAIN --> DB
    CONTENT --> DB
    MIG --> DB
```

Основные решения:
- REST + JSON, версирование через префикс `/api/v1`.
- Авторизация JWT (HttpOnly cookie или Bearer — уточнить на этапе реализации).
- Роли: `trainer`, `client`. Тренер видит своих подопечных и назначает им планы.
- Генератор программ переносится на сервер: результат сохраняется в БД, клиент получает готовую программу.
- Расчёт КБЖУ дублируется на сервере как авторитетный; клиентский расчёт остаётся мгновенным предпросмотром.
- Статьи и упражнения — справочники в БД, доступные только на чтение для подопечных.

## 8. Переход с демо-данных на API

1. Расширить `src/services/demoRepository.js` до `src/services/apiClient.js` с теми же методами, но асинхронными (`loadState`, `saveState`, `createId` → реальные GET/POST).
2. Добавить в `AppContext` состояния `loading` / `error` и обработку ответов.
3. Заменить демо-массивы в `src/data/` на данные, пришедшие с сервера; оставить их как fallback-фикстуры для тестов.
4. Подключить авторизацию и routing по ролям.
5. Перенести генератор в FastAPI, оставив клиентский как офлайн-режим.
6. Прогнать тесты UX по сценариям из [API-контракта](api-contract.md).

Контракты данных (`profile`, `history`, `preferences`) уже совместимы с таблицами из [модели данных](data-model.md), поэтому основной объём работы — замена адаптера, а не переписывание экранов.

## 9. Безопасность и качество

- Валидация входных значений: возраст 1–100, рост 50–250 см, вес 20–300 кг; на сервере — обязательно повторить.
- Никаких персональных калорийных целей до 18 лет; специальная карточка-рекомендация.
- Все пользовательские тексты экранируются React по умолчанию; статьи приходят как структурированные секции, а не как HTML.
- Локальное хранилище может быть недоступно (приватный режим) — приложение продолжает работать в памяти.
Зависимости зафиксированы в `package-lock.json`; сборка проверяется командой `npm run build`.

## 10. Ограничения текущей версии

- Нет регистрации, авторизации и раздела тренера — это следующий этап.
- История тренировок хранится только в браузере и не синхронизируется между устройствами.
- Демо-данные справочников фиксированы в коде.
- Калькулятор и генератор работают локально; серверная версия появится вместе с FastAPI.
