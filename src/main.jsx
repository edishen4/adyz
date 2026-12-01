import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initNative } from './services/native'
import { initSession } from './services/session'
import { initSync } from './services/syncEngine'
import './styles/global.css'

async function bootstrap() {
  await initSession()
  await initNative()
  await initSync()
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

bootstrap()
