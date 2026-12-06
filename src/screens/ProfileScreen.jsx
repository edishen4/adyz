import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bell, CalendarDays, Check, ChevronRight, Dumbbell, History, ImagePlus, LogOut, Scale, Settings2, TrendingDown, UserRound } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import TrainerPanel from '../components/trainer/TrainerPanel'
import { localDb } from '../services/localDatabase'
import { saveWeightLogOffline } from '../services/syncEngine'
import { formatDate, plural } from '../lib/format'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'

export default function ProfileScreen({ onOpenProgram, onNavigate, onLogout }) {
  const { profile, subscription, updateProfile, history, avatar, setAvatar } = useApp()
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(profile)
  const [weights, setWeights] = useState([])
  const [weightForm, setWeightForm] = useState({ weight: profile.weight ?? 78, date: new Date().toISOString().slice(0, 10), note: '' })
  const [weightNotice, setWeightNotice] = useState('')
  const historyRef = useRef(null)
  const weightRef = useRef(null)
  const editorRef = useRef(null)

  useEffect(() => setForm(profile), [profile])

  const loadWeights = async () => setWeights(await localDb.getWeightLogs())
  useEffect(() => { loadWeights() }, [])

  const openEditor = () => setEditing(true)
  useEffect(() => {
    if (editing) editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editing])

  const lastWeight = weights[0]
  const daysSinceWeight = lastWeight
    ? Math.floor((Date.now() - new Date(lastWeight.date).getTime()) / 86400000)
    : 999
  const needsWeighIn = daysSinceWeight >= 7
  const chartPoints = [...weights].reverse()

  const saveWeight = async () => {
    await saveWeightLogOffline({
      id: `weight-${Date.now()}`,
      weight_kg: Number(weightForm.weight),
      date: weightForm.date,
      note: weightForm.note,
    })
    setWeightNotice('Вес записан')
    await loadWeights()
  }

  const completed = history.filter((item) => item.completed).length
  const isTrainer = user?.role === 'trainer'
  const weightDelta = weights.length >= 2
    ? Number(weights[0].weight_kg) - Number(weights[1].weight_kg)
    : -4
  const goal = profile.goal || 'cut'
  const progressGood = goal === 'cut' ? weightDelta < 0 : goal === 'gain' || goal === 'strength' ? weightDelta > 0 : Math.abs(weightDelta) < 1
  const progressLabel = `${weightDelta > 0 ? '+' : ''}${Number(weightDelta.toFixed(1))} кг`

  const save = () => {
    updateProfile({
      ...form,
      name: form.name.trim() || 'Пользователь',
      age: Number(form.age) || profile.age,
      height: Number(form.height) || profile.height,
      weight: Number(form.weight) || profile.weight,
    })
    setEditing(false)
  }

  const scrollTo = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="stack">
      <Card className="profile-hero animate-in">
        <span className="profile-hero__avatar" style={{ backgroundImage: `url(${avatar || '/images/avatar.jpg'})` }} />
        <div className="profile-hero__info">
          <h2>{profile.name}</h2>
          <p>ID: {profile.userId ?? 'ADYZ2247'}</p>
        </div>
        <button type="button" className="icon-btn" aria-label="Редактировать профиль" onClick={openEditor}><Settings2 size={19} /></button>
      </Card>

      <div className="profile-stats animate-in animate-in--1">
        <div><b>{completed}</b><small>Тренировок выполнено</small></div>
        <div><b>{weights.length}</b><small>{plural(weights.length, 'взвешивание', 'взвешивания', 'взвешиваний')}</small></div>
        <div><b className={progressGood ? 'profile-stats__green' : 'profile-stats__red'}>{progressLabel}</b><small>Прогресс</small></div>
      </div>

      <Card className={`subscription-card animate-in animate-in--2 ${subscription?.status === 'active' ? 'subscription-card--active' : ''}`}>
        <div className="subscription-card__head">
          <span className="subscription-card__icon"><CalendarDays size={18} /></span>
          <div>
            <h3>{isTrainer ? 'Безлимитный доступ' : 'Подписка и доступ'}</h3>
            <p>{isTrainer ? 'Тренер · полный доступ ко всем разделам' : subscription?.status === 'active' ? `Активна до ${formatDate(subscription.ends_at)}` : 'Доступ истёк — обратитесь к тренеру'}</p>
          </div>
          <span className={`subscription-card__badge ${subscription?.status === 'active' || isTrainer ? 'subscription-card__badge--on' : ''}`}>
            {isTrainer ? 'ТРЕНЕР' : subscription?.status === 'active' ? 'АКТИВНА' : 'ИСТЕКЛА'}
          </span>
        </div>
        {!isTrainer && subscription && (
          <>
            <div className="subscription-card__numbers">
              <div><b>{subscription.days_left ?? 0}</b><small>{plural(subscription.days_left ?? 0, 'день остался', 'дня осталось', 'дней осталось')}</small></div>
              <div><b>{subscription.months}</b><small>{plural(subscription.months, 'месяц', 'месяца', 'месяцев')}</small></div>
            </div>
            <div className="subscription-card__bar"><span style={{ width: `${Math.max(4, Math.min(100, subscription.status === 'active' ? ((subscription.months * 30 - subscription.days_left) / (subscription.months * 30)) * 100 : 100))}%` }} /></div>
          </>
        )}
      </Card>

      <Card className="profile-menu animate-in animate-in--2">
        <button type="button" className="profile-menu__row" onClick={openEditor}>
          <span><UserRound size={18} /></span><b>Редактировать профиль</b><ChevronRight size={17} />
        </button>
        <button type="button" className="profile-menu__row" onClick={() => onNavigate?.('workouts')}>
          <span><Dumbbell size={18} /></span><b>Мои программы</b><ChevronRight size={17} />
        </button>
        <button type="button" className="profile-menu__row" onClick={() => scrollTo(historyRef)}>
          <span><History size={18} /></span><b>История</b><ChevronRight size={17} />
        </button>
      </Card>

      <button type="button" className="logout-btn" onClick={onLogout}>
        <LogOut size={17} /> Выйти из аккаунта
      </button>

      <section ref={weightRef} className="weight-section animate-in animate-in--2">
        <SectionHeader title="Мониторинг веса" subtitle="Взвешивайтесь каждую неделю" />
        {needsWeighIn && (
          <button type="button" className="weigh-reminder" onClick={() => scrollTo(weightRef)}>
            <Bell size={17} /> <span>Похоже, прошла неделя. Напоминаем: пора взвеситься</span>
          </button>
        )}
        <Card className="weight-card">
          <div className="weight-card__head">
            <span className="weight-card__icon"><Scale size={18} /></span>
            <div>
              <h3>Последний вес</h3>
              <p>{lastWeight ? `${lastWeight.weight_kg} кг · ${formatDate(`${lastWeight.date}T12:00:00`)}` : 'Записей пока нет'}</p>
            </div>
            {lastWeight && <TrendingDown size={17} className="weight-card__trend" />}
          </div>

          {chartPoints.length > 1 && (
            <div className="weight-chart">
              <svg viewBox="0 0 300 110" preserveAspectRatio="none" aria-label="График веса">
                {(() => {
                  const values = chartPoints.map((item) => Number(item.weight_kg))
                  const min = Math.min(...values)
                  const max = Math.max(...values)
                  const span = max - min || 1
                  const coords = values.map((value, index) => {
                    const x = 10 + (index / Math.max(values.length - 1, 1)) * 280
                    const y = 95 - ((value - min) / span) * 75
                    return [x, y]
                  })
                  return (
                    <>
                      <polyline points={coords.map((point) => point.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
                      {coords.map(([x, y], index) => <circle key={index} cx={x} cy={y} r="3.5" fill="var(--accent)" />)}
                    </>
                  )
                })()}
              </svg>
              <div className="weight-chart__labels">
                <span>{chartPoints[0]?.date}</span>
                <span>{chartPoints[chartPoints.length - 1]?.date}</span>
              </div>
            </div>
          )}

          <div className="weight-form">
            <label className="field"><span className="field__label">Вес, кг</span><input className="input" type="number" step="0.1" value={weightForm.weight} onChange={(e) => setWeightForm({ ...weightForm, weight: e.target.value })} /></label>
            <label className="field"><span className="field__label">Дата</span><input className="input" type="date" value={weightForm.date} onChange={(e) => setWeightForm({ ...weightForm, date: e.target.value })} /></label>
            <Button onClick={saveWeight}><Check size={16} /> Записать</Button>
          </div>
          {weightNotice && <div className="builder-notice">{weightNotice}</div>}
        </Card>
      </section>

      {editing && (
        <section ref={editorRef} className="animate-in">
          <SectionHeader title="Редактировать профиль" action="Готово" onAction={() => setEditing(false)} />
          <Card className="profile-form">
            <label className="avatar-upload">
              <span className="profile-hero__avatar profile-hero__avatar--edit" style={{ backgroundImage: `url(${avatar || '/images/avatar.jpg'})` }} />
              <span><ImagePlus size={16} /> Сменить фото</span>
              <input type="file" accept="image/*" onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => setAvatar(String(reader.result))
                reader.readAsDataURL(file)
              }} />
            </label>
            <label className="field field--full">
              <span className="field__label">Имя</span>
              <input className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <div className="chip-row">
              <button type="button" className={`chip ${form.gender === 'male' ? 'chip--active' : ''}`.trim()} onClick={() => setForm({ ...form, gender: 'male' })}>Мужской</button>
              <button type="button" className={`chip ${form.gender === 'female' ? 'chip--active' : ''}`.trim()} onClick={() => setForm({ ...form, gender: 'female' })}>Женский</button>
            </div>
            <label className="field">
              <span className="field__label">Возраст</span>
              <input className="input" type="number" min="1" max="100" value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} />
            </label>
            <label className="field">
              <span className="field__label">Рост, см</span>
              <input className="input" type="number" min="50" max="250" value={form.height} onChange={(event) => setForm({ ...form, height: event.target.value })} />
            </label>
            <label className="field">
              <span className="field__label">Вес, кг</span>
              <input className="input" type="number" min="20" max="300" value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} />
            </label>
            <label className="field field--full">
              <span className="field__label">Цель</span>
              <select className="input input--select" value={form.goal || 'cut'} onChange={(event) => setForm({ ...form, goal: event.target.value })}>
                <option value="cut">Похудение</option>
                <option value="maintain">Поддержание</option>
                <option value="gain">Набор массы</option>
                <option value="strength">Сила</option>
              </select>
            </label>
            <Button className="full-width" onClick={save}><Check size={18} /> Сохранить изменения</Button>
          </Card>
        </section>
      )}

      <section ref={historyRef} className="animate-in animate-in--3">
        <SectionHeader title="История тренировок" subtitle={`${completed} завершено · ${history.length} программ`} />
        {history.length ? (
          <div className="history-list">
            {history.map((item) => (
              <button key={item.id} type="button" className="history-row" onClick={() => onOpenProgram(item)}>
                <span className={`history-row__icon ${item.completed ? 'history-row__icon--done' : ''}`}>
                  {item.completed ? <Check size={18} /> : <Dumbbell size={18} />}
                </span>
                <span className="history-row__body">
                  <b>{item.title}</b>
                  <small>{formatDate(item.date)} · {item.exerciseIds.length} упражнений</small>
                </span>
                <span className={`history-row__status ${item.completed ? 'history-row__status--done' : ''}`}>
                  {item.completed ? 'Готово' : 'В работе'}
                </span>
                <ArrowRight size={16} className="history-row__arrow" />
              </button>
            ))}
          </div>
        ) : <Card className="muted-card">История пуста. Создайте программу в разделе «Тренировки».</Card>}
      </section>

      {isTrainer && <TrainerPanel onNavigate={onNavigate} />}
    </div>
  )
}
