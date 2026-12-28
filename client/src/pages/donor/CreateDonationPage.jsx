import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { donationService } from '../../services/donationService';
import { getApiErrorMessage } from '../../services/api';
import { PageHeader } from '../../components/ui/Avatar';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { DONATION_UNITS, FOOD_CATEGORIES } from '../../utils/constants';

function toLocalDateTimeInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateDonationPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user, isVerified } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const now = Date.now();
  const [form, setForm] = useState({
    title: '',
    description: '',
    foodCategory: 'COOKED_MEALS',
    quantity: '50',
    unit: 'MEALS',
    preparedAt: toLocalDateTimeInput(now - 30 * 60 * 1000),
    pickupDeadline: toLocalDateTimeInput(now + 4 * 60 * 60 * 1000),
    expiryAt: toLocalDateTimeInput(now + 6 * 60 * 60 * 1000),
    pickupAddress: user?.primaryAddress?.address || '',
    pickupCity: user?.primaryAddress?.city || '',
    pickupLatitude: user?.primaryAddress?.latitude ?? '12.971599',
    pickupLongitude: user?.primaryAddress?.longitude ?? '77.594563',
    isPublished: true,
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    donationService
      .getById(id)
      .then((d) => {
        if (!active) return;
        setForm({
          title: d.title,
          description: d.description,
          foodCategory: d.foodCategory,
          quantity: String(d.quantity),
          unit: d.unit,
          preparedAt: toLocalDateTimeInput(d.preparedAt),
          pickupDeadline: toLocalDateTimeInput(d.pickupDeadline),
          expiryAt: toLocalDateTimeInput(d.expiryAt),
          pickupAddress: d.pickupAddress?.address || '',
          pickupCity: d.pickupAddress?.city || '',
          pickupLatitude: d.pickupAddress?.latitude ?? '',
          pickupLongitude: d.pickupAddress?.longitude ?? '',
          isPublished: d.isPublished,
        });
        if (d.imageUrl) setImagePreview(d.imageUrl);
      })
      .catch((err) => {
        toast.error(getApiErrorMessage(err, 'Unable to load donation for editing.'));
        navigate('/donor/donations');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate, toast]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setError('');
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        title: form.title,
        description: form.description,
        foodCategory: form.foodCategory,
        quantity: Number(form.quantity),
        unit: form.unit,
        preparedAt: new Date(form.preparedAt).toISOString(),
        expiryAt: new Date(form.expiryAt).toISOString(),
        pickupDeadline: new Date(form.pickupDeadline).toISOString(),
        isPublished: form.isPublished,
      };

      if (!isEdit) {
        if (user?.primaryAddress?.address === form.pickupAddress && user?.primaryAddress?.id) {
          payload.pickupAddressId = user.primaryAddress.id;
        } else {
          payload.pickupAddress = form.pickupAddress;
          payload.pickupCity = form.pickupCity;
          payload.pickupLatitude = Number(form.pickupLatitude);
          payload.pickupLongitude = Number(form.pickupLongitude);
        }
      }

      if (isEdit) {
        await donationService.update(id, payload, imageFile);
        toast.success('Donation updated successfully.');
      } else {
        await donationService.create(payload, imageFile);
        toast.success(
          form.isPublished
            ? 'Donation published and visible to verified receivers.'
            : 'Donation saved as an unpublished draft.'
        );
      }
      navigate('/donor/donations');
    } catch (err) {
      const details = err?.response?.data?.details;
      if (Array.isArray(details)) {
        const map = {};
        details.forEach((d) => {
          if (d.field) map[d.field] = d.message;
        });
        setFieldErrors(map);
      }
      setError(getApiErrorMessage(err, 'Could not save donation.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-4">
        <Link
          to="/donor/donations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Donations
        </Link>
      </div>

      <PageHeader
        title={isEdit ? 'Edit Donation' : 'Create Surplus Donation'}
        description="Provide accurate quantity, safety window, and pickup location details."
      />

      {!isVerified && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your organization must be verified by an administrator before publishing donations.
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Donation Details</h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label="Donation title"
                  name="title"
                  placeholder="e.g., Fresh Vegetable Biryani & Raita Trays"
                  value={form.title}
                  onChange={handleChange}
                  error={fieldErrors.title}
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Describe preparation, allergens, packaging, and handling instructions..."
                  value={form.description}
                  onChange={handleChange}
                  required
                  className="block w-full rounded-lg border border-surface-border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {fieldErrors.description && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              <Select
                label="Food category"
                name="foodCategory"
                value={form.foodCategory}
                onChange={handleChange}
                options={FOOD_CATEGORIES}
                error={fieldErrors.foodCategory}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Quantity"
                  name="quantity"
                  type="number"
                  step="any"
                  min="0.01"
                  value={form.quantity}
                  onChange={handleChange}
                  error={fieldErrors.quantity}
                  required
                />
                <Select
                  label="Unit"
                  name="unit"
                  value={form.unit}
                  onChange={handleChange}
                  options={DONATION_UNITS}
                  error={fieldErrors.unit}
                  required
                />
              </div>
            </div>

            {/* Image Upload */}
            <div className="border-t border-surface-border pt-5">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Food image (optional, JPEG/PNG/WebP up to 5 MB)
              </label>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {imagePreview ? (
                  <div className="relative h-28 w-44 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-slate-100">
                    <img
                      src={imagePreview}
                      alt="Donation preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview('');
                      }}
                      className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-red-600 shadow-sm hover:bg-white"
                      aria-label="Remove image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex h-28 w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-surface-muted text-slate-500 transition-colors hover:border-brand-400 hover:bg-brand-50/40 sm:w-56">
                    <ImagePlus className="h-5 w-5 text-slate-400" />
                    <span className="mt-1.5 text-xs font-medium">Upload food photo</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Time Windows */}
            <div className="border-t border-surface-border pt-5">
              <h3 className="mb-4 text-sm font-semibold text-slate-900">
                Preparation, Pickup & Expiry Window
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Prepared at"
                  name="preparedAt"
                  type="datetime-local"
                  value={form.preparedAt}
                  onChange={handleChange}
                  error={fieldErrors.preparedAt}
                  required
                />
                <Input
                  label="Pickup deadline"
                  name="pickupDeadline"
                  type="datetime-local"
                  value={form.pickupDeadline}
                  onChange={handleChange}
                  error={fieldErrors.pickupDeadline}
                  required
                />
                <Input
                  label="Expires at"
                  name="expiryAt"
                  type="datetime-local"
                  value={form.expiryAt}
                  onChange={handleChange}
                  error={fieldErrors.expiryAt}
                  required
                />
              </div>
            </div>

            {/* Pickup Address */}
            {!isEdit && (
              <div className="border-t border-surface-border pt-5">
                <h3 className="mb-4 text-sm font-semibold text-slate-900">
                  Pickup Location
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Input
                      label="Street address"
                      name="pickupAddress"
                      value={form.pickupAddress}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <Input
                    label="City"
                    name="pickupCity"
                    value={form.pickupCity}
                    onChange={handleChange}
                    required
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Latitude"
                      name="pickupLatitude"
                      type="number"
                      step="any"
                      value={form.pickupLatitude}
                      onChange={handleChange}
                      required
                    />
                    <Input
                      label="Longitude"
                      name="pickupLongitude"
                      type="number"
                      step="any"
                      value={form.pickupLongitude}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Publish toggle */}
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface-muted px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-slate-900">Publish immediately</p>
                <p className="text-xs text-slate-500">
                  Uncheck to save as a private draft you can publish later.
                </p>
              </div>
              <input
                type="checkbox"
                name="isPublished"
                checked={form.isPublished}
                onChange={handleChange}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-surface-border pt-5">
              <Link to="/donor/donations">
                <Button variant="secondary">Cancel</Button>
              </Link>
              <Button type="submit" loading={submitting} disabled={!isVerified}>
                <Save className="h-4 w-4" />
                {isEdit ? 'Save Changes' : form.isPublished ? 'Publish Donation' : 'Save Draft'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
