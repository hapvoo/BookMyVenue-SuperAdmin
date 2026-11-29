import { useEffect, useRef, useState } from 'react';

const key = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
const india = { lat: 22, lng: 80 };
let loading;

function loadMaps() {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const callback = 'hapvooVenueMapReady';
    const finish = (error) => {
      delete window[callback];
      clearTimeout(timer);
      if (error) {
        script.remove();
        loading = undefined;
        reject(error);
      } else resolve(window.google.maps);
    };
    const timer = setTimeout(() => finish(new Error('Map load timed out')), 15000);
    window[callback] = () => finish();
    const query = new URLSearchParams({ key, callback, loading: 'async', v: 'quarterly', region: 'IN', auth_referrer_policy: 'origin' });
    script.src = 'https://maps.googleapis.com/maps/api/js?' + query;
    script.async = true;
    script.onerror = () => finish(new Error('Map load failed'));
    document.head.appendChild(script);
  });
  return loading;
}

export default function VenuePinMap({ point, centre, onSelect }) {
  const container = useRef(null);
  const selection = useRef(onSelect);
  const [instance, setInstance] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { selection.current = onSelect; }, [onSelect]);

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    let listener;
    let marker;
    loadMaps().then((maps) => {
      if (!active) return;
      const map = new maps.Map(container.current, {
        center: india, zoom: 5, gestureHandling: 'cooperative',
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false,
      });
      marker = new maps.Marker({ title: 'Venue pin' });
      listener = map.addListener('click', (event) => selection.current(event.latLng.toJSON()));
      setInstance({ map, marker });
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      listener?.remove();
      marker?.setMap(null);
    };
  }, []);

  const lat = point?.lat ?? centre?.lat;
  const lng = point?.lng ?? centre?.lng;
  const hasPin = Boolean(point);
  useEffect(() => {
    if (!instance) return;
    const position = lat == null ? null : { lat, lng };
    instance.marker.setMap(hasPin ? instance.map : null);
    if (position) {
      instance.map.panTo(position);
      if (instance.map.getZoom() < 12) instance.map.setZoom(hasPin ? 16 : 12);
      if (hasPin) instance.marker.setPosition(position);
    }
  }, [instance, lat, lng, hasPin]);

  if (!key || failed) return <p role="status">The interactive map is unavailable. Search for the venue or paste a Google Maps link.</p>;
  return (
    <div>
      <p>Zoom in and tap the venue to place or move the pin.</p>
      <div ref={container} aria-label="Interactive venue map" style={{ height: 300, borderRadius: 'var(--radius-md)' }} />
    </div>
  );
}
