import { useCallback, useEffect, useState } from 'react'
import { Check, Plus, RotateCcw, ShieldCheck, Trash2, Users, Wrench } from 'lucide-react'
import { api } from '../../services/apiClient'
import { formatDate } from '../../lib/format'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Modal from '../ui/Modal'
import SectionHeader from '../ui/SectionHeader'

export default function TrainerPanel({ onNavigate }) {
  const [clients, setClients] = useState([])
  const [plans, setPlans] = useState([])
  const [assignments, setAssignments] = useState({})
  const [permissions, setPermissions] = useState({})
  const [form, setForm] = useState({ full_name: '', email: '', password: '', months: 1 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const list = await api.clients()
      setClients(list)
      const [availablePlans] = await Promise.all([api.importedPlans()])
      setPlans(availablePlans)

      const assignmentMap = {}
      const permissionMap = {}
      await Promise.all(list.map(async ({ user }) => {
        const [items, perms] = await Promise.all([
          api.clientAssignments(user.id).catch(() => []),
          api.clientPermissions(user.id).catch(() => ({})),
        ])
        assignmentMap[user.id] = items
        permissionMap[user.id] = perms
      }))
      setAssignments(assignmentMap)
      setPermissions(permissionMap)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const grant = async (clientId, months) => {
    setBusy(true)
    try {
      await api.grantSubscription(clientId, months, `Продление на ${months} мес.`)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const toggleEditAccess = async (client) => {
    setBusy(true)
    try {
      await api.setEditAccess(client.user.id, !client.user.can_edit_programs)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const togglePlansAccess = async (clientId) => {
    setBusy(true)
    try {
      await api.setPermission(clientId, 'plans', !permissions[clientId]?.plans)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const togglePlan = async (clientId, planId, enabled) => {
    setBusy(true)
    try {
      await api.assignPlan(clientId, planId, !enabled)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const toggleBuilderAccess = async (clientId) => {
    setBusy(true)
    try {
      await api.setPermission(clientId, 'builder', !permissions[clientId]?.builder)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const removeClient = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await api.deleteClient(deleteTarget.id)
      setDeleteTarget(null)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const revoke = async (clientId) => {
    setBusy(true)
    try {
      await api.revokeSubscription(clientId)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const create = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      await api.createClient(form)
      setForm({ full_name: '', email: '', password: '', months: 1 })
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <section className="trainer-panel">
      <SectionHeader
        title="Панель тренера"
        subtitle="Подопечные, подписки и доступ к программам"
        action="Создать программу"
        onAction={() => onNavigate?.('workouts')}
      />
      {error && <div className="auth-error">{error}</div>}

      {clients.length ? (
        <div className="client-list">
          {clients.map(({ user, subscription }) => {
            const clientAssignments = assignments[user.id] || []
            const clientPermissions = permissions[user.id] || {}
            return (
              <Card key={user.id} className="client-card">
                <div className="client-card__head">
                  <span className="client-card__avatar"><Users size={17} /></span>
                  <div>
                    <h4>{user.full_name}</h4>
                    <p>{user.email}</p>
                  </div>
                  <span className={`client-card__status client-card__status--${subscription?.status ?? 'none'}`}>
                    {subscription?.status === 'active' ? 'Активна' : subscription?.status === 'expired' ? 'Истекла' : 'Нет'}
                  </span>
                </div>
                {subscription && (
                  <p className="client-card__meta">
                    До {formatDate(subscription.ends_at)} · {subscription.days_left} дн. осталось
                  </p>
                )}

                <div className="client-card__section-label">ДОСТУП К РАЗДЕЛАМ</div>
                <div className="client-card__actions">
                  <Button size="sm" variant={clientPermissions.plans ? 'primary' : 'secondary'} onClick={() => togglePlansAccess(user.id)} disabled={busy}>
                    <ShieldCheck size={14} /> {clientPermissions.plans ? 'Планы открыты' : 'Открыть планы'}
                  </Button>
                  <Button size="sm" variant={clientPermissions.builder ? 'primary' : 'secondary'} onClick={() => toggleBuilderAccess(user.id)} disabled={busy}>
                    <Wrench size={14} /> {clientPermissions.builder ? 'Конструктор открыт' : 'Свой план'}
                  </Button>
                  <Button size="sm" variant={user.can_edit_programs ? 'primary' : 'secondary'} onClick={() => toggleEditAccess({ user })} disabled={busy}>
                    <ShieldCheck size={14} /> {user.can_edit_programs ? 'Права есть' : 'Дать права'}
                  </Button>
                </div>

                <div className="client-card__section-label">ПРОГРАММЫ</div>
                <div className="client-card__plans">
                  {plans.map((plan) => {
                    const assignment = clientAssignments.find((item) => item.plan_id === plan.id)
                    const enabled = Boolean(assignment?.enabled)
                    return (
                      <div key={plan.id} className="access-card__row">
                        <span>{plan.title}</span>
                        <Button size="sm" variant={enabled ? 'primary' : 'secondary'} onClick={() => togglePlan(user.id, plan.id, enabled)} disabled={busy}>
                          {enabled ? <Check size={14} /> : <Plus size={14} />} {enabled ? 'Доступ есть' : 'Дать доступ'}
                        </Button>
                      </div>
                    )
                  })}
                  {!plans.length && <p className="client-card__empty">Программ пока нет — создайте их в конструкторе.</p>}
                </div>

                <div className="client-card__section-label">ПОДПИСКА</div>
                <div className="client-card__actions">
                  <Button size="sm" onClick={() => grant(user.id, 1)} disabled={busy}><Plus size={14} /> 1 мес</Button>
                  <Button size="sm" onClick={() => grant(user.id, 3)} disabled={busy}><Plus size={14} /> 3 мес</Button>
                  <Button size="sm" variant="ghost" onClick={() => revoke(user.id)} disabled={busy}><RotateCcw size={14} /> Забрать</Button>
                  <Button size="sm" variant="danger" onClick={() => setDeleteTarget(user)} disabled={busy}><Trash2 size={14} /> Удалить</Button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : <Card className="muted-card">Подопечных пока нет. Добавьте первого ниже.</Card>}

      <Card className="client-create">
        <h3><Plus size={16} /> Добавить подопечного</h3>
        <form onSubmit={create}>
          <label className="field field--full">
            <span className="field__label">Имя</span>
            <input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </label>
          <label className="field field--full">
            <span className="field__label">Email</span>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label className="field field--full">
            <span className="field__label">Пароль</span>
            <input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={6} required />
          </label>
          <label className="field field--full">
            <span className="field__label">Доступ</span>
            <select className="input input--select" value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })}>
              <option value={1}>1 месяц</option>
              <option value={3}>3 месяца</option>
              <option value={6}>6 месяцев</option>
              <option value={12}>12 месяцев</option>
            </select>
          </label>
          <Button type="submit" className="full-width" disabled={busy}><Check size={17} /> Создать и открыть доступ</Button>
        </form>
      </Card>

      <Modal open={Boolean(deleteTarget)} title="Удалить подопечного?" onClose={() => setDeleteTarget(null)}>
        <p className="modal__text">
          {deleteTarget?.full_name} ({deleteTarget?.email}) и все его данные — программы, история и вес — будут удалены. Это действие нельзя отменить.
        </p>
        <div className="modal__actions">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Отмена</Button>
          <Button variant="danger" onClick={removeClient} disabled={busy}><Trash2 size={16} /> Удалить</Button>
        </div>
      </Modal>
    </section>
  )
}
