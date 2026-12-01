import { MUSCLES, MUSCLE_IDS, MUSCLE_NAMES } from '../data/builderCatalog'

export const LIMITS = {
  min: 4,
  recommendedMin: 8,
  recommendedMax: 12,
  warning: 16,
  hard: 20,
}

export const fmt = (value) => Number(value || 0).toFixed(1).replace('.', ',')

export function exerciseLoad(exercise) {
  const sets = Number(exercise.sets) || 0
  const load = { [exercise.primary_muscle]: sets }
  Object.entries(exercise.secondary || {}).forEach(([muscle, coefficient]) => {
    load[muscle] = (load[muscle] || 0) + sets * Number(coefficient)
  })
  return load
}

export function computeVolume(days) {
  const volume = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0]))
  ;(days || []).forEach((day) => {
    ;(day.exercises || []).forEach((exercise) => {
      Object.entries(exerciseLoad(exercise)).forEach(([muscle, sets]) => {
        if (muscle in volume) volume[muscle] += sets
      })
    })
  })
  return volume
}

export function perSessionVolume(days) {
  return (days || []).map((day, index) => {
    const volume = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0]))
    ;(day.exercises || []).forEach((exercise) => {
      Object.entries(exerciseLoad(exercise)).forEach(([muscle, sets]) => {
        if (muscle in volume) volume[muscle] += sets
      })
    })
    return { dayIndex: index, name: day.name, volume }
  })
}

export function volumeStatus(value) {
  if (value === 0) return 'none'
  if (value < LIMITS.min) return 'under'
  if (value < LIMITS.recommendedMin) return 'low'
  if (value <= LIMITS.recommendedMax) return 'optimal'
  if (value <= LIMITS.warning) return 'high'
  return 'exceeded'
}

export function validateVolume(days, addedExercise = null) {
  const nextDays = addedExercise
    ? days.map((day, index) =>
        index === addedExercise.dayIndex
          ? { ...day, exercises: [...(day.exercises || []), addedExercise.exercise] }
          : day,
      )
    : days
  const volume = computeVolume(nextDays)
  const blockers = []
  MUSCLE_IDS.forEach((muscle) => {
    if (volume[muscle] > LIMITS.hard) {
      blockers.push({
        muscle,
        message: `Невозможно добавить ${addedExercise?.exercise?.sets ?? ''} подхода. ${MUSCLE_NAMES[muscle]} достиг установленного недельного лимита. Текущий объём: ${fmt(volume[muscle])} / ${LIMITS.hard}`,
      })
    }
  })
  return { ok: blockers.length === 0, blockers, volume }
}

export function analyzeProgram(days) {
  const issues = []
  const volume = computeVolume(days)
  const sessions = perSessionVolume(days)

  MUSCLE_IDS.forEach((muscle) => {
    const value = volume[muscle]
    const name = MUSCLE_NAMES[muscle]
    if (value === 0) {
      issues.push({ type: 'missing', muscle, level: 'warning',
        message: `Отсутствуют упражнения на ${name.toLowerCase()}.`,
        recommendation: 'Добавьте хотя бы одно базовое упражнение на эту мышечную группу.' })
    } else if (value < LIMITS.min) {
      issues.push({ type: 'under', muscle, level: 'warning',
        message: `Недостаточная нагрузка на ${name.toLowerCase()}. Сейчас ${fmt(value)} эффективных подходов в неделю.`,
        recommendation: `Добавьте подходы до минимального ориентира — ${LIMITS.min}.` })
    } else if (value < LIMITS.recommendedMin) {
      issues.push({ type: 'low', muscle, level: 'warning',
        message: `Объём для ${name.toLowerCase()} ниже рекомендуемого: ${fmt(value)} при ориентире ${LIMITS.recommendedMin}–${LIMITS.recommendedMax}.`,
        recommendation: 'Добавьте 1–2 подхода, чтобы войти в рекомендуемый диапазон.' })
    } else if (value > LIMITS.hard) {
      issues.push({ type: 'exceeded', muscle, level: 'error',
        message: `Превышен жёсткий лимит для ${name.toLowerCase()}: ${fmt(value)} / ${LIMITS.hard}.`,
        recommendation: 'Уменьшите количество подходов или смените упражнение.' })
    } else if (value > LIMITS.recommendedMax) {
      issues.push({ type: 'high', muscle, level: 'warning',
        message: `Высокий объём для ${name.toLowerCase()}: ${fmt(value)} подходов в неделю.`,
        recommendation: 'Следите за восстановлением и не добавляйте подходы без необходимости.' })
    }
  })

  const trained = Object.fromEntries(Object.entries(volume).filter(([, value]) => value > 0))
  const values = Object.values(trained)
  if (values.length > 1) {
    const max = Math.max(...values)
    const min = Math.min(...values)
    if (max / min >= 3) {
      const top = Object.keys(trained).find((key) => trained[key] === max)
      const low = Object.keys(trained).find((key) => trained[key] === min)
      issues.push({ type: 'uneven', muscle: top, level: 'warning',
        message: `Неравномерное распределение: ${MUSCLE_NAMES[top].toLowerCase()} — ${fmt(max)}, ${MUSCLE_NAMES[low].toLowerCase()} — ${fmt(min)} подходов.`,
        recommendation: 'Перераспределите объём в пользу отстающих мышечных групп.' })
    }
  }

  sessions.forEach((session) => {
    Object.entries(session.volume).forEach(([muscle, value]) => {
      if (value > 10) issues.push({ type: 'session_overload', muscle, level: 'warning',
        message: `Слишком большая нагрузка на ${MUSCLE_NAMES[muscle].toLowerCase()} в одной тренировке: ${fmt(value)} подходов.`,
        recommendation: 'Разнесите объём на разные дни недели.' })
    })
  })

  const trainedDays = Object.fromEntries(MUSCLE_IDS.map((id) => [id, []]))
  sessions.forEach((session) => {
    Object.entries(session.volume).forEach(([muscle, value]) => {
      if (value > 0) trainedDays[muscle].push(session.dayIndex)
    })
  })
  Object.entries(trainedDays).forEach(([muscle, days]) => {
    days.sort((a, b) => a - b)
    for (let i = 1; i < days.length; i += 1) {
      if (days[i] - days[i - 1] <= 1) {
        issues.push({ type: 'recovery', muscle, level: 'warning',
          message: `Недостаточно восстановления: ${MUSCLE_NAMES[muscle].toLowerCase()} нагружается в соседние дни.`,
          recommendation: 'Оставьте хотя бы один день отдыха между тренировками этой группы.' })
        break
      }
    }
  })

  return issues
}

export function programScore(volume, issues) {
  const values = Object.values(volume)
  const optimal = values.filter((value) => value >= LIMITS.recommendedMin && value <= LIMITS.recommendedMax).length
  const trained = values.filter((value) => value > 0).length
  const base = trained ? Math.round((optimal / Math.max(trained, 1)) * 100) : 0
  const penalty = issues.filter((issue) => issue.level === 'error').length * 20 + issues.filter((issue) => issue.type === 'missing').length * 4
  return Math.max(0, Math.min(100, base - penalty))
}
