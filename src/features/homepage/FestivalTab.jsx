import { useState } from 'react'
import { adminApi } from '../../services/adminApi.js'
import Button from '../../components/ui/Button.jsx'
import { Check, Field, hintStyle, inputStyle, sectionTitle } from './homepageUi.jsx'

const themes = {
  fireworks: 'New Year · fireworks and confetti',
  diyas: 'Diwali · diyas', snow: 'Christmas · snowfall',
  dussehra: 'Dussehra · floral decorations', holi: 'Holi · colours',
  kites: 'Sankranti · kites', confetti: 'Celebration · confetti',
  sparkles: 'Festival · sparkles', none: 'Greeting only',
}

const empty = { name: '', greeting: '', startDate: '', endDate: '', countdownTarget: '', theme: 'sparkles', enabled: false }

export default function FestivalTab({ data, run }) {
  const [draft, setDraft] = useState(() => ({
    ...empty, ...data.festival, countdownTarget: (data.festival?.countdownTarget || '').slice(0, 16),
  }))
  const [busy, setBusy] = useState(false)
  const patch = (key, value) => setDraft(current => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      await run(() => adminApi.saveFestival(data.revision, draft), 'Festival celebration saved')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card" onSubmit={submit} style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 820 }}>
      <div style={sectionTitle}>Festival Management</div>
      <Check checked={draft.enabled} onChange={value => patch('enabled', value)} disabled={busy}
        label="Enable festival celebration" hint="Shows automatically during the selected dates on the customer homepage." />
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0,
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 14 }}>
        <Field label="Festival name"><input style={inputStyle} required maxLength={80} value={draft.name} onChange={e => patch('name', e.target.value)} /></Field>
        <Field label="Festive greeting"><input style={inputStyle} required maxLength={160} value={draft.greeting} onChange={e => patch('greeting', e.target.value)} /></Field>
        <Field label="Start date (IST)"><input type="date" required style={inputStyle} value={draft.startDate} max={draft.endDate || undefined} onChange={e => patch('startDate', e.target.value)} /></Field>
        <Field label="End date (IST)"><input type="date" required style={inputStyle} value={draft.endDate} min={draft.startDate || undefined} onChange={e => patch('endDate', e.target.value)} /></Field>
        <Field label="Countdown target (IST)" hint="Optional. The greeting and celebration appear when the countdown reaches zero.">
          <input type="datetime-local" style={inputStyle} value={draft.countdownTarget}
            min={draft.startDate ? draft.startDate + 'T00:00' : undefined} max={draft.endDate ? draft.endDate + 'T23:59' : undefined}
            onChange={e => patch('countdownTarget', e.target.value)} />
        </Field>
        <Field label="Animation theme"><select style={inputStyle} value={draft.theme} onChange={e => patch('theme', e.target.value)}>
          {Object.entries(themes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></Field>
      </fieldset>
      <div style={hintStyle}>Dates include the full day in India. Visitors can dismiss the celebration.</div>
      <div><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save festival'}</Button></div>
    </form>
  )
}
