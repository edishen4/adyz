export default function Logo({ tagline = false, className = '' }) {
  return (
    <span className={`logo ${className}`.trim()}>
      <img className="logo__img" src="/images/logo.png" alt="ADYZ" />
      {tagline && <span className="logo__tagline">BUILD YOURSELF.</span>}
    </span>
  )
}
