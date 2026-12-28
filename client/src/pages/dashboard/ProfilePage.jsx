import { useState } from 'react';
import { FileUp, Save } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader, Avatar } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  DONOR_ORG_TYPES,
  RECEIVER_ORG_TYPES,
  ROLE_LABELS,
  VERIFICATION_BADGE_MAP,
} from '../../utils/constants';

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    organizationName: user?.organizationName || '',
    organizationType: user?.organizationType || '',
    address: user?.primaryAddress?.address || '',
    city: user?.primaryAddress?.city || '',
    latitude: user?.primaryAddress?.latitude ?? '',
    longitude: user?.primaryAddress?.longitude ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const updated = await userService.uploadVerificationDocument(file);
      updateUser(updated);
      toast.success('Supporting verification document uploaded.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Document upload failed.'));
    } finally {
      setUploadingDoc(false);
    }
  };

  const orgTypeOptions =
    user?.role === 'DONOR'
      ? DONOR_ORG_TYPES
      : user?.role === 'RECEIVER'
      ? RECEIVER_ORG_TYPES
      : [{ value: 'PLATFORM', label: 'Platform' }];

  const verificationMeta = VERIFICATION_BADGE_MAP[user?.verificationStatus] || {
    label: user?.verificationStatus || 'Pending',
    variant: 'warning',
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      };
      const updated = await userService.updateProfile(payload);
      updateUser(updated);
      toast.success('Profile and primary address saved.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Profile"
        description="Manage your contact details, organization information, and pickup coordinates."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit p-6">
          <div className="flex flex-col items-center text-center">
            <Avatar name={user?.name} size="xl" />
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {user?.name}
            </h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge variant="brand">{ROLE_LABELS[user?.role] || user?.role}</Badge>
              <Badge variant={verificationMeta.variant} dot>
                {verificationMeta.label}
              </Badge>
            </div>
          </div>
          <div className="mt-6 border-t border-surface-border pt-4 text-xs text-slate-500">
            <p className="font-medium text-slate-700">Email address</p>
            <p className="mt-1">
              Your login email is immutable for security and audit integrity.
            </p>
          </div>

          {user?.role !== 'ADMIN' && (
            <div className="mt-5 border-t border-surface-border pt-4">
              <p className="text-xs font-semibold text-slate-800">
                Verification Document
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Upload FSSAI, NGO registration, or license (PDF/JPG/PNG/WebP, max 10 MB).
              </p>
              {user?.verificationDocumentUrl && (
                <a
                  href={user.verificationDocumentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block truncate text-xs font-medium text-brand-700 hover:underline"
                >
                  {user.verificationDocumentName || 'Uploaded document'}
                </a>
              )}
              <label className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-surface-border bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <FileUp className="h-3.5 w-3.5" />
                {uploadingDoc ? 'Uploading...' : 'Upload Document'}
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleDocUpload}
                  disabled={uploadingDoc}
                  className="sr-only"
                />
              </label>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">
              Organization & Address Details
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
                <Input
                  label="Phone number"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
                <Input
                  label="Organization name"
                  name="organizationName"
                  value={form.organizationName}
                  onChange={handleChange}
                  required
                />
                <Select
                  label="Organization type"
                  name="organizationType"
                  value={form.organizationType}
                  onChange={handleChange}
                  options={orgTypeOptions}
                  disabled={user?.role === 'ADMIN'}
                />
              </div>

              <div className="border-t border-surface-border pt-5">
                <h3 className="mb-4 text-sm font-semibold text-slate-900">
                  Primary Location
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Input
                      label="Street address"
                      name="address"
                      value={form.address}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <Input
                    label="City"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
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
                      required
                    />
                    <Input
                      label="Longitude"
                      name="longitude"
                      type="number"
                      step="any"
                      value={form.longitude}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-surface-border pt-5">
                <Button type="submit" loading={saving}>
                  <Save className="h-4 w-4" />
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
