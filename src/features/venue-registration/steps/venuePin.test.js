import assert from 'node:assert/strict';
import test from 'node:test';
import { addressParts, isVenueMapsLink, linkPoint, mismatch, point } from './venuePin.js';

test('full Hyderabad and dropped Warangal pins are usable; viewport and invalid pins are not', () => {
  assert.deepEqual(linkPoint('https://www.google.com/maps/place/Venue/@17,79/data=!3d17.385!4d78.4867'), { lat: 17.385, lng: 78.4867 });
  assert.deepEqual(linkPoint('https://www.google.com/maps?q=17.9689,79.5941'), { lat: 17.9689, lng: 79.5941 });
  assert.equal(linkPoint('https://www.google.com/maps/@17.9689,79.5941,18z'), null);
  for (const [lat, lng] of [[0, 0], [NaN, 79], [17, Infinity], [null, 78], [120, 78]]) {
    assert.equal(point(lat, lng), null);
  }
});

test('Kurnool address scope rejects Telangana and the wrong district or PIN', () => {
  const location = { stateName: 'Andhra Pradesh', city: 'Kurnool', district: 'Kurnool', pincode: '518001' };
  assert.equal(mismatch({ state: 'Telangana', district: 'Warangal' }, location), true);
  assert.equal(mismatch({ state: 'Telangana', city: 'Hyderabad' }, location), true);
  assert.equal(mismatch({ state: 'Andhra Pradesh', district: 'Nandyal' }, location), true);
  assert.equal(mismatch({ state: 'Andhra Pradesh', district: 'Kurnool', postalCode: '518002' }, location), true);
  assert.equal(mismatch({ state: 'AP', district: 'Kurnool', city: 'Kallur', postalCode: '518001' }, location), false);
});

test('an address outside Telangana and Andhra Pradesh retains its full search scope', () => {
  const address = { houseStreet: '41 Long Street', area: 'Chetpet', city: 'Chennai', district: 'Chennai', stateName: 'Tamil Nadu', pincode: '600031' };
  assert.deepEqual(addressParts(address), ['41 Long Street', 'Chetpet', 'Chennai', 'Chennai', 'Tamil Nadu', '600031', 'India']);
  assert.equal(mismatch({ state: 'Tamil Nadu', city: 'Chennai', postalCode: '600031' }, address), false);
});

test('share links work and unrelated URLs cannot supply pins', () => {
  assert.equal(isVenueMapsLink('https://maps.app.goo.gl/Kurnool'), true);
  assert.equal(isVenueMapsLink('https://goo.gl/maps/Warangal'), true);
  assert.equal(linkPoint('https://maps.google.com.example.org/maps?q=15.8281,78.0373'), null);
});
