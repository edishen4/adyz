import { Apple, Bell, Dumbbell, Home, Settings, User, UserRound } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import Logo from '../ui/Logo'
import SyncIndicator from './SyncIndicator'

const NAV_ITEMS = [
  { id: 'home', name: 'Главная', icon: Home, title: 'Главная' },
  { id: 'workouts', name: 'Тренировки', icon: Dumbbell, title: 'Тренировки' },
  { id: 'nutrition', name: 'Питание', icon: Apple, title: 'Питание' },
  { id: 'profile', name: 'Профиль', icon: User, title: 'Профиль' },
]

export default function AppShell({ screen, onNavigate, children }) {
  const { profile, avatar } = useApp()
  const current = NAV_ITEMS.find((item) => item.id === screen) ?? NAV_ITEMS[0]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="sidebar__brand" onClick={() => onNavigate('home')}>
          <Logo />
        </button>
        <nav className="sidebar__nav">
          {NAV_ITEMS.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${screen === id ? 'nav-item--active' : ''}`.trim()}
              onClick={() => onNavigate(id)}
            >
              <Icon size={20} strokeWidth={screen === id ? 2.3 : 1.8} />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar__footer">
          <span className="avatar avatar--sm" style={{ backgroundImage: `url(${avatar || '/images/avatar.jpg'})` }} />
          <div>
            <div className="sidebar__user">{profile.name}</div>
            <div className="sidebar__hint">{profile.userId ?? 'ADYZ2247'}</div>
          </div>
          <button type="button" className="icon-btn icon-btn--plain" onClick={() => onNavigate('profile')} aria-label="Настройки">
            <Settings size={17} />
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button type="button" className="topbar__brand" onClick={() => onNavigate('home')} aria-label="ADYZ — на главную">
            <Logo />
          </button>
          <div className="topbar__right">
            <button type="button" className="author-link" onClick={() => onNavigate('about')}>
              <UserRound size={15} /> <span>Об авторе</span>
            </button>
            <SyncIndicator />
            <span className="topbar__bell" aria-hidden="true"><Bell size={20} /></span>
            <button
              type="button"
              className="avatar"
              style={{ backgroundImage: `url(${avatar || '/images/avatar.jpg'})` }}
              onClick={() => onNavigate('profile')}
              aria-label="Открыть профиль"
            />
          </div>
        </header>
        <div className="screen-heading">
          <h1>{current.title}</h1>
        </div>

        <main key={screen} className="screen">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Навигация">
        {NAV_ITEMS.map(({ id, name, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`bottom-nav__item ${screen === id ? 'bottom-nav__item--active' : ''}`.trim()}
            onClick={() => onNavigate(id)}
            aria-current={screen === id ? 'page' : undefined}
          >
            <Icon size={21} strokeWidth={screen === id ? 2.4 : 1.8} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
