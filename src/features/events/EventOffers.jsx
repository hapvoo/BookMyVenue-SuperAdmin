import { validateOfferConfig, blankOffer, benefit, OFFER_LABELS } from '@/utils/offerConfig.js';
import Button from '../../components/ui/Button.jsx';

const field = { display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0, fontSize: 14, fontWeight: 600 };
const entry = { padding: '9px 10px', width: '100%', minHeight: 40, border: '1px solid var(--border-default)', borderRadius: 8, background: 'var(--surface-card)', color: 'var(--text-heading)', font: 'inherit' };
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 175px),1fr))', gap: 12 };
const muted = { color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 };
const slug = (value) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export default function EventOffers({ offers = [], tickets = [], services, onChange, admin = false }) {
  const listing = Array.isArray(services);
  const error = validateOfferConfig(offers, { tickets, services, admin });
  const change = (index, patch) => onChange(offers.map((offer, i) => i === index ? { ...offer, ...patch } : offer));
  const input = (offer, index, name, label, type = 'text', attrs = {}) => {
    let value = offer[name] ?? (name === 'percent' ? offer.value : name === 'expiresOn' ? offer.expiry : '') ?? '';
    if (type === 'datetime-local') value = String(value).slice(0, 16);
    return <label style={field}>{label}<input style={entry} type={type} value={value}
      onChange={e => change(index, { [name]: e.target.value })} {...attrs} /></label>;
  };
  const toggle = (offer, index, key, label, fallback = false) => <label style={{ ...muted, color: 'var(--text-heading)' }}>
    <input type="checkbox" checked={offer[key] ?? fallback} onChange={e => change(index, { [key]: e.target.checked })} /> {label}</label>;
  return (
    <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
      <strong>{listing ? 'Service offers' : 'Ticket offers'}</strong>
      {error && <small role="alert" style={{ color: 'var(--error-600)' }}>{error}</small>}
      <small style={muted}>Promotions apply individually unless Super Admin authorizes an Early Bird combination. {listing ? 'The normal service price stays available when an offer ends.' : 'Select the total ticket quantity, including free tickets. Fees follow the existing admission rules.'}</small>
      {offers.map((offer, index) => {
        const service = services?.find(s => s.key === offer.serviceKey);
        const admission = !listing || (service ? service.admission : services.some(s => s.admission));
        const options = listing ? (admission ? [{ key: 'adult', label: 'Adult' }, { key: 'child', label: 'Child' }] : []) : tickets.filter(t => t.label || t.key).map(t => ({ ...t, key: slug(t.key || t.label) }));
        const ticket = options.find(t => t.key === offer.ticketKey);
        const original = listing ? (offer.ticketKey === 'child' ? service?.childPrice ?? service?.price : service?.price) : ticket?.price;
        const normal = Number(original || offer.originalPrice || 0);
        const sale = Number(offer.sellingPrice);
        const validSale = offer.sellingPrice !== '' && normal > sale && sale >= 0;
        return <fieldset key={offer.id || index} style={{ border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 14, display: 'grid', gap: 12, minWidth: 0 }}>
          <legend style={{ fontWeight: 700 }}>{offer.title || (offer.source === 'vendor' ? 'Vendor-funded offer' : admin ? 'HAPVOO-funded offer' : 'Offer')}</legend>
          <div style={grid}>
            <label style={field}>Type<select style={entry} value={offer.type} onChange={e => {
              const type = e.target.value;
              const patch = { type };
              if (type === 'amount') {
                patch.ranges = [{ min: 500, max: 1000, discount: 100 }];
                patch.maxDiscount = '';
              }
              if (type === 'quantity' && !(offer.ranges || []).every(r => r.percent != null)) patch.ranges = [{ min: 1, max: 5, percent: 5 }];
              change(index, patch);
            }}>
              {Object.entries(OFFER_LABELS).filter(([key]) => (key !== 'flat' || listing) && (key !== 'amount' || !listing) && (admission || !['bogo', 'quantity'].includes(key))).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            {listing && <label style={field}>Service<select style={entry} value={offer.serviceKey || ''} onChange={e => change(index, { serviceKey: e.target.value, ticketKey: '', freeTicketKey: '' })}>
              <option value="">All applicable services</option>{services.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select></label>}
            {admission && <label style={field}>Ticket category<select style={entry} value={offer.ticketKey || ''} onChange={e => change(index, { ticketKey: e.target.value, freeTicketKey: '' })}>
              <option value="">All ticket categories</option>{options.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select></label>}
            {input(offer, index, 'title', 'Offer label (optional)', 'text', { maxLength: 100 })}
            {input(offer, index, 'description', 'Description (optional)', 'text', { maxLength: 500 })}
            {input(offer, index, 'code', 'Coupon code (optional)', 'text', { maxLength: 40 })}
            {input(offer, index, 'startsOn', 'Valid from (date)', 'date')}
            {input(offer, index, 'expiresOn', 'Valid until (date)', 'date')}
            {input(offer, index, 'startsAt', 'Start date and time (IST)', 'datetime-local')}
            {input(offer, index, 'expiresAt', 'End date and time (IST)', 'datetime-local')}
            {input(offer, index, 'redemptionLimit', 'Redemption limit (0 = unlimited)', 'number', { min: 0 })}
            {input(offer, index, 'ticketLimit', 'Discounted unit limit (0 = unlimited)', 'number', { min: 0 })}
            {input(offer, index, 'perUserLimit', 'Uses per customer (optional)', 'number', { min: 0 })}
            {input(offer, index, 'minAmount', 'Minimum spend (optional)', 'number', { min: 0 })}
            {admin && input(offer, index, 'priority', 'Priority (higher applies first)', 'number', { min: 0, max: 1000 })}
            {offer.type === 'percent' && input(offer, index, 'percent', 'Discount (%)', 'number', { min: 1, max: 100 })}
            {offer.type === 'flat' && input(offer, index, 'value', 'Amount off (\u20b9)', 'number', { min: 1 })}
            {['percent', 'amount'].includes(offer.type) && input(offer, index, 'maxDiscount', 'Maximum discount (optional)', 'number', { min: 0 })}
            {offer.type === 'bogo' && <>
              {input(offer, index, 'buy', 'Paid quantity', 'number', { min: 1, max: 1000 })}
              {input(offer, index, 'free', 'Free quantity', 'number', { min: 1, max: 1000 })}
              {input(offer, index, 'maxFree', 'Max free units per booking', 'number', { min: 0, max: 1000 })}
              {offer.ticketKey && <label style={field}>Free category<select style={entry} value={offer.freeTicketKey || ''} onChange={e => change(index, { freeTicketKey: e.target.value })}>
                <option value="">Same as paid category</option>{options.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select></label>}
            </>}
            {offer.type === 'price' && <>
              <label style={field}>Original price (current normal rate)<input style={entry} readOnly value={normal || 'From configured service price'} /></label>
              {input(offer, index, 'sellingPrice', 'Discounted selling price (\u20b9)', 'number', { min: 0 })}
            </>}
          </div>
          {offer.type === 'bogo' && toggle(offer, index, 'repeatable', 'Repeat for each eligible group', true)}
          {offer.type === 'price' && (admin ? toggle(offer, index, 'allowStacking', 'Allow one additional promotion on this reduced selling price') : offer.allowStacking && <small style={muted}>Super Admin has approved one additional promotion for this price.</small>)}
          {['quantity', 'amount'].includes(offer.type) && <div style={{ display: 'grid', gap: 8 }}>
            {offer.type === 'amount' && <small style={muted}>The matching range applies a fixed discount to the selected ticket categories' subtotal before convenience fees. Leave the maximum blank for an open-ended range.</small>}
            {(offer.ranges || []).map((band, bandIndex) => <div key={bandIndex} style={grid}>
              {Object.entries(offer.type === 'amount' ? { min: 'From amount (₹)', max: 'To amount (₹, blank = unlimited)', discount: 'Discount (₹)' } : { min: 'From quantity', max: 'To quantity (blank = unlimited)', percent: 'Discount (%)' }).map(([key, label]) => <label key={key} style={field}>{label}<input style={entry} type="number" min={1} step={1} max={offer.type === 'amount' ? 20000000 : key === 'percent' ? 100 : 1000} value={band[key] ?? ''}
                onChange={e => change(index, { ranges: offer.ranges.map((r, i) => i === bandIndex ? { ...r, [key]: e.target.value } : r) })} /></label>)}
              <Button type="button" variant="ghost" size="sm" onClick={() => change(index, { ranges: offer.ranges.filter((_, i) => i !== bandIndex) })}>Remove range</Button>
            </div>)}
            <Button type="button" variant="secondary" size="sm" onClick={() => change(index, { ranges: [...(offer.ranges || []), offer.type === 'amount' ? { min: '', max: '', discount: '' } : { min: 6, max: 10, percent: 10 }] })}>Add range</Button>
          </div>}
          <label style={field}>Terms and conditions (optional)<textarea style={entry} rows={2} value={offer.terms || ''} maxLength={1000} onChange={e => change(index, { terms: e.target.value })} /></label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {toggle(offer, index, 'enabled', 'Enabled', true)}
            {toggle(offer, index, 'automatic', 'Apply automatically', !offer.code)}
          </div>
          <div style={{ background: 'var(--surface-sunken)', borderRadius: 8, padding: 10, fontSize: 14 }}>
            <span style={muted}>Customer preview</span><div style={{ fontWeight: 700, color: 'var(--text-accent)' }}>
              {offer.type === 'price' && validSale ? <><del style={muted}>{'\u20b9'}{normal}</del> {'\u20b9'}{sale} | {Math.round((normal - sale) * 100 / normal)}% OFF</> : benefit(offer)}
            </div>{offer.description && <small>{offer.description}</small>}
          </div>
          {offer.status && <small style={muted}>{offer.status} | {offer.redemptions || 0} redeemed | {offer.reservedRedemptions || 0} reserved | {'\u20b9'}{offer.totalDiscount || 0} savings</small>}
          <div><Button type="button" variant="ghost" size="sm" onClick={() => {
            if (offer.id && !window.confirm('Archive this offer? Existing bookings keep their original price.')) return;
            onChange(offers.filter((_, i) => i !== index));
          }}>Remove offer</Button></div>
        </fieldset>;
      })}
      {(admin ? offers.length < 30 : !offers.some(o => o.enabled !== false)) && <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...offers, blankOffer()])}>Add offer</Button>}
    </div>
  );
}
