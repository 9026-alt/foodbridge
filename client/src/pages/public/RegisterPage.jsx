import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Store } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage } from '../../services/api';
import {
  DONOR_ORG_TYPES,
  RECEIVER_ORG_TYPES,
  getHomeRouteForRole,
} from '../../utils/constants';
import { cn } from '../../utils/cn';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'RECEIVER' ? 'RECEIVER' : 'DONOR';

  const [form, setForm] = useState({
    role: initialRole,
    name: '',
    email: '',
    password: '',
    phone: '',
    organizationName: '',
    organizationType: initialRole === 'DONOR' ? 'RESTAURANT' : 'NGO',
    address: '',
    city: '',
    latitude: '12.971599',
    longitude: '77.594563',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const orgTypeOptions = form.role === 'DONOR' ? DONOR_ORG_TYPES : RECEIVER_ORG_TYPES;

  const setRole = (role) => {
    setForm((prev) => ({
      ...prev,
      role,
      organizationType: role === 'DONOR' ? 'RESTAURANT' : 'NGO',
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError('');
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      };
      const user = await register(payload);
      toast.success('Account created! Your organization is pending admin verification.');
      navigate(getHomeRouteForRole(user.role), { replace: true });
    } catch (err) {
      const details = err?.response?.data?.details;
      if (Array.isArray(details)) {
        const mapped = {};
        details.forEach((d) => {
          if (d.field) mapped[d.field] = d.message;
        });
        setFieldErrors(mapped);
      }
      setError(getApiErrorMessage(err, 'Unable to complete registration.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Register your organization
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Choose your role below. Admin accounts cannot be self-registered and new
          organizations are verified before full access is enabled.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Role Picker */}
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">I am registering as a</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setRole('DONOR')}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-4 text-left transition-all',
                  form.role === 'DONOR'
                    ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500/30'
                    : 'border-surface-border bg-white hover:border-slate-300'
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                    form.role === 'DONOR'
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  )}
                >
                  <Store className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Food Donor
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Restaurant, hotel, bakery, market or canteen
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRole('RECEIVER')}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-4 text-left transition-all',
                  form.role === 'RECEIVER'
                    ? 'border-brand-500 bg-brand-50/70 ring-1 ring-brand-500/30'
                    : 'border-surface-border bg-white hover:border-slate-300'
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                    form.role === 'RECEIVER'
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  )}
                >
                  <Building2 className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Receiver Org
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    NGO, food bank or community organization
                  </span>
                </span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Personal Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              name="name"
              placeholder="Meera Nair"
              value={form.name}
              onChange={handleChange}
              error={fieldErrors.name}
              required
            />
            <Input
              label="Phone number"
              name="phone"
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={handleChange}
              error={fieldErrors.phone}
              required
            />
            <Input
              label="Work email"
              name="email"
              type="email"
              placeholder="contact@organization.org"
              value={form.email}
              onChange={handleChange}
              error={fieldErrors.email}
              required
            />
            <Input
              label="Password"
              name="password"
              type="password"
              placeholder="Min 8 chars, A-Z, a-z, 0-9"
              value={form.password}
              onChange={handleChange}
              error={fieldErrors.password}
              required
            />
          </div>

          {/* Organization Info */}
          <div className="border-t border-surface-border pt-6">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Organization Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Organization name"
                name="organizationName"
                placeholder={
                  form.role === 'DONOR' ? 'Green Leaf Bistro' : 'Hope Community Food Bank'
                }
                value={form.organizationName}
                onChange={handleChange}
                error={fieldErrors.organizationName}
                required
              />
              <Select
                label="Organization type"
                name="organizationType"
                value={form.organizationType}
                onChange={handleChange}
                options={orgTypeOptions}
                error={fieldErrors.organizationType}
                required
              />
            </div>
          </div>

          {/* Address & Coordinates */}
          <div className="border-t border-surface-border pt-6">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Primary Address & Location
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label="Street address"
                  name="address"
                  placeholder="42 12th Main Road, Koramangala"
                  value={form.address}
                  onChange={handleChange}
                  error={fieldErrors.address}
                  required
                />
              </div>
              <Input
                label="City"
                name="city"
                placeholder="Bengaluru"
                value={form.city}
                onChange={handleChange}
                error={fieldErrors.city}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Latitude"
                  name="latitude"
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={handleChange}
                  error={fieldErrors.latitude}
                  required
                />
                <Input
                  label="Longitude"
                  name="longitude"
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={handleChange}
                  error={fieldErrors.longitude}
                  required
                />
              </div>
            </div>
          </div>

          <Button type="submit" loading={submitting} className="w-full" size="lg">
            Create organization account
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
      </p>
    </div>
  );
}
