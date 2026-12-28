import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Sparkles } from 'lucide-react';
import {
  DONATION_UNIT_LABELS,
  FOOD_CATEGORY_LABELS,
} from '../../utils/constants';

function formatDeadline(dateString) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export function DonationMap({ donations = [], center = null, radiusKm = null }) {
  const defaultCenter =
    center && typeof center.latitude === 'number' && typeof center.longitude === 'number'
      ? [center.latitude, center.longitude]
      : donations[0]?.pickupAddress
      ? [donations[0].pickupAddress.latitude, donations[0].pickupAddress.longitude]
      : [12.971599, 77.594563];

  return (
    <div className="h-[520px] w-full overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
      <MapContainer center={defaultCenter} zoom={12} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {center && radiusKm && (
          <Circle
            center={[center.latitude, center.longitude]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: '#16a34a',
              fillColor: '#16a34a',
              fillOpacity: 0.08,
              weight: 1.5,
            }}
          />
        )}

        {donations
          .filter(
            (d) =>
              typeof d.pickupAddress?.latitude === 'number' &&
              typeof d.pickupAddress?.longitude === 'number'
          )
          .map((d) => (
            <Marker
              key={d.id}
              position={[d.pickupAddress.latitude, d.pickupAddress.longitude]}
            >
              <Popup minWidth={230}>
                <div className="space-y-1.5 text-slate-900">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold leading-snug">{d.title}</p>
                    {d.matchScore !== undefined && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <Sparkles className="h-2.5 w-2.5" />
                        {d.matchScore}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-emerald-700">
                    {FOOD_CATEGORY_LABELS[d.foodCategory] || d.foodCategory} ·{' '}
                    {d.remainingQuantity} {DONATION_UNIT_LABELS[d.unit] || d.unit} left
                  </p>
                  <p className="text-xs text-slate-600">{d.donor?.organizationName}</p>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3 w-3" />
                    <span>Pickup by {formatDeadline(d.pickupDeadline)}</span>
                  </div>
                  {d.distanceKm !== null && d.distanceKm !== undefined && (
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                      <MapPin className="h-3 w-3" />
                      <span>{d.distanceKm} km away</span>
                    </div>
                  )}
                  <Link
                    to={`/donations/${d.id}`}
                    className="mt-2 inline-block w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-center text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    View & Reserve
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}
