import { useEffect, useState } from 'react'
import { Apple, ArrowRight, Bell, ChevronLeft, ChevronRight, ClipboardList, Dumbbell, Flame, Info, Play, Quote, UserRound, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { QUOTES } from '../data/quotes'
import { localDb } from '../services/localDatabase'
import { api } from '../services/apiClient'
import { plural } from '../lib/format'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'

export default function HomeScreen({ onNavigate, onOpenProgram }) {
  const { profile, history } = useApp()
  const firstName = profile.name?.split(' ')[0] ?? 'Алекс'
  const latest = history[0]
  const [lastWeightDate, setLastWeightDate] = useState(null)
  const [hasPlans, setHasPlans] = useState(false)
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [showGuide, setShowGuide] = useState(() => {
    try { return localStorage.getItem('adyz-guide-seen') !== '1' } catch { return true }
  })

  const closeGuide = () => {
    setShowGuide(false)
    try { localStorage.setItem('adyz-guide-seen', '1') } catch { /* ignore */ }
  }

  useEffect(() => {
    localDb.getWeightLogs().then((logs) => setLastWeightDate(logs[0]?.date ?? null)).catch(() => {})
  }, [])

  useEffect(() => {
    api.availablePlans().then((items) => setHasPlans(Boolean(items?.length))).catch(() => setHasPlans(false))
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setQuoteIndex((index) => (index + 1) % QUOTES.length), 8000)
    return () => clearInterval(timer)
  }, [])

  const daysSinceWeight = lastWeightDate
    ? Math.floor((Date.now() - new Date(lastWeightDate).getTime()) / 86400000)
    : 999

  return (
    <div className="stack home-stack">
      <section className="greeting animate-in">
        <h2>Привет, {firstName}!</h2>
        <p>Продолжаем путь к телу мечты.</p>
      </section>

      {showGuide && (
        <Card className="guide-card animate-in">
          <div className="guide-card__head">
            <span><Info size={17} /> С чего начать</span>
            <button type="button" className="icon-btn icon-btn--plain" onClick={closeGuide} aria-label="Скрыть подсказку"><X size={16} /></button>
          </div>
          <div className="guide-card__steps">
            <button type="button" onClick={() => onNavigate('workouts')}><b>1</b><span>Откройте тренировку, которую назначил тренер</span><ArrowRight size={15} /></button>
            <button type="button" onClick={() => onNavigate('nutrition')}><b>2</b><span>Уточните шаги и тренировки — там посчитается КБЖУ</span><ArrowRight size={15} /></button>
            <button type="button" onClick={() => onNavigate('profile')}><b>3</b><span>Раз в неделю записывайте вес, чтобы видеть прогресс</span><ArrowRight size={15} /></button>
          </div>
        </Card>
      )}

      {daysSinceWeight >= 7 && (
        <button type="button" className="weigh-reminder animate-in" onClick={() => onNavigate('profile')}>
          <Bell size={17} /> <span>Напоминание недели: пора взвеситься и записать вес в профиле</span>
        </button>
      )}

      <Card className="quote-card animate-in animate-in--1">
        <div className="quote-card__head">
          <span><Quote size={15} /> МЫСЛИ ВЕЛИКИХ</span>
          <span className="quote-card__counter">{quoteIndex + 1} / {QUOTES.length}</span>
        </div>
        <p className="quote-card__original" key={`orig-${quoteIndex}`}>«{QUOTES[quoteIndex].original}»</p>
        <p className="quote-card__translation">{QUOTES[quoteIndex].translation}</p>
        <div className="quote-card__footer">
          <b>— {QUOTES[quoteIndex].author}</b>
          <div className="quote-card__nav">
            <button type="button" onClick={() => setQuoteIndex((quoteIndex - 1 + QUOTES.length) % QUOTES.length)} aria-label="Предыдущая цитата"><ChevronLeft size={16} /></button>
            <button type="button" onClick={() => setQuoteIndex((quoteIndex + 1) % QUOTES.length)} aria-label="Следующая цитата"><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="quote-card__dots">
          {QUOTES.map((item, index) => (
            <button key={`${item.author}-${index}`} type="button" className={index === quoteIndex ? 'active' : ''} onClick={() => setQuoteIndex(index)} aria-label={`Цитата ${index + 1}`} />
          ))}
        </div>
      </Card>

      <button type="button" className="promo-card animate-in animate-in--2" onClick={() => onNavigate('workouts')}>
        <span className="promo-card__photo" />
        <span className="promo-card__content">
          <span className="promo-card__title">СИЛЬНЕЕ.<br />ВЫНОСЛИВЕЕ.<br />ЛУЧШЕ.</span>
          <span className="promo-card__cta">Открыть тренировки <ArrowRight size={16} /></span>
        </span>
      </button>

      <section className="animate-in animate-in--3">
        <SectionHeader title="Сегодняшняя тренировка" />
        {latest ? (
          <Card className="today-card">
            <div className="today-card__body">
              <span className="today-card__thumb" />
              <div className="today-card__info">
                <h3>{latest.title}</h3>
                <p><Flame size={14} /> 45 мин · {latest.exerciseIds.length} {plural(latest.exerciseIds.length, 'упражнение', 'упражнения', 'упражнений')}</p>
              </div>
            </div>
            <button type="button" className="btn btn--primary full-width" onClick={() => onOpenProgram(latest)}>
              Начать тренировку <Play size={16} fill="currentColor" />
            </button>
          </Card>
        ) : (
          <Card className="muted-card">Программ пока нет. Создайте первую в разделе «Тренировки».</Card>
        )}
      </section>

      <section className="animate-in animate-in--4">
        <SectionHeader title="Быстрый переход" />
        <div className="quick-grid">
          <button type="button" className="quick-tile" onClick={() => onNavigate('nutrition')}>
            <Apple size={21} /> <span>Питание</span>
          </button>
          {hasPlans && (
            <button type="button" className="quick-tile" onClick={() => onNavigate('workouts')}>
              <ClipboardList size={21} /> <span>Моя тренировка</span>
            </button>
          )}
          <button type="button" className="quick-tile" onClick={() => onNavigate('workouts')}>
            <Dumbbell size={21} /> <span>Тренировки</span>
          </button>
          <button type="button" className="quick-tile" onClick={() => onNavigate('about')}>
            <UserRound size={21} /> <span>Автор</span>
          </button>
        </div>
      </section>
    </div>
  )
}
