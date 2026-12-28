import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { StatCardSkeleton } from '../../components/ui/Skeleton';
import {
  ORG_TYPE_LABELS,
  ROLE_LABELS,
  VERIFICATION_BADGE_MAP,
  getHomeRouteForRole,
} from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    userService
      .getDashboardSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setSummary(null);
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
        title={`Welcome, ${user?.name?.split(' ')[0] || 'there'}`}
        description={`${user?.organizationName} · ${ROLE_LABELS[user?.role] || user?.role}`}
        badge={
          <Badge variant={verificationMeta.variant} dot>
            {verificationMeta.label}
          </Badge>
        }
        actions={
          <Link to={getHomeRouteForRole(user?.role)}>
            <Button size="sm">
              Open {user?.role === 'ADMIN' ? 'Admin' : user?.role === 'DONOR' ? 'Donor' : 'Receiver'} Workspace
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
              <span className="text-sm font-medium text-slate-500">Verification</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <ShieldCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-xl font-semibold text-slate-900">
              {verificationMeta.label}
            </p>
            <p className="mt-1 text-xs text-slate-500">Organization status</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Unread Alerts</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Bell className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-2xl font-semibold text-slate-900">
              {summary?.unreadNotifications ?? 0}
            </p>
            <Link
              to="/notifications"
              className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline"
            >
              View inbox →
            </Link>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Organization Type</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Building2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-xl font-semibold text-slate-900">
              {ORG_TYPE_LABELS[user?.organizationType] || user?.organizationType}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Member since {formatDate(user?.createdAt)}
            </p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Platform Phase</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-4 text-xl font-semibold text-slate-900">Foundation</p>
            <p className="mt-1 text-xs text-slate-500">Auth & DB ready for Phase 2</p>
          </Card>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Organization Profile Summary
              </h2>
              <Link to="/profile">
                <Button variant="ghost" size="sm">
                  Edit profile
                </Button>
              </Link>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-slate-600">
                <User className="h-4 w-4 text-slate-400" />
                <span>{user?.email}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-600">
                <Building2 className="h-4 w-4 text-slate-400" />
                <span>
                  {user?.organizationName} ({ORG_TYPE_LABELS[user?.organizationType]})
                </span>
              </div>
              <div className="flex items-start gap-3 text-slate-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  {user?.primaryAddress
                    ? `${user.primaryAddress.address}, ${user.primaryAddress.city}`
                    : 'No address configured'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Workflow Readiness
              </h2>
              <Badge variant="brand">Phase 2 Next</Badge>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Your authenticated session, normalized PostgreSQL schema, and verification
              gate are live. Once the donation workflow module ships in Phase 2, verified
              donors and receivers can publish, reserve, and confirm surplus food pickups
              directly from this dashboard.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              <span>All API calls are live and backed by PostgreSQL + Prisma.</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
