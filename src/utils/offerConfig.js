export const offerKey = value => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const integer = (raw, min, max = 1000000) => raw !== '' && raw != null && Number.isInteger(Number(raw)) && Number(raw) >= min && Number(raw) <= max;

export function validateOfferConfig(offers = [], { tickets = [], services, admin = false } = {}) {
  if (!admin && offers.filter(o => o.enabled !== false).length > 1) return 'Only one active vendor offer is allowed per listing.';
  const codes = new Set();
  for (const offer of offers) {
    const code = String(offer.code || '').trim().toUpperCase();
    if (offer.automatic === false && !code) return 'Enter a coupon code when automatic application is turned off.';
    if (code && offer.enabled !== false && codes.has(code)) return 'Active coupon codes must be unique.';
    if (code && offer.enabled !== false) codes.add(code);
    if (code && !/^[A-Z0-9_-]{1,40}$/.test(code)) return 'Coupon codes may use letters, numbers, hyphens and underscores.';
    const start = offer.startsOn;
    const end = offer.expiresOn || offer.expiry;
    if (start && end && start > end || offer.startsAt && offer.expiresAt && Date.parse(offer.startsAt) >= Date.parse(offer.expiresAt)) return 'Offer expiry must follow its start.';
    if (offer.type === 'percent' && !integer(offer.percent ?? offer.value, 1, 100)) return 'Enter a discount percentage from 1 to 100.';
    if (offer.type === 'flat' && !integer(offer.value, 1)) return 'Enter a positive fixed discount.';
    if (offer.type === 'bogo' && (!integer(offer.buy, 1, 1000) || !integer(offer.free, 1, 1000))) return 'Enter positive whole paid and free quantities.';
    if (offer.type === 'quantity') {
      const ranges = [...(offer.ranges || [])].sort((a, b) => Number(a.min) - Number(b.min));
      if (!ranges.length || ranges.some(r => !integer(r.min, 1, 1000) || (r.max != null && r.max !== '' && !integer(r.max, Number(r.min), 1000)) || !integer(r.percent, 1, 100))) return 'Enter valid quantity ranges and discounts from 1 to 100.';
      if (ranges.some((r, i) => i > 0 && (ranges[i - 1].max == null || ranges[i - 1].max === '' || Number(ranges[i - 1].max) >= Number(r.min)))) return 'Quantity ranges cannot overlap.';
    }
    if (offer.type === 'amount') {
      if (services) return 'Amount-Based Discounts are available for event tickets.';
      const ranges = [...(offer.ranges || [])].sort((a, b) => Number(a.min) - Number(b.min));
      if (!ranges.length || ranges.some(r => !integer(r.min, 1, 20000000) || (r.max != null && r.max !== '' && !integer(r.max, Number(r.min), 20000000)) || !integer(r.discount, 1, Number(r.min)))) return 'Enter valid purchase amount ranges and a positive discount no greater than the range minimum.';
      if (ranges.some((r, i) => i > 0 && (ranges[i - 1].max == null || ranges[i - 1].max === '' || Number(ranges[i - 1].max) >= Number(r.min)))) return 'Amount ranges cannot overlap.';
    }
    if (offer.type === 'price') {
      if (!integer(offer.sellingPrice, 0)) return 'Enter a valid discounted selling price.';
      const service = services?.find(s => s.key === offer.serviceKey) || (services?.length === 1 ? services[0] : null);
      const ticket = tickets.find(t => offerKey(t.key || t.label) === offer.ticketKey);
      if ((!services && !ticket) || (services && !service) || (service?.admission && !offer.ticketKey)) return 'Choose the ticket or service for discounted pricing.';
      const normal = !services ? ticket?.price : offer.ticketKey === 'child' ? service?.childPrice ?? service?.price : service?.price;
      if (normal != null && normal !== '' && Number(offer.sellingPrice) >= Number(normal)) return 'Discounted price must be less than the normal price.';
    }
  }
  return '';
}

export const OFFER_LABELS = { percent: 'Percentage discount', flat: 'Fixed amount discount', bogo: 'Buy X Get Y Free', quantity: 'Quantity-based discounts', price: 'Slashed price / Early Bird', amount: 'Amount-Based Discounts' };

export const blankOffer = () => ({ title: '', type: 'percent', ticketKey: '', serviceKey: '', enabled: true, automatic: true,
  code: '', startsOn: '', expiresOn: '', startsAt: '', expiresAt: '', redemptionLimit: '', ticketLimit: '', perUserLimit: '',
  percent: 10, buy: 1, free: 1, repeatable: true, maxFree: '', freeTicketKey: '', sellingPrice: '',
  ranges: [{ min: 1, max: 5, percent: 5 }] });

export function benefit(offer) {
  if (offer.type === 'bogo') return `Buy ${offer.buy} Get ${offer.free} Free${offer.repeatable === false ? ' (once per booking)' : ''}`;
  if (offer.type === 'quantity') return (offer.ranges || []).map(b => `${b.min}${b.max == null || b.max === '' ? '+' : `-${b.max}`} units: ${b.percent}% OFF`).join(' | ');
  if (offer.type === 'amount') {
    const rupees = value => `₹${value == null || value === '' ? '' : Number(value).toLocaleString('en-IN')}`;
    return (offer.ranges || []).map(b => `${rupees(b.min)}${b.max == null || b.max === '' ? '+' : `–${rupees(b.max)}`}: ${rupees(b.discount)} OFF`).join(' | ');
  }
  if (offer.type === 'price') return `${offer.title || 'Early Bird'} - \u20b9${offer.sellingPrice ?? ''}`;
  if (offer.type === 'flat') return `\u20b9${offer.value} OFF`;
  return `${offer.percent ?? offer.value ?? ''}% OFF`;
}

export function servicesFromDetails(details) {
  if (details.fitness?.plans?.length) return details.fitness.plans.filter(p => p.enabled !== false).map(p => ({ key: p.id, label: p.name, price: p.price, admission: false }));
  if (details.resort?.packages?.length) return details.resort.packages.filter(p => p.enabled !== false).map(p => ({ key: p.id, label: p.name, price: p.price, childPrice: p.childPrice, admission: p.pricing !== 'per_package', hourly: p.pricing === 'per_hour' }));
  if (details.surprise) {
    const occasions = details.surprise.occasions || Object.keys(details.subCategories || {}).filter(key => details.subCategories[key]);
    return occasions.map(o => ({ key: o, label: o, price: details.surprise.occasionPrices?.[o] || details.surprise.price, admission: false }));
  }
  return [{ key: 'hourly', label: 'Hourly venue rate', admission: false, hourly: true }];
}
