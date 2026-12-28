import { Database, Layers, Lock, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const ARCHITECTURE_LAYERS = [
  {
    icon: Layers,
    title: 'Modular Layered Backend',
    description:
      'Strict separation between Routes, Middleware, Zod Validators, HTTP Controllers, Business Services, and Prisma Repositories. Zero database queries live inside controllers.',
  },
  {
    icon: Database,
    title: 'Normalized PostgreSQL Schema',
    description:
      'Eight relational tables with PostgreSQL enums, foreign keys, composite indexes, cascading rules, and CHECK constraints for positive quantities and valid time windows.',
  },
  {
    icon: Lock,
    title: 'JWT + bcrypt Authentication',
    description:
      'Passwords hashed with bcrypt (12 rounds), HS256 JWT sessions supporting both Bearer headers and HttpOnly cookies, and rate-limited authentication endpoints.',
  },
  {
    icon: ShieldCheck,
    title: 'Verification-Gated Workflows',
    description:
      'Admin accounts are never self-assignable. New donor and receiver organizations start as PENDING and must be verified before accessing redistribution features.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <Badge variant="brand" className="mb-4">
          About FoodBridge
        </Badge>
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
          Closing the gap between surplus food and community need
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          FoodBridge is designed from the ground up as a real, production-grade surplus
          food redistribution platform—replacing ad-hoc phone calls and spreadsheets with
          structured data, verified partners, and traceable pickups.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        {ARCHITECTURE_LAYERS.map((layer) => {
          const Icon = layer.icon;
          return (
            <Card key={layer.title} className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                {layer.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {layer.description}
              </p>
            </Card>
          );
        })}
      </div>

      <Card className="mt-12 p-8">
        <h2 className="text-lg font-semibold text-slate-900">Development Roadmap</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
            <Badge variant="success" dot>
              Phase 1 — Current
            </Badge>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Foundation, Schema & Auth
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
              <li>• Complete 8-entity PostgreSQL schema & migrations</li>
              <li>• Registration, login, logout & JWT session management</li>
              <li>• Profile, address & password management</li>
              <li>• Notifications inbox & Admin verification console</li>
            </ul>
          </div>
          <div className="rounded-xl border border-surface-border bg-surface-muted p-5">
            <Badge variant="neutral" dot>
              Phase 2 — Next
            </Badge>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Full Redistribution Lifecycle
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
              <li>• Publish & browse surplus donations with map view</li>
              <li>• Transactional partial/full reservations</li>
              <li>• Pickup scheduling & confirmation codes</li>
              <li>• Analytics dashboards, reviews & safety reports</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
