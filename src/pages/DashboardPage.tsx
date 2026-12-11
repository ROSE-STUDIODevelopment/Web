import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  FileText,
  KeyRound,
  LifeBuoy,
  LogOut,
  PackageCheck,
  Settings,
  Sparkles,
} from 'lucide-react';
import { PayPalSandboxCheckout } from '../components/PayPalSandboxCheckout';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import { buildProductPath, formatPriceUsd, getCategoryMeta } from '../shared/catalog';

type DashboardTab = 'overview' | 'orders' | 'licenses' | 'commissions' | 'tickets' | 'settings';

interface DashboardOrder {
  id: number;
  order_number: string;
  total_cents: number;
  coupon_code?: string;
  discount_cents?: number;
  status: string;
  payment_method: string;
  paypal_order_id: string;
  paypal_capture_id: string;
  created_at: string;
  items: Array<{
    id: number;
    product_id: number;
    product_name: string;
    category: string;
    slug: string;
    price_cents: number;
    quantity: number;
  }>;
}

interface DashboardLicense {
  id: number;
  license_key: string;
  product_id: number;
  product_name: string;
  category: string;
  slug: string;
  version: string;
  bound_target: string;
  active: number;
  created_at: string;
}

interface DashboardCustomOrder {
  id: number;
  request_code: string;
  category: string;
  budget_tier: string;
  timeline: string;
  project_brief: string;
  quoted_cents: number | null;
  status: string;
  admin_notes: string;
  created_at: string;
}

interface DashboardTicket {
  id: number;
  ticket_code: string;
  subject: string;
  category: string;
  order_ref: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface TicketMessage {
  id: number;
  sender_role: string;
  sender_name: string;
  body: string;
  created_at: string;
}

const VALID_DASHBOARD_SECTIONS: DashboardTab[] = ['overview', 'orders', 'licenses', 'commissions', 'tickets', 'settings'];

export function DashboardPage() {
  const { section, ticketId } = useParams<{ section?: string; ticketId?: string }>();
  const tab: DashboardTab = ticketId
    ? 'tickets'
    : VALID_DASHBOARD_SECTIONS.includes(section as DashboardTab)
      ? (section as DashboardTab)
      : 'overview';
  const { token, user, setClientSession, logoutClient } = useAuth();
  const [loading, setLoading] = useState(false);
  const [dashboardLoaded, setDashboardLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [licenses, setLicenses] = useState<DashboardLicense[]>([]);
  const [customOrders, setCustomOrders] = useState<DashboardCustomOrder[]>([]);
  const [tickets, setTickets] = useState<DashboardTicket[]>([]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bindInputs, setBindInputs] = useState<Record<number, string>>({});
  const [payingCustomOrder, setPayingCustomOrder] = useState<DashboardCustomOrder | null>(null);

  // Ticket creation & thread viewing
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('general');
  const [ticketOrderRef, setTicketOrderRef] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<DashboardTicket | null>(null);
  const [ticketMessages, setTicketMessages] = useState<TicketMessage[]>([]);
  const [replyBody, setReplyBody] = useState('');

  // Account settings
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileDiscord, setProfileDiscord] = useState(user?.discordTag || '');
  const [newPassword, setNewPassword] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  usePageSeo({
    title: `${tab === 'overview' ? 'Client Dashboard' : `${tab.charAt(0).toUpperCase() + tab.slice(1)} – Client Dashboard`} | Rose Studio`,
    description: 'Manage Rose Studio orders, license keys, downloads, custom quotes, and support tickets.',
    canonicalPath: ticketId ? `/support/${ticketId}` : tab === 'overview' ? '/dashboard' : `/dashboard/${tab}`,
  });

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not load dashboard.');
      }
      const data = await res.json();
      setOrders(data.orders || []);
      setLicenses(data.licenses || []);
      setCustomOrders(data.customOrders || []);
      setTickets(data.tickets || []);
      setDashboardLoaded(true);

      const nextBinds: Record<number, string> = {};
      for (const lic of data.licenses || []) {
        nextBinds[lic.id] = lic.bound_target || '';
      }
      setBindInputs(nextBinds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      setDashboardLoaded(false);
      loadDashboard();
    }
  }, [token, loadDashboard]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfileDiscord(user.discordTag || '');
    }
  }, [user]);

  const handleCopyKey = (key: string) => {
    navigator.clipboard?.writeText(key).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleBindTarget = async (licenseId: number) => {
    if (!token) return;
    const target = bindInputs[licenseId] ?? '';
    const res = await fetch(`/api/licenses/${licenseId}/bind`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ boundTarget: target }),
    });
    if (res.ok) {
      loadDashboard();
    }
  };

  const handleDownloadLicenseAsset = async (lic: DashboardLicense) => {
    if (!token) return;
    const res = await fetch(`/api/licenses/${lic.id}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      }
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lic.slug || 'rose-studio'}-package.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subject: ticketSubject,
        category: ticketCategory,
        orderRef: ticketOrderRef,
        message: ticketMessage,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not create ticket.');
      return;
    }
    setTicketSubject('');
    setTicketOrderRef('');
    setTicketMessage('');
    loadDashboard();
  };

  const openTicketThread = useCallback(async (ticket: DashboardTicket) => {
    if (!token) return;
    setSelectedTicket(ticket);
    setTicketMessages([]);
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Could not load ticket.');
      return;
    }
    const data = await res.json();
    setTicketMessages(data.messages || []);
  }, [token]);

  useEffect(() => {
    if (!ticketId) {
      setSelectedTicket(null);
      setTicketMessages([]);
      return;
    }
    if (!token || !dashboardLoaded) return;

    const ticket = tickets.find(
      (item) => String(item.id) === ticketId || item.ticket_code === ticketId,
    );
    if (!ticket) {
      setSelectedTicket(null);
      setTicketMessages([]);
      setError('Support ticket not found.');
      return;
    }

    setError(null);
    void openTicketThread(ticket);
  }, [dashboardLoaded, openTicketThread, ticketId, tickets, token]);

  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedTicket || !replyBody.trim()) return;
    const res = await fetch(`/api/tickets/${selectedTicket.id}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ body: replyBody }),
    });
    if (res.ok) {
      setReplyBody('');
      openTicketThread(selectedTicket);
      loadDashboard();
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) return;
    setProfileFeedback(null);
    const res = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: profileName,
        discordTag: profileDiscord,
        newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setProfileFeedback(data.error || 'Failed to update profile.');
      return;
    }
    setClientSession(data.token || token, { ...user, name: profileName, discordTag: profileDiscord });
    setNewPassword('');
    setProfileFeedback('Account settings saved.');
  };

  if (!token || !user) {
    return (
      <div className="relative overflow-hidden py-20 px-4 sm:px-6">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/src/assets/images/bg_crimson_silk_abstract_1795810769809.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/70 via-[#09090B]/60 to-[#09090B]" />
        </div>
        <div className="relative max-w-xl mx-auto text-center space-y-5">
          <div className="rounded-xl border border-white/[0.08] bg-[#121217]/90 backdrop-blur-md p-8 sm:p-10 space-y-4">
            <h1 className="text-2xl font-display font-bold text-white">Client Dashboard</h1>
            <p className="text-sm text-zinc-300">
              Sign in to access your Rose Studio orders, PayPal Sandbox invoices, license keys, downloads, and support tickets.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link
                to="/login"
                className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalSpentCents = orders
    .filter((o) => o.status === 'completed' || o.status === 'paid')
    .reduce((sum, o) => sum + o.total_cents, 0);

  const navItems: Array<{ id: DashboardTab; path: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', path: '/dashboard', label: 'Overview', icon: Sparkles },
    { id: 'orders', path: '/dashboard/orders', label: 'Orders & Invoices', icon: PackageCheck },
    { id: 'licenses', path: '/dashboard/licenses', label: 'Licenses & Downloads', icon: KeyRound },
    { id: 'commissions', path: '/dashboard/commissions', label: 'Custom Orders', icon: FileText },
    { id: 'tickets', path: '/dashboard/tickets', label: 'Support Tickets', icon: LifeBuoy },
    { id: 'settings', path: '/dashboard/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-64 shrink-0 rounded-xl border border-white/[0.08] bg-[#121217] p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-white/[0.08]">
            <p className="text-xs text-zinc-400">Signed in as</p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">{user.name}</p>
            <p className="text-xs text-zinc-500 truncate">{user.email}</p>
          </div>

          <nav aria-label="Dashboard sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.id === 'overview'}
                  className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={logoutClient}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.04] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 w-full space-y-6">
          {error && (
            <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-400">Client Portal / Overview</p>
                  <h1 className="text-2xl font-display font-bold text-white mt-0.5">
                    Welcome back, {user.name}
                  </h1>
                </div>
                <Link
                  to="/custom-orders"
                  className="btn-crimson inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg whitespace-nowrap shrink-0"
                >
                  New Custom Order
                </Link>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                  <p className="text-xs text-zinc-400">Orders</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                    {orders.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                  <p className="text-xs text-zinc-400">Active Licenses</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                    {licenses.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                  <p className="text-xs text-zinc-400">Custom Requests</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                    {customOrders.length}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                  <p className="text-xs text-zinc-400">Total Spent</p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                    {formatPriceUsd(totalSpentCents)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-display font-semibold text-white">Recent Orders</h2>
                  <Link
                    to="/dashboard/orders"
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    View all →
                  </Link>
                </div>
                {loading ? (
                  <div className="h-24 rounded-lg bg-[#09090B] animate-pulse" />
                ) : orders.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    No completed or pending orders yet. Browse the catalog or submit a custom commission to get started.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <p className="font-mono text-white font-medium">{o.order_number}</p>
                          <p className="text-xs text-zinc-400">{o.created_at}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-white tabular-nums">{formatPriceUsd(o.total_cents)}</p>
                          <p className="text-xs text-zinc-400 capitalize">{o.status.replace('_', ' ')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
              <h1 className="text-xl font-display font-semibold text-white">Orders & PayPal Invoices</h1>
              {orders.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-zinc-400">You have not placed any orders yet.</p>
                  <Link
                    to="/products"
                    className="btn-crimson inline-flex px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
                  >
                    Explore Products
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.08] text-xs text-zinc-400">
                      <tr>
                        <th className="py-3 pr-4 font-medium">Order</th>
                        <th className="py-3 pr-4 font-medium">Items</th>
                        <th className="py-3 pr-4 font-medium">Status</th>
                        <th className="py-3 pr-4 font-medium">PayPal Ref</th>
                        <th className="py-3 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {orders.map((order) => (
                        <tr key={order.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 pr-4 font-mono text-xs text-white whitespace-nowrap">
                            {order.order_number}
                          </td>
                          <td className="py-3.5 pr-4 text-zinc-300">
                            {order.items.length > 0
                              ? order.items.map((i) => `${i.product_name} ×${i.quantity}`).join(', ')
                              : 'Custom Commission Invoice'}
                          </td>
                          <td className="py-3.5 pr-4 text-xs capitalize text-zinc-300">
                            {order.status.replace('_', ' ')}
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-xs text-zinc-400">
                            {order.paypal_capture_id || order.paypal_order_id || '—'}
                          </td>
                          <td className="py-3.5 text-right font-mono text-white tabular-nums">
                            <div>{formatPriceUsd(order.total_cents)}</div>
                            {order.coupon_code && (order.discount_cents ?? 0) > 0 && (
                              <div className="text-[11px] text-emerald-400">
                                {order.coupon_code} (-{formatPriceUsd(order.discount_cents ?? 0)})
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'licenses' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
                <h1 className="text-xl font-display font-semibold text-white">Licenses & Downloads</h1>
                {licenses.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    License keys and downloadable assets appear automatically after completing a product order.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {licenses.map((lic) => {
                      const catMeta = getCategoryMeta(lic.category);
                      return (
                        <div
                          key={lic.id}
                          className="rounded-lg border border-white/[0.08] bg-[#09090B] p-5 space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <p className="text-xs text-zinc-400">
                                {catMeta?.label ?? lic.category} · v{lic.version || '1.0.0'}
                              </p>
                              <Link
                                to={buildProductPath(lic.category, lic.slug)}
                                className="text-base font-display font-semibold text-white hover:text-red-400"
                              >
                                {lic.product_name}
                              </Link>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDownloadLicenseAsset(lic)}
                              className="btn-crimson inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer self-start sm:self-auto"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download Asset</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                            <div>
                              <p className="text-xs text-zinc-400 mb-1.5">License Key</p>
                              <div className="flex items-center gap-2">
                                <code className="flex-1 px-3 py-2 rounded-lg bg-[#121217] border border-white/[0.08] font-mono text-xs text-red-300 select-all">
                                  {lic.license_key}
                                </code>
                                <button
                                  type="button"
                                  aria-label={`Copy license key ${lic.license_key}`}
                                  onClick={() => handleCopyKey(lic.license_key)}
                                  className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                                >
                                  {copiedKey === lic.license_key ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label htmlFor={`bind-${lic.id}`} className="block text-xs text-zinc-400 mb-1.5">
                                Server IP / Panel Domain Binding
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  id={`bind-${lic.id}`}
                                  type="text"
                                  value={bindInputs[lic.id] ?? ''}
                                  onChange={(e) =>
                                    setBindInputs((prev) => ({ ...prev, [lic.id]: e.target.value }))
                                  }
                                  placeholder="play.example.net or panel.example.com"
                                  className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#121217] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleBindTarget(lic.id)}
                                  className="px-3 py-2 text-xs font-medium border border-white/10 hover:bg-white/5 text-white rounded-lg cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'commissions' && (
            <div className="space-y-6">
              {payingCustomOrder && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-display font-semibold text-white">
                      Pay Commission Quote ({payingCustomOrder.request_code})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setPayingCustomOrder(null)}
                      className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Close Payment
                    </button>
                  </div>
                  <PayPalSandboxCheckout
                    customOrderId={payingCustomOrder.id}
                    totalCents={payingCustomOrder.quoted_cents ?? 0}
                    summaryLabel={`Custom Commission ${payingCustomOrder.request_code}`}
                    onSuccess={() => {
                      setPayingCustomOrder(null);
                      loadDashboard();
                    }}
                  />
                </div>
              )}

              <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h1 className="text-xl font-display font-semibold text-white">Custom Commission Requests</h1>
                  <Link
                    to="/custom-orders"
                    className="btn-crimson px-3.5 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
                  >
                    New Request
                  </Link>
                </div>

                {customOrders.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    No custom build briefs submitted under {user.email} yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {customOrders.map((co) => {
                      const catMeta = getCategoryMeta(co.category);
                      return (
                        <div
                          key={co.id}
                          className="rounded-lg border border-white/[0.08] bg-[#09090B] p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-mono text-xs text-red-400">
                                {co.request_code} · {catMeta?.label ?? co.category} · {co.timeline}
                              </p>
                              <p className="text-xs text-zinc-400 mt-0.5 capitalize">
                                Status: {co.status.replace('_', ' ')} · Budget: {co.budget_tier}
                              </p>
                            </div>
                            {co.quoted_cents && co.status === 'quoted' && (
                              <button
                                type="button"
                                onClick={() => setPayingCustomOrder(co)}
                                className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                              >
                                Pay Quote ({formatPriceUsd(co.quoted_cents)})
                              </button>
                            )}
                            {co.quoted_cents && co.status !== 'quoted' && (
                              <span className="font-mono text-sm font-semibold text-white tabular-nums">
                                Quote: {formatPriceUsd(co.quoted_cents)}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-zinc-300 leading-relaxed">{co.project_brief}</p>
                          {co.admin_notes && (
                            <div className="pt-2 border-t border-white/[0.06] text-xs text-zinc-400">
                              <span className="text-zinc-200 font-medium">Engineer Note: </span>
                              {co.admin_notes}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'tickets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
                <h2 className="text-lg font-display font-semibold text-white">Open Support Ticket</h2>
                <form onSubmit={handleCreateTicket} className="space-y-4">
                  <div>
                    <label htmlFor="tkt-subject" className="block text-xs font-medium text-zinc-300 mb-1">
                      Subject
                    </label>
                    <input
                      id="tkt-subject"
                      type="text"
                      required
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="Plugin configuration assistance"
                      className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="tkt-cat" className="block text-xs font-medium text-zinc-300 mb-1">
                        Department
                      </label>
                      <select
                        id="tkt-cat"
                        value={ticketCategory}
                        onChange={(e) => setTicketCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                      >
                        <option value="general">Technical Support</option>
                        <option value="billing">Billing & PayPal</option>
                        <option value="licensing">License Reset</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="tkt-ref" className="block text-xs font-medium text-zinc-300 mb-1">
                        Order Ref (optional)
                      </label>
                      <input
                        id="tkt-ref"
                        type="text"
                        value={ticketOrderRef}
                        onChange={(e) => setTicketOrderRef(e.target.value)}
                        placeholder="RS-..."
                        className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="tkt-msg" className="block text-xs font-medium text-zinc-300 mb-1">
                      Message
                    </label>
                    <textarea
                      id="tkt-msg"
                      rows={4}
                      required
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Describe your question or server logs..."
                      className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-crimson w-full py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                  >
                    Create Ticket
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
                <h2 className="text-lg font-display font-semibold text-white">Your Tickets</h2>
                {tickets.length === 0 ? (
                  <p className="text-sm text-zinc-400">No support tickets opened yet.</p>
                ) : (
                  <div className="space-y-3">
                    {tickets.map((t) => (
                      <Link
                        key={t.id}
                        to={`/support/${encodeURIComponent(t.ticket_code)}`}
                        className={`block w-full text-left rounded-lg border p-4 transition-colors cursor-pointer ${
                          selectedTicket?.id === t.id
                            ? 'border-red-500/50 bg-[#09090B]'
                            : 'border-white/[0.08] bg-[#09090B]/60 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-red-400">{t.ticket_code}</span>
                          <span className="text-xs text-zinc-400 capitalize">{t.status}</span>
                        </div>
                        <p className="text-sm font-medium text-white mt-1">{t.subject}</p>
                      </Link>
                    ))}
                  </div>
                )}

                {selectedTicket && (
                  <div className="pt-4 border-t border-white/[0.08] space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          {selectedTicket.ticket_code}: {selectedTicket.subject}
                        </h3>
                        <Link to="/dashboard/tickets" className="mt-1 inline-block text-xs text-zinc-400 hover:text-white">
                          Back to all tickets
                        </Link>
                      </div>
                      <span className="text-xs text-zinc-400 capitalize">{selectedTicket.status}</span>
                    </div>
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {ticketMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-lg p-3 text-sm border ${
                            msg.sender_role === 'admin'
                              ? 'border-red-500/25 bg-red-950/15'
                              : 'border-white/[0.06] bg-[#09090B]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                            <span className="font-medium text-zinc-200">{msg.sender_name}</span>
                            <span className="font-mono">{msg.created_at}</span>
                          </div>
                          <p className="text-zinc-300 whitespace-pre-line">{msg.body}</p>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleReplyTicket} className="flex gap-2">
                      <input
                        type="text"
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder="Write a reply..."
                        className="flex-1 px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                      />
                      <button
                        type="submit"
                        className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 max-w-xl space-y-5">
              <h1 className="text-xl font-display font-semibold text-white">Account Settings</h1>
              {profileFeedback && (
                <div className="rounded-lg border border-white/15 bg-[#09090B] px-4 py-2.5 text-sm text-zinc-200">
                  {profileFeedback}
                </div>
              )}
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-zinc-300 mb-1">
                    Display Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label htmlFor="prof-discord" className="block text-xs font-medium text-zinc-300 mb-1">
                    Discord Tag
                  </label>
                  <input
                    id="prof-discord"
                    type="text"
                    value={profileDiscord}
                    onChange={(e) => setProfileDiscord(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label htmlFor="prof-pass" className="block text-xs font-medium text-zinc-300 mb-1">
                    New Password (leave blank to keep current)
                  </label>
                  <input
                    id="prof-pass"
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-crimson px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                >
                  Save Changes
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
