import { Navigate, Route, Routes } from 'react-router-dom';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import {
  GuestRoute,
  ProtectedRoute,
  RoleRoute,
} from './components/layout/ProtectedRoute';

import { LandingPage } from './pages/public/LandingPage';
import { AboutPage } from './pages/public/AboutPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';

import { DashboardPage } from './pages/dashboard/DashboardPage';
import { ProfilePage } from './pages/dashboard/ProfilePage';
import { NotificationsPage } from './pages/dashboard/NotificationsPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';

import { DonorDashboardPage } from './pages/donor/DonorDashboardPage';
import { MyDonationsPage } from './pages/donor/MyDonationsPage';
import { CreateDonationPage } from './pages/donor/CreateDonationPage';
import { ReservationManagementPage } from './pages/donor/ReservationManagementPage';

import { ReceiverDashboardPage } from './pages/receiver/ReceiverDashboardPage';
import { AvailableDonationsPage } from './pages/receiver/AvailableDonationsPage';
import { MyReservationsPage } from './pages/receiver/MyReservationsPage';

import { DonationDetailPage } from './pages/donations/DonationDetailPage';
import { PickupsPage } from './pages/pickups/PickupsPage';
import { ImpactAnalyticsPage } from './pages/analytics/ImpactAnalyticsPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { OrganizationVerificationPage } from './pages/admin/OrganizationVerificationPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminOperationsPage } from './pages/admin/AdminOperationsPage';

export default function App() {
  return (
    <Routes>
      {/* Public Marketing & Auth */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      {/* Authenticated Workspace */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/donations/:id" element={<DonationDetailPage />} />
          <Route path="/pickups" element={<PickupsPage />} />
          <Route path="/impact" element={<ImpactAnalyticsPage />} />

          {/* Donor Routes */}
          <Route element={<RoleRoute allowedRoles={['DONOR']} />}>
            <Route path="/donor" element={<DonorDashboardPage />} />
            <Route path="/donor/donations" element={<MyDonationsPage />} />
            <Route path="/donor/donations/new" element={<CreateDonationPage />} />
            <Route path="/donor/donations/:id/edit" element={<CreateDonationPage />} />
            <Route path="/donor/reservations" element={<ReservationManagementPage />} />
          </Route>

          {/* Receiver Routes */}
          <Route element={<RoleRoute allowedRoles={['RECEIVER']} />}>
            <Route path="/receiver" element={<ReceiverDashboardPage />} />
            <Route path="/receiver/available" element={<AvailableDonationsPage />} />
            <Route path="/receiver/reservations" element={<MyReservationsPage />} />
          </Route>

          {/* Admin Routes */}
          <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/verifications" element={<OrganizationVerificationPage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/operations" element={<AdminOperationsPage />} />
          </Route>
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
