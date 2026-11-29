import { canonicalState, findDistrict } from '../../../utils/indiaRegions.js';
import { exactPinCoords } from '../../../utils/maps.js';

export const clearVenuePin = { mapsLink: '', latitude: '', longitude: '' };

export function addressParts(l) {
  return [l.unitNumber, l.houseStreet, l.roadNumber, l.area, l.landmark, l.city, l.district, l.stateName, l.pincode, 'India']
    .filter(Boolean);
}

export const addressKey = (location) => JSON.stringify(addressParts(location));

export function point(lat, lng) {
  if (lat == null || lng == null || lat === '' || lng === '') return null;
  const p = { lat: Number(lat.toFixed?.(6) ?? lat), lng: Number(lng.toFixed?.(6) ?? lng) };
  return p.lat >= 6 && p.lat <= 38 && p.lng >= 68 && p.lng <= 98 ? p : null;
}

const googleDomain = /^(?:(?:www|maps)\.)?google\.(?:com|co\.in|co\.uk|ca|de|fr|com\.au|co\.jp|it|es|nl|co\.nz|com\.sg)$/;

export function isVenueMapsLink(link) {
  try {
    const url = new URL(String(link || '').trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return false;
    if (['maps.app.goo.gl', 'g.co', 'g.page'].includes(url.hostname)) return true;
    if (url.hostname === 'goo.gl') return url.pathname.startsWith('/maps/');
    return googleDomain.test(url.hostname) && (url.hostname.startsWith('maps.google.')
      || url.pathname === '/maps' || url.pathname.startsWith('/maps/'));
  } catch {
    return false;
  }
}

export function linkPoint(link) {
  if (!isVenueMapsLink(link)) return null;
  return point(...(exactPinCoords(link)?.split(',') ?? []));
}

export function mismatch(place, location) {
  const state = canonicalState(location.stateName);
  const foundState = canonicalState(place?.state);
  if (state && foundState && state !== foundState) return true;
  const district = state && findDistrict(state, location.district);
  const foundDistrict = state && findDistrict(state, place?.district);
  if (district && foundDistrict && district !== foundDistrict) return true;
  const postal = place?.postalCode || place?.formattedAddress?.match(/\b[1-9]\d{5}\b/)?.[0];
  if (postal && location.pincode) return postal !== location.pincode;
  const normalize = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const city = normalize(location.city);
  const named = [place?.city, place?.locality, place?.district].map(normalize).filter(Boolean);
  return Boolean(city && named.length && !named.includes(city) && !(district && district === foundDistrict));
}
