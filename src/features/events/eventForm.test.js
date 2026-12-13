import test from 'node:test';
import assert from 'node:assert/strict';
import { blankEvent, eventToForm, toPayload, validateEvent } from './eventForm.js';

const tickets = [{ key: 'family', label: 'Family', price: '1500', seatsPerTicket: 4 }];
test('event fee editor preserves zero, explicit rates and global fallback', () => {
  for (const rate of [null, 0, 15, 25, 40]) {
    const form = eventToForm({ convenienceFee: rate });
    assert.equal(toPayload(form).convenienceFee, rate);
    assert.equal(validateEvent(form).convenienceFee, undefined);
  }
  for (const rate of ['-1', '1.5', '1000001', 'invalid']) {
    assert.ok(validateEvent({ ...blankEvent(), convenienceFee: rate }).convenienceFee);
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
