import { useEffect } from 'react'
import Logo from '../ui/Logo'

export default function Splash({ onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 1900)
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <button type="button" className="splash" onClick={onDone} aria-label="Пропустить заставку">
      <span className="splash__stripes" />
      <span className="splash__photo" />
      <span className="splash__content">
        <Logo tagline />
      </span>
      <span className="splash__progress"><span /></span>
    </button>
  )
}
