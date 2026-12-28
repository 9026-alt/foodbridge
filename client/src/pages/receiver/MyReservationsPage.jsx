import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, BookmarkCheck, CalendarClock, Copy, KeyRound, MapPin } from 'lucide-react';
import { reservationService } from '../../services/reservationService';
import { pickupService } from '../../services/pickupService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import {
  DONATION_UNIT_LABELS,
  RESERVATION_STATUS_BADGE_MAP,
} from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatters';

function defaultScheduleInput() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function MyReservationsPage() {
  const toast = useToast();
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const [scheduledAt, setScheduledAt] = useState(defaultScheduleInput());
  const [pickupNotes, setPickupNotes] = useState('');
  const [revealedCode, setRevealedCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const data = await reservationService.listMine(params);
      setReservations(data.reservations);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load your reservations.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      const result = await reservationService.cancel(cancelTarget.id, {
        reason: reason.trim() || undefined,
      });
      setReservations((prev) =>
        prev.map((r) => (r.id === result.reservation.id ? result.reservation : r))
      );
      toast.success('Reservation cancelled and reserved quantity released.');
      setCancelTarget(null);
      setReason('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not cancel reservation.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSchedulePickup = async (e) => {
    e.preventDefault();
    if (!scheduleTarget) return;
    setBusy(true);
    try {
      const result = await pickupService.schedule({
        reservationId: scheduleTarget.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        notes: pickupNotes.trim() || undefined,
      });
      toast.success('Pickup scheduled! Save your confirmation code below.');
      setScheduleTarget(null);
      setPickupNotes('');
      if (result.confirmationCode) {
        setRevealedCode(result.confirmationCode);
      }
      await loadReservations();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not schedule pickup.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Reservations"
        description="Track your reserved surplus food requests and schedule pickups once confirmed."
        actions={
          <div className="w-48">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'CONFIRMED', label: 'Confirmed' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </div>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : reservations.length === 0 ? (
        <EmptyState
          icon={BookmarkCheck}
          title="No reservations yet"
          description="Browse available surplus donations to request food for your community."
          action={
            <Link to="/receiver/available">
              <Button>Browse Available Donations</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {reservations.map((r) => {
            const statusMeta = RESERVATION_STATUS_BADGE_MAP[r.status] || {
              label: r.status,
              variant: 'neutral',
            };
            const unitLabel = DONATION_UNIT_LABELS[r.donation?.unit] || r.donation?.unit;
            const canCancel = r.status === 'PENDING' || r.status === 'CONFIRMED';

            return (
              <Card key={r.id} className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/donations/${r.donationId}`}
                        className="text-base font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {r.donation?.title}
                      </Link>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600">
                      Reserved:{' '}
                      <span className="font-semibold text-slate-900">
                        {r.reservedQuantity} {unitLabel}
                      </span>{' '}
                      · From {r.donation?.donor?.organizationName}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {r.donation?.pickupAddress?.address}, {r.donation?.pickupAddress?.city}
                      </span>
                      <span>Requested {formatRelativeTime(r.reservedAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {r.status === 'CONFIRMED' && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setScheduleTarget(r);
                          setScheduledAt(defaultScheduleInput());
                        }}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Schedule Pickup
                      </Button>
                    )}
                    <Link to={`/donations/${r.donationId}`}>
                      <Button variant="secondary" size="sm">
                        View Donation
                      </Button>
                    </Link>
                    {canCancel && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setCancelTarget(r)}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule Pickup Modal */}
      <Modal
        open={Boolean(scheduleTarget)}
        onClose={() => setScheduleTarget(null)}
        title="Schedule Pickup"
        description={`Select your collection time for "${scheduleTarget?.donation?.title}".`}
      >
        <form onSubmit={handleSchedulePickup} className="space-y-4">
          <Input
            label="Pickup date & time"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            required
          />
          <Input
            label="Optional pickup notes"
            placeholder="e.g., Volunteer arriving in a white van"
            value={pickupNotes}
            onChange={(e) => setPickupNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setScheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Confirm Pickup Schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-time Confirmation Code Reveal Modal */}
      <Modal
        open={Boolean(revealedCode)}
        onClose={() => setRevealedCode(null)}
        title="Your Pickup Confirmation Code"
        description="Share this code with the donor when collecting your food. For security, it is stored only as a SHA-256 hash."
      >
        <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-brand-700" />
            <span className="font-mono text-xl font-semibold tracking-wider text-brand-900">
              {revealedCode}
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(revealedCode);
              toast.success('Confirmation code copied.');
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => setRevealedCode(null)}>Done</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => {
          setCancelTarget(null);
          setReason('');
        }}
        onConfirm={handleCancel}
        loading={busy}
        title="Cancel this reservation?"
        description="Your reserved quantity will be released immediately so other community organizations can claim it."
        confirmLabel="Cancel Reservation"
        confirmVariant="danger"
      >
        <Input
          label="Optional cancellation reason"
          placeholder="e.g., Transport vehicle unavailable"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
