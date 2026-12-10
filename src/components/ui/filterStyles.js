// Filter-bar controls, styled like the Bookings and Approvals pages' own.
export const selectStyle = {
  fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, color: 'var(--text-heading)',
  minHeight: 38, padding: '0 10px', background: 'var(--surface-card)',
  border: '1px solid var(--border-default)', borderRadius: 8, cursor: 'pointer', maxWidth: '100%',
}

export const dateInputStyle = { ...selectStyle, fontWeight: 500, cursor: 'text' }

export const searchStyle = (compact) => ({
  fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--text-heading)', minHeight: 38,
  padding: '0 12px', background: 'var(--surface-card)', border: '1px solid var(--border-default)',
  borderRadius: 8, width: compact ? '100%' : 260, maxWidth: '100%',
})

export const countStyle = { fontSize: 14.5, fontWeight: 600, color: 'var(--text-muted)' }
