import { validateOfferConfig, benefit, OFFER_LABELS } from '@/utils/offerConfig.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import EventOffers from './EventOffers';
import { adminApi as api } from '@/services/adminApi';

const ADMIN = true;
const control = { minHeight: 40, padding: '8px 10px', border: '1px solid var(--border-default)', borderRadius: 8, background: 'var(--surface-card)', color: 'var(--text-heading)', width: '100%', font: 'inherit' };
const group = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 170px),1fr))', gap: 10 };
const panel = { minWidth: 0, border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 16, background: 'var(--surface-card)' };
const idOf = target => `${target.kind}:${target.id}`;
const formatDate = value => value ? String(value).replace('T', ' ').slice(0, 16) : 'Open-ended';

export default function OfferManagement() {
  const [targets, setTargets] = useState([]);
  const [selected, setSelected] = useState('');
  const [offers, setOffers] = useState([]);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [vendor, setVendor] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const target = targets.find(row => idOf(row) === selected);
  const dirty = Boolean(target && JSON.stringify(offers) !== JSON.stringify(target.offers || []));

  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const refresh = useCallback(async () => {
    setLoading(true); setError(''); setMessage('');
    try {
      const response = await api.getOfferTargets();
      const rows = response.targets || [];
      setTargets(rows);
      const current = rows.find(row => idOf(row) === selectedRef.current);
      setSelected(current ? selectedRef.current : '');
      setOffers(current?.offers || []);
    } catch (err) { setError(err.message || 'Could not load offers.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const edit = row => {
    if (dirty && !window.confirm('Discard unsaved offer changes?')) return;
    setSelected(row ? idOf(row) : '');
    setOffers(row?.offers || []);
    setError(''); setMessage('');
  };
  const save = async () => {
    if (!target || !dirty || saving) return;
    const problem = validateOfferConfig(offers, { tickets: target.tickets, services: target.kind === 'listing' ? target.services : undefined, admin: ADMIN });
    if (problem) { setError(problem); return; }
    setSaving(true); setError(''); setMessage('');
    try {
      const response = await api.saveOfferTarget(target.kind, target.id, { version: target.version, offers });
      const current = response.target;
      setTargets(previous => previous.map(row => idOf(row) === selected ? current : row));
      setOffers(current.offers || []);
      setMessage('Offers saved successfully.');
    } catch (err) { setError(err.message || 'Could not save offers.'); }
    finally { setSaving(false); }
  };
  const filtered = targets.filter(row => (!vendor || row.vendorId === vendor) && `${row.name} ${row.category} ${row.vendor || ''}`.toLowerCase().includes(search.toLowerCase()));
  const rows = filtered.flatMap(row => (row.offers || []).filter(offer => (!type || type === offer.type) && (!status || status === offer.status)).map(offer => ({ row, offer })));
  const vendors = [...new Map(targets.filter(row => row.vendorId).map(row => [row.vendorId, row.vendor])).entries()];
  return <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
      <div><h2 style={{ margin: 0 }}>Offer management</h2><p style={{ margin: '4px 0', color: 'var(--text-muted)' }}>Create, edit and monitor promotions for eligible listings.</p></div>
      <Button type="button" variant="secondary" disabled={loading || saving} onClick={() => { if (!dirty || window.confirm('Discard unsaved offer changes?')) refresh(); }}>Refresh</Button>
    </div>
    {loading && <p role="status">Loading listings and offers...</p>}
    {error && <p role="alert" style={{ color: 'var(--error-600)' }}>{error}</p>}
    {message && <p role="status" style={{ color: 'var(--success-600, #18794e)' }}>{message}</p>}
    {!loading && <>
      <div style={panel}>
        <div style={group}>
          <label>Search listing<input style={control} value={search} onChange={e => setSearch(e.target.value)} placeholder="Event or venue name" /></label>
          <label>Offer status<select style={control} value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['active', 'upcoming', 'expired', 'disabled', 'exhausted'].map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Offer type<select style={control} value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{Object.entries(OFFER_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          {ADMIN && <label>Vendor<select style={control} value={vendor} onChange={e => setVendor(e.target.value)}><option value="">All vendors</option>{vendors.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
        </div>
        <div style={{ overflowX: 'auto', marginTop: 14 }}>
          {rows.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No offers match these filters.</p> : <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, textAlign: 'left' }}>
            <thead><tr>{['Offer', 'Listing / category', 'Status', 'Benefit', 'Validity', 'Funding', 'Usage', ''].map((heading, index) => <th key={index} style={{ padding: 10, background: 'var(--surface-sunken)' }}>{heading}</th>)}</tr></thead>
            <tbody>{rows.map(({ row, offer }) => <tr key={`${idOf(row)}:${offer.id}`} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <td style={{ padding: 10, fontWeight: 700 }}>{offer.title}<div style={{ fontWeight: 400, color: 'var(--text-muted)' }}>{OFFER_LABELS[offer.type]}</div></td>
              <td style={{ padding: 10 }}>{row.name}<div style={{ color: 'var(--text-muted)' }}>{offer.ticketKey || offer.serviceKey || 'All applicable categories'}</div></td>
              <td style={{ padding: 10, textTransform: 'capitalize' }}>{offer.status}</td>
              <td style={{ padding: 10 }}>{benefit(offer)}</td>
              <td style={{ padding: 10, whiteSpace: 'nowrap' }}>{formatDate(offer.startsAt || offer.startsOn)}<br />{formatDate(offer.expiresAt || offer.expiresOn)}</td>
              <td style={{ padding: 10 }}>{offer.source === 'platform' ? 'HAPVOO' : 'Vendor'}<div style={{ color: 'var(--text-muted)' }}>Creator {offer.createdByName || offer.createdBy || 'Legacy'}<br />Edited {formatDate(offer.modifiedAt)}</div></td>
              <td style={{ padding: 10 }}>{offer.redemptions || 0} redeemed<br />{'\u20b9'}{offer.totalDiscount || 0} saved</td>
              <td style={{ padding: 10 }}><Button type="button" variant="secondary" size="sm" disabled={saving} onClick={() => edit(row)}>Edit / preview</Button></td>
            </tr>)}</tbody>
          </table>}
        </div>
      </div>
      <div style={panel}>
        <label style={{ display: 'block', fontWeight: 700 }}>Choose a listing to manage offers<select style={control} value={selected} disabled={saving} onChange={e => edit(targets.find(row => idOf(row) === e.target.value))}>
          <option value="">Select an event or venue</option>{targets.map(row => <option key={idOf(row)} value={idOf(row)}>{row.name} ({row.kind === 'event' ? 'Event' : row.category || 'Venue'})</option>)}
        </select></label>
        {target && <>
          <EventOffers admin={ADMIN} offers={offers} tickets={target.tickets} services={target.kind === 'listing' ? target.services : undefined} onChange={setOffers} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}><Button type="button" variant="secondary" disabled={!dirty || saving} onClick={() => setOffers(target.offers || [])}>Reset changes</Button><Button type="button" disabled={!dirty || saving} loading={saving} onClick={save}>{saving ? 'Saving...' : 'Save offers'}</Button></div>
        </>}
      </div>
    </>}
  </div>;
}
