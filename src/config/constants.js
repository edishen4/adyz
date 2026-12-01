// Справочники приложения. Не являются пользовательскими данными.

export const activityLevels = [
  { id: 'low', name: 'Минимальная', description: 'Сидячая работа, почти без тренировок', factor: 1.2 },
  { id: 'light', name: 'Лёгкая', description: '1–3 тренировки в неделю', factor: 1.375 },
  { id: 'moderate', name: 'Умеренная', description: '3–5 тренировок в неделю', factor: 1.55 },
  { id: 'high', name: 'Высокая', description: '6–7 тренировок в неделю', factor: 1.725 },
  { id: 'veryHigh', name: 'Очень высокая', description: 'Тяжёлая работа или 2 тренировки в день', factor: 1.9 },
]

export const goals = [
  { id: 'cut', name: 'Похудение', factor: 0.85, protein: 2.0, fat: 0.8 },
  { id: 'maintain', name: 'Поддержание', factor: 1, protein: 1.8, fat: 1.0 },
  { id: 'gain', name: 'Набор массы', factor: 1.12, protein: 1.8, fat: 1.0 },
  { id: 'strength', name: 'Сила', factor: 1.02, protein: 1.9, fat: 0.9 },
]
