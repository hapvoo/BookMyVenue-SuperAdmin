import { useState } from 'react'
import { useAdmin } from '../../context/AdminContext.jsx'
import Button from '../../components/ui/Button.jsx'

function EventFee({ event, onSave }) {
  const saved = event.convenienceFeePercent == null ? '' : Number(event.convenienceFeePercent).toFixed(2)
  const [value, setValue] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (e) => {
    e.preventDefault()
    const fee = value.trim()
    if (!/^\d+(?:\.\d{1,2})?$/.test(fee) || Number(fee) > 100) {
      setError('Enter a percentage from 0 to 100 with up to two decimal places.')
      return
    }
    setBusy(true)
    setError('')
    try { await onSave(event.id, { convenienceFeePercent: fee }) }
    catch (err) { setError(err.message || 'Could not save this fee. Try again.') }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={save} style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 210px', minWidth: 0 }}>
          <label htmlFor={`fee-${event.id}`} style={{ fontWeight: 700 }}>{event.name}</label>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{event.city || event.location} · {event.status}</div>
          {saved === '' && <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Legacy fee: {event.convenienceFee == null ? 'global flat fee' : `₹${event.convenienceFee} per person`}. Set a percentage to replace it.</div>}
        </div>
        <input id={`fee-${event.id}`} aria-label={`${event.name} convenience fee percentage`} className="bmva"
          type="number" min="0" max="100" step="0.01" placeholder="Set %" required value={value}
          disabled={busy} onChange={(e) => { setValue(e.target.value); setError('') }}
          style={{ width: 150, maxWidth: '100%', minHeight: 44, borderRadius: 10, padding: '0 12px', border: '1px solid var(--border-default)' }} />
        <Button type="submit" variant="primary" size="sm" disabled={busy || value === saved}>{busy ? 'Saving…' : 'Save fee'}</Button>
      </div>
      {error && <div role="alert" style={{ marginTop: 8, color: 'var(--error-600)' }}>{error}</div>}
    </form>
  )
}

export default function EventConvenienceFees({ padding }) {
  const { events, updateEvent, showToast } = useAdmin()
  const [query, setQuery] = useState('')
  const rows = events.filter((event) => `${event.name} ${event.city || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  const save = async (id, patch) => {
    await updateEvent(id, patch)
    showToast('Event convenience fee saved')
  }
  return (
    <section className="card" aria-labelledby="event-fees-title" style={{ padding, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 id="event-fees-title" style={{ margin: 0, fontSize: 18 }}>Event Convenience Fees</h2>
      <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
        Percentage of the ticket subtotal after discounts. Enter 0 for no fee. Existing fixed fees stay active until a percentage is saved. Changes apply to new orders.
      </p>
      <input className="bmva" type="search" aria-label="Search event convenience fees" placeholder="Search events or cities"
        value={query} onChange={(e) => setQuery(e.target.value)} style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--border-default)' }} />
      {!rows.length && <p style={{ margin: 0, color: 'var(--text-muted)' }}>{events.length ? 'No matching events.' : 'Events will appear here when created.'}</p>}
      {rows.map((event) => <EventFee key={`${event.id}-${event.convenienceFeePercent}`} event={event} onSave={save} />)}
    </section>
  )
}
