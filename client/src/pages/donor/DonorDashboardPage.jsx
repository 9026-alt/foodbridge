import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Package,
  Plus,
  TrendingUp,
} from 'lucide-react';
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
import { ORG_TYPE_LABELS, VERIFICATION_BADGE_MAP } from '../../utils/constants';

export function DonorDashboardPage() {
  const { user, isVerified } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    analyticsService
      .getDonor()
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

  return (
    <div>
      <PageHeader
        title="Donor Dashboard"
        description={`${user?.organizationName} · ${ORG_TYPE_LABELS[user?.organizationType]}`}
        badge={
          <Badge variant={verificationMeta.variant} dot>
            {verificationMeta.label}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            {isVerified && (
              <Link to="/donor/donations/new">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Create Donation
                </Button>
              </Link>
            )}
            <Link to="/donor/reservations">
              <Button variant="secondary" size="sm">
                Reservations
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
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
              <span className="text-sm font-medium text-slate-500">Total Food Donated</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.totalFoodDonated ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics?.availableFoodQuantity ?? 0} currently available
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Total Reservations</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.totalReservations ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics?.reservedQuantity ?? 0} units currently held
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Completed Pickups</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.completedPickups ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics?.collectedQuantity ?? 0} units collected
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Expired Donations</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold text-slate-900">
              {analytics?.expiredDonations ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Listings past expiry window</p>
          </Card>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">
            Monthly Donation Trends
          </h2>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics?.monthlyTrends || []}
              margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e5eae7" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} />
              <YAxis tick={{ fill: '#64748b', fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="quantityListed"
                name="Quantity Listed"
                fill="#16a34a"
                radius={[8, 8, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
