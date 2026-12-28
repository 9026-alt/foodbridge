import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  User,
  X,
} from 'lucide-react';
import { notificationService } from '../services/notificationService';
import { Logo } from '../components/ui/Logo';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ROLE_LABELS, VERIFICATION_BADGE_MAP } from '../utils/constants';
import { cn } from '../utils/cn';

function buildNavItems(role) {
  const roleSpecific = [];
  if (role === 'DONOR') {
    roleSpecific.push(
      { to: '/donor', label: 'Donor Overview', icon: Store, end: true },
      { to: '/donor/donations', label: 'My Donations', icon: Package },
      { to: '/donor/reservations', label: 'Reservations', icon: ShieldCheck }
    );
  } else if (role === 'RECEIVER') {
    roleSpecific.push(
      { to: '/receiver', label: 'Receiver Overview', icon: Building2, end: true },
      { to: '/receiver/available', label: 'Available Donations', icon: Package },
      { to: '/receiver/reservations', label: 'My Reservations', icon: ShieldCheck }
    );
  } else if (role === 'ADMIN') {
    roleSpecific.push(
      { to: '/admin', label: 'Admin Overview', icon: ShieldCheck, end: true },
      { to: '/admin/verifications', label: 'Verifications', icon: Building2 },
      { to: '/admin/reports', label: 'Reports', icon: AlertTriangle },
      { to: '/admin/operations', label: 'Operations', icon: ClipboardList }
    );
  }

  return [
    {
      heading: 'Workspace',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
        ...roleSpecific,
        { to: '/pickups', label: 'Pickups', icon: Truck },
        { to: '/impact', label: 'Impact Analytics', icon: TrendingUp },
      ],
    },
    {
      heading: 'Account',
      items: [
        { to: '/notifications', label: 'Notifications', icon: Bell },
        { to: '/profile', label: 'Profile', icon: User },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];
}

function SidebarContent({ user, navGroups, onNavigate, onLogout }) {
  const verificationMeta = VERIFICATION_BADGE_MAP[user?.verificationStatus] || {
    label: user?.verificationStatus || 'Pending',
    variant: 'warning',
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-surface-border px-5">
        <Logo to="/dashboard" size="sm" showTag />
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.heading} className="mb-6 last:mb-0">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.heading}
            </p>
            <nav className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="border-t border-surface-border p-3">
        <div className="rounded-xl bg-surface-muted p-3">
          <div className="flex items-center gap-3">
            <Avatar name={user?.name} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user?.name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {ROLE_LABELS[user?.role] || user?.role}
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <Badge variant={verificationMeta.variant} dot>
              {verificationMeta.label}
            </Badge>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-white hover:text-red-600"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    notificationService
      .list({ unreadOnly: true, limit: 1 })
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const navGroups = buildNavItems(user?.role);

  const handleLogout = async () => {
    await logout();
    toast.info('You have been signed out.');
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#f8faf9]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-surface-border lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        <SidebarContent user={user} navGroups={navGroups} onLogout={handleLogout} />
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative flex w-64 max-w-[80vw] flex-col border-r border-surface-border bg-white shadow-modal">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              user={user}
              navGroups={navGroups}
              onNavigate={() => setDrawerOpen(false)}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-surface-border bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              <span className="font-medium text-slate-900">{user?.organizationName}</span>
              <span className="text-slate-300">/</span>
              <span>{user?.primaryAddress?.city || 'Operations'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NavLink
              to="/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-surface-border bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/profile"
              className="inline-flex items-center gap-2 rounded-lg border border-surface-border bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Avatar name={user?.name} size="sm" />
              <span className="hidden max-w-[140px] truncate sm:inline">{user?.name}</span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {user?.role !== 'ADMIN' && user?.verificationStatus !== 'VERIFIED' && (
            <div className="mb-6 flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">
                  Organization verification: {user?.verificationStatus}
                </p>
                <p className="mt-0.5 text-amber-800">
                  {user?.verificationStatus === 'PENDING'
                    ? 'Your account is under administrator review. Publishing donations and reserving surplus will unlock once verified.'
                    : 'Please contact FoodBridge support or update your profile details for re-verification.'}
                </p>
              </div>
              <Badge variant={user?.verificationStatus === 'PENDING' ? 'warning' : 'danger'} dot>
                {user?.verificationStatus}
              </Badge>
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
}
