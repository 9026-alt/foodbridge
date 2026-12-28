import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Store,
  TrendingDown,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Verified organizations only',
    description:
      'Every restaurant, bakery, supermarket, NGO, and food bank is reviewed by administrators before participating.',
  },
  {
    icon: MapPin,
    title: 'Coordinate-accurate pickups',
    description:
      'Normalized pickup addresses with latitude and longitude coordinates power fast local discovery and routing.',
  },
  {
    icon: Clock,
    title: 'Safety-first time windows',
    description:
      'PostgreSQL CHECK constraints enforce positive quantities and valid preparation, pickup, and expiry windows.',
  },
  {
    icon: TrendingDown,
    title: 'Built for measurable impact',
    description:
      'Structured relational tracking across donations, reservations, pickups, reviews, and safety reports.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Register & get verified',
    description:
      'Create an account as a food donor or receiver organization. Admins verify your details to keep the network trusted.',
  },
  {
    step: '02',
    title: 'List or discover surplus',
    description:
      'Verified donors publish safe surplus batches with clear pickup windows; verified receivers discover nearby food.',
  },
  {
    step: '03',
    title: 'Reserve, confirm & track',
    description:
      'Transactional reservations, unique pickup confirmation codes, and community reviews close the loop reliably.',
  },
];

export function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-surface-border bg-white">
        <div className="subtle-grid pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="brand" dot className="mb-5">
                Smart Surplus Food Redistribution Platform
              </Badge>
              <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.12]">
                Turn daily surplus food into{' '}
                <span className="text-brand-600">reliable community meals</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                FoodBridge connects verified restaurants, hotels, bakeries, supermarkets,
                and college canteens with NGOs, food banks, and community organizations
                through a secure, PostgreSQL-backed redistribution network.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/register">
                  <Button size="lg">
                    Get started free
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/about">
                  <Button variant="secondary" size="lg">
                    Explore architecture
                  </Button>
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Role-based access control
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Admin-verified partners
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Audit-ready data model
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="overflow-hidden border-slate-200/80 shadow-card-hover">
                <div className="flex items-center justify-between border-b border-surface-border bg-surface-muted px-5 py-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Network Readiness
                  </span>
                  <Badge variant="success" dot>
                    Phase 1 Live
                  </Badge>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex items-start gap-3.5 rounded-xl border border-surface-border bg-surface-muted/60 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                      <Store className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">Food Donors</p>
                        <Badge variant="neutral">5 Types</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Restaurants, hotels, bakeries, supermarkets & college canteens.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 rounded-xl border border-surface-border bg-surface-muted/60 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">Receiver Orgs</p>
                        <Badge variant="neutral">3 Types</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        NGOs, food banks & local community organizations.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-brand-800">
                      <span>PostgreSQL Relational Foundation</span>
                      <span>8 Core Entities</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {['Users', 'Addresses', 'Donations', 'Reservations', 'Pickups', 'Reviews', 'Notifications', 'Reports'].map(
                        (entity) => (
                          <span
                            key={entity}
                            className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-brand-700 ring-1 ring-inset ring-brand-200/70"
                          >
                            {entity}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Platform Foundation
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            Engineered for trust, food safety, and scale
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every layer—from Zod request validation to PostgreSQL constraints—prevents
            invalid states before food reaches your community.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} hover className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {item.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-surface-border bg-surface-muted py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                How it works
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
                Three clear steps to zero surplus waste
              </h2>
            </div>
            <Link to="/register">
              <Button variant="outline" size="sm">
                Register your organization
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((item) => (
              <Card key={item.step} className="p-6">
                <span className="text-xs font-semibold tracking-wider text-brand-600">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-brand-900 px-8 py-14 text-center sm:px-14">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to join the FoodBridge network?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-brand-100/90 sm:text-base">
            Register as a food donor or receiver organization today. Our admin team
            reviews every profile so redistribution stays safe and accountable.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register?role=DONOR">
              <Button size="lg" className="bg-white text-brand-900 hover:bg-brand-50">
                Register as Donor
              </Button>
            </Link>
            <Link to="/register?role=RECEIVER">
              <Button
                variant="outline"
                size="lg"
                className="border-brand-700 text-white hover:bg-brand-800"
              >
                Register as Receiver
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
