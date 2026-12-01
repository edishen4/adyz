export default function Chip({ active = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`chip ${active ? 'chip--active' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}
