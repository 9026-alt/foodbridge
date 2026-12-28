import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { reportService } from '../../services/reportService';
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
import { formatRelativeTime } from '../../utils/formatters';

const STATUS_BADGE = {
  OPEN: { label: 'Open', variant: 'danger' },
  UNDER_REVIEW: { label: 'Under Review', variant: 'warning' },
  RESOLVED: { label: 'Resolved', variant: 'success' },
  DISMISSED: { label: 'Dismissed', variant: 'neutral' },
};

const REASON_LABELS = {
  FOOD_SAFETY: 'Food Safety',
  INACCURATE_LISTING: 'Inaccurate Listing',
  FAKE_ORGANIZATION: 'Fake Organization',
  MISSED_PICKUP: 'Missed Pickup',
  NO_SHOW: 'No Show',
  MISCONDUCT: 'Misconduct',
  SPAM: 'Spam',
  OTHER: 'Other',
};

export function AdminReportsPage() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState({ open: false, report: null, status: null, note: '' });
  const [busy, setBusy] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const data = await reportService.listAll(params);
      setReports(data.reports);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load reports.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleResolve = async () => {
    if (!dialog.report || !dialog.status) return;
    setBusy(true);
    try {
      const updated = await reportService.resolve(dialog.report.id, {
        status: dialog.status,
        resolutionNote: dialog.note.trim() || undefined,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      toast.success(`Report marked as ${dialog.status}.`);
      setDialog({ open: false, report: null, status: null, note: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not resolve report.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reported Donations & Complaints"
        description="Investigate safety concerns, fake listings, and platform misuse with full audit logging."
        actions={
          <div className="w-48">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'OPEN', label: 'Open' },
                { value: 'UNDER_REVIEW', label: 'Under Review' },
                { value: 'RESOLVED', label: 'Resolved' },
                { value: 'DISMISSED', label: 'Dismissed' },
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
      ) : reports.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No reports found"
          description="Submitted safety, listing, or misconduct complaints will appear here for review."
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const badge = STATUS_BADGE[report.status] || {
              label: report.status,
              variant: 'neutral',
            };
            const open = report.status === 'OPEN' || report.status === 'UNDER_REVIEW';

            return (
              <Card key={report.id} className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={badge.variant} dot>
                        {badge.label}
                      </Badge>
                      <Badge variant="neutral">
                        {REASON_LABELS[report.reason] || report.reason}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(report.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      Donation:{' '}
                      <Link
                        to={`/donations/${report.donationId}`}
                        className="text-brand-700 hover:underline"
                      >
                        {report.donation?.title}
                      </Link>
                    </p>
                    <p className="text-sm text-slate-600">{report.description}</p>
                    <p className="text-xs text-slate-500">
                      Reported by {report.reporter?.organizationName} ({report.reporter?.email})
                    </p>
                    {report.resolutionNote && (
                      <p className="mt-1 rounded-lg bg-surface-muted px-3 py-1.5 text-xs text-slate-700">
                        <strong>Resolution:</strong> {report.resolutionNote}
                      </p>
                    )}
                  </div>

                  {open && (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          setDialog({ open: true, report, status: 'RESOLVED', note: '' })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setDialog({ open: true, report, status: 'DISMISSED', note: '' })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, report: null, status: null, note: '' })}
        onConfirm={handleResolve}
        loading={busy}
        title={`${dialog.status === 'RESOLVED' ? 'Resolve' : 'Dismiss'} report?`}
        description="The reporter will be notified and this action will be recorded in the admin audit log."
        confirmLabel={dialog.status === 'RESOLVED' ? 'Mark Resolved' : 'Dismiss Report'}
        confirmVariant={dialog.status === 'RESOLVED' ? 'primary' : 'secondary'}
      >
        <Input
          label="Resolution note"
          placeholder="Describe the action taken..."
          value={dialog.note}
          onChange={(e) => setDialog((prev) => ({ ...prev, note: e.target.value }))}
        />
      </ConfirmDialog>
    </div>
  );
}
