import { useEffect, useRef, useState } from 'react';
import { TextField } from '@/reg-ui';
import { sanitizeDigitsMax } from '@/utils/validation';
import { COUNTRY, STATE_NAMES, canonicalState, districtsOf, findDistrict } from '@/utils/indiaRegions';
import { useVenueDraftContext } from '../context/VenueDraftContext';
import VenueMapLocation from './VenueMapLocation';
import { addressKey, clearVenuePin } from './venuePin';
import { SectionSelect, SectionTextField } from '../components/SectionFields';
import { districtCentre, endSuggestSession, suggestPlaces } from './addressLookup';

const SUGGEST_DELAY_MS = 300;

const headingStyle = { fontSize: 'var(--text-lg)', fontWeight: 'var(--fw-bold)', color: 'var(--text-heading)' };

/** A saved value that isn't in the list stays visible (and flagged) instead of vanishing. */
const withSaved = (options, value, what) => (value && !options.includes(value)
  ? [{ value, label: `${value} — not a recognised ${what}, choose from the list` }, ...options]
  : options);

/**
 * A location text field with as-you-type suggestions for towns and
 * localities (Google Places through the backend), nudged towards the chosen
 * district. Free text always works — suggestions only help spelling.
 */
function PlaceSuggestField({ name, label, placeholder, required, hint }) {
  const { draft, patchSection, flushNow, currentErrors, currentSection } = useVenueDraftContext();
  const { stateName = '', district = '' } = draft.location || {};
  const value = draft.location?.[name] ?? '';
  const error = currentSection === 'location' ? currentErrors[name] : undefined;
  const [items, setItems] = useState([]);
  const [focused, setFocused] = useState(false);
  const typedRef = useRef(false);

  useEffect(() => {
    if (!typedRef.current || !focused || value.trim().length < 2) {
      setItems([]);
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      const bias = await districtCentre(stateName, district);
      const found = await suggestPlaces([value, district, stateName].filter(Boolean).join(', '), bias);
      if (alive) setItems(found.slice(0, 5));
    }, SUGGEST_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [value, focused, stateName, district]);

  const choose = (item) => {
    typedRef.current = false;
    patchSection('location', (prev) => prev[name] === item.main ? prev : { ...prev, ...clearVenuePin, [name]: item.main });
    endSuggestSession();
    setItems([]);
  };

  return (
    <div style={{ position: 'relative' }}>
      <TextField
        label={label}
        required={required}
        placeholder={placeholder}
        hint={hint}
        value={value}
        error={error}
        autoComplete="off"
        onChange={(e) => {
          typedRef.current = true;
          const next = e.target.value;
          patchSection('location', (prev) => ({ ...prev, ...clearVenuePin, [name]: next }));
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          flushNow();
        }}
      />
      {focused && items.length > 0 && (
        <ul
          role="listbox"
          aria-label={`Suggestions for ${label}`}
          style={{
            position: 'absolute', zIndex: 5, left: 0, right: 0, top: '100%', margin: '4px 0 0', padding: 4,
            listStyle: 'none', background: 'var(--surface-card)', border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', maxHeight: 240, overflowY: 'auto',
          }}
        >
          {items.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                role="option"
                aria-selected="false"
                // mousedown, not click: the input's blur must not close the list first.
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(item);
                }}
                style={{
                  width: '100%', textAlign: 'left', padding: '8px 10px', border: 0, background: 'none',
                  borderRadius: 'var(--radius-sm)', cursor: 'pointer', display: 'flex', flexDirection: 'column',
                }}
              >
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-heading)' }}>{item.main}</span>
                {item.secondary && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{item.secondary}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Step 2 · Location — anywhere in India: Country → State → District →
 * City / Town → Locality, the street address, PIN code and the map location.
 * Changing the state clears the district and everything inside it; changing
 * the district clears the town and locality.
 */
export default function LocationStep() {
  const { draft, setField, patchSection, adminEdit, currentErrors } = useVenueDraftContext();
  const l = draft.location || {};
  const stateName = l.stateName || '';
  const districts = districtsOf(stateName);

  // Older drafts may hold another spelling ('TS', 'Rangareddy',
  // 'Medchal–Malkajgiri'): switch it to the list's own name once.
  useEffect(() => {
    const state = canonicalState(stateName);
    if (state && state !== stateName) setField('location', 'stateName', state);
    const district = state && l.district ? findDistrict(state, l.district) : null;
    if (district && district !== l.district) setField('location', 'district', district);
    if (!l.country) setField('location', 'country', COUNTRY);
  }, [stateName, l.district, l.country, setField]);

  const onState = (next) => {
    if (next === stateName) return;
    patchSection('location', (prev) => ({ ...prev, stateName: next, district: '', city: '', area: '', ...clearVenuePin }));
  };
  const onDistrict = () => {
    patchSection('location', (prev) => ({ ...prev, city: '', area: '', ...clearVenuePin }));
  };

  const clearPin = () => patchSection('location', (prev) => ({ ...prev, ...clearVenuePin }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={headingStyle}>Address</div>

      <div className="rv-grid-2">
        <TextField label="Country" value={COUNTRY} readOnly disabled hint="Venues can be registered anywhere in India." />
        <SectionSelect
          section="location"
          name="stateName"
          label="State / Union territory"
          required
          placeholder="Select your state"
          options={withSaved(STATE_NAMES, canonicalState(stateName) ? '' : stateName, 'state')}
          onValue={onState}
        />
      </div>

      <div className="rv-grid-2">
        <SectionSelect
          section="location"
          name="district"
          label="District"
          required
          placeholder={stateName ? 'Select your district' : 'Select a state first'}
          options={withSaved(districts, l.district, 'district')}
          disabled={!districts.length}
          onValue={onDistrict}
        />
        <PlaceSuggestField
          name="city"
          label="City / Town"
          required
          placeholder={l.district ? `e.g. a town in ${l.district}` : 'e.g. Hyderabad'}
        />
      </div>

      <div className="rv-grid-2">
        <PlaceSuggestField name="area" label="Locality / Area" placeholder="e.g. Kondapur" />
        <SectionTextField
          section="location"
          name="pincode"
          label="PIN code"
          required
          inputMode="numeric"
          placeholder="500084"
          sanitize={(v) => sanitizeDigitsMax(v, 6)}
          onValue={clearPin}
        />
      </div>

      <SectionTextField
        section="location"
        name="houseStreet"
        onValue={clearPin}
        label="Street address"
        required
        placeholder="e.g. 8-2-120, Road No. 2, Banjara Hills"
      />

      <div className="rv-grid-2">
        <SectionTextField section="location" name="unitNumber" onValue={clearPin} label="Building / Floor / Unit number (optional)" placeholder="e.g. 2nd floor, Unit 4" />
        <SectionTextField section="location" name="roadNumber" onValue={clearPin} label="Road number (optional)" placeholder="e.g. Road No. 12" />
      </div>

      <SectionTextField section="location" name="landmark" onValue={clearPin} label="Landmark (optional)" placeholder="e.g. Opp. Bus Stand" />

      {!adminEdit && (
        <VenueMapLocation
          key={addressKey(l)}
          location={l}
          venueName={draft.basics?.venueName}
          error={currentErrors?.mapsLink}
          onStart={() => patchSection('location', (prev) => ({ ...prev, ...clearVenuePin }))}
          onChange={(values) => patchSection('location', (prev) => ({ ...prev, ...values }))}
        />
      )}
    </div>
  );
}
