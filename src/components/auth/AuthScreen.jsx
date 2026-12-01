import { useState } from 'react'
import { ArrowRight, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react'
import Logo from '../ui/Logo'
import Button from '../ui/Button'
import Card from '../ui/Card'

export default function AuthScreen({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: 'client@adyz.app', password: 'adyz2026', full_name: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'login') await onLogin({ email: form.email, password: form.password })
      else await onRegister({ email: form.email, password: form.password, full_name: form.full_name })
    } catch (err) {
      setError(err.message || 'Не удалось войти')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-screen__glow" />
      <div className="auth-screen__inner">
        <Logo tagline />
        <h1 className="auth-screen__title">{mode === 'login' ? 'ВХОД В ADYZ' : 'РЕГИСТРАЦИЯ'}</h1>
        <p className="auth-screen__subtitle">
          {mode === 'login' ? 'Войдите, чтобы продолжить тренировки' : 'Создайте аккаунт подопечного'}
        </p>

        <Card className="auth-card">
          <form onSubmit={submit} className="auth-form">
            {mode === 'register' && (
              <label className="field field--full">
                <span className="field__label">Имя</span>
                <div className="auth-input"><UserRound size={17} />
                  <input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Ваше имя" required />
                </div>
              </label>
            )}
            <label className="field field--full">
              <span className="field__label">Email</span>
              <div className="auth-input"><Mail size={17} />
                <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" required />
              </div>
            </label>
            <label className="field field--full">
              <span className="field__label">Пароль</span>
              <div className="auth-input"><Lock size={17} />
                <input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Минимум 6 символов" required />
              </div>
            </label>

            {error && <div className="auth-error">{error}</div>}

            <Button type="submit" className="full-width" disabled={busy}>
              {busy ? 'Подождите...' : mode === 'login' ? 'Войти' : 'Создать аккаунт'} <ArrowRight size={17} />
            </Button>
          </form>

          <button type="button" className="auth-switch" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
            {mode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </button>
        </Card>

        <div className="auth-demo">
          <ShieldCheck size={16} />
          <span>Демо: подопечный <b>client@adyz.app</b> / <b>adyz2026</b>, тренер <b>coach@adyz.app</b> / <b>adyz2026</b></span>
        </div>
      </div>
    </div>
  )
}
