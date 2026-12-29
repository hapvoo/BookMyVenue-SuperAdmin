import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../services/adminApi.js'
import Button from '../../components/ui/Button.jsx'
import Badge from '../../components/ui/Badge.jsx'
import { useAdmin } from '../../context/AdminContext.jsx'
import './employees.css'

const statuses = {
  profile_required: ['neutral', 'Awaiting profile'],
  pending: ['pending', 'Pending approval'],
  approved: ['success', 'Approved'],
  rejected: ['rejected', 'Rejected'],
}
const inr = (value) => '₹' + Number(value || 0).toLocaleString('en-IN')
const dateTime = (value) => new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
}).format(new Date(value))

function useResult(load) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!load) return
    let current = true
    setError('')
    setData(null)
    load().then((result) => { if (current) setData(result) })
      .catch((failure) => { if (current) setError(failure.message) })
    return () => { current = false }
  }, [load, revision])
  return { data, error, reload: () => setRevision((value) => value + 1) }
}

function Table({ headers, rows, empty = 'No results found.' }) {
  if (!rows.length) return <p className="employees-muted">{empty}</p>
  return <div className="employees-scroll"><table className="employees-table">
    <thead><tr>{headers.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{rows.map(([id, ...cells]) => <tr key={id}>
      {cells.map((cell, index) => <td key={index}>{cell}</td>)}
    </tr>)}</tbody>
  </table></div>
}

function Status({ employee }) {
  const [tone, label] = statuses[employee.status]
  return <Badge status={employee.status === 'approved' && !employee.active ? 'neutral' : tone}>
    {employee.status === 'approved' ? employee.active ? 'Active' : 'Inactive' : label}
  </Badge>
}

function ErrorText({ message }) {
  return message ? <p role="alert" className="employees-error">{message}</p> : null
}

function Pager({ response, page, setPage }) {
  if (!response || (!response.next && !response.previous)) return null
  return <div className="employees-actions">
    <Button type="button" size="sm" variant="secondary" disabled={!response.previous} onClick={() => setPage(page - 1)}>Previous</Button>
    <span>Page {page} · {response.count} results</span>
    <Button type="button" size="sm" variant="secondary" disabled={!response.next} onClick={() => setPage(page + 1)}>Next</Button>
  </div>
}

function EventSelect({ events, value, onChange, label = 'Event', placeholder = 'Select an event' }) {
  return <label>{label}<select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">{placeholder}</option>
    {events.map((event) => <option value={event.id} key={event.id}>{event.name} · {event.status}</option>)}
  </select></label>
}

function EmployeePhoto({ employee }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    setSrc('')
    if (!employee.hasPhoto) return
    let current = true
    let url
    adminApi.employeePhoto(employee.id).then((blob) => {
      if (current) {
        url = URL.createObjectURL(blob)
        setSrc(url)
      }
    }).catch(() => {})
    return () => { current = false; if (url) URL.revokeObjectURL(url) }
  }, [employee.id, employee.hasPhoto])
  return src ? <img className="employees-photo" src={src} alt={employee.name} /> : null
}

function EmployeeDetails({ employee, events, run, onUpdate, busy }) {
  const [eventId, setEvent] = useState('')
  const options = events.filter((event) => event.status !== 'deleted' && !employee.assignments.some((row) => row.eventId === event.id))
  const update = (changes) => run(async () => { await adminApi.updateEmployee(employee.id, changes); onUpdate() }, 'Employee updated.')
  return <section className="card employees-panel" aria-label="Employee profile">
    <div className="employees-actions">
      <EmployeePhoto employee={employee} />
      <div><h2>{employee.name || employee.phone}</h2><p className="employees-muted">{employee.employeeId} · +91 {employee.phone}</p></div>
      <Status employee={employee} />
    </div>
    {!employee.registeredAt ? <p>Mobile number added. The employee can verify it and complete their profile at employee.hapvoo.com.</p> : <>
      <form className="employees-panel-form" onSubmit={(e) => {
        e.preventDefault()
        update(Object.fromEntries(new FormData(e.currentTarget)))
      }}>
        <div className="employees-form-grid">
          <label>Full name<input name="name" defaultValue={employee.name} maxLength={150} required /></label>
          <label>Email address<input name="email" type="email" defaultValue={employee.email} maxLength={254} required /></label>
          <label>Address<textarea name="address" defaultValue={employee.address} rows={2} maxLength={500} required /></label>
        </div>
        <Button type="submit" variant="secondary" disabled={busy}>Save details</Button>
      </form>
      <div className="employees-actions">
        {employee.status !== 'approved' && <Button type="button" disabled={busy} onClick={() => update({ status: 'approved', active: true })}>Approve and activate</Button>}
        {employee.status !== 'rejected' && <Button type="button" variant="danger" disabled={busy} onClick={() => update({ status: 'rejected', active: false })}>Reject</Button>}
        {employee.status === 'approved' && <Button type="button" variant="secondary" disabled={busy} onClick={() => update({ active: !employee.active })}>{employee.active ? 'Deactivate' : 'Activate'}</Button>}
      </div>
      <h3>Event assignments</h3>
      {employee.active && <form className="employees-actions" onSubmit={(e) => {
        e.preventDefault()
        run(async () => { await adminApi.assignEmployee(employee.id, eventId); setEvent(''); onUpdate() }, 'Event assigned.')
      }}>
        <EventSelect events={options} value={eventId} onChange={setEvent} />
        <Button type="submit" disabled={busy || !eventId}>Assign event</Button>
      </form>}
      <Table headers={['Event', 'Status', 'Assignment']} empty="No assigned events." rows={employee.assignments.map((row) => [
        row.eventId, row.eventName, row.status,
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => run(async () => {
          await adminApi.unassignEmployee(employee.id, row.eventId); onUpdate()
        }, 'Assignment removed.')}>Remove</Button>,
      ])} />
    </>}
  </section>
}

function Directory({ events, run, busy }) {
  const [phone, setPhone] = useState('')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [id, setId] = useState(null)
  const load = useCallback(() => adminApi.listEmployees({ q: search, status, page }), [search, status, page])
  const loadEmployee = useCallback(() => id ? adminApi.employee(id) : Promise.resolve(null), [id])
  const list = useResult(load)
  const selected = useResult(loadEmployee)
  const onUpdate = () => { list.reload(); selected.reload() }
  return <>
    <section className="card employees-panel">
      <h2>Add an employee by mobile</h2>
      <form className="employees-actions" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          const employee = await adminApi.inviteEmployee(phone)
          setPhone('')
          setId(employee.id)
          onUpdate()
        }, 'Mobile number added. The employee can verify it at employee.hapvoo.com.')
      }}>
        <label>Mobile number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
        <Button type="submit" disabled={busy || !phone.trim()}>Add employee</Button>
      </form>
    </section>
    <section className="card employees-panel">
      <h2>Employee directory</h2>
      <form className="employees-actions" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(query) }}>
        <label>Search<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, mobile or employee ID" /></label>
        <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
          <option value="">All statuses</option>
          {Object.entries(statuses).map(([key, [, label]]) => <option value={key} key={key}>{label}</option>)}
        </select></label>
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      <ErrorText message={list.error} />
      {list.data ? <>
        <Table headers={['Employee ID', 'Name', 'Mobile', 'Status', 'Profile']} rows={list.data.results.map((employee) => [
          employee.id, employee.employeeId, employee.name || 'Awaiting profile', employee.phone, <Status employee={employee} />,
          <Button type="button" size="sm" variant={id === employee.id ? 'navy' : 'secondary'} onClick={() => setId(employee.id)}>View profile</Button>,
        ])} />
        <Pager response={list.data} page={page} setPage={setPage} />
      </> : !list.error && <p role="status">Loading employees…</p>}
    </section>
    <ErrorText message={selected.error} />
    {id && !selected.data && !selected.error && <p role="status">Loading profile…</p>}
    {selected.data && <EmployeeDetails key={selected.data.id} employee={selected.data} events={events} busy={busy} run={run} onUpdate={onUpdate} />}
  </>
}

function Assignments({ events, busy, run }) {
  const [eventId, setEvent] = useState('')
  const [selection, setSelection] = useState('')
  const [replace, setReplace] = useState('')
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [query, setQuery] = useState('')
  const loadEvent = useCallback(() => eventId ? adminApi.eventEmployees(eventId) : Promise.resolve(null), [eventId])
  const loadCandidates = useCallback(() => adminApi.listEmployees({ active: 'true', q: query }), [query])
  const assigned = useResult(loadEvent)
  const candidates = useResult(loadCandidates)
  const rows = assigned.data?.employees || []
  return <section className="card employees-panel">
    <h2>Event assignments</h2>
    <EventSelect events={events} value={eventId} onChange={(value) => { setEvent(value); setSelection(''); setReplace('') }} />
    <ErrorText message={assigned.error || candidates.error} />
    {eventId && assigned.data && <>
      <Table headers={['Employee ID', 'Employee', 'Status', 'Assignment']} empty="No employees assigned to this event."
        rows={rows.map((employee) => [employee.id, employee.employeeId, employee.name, <Status employee={employee} />,
          <span className="employees-actions">
            <Button type="button" size="sm" variant="secondary" disabled={busy}
              onClick={() => { setReplace(String(employee.id)); setSelection('') }}>Replace</Button>
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => run(async () => {
              await adminApi.unassignEmployee(employee.id, eventId); assigned.reload()
            }, 'Assignment removed.')}>Remove</Button>
          </span>,
        ])} />
      <form className="employees-actions" onSubmit={(e) => { e.preventDefault(); setQuery(employeeSearch); setSelection('') }}>
        <label>Find an active employee<input type="search" value={employeeSearch} onChange={(e) => setEmployeeSearch(e.target.value)} placeholder="Name, mobile or ID" /></label>
        <Button type="submit" variant="secondary">Find employee</Button>
      </form>
      <form className="employees-actions" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          if (replace) await adminApi.replaceEmployee(eventId, Number(replace), Number(selection))
          else await adminApi.assignEmployee(selection, eventId)
          setReplace('')
          setSelection('')
          assigned.reload()
        }, replace ? 'Assignment changed.' : 'Employee assigned.')
      }}>
        <label>{replace ? 'Replace ' + rows.find((row) => String(row.id) === replace)?.name + ' with' : 'Employee'}
          <select value={selection} onChange={(e) => setSelection(e.target.value)} required>
            <option value="">Select employee</option>
            {(candidates.data?.results || []).filter((row) => !rows.some((existing) => existing.id === row.id))
              .map((row) => <option key={row.id} value={row.id}>{row.name} · {row.employeeId}</option>)}
          </select>
        </label>
        <Button type="submit" disabled={busy || !selection}>{replace ? 'Replace employee' : 'Assign employee'}</Button>
        {replace && <Button type="button" variant="secondary" disabled={busy} onClick={() => { setReplace(''); setSelection('') }}>Cancel replacement</Button>}
      </form>
    </>}
  </section>
}

function Summary({ title, rows }) {
  return <details><summary>{title}</summary><Table headers={['Group', 'Tickets', 'Bookings', 'Cash']}
    rows={rows.map((row) => [row.id, row.label, row.tickets, row.bookings, inr(row.cash)])} /></details>
}

function Reports({ events, checkIns }) {
  const [page, setPage] = useState(1)
  const [event, setEvent] = useState('')
  const [filters, setFilters] = useState({})
  const load = useCallback(
    () => (checkIns ? adminApi.employeeCheckIns : adminApi.employeeSales)({ ...filters, page }),
    [checkIns, filters, page],
  )
  const { data, error, reload } = useResult(load)
  return <section className="card employees-panel">
    <h2>{checkIns ? 'Employee check-ins' : 'Walk-in sales and cash collection'}</h2>
    <form className="employees-actions" onSubmit={(e) => {
      e.preventDefault()
      const values = Object.fromEntries(new FormData(e.currentTarget))
      const employee = values.employee.trim().replace(/^HAP-/i, '')
      setPage(1)
      setFilters(Object.fromEntries(Object.entries({ ...values, employee, event }).filter(([, value]) => value)))
    }}>
      <label>Employee ID<input name="employee" placeholder="HAP-000001" pattern="([Hh][Aa][Pp]-)?[0-9]+" /></label>
      <EventSelect events={events} value={event} onChange={setEvent} placeholder="All events" />
      <label>From date<input name="fromDate" type="date" /></label>
      <label>Through date<input name="toDate" type="date" /></label>
      <Button type="submit">Apply filters</Button>
    </form>
    <ErrorText message={error} />
    {error && <Button type="button" variant="secondary" onClick={reload}>Retry</Button>}
    {!data && !error && <p role="status">Loading report…</p>}
    {data && (checkIns ? <Table headers={['Employee', 'Event', 'Ticket', 'Admitted', 'Time']} rows={data.results.map((row) => [
      row.id, row.employeeName + ' · ' + row.employeeId, row.eventName, row.ticketId, row.admissions, dateTime(row.createdAt),
    ])} /> : <>
      <div className="employees-totals">
        <span>Walk-in bookings <strong>{data.totals.bookings}</strong></span>
        <span>Tickets sold <strong>{data.totals.tickets}</strong></span>
        <span>Cash collected <strong>{inr(data.totals.cash)}</strong></span>
      </div>
      <Summary title="By employee" rows={data.byEmployee} />
      <Summary title="By event" rows={data.byEvent} />
      <Summary title="Daily sales (IST)" rows={data.byDay} />
      <details><summary>By ticket type</summary><Table headers={['Event', 'Type', 'Price', 'Tickets', 'Subtotal']}
        rows={data.byTicketType.map((row, index) => [index, row.eventName, row.label, inr(row.price), row.freeTickets ? `${row.tickets} (${row.freeTickets} free)` : row.tickets, inr(row.subtotal)])} /></details>
      <Table headers={['Booking', 'Employee', 'Event', 'Ticket types', 'Quantity', 'Payment', 'Cash collected', 'Booked (IST)', 'Check-in']}
        rows={data.results.map((row) => [
          row.id, row.id, row.employeeName + ' · ' + row.employeeId, row.eventName,
          row.items.map((item) => item.qty + ' × ' + item.label + ' @ ' + inr(item.price)).join(', '),
          row.freeTickets ? `${row.tickets} (${row.freeTickets} free)` : row.tickets, 'Cash', inr(row.amount), dateTime(row.createdAt), row.checkedInTickets + ' / ' + row.tickets,
        ])} />
    </>)}
    <Pager response={data} page={page} setPage={setPage} />
  </section>
}

export default function EmployeesPage() {
  const { setAuthed, showToast } = useAdmin()
  const [tab, setTab] = useState('Directory')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const eventList = useResult(adminApi.listEvents)
  const events = eventList.data?.events || []

  async function run(operation, message) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await operation()
      showToast(message)
    } catch (failure) {
      if (failure.status === 401 || failure.status === 403) setAuthed(false)
      else setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="employees-page">
    <nav className="employees-actions" aria-label="Employee management">
      {['Directory', 'Assignments', 'Cash reports', 'Check-ins'].map((label) => <Button type="button" key={label}
        variant={tab === label ? 'navy' : 'secondary'} onClick={() => { setTab(label); setError('') }}>{label}</Button>)}
    </nav>
    <ErrorText message={error || eventList.error} />
    {tab === 'Directory' && <Directory events={events} run={run} busy={busy} />}
    {tab === 'Assignments' && <Assignments events={events} run={run} busy={busy} />}
    {(tab === 'Cash reports' || tab === 'Check-ins') && <Reports key={tab} events={events} checkIns={tab === 'Check-ins'} />}
  </div>
}
