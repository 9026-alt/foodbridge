import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Edit3,
  Eye,
  EyeOff,
  Package,
  Plus,
  ShieldAlert,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { donationService } from '../../services/donationService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ConfirmDialog } from '../../components/ui/Modal';
import {
  DONATION_STATUS_BADGE_MAP,
  DONATION_UNIT_LABELS,
  FOOD_CATEGORY_LABELS,
} from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function MyDonationsPage() {
  const { isVerified } = useAuth();
  const toast = useToast();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await donationService.list({ mine: true, limit: 50 });
      setDonations(data.donations);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load your donations.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const handleTogglePublish = async (donation) => {
    setBusyId(donation.id);
    try {
      const updated = await donationService.update(donation.id, {
        isPublished: !donation.isPublished,
      });
      setDonations((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success(updated.isPublished ? 'Donation published.' : 'Donation unpublished.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update publication status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      const updated = await donationService.cancel(cancelTarget.id);
      setDonations((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success('Donation cancelled.');
      setCancelTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not cancel donation.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Donations"
        description="Manage surplus food batches, publish status, and remaining quantities."
        badge={
          <Badge variant={isVerified ? 'success' : 'warning'} dot>
            {isVerified ? 'Verified Donor' : 'Verification Pending'}
          </Badge>
        }
        actions={
          isVerified ? (
            <Link to="/donor/donations/new">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Create Donation
              </Button>
            </Link>
          ) : null
        }
      />

      {!isVerified ? (
        <EmptyState
          icon={ShieldAlert}
          title="Verification required to publish donations"
          description="Only verified donor organizations can publish surplus food listings. Your profile is currently awaiting administrator approval."
          action={
            <Link to="/profile">
              <Button variant="secondary">Review Organization Profile</Button>
            </Link>
          }
        />
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : donations.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No donations published yet"
          description="Create your first surplus food listing so verified NGOs and food banks can reserve and pick it up."
          action={
            <Link to="/donor/donations/new">
              <Button>
                <Plus className="h-4 w-4" />
                Create Donation
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {donations.map((d) => {
            const statusMeta = DONATION_STATUS_BADGE_MAP[d.status] || {
              label: d.status,
              variant: 'neutral',
            };
            const unitLabel = DONATION_UNIT_LABELS[d.unit] || d.unit;
            const allocatedPct =
              d.quantity > 0
                ? Math.min(100, Math.round(((d.quantity - d.remainingQuantity) / d.quantity) * 100))
                : 0;
            const canModify = d.status !== 'CANCELLED' && d.status !== 'COMPLETED';

            return (
              <Card key={d.id} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <Link
                    to={`/donations/${d.id}`}
                    className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-brand-50/70"
                  >
                    {d.imageUrl ? (
                      <img
                        src={d.imageUrl}
                        alt={d.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-brand-400">
                        <Utensils className="h-6 w-6" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/donations/${d.id}`}
                        className="truncate text-base font-semibold text-slate-900 hover:text-brand-700"
                      >
                        {d.title}
                      </Link>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                      {!d.isPublished && d.status !== 'CANCELLED' && (
                        <Badge variant="neutral">Draft</Badge>
                      )}
                    </div>

                    <p className="text-xs text-slate-500">
                      {FOOD_CATEGORY_LABELS[d.foodCategory] || d.foodCategory} ·{' '}
                      {d.pickupAddress?.city} · Expires {formatDate(d.expiryAt)}
                    </p>

                    <div className="flex max-w-md items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${allocatedPct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-medium text-slate-600">
                        {d.remainingQuantity} / {d.quantity} {unitLabel} left
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Link to={`/donations/${d.id}`}>
                      <Button variant="secondary" size="sm">
                        View
                      </Button>
                    </Link>
                    {canModify && (
                      <>
                        <Link to={`/donor/donations/${d.id}/edit`}>
                          <Button variant="secondary" size="sm">
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={busyId === d.id}
                          onClick={() => handleTogglePublish(d)}
                        >
                          {d.isPublished ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Publish
                            </>
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => setCancelTarget(d)}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={busyId === cancelTarget?.id}
        title={`Cancel "${cancelTarget?.title}"?`}
        description="A donation can only be cancelled if it has no active reservations. Cancelled listings are hidden from receivers."
        confirmLabel="Cancel Donation"
        confirmVariant="danger"
      />
    </div>
  );
}
