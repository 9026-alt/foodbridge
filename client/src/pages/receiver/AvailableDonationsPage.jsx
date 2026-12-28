import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Package,
  Search,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { donationService } from '../../services/donationService';
import { getApiErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { DonationMap } from '../../components/donations/DonationMap';
import {
  DONATION_STATUS_BADGE_MAP,
  DONATION_UNIT_LABELS,
  FOOD_CATEGORIES,
  FOOD_CATEGORY_LABELS,
  NEARBY_RADIUS_OPTIONS,
} from '../../utils/constants';

function formatExpiry(dateString) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(dateString));
}

export function AvailableDonationsPage() {
  const toast = useToast();

  const [donations, setDonations] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, center: null });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');

  const [search, setSearch] = useState('');
  const [foodCategory, setFoodCategory] = useState('');
  const [radiusKm, setRadiusKm] = useState('');
  const [operatingCapacity, setOperatingCapacity] = useState('');
  const [sort, setSort] = useState('match_score');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: viewMode === 'map' ? 50 : 9, sort };
      if (debouncedSearch) params.search = debouncedSearch;
      if (foodCategory) {
        params.foodCategory = foodCategory;
        params.preferredCategories = foodCategory;
      }
      if (radiusKm) params.radiusKm = Number(radiusKm);
      if (operatingCapacity) params.operatingCapacity = Number(operatingCapacity);

      const data = await donationService.discoverNearby(params);
      setDonations(data.donations);
      setMeta(
        data.meta || { page: 1, totalPages: 1, total: data.donations.length, center: null }
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load available donations.'));
    } finally {
      setLoading(false);
    }
  }, [page, viewMode, sort, debouncedSearch, foodCategory, radiusKm, operatingCapacity, toast]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, foodCategory, radiusKm, operatingCapacity, sort]);

  return (
    <div>
      <PageHeader
        title="Available Donations"
        description="Discover nearby surplus food ranked transparently by distance, urgency, category, quantity, and capacity."
        badge={
          <Badge variant="brand" dot>
            {meta.total} matches
          </Badge>
        }
        actions={
          <div className="inline-flex rounded-xl border border-surface-border bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'map'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
          </div>
        }
      />

      {/* Smart Discovery Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search donations by title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block w-full rounded-lg border border-surface-border bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <Select
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            options={NEARBY_RADIUS_OPTIONS}
          />

          <Select
            value={foodCategory}
            onChange={(e) => setFoodCategory(e.target.value)}
            options={[{ value: '', label: 'All categories' }, ...FOOD_CATEGORIES]}
          />

          <Input
            type="number"
            min="1"
            placeholder="Capacity (e.g. 50)"
            value={operatingCapacity}
            onChange={(e) => setOperatingCapacity(e.target.value)}
          />

          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'match_score', label: 'Best match' },
              { value: 'proximity', label: 'Nearest first' },
              { value: 'expiring_soon', label: 'Expiring soon' },
              { value: 'newest', label: 'Newest first' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-80 w-full rounded-2xl" />
          ))}
        </div>
      ) : donations.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No donations match your filters"
          description="Try increasing your search radius or clearing the category filter."
        />
      ) : viewMode === 'map' ? (
        <DonationMap
          donations={donations}
          center={meta.center}
          radiusKm={radiusKm ? Number(radiusKm) : null}
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {donations.map((d) => {
              const statusMeta = DONATION_STATUS_BADGE_MAP[d.status] || {
                label: d.status,
                variant: 'neutral',
              };
              const unitLabel = DONATION_UNIT_LABELS[d.unit] || d.unit;
              const allocatedPct =
                d.quantity > 0
                  ? Math.min(100, Math.round(((d.quantity - d.remainingQuantity) / d.quantity) * 100))
                  : 0;
              const topReason = d.matchBreakdown?.explanations?.[0];

              return (
                <Card key={d.id} hover className="flex flex-col overflow-hidden">
                  <Link
                    to={`/donations/${d.id}`}
                    className="relative block h-44 bg-brand-50/70"
                  >
                    {d.imageUrl ? (
                      <img
                        src={d.imageUrl}
                        alt={d.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-brand-400">
                        <Utensils className="h-10 w-10" />
                      </div>
                    )}
                    {d.matchScore !== undefined && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-brand-700 shadow-sm ring-1 ring-inset ring-brand-200">
                        <Sparkles className="h-3 w-3" />
                        {d.matchScore}% match
                      </span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-brand-700">
                        {FOOD_CATEGORY_LABELS[d.foodCategory] || d.foodCategory}
                      </span>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>

                    <Link
                      to={`/donations/${d.id}`}
                      className="mt-2 line-clamp-1 text-base font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {d.title}
                    </Link>

                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                      {d.donor?.organizationName}
                    </p>

                    {topReason && (
                      <p className="mt-2 rounded-lg bg-brand-50/70 px-2.5 py-1 text-[11px] font-medium text-brand-800">
                        {topReason}
                      </p>
                    )}

                    <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate">
                          {d.pickupAddress?.city}
                          {d.distanceKm !== null && d.distanceKm !== undefined
                            ? ` · ${d.distanceKm} km away`
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>Expires {formatExpiry(d.expiryAt)}</span>
                      </div>
                    </div>

                    <div className="mt-auto pt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {d.remainingQuantity} {unitLabel} left
                        </span>
                        <span className="text-slate-400">of {d.quantity}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${allocatedPct}%` }}
                        />
                      </div>

                      <Link to={`/donations/${d.id}`} className="mt-4 block">
                        <Button variant="secondary" size="sm" className="w-full">
                          View & Reserve
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-between border-t border-surface-border pt-4">
              <p className="text-xs text-slate-500">
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
