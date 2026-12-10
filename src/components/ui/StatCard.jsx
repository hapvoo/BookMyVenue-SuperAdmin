import Icon from './Icon.jsx'

export default function StatCard({ label, value, prefix, trend, trendLabel, onClick }) {
  const Card = onClick ? 'button' : 'div'
  const hasTrend = typeof trend === 'number'
  const up = hasTrend && trend >= 0
  return (
    <Card
      className={onClick ? 'card admin-stat hover-wash' : 'card admin-stat'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
    >
      <span className="admin-stat__label">{label}{onClick && <Icon name="chevron-right" size={16} />}</span>
      <span className="admin-stat__value">
        {prefix}{value}
      </span>
      {(hasTrend || trendLabel) && (
        <span className="admin-stat__detail">
          {hasTrend && <strong style={{ color: up ? 'var(--success-700)' : 'var(--error-700)' }}>{up ? '+' : '−'}{Math.abs(trend)}%</strong>}
          {trendLabel && <span>{trendLabel}</span>}
        </span>
      )}
    </Card>
  )
}
