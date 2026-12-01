export default function SectionHeader({ title, subtitle, action, onAction }) {
  return (
    <div className="section-header">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="section-subtitle">{subtitle}</p>}
      </div>
      {action && (
        <button type="button" className="text-link" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}
