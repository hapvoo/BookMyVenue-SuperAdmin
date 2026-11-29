import VenueMapLocation from '../venue-registration/steps/VenueMapLocation'
import { addressKey } from '../venue-registration/steps/venuePin'
import { pinKey } from './venueEdit'

export default function AdminLocationPanel({ saved, initialLocation, venueName, location, onPatch, onConfirm }) {
  const scope = addressKey(location)
  return (
    <VenueMapLocation
      key={scope}
      location={location}
      venueName={venueName}
      allowGps={false}
      savedPoint={scope === addressKey(initialLocation) && !location.mapsLink && !location.latitude
        ? saved?.coordinates : null}
      onStart={() => onConfirm(null)}
      onChange={(values) => {
        onPatch((previous) => ({ ...previous, ...values }))
        onConfirm(pinKey(values))
      }}
    />
  )
}
