import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, XCircle } from 'lucide-react';
import { reservationService } from '../../services/reservationService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ConfirmDialog } from '../../components/ui/Modal';
import {
  DONATION_UNIT_LABELS,
  RESERVATION_STATUS_BADGE_MAP,
} from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatters';

export function ReservationManagementPage() {
  const toast = useToast();
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState({ open: false, item: null, status: null, note: '' });
  const [busy, setBusy] = useState(false);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const data = await reservationService.listIncoming(params);
      setReservations(data.reservations);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load incoming reservations.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  const handleConfirm = async () => {
    if (!dialog.item || !dialog.status) return;
    setBusy(true);
    try {
      const result = await reservationService.updateStatus(dialog.item.id, {
        status: dialog.status,
        note: dialog.note.trim() || undefined,
      });
      setReservations((prev) =>
        prev.map((r) => (r.id === result.reservation.id ? result.reservation : r))
      );
      toast.success(`Reservation updated to ${dialog.status}.`);
      setDialog({ open: false, item: null, status: null, note: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update reservation.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reservation Requests"
        description="Accept, reject, or complete incoming reservation requests from verified receivers."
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
          icon={ClipboardList}
          title="No reservation requests found"
          description="When verified NGOs or food banks reserve your surplus donations, they will appear here for confirmation."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Receiver Organization</th>
                  <th className="px-6 py-3.5">Donation</th>
                  <th className="px-6 py-3.5">Quantity</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Requested</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {reservations.map((r) => {
                  const statusMeta = RESERVATION_STATUS_BADGE_MAP[r.status] || {
                    label: r.status,
                    variant: 'neutral',
                  };
                  const unitLabel = DONATION_UNIT_LABELS[r.donation?.unit] || r.donation?.unit;

                  return (
                    <tr key={r.id} className="hover:bg-surface-muted/40">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">
                          {r.receiver?.organizationName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.receiver?.name} · {r.receiver?.phone}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          to={`/donations/${r.donationId}`}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {r.donation?.title}
                        </Link>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {r.reservedQuantity} {unitLabel}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={statusMeta.variant} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatRelativeTime(r.reservedAt)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {r.status === 'PENDING' && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  setDialog({
                                    open: true,
                                    item: r,
                                    status: 'CONFIRMED',
                                    note: '',
                                  })
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Accept
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setDialog({
                                    open: true,
                                    item: r,
                                    status: 'REJECTED',
                                    note: '',
                                  })
                                }
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </>
                          )}
                          {r.status === 'CONFIRMED' && (
                            <Button
                              size="sm"
                              onClick={() =>
                                setDialog({
                                  open: true,
                                  item: r,
                                  status: 'COMPLETED',
                                  note: '',
                                })
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Picked Up
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, item: null, status: null, note: '' })}
        onConfirm={handleConfirm}
        loading={busy}
        title={
          dialog.status === 'CONFIRMED'
            ? 'Accept reservation request?'
            : dialog.status === 'COMPLETED'
            ? 'Mark reservation as completed?'
            : 'Reject reservation request?'
        }
        description={
          dialog.status === 'REJECTED'
            ? 'Rejecting will immediately release the reserved quantity back to available stock and notify the receiver.'
            : dialog.status === 'CONFIRMED'
            ? 'The receiver will be notified that their pickup is confirmed.'
            : 'This confirms the food has been collected by the receiver organization.'
        }
        confirmLabel={
          dialog.status === 'CONFIRMED'
            ? 'Confirm Request'
            : dialog.status === 'COMPLETED'
            ? 'Complete Pickup'
            : 'Reject & Release Stock'
        }
        confirmVariant={dialog.status === 'REJECTED' ? 'danger' : 'primary'}
      >
        <Input
          label="Optional note for receiver"
          placeholder="e.g., Pickup from the rear loading dock before 6 PM"
          value={dialog.note}
          onChange={(e) => setDialog((prev) => ({ ...prev, note: e.target.value }))}
        />
      </ConfirmDialog>
    </div>
  );
}
