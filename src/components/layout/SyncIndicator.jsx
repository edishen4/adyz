import { useEffect, useState } from 'react'
import { Cloud, CloudOff, RefreshCw } from 'lucide-react'
import { getSyncStatus, subscribeSync, syncNow } from '../../services/syncEngine'

export default function SyncIndicator() {
  const [status, setStatus] = useState(getSyncStatus)

  useEffect(() => subscribeSync(setStatus), [])

  const label = !status.online
    ? `Офлайн${status.pending ? ` · ${status.pending}` : ''}`
    : status.syncing
      ? 'Синхронизация...'
      : status.pending
        ? `${status.pending} в очереди`
        : 'Синхронизировано'

  const Icon = !status.online ? CloudOff : status.syncing ? RefreshCw : Cloud

  return (
    <button type="button" className={`sync-indicator ${status.online ? '' : 'sync-indicator--off'}`} onClick={syncNow} title={label} aria-label={label}>
      <Icon size={14} className={status.syncing ? 'spin' : ''} />
    </button>
  )
}
