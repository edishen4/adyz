// КФА: база 1.2 + вклад шагов + вклад тренировок. Без двойного учёта.
export const TRAINING_TYPES = { strength: 1.0, cardio: 0.9, mixed: 1.0, light: 0.6 }
export const INTENSITIES = { low: 0.7, medium: 1.0, high: 1.35 }
const BASE = 1.2

export function calculateKfa({ steps = 7000, workouts = 3, minutes = 60, type = 'mixed', intensity = 'medium' } = {}) {
  const s = Math.max(0, Number(steps) || 0)
  const w = Math.max(0, Number(workouts) || 0)
  const m = Math.max(0, Math.min(240, Number(minutes) || 0))

  const stepContribution = 0.2 * (1 - Math.exp(-s / 9000))
  const sessionsFactor = 1 - Math.exp(-w / 3.5)
  const minutesFactor = Math.min(1, m / 60)
  let trainingContribution = 0.2 * sessionsFactor * minutesFactor * (TRAINING_TYPES[type] ?? 1) * (INTENSITIES[intensity] ?? 1)

  const raw = stepContribution + trainingContribution
  if (raw > 0.62) trainingContribution *= 0.62 / raw

  const kfa = Math.round(Math.min(1.9, Math.max(1.2, BASE + stepContribution + trainingContribution)) * 1000) / 1000
  const category = kfa < 1.35 ? 'Минимальная' : kfa < 1.5 ? 'Лёгкая' : kfa < 1.65 ? 'Умеренная' : kfa < 1.8 ? 'Высокая' : 'Очень высокая'
  const explanation = stepContribution >= trainingContribution
    ? `Основной вклад — повседневная активность (${s} шагов/день). Тренировки добавляют ${w}×${m} мин.`
    : `Основной вклад — тренировки (${w} раз в неделю по ${m} мин). Шаги: ${s} в день.`

  return { kfa, base: BASE, stepContribution, trainingContribution, category, explanation }
}
