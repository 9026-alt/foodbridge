import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export function SettingsPage() {
  const toast = useToast();
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await userService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Your password has been updated.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage account security and authentication preferences."
      />

      <div className="max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-brand-600" />
              <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              <Input
                label="Current password"
                name="currentPassword"
                type="password"
                value={form.currentPassword}
                onChange={handleChange}
                required
              />
              <Input
                label="New password"
                name="newPassword"
                type="password"
                hint="Minimum 8 characters with uppercase, lowercase, and a number."
                value={form.newPassword}
                onChange={handleChange}
                required
              />
              <Input
                label="Confirm new password"
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
              />
              <div className="flex justify-end pt-2">
                <Button type="submit" loading={submitting}>
                  Update password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Session Security</h3>
              <p className="mt-1 text-sm text-slate-600">
                FoodBridge authenticates requests using signed HS256 JWT tokens backed
                by bcrypt password hashing. Signing out immediately clears your browser
                session cookie and token.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
