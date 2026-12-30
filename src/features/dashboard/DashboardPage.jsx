import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdmin } from '../../context/AdminContext.jsx'
import { adminApi } from '../../services/adminApi.js'
import { resolveTarget } from '../../utils/format.js'
import StatCard from '../../components/ui/StatCard.jsx'
import Icon from '../../components/ui/Icon.jsx'
import DataErrorCard from '../../components/DataErrorCard.jsx'
import { dateInputStyle } from '../../components/ui/filterStyles.js'
import {
  DEFAULT_RANGE, RANGES, categoryBars, countRows, dailySeries, inr, moneyCards, rangeQuery,
} from './dashboardModel.js'

// Money and booking figures come from GET /api/admin/dashboard — computed on
// the server from VERIFIED payments only, venue bookings and event tickets
// together (backend reports/finance.py). Nothing on this page adds up booking
// amounts itself. Seeded/demo numbers: none.

const SERIES = { venue: 'var(--chart-venue)', event: 'var(--chart-event)' }

const cardTitle = { fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 750, color: 'var(--text-heading)' }
const muted = { fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.5 }

function RangeFilter({ range, from, to, onRange, onFrom, onTo, error }) {
  const btn = (on) => ({
    padding: '7px 11px', borderRadius: 8, border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
    background: on ? 'var(--brand-accent)' : 'var(--surface-card)', color: on ? 'var(--text-on-accent)' : 'var(--text-heading)',
    fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 700, cursor: 'pointer',
  })
  return (
    <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div role="group" aria-label="Date range" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {RANGES.map((r) => (
          <button key={r.key} type="button" style={btn(range === r.key)} aria-pressed={range === r.key} onClick={() => onRange(r.key)}>
            {r.label}
          </button>
        ))}
      </div>
      {range === 'custom' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 14, fontWeight: 600, color: 'var(--text-body)' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>From <input type="date" className="bmva" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} style={dateInputStyle} /></label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>To <input type="date" className="bmva" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} style={dateInputStyle} /></label>
          {error && <span style={{ color: 'var(--error-600)' }}>{error}</span>}
        </div>
      )}
    </div>
  )
}

function CountsTable({ data }) {
  const rows = countRows(data)
  const tickets = Number(data?.counts?.events?.ticketsPaid) || 0
  const numeric = { textAlign: 'right', fontWeight: 700 }
  return (
    <div className="card admin-report-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={cardTitle}>Bookings &amp; ticket orders</div>
      <div className="admin-table-scroll">
        <table className="admin-table" aria-label="Booking and ticket order counts">
          <thead>
            <tr><th scope="col">Status</th><th scope="col" style={numeric}>Venue bookings</th><th scope="col" style={numeric}>Event orders</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td style={{ fontWeight: r.key === 'total' ? 800 : 600 }}>{r.label}</td>
                <td style={numeric}>{r.venue.toLocaleString('en-IN')}</td>
                <td style={numeric}>{r.events == null ? '—' : r.events.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={muted}>
        <strong style={{ color: 'var(--text-heading)' }}>{tickets.toLocaleString('en-IN')} tickets</strong> on paid event orders — one order can hold several tickets, so orders and tickets are counted separately.
        {Number(data?.counts?.venue?.cancelledAfterPayment) + Number(data?.counts?.events?.cancelledAfterPayment) > 0 && (
          <> {Number(data.counts.venue.cancelledAfterPayment) + Number(data.counts.events.cancelledAfterPayment)} cancelled after payment with no refund recorded yet.</>
        )}
      </div>
    </div>
  )
}

function BookingSources({ sources }) {
  return (
    <section className="card admin-report-card">
      <h2 style={cardTitle}>Bookings by source</h2>
      <div className="admin-table-scroll">
        <table className="admin-table" aria-label="Online and walk-in bookings">
          <thead><tr><th>Booking source</th><th>Confirmed bookings</th><th>Tickets sold</th><th>Total sales</th><th>Cash collected</th></tr></thead>
          <tbody>
            {Object.entries({ online: 'Online', walkIn: 'Walk-in', combined: 'Combined' }).map(([key, label]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{sources[key].bookings.toLocaleString('en-IN')}</td>
                <td>{sources[key].tickets.toLocaleString('en-IN')}</td>
                <td>{inr(sources[key].sales)}</td><td>{inr(sources[key].cashCollected)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={muted}>Sales include cash collected. Both amounts are shown before refunds.</p>
    </section>
  )
}

function FeeBreakdown({ title, group, rows }) {
  return (
    <div className="card admin-report-card">
      <h3 style={cardTitle}>{title}</h3>
      {rows.length === 0 ? <p style={muted}>No successful payments in this period.</p> : (
        <div className="admin-table-scroll" style={{ maxHeight: 320 }}>
          <table className="admin-table" aria-label={title}>
            <thead><tr><th>{group}</th><th>Fee earnings</th></tr></thead>
            <tbody>{rows.map(row => (
              <tr key={row.key}><td>{row.label}{row.source && (row.source === 'event' ? ' · Event' : ' · Venue')}</td><td>{inr(row.fees)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function CategoryRevenue({ data }) {
  const bars = categoryBars(data?.categories)
  return (
    <div className="card admin-report-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={cardTitle}>Revenue by category</div>
      {bars.length === 0 && <div style={muted}>No successful payments in this period.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {bars.map((c) => (
          <div key={c.key} title={`${c.label} (${c.sourceLabel}): ${inr(c.received)} received · ${inr(c.refunded)} refunded · ${inr(c.net)} net · ${c.payments} payments`} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 15 }}>
              <span style={{ flex: 1, minWidth: 0, color: 'var(--text-body)', fontWeight: 600, overflowWrap: 'anywhere' }}>
                {c.label}
                <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{c.sourceLabel}</span>
              </span>
              <span style={{ fontWeight: 800, color: 'var(--text-heading)', fontVariantNumeric: 'tabular-nums' }}>{inr(c.received)}</span>
              <span style={{ width: 52, textAlign: 'right', color: 'var(--text-muted)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{c.percent}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: 'var(--neutral-100)', overflow: 'hidden' }}>
              <div style={{ width: `${c.width}%`, height: '100%', borderRadius: 4, background: SERIES[c.source] || SERIES.venue }} />
            </div>
            {c.refunded > 0 && <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{inr(c.refunded)} refunded · {inr(c.net)} net</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

function DailyRevenue({ data }) {
  const days = dailySeries(data)
  const [hover, setHover] = useState(null)
  const max = Math.max(0, ...days.map((d) => d.venue + d.event))
  const H = 160
  const allTime = data?.period?.key === 'all'
  return (
    <div className="card admin-report-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ ...cardTitle, flex: 1 }}>Payments per day</div>
        {['venue', 'event'].map((k) => (
          <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: 'var(--text-body)' }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: SERIES[k] }} />{k === 'venue' ? 'Venue bookings' : 'Event tickets'}
          </span>
        ))}
      </div>
      {max === 0 ? (
        <div style={muted}>No successful payments in this period.</div>
      ) : (
        <>
          <div style={{ position: 'relative', height: H, display: 'flex', alignItems: 'flex-end', gap: 2, borderBottom: '1px solid var(--border-subtle)' }} onMouseLeave={() => setHover(null)}>
            <span className="admin-chart-guides" aria-hidden="true"><i /><i /><i /><i /></span>
            {days.map((d) => {
              const vh = max ? (d.venue / max) * H : 0
              const eh = max ? (d.event / max) * H : 0
              return (
                <div
                  key={d.date}
                  onMouseEnter={() => setHover(d)}
                  onFocus={() => setHover(d)}
                  tabIndex={0}
                  aria-label={`${d.date}: venue ${inr(d.venue)}, events ${inr(d.event)}`}
                  style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', position: 'relative', cursor: 'default', background: hover?.date === d.date ? 'var(--surface-sunken)' : 'transparent' }}
                >
                  {d.event > 0 && <div style={{ height: Math.max(eh, 2), background: SERIES.event, borderRadius: '4px 4px 0 0' }} />}
                  {d.venue > 0 && <div style={{ height: Math.max(vh, 2), background: SERIES.venue, borderRadius: d.event ? 0 : '4px 4px 0 0' }} />}
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-muted)' }}>
            <span>{days[0]?.date}</span><span>{days[days.length - 1]?.date}</span>
          </div>
          <div style={{ minHeight: 22, fontSize: 14, color: 'var(--text-body)' }} aria-live="polite">
            {hover
              ? <><strong>{hover.date}</strong> · Venue {inr(hover.venue)} · Events {inr(hover.event)} · Total {inr(hover.venue + hover.event)}</>
              : <span style={{ color: 'var(--text-muted)' }}>Hover a day for its figures.{allTime ? ' All time shows the most recent 62 days.' : ''}</span>}
          </div>
        </>
      )}
    </div>
  )
}

function Definitions({ data }) {
  const [open, setOpen] = useState(false)
  const defs = data?.definitions || {}
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-accent)', fontWeight: 700, fontSize: 14.5, cursor: 'pointer', fontFamily: 'var(--font-body)' }}>
        {open ? 'Hide' : 'How these figures are counted'}
      </button>
      {open && (
        <ul style={{ ...muted, margin: '8px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {Object.entries(defs).map(([k, text]) => <li key={k}>{text}</li>)}
        </ul>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { pendingApprovals, approvals, vendors, reviews, payoutsList, bookings, venues, users, audit } = useAdmin()
  const collections = { approvals, venues, vendors, users, bookings }
  const navigate = useNavigate()

  const [range, setRange] = useState(DEFAULT_RANGE)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reload, setReload] = useState(0)
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })

  const { query, error: rangeError } = useMemo(() => rangeQuery(range, from, to), [range, from, to])
  const queryKey = JSON.stringify(query || null)

  useEffect(() => {
    if (!query) return undefined
    const call = new AbortController()
    setState((s) => ({ ...s, status: 'loading' }))
    adminApi.dashboard(query, { signal: call.signal })
      .then((data) => { if (!call.signal.aborted) setState({ status: 'ready', data, error: '' }) })
      .catch((err) => { if (!err.aborted && !call.signal.aborted) setState((s) => ({ ...s, status: 'error', error: err.message })) })
    return () => call.abort()
    // queryKey captures `query`'s contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, reload])

  const data = state.data
  const pendingCount = pendingApprovals.length
  const oldestWait = pendingCount ? 'oldest waiting ' + Math.max(...pendingApprovals.map((p) => p.waitingH)) + ' h' : 'nothing waiting'
  const failedPayouts = payoutsList.filter((p) => p.status === 'failed').length
  const deletionRequests = venues.filter((v) => v.status === 'deletion_requested').length
  const liveVenues = venues.filter((v) => v.status === 'live').length

  const attention = [
    { label: 'Venues waiting for approval', count: pendingCount, go: () => navigate('/approvals') },
    { label: 'Venue deletion requests', count: deletionRequests, go: () => navigate('/deletion-requests') },
    { label: 'Flagged reviews to moderate', count: reviews.length, go: () => navigate('/reviews') },
    { label: 'Failed payouts to retry', count: failedPayouts, go: () => navigate('/payouts', { state: { tab: 'Failed' } }) },
  ]

  const grid = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))`, gap: 14, alignItems: 'stretch' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <RangeFilter
        range={range} from={from} to={to} error={rangeError}
        onRange={setRange} onFrom={setFrom} onTo={setTo}
      />

      {state.status === 'error' && !data && <DataErrorCard onRetry={() => setReload((n) => n + 1)} />}
      {state.status === 'error' && data && (
        <div className="card" style={{ padding: 14, color: 'var(--error-600)', fontSize: 14.5 }}>
          Could not refresh these figures ({state.error}). Showing {data.period?.label}.{' '}
          <button type="button" onClick={() => setReload((n) => n + 1)} style={{ background: 'none', border: 'none', color: 'var(--text-accent)', fontWeight: 700, cursor: 'pointer' }}>Try again</button>
        </div>
      )}
      {!data && state.status === 'loading' && <div className="card" style={{ padding: 28, color: 'var(--text-muted)' }}>Loading figures…</div>}

      {data && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, opacity: state.status === 'loading' ? 0.55 : 1, transition: 'opacity .15s ease' }} aria-busy={state.status === 'loading'}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ ...cardTitle, fontSize: 17 }}>
              {data.period?.label}
              {data.period?.from && <span style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: 15 }}> · {data.period.from === data.period.to ? data.period.from : `${data.period.from} to ${data.period.to}`}</span>}
            </span>
            <Definitions data={data} />
          </div>
          <div style={grid(210)}>
            {moneyCards(data).map((c) => (
              <StatCard key={c.key} label={c.label} value={c.value.toLocaleString('en-IN')} prefix="₹" trendLabel={c.hint} />
            ))}
          </div>
          <div style={grid(340)}>
            <CountsTable data={data} />
            <CategoryRevenue data={data} />
          </div>
          <DailyRevenue data={data} />
          {data.bookingSources && <BookingSources sources={data.bookingSources} />}
          {data.feeEarnings && <>
            <h2 style={{ ...cardTitle, margin: 0 }}>HAPVOO earnings</h2>
            <div style={grid(210)}>
              {[
                ['platform', 'Platform fee earnings', 'Venue bookings'],
                ['convenience', 'Event convenience fee earnings', 'Event ticket orders'],
                ['online', 'Online booking fee earnings', 'Share from online bookings'],
                ['walkIn', 'Walk-in booking fee earnings', 'Share from walk-in bookings'],
                ['total', 'Total HAPVOO fee revenue', 'Platform fees + event convenience fees'],
              ].map(([key, label, hint]) => (
                <StatCard key={key} label={label} value={inr(data.feeEarnings[key])} trendLabel={hint} />
              ))}
            </div>
            <div style={grid(340)}>
              <FeeBreakdown title="Fee earnings by event" group="Event" rows={data.feeEarnings.byEvent} />
              <FeeBreakdown title="Fee earnings by category" group="Category" rows={data.categories} />
            </div>
          </>}
        </div>
      )}

      {/* Platform figures — current totals, not affected by the date range. */}
      <div style={grid(210)}>
        <StatCard label="Pending approvals" value={pendingCount} trendLabel={oldestWait} onClick={() => navigate('/approvals')} />
        {/* venues[] now includes soft-deleted rows — say what the total counts. */}
        <StatCard label="Live venues" value={liveVenues} trendLabel={`${venues.length} ever listed`} onClick={() => navigate('/venues')} />
        <StatCard label="Registered users" value={users.length.toLocaleString('en-IN')} onClick={() => navigate('/users')} />
      </div>

      <div style={{ ...grid(340), alignItems: 'start' }}>
        <div className="card admin-report-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={cardTitle}>Needs attention</div>
          {attention.map((a) => (
            <button
              key={a.label}
              onClick={a.go}
              className="hover-wash"
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, border: '1px solid var(--border-subtle)', background: 'var(--surface-card)', borderRadius: 12, cursor: 'pointer', fontFamily: 'var(--font-body)', textAlign: 'left', width: '100%' }}
            >
              <span style={{ flex: 1, fontSize: 14, fontWeight: 650, color: 'var(--text-heading)' }}>{a.label}</span>
              <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>{a.count}</span>
              <Icon name="chevron-right" size={15} />
            </button>
          ))}
        </div>

        <div className="card admin-report-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700, color: 'var(--text-heading)', marginBottom: 8 }}>Recent activity</div>
          {audit.length === 0 && (
            <div style={{ fontSize: 15.5, color: 'var(--text-muted)', padding: '9px 6px' }}>No activity yet.</div>
          )}
          {audit.slice(0, 6).map((a, i) => (
            <button
              key={i}
              onClick={() => navigate('/audit')}
              className="hover-row"
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 6px', borderTop: 'none', borderLeft: 'none', borderRight: 'none', borderBottom: '1px solid var(--neutral-100)', background: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', textAlign: 'left', width: '100%', borderRadius: 8 }}
            >
              {/* minWidth:0 lets a long line wrap instead of growing and
                  pushing the time off the card's right edge; the time stays a
                  fixed, non-shrinking column so it always shows. */}
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 14, color: 'var(--text-body)' }}>{a.action} — {resolveTarget(a.target, collections)}</span>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600, flex: '0 1 auto' }}>{a.time}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
