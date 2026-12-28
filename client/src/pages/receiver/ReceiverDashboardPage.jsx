import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Package, Truck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../hooks/useAuth';
import { analyticsService } from '../../services/analyticsService';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { StatCardSkeleton } from '../../components/ui/Skeleton';
import {
  FOOD_CATEGORY_LABELS,
  ORG_TYPE_LABELS,
  VERIFICATION_BADGE_MAP,
} from '../../utils/constants';

export function ReceiverDashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    analyticsService
      .getReceiver()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch(() => {
        if (active) setAnalytics(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const verificationMeta = VERIFICATION_BADGE_MAP[user?.verificationStatus] || {
    label: user?.verificationStatus || 'Pending',
    variant: 'warning',
  };

  const categoryData = (analytics?.categoryDistribution || []).map((row) => ({
    name: FOOD_CATEGORY_LABELS[row.category] || row.category,
    collected: row.collectedQuantity,
  }));

  return (
    <div>
      <PageHeader
        title="Receiver Dashboard"
        description={`${user?.organizationName} · ${ORG_TYPE_LABELS[user?.organizationType]}`}
        badge={
          <Badge variant={verificationMeta.variant} dot>
            {verificationMeta.label}
          </Badge>
        }
        actions={
          <Link to="/receiver/available">
            <Button size="sm">
              Discover Surplus
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        }
      />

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
              <span className="text-sm font-medium text-slate-500">Total Collected</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.totalFoodCollected ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Successfully picked up</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Active Reserved</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.activeReserved ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics?.confirmedQuantity ?? 0} confirmed
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Pending Pickups</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.pendingPickups ?? 0}
            </p>
            <Link
              to="/pickups"
              className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline"
            >
              View pickups →
            </Link>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Completed Pickups</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Truck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.completedPickups ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Verified collections</p>
          </Card>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Collection History
            </h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.monthlyHistory || []}
                margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eae7" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip />
                <Bar
                  dataKey="collectedQuantity"
                  name="Collected"
                  fill="#16a34a"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">
              Food Category Distribution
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
                <Bar
                  dataKey="collected"
                  name="Collected"
                  fill="#15803d"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
