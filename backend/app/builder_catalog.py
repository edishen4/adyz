"""Каталог упражнений и справочник мышц для конструктора программ."""

MUSCLES = [
    {"id": "chest", "name": "Грудь"},
    {"id": "back", "name": "Спина"},
    {"id": "lats", "name": "Широчайшие мышцы"},
    {"id": "front_delts", "name": "Передние дельты"},
    {"id": "side_delts", "name": "Средние дельты"},
    {"id": "rear_delts", "name": "Задние дельты"},
    {"id": "biceps", "name": "Бицепс"},
    {"id": "triceps", "name": "Трицепс"},
    {"id": "quads", "name": "Квадрицепсы"},
    {"id": "hamstrings", "name": "Бицепс бедра"},
    {"id": "glutes", "name": "Ягодицы"},
    {"id": "calves", "name": "Икры"},
    {"id": "abs", "name": "Пресс"},
]

MUSCLE_IDS = [m["id"] for m in MUSCLES]

DEFAULT_LIMITS = {
    "min": 4,
    "recommended_min": 8,
    "recommended_max": 12,
    "warning": 16,
    "hard": 20,
}

# Каждый коэффициент — доля подхода, которую получает мышца.
EXERCISES = [
    {"id": "goblet_squat", "name": "Приседания с гирей", "category": "Ноги", "equipment": "kettlebell", "primary_muscle": "quads", "secondary": {"glutes": 0.6, "hamstrings": 0.3, "abs": 0.3}, "default_sets": 3, "default_reps": "10–15", "default_rest": 90},
    {"id": "bench_press", "name": "Жим штанги лёжа", "category": "Грудь", "equipment": "barbell", "primary_muscle": "chest", "secondary": {"triceps": 0.5, "front_delts": 0.5}, "default_sets": 4, "default_reps": "6–10", "default_rest": 120},
    {"id": "incline_db_press", "name": "Жим гантелей на наклонной", "category": "Грудь", "equipment": "dumbbells", "primary_muscle": "chest", "secondary": {"front_delts": 0.5, "triceps": 0.4}, "default_sets": 3, "default_reps": "8–12", "default_rest": 90},
    {"id": "pushup", "name": "Отжимания", "category": "Грудь", "equipment": "bodyweight", "primary_muscle": "chest", "secondary": {"triceps": 0.4, "front_delts": 0.3, "abs": 0.2}, "default_sets": 3, "default_reps": "12–20", "default_rest": 60},
    {"id": "pullup", "name": "Подтягивания", "category": "Спина", "equipment": "bodyweight", "primary_muscle": "lats", "secondary": {"back": 0.5, "biceps": 0.5, "rear_delts": 0.3}, "default_sets": 4, "default_reps": "6–12", "default_rest": 120},
    {"id": "barbell_row", "name": "Тяга штанги в наклоне", "category": "Спина", "equipment": "barbell", "primary_muscle": "back", "secondary": {"lats": 0.4, "biceps": 0.4, "rear_delts": 0.3}, "default_sets": 4, "default_reps": "8–12", "default_rest": 120},
    {"id": "lat_pulldown", "name": "Тяга верхнего блока", "category": "Спина", "equipment": "machine", "primary_muscle": "lats", "secondary": {"biceps": 0.4, "back": 0.3}, "default_sets": 3, "default_reps": "10–15", "default_rest": 90},
    {"id": "seated_row", "name": "Тяга горизонтального блока", "category": "Спина", "equipment": "machine", "primary_muscle": "back", "secondary": {"lats": 0.3, "biceps": 0.4, "rear_delts": 0.3}, "default_sets": 3, "default_reps": "10–15", "default_rest": 90},
    {"id": "ohp", "name": "Жим штанги standing", "category": "Плечи", "equipment": "barbell", "primary_muscle": "front_delts", "secondary": {"side_delts": 0.5, "triceps": 0.5, "abs": 0.2}, "default_sets": 4, "default_reps": "6–10", "default_rest": 120},
    {"id": "lateral_raise", "name": "Разведение гантелей в стороны", "category": "Плечи", "equipment": "dumbbells", "primary_muscle": "side_delts", "secondary": {"front_delts": 0.2}, "default_sets": 3, "default_reps": "12–20", "default_rest": 60},
    {"id": "face_pull", "name": "Тяга каната к лицу", "category": "Плечи", "equipment": "machine", "primary_muscle": "rear_delts", "secondary": {"back": 0.3}, "default_sets": 3, "default_reps": "15–20", "default_rest": 60},
    {"id": "rear_delt_fly", "name": "Разведение в наклоне", "category": "Плечи", "equipment": "dumbbells", "primary_muscle": "rear_delts", "secondary": {"back": 0.2}, "default_sets": 3, "default_reps": "12–20", "default_rest": 60},
    {"id": "bicep_curl", "name": "Сгибание рук с гантелями", "category": "Руки", "equipment": "dumbbells", "primary_muscle": "biceps", "secondary": {}, "default_sets": 3, "default_reps": "10–15", "default_rest": 60},
    {"id": "tricep_pushdown", "name": "Разгибание рук на блоке", "category": "Руки", "equipment": "machine", "primary_muscle": "triceps", "secondary": {}, "default_sets": 3, "default_reps": "12–15", "default_rest": 60},
    {"id": "skullcrusher", "name": "Разгибание рук лёжа", "category": "Руки", "equipment": "barbell", "primary_muscle": "triceps", "secondary": {}, "default_sets": 3, "default_reps": "10–12", "default_rest": 75},
    {"id": "squat", "name": "Приседания со штангой", "category": "Ноги", "equipment": "barbell", "primary_muscle": "quads", "secondary": {"glutes": 0.6, "hamstrings": 0.3, "abs": 0.3}, "default_sets": 4, "default_reps": "8–12", "default_rest": 150},
    {"id": "leg_press", "name": "Жим ногами", "category": "Ноги", "equipment": "machine", "primary_muscle": "quads", "secondary": {"glutes": 0.5, "hamstrings": 0.3}, "default_sets": 4, "default_reps": "10–15", "default_rest": 120},
    {"id": "romanian_deadlift", "name": "Румынская тяга", "category": "Ноги", "equipment": "barbell", "primary_muscle": "hamstrings", "secondary": {"glutes": 0.7, "back": 0.3}, "default_sets": 4, "default_reps": "8–12", "default_rest": 120},
    {"id": "deadlift", "name": "Становая тяга", "category": "Ноги", "equipment": "barbell", "primary_muscle": "back", "secondary": {"glutes": 0.6, "hamstrings": 0.6, "quads": 0.3, "abs": 0.3}, "default_sets": 3, "default_reps": "5–8", "default_rest": 180},
    {"id": "lunge", "name": "Выпады", "category": "Ноги", "equipment": "dumbbells", "primary_muscle": "quads", "secondary": {"glutes": 0.6, "hamstrings": 0.3}, "default_sets": 3, "default_reps": "10 на ногу", "default_rest": 90},
    {"id": "leg_curl", "name": "Сгибание ног в тренажёре", "category": "Ноги", "equipment": "machine", "primary_muscle": "hamstrings", "secondary": {"calves": 0.2}, "default_sets": 3, "default_reps": "12–15", "default_rest": 75},
    {"id": "calf_raise", "name": "Подъём на носки", "category": "Ноги", "equipment": "machine", "primary_muscle": "calves", "secondary": {}, "default_sets": 4, "default_reps": "15–25", "default_rest": 60},
    {"id": "hip_thrust", "name": "Толчок таза", "category": "Ноги", "equipment": "barbell", "primary_muscle": "glutes", "secondary": {"hamstrings": 0.4, "quads": 0.2}, "default_sets": 4, "default_reps": "10–15", "default_rest": 120},
    {"id": "plank", "name": "Планка", "category": "Кор", "equipment": "bodyweight", "primary_muscle": "abs", "secondary": {"front_delts": 0.2}, "default_sets": 3, "default_reps": "45 сек", "default_rest": 60},
    {"id": "cable_crunch", "name": "Скручивания на блоке", "category": "Кор", "equipment": "machine", "primary_muscle": "abs", "secondary": {}, "default_sets": 3, "default_reps": "12–20", "default_rest": 60},
    {"id": "hanging_leg_raise", "name": "Подъём ног в висе", "category": "Кор", "equipment": "bodyweight", "primary_muscle": "abs", "secondary": {}, "default_sets": 3, "default_reps": "10–15", "default_rest": 60},
]
