import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, History, Package, Truck } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  DONATION_STATUS_BADGE_MAP,
  DONATION_UNIT_LABELS,
  PICKUP_STATUS_BADGE_MAP,
  RESERVATION_STATUS_BADGE_MAP,
} from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatters';

const TABS = [
  { id: 'donations', label: 'All Donations', icon: Package },
  { id: 'reservations', label: 'All Reservations', icon: ClipboardList },
  { id: 'pickups', label: 'Pickups', icon: Truck },
  { id: 'audit', label: 'Audit Logs', icon: History },
];

export function AdminOperationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('donations');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const loader =
      tab === 'donations'
        ? adminService.listDonations({ limit: 50 }).then((r) => r.donations)
        : tab === 'reservations'
        ? adminService.listReservations({ limit: 50 }).then((r) => r.reservations)
        : tab === 'pickups'
        ? adminService.listPickups({ limit: 50 }).then((r) => r.pickups)
        : adminService.listAuditLogs({ limit: 50 }).then((r) => r.auditLogs);

    loader
      .then((rows) => {
        if (active) setItems(rows || []);
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'Failed to load platform records.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, toast]);

  return (
    <div>
      <PageHeader
        title="Platform Operations"
        description="Inspect all donations, reservations, completed pickups, and administrative audit logs."
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-surface-border bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card className="space-y-3 p-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            {tab === 'donations' && (
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-muted text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Donation</th>
                    <th className="px-6 py-3">Donor</th>
                    <th className="px-6 py-3">Stock</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {items.map((d) => {
                    const m = DONATION_STATUS_BADGE_MAP[d.status] || { label: d.status, variant: 'neutral' };
                    return (
                      <tr key={d.id}>
                        <td className="px-6 py-3.5">
                          <Link to={`/donations/${d.id}`} className="font-medium text-brand-700 hover:underline">
                            {d.title}
                          </Link>
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{d.donor?.organizationName}</td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {d.remainingQuantity}/{d.quantity} {DONATION_UNIT_LABELS[d.unit] || d.unit}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant={m.variant} dot>{m.label}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">{formatRelativeTime(d.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'reservations' && (
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-muted text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Receiver</th>
                    <th className="px-6 py-3">Donation</th>
                    <th className="px-6 py-3">Quantity</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Reserved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {items.map((r) => {
                    const m = RESERVATION_STATUS_BADGE_MAP[r.status] || { label: r.status, variant: 'neutral' };
                    return (
                      <tr key={r.id}>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{r.receiver?.organizationName}</td>
                        <td className="px-6 py-3.5 text-slate-600">{r.donation?.title}</td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {r.reservedQuantity} {DONATION_UNIT_LABELS[r.donation?.unit] || r.donation?.unit}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant={m.variant} dot>{m.label}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">{formatRelativeTime(r.reservedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'pickups' && (
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-muted text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Donation</th>
                    <th className="px-6 py-3">Receiver</th>
                    <th className="px-6 py-3">Code Hint</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Scheduled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {items.map((p) => {
                    const m = PICKUP_STATUS_BADGE_MAP[p.pickupStatus] || { label: p.pickupStatus, variant: 'neutral' };
                    return (
                      <tr key={p.id}>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{p.reservation?.donation?.title}</td>
                        <td className="px-6 py-3.5 text-slate-600">{p.reservation?.receiver?.organizationName}</td>
                        <td className="px-6 py-3.5 font-mono text-xs text-slate-500">{p.confirmationCodeHint || '—'}</td>
                        <td className="px-6 py-3.5">
                          <Badge variant={m.variant} dot>{m.label}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">{formatRelativeTime(p.scheduledAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'audit' && (
              <table className="min-w-full divide-y divide-surface-border text-left text-sm">
                <thead className="bg-surface-muted text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Action</th>
                    <th className="px-6 py-3">Entity</th>
                    <th className="px-6 py-3">Actor</th>
                    <th className="px-6 py-3">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {items.map((log) => (
                    <tr key={log.id}>
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-900">
                        {log.action}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {log.entityType} · {log.entityId.slice(0, 8)}...
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {log.actor?.name || 'System'}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {formatRelativeTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
