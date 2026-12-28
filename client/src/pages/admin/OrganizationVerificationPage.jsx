import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, CheckCircle2, Search, XCircle } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ORG_TYPE_LABELS, ROLE_LABELS, VERIFICATION_BADGE_MAP } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function OrganizationVerificationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const debouncedSearch = useDebounce(search, 300);

  const [dialog, setDialog] = useState({ open: false, org: null, status: null, note: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.verificationStatus = statusFilter;
      const data = await adminService.listUsers(params);
      setUsers(data.users.filter((u) => u.role !== 'ADMIN'));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load organizations.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openActionDialog = (org, status) => {
    setDialog({ open: true, org, status, note: '' });
  };

  const handleConfirm = async () => {
    if (!dialog.org || !dialog.status) return;
    setSubmitting(true);
    try {
      const updated = await adminService.updateVerification(dialog.org.id, {
        status: dialog.status,
        note: dialog.note.trim() || undefined,
      });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`${updated.organizationName} marked as ${dialog.status}.`);
      setDialog({ open: false, org: null, status: null, note: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update verification status.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Organization Verification"
        description="Review donor and receiver accounts before granting access to surplus redistribution."
      />

      {/* Filters */}
      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, email, organization..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block w-full rounded-lg border border-surface-border bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: '', label: 'All roles' },
              { value: 'DONOR', label: 'Donors' },
              { value: 'RECEIVER', label: 'Receivers' },
            ]}
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              if (val) {
                setSearchParams({ status: val });
              } else {
                setSearchParams({});
              }
            }}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'PENDING', label: 'Pending Review' },
              { value: 'VERIFIED', label: 'Verified' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'SUSPENDED', label: 'Suspended' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card className="divide-y divide-surface-border p-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between py-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
              <Skeleton className="h-8 w-24 rounded-lg" />
            </div>
          ))}
        </Card>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No organizations match your filters"
          description="Try clearing the search query or switching verification status."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Organization</th>
                  <th className="px-6 py-3.5">Role & Type</th>
                  <th className="px-6 py-3.5">City</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Registered</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {users.map((org) => {
                  const badge = VERIFICATION_BADGE_MAP[org.verificationStatus] || {
                    label: org.verificationStatus,
                    variant: 'neutral',
                  };
                  return (
                    <tr key={org.id} className="hover:bg-surface-muted/50">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">
                          {org.organizationName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {org.name} · {org.email}
                        </p>
                        {org.verificationDocumentUrl && (
                          <a
                            href={org.verificationDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline"
                          >
                            View doc: {org.verificationDocumentName || 'Supporting Document'}
                          </a>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-slate-900">{ROLE_LABELS[org.role] || org.role}</p>
                        <p className="text-xs text-slate-500">
                          {ORG_TYPE_LABELS[org.organizationType] || org.organizationType}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {org.primaryAddress?.city || '—'}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDate(org.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {org.verificationStatus !== 'VERIFIED' && (
                            <Button
                              size="sm"
                              onClick={() => openActionDialog(org, 'VERIFIED')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {org.verificationStatus === 'SUSPENDED' ? 'Reactivate' : 'Verify'}
                            </Button>
                          )}
                          {org.verificationStatus === 'PENDING' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openActionDialog(org, 'REJECTED')}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          )}
                          {org.verificationStatus === 'VERIFIED' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => openActionDialog(org, 'SUSPENDED')}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Suspend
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
        onClose={() => setDialog({ open: false, org: null, status: null, note: '' })}
        onConfirm={handleConfirm}
        loading={submitting}
        title={
          dialog.status === 'VERIFIED'
            ? `Verify / Reactivate ${dialog.org?.organizationName}?`
            : dialog.status === 'SUSPENDED'
            ? `Suspend ${dialog.org?.organizationName}?`
            : `Reject ${dialog.org?.organizationName}?`
        }
        description={
          dialog.status === 'VERIFIED'
            ? 'This organization will immediately gain access to verified donor/receiver workflows and receive a notification.'
            : dialog.status === 'SUSPENDED'
            ? 'Suspending blocks this organization from publishing or reserving donations until reactivated.'
            : 'This organization will be notified that their verification request was rejected.'
        }
        confirmLabel={
          dialog.status === 'VERIFIED'
            ? 'Approve Organization'
            : dialog.status === 'SUSPENDED'
            ? 'Suspend Organization'
            : 'Reject Organization'
        }
        confirmVariant={dialog.status === 'VERIFIED' ? 'primary' : 'danger'}
      >
        <Input
          label="Optional admin note (included in notification)"
          placeholder="e.g., Confirmed FSSAI license and pickup address"
          value={dialog.note}
          onChange={(e) => setDialog((prev) => ({ ...prev, note: e.target.value }))}
        />
      </ConfirmDialog>
    </div>
  );
}
