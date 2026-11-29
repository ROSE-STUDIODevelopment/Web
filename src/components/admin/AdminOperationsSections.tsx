import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Download,
  KeyRound,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatPriceUsd, getCategoryMeta, PRODUCT_CATEGORIES, type Product } from '../../shared/catalog';
import type {
  AdminClientRow,
  AdminLicenseRow,
  AdminOrderRow,
  AdminOverviewStats,
  AdminTicketRow,
} from './types';

export function AdminOverviewSection({
  stats,
  products,
  orders,
  tickets,
}: {
  stats: AdminOverviewStats;
  products: Product[];
  orders: AdminOrderRow[];
  tickets: AdminTicketRow[];
}) {
  const kpis = [
    { label: 'Total Revenue', value: formatPriceUsd(stats.totalRevenueCents), to: '/admin/orders' },
    { label: 'Paid Orders', value: `${stats.completedOrdersCount} / ${stats.totalOrdersCount}`, to: '/admin/orders' },
    { label: 'Published Catalog', value: `${stats.publishedProductsCount} / ${stats.totalProductsCount}`, to: '/admin/products' },
    { label: 'Active Licenses', value: String(stats.activeLicensesCount), to: '/admin/licenses' },
    { label: 'Pending Quotes', value: String(stats.pendingQuotesCount), to: '/admin/commissions' },
    { label: 'Open Tickets', value: String(stats.openTicketsCount), to: '/admin/tickets' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="rounded-xl border border-white/[0.08] bg-[#121217] p-5 hover:border-red-500/40 transition-colors"
          >
            <p className="text-xs text-zinc-400">{kpi.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">{kpi.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-semibold text-white">Catalog by Category</h2>
            <Link to="/admin/products" className="text-xs text-red-400 hover:text-red-300">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {PRODUCT_CATEGORIES.map((cat) => {
              const count = products.filter((p) => p.category === cat.slug).length;
              return (
                <div key={cat.slug} className="flex items-center justify-between text-sm py-1.5 border-b border-white/[0.05] last:border-0">
                  <span className="text-zinc-300">{cat.label}</span>
                  <span className="font-mono text-xs text-white tabular-nums">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-white">Recent Orders</h2>
              <Link to="/admin/orders" className="text-xs text-red-400 hover:text-red-300">
                View all →
              </Link>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-zinc-400">No client orders placed yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {orders.slice(0, 4).map((o) => (
                  <div key={o.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-mono text-xs text-white">{o.order_number}</p>
                      <p className="text-xs text-zinc-400">{o.client_email || 'Client'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs text-white tabular-nums">{formatPriceUsd(o.total_cents)}</p>
                      <p className="text-[11px] text-zinc-400 capitalize">{o.status.replace('_', ' ')}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-white">Latest Support Tickets</h2>
              <Link to="/admin/tickets" className="text-xs text-red-400 hover:text-red-300">
                Open queue →
              </Link>
            </div>
            {tickets.length === 0 ? (
              <p className="text-sm text-zinc-400">No support tickets logged.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {tickets.slice(0, 4).map((t) => (
                  <div key={t.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-red-400">{t.ticket_code}</p>
                      <p className="text-xs text-white truncate">{t.subject}</p>
                    </div>
                    <span className="text-xs text-zinc-400 capitalize shrink-0">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminOrdersSection({
  adminToken,
  orders,
  onRefresh,
  setFeedback,
}: {
  adminToken: string;
  orders: AdminOrderRow[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  const filtered = orders.filter((o) => {
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      (o.client_email || '').toLowerCase().includes(q) ||
      (o.paypal_capture_id || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(`Updated order status to "${status}".`);
      onRefresh();
    }
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = ['Order Number', 'Client Email', 'Status', 'Coupon', 'Discount USD', 'Total USD', 'PayPal Ref', 'Date'];
    const rows = filtered.map((o) => [
      o.order_number,
      o.client_email || '',
      o.status,
      o.coupon_code || '',
      ((o.discount_cents ?? 0) / 100).toFixed(2),
      (o.total_cents / 100).toFixed(2),
      o.paypal_capture_id || o.paypal_order_id || '',
      o.created_at,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rose-studio-orders.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-display font-semibold text-white">Client Orders ({filtered.length})</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order or email..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-zinc-400">No orders match the current view.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] text-xs text-zinc-400">
              <tr>
                <th className="py-3 pr-3 font-medium">Order</th>
                <th className="py-3 pr-3 font-medium">Client</th>
                <th className="py-3 pr-3 font-medium">PayPal / Gateway</th>
                <th className="py-3 pr-3 font-medium">Total</th>
                <th className="py-3 pr-3 font-medium">Status</th>
                <th className="py-3 text-right font-medium">Items</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((o) => {
                const isExpanded = expandedOrderId === o.id;
                return (
                  <React.Fragment key={o.id}>
                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-mono text-xs text-white whitespace-nowrap">{o.order_number}</td>
                      <td className="py-3 pr-3 text-zinc-300">
                        <div>{o.client_name || 'Client'}</div>
                        <div className="text-xs text-zinc-500">{o.client_email}</div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-zinc-400">
                        <div>{o.paypal_capture_id || o.paypal_order_id || 'Pending'}</div>
                        <div className="text-[11px] text-zinc-500">{o.payment_method}</div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-white tabular-nums">
                        <div>{formatPriceUsd(o.total_cents)}</div>
                        {o.coupon_code && (o.discount_cents ?? 0) > 0 && (
                          <div className="text-[11px] text-emerald-400">
                            {o.coupon_code} (-{formatPriceUsd(o.discount_cents ?? 0)})
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          aria-label={`Status for ${o.order_number}`}
                          value={o.status}
                          onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(isExpanded ? null : o.id)}
                          className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer"
                        >
                          <span>{o.items?.length || 0}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-[#09090B]/70">
                        <td colSpan={6} className="px-4 py-3 text-xs text-zinc-300">
                          {o.items && o.items.length > 0 ? (
                            <div className="space-y-1">
                              {o.items.map((item) => (
                                <div key={item.id} className="flex justify-between">
                                  <span>
                                    {item.product_name} ({getCategoryMeta(item.category)?.shortLabel ?? item.category}) ×{item.quantity}
                                  </span>
                                  <span className="font-mono tabular-nums">
                                    {formatPriceUsd(item.price_cents * item.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span>Custom Commission Payment ({o.created_at})</span>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminLicensesSection({
  adminToken,
  licenses,
  clients,
  products,
  onRefresh,
  setFeedback,
  setError,
}: {
  adminToken: string;
  licenses: AdminLicenseRow[];
  clients: AdminClientRow[];
  products: Product[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [boundTarget, setBoundTarget] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const handleGrantLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/admin/licenses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        userId: Number(selectedUserId),
        productId: Number(selectedProductId),
        boundTarget,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not issue manual license.');
      return;
    }
    setFeedback(`Issued manual license ${data.licenseKey}`);
    setBoundTarget('');
    onRefresh();
  };

  const handlePatchLicense = async (id: number, body: { active?: boolean; resetBinding?: boolean }) => {
    const res = await fetch(`/api/admin/licenses/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setFeedback(body.resetBinding ? 'Cleared license IP/domain binding.' : 'Updated license status.');
      onRefresh();
    }
  };

  const handleDeleteLicense = async (id: number) => {
    const res = await fetch(`/api/admin/licenses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback('Deleted license key.');
      onRefresh();
    }
  };

  const filtered = licenses.filter((l) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      l.license_key.toLowerCase().includes(q) ||
      (l.client_email || '').toLowerCase().includes(q) ||
      l.product_name.toLowerCase().includes(q) ||
      (l.bound_target || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleGrantLicense}
        className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-red-500" />
          <h2 className="text-base font-display font-semibold text-white">Issue Manual License Grant</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="lic-user" className="block text-xs text-zinc-400 mb-1">
              Client Account
            </label>
            <select
              id="lic-user"
              required
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            >
              <option value="">Select client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lic-prod" className="block text-xs text-zinc-400 mb-1">
              Product
            </label>
            <select
              id="lic-prod"
              required
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lic-bind" className="block text-xs text-zinc-400 mb-1">
              Initial IP / Domain (optional)
            </label>
            <input
              id="lic-bind"
              type="text"
              value={boundTarget}
              onChange={(e) => setBoundTarget(e.target.value)}
              placeholder="play.example.net"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <button
            type="submit"
            disabled={clients.length === 0 || products.length === 0}
            className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg cursor-pointer"
          >
            Generate License Key
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-display font-semibold text-white">License Vault ({filtered.length})</h2>
          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search key, client, IP..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-zinc-400">No licenses issued yet.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((lic) => (
              <div
                key={lic.id}
                className="rounded-lg border border-white/[0.08] bg-[#09090B] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <code className="font-mono text-xs text-red-300">{lic.license_key}</code>
                    <span className={`text-xs ${lic.active ? 'text-emerald-400' : 'text-red-400'}`}>
                      {lic.active ? 'Active' : 'Revoked'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-white">
                    {lic.product_name} · <span className="text-zinc-400 font-normal">{lic.client_email || 'Client'}</span>
                  </p>
                  <p className="text-xs text-zinc-500 font-mono">
                    Bound Target: {lic.bound_target || 'Unbound'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePatchLicense(lic.id, { resetBinding: true })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-white/10 text-zinc-300 hover:text-white rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Binding</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePatchLicense(lic.id, { active: !lic.active })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-white/10 text-zinc-300 hover:text-white rounded-lg cursor-pointer"
                  >
                    {lic.active ? (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        <span>Revoke</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Reactivate</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete license ${lic.license_key}`}
                    onClick={() => handleDeleteLicense(lic.id)}
                    className="p-1.5 border border-white/10 text-zinc-400 hover:text-red-400 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminClientsSection({
  adminToken,
  clients,
  onRefresh,
  setFeedback,
  setError,
}: {
  adminToken: string;
  clients: AdminClientRow[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingClient, setEditingClient] = useState<AdminClientRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editDiscord, setEditDiscord] = useState('');
  const [editPassword, setEditPassword] = useState('');

  const startEdit = (client: AdminClientRow) => {
    setEditingClient(client);
    setEditName(client.name);
    setEditDiscord(client.discord_tag || '');
    setEditPassword('');
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setError(null);
    const res = await fetch(`/api/admin/clients/${editingClient.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: editName,
        discordTag: editDiscord,
        newPassword: editPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update client.');
      return;
    }
    setFeedback(`Updated client profile for ${editingClient.email}.`);
    setEditingClient(null);
    onRefresh();
  };

  const filtered = clients.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.discord_tag || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {editingClient && (
        <form
          onSubmit={handleSaveClient}
          className="rounded-xl border border-red-500/35 bg-[#121217] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-semibold text-white">
              Edit Client: {editingClient.email}
            </h3>
            <button
              type="button"
              onClick={() => setEditingClient(null)}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Discord Tag</label>
              <input
                type="text"
                value={editDiscord}
                onChange={(e) => setEditDiscord(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Reset Password (optional)</label>
              <input
                type="password"
                minLength={8}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Min 8 chars to reset"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
          >
            Save Client Changes
          </button>
        </form>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-display font-semibold text-white">Client Directory ({filtered.length})</h2>
          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, Discord..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-zinc-400">No client accounts registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-zinc-400">
                <tr>
                  <th className="py-3 pr-4 font-medium">Client</th>
                  <th className="py-3 pr-4 font-medium">Discord</th>
                  <th className="py-3 pr-4 font-medium">Orders</th>
                  <th className="py-3 pr-4 font-medium">Active Licenses</th>
                  <th className="py-3 pr-4 font-medium">Total Spent</th>
                  <th className="py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((client) => (
                  <tr key={client.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4">
                      <div className="text-white font-medium">{client.name}</div>
                      <div className="text-xs text-zinc-500">{client.email}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-300">{client.discord_tag || '—'}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-white tabular-nums">{client.order_count}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-white tabular-nums">{client.license_count}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-white tabular-nums">
                      {formatPriceUsd(client.total_spent_cents)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Edit client ${client.email}`}
                        onClick={() => startEdit(client)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-white/10 text-zinc-300 hover:text-white rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
