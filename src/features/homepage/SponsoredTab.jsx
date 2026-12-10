import { useEffect, useState } from 'react'
import { useAdmin } from '../../context/AdminContext.jsx'
import { adminApi } from '../../services/adminApi.js'
import Button from '../../components/ui/Button.jsx'
import { Check, Field, hintStyle, inputStyle, sectionTitle } from './homepageUi.jsx'
import './sponsored.css'

const kindLabels = { venue: 'Venue / experience', event: 'Event' }
const stateLabels = { active: 'Active', inactive: 'Inactive', expired: 'Expired', scheduled: 'Scheduled', unavailable: 'Listing unavailable' }
const keyOf = (row) => `${row.kind}:${row.listingId}`
const fields = ({ kind, listingId, startDate, endDate, priority, active }) =>
  ({ kind, listingId, startDate, endDate, priority: Number(priority), active })

export default function SponsoredTab({ data, run }) {
  const { openModal } = useAdmin()
  const [draft, setDraft] = useState(null)
  const [editing, setEditing] = useState('')
  const [query, setQuery] = useState('')
  const [choices, setChoices] = useState([])
  const [pickerState, setPickerState] = useState('idle')
  const [saving, setSaving] = useState(false)
  const rows = data.sponsoredPlacements || []
  const kind = draft?.kind

  useEffect(() => {
    if (!kind) return undefined
    const controller = new AbortController()
    setPickerState('loading')
    setChoices([])
    const timer = setTimeout(() => {
      adminApi.sponsoredListings(kind, query, { signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return
          setChoices(result.listings || [])
          setPickerState('ready')
        })
        .catch(() => {
          if (!controller.signal.aborted) setPickerState('error')
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [kind, query])

  const edit = (row) => {
    setQuery('')
    setEditing(row ? keyOf(row) : '')
    setDraft(row || {
      kind: 'venue', listingId: '', name: '', startDate: data.today, endDate: data.today,
      priority: Math.min(999, Math.max(0, ...rows.map((item) => item.priority)) + 1), active: true,
    })
  }
  const patch = (change) => setDraft((current) => ({ ...current, ...change }))
  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    const placement = fields(draft)
    const next = editing ? rows.map((row) => (keyOf(row) === editing ? placement : fields(row))) : [...rows.map(fields), placement]
    setSaving(true)
    try {
      if (await run(() => adminApi.saveSponsoredPlacements(data.revision, next), 'Sponsored placement saved')) setDraft(null)
    } finally {
      setSaving(false)
    }
  }
  const remove = (row) => openModal({
    title: 'Remove sponsored placement?',
    body: `Remove the placement for ${row.name || 'this listing'} from Top promotions.`,
    confirmLabel: 'Remove placement',
    danger: true,
    onConfirm: () => run(
      () => adminApi.saveSponsoredPlacements(data.revision, rows.filter((item) => keyOf(item) !== keyOf(row)).map(fields)),
      'Sponsored placement removed',
    ),
  })

  const duplicate = draft && rows.some((row) => keyOf(row) !== editing && keyOf(row) === keyOf(draft))
  const invalidDate = draft && draft.startDate > draft.endDate
  const removed = editing && !rows.some((row) => keyOf(row) === editing)

  return (
    <div className="sponsor-manager">
      <div className="sponsor-manager__toolbar">
        <div>
          <h2 style={{ ...sectionTitle, margin: 0 }}>Top promotions</h2>
          <p style={{ ...hintStyle, margin: '4px 0 0' }}>Schedule sponsored listings. Priority 1 appears first.</p>
        </div>
        <Button size="sm" type="button" disabled={Boolean(draft) || rows.length >= (data.limits?.maxSponsoredPlacements || 24)} onClick={() => edit()}>Add placement</Button>
      </div>
      {draft && (
        <form className="card sponsor-editor" onSubmit={save}>
          <h3 style={{ ...sectionTitle, margin: 0 }}>{editing ? 'Edit placement' : 'Add placement'}</h3>
          <div className="sponsor-editor__fields">
            <Field label="Listing type">
              <select className="bmva" style={inputStyle} value={draft.kind} onChange={(e) => {
                patch({ kind: e.target.value, listingId: '', name: '' })
                setQuery('')
              }}>
                {Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="Find listing">
              <input className="bmva" type="search" style={inputStyle} placeholder="Search by name or locality" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Field>
            <Field label="Listing" style={{ gridColumn: '1 / -1' }}>
              <select className="bmva" style={inputStyle} aria-label="Listing" value={draft.listingId} required onChange={(e) => {
                const selected = choices.find((item) => item.id === e.target.value)
                patch({ listingId: selected?.id || '', name: selected?.name || '' })
              }}>
                <option value="">{pickerState === 'loading' ? 'Loading listings…' : 'Select a listing'}</option>
                {draft.listingId && !choices.some((item) => item.id === draft.listingId) && (
                  <option value={draft.listingId}>{draft.name || 'Unavailable listing'}</option>
                )}
                {choices.map((item) => (
                  <option value={item.id} key={item.id}>{item.name}{item.locality ? ` · ${item.locality}` : ''}</option>
                ))}
              </select>
            </Field>
            <Field label="Start date">
              <input className="bmva" style={inputStyle} type="date" required value={draft.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
            </Field>
            <Field label="End date">
              <input className="bmva" style={inputStyle} type="date" required min={draft.startDate} value={draft.endDate} onChange={(e) => patch({ endDate: e.target.value })} />
            </Field>
            <Field label="Display priority">
              <input className="bmva" style={inputStyle} type="number" min="1" max="999" required value={draft.priority} onChange={(e) => patch({ priority: e.target.value })} />
            </Field>
            <Check checked={draft.active} onChange={(active) => patch({ active })} label="Active" />
          </div>
          {pickerState === 'error' && <p className="sponsor-editor__error" role="alert">Couldn’t load listings. Update the search to retry.</p>}
          {pickerState === 'ready' && choices.length === 0 && <p style={hintStyle}>No eligible listings match this search.</p>}
          {duplicate && <p className="sponsor-editor__error" role="alert">This listing already has a placement.</p>}
          {invalidDate && <p className="sponsor-editor__error" role="alert">The end date must be on or after the start date.</p>}
          {removed && <p className="sponsor-editor__error" role="alert">This placement was removed. Cancel and add it again.</p>}
          <div className="sponsor-editor__actions">
            <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => setDraft(null)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !draft.listingId || duplicate || invalidDate || removed}>{saving ? 'Saving…' : 'Save placement'}</Button>
          </div>
        </form>
      )}
      {rows.length ? (
        <div className="card admin-table-scroll">
          <table className="admin-table sponsor-table" aria-label="Sponsored placements">
            <thead><tr><th scope="col">Listing</th><th scope="col">Schedule (IST)</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={keyOf(row)}>
                  <td data-label="Listing"><strong>{row.name || 'Unavailable listing'}</strong><small>{kindLabels[row.kind]}</small></td>
                  <td data-label="Schedule (IST)">{row.startDate} to {row.endDate}</td>
                  <td data-label="Priority">{row.priority}</td>
                  <td data-label="Status"><span className="admin-status" data-state={row.state}>{stateLabels[row.state] || row.state}</span></td>
                  <td data-label="Actions">
                    <div className="sponsor-editor__actions">
                      <Button type="button" variant="secondary" size="sm" disabled={Boolean(draft)} onClick={() => edit(row)}>Edit</Button>
                      <Button type="button" variant="ghost" size="sm" disabled={Boolean(draft)} onClick={() => remove(row)}>Remove</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="card sponsor-manager__empty" style={hintStyle}>No sponsored placements yet.</p>}
    </div>
  )
}
