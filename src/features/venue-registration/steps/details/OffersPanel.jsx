import { servicesFromDetails } from '@/utils/offerConfig.js';
import EventOffers from '../../../events/EventOffers';
import useDetails from './useDetails';

export default function OffersPanel() {
  const { details, set } = useDetails();
  return <div className="rv-panel"><div className="rv-panel-h">Offers &amp; coupons (optional)</div>
    <EventOffers admin offers={details.offers || []} services={servicesFromDetails(details)} onChange={value => set('offers', value)} />
  </div>;
}
