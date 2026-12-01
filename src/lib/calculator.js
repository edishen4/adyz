import { goals } from '../config/constants'
import { calculateKfa } from './activity'

export const isMinor = (profile) => Number(profile.age) > 0 && Number(profile.age) < 18

/**
 * Расчёт по формуле Миффлина — Сан Жеора.
 * Для несовершеннолетних возвращает null: индивидуальные цели им не рассчитываются.
 */
export function calculateNeeds(profile, goalId = 'maintain', options = {}) {
  const {
    workoutsPerWeek = profile.workouts_per_week ?? 3,
    avgSteps = profile.avg_steps ?? 7000,
    workoutMinutes = profile.workout_minutes ?? 60,
    workoutType = profile.workout_type ?? 'mixed',
    intensity = profile.intensity ?? 'medium',
    weightTrend = 'stalled',
  } = options
  const age = Number(profile.age)
  const height = Number(profile.height)
  const weight = Number(profile.weight)

  if (isMinor(profile) || !age || !height || !weight) return null

  const base = 10 * weight + 6.25 * height - 5 * age
  const bmr = Math.round(base + (profile.gender === 'female' ? -161 : 5))
  const activity = calculateKfa({
    steps: avgSteps, workouts: workoutsPerWeek, minutes: workoutMinutes, type: workoutType, intensity,
  })
  const tdee = Math.round(bmr * activity.kfa)

  const goal = goals.find((item) => item.id === goalId) ?? goals[1]
  let adjustment = 0
  let adjustmentReason = ''
  if (goalId === 'maintain') {
    if (weightTrend === 'stalled') adjustmentReason = 'Вес держится — это хорошо, цель без изменений'
    if (weightTrend === 'up') { adjustment = -150; adjustmentReason = 'Вес растёт — уменьшаем цель на 150 ккал' }
    if (weightTrend === 'down') { adjustment = 150; adjustmentReason = 'Вес снижается — добавляем 150 ккал' }
  } else if (goalId === 'cut') {
    if (weightTrend === 'fast_up') {
      adjustment = -150
      adjustmentReason = 'Вес растёт слишком быстро — убавляем 150 ккал'
    } else if (weightTrend === 'stalled' || weightTrend === 'up') {
      adjustment = -150
      adjustmentReason = 'Вес встал — убавляем 150 ккал'
    }
  } else if (goalId === 'gain' || goalId === 'strength') {
    if (weightTrend === 'fast_up') {
      adjustment = -150
      adjustmentReason = 'Вес растёт слишком быстро — убавляем 150 ккал'
    } else if (weightTrend === 'stalled' || weightTrend === 'down') {
      adjustment = 150
      adjustmentReason = 'Вес встал — добавляем 150 ккал'
    }
  }

  const calories = Math.max(1200, Math.round(tdee * goal.factor) + adjustment)
  const protein = Math.round(weight * goal.protein)
  const fat = Math.round(weight * goal.fat)
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))

  return { bmr, tdee, calories, protein, fat, carbs, goalName: goal.name, adjustment, adjustmentReason, activity }
}
