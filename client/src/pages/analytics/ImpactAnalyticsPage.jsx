import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Package,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsService } from '../../services/analyticsService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { StatCardSkeleton } from '../../components/ui/Skeleton';
import { FOOD_CATEGORY_LABELS } from '../../utils/constants';

export function ImpactAnalyticsPage() {
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    analyticsService
      .getImpact()
      .then((data) => {
        if (active) setImpact(data);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load impact analytics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categoryData = (impact?.byCategory || []).map((row) => ({
    name: FOOD_CATEGORY_LABELS[row.category] || row.category,
    Listed: row.listedQuantity,
    Collected: row.collectedQuantity,
  }));

  return (
    <div>
      <PageHeader
        title="Food Impact Analytics"
        description="Real-time PostgreSQL aggregations separating listed, reserved, confirmed, and collected food."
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
        <>
          {/* Clear Lifecycle Pipeline Cards */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Food Listed</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Package className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold text-slate-900">
                {impact?.pipeline?.foodListed ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Total non-cancelled units listed</p>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Food Reserved</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold text-slate-900">
                {impact?.pipeline?.foodReserved ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pending + confirmed (not yet collected)
              </p>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Food Confirmed</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Building2 className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold text-slate-900">
                {impact?.pipeline?.foodConfirmed ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Donor-approved, awaiting pickup</p>
            </Card>

            <Card className="border-emerald-200 bg-emerald-50/40 p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-emerald-800">
                  Successfully Collected
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold text-emerald-900">
                {impact?.pipeline?.foodCollected ?? 0}
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                {impact?.completedDonations ?? 0} completed donations
              </p>
            </Card>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Active Verified Orgs
              </p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {impact?.activeOrganizations ?? 0}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Expired Donations
              </p>
              <p className="mt-2 text-2xl font-semibold text-amber-700">
                {impact?.expiredDonations ?? 0}
              </p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Expiry Wastage Rate
                </p>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {impact?.wastageRatePercent ?? 0}%
              </p>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <h2 className="text-base font-semibold text-slate-900">
                  Monthly Redistribution Trends
                </h2>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={impact?.monthlyTrends || []}
                    margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5eae7" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="collectedQuantity"
                      name="Collected"
                      stroke="#16a34a"
                      fill="#bbf7d0"
                      fillOpacity={0.5}
                    />
                    <Area
                      type="monotone"
                      dataKey="reservedQuantity"
                      name="Reserved"
                      stroke="#f59e0b"
                      fill="#fde68a"
                      fillOpacity={0.35}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="text-base font-semibold text-slate-900">
                  Food Quantity by Category
                </h2>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryData}
                    margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5eae7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Listed" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Collected" fill="#16a34a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {impact?.methodologyNote && (
            <p className="mt-6 rounded-xl border border-surface-border bg-white px-5 py-3.5 text-xs text-slate-500">
              <strong className="font-semibold text-slate-700">Methodology:</strong>{' '}
              {impact.methodologyNote}
            </p>
          )}
        </>
      )}
    </div>
  );
}
