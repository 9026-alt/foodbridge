import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Package,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsService } from '../../services/analyticsService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatCardSkeleton } from '../../components/ui/Skeleton';

export function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    analyticsService
      .getAdmin()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Unable to load platform metrics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <PageHeader
        title="Admin Dashboard"
        description="PostgreSQL-aggregated platform activity, verification queues, and redistribution success rates."
        actions={
          <div className="flex items-center gap-2">
            <Link to="/impact">
              <Button variant="secondary" size="sm">
                Impact Analytics
              </Button>
            </Link>
            <Link to="/admin/verifications">
              <Button size="sm">
                Review Verifications
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Organizations</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {(stats?.totalDonors ?? 0) + (stats?.totalReceivers ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats?.totalDonors ?? 0} donors · {stats?.totalReceivers ?? 0} receivers
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Pending Review</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {stats?.pendingVerifications ?? 0}
            </p>
            <Link
              to="/admin/verifications?status=PENDING"
              className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline"
            >
              Open queue →
            </Link>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Food Redistributed</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {stats?.totalFoodRedistributed ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Completed collections only
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Success Rate</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {stats?.donationSuccessRate ?? 0}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats?.completedDonations ?? 0} of {stats?.totalDonations ?? 0} completed
            </p>
          </Card>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Platform Activity
            </h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats?.monthlyActivity || []}
                margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eae7" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="quantityListed"
                  name="Quantity Listed"
                  stroke="#16a34a"
                  fill="#bbf7d0"
                  fillOpacity={0.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/admin/verifications?status=PENDING" className="block">
              <div className="flex items-center justify-between rounded-xl border border-surface-border p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40">
                <div className="flex items-center gap-3">
                  <Building2 className="h-4 w-4 text-brand-700" />
                  <span className="text-sm font-medium text-slate-900">
                    Review Pending Queue
                  </span>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </div>
            </Link>
            <Link to="/impact" className="block">
              <div className="flex items-center justify-between rounded-xl border border-surface-border p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40">
                <div className="flex items-center gap-3">
                  <Package className="h-4 w-4 text-brand-700" />
                  <span className="text-sm font-medium text-slate-900">
                    Food Impact Analytics
                  </span>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
