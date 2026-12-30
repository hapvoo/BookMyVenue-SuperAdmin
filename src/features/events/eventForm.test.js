import test from 'node:test';
import assert from 'node:assert/strict';
import { blankEvent, eventToForm, toPayload, validateEvent } from './eventForm.js';

const tickets = [{ key: 'family', label: 'Family', price: '1500', seatsPerTicket: 4 }];
test('admin saves multiline ticket descriptions and validates amount slabs', () => {
  const description = 'Family entry\n• Includes four people\n- ID required';
  const offer = { type: 'amount', ranges: [{ min: 500, max: 1000, discount: 100 }, { min: 1100, max: '', discount: 200 }] };
  const form = { ...blankEvent(), ticketTypes: [{ ...tickets[0], description }], offers: [offer] };
  const payload = toPayload(form);
  assert.equal(payload.ticketTypes[0].description, description);
  assert.equal(eventToForm(payload).ticketTypes[0].description, description);
  assert.deepEqual(payload.offers, [offer]);
  assert.equal(validateEvent(form).offers, undefined);
  assert.match(validateEvent({ ...form, offers: [{ ...offer, ranges: [{ min: 500, max: 1000, discount: 100 }, { min: 1000, max: '', discount: 200 }] }] }).offers, /overlap/);
  assert.match(validateEvent({ ...form, ticketTypes: [{ ...tickets[0], description: 'x'.repeat(3001) }] }).ticketTypes, /description/);
});
test('event content edits do not overwrite fees managed in Platform Settings', () => {
  for (const form of [blankEvent(), eventToForm({ convenienceFee: 25, convenienceFeePercent: '5.50' })]) {
    const payload = toPayload(form);
    assert.equal('convenienceFee' in payload, false);
    assert.equal('convenienceFeePercent' in payload, false);
  }
});
test('admin accepts only custom tickets and preserves purchase limits on edit', () => {
  const form = { ...blankEvent(), ticketTypes: tickets };
  assert.equal(validateEvent(form).ticketTypes, undefined);
  assert.equal(toPayload(form).ticketTypes[0].seatsPerTicket, 4);
  const saved = eventToForm({ ticketTypes: [{ ...tickets[0], maxPerOrder: 3 }], dates: [] });
  assert.equal(toPayload(saved).ticketTypes[0].maxPerOrder, 3);
});
test('admin validates every ticket name, price and admits and requires an active type', () => {
  for (const patch of [{ label: '' }, { price: '' }, { price: '1.5' }, { price: '-1' },
    { seatsPerTicket: '' }, { seatsPerTicket: '0' }, { seatsPerTicket: '-1' }, { seatsPerTicket: '2.5' }, { isActive: false }]) {
    assert.ok(validateEvent({ ...blankEvent(), ticketTypes: [{ ...tickets[0], ...patch }] }).ticketTypes, JSON.stringify(patch));
  }
  assert.ok(validateEvent({ ...blankEvent(), ticketTypes: [] }).ticketTypes);
});

for (const count of [1, 8, 9, 12, 20, 35, 100]) {
  test(`admin creates and edits ${count} ticket types without truncating settings`, () => {
    const ticketTypes = Array.from({ length: count }, (_, i) => ({
      key: `tier-${i}`, label: `Tier ${i}`, price: String(100 + i),
      seatsPerTicket: i % 5 + 1, maxPerOrder: i % 4, isActive: true,
    }));
    const form = { ...blankEvent(), ticketTypes };
    assert.equal(validateEvent(form).ticketTypes, undefined);
    const payload = toPayload(form);
    assert.equal(payload.ticketTypes.length, count);
    const restored = eventToForm({ ...payload, id: 'event' });
    assert.deepEqual(toPayload(restored).ticketTypes, payload.ticketTypes);
    restored.ticketTypes[count - 1] = { ...restored.ticketTypes[count - 1], label: 'Renamed ticket', price: '999', seatsPerTicket: 3 };
    assert.deepEqual(toPayload(restored).ticketTypes[count - 1], {
      ...payload.ticketTypes[count - 1], label: 'Renamed ticket', price: 999, seatsPerTicket: 3,
    });
    assert.ok(validateEvent({ ...form, ticketTypes: [...ticketTypes, { ...ticketTypes[0] }] }).ticketTypes);
    assert.ok(validateEvent({ ...form, ticketTypes: [...ticketTypes, { key: 'invalid', label: 'Invalid', price: '-1', seatsPerTicket: 1 }] }).ticketTypes);
  });
}
