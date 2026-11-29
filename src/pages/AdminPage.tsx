import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import {
  Database,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Package,
  PackageCheck,
  Settings,
  Tag,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import type { Product } from '../shared/catalog';
import { AdminCatalogSection } from '../components/admin/AdminCatalogSection';
import {
  AdminClientsSection,
  AdminLicensesSection,
  AdminOrdersSection,
  AdminOverviewSection,
} from '../components/admin/AdminOperationsSections';
import {
  AdminCommissionsSection,
  AdminCouponsSection,
  AdminIntegrationsSection,
  AdminSettingsSection,
  AdminTicketsSection,
} from '../components/admin/AdminSupportAndCloudSections';
import type {
  AdminClientRow,
  AdminCouponRow,
  AdminCustomOrderRow,
  AdminLicenseRow,
  AdminOrderRow,
  AdminOverviewStats,
  AdminSection,
  AdminTicketRow,
} from '../components/admin/types';

const VALID_SECTIONS: AdminSection[] = [
  'overview',
  'products',
  'orders',
  'licenses',
  'clients',
  'commissions',
  'tickets',
  'coupons',
  'integrations',
  'settings',
];

const EMPTY_STATS: AdminOverviewStats = {
  totalRevenueCents: 0,
  completedOrdersCount: 0,
  totalOrdersCount: 0,
  publishedProductsCount: 0,
  totalProductsCount: 0,
  activeLicensesCount: 0,
  openTicketsCount: 0,
  pendingQuotesCount: 0,
  totalClientsCount: 0,
};

export function AdminPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection: AdminSection = VALID_SECTIONS.includes(section as AdminSection)
    ? (section as AdminSection)
    : 'overview';

  const { adminToken, adminUser, setAdminSession, logoutAdmin } = useAuth();

  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState<boolean | null>(null);
  const [envOverrideActive, setEnvOverrideActive] = useState(false);
  const [setupEmail, setSetupEmail] = useState('minedimenetwork@gmail.com');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [licenses, setLicenses] = useState<AdminLicenseRow[]>([]);
  const [clients, setClients] = useState<AdminClientRow[]>([]);
  const [customOrders, setCustomOrders] = useState<AdminCustomOrderRow[]>([]);
  const [tickets, setTickets] = useState<AdminTicketRow[]>([]);
  const [coupons, setCoupons] = useState<AdminCouponRow[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<AdminOverviewStats>(EMPTY_STATS);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sectionLabels: Record<AdminSection, string> = {
    overview: 'Operations Overview',
    products: 'Catalog & Products',
    orders: 'Client Orders',
    licenses: 'License Vault',
    clients: 'Client Directory',
    commissions: 'Custom Commissions',
    tickets: 'Support Desk',
    coupons: 'Promo Codes',
    integrations: 'Database & Cloud Switcher',
    settings: 'Studio Settings',
  };

  usePageSeo({
    title: `${sectionLabels[activeSection]} – Admin Console | Rose Studio`,
    description: 'Rose Studio administrative catalog, license, order, coupon, and cloud portability console.',
    canonicalPath: activeSection === 'overview' ? '/admin' : `/admin/${activeSection}`,
  });

  useEffect(() => {
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data) => {
        setNeedsFirstRunSetup(Boolean(data.needsFirstRunSetup));
        setEnvOverrideActive(Boolean(data.envOverrideActive));
      })
      .catch(() => setNeedsFirstRunSetup(false));
  }, []);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setProducts(data.products || []);
      setOrders(data.orders || []);
      setLicenses(data.licenses || []);
      setClients(data.clients || []);
      setCustomOrders(data.customOrders || []);
      setTickets(data.tickets || []);
      setCoupons(data.coupons || []);
      setSettings(data.settings || {});
      setStats(data.stats || EMPTY_STATS);
    } catch {
      // Ignore transient error
    }
  }, [adminToken]);

  useEffect(() => {
    if (adminToken) {
      loadOverview();
    }
  }, [adminToken, loadOverview]);

  useEffect(() => {
    setFeedback(null);
    setError(null);
  }, [activeSection]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = needsFirstRunSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const body = needsFirstRunSetup
        ? { email: setupEmail, passcode: passcodeInput }
        : { passcode: passcodeInput };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Admin authentication failed.');
        return;
      }
      setNeedsFirstRunSetup(false);
      setPasscodeInput('');
      setAdminSession(data.token, data.admin);
    } catch {
      setAuthError('Network error authenticating admin.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!adminToken || !adminUser) {
    return (
      <div className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/src/assets/images/bg_datacenter_crimson_1795810770276.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/70 via-[#09090B]/65 to-[#09090B]" />
        </div>
        <div className="relative max-w-md mx-auto">
          <div className="rounded-xl border border-white/[0.08] bg-[#121217]/90 backdrop-blur-md p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-red-400">Rose Studio Administration</p>
              <h1 className="text-2xl font-display font-bold text-white">
                {needsFirstRunSetup === null
                  ? 'Checking Admin Access...'
                  : needsFirstRunSetup
                  ? 'Claim Studio Admin Access'
                  : 'Admin Sign In'}
              </h1>
              <p className="text-sm text-zinc-300">
                {needsFirstRunSetup === null
                  ? 'Verifying studio admin configuration...'
                  : needsFirstRunSetup
                  ? 'First-run setup: choose your admin password to unlock product publishing, license keys, promo codes, and database settings.'
                  : 'Enter your studio admin password to access the Rose Studio Console.'}
              </p>
            </div>

            {authError && (
              <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
                {authError}
              </div>
            )}

            <form onSubmit={handleAdminAuth} className="space-y-4">
              {needsFirstRunSetup && (
                <div>
                  <label htmlFor="adm-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Admin Email
                  </label>
                  <input
                    id="adm-email"
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              )}

              <div>
                <label htmlFor="adm-pass" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Admin Password
                </label>
                <input
                  id="adm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading || needsFirstRunSetup === null}
                className="btn-crimson w-full py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
              >
                {authLoading
                  ? 'Verifying...'
                  : needsFirstRunSetup
                  ? 'Initialize Admin Account'
                  : 'Unlock Admin Console'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminSection;
    path: string;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', path: '/admin', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', path: '/admin/products', label: 'Catalog', count: products.length, icon: Package },
    { id: 'orders', path: '/admin/orders', label: 'Orders', count: orders.length, icon: PackageCheck },
    { id: 'licenses', path: '/admin/licenses', label: 'Licenses', count: licenses.length, icon: KeyRound },
    { id: 'clients', path: '/admin/clients', label: 'Clients', count: clients.length, icon: Users },
    { id: 'commissions', path: '/admin/commissions', label: 'Commissions', count: customOrders.length, icon: FileText },
    { id: 'tickets', path: '/admin/tickets', label: 'Support Desk', count: tickets.length, icon: LifeBuoy },
    { id: 'coupons', path: '/admin/coupons', label: 'Promo Codes', count: coupons.length, icon: Tag },
    { id: 'integrations', path: '/admin/integrations', label: 'DB & Cloud', icon: Database },
    { id: 'settings', path: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-64 shrink-0 rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-white/[0.08]">
            <p className="text-xs font-medium text-red-400">Rose Studio Console</p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">{adminUser.name}</p>
            <p className="text-xs text-zinc-500 truncate">{adminUser.email}</p>
          </div>

          <nav aria-label="Admin sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.id === 'overview'}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-red-100' : 'text-zinc-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-white/[0.08] space-y-1">
            <Link
              to="/products"
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.04]"
            >
              <span>View Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={logoutAdmin}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.04] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock Console</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div>
              <p className="text-xs text-zinc-400">Admin / {sectionLabels[activeSection]}</p>
              <h1 className="text-2xl font-display font-bold text-white mt-0.5">
                {sectionLabels[activeSection]}
              </h1>
            </div>
            {activeSection !== 'products' && (
              <Link
                to="/admin/products"
                className="btn-crimson inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                + New Product
              </Link>
            )}
          </div>

          {feedback && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-200">
              {feedback}
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {activeSection === 'overview' && (
            <AdminOverviewSection stats={stats} products={products} orders={orders} tickets={tickets} />
          )}

          {activeSection === 'products' && (
            <AdminCatalogSection
              adminToken={adminToken}
              products={products}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'orders' && (
            <AdminOrdersSection
              adminToken={adminToken}
              orders={orders}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
            />
          )}

          {activeSection === 'licenses' && (
            <AdminLicensesSection
              adminToken={adminToken}
              licenses={licenses}
              clients={clients}
              products={products}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'clients' && (
            <AdminClientsSection
              adminToken={adminToken}
              clients={clients}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'commissions' && (
            <AdminCommissionsSection
              adminToken={adminToken}
              customOrders={customOrders}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'tickets' && (
            <AdminTicketsSection
              adminToken={adminToken}
              tickets={tickets}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
            />
          )}

          {activeSection === 'coupons' && (
            <AdminCouponsSection
              adminToken={adminToken}
              coupons={coupons}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'integrations' && (
            <AdminIntegrationsSection
              adminToken={adminToken}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}

          {activeSection === 'settings' && (
            <AdminSettingsSection
              adminToken={adminToken}
              settings={settings}
              envOverrideActive={envOverrideActive}
              onRefresh={loadOverview}
              setFeedback={setFeedback}
              setError={setError}
            />
          )}
        </div>
      </div>
    </div>
  );
}
