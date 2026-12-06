import { useEffect, useMemo, useState } from 'react'
import { Activity, Apple, ArrowRight, Check, Flame, ShieldCheck, Sparkles } from 'lucide-react'
import { BALANCE_TIPS, DISTRIBUTION_TIPS, MACROS } from '../data/nutrition'
import { FATSECRET_GUIDE } from '../data/fatsecretGuide'
import { goals } from '../config/constants'
import { calculateNeeds, isMinor } from '../lib/calculator'
import { useApp } from '../context/AppContext'
import { localDb } from '../services/localDatabase'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'
import SegmentedTabs from '../components/ui/SegmentedTabs'
import GoalSheet from '../components/nutrition/GoalSheet'

const decimal = (value) => Number(value ?? 0).toFixed(3).replace('.', ',')

const TABS = [
  { id: 'kbju', name: 'КБЖУ' },
  { id: 'foods', name: 'Продукты' },
  { id: 'tips', name: 'Рекомендации' },
]

export default function NutritionScreen() {
  const { profile, updateProfile } = useApp()
  const [tab, setTab] = useState('kbju')
  const [goal, setGoal] = useState(profile.goal || 'cut')
  const [goalSheet, setGoalSheet] = useState(false)
  const [workouts, setWorkouts] = useState(String(profile.workouts_per_week ?? 3))
  const [steps, setSteps] = useState(String(profile.avg_steps ?? 7000))
  const [minutes, setMinutes] = useState(String(profile.workout_minutes ?? 60))
  const [workoutType, setWorkoutType] = useState(profile.workout_type ?? 'mixed')
  const [intensity, setIntensity] = useState(profile.intensity ?? 'medium')
  const [weightTrend, setWeightTrend] = useState('stalled')
  const [savedStamp, setSavedStamp] = useState(0)
  const [saveNotice, setSaveNotice] = useState('')
  const [showMacros, setShowMacros] = useState(false)

  useEffect(() => {
    localDb.getWeightLogs().then((logs) => {
      if (logs.length >= 2) {
        const delta = Number(logs[0].weight_kg) - Number(logs[1].weight_kg)
        const days = Math.max(1, (new Date(logs[0].date) - new Date(logs[1].date)) / 86400000)
        const perWeek = (delta / days) * 7
        if (Math.abs(perWeek) < 0.3) setWeightTrend('stalled')
        else if (perWeek > 0.5) setWeightTrend('fast_up')
        else if (perWeek > 0) setWeightTrend('up')
        else setWeightTrend('down')
      } else if (logs.length === 1) {
        const days = (Date.now() - new Date(logs[0].date).getTime()) / 86400000
        setWeightTrend(days >= 14 ? 'stalled' : 'down')
      }
    }).catch(() => {})
  }, [])

  // Если сервер обновил профиль — подтягиваем актуальные значения.
  useEffect(() => {
    setWorkouts(String(profile.workouts_per_week ?? 3))
    setSteps(String(profile.avg_steps ?? 7000))
  }, [profile.workouts_per_week, profile.avg_steps])

  useEffect(() => {
    if (profile.goal && profile.goal !== goal) setGoal(profile.goal)
  }, [profile.goal])

  const minor = isMinor(profile)
  const result = calculateNeeds(profile, goal, {
    workoutsPerWeek: Number(workouts) || 0,
    avgSteps: Number(steps) || 0,
    workoutMinutes: Number(minutes) || 0,
    workoutType,
    intensity,
    weightTrend,
  })
  const goalName = goals.find((item) => item.id === goal)?.name ?? 'Поддержание'
  const deficit = result ? Math.abs(result.tdee - result.calories) : 0

  // savedStamp нужен, чтобы пересчёт гарантированно сработал после сохранения.
  void savedStamp

  const ringGradient = useMemo(() => {
    if (!result) return 'conic-gradient(#2b2b2b 0 100%)'
    const p = result.protein * 4
    const f = result.fat * 9
    const c = result.carbs * 4
    const total = Math.max(p + f + c, 1)
    const pEnd = (p / total) * 100
    const fEnd = ((p + f) / total) * 100
    return `conic-gradient(var(--protein) 0 ${pEnd}%, var(--fat) ${pEnd}% ${fEnd}%, var(--carbs) ${fEnd}% 100%)`
  }, [result])

  const saveActivity = async () => {
    await updateProfile({
      workouts_per_week: Number(workouts) || 0,
      avg_steps: Number(steps) || 0,
      workout_minutes: Number(minutes) || 0,
      workout_type: workoutType,
      intensity,
    })
    setSavedStamp(Date.now())
    setSaveNotice('Параметры сохранены · КБЖУ пересчитано')
  }

  return (
    <div className="stack">
      <SegmentedTabs options={TABS} value={tab} onChange={setTab} />

      {tab === 'kbju' && (
        <div className="stack animate-in">
          <Card className="calorie-card">
            <div className="calorie-ring" style={{ background: ringGradient }}>
              <div className="calorie-ring__inner">
                <b>{result ? result.calories : '—'}</b>
                <span>ккал</span>
              </div>
            </div>
            <div className="calorie-legend">
              <div><span style={{ background: 'var(--protein)' }} /> <b>Белки</b> <strong>{result ? `${result.protein} г` : '—'}</strong></div>
              <div><span style={{ background: 'var(--fat)' }} /> <b>Жиры</b> <strong>{result ? `${result.fat} г` : '—'}</strong></div>
              <div><span style={{ background: 'var(--carbs)' }} /> <b>Углеводы</b> <strong>{result ? `${result.carbs} г` : '—'}</strong></div>
            </div>
          </Card>

          {result?.adjustment_reason && (
            <div className={`adjustment-note ${result.adjustment === 0 ? 'adjustment-note--ok' : ''}`}>
              <Flame size={16} /> {result.adjustment_reason}{result.adjustment !== 0 ? ` · ${result.adjustment > 0 ? '+' : ''}${result.adjustment} ккал` : ''}
            </div>
          )}

          {minor ? (
            <div className="safety-note">
              <ShieldCheck size={22} />
              <div>
                <h4>Только для взрослых</h4>
                <p>Индивидуальные цели по калориям и БЖУ для несовершеннолетних не рассчитываются. Обратитесь к квалифицированному специалисту.</p>
              </div>
            </div>
          ) : (
            <>
              <button type="button" className="goal-summary" onClick={() => setGoalSheet(true)}>
                <span className="goal-summary__icon"><Flame size={19} /></span>
                <span className="goal-summary__body">
                  <span><small>Цель</small><b>{goalName}</b></span>
                  <span className="goal-summary__divider" />
                  <span><small>Дефицит / избыток</small><b>≈ {deficit} ккал</b></span>
                </span>
                <ArrowRight size={17} />
              </button>

              <Card className="activity-card">
                <div className="activity-card__head">
                  <span><Activity size={17} /></span>
                  <div>
                    <h3>Ваша активность</h3>
                    <p>КФА {decimal(result?.activity?.kfa)} · {result?.activity?.category}</p>
                  </div>
                </div>
                <p className="activity-card__hint">{result?.activity?.explanation}</p>
                <div className="activity-card__bars">
                  <div><span>Шаги</span><i><b style={{ width: `${Math.min(100, (result?.activity?.stepContribution ?? 0) / 0.4 * 100)}%` }} /></i><strong>+{decimal(result?.activity?.stepContribution)}</strong></div>
                  <div><span>Тренировки</span><i><b style={{ width: `${Math.min(100, (result?.activity?.trainingContribution ?? 0) / 0.4 * 100)}%` }} /></i><strong>+{decimal(result?.activity?.trainingContribution)}</strong></div>
                </div>
              </Card>

              {goal === 'strength' && (
                <div className="strength-note">
                  <Flame size={16} />
                  <span>При цели «Сила» калории не занижаются: вес должен постепенно расти вместе с результатом. Подходящесть нормы проверяем по динамике в мониторинге веса — если вес стоит или падает, добавляем 150 ккал; если растёт слишком быстро — убавляем.</span>
                </div>
              )}

              <Card className="activity-inputs">
                <h3>Уточните активность</h3>
                <p>Возраст, рост и вес берутся из профиля. КФА считается только из шагов и тренировок — без субъективного уровня активности.</p>
                <label className="field">
                  <span className="field__label">Тренировок в неделю</span>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    value={workouts}
                    onFocus={(event) => { if (Number(event.target.value) === 0) setWorkouts('') }}
                    onChange={(event) => setWorkouts(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                    onBlur={() => { if (!workouts) setWorkouts('0') }}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Среднее число шагов в день</span>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    value={steps}
                    onFocus={(event) => { if (Number(event.target.value) === 0) setSteps('') }}
                    onChange={(event) => setSteps(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                    onBlur={() => { if (!steps) setSteps('0') }}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Длительность тренировки, мин</span>
                  <input className="input" type="text" inputMode="numeric" value={minutes}
                    onFocus={(e) => { if (Number(e.target.value) === 0) setMinutes('') }}
                    onChange={(e) => setMinutes(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                    onBlur={() => { if (!minutes) setMinutes('0') }} />
                </label>
                <label className="field">
                  <span className="field__label">Тип тренировок</span>
                  <select className="input input--select" value={workoutType} onChange={(e) => setWorkoutType(e.target.value)}>
                    <option value="strength">Силовые</option>
                    <option value="cardio">Кардио</option>
                    <option value="mixed">Смешанные</option>
                    <option value="light">Лёгкая активность</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field__label">Интенсивность</span>
                  <select className="input input--select" value={intensity} onChange={(e) => setIntensity(e.target.value)}>
                    <option value="low">Низкая</option>
                    <option value="medium">Средняя</option>
                    <option value="high">Высокая</option>
                  </select>
                </label>
                <button type="button" className="text-link" onClick={saveActivity}>Сохранить параметры</button>
                {saveNotice && <div className="builder-notice">{saveNotice}</div>}
              </Card>
            </>
          )}

          <section className="macro-section">
            <button
              type="button"
              className="macro-toggle"
              title="Белки — восстановление и рост мышц. Жиры — гормоны и энергия. Углеводы — топливо для тренировок."
              onClick={() => setShowMacros((value) => !value)}
              aria-expanded={showMacros}
            >
              <span><Sparkles size={16} /> Что такое БЖУ?</span>
              <small>{showMacros ? 'Свернуть' : 'Нажмите или наведите для подсказки'}</small>
            </button>
            {showMacros && (
              <div className="macro-list animate-in">
                {MACROS.map((macro) => (
                  <Card key={macro.id} className={`macro-card macro-card--${macro.accent}`}>
                    <div className="macro-card__head">
                      <span className="macro-card__dot" />
                      <div><h3>{macro.name}</h3><span className="macro-card__role">{macro.role}</span></div>
                    </div>
                    <p className="macro-card__text">{macro.description}</p>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'foods' && (
        <div className="stack animate-in">
          <SectionHeader title={FATSECRET_GUIDE.title} subtitle="Инструкция и скриншоты" />
          <p className="guide-intro">{FATSECRET_GUIDE.intro}</p>
          {FATSECRET_GUIDE.steps.map((step) => (
            <Card key={step.id} className="guide-step">
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              <img src={step.image} alt={step.title} />
            </Card>
          ))}
        </div>
      )}

      {tab === 'tips' && (
        <div className="stack animate-in">
          <SectionHeader title="Как распределять БЖУ" subtitle="Простые ориентиры на каждый день" />
          <Card className="tips-card">
            {DISTRIBUTION_TIPS.map((tip) => (
              <div key={tip} className="tip-row"><span><Check size={15} /></span><p>{tip}</p></div>
            ))}
          </Card>
          <SectionHeader title="Общие правила" />
          <Card className="tips-card">
            {BALANCE_TIPS.map((tip) => (
              <div key={tip} className="tip-row"><span><Check size={15} /></span><p>{tip}</p></div>
            ))}
          </Card>
          <div className="info-banner"><Sparkles size={18} /> Дневник еды ведётся в FatSecret — инструкция во вкладке «Продукты».</div>
          <button type="button" className="inline-cta" onClick={() => setTab('kbju')}><Apple size={18} /> Посмотреть КБЖУ <span>→</span></button>
        </div>
      )}

      <GoalSheet open={goalSheet} goal={goal} onSelect={(id) => { setGoal(id); updateProfile({ goal: id }) }} onClose={() => setGoalSheet(false)} />
    </div>
  )
}
