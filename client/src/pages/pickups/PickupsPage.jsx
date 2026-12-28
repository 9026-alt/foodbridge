import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  Play,
  Truck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { pickupService } from '../../services/pickupService';
import { getApiErrorMessage } from '../../services/api';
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
  PICKUP_STATUS_BADGE_MAP,
} from '../../utils/constants';

function formatDateTime(val) {
  if (!val) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(val));
}

export function PickupsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [pickups, setPickups] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [verifyDialog, setVerifyDialog] = useState({
    open: false,
    pickup: null,
    code: '',
    notes: '',
  });
  const [statusDialog, setStatusDialog] = useState({
    open: false,
    pickup: null,
    status: null,
    notes: '',
  });
  const [busy, setBusy] = useState(false);

  const loadPickups = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const data = await pickupService.listMine(params);
      setPickups(data.pickups);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load pickups.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadPickups();
  }, [loadPickups]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!verifyDialog.pickup) return;
    setBusy(true);
    try {
      await pickupService.verify(verifyDialog.pickup.id, {
        confirmationCode: verifyDialog.code,
        notes: verifyDialog.notes.trim() || undefined,
      });
      toast.success('Pickup code verified! Collection marked as completed.');
      setVerifyDialog({ open: false, pickup: null, code: '', notes: '' });
      await loadPickups();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!statusDialog.pickup || !statusDialog.status) return;
    setBusy(true);
    try {
      await pickupService.updateStatus(statusDialog.pickup.id, {
        status: statusDialog.status,
        notes: statusDialog.notes.trim() || undefined,
      });
      toast.success(`Pickup updated to ${statusDialog.status}.`);
      setStatusDialog({ open: false, pickup: null, status: null, notes: '' });
      await loadPickups();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update pickup status.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pickups"
        description={
          user?.role === 'DONOR'
            ? 'Verify confirmation codes and track scheduled surplus collections.'
            : 'Track scheduled pickups and share your confirmation code upon arrival.'
        }
        actions={
          <div className="w-48">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'SCHEDULED', label: 'Scheduled' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'FAILED', label: 'Failed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </div>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : pickups.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No pickups scheduled yet"
          description={
            user?.role === 'RECEIVER'
              ? 'Once a donor confirms your reservation, schedule a pickup from My Reservations.'
              : 'Pickups scheduled by receivers for confirmed reservations will appear here.'
          }
          action={
            <Link
              to={
                user?.role === 'RECEIVER'
                  ? '/receiver/reservations'
                  : '/donor/reservations'
              }
            >
              <Button variant="secondary">Go to Reservations</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {pickups.map((p) => {
            const meta = PICKUP_STATUS_BADGE_MAP[p.pickupStatus] || {
              label: p.pickupStatus,
              variant: 'neutral',
            };
            const donation = p.reservation?.donation;
            const unitLabel = DONATION_UNIT_LABELS[donation?.unit] || donation?.unit;
            const active =
              p.pickupStatus === 'SCHEDULED' || p.pickupStatus === 'IN_PROGRESS';

            return (
              <Card key={p.id} className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/donations/${donation?.id}`}
                        className="text-base font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {donation?.title}
                      </Link>
                      <Badge variant={meta.variant} dot>
                        {meta.label}
                      </Badge>
                      {p.confirmationCodeHint && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                          <KeyRound className="h-3 w-3" />
                          {p.confirmationCodeHint}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">
                      {p.reservation?.reservedQuantity} {unitLabel} ·{' '}
                      {user?.role === 'DONOR'
                        ? `Collector: ${p.reservation?.receiver?.organizationName}`
                        : `Donor: ${donation?.donor?.organizationName}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Scheduled: {formatDateTime(p.scheduledAt)}
                      </span>
                      {p.completedAt && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed: {formatDateTime(p.completedAt)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {donation?.pickupAddress?.city}
                      </span>
                    </div>
                  </div>

                  {active && (
                    <div className="flex flex-wrap items-center gap-2">
                      {p.pickupStatus === 'SCHEDULED' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setStatusDialog({
                              open: true,
                              pickup: p,
                              status: 'IN_PROGRESS',
                              notes: '',
                            })
                          }
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start Pickup
                        </Button>
                      )}
                      {(user?.role === 'DONOR' || user?.role === 'ADMIN') && (
                        <Button
                          size="sm"
                          onClick={() =>
                            setVerifyDialog({
                              open: true,
                              pickup: p,
                              code: '',
                              notes: '',
                            })
                          }
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Verify Code
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() =>
                          setStatusDialog({
                            open: true,
                            pickup: p,
                            status: 'CANCELLED',
                            notes: '',
                          })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Donor Code Verification Modal */}
      <Modal
        open={verifyDialog.open}
        onClose={() => setVerifyDialog({ open: false, pickup: null, code: '', notes: '' })}
        title="Verify Pickup Confirmation Code"
        description="Enter the code provided by the receiver to complete collection securely."
      >
        <form onSubmit={handleVerify} className="space-y-4">
          <Input
            label="Confirmation code"
            placeholder="e.g., FB-7K9M-2X4P"
            value={verifyDialog.code}
            onChange={(e) =>
              setVerifyDialog((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))
            }
            required
          />
          <Input
            label="Optional handover note"
            placeholder="e.g., All 4 insulated boxes collected intact"
            value={verifyDialog.notes}
            onChange={(e) => setVerifyDialog((prev) => ({ ...prev, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() =>
                setVerifyDialog({ open: false, pickup: null, code: '', notes: '' })
              }
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              <CheckCircle2 className="h-4 w-4" />
              Verify & Complete
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Transition Dialog */}
      <ConfirmDialog
        open={statusDialog.open}
        onClose={() =>
          setStatusDialog({ open: false, pickup: null, status: null, notes: '' })
        }
        onConfirm={handleStatusUpdate}
        loading={busy}
        title={`Update pickup to ${statusDialog.status?.replace('_', ' ')}?`}
        description={
          statusDialog.status === 'CANCELLED'
            ? 'Cancelling this pickup will also cancel the linked reservation and release stock back to the donor listing.'
            : 'Update the pickup progress status.'
        }
        confirmLabel="Confirm Update"
        confirmVariant={statusDialog.status === 'CANCELLED' ? 'danger' : 'primary'}
      >
        <Input
          label="Optional note"
          placeholder="Add details..."
          value={statusDialog.notes}
          onChange={(e) =>
            setStatusDialog((prev) => ({ ...prev, notes: e.target.value }))
          }
        />
      </ConfirmDialog>
    </div>
  );
}
