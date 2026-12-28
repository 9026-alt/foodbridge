import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getHomeRouteForRole } from '../../utils/constants';
import { Skeleton } from '../ui/Skeleton';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8faf9]">
      <div className="w-full max-w-xs space-y-3 rounded-2xl border border-surface-border bg-white p-6 shadow-card">
        <Skeleton className="mx-auto h-9 w-9 rounded-xl" />
        <Skeleton className="mx-auto h-4 w-36" />
        <Skeleton className="h-3 w-full" />
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
}

export function RoleRoute({ allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <Outlet />;
}

export function GuestRoute() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return <FullScreenLoader />;
  if (isAuthenticated && user) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <Outlet />;
}
