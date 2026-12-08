import { useEffect, useRef, useState } from 'react';
import { Button, TextField } from '@/reg-ui';
import { catalogApi } from '@/services/catalogApi';
import { mapEmbedSrc, openInMapsUrl } from '@/utils/maps';
import VenuePinMap from './VenuePinMap';
import { addressParts, isVenueMapsLink, linkPoint, mismatch, point } from './venuePin';

export default function VenueMapLocation({
  location, venueName, onChange, onStart, error, allowGps = true, savedPoint,
  onConfirmAddress, onPendingChange,
}) {
  const subject = onConfirmAddress ? 'event' : 'venue';
  const legacyPin = point(location.latitude, location.longitude);
  const fromLink = linkPoint(location.mapsLink);
  const saved = fromLink || legacyPin || savedPoint;
  const [editing, setEditing] = useState(() => {
    if (onConfirmAddress || !allowGps) return !saved;
    return !fromLink || Boolean(legacyPin && (legacyPin.lat !== fromLink.lat || legacyPin.lng !== fromLink.lng));
  });
  const [link, setLink] = useState(onConfirmAddress && saved ? '' : location.mapsLink || '');
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const session = useRef('');
  const [showSearch, setShowSearch] = useState(false);
  const [candidate, setCandidate] = useState(null);
  const [results, setResults] = useState([]);
  const [centre, setCentre] = useState(saved);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [conflict, setConflict] = useState(false);
  const version = useRef(0);
  const resolveLink = useRef(null);
  const resolveTimer = useRef(null);
  useEffect(() => () => { version.current += 1; }, []);

  function begin() {
    clearTimeout(resolveTimer.current);
    setCandidate(null);
    setResults([]);
    setSuggestions([]);
    setStatus('');
    setBusy(false);
    setVerified(false);
    setConflict(false);
    return ++version.current;
  }

  async function preview(p, id, label, selectedPlace) {
    if (id !== version.current) return;
    if (!p) {
      setStatus(subject === 'event' ? 'Choose an event location inside India.' : 'Choose a venue location inside India.');
      setBusy(false);
      return;
    }
    onPendingChange?.(true);
    setCandidate({ ...p, label, place: selectedPlace });
    setBusy(true);
    try {
      const place = await catalogApi.reverseGeocode(p.lat, p.lng);
      if (id !== version.current) return;
      setCandidate({ ...p, label: [...new Set([label, place?.formattedAddress].filter(Boolean))].join(' · '), place: place || selectedPlace });
      setConflict(mismatch(place, location));
      setVerified(Boolean(place || selectedPlace));
    } catch {
      if (id !== version.current) return;
      setVerified(Boolean(selectedPlace));
    } finally {
      if (id === version.current) setBusy(false);
    }
  }

  async function find(term, id) {
    const address = addressParts(location);
    const query = [...new Set([term, ...address].filter(Boolean))].join(', ');
    const rows = await catalogApi.searchPlaces(query, { state: location.stateName, district: location.district, address: true });
    if (id !== version.current) return;
    const choices = rows.filter((row) => point(row.lat, row.lng) && !mismatch(row, location));
    setResults(choices);
    if (!choices.length) setStatus('No matching places found. Check the address or select the venue on the map.');
  }

  async function resolve() {
    const id = begin();
    if (!link.trim() || !isVenueMapsLink(link)) {
      setStatus('Paste a Google Maps share link.');
      return;
    }
    setBusy(true);
    try {
      const exact = linkPoint(link);
      if (exact) return await preview(exact, id);
      const response = await catalogApi.resolveMapsLinkDetails(link);
      if (id !== version.current) return;
      const pin = response.exact && point(response.coordinates?.lat, response.coordinates?.lng);
      if (pin) return await preview(pin, id, response.placeName);
      if (response.placeId) {
        const place = await catalogApi.placeDetails(response.placeId).catch(() => null);
        if (id !== version.current) return;
        const selected = point(place?.lat, place?.lng);
        if (selected && !mismatch(place, location)) return await preview(selected, id, place.formattedAddress, place);
      }
      setShowSearch(true);
      await find(response.placeName || venueName, id);
    } catch {
      if (id === version.current) setStatus('We could not resolve this link. Try again, search for the venue, or select it on the map.');
    } finally {
      if (id === version.current) setBusy(false);
    }
  }

  useEffect(() => { resolveLink.current = resolve; });
  useEffect(() => {
    if (!editing || !link.trim() || !isVenueMapsLink(link)) return undefined;
    if (onPendingChange && link === location.mapsLink) return undefined;
    resolveTimer.current = setTimeout(() => resolveLink.current(), 500);
    return () => clearTimeout(resolveTimer.current);
  }, [editing, link, location.mapsLink, onPendingChange]);

  useEffect(() => {
    if (!editing || !showSearch || search.trim().length < 3) return undefined;
    const id = version.current;
    let active = true;
    const timer = setTimeout(async () => {
      const context = [location.city, location.district, location.stateName].filter(Boolean).join(', ');
      const query = [search.trim(), context].filter(Boolean).join(', ');
      if (query.length > 100) return;
      if (!session.current) session.current = window.crypto?.randomUUID?.() || String(Date.now());
      try {
        const matches = await catalogApi.autocompletePlaces(query, { session: session.current, bias: centre });
        if (active && id === version.current) setSuggestions(matches);
      } catch {
        // Explicit address search and map selection remain available.
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [editing, showSearch, search, location.city, location.district, location.stateName, centre]);

  async function chooseSuggestion(suggestion) {
    const id = begin();
    setBusy(true);
    const token = session.current;
    session.current = '';
    try {
      const place = await catalogApi.placeDetails(suggestion.placeId, { session: token });
      if (id !== version.current) return;
      if (mismatch(place, location)) {
        setStatus('This place is outside the entered address. Check the address or choose another place.');
        setBusy(false);
        return;
      }
      await preview(point(place?.lat, place?.lng), id, place?.formattedAddress || suggestion.main, place);
    } catch {
      if (id !== version.current) return;
      setBusy(false);
      setStatus('We could not load that place. Try address search or choose a point on the map.');
    }
  }

  async function searchPlaces() {
    const id = begin();
    setBusy(true);
    try {
      await find(search.trim() || venueName, id);
    } catch {
      if (id === version.current) setStatus('Place search is unavailable. Try again or select the venue on the map.');
    } finally {
      if (id === version.current) setBusy(false);
    }
  }

  async function openMap() {
    if (showSearch) return;
    clearTimeout(resolveTimer.current);
    setShowSearch(true);
    if (candidate || centre || !location.stateName) return;
    const id = version.current;
    try {
      const rows = await catalogApi.searchPlaces(
        [location.city, location.district, location.stateName, 'India'].filter(Boolean).join(', '),
        { state: location.stateName, district: location.district },
      );
      if (id === version.current) {
        const local = rows.find((row) => row.inScope && !mismatch(row, { ...location, pincode: '' }));
        setCentre(point(local?.lat, local?.lng));
      }
    } catch {
      // Vendors can pan and zoom from the initial India view.
    }
  }

  function gps() {
    const id = begin();
    if (!window.isSecureContext || !navigator.geolocation) {
      setStatus('Device location is unavailable here. Open the site in Chrome or Safari over HTTPS, or choose another method.');
      return;
    }
    setShowSearch(true);
    onPendingChange?.(true);
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (result) => preview(point(result.coords.latitude, result.coords.longitude), id,
        'Device location (accuracy about ' + Math.round(result.coords.accuracy) + ' m)'),
      (err) => {
        if (id !== version.current) return;
        setBusy(false);
        setStatus(err.code === 1
          ? 'Allow location for this site in your browser settings, or use a Maps link or map search.'
          : 'We could not find your device location. Try again outdoors or choose another method.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  function confirm() {
    const values = {
      latitude: String(candidate.lat),
      longitude: String(candidate.lng),
      mapsLink: openInMapsUrl({ coordinates: candidate }),
    };
    onChange?.(values);
    onConfirmAddress?.(values, candidate.place);
    onPendingChange?.(false);
    if (onConfirmAddress) setLink('');
    setCentre(candidate);
    begin();
    setEditing(false);
  }

  const pin = editing ? candidate : saved;
  const iframeStyle = { width: '100%', height: 260, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' };

  return (
    <section aria-label="Map location" style={{ display: 'grid', gap: 12, minWidth: 0 }}>
      <strong>Map location</strong>
      {editing && (
        <>
          <TextField label="Google Maps link" value={link} type="url" autoComplete="off"
            placeholder="https://maps.app.goo.gl/..." onChange={(e) => {
              begin();
              setLink(e.target.value);
              onPendingChange?.(true);
            }} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={resolve}>Preview link</Button>
            {legacyPin && !linkPoint(location.mapsLink) && (
              <Button variant="secondary" onClick={() => preview(legacyPin, begin())}>Review saved pin</Button>
            )}
            {allowGps && <Button variant="secondary" onClick={gps}>Use my current location</Button>}
            <Button variant="secondary" onClick={openMap}>Search or select location on map</Button>
            {onPendingChange && (
              <Button variant="ghost" onClick={() => {
                begin();
                setLink(saved ? '' : location.mapsLink || '');
                setShowSearch(false);
                if (saved) setEditing(false);
                onPendingChange(false);
              }}>Cancel location changes</Button>
            )}
          </div>
          {showSearch && (
            <>
              <TextField label="Search by venue name or address" value={search}
                onChange={(e) => { begin(); setSearch(e.target.value); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); searchPlaces(); } }} />
              <div><Button variant="secondary" onClick={searchPlaces}>Search</Button></div>
              {suggestions.length > 0 && (
                <ul aria-label="Place suggestions" style={{ display: 'grid', gap: 6, paddingLeft: 16 }}>
                  {suggestions.map((suggestion) => (
                    <li key={suggestion.placeId}>
                      <Button variant="ghost" onClick={() => chooseSuggestion(suggestion)}>
                        {[suggestion.main, suggestion.secondary].filter(Boolean).join(', ')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {results.length > 0 && (
            <ul style={{ display: 'grid', gap: 8, paddingLeft: 16 }}>
              {results.map((row, index) => (
                <li key={index}>
                  <Button variant="ghost" onClick={() => preview(point(row.lat, row.lng), begin(), row.formattedAddress || row.label, row)}>
                    {row.formattedAddress || row.label}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {editing && showSearch && (
        <VenuePinMap point={pin} centre={centre} onSelect={(next) => preview(point(next.lat, next.lng), begin())} />
      )}
      {pin && (
        <iframe title={`${subject === 'event' ? 'Event' : 'Venue'} location preview`} style={iframeStyle} loading="lazy"
          src={mapEmbedSrc({ coordinates: pin })} />
      )}
      {busy && <div role="status">Checking the map location...</div>}
      {status && <div role="alert">{status}</div>}
      {editing && candidate && (
        <>
          <div>{candidate.label || addressParts(location).join(', ')}</div>
          {conflict && <div role="alert">This pin appears to be in a different place. Correct the address or move the pin before confirming.</div>}
          {!busy && !verified && <div>We could not check the address for this pin. Verify the spot on the map before confirming.</div>}
          <div><Button disabled={busy || conflict} onClick={confirm}>Confirm {subject} location</Button></div>
        </>
      )}
      {!editing && pin && (
        <>
          <div role="status">{subject === 'event' ? 'Event' : 'Venue'} location confirmed.</div>
          <div><Button variant="secondary" onClick={() => {
            begin();
            setEditing(true);
            onStart?.();
          }}>Change location</Button></div>
        </>
      )}
      {error && <div role="alert">{error}</div>}
    </section>
  );
}
