import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { donationService } from '../../services/donationService';
import { reservationService } from '../../services/reservationService';
import { reportService } from '../../services/reportService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  DONATION_STATUS_BADGE_MAP,
  DONATION_UNIT_LABELS,
  FOOD_CATEGORY_LABELS,
  ORG_TYPE_LABELS,
  RESERVATION_STATUS_BADGE_MAP,
} from '../../utils/constants';

function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export function DonationDetailPage() {
  const { id } = useParams();
  const { user, isVerified } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [donation, setDonation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reserveQty, setReserveQty] = useState('');
  const [reserving, setReserving] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ reason: 'INACCURATE_LISTING', description: '' });
  const [reporting, setReporting] = useState(false);

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setReporting(true);
    try {
      await reportService.create({
        donationId: donation.id,
        reason: reportForm.reason,
        description: reportForm.description,
      });
      toast.success('Report submitted for administrator review.');
      setReportOpen(false);
      setReportForm({ reason: 'INACCURATE_LISTING', description: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not submit report.'));
    } finally {
      setReporting(false);
    }
  };

  const loadDonation = useCallback(async () => {
    setLoading(true);
    try {
      const data = await donationService.getById(id);
      setDonation(data);
      if (data.remainingQuantity > 0) {
        setReserveQty(String(Math.min(10, data.remainingQuantity)));
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Donation could not be loaded.'));
      navigate(user?.role === 'DONOR' ? '/donor/donations' : '/receiver/available');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast, user?.role]);

  useEffect(() => {
    loadDonation();
  }, [loadDonation]);

  const handleReserve = async (e) => {
    e.preventDefault();
    if (!donation) return;
    setReserving(true);
    try {
      await reservationService.create({
        donationId: donation.id,
        reservedQuantity: Number(reserveQty),
      });
      toast.success('Reservation request submitted! Stock has been held for you.');
      await loadDonation();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not complete reservation.'));
      await loadDonation();
    } finally {
      setReserving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  if (!donation) return null;

  const statusMeta = DONATION_STATUS_BADGE_MAP[donation.status] || {
    label: donation.status,
    variant: 'neutral',
  };
  const unitLabel = DONATION_UNIT_LABELS[donation.unit] || donation.unit;
  const allocatedPct =
    donation.quantity > 0
      ? Math.min(100, Math.round(((donation.quantity - donation.remainingQuantity) / donation.quantity) * 100))
      : 0;
  const canReserve =
    user?.role === 'RECEIVER' &&
    isVerified &&
    donation.isPublished &&
    donation.remainingQuantity > 0 &&
    !['EXPIRED', 'CANCELLED', 'COMPLETED', 'FULLY_RESERVED'].includes(donation.status);
  const isOwner = user?.id === donation.donorId;
  const lat = donation.pickupAddress?.latitude;
  const lng = donation.pickupAddress?.longitude;

  return (
    <div>
      <div className="mb-4">
        <Link
          to={user?.role === 'DONOR' ? '/donor/donations' : '/receiver/available'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to donations
        </Link>
      </div>

      <PageHeader
        title={donation.title}
        description={`${FOOD_CATEGORY_LABELS[donation.foodCategory] || donation.foodCategory} · Listed by ${donation.donor?.organizationName}`}
        badge={
          <Badge variant={statusMeta.variant} dot>
            {statusMeta.label}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            {isOwner ? (
              <Link to={`/donor/donations/${donation.id}/edit`}>
                <Button variant="secondary" size="sm">
                  Edit Donation
                </Button>
              </Link>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Report
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            {donation.imageUrl ? (
              <img
                src={donation.imageUrl}
                alt={donation.title}
                className="h-72 w-full object-cover"
              />
            ) : (
              <div className="flex h-48 w-full items-center justify-center bg-brand-50/70 text-brand-400">
                <Utensils className="h-12 w-12" />
              </div>
            )}
            <CardContent className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">About this food</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {donation.description}
                </p>
              </div>

              <div className="grid gap-4 border-t border-surface-border pt-5 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Prepared</p>
                    <p className="text-sm font-medium text-slate-900">
                      {formatDateTime(donation.preparedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <CalendarClock className="mt-0.5 h-4 w-4 text-amber-500" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Pickup Deadline</p>
                    <p className="text-sm font-medium text-slate-900">
                      {formatDateTime(donation.pickupDeadline)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <CalendarClock className="mt-0.5 h-4 w-4 text-red-500" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">Expires</p>
                    <p className="text-sm font-medium text-slate-900">
                      {formatDateTime(donation.expiryAt)}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pickup Location Map */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" />
                <h2 className="text-base font-semibold text-slate-900">Pickup Location</h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-600">
                {donation.pickupAddress?.address}, {donation.pickupAddress?.city}
              </p>
              {typeof lat === 'number' && typeof lng === 'number' && (
                <div className="h-64 w-full overflow-hidden rounded-xl border border-surface-border">
                  <MapContainer center={[lat, lng]} zoom={14} className="h-full w-full">
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <Marker position={[lat, lng]}>
                      <Popup>
                        <strong>{donation.donor?.organizationName}</strong>
                        <br />
                        {donation.pickupAddress?.address}
                      </Popup>
                    </Marker>
                  </MapContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Donor/Admin view of reservations on this donation */}
          {(isOwner || user?.role === 'ADMIN') && Array.isArray(donation.reservations) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">
                    Reservations ({donation.reservations.length})
                  </h2>
                  <Link to="/donor/reservations">
                    <Button variant="ghost" size="sm">
                      Manage all
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <div className="divide-y divide-surface-border">
                {donation.reservations.length === 0 ? (
                  <p className="px-6 py-8 text-center text-sm text-slate-500">
                    No reservations yet for this donation.
                  </p>
                ) : (
                  donation.reservations.map((r) => {
                    const rm = RESERVATION_STATUS_BADGE_MAP[r.status] || {
                      label: r.status,
                      variant: 'neutral',
                    };
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between px-6 py-4 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {r.receiver?.organizationName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {r.reservedQuantity} {unitLabel} · {formatDateTime(r.reservedAt)}
                          </p>
                        </div>
                        <Badge variant={rm.variant} dot>
                          {rm.label}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Right Sidebar: Stock & Reserve Form + Donor Info */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-brand-600" />
                <h2 className="text-base font-semibold text-slate-900">Availability</h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-semibold text-slate-900">
                    {donation.remainingQuantity}
                  </p>
                  <p className="text-xs text-slate-500">
                    {unitLabel} remaining of {donation.quantity}
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {allocatedPct}% allocated
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${allocatedPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-3 text-xs">
                <div>
                  <p className="text-slate-500">Active Reserved</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {donation.reservedQuantity} {unitLabel}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Completed</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {donation.completedQuantity} {unitLabel}
                  </p>
                </div>
              </div>

              {user?.role === 'RECEIVER' && (
                <div className="border-t border-surface-border pt-4">
                  {!isVerified ? (
                    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                      Your organization must be verified before reserving donations.
                    </p>
                  ) : canReserve ? (
                    <form onSubmit={handleReserve} className="space-y-3">
                      <Input
                        label={`Quantity to reserve (${unitLabel})`}
                        type="number"
                        step="any"
                        min="0.01"
                        max={donation.remainingQuantity}
                        value={reserveQty}
                        onChange={(e) => setReserveQty(e.target.value)}
                        required
                      />
                      <Button type="submit" loading={reserving} className="w-full" size="lg">
                        <CheckCircle2 className="h-4 w-4" />
                        Reserve Food
                      </Button>
                      <p className="text-center text-[11px] text-slate-400">
                        Protected by atomic PostgreSQL row-level locking.
                      </p>
                    </form>
                  ) : (
                    <p className="rounded-xl bg-slate-100 p-3 text-xs text-slate-600">
                      This donation is not currently accepting new reservations.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-600" />
                <h2 className="text-base font-semibold text-slate-900">Donor Information</h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {donation.donor?.organizationName}
                </p>
                <p className="text-xs text-slate-500">
                  {ORG_TYPE_LABELS[donation.donor?.organizationType] ||
                    donation.donor?.organizationType}
                </p>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="h-4 w-4 text-slate-400" />
                <span>{donation.donor?.phone}</span>
              </div>
              <Badge variant="success" dot>
                Verified Donor
              </Badge>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report this donation"
        description="Flag safety concerns, inaccurate listings, fake organizations, or missed pickups."
      >
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <Select
            label="Reason"
            value={reportForm.reason}
            onChange={(e) => setReportForm((p) => ({ ...p, reason: e.target.value }))}
            options={[
              { value: 'FOOD_SAFETY', label: 'Unsafe or unsuitable food' },
              { value: 'INACCURATE_LISTING', label: 'Incorrect donation information' },
              { value: 'FAKE_ORGANIZATION', label: 'Fake organization' },
              { value: 'MISSED_PICKUP', label: 'Missed pickup' },
              { value: 'OTHER', label: 'Other platform misuse' },
            ]}
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={reportForm.description}
              onChange={(e) => setReportForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Provide details for our moderation team..."
              className="block w-full rounded-lg border border-surface-border px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reporting}>
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
