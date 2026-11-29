import React, { useCallback, useEffect, useState } from 'react';
import { Cloud, Database, Download, ExternalLink, RefreshCw, Tag, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AdminCouponRow,
  AdminCustomOrderRow,
  AdminTicketRow,
  StorageOverview,
} from './types';

export function AdminCommissionsSection({
  adminToken,
  customOrders,
  onRefresh,
  setFeedback,
  setError,
}: {
  adminToken: string;
  customOrders: AdminCustomOrderRow[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [quoteInputs, setQuoteInputs] = useState<Record<number, { usd: string; status: string; notes: string }>>({});

  useEffect(() => {
    const next: Record<number, { usd: string; status: string; notes: string }> = {};
    for (const co of customOrders) {
      next[co.id] = {
        usd: co.quoted_cents ? (co.quoted_cents / 100).toFixed(2) : '',
        status: co.status,
        notes: co.admin_notes || '',
      };
    }
    setQuoteInputs(next);
  }, [customOrders]);

  const handleSaveCustomOrder = async (coId: number) => {
    const draft = quoteInputs[coId];
    if (!draft) return;
    setError(null);
    const res = await fetch(`/api/admin/custom-orders/${coId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        quotedUsd: draft.usd,
        status: draft.status,
        adminNotes: draft.notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update commission.');
      return;
    }
    setFeedback('Custom commission quote updated.');
    onRefresh();
  };

  const filtered = customOrders.filter((c) => statusFilter === 'all' || c.status === statusFilter);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-lg font-display font-semibold text-white">Custom Commission Queue ({filtered.length})</h2>
        <select
          aria-label="Filter commissions by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
        >
          <option value="all">All Statuses</option>
          <option value="reviewing">Reviewing</option>
          <option value="quoted">Quoted</option>
          <option value="paid">Paid</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-zinc-400">No custom commission requests match this view.</p>
      ) : (
        <div className="space-y-4">
          {filtered.map((co) => {
            const draft = quoteInputs[co.id] || { usd: '', status: co.status, notes: co.admin_notes || '' };
            return (
              <div key={co.id} className="rounded-lg border border-white/[0.08] bg-[#09090B] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-red-400">
                      {co.request_code} · {co.category} · {co.budget_tier}
                    </p>
                    <p className="text-sm font-semibold text-white mt-0.5">
                      {co.client_name} ({co.client_email} · Discord: {co.discord_tag})
                    </p>
                  </div>
                  <span className="text-xs text-zinc-400">Timeline: {co.timeline}</span>
                </div>
                <p className="text-sm text-zinc-300">{co.project_brief}</p>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-white/[0.06]">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Quote (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={draft.usd}
                      onChange={(e) =>
                        setQuoteInputs((prev) => ({
                          ...prev,
                          [co.id]: { ...draft, usd: e.target.value },
                        }))
                      }
                      placeholder="150.00"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#121217] border border-white/10 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Status</label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setQuoteInputs((prev) => ({
                          ...prev,
                          [co.id]: { ...draft, status: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#121217] border border-white/10 text-white"
                    >
                      <option value="reviewing">Reviewing</option>
                      <option value="quoted">Quoted (Payable)</option>
                      <option value="paid">Paid</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-xs text-zinc-400 mb-1">Engineer Note</label>
                      <input
                        type="text"
                        value={draft.notes}
                        onChange={(e) =>
                          setQuoteInputs((prev) => ({
                            ...prev,
                            [co.id]: { ...draft, notes: e.target.value },
                          }))
                        }
                        placeholder="Scope approved, invoice ready in portal."
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#121217] border border-white/10 text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveCustomOrder(co.id)}
                      className="btn-crimson px-4 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminTicketsSection({
  adminToken,
  tickets,
  onRefresh,
  setFeedback,
}: {
  adminToken: string;
  tickets: AdminTicketRow[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTicket, setActiveTicket] = useState<AdminTicketRow | null>(null);
  const [activeMessages, setActiveMessages] = useState<
    Array<{ id: number; sender_name: string; body: string; created_at: string }>
  >([]);
  const [adminReply, setAdminReply] = useState('');

  const openAdminTicket = async (t: AdminTicketRow) => {
    setActiveTicket(t);
    const res = await fetch(`/api/admin/tickets/${t.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setActiveMessages(data.messages || []);
      if (data.ticket) setActiveTicket(data.ticket);
    }
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !adminReply.trim()) return;
    const res = await fetch(`/api/admin/tickets/${activeTicket.id}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ body: adminReply, status: 'answered' }),
    });
    if (res.ok) {
      setAdminReply('');
      openAdminTicket(activeTicket);
      onRefresh();
    }
  };

  const handleToggleTicketStatus = async (ticket: AdminTicketRow) => {
    const nextStatus = ticket.status === 'closed' ? 'open' : 'closed';
    const res = await fetch(`/api/admin/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setFeedback(`Ticket ${ticket.ticket_code} marked ${nextStatus}.`);
      setActiveTicket({ ...ticket, status: nextStatus });
      onRefresh();
    }
  };

  const filtered = tickets.filter((t) => statusFilter === 'all' || t.status === statusFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-display font-semibold text-white">Support Queue ({filtered.length})</h2>
          <select
            aria-label="Filter tickets by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
          >
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="answered">Answered</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-zinc-400">No support tickets match this filter.</p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openAdminTicket(t)}
                className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  activeTicket?.id === t.id
                    ? 'border-red-500/50 bg-[#09090B]'
                    : 'border-white/[0.08] bg-[#09090B]/60 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-red-400">{t.ticket_code}</span>
                  <span className="text-zinc-400 capitalize">{t.status}</span>
                </div>
                <p className="text-sm font-medium text-white mt-1">{t.subject}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{t.client_email}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        {!activeTicket ? (
          <p className="text-sm text-zinc-400">Select a ticket from the queue to view messages and reply.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-display font-semibold text-white">
                  {activeTicket.ticket_code}: {activeTicket.subject}
                </h3>
                <p className="text-xs text-zinc-400 capitalize mt-0.5">Status: {activeTicket.status}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleTicketStatus(activeTicket)}
                className="px-3 py-1.5 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
              >
                {activeTicket.status === 'closed' ? 'Reopen Ticket' : 'Close Ticket'}
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {activeMessages.map((m) => (
                <div key={m.id} className="rounded-lg border border-white/[0.08] bg-[#09090B] p-3 text-sm">
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                    <span className="font-medium text-white">{m.sender_name}</span>
                    <span className="font-mono">{m.created_at}</span>
                  </div>
                  <p className="text-zinc-300">{m.body}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendAdminReply} className="flex gap-2">
              <input
                type="text"
                value={adminReply}
                onChange={(e) => setAdminReply(e.target.value)}
                placeholder="Send engineering reply..."
                className="flex-1 px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              />
              <button
                type="submit"
                className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
              >
                Reply
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export function AdminCouponsSection({
  adminToken,
  coupons,
  onRefresh,
  setFeedback,
  setError,
}: {
  adminToken: string;
  coupons: AdminCouponRow[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [code, setCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState('20');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        code,
        discountPercent: Number(discountPercent),
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        expiresAt: expiresAt.trim() || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not create promo code.');
      return;
    }
    setFeedback(`Created promo code ${data.code}`);
    setCode('');
    setMaxUses('');
    setExpiresAt('');
    onRefresh();
  };

  const handleToggleCoupon = async (coupon: AdminCouponRow) => {
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ active: !coupon.active }),
    });
    if (res.ok) {
      setFeedback(`${coupon.active ? 'Paused' : 'Activated'} promo code ${coupon.code}.`);
      onRefresh();
    }
  };

  const handleDeleteCoupon = async (coupon: AdminCouponRow) => {
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback(`Deleted promo code ${coupon.code}.`);
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateCoupon}
        className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-red-500" />
          <h2 className="text-base font-display font-semibold text-white">Create Promotional Code</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="cpn-code" className="block text-xs text-zinc-400 mb-1">
              Code
            </label>
            <input
              id="cpn-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ROSE25"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <div>
            <label htmlFor="cpn-pct" className="block text-xs text-zinc-400 mb-1">
              Discount %
            </label>
            <input
              id="cpn-pct"
              type="number"
              min={1}
              max={90}
              required
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <div>
            <label htmlFor="cpn-max" className="block text-xs text-zinc-400 mb-1">
              Max Uses (optional)
            </label>
            <input
              id="cpn-max"
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Unlimited"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <div>
            <label htmlFor="cpn-exp" className="block text-xs text-zinc-400 mb-1">
              Expires Date (optional)
            </label>
            <input
              id="cpn-exp"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <button
            type="submit"
            className="btn-crimson px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
          >
            Create Code
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <h2 className="text-lg font-display font-semibold text-white">Active & Archived Promo Codes ({coupons.length})</h2>
        {coupons.length === 0 ? (
          <p className="text-sm text-zinc-400">No promo codes created yet.</p>
        ) : (
          <div className="space-y-3">
            {coupons.map((cpn) => (
              <div
                key={cpn.id}
                className="rounded-lg border border-white/[0.08] bg-[#09090B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-red-300">{cpn.code}</span>
                    <span className="font-mono text-xs text-white">{cpn.discount_percent}% OFF</span>
                    <span className={`text-xs ${cpn.active ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {cpn.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 font-mono">
                    Uses: {cpn.uses_count}
                    {cpn.max_uses ? ` / ${cpn.max_uses}` : ' / Unlimited'}
                    {cpn.expires_at ? ` · Expires ${cpn.expires_at}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleCoupon(cpn)}
                    className="px-3 py-1.5 text-xs border border-white/10 text-zinc-300 hover:text-white rounded-lg cursor-pointer"
                  >
                    {cpn.active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete coupon ${cpn.code}`}
                    onClick={() => handleDeleteCoupon(cpn)}
                    className="p-1.5 border border-white/10 text-zinc-400 hover:text-red-400 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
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

export function AdminIntegrationsSection({
  adminToken,
  setFeedback,
  setError,
}: {
  adminToken: string;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [storage, setStorage] = useState<StorageOverview | null>(null);
  const [testingProvider, setTestingProvider] = useState<'supabase' | 'firebase' | null>(null);
  const [syncingSupabase, setSyncingSupabase] = useState(false);

  const loadStorageStatus = useCallback(async () => {
    const res = await fetch('/api/admin/integrations/status', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setStorage(data);
    }
  }, [adminToken]);

  useEffect(() => {
    loadStorageStatus();
  }, [loadStorageStatus]);

  const handleAuthorizedDownload = async (endpoint: string, filename: string) => {
    const res = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) {
      setError('Failed to download migration file.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback(`Downloaded ${filename}`);
  };

  const handleTestProvider = async (provider: 'supabase' | 'firebase') => {
    setError(null);
    setFeedback(null);
    setTestingProvider(provider);
    try {
      const res = await fetch('/api/admin/integrations/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Connection test failed.');
      } else {
        setFeedback(data.message);
      }
    } finally {
      setTestingProvider(null);
    }
  };

  const handleSyncSupabase = async () => {
    setError(null);
    setFeedback(null);
    setSyncingSupabase(true);
    try {
      const res = await fetch('/api/admin/integrations/sync-supabase', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Supabase sync failed.');
      } else {
        setFeedback(data.message);
      }
    } finally {
      setSyncingSupabase(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-lg font-display font-semibold text-white">
                Database Engine & Cloud Portability
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Active Driver:{' '}
                <span className="font-mono text-white uppercase">{storage?.activeDriver || 'sqlite'}</span> ·{' '}
                <span className="font-mono text-zinc-300">{storage?.sqlite.path || 'data/rose_studios.sqlite'}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => handleAuthorizedDownload('/api/admin/export-project', 'rose-studio-source.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 text-zinc-100 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-red-400" />
              <span>Download Source Files (.tar.gz)</span>
            </button>
            <button
              type="button"
              onClick={() => handleAuthorizedDownload('/api/admin/integrations/export', 'rose-studio-backup.json')}
              className="btn-crimson inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Full JSON Snapshot</span>
            </button>
          </div>
        </div>

        {storage && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {Object.entries(storage.sqlite.tableCounts).map(([table, count]) => (
              <div key={table} className="rounded-lg border border-white/[0.06] bg-[#09090B] px-3.5 py-2.5">
                <p className="text-[11px] font-mono text-zinc-400">{table}</p>
                <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">{count}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Supabase Card */}
        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Cloud className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-base font-display font-semibold text-white">Supabase PostgreSQL Adapter</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {storage?.supabase.configured
                    ? `Configured (${storage.supabase.urlHost})`
                    : 'Not connected yet — configure SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in Secrets'}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#09090B] p-4 text-xs text-zinc-300 space-y-1.5">
            <p className="font-medium text-white">Quick Migration Steps:</p>
            <p>1. Download the 1:1 PostgreSQL schema SQL below and run it in Supabase SQL Editor.</p>
            <p>
              2. Add <span className="font-mono text-red-300">SUPABASE_URL</span>,{' '}
              <span className="font-mono text-red-300">SUPABASE_SERVICE_ROLE_KEY</span>, and{' '}
              <span className="font-mono text-red-300">DB_DRIVER=supabase</span> to environment Secrets.
            </p>
            <p>3. Use Test Connection or Sync Catalog & Settings to push SQLite records directly.</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                handleAuthorizedDownload('/api/admin/integrations/schema/supabase.sql', 'rose-studio-supabase.sql')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download SQL Schema</span>
            </button>
            <button
              type="button"
              onClick={() => handleTestProvider('supabase')}
              disabled={testingProvider === 'supabase'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{testingProvider === 'supabase' ? 'Testing...' : 'Test Connection'}</span>
            </button>
            <button
              type="button"
              onClick={handleSyncSupabase}
              disabled={syncingSupabase}
              className="btn-crimson inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
            >
              <span>{syncingSupabase ? 'Syncing...' : 'Sync Catalog to Supabase'}</span>
            </button>
          </div>
        </div>

        {/* Firebase Card */}
        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Cloud className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-display font-semibold text-white">Firebase Firestore Adapter</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {storage?.firebase.configured
                  ? `Project configured (${storage.firebase.projectId})`
                  : 'Not connected yet — configure FIREBASE_PROJECT_ID in Secrets when ready'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#09090B] p-4 text-xs text-zinc-300 space-y-1.5">
            <p className="font-medium text-white">Quick Migration Steps:</p>
            <p>1. Download the Firestore Collection Blueprint & sample security rules JSON below.</p>
            <p>
              2. Add <span className="font-mono text-red-300">FIREBASE_PROJECT_ID</span> and{' '}
              <span className="font-mono text-red-300">DB_DRIVER=firebase</span> to environment Secrets.
            </p>
            <p>3. Import your portable JSON snapshot into Firestore collections cleanly.</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                handleAuthorizedDownload(
                  '/api/admin/integrations/schema/firebase.json',
                  'rose-studio-firebase-blueprint.json'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Firestore Blueprint</span>
            </button>
            <button
              type="button"
              onClick={() => handleTestProvider('firebase')}
              disabled={testingProvider === 'firebase'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{testingProvider === 'firebase' ? 'Testing...' : 'Test Firestore Endpoint'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsSection({
  adminToken,
  settings,
  envOverrideActive,
  onRefresh,
  setFeedback,
  setError,
}: {
  adminToken: string;
  settings: Record<string, string>;
  envOverrideActive: boolean;
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}) {
  const [announcementEnabled, setAnnouncementEnabled] = useState(settings.announcement_enabled === '1');
  const [announcementText, setAnnouncementText] = useState(settings.announcement_text || '');
  const [announcementLink, setAnnouncementLink] = useState(settings.announcement_link || '/products');
  const [commissionsOpen, setCommissionsOpen] = useState(settings.commissions_open !== '0');
  const [discordUrl, setDiscordUrl] = useState(settings.discord_url || 'https://discord.gg/Qj2nN7CcDG');
  const [supportEmail, setSupportEmail] = useState(settings.support_email || 'minedimenetwork@gmail.com');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    setAnnouncementEnabled(settings.announcement_enabled === '1');
    setAnnouncementText(settings.announcement_text || '');
    setAnnouncementLink(settings.announcement_link || '/products');
    setCommissionsOpen(settings.commissions_open !== '0');
    setDiscordUrl(settings.discord_url || 'https://discord.gg/Qj2nN7CcDG');
    setSupportEmail(settings.support_email || 'minedimenetwork@gmail.com');
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        announcementEnabled,
        announcementText,
        announcementLink,
        commissionsOpen,
        discordUrl,
        supportEmail,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save studio settings.');
      return;
    }
    window.dispatchEvent(new Event('rose:settings-updated'));
    setFeedback('Studio settings updated.');
    onRefresh();
  };

  const { adminUser, setAdminSession } = useAuth();

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/admin/rotate-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not rotate admin password.');
      return;
    }
    if (data.token && adminUser) {
      setAdminSession(data.token, adminUser);
    }
    setCurrentPassword('');
    setNewPassword('');
    setFeedback('Admin password updated successfully.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSaveSettings}
        className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-semibold text-white">Storefront & Operations Settings</h2>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-red-400 hover:underline"
          >
            <span>Inspect Sitemap</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="rounded-lg border border-white/[0.06] bg-[#09090B] p-4 space-y-3">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-white cursor-pointer">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="accent-red-600"
            />
            <span>Show Top Announcement Banner</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-ann-text" className="block text-xs text-zinc-400 mb-1">
                Announcement Message
              </label>
              <input
                id="set-ann-text"
                type="text"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Spring sale: use code ROSE25 for 25% off"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#121217] border border-white/10 text-white"
              />
            </div>
            <div>
              <label htmlFor="set-ann-link" className="block text-xs text-zinc-400 mb-1">
                Banner Link Path
              </label>
              <input
                id="set-ann-link"
                type="text"
                value={announcementLink}
                onChange={(e) => setAnnouncementLink(e.target.value)}
                placeholder="/products"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#121217] border border-white/10 text-white font-mono"
              />
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-white cursor-pointer">
          <input
            type="checkbox"
            checked={commissionsOpen}
            onChange={(e) => setCommissionsOpen(e.target.checked)}
            className="accent-red-600"
          />
          <span>Accepting New Custom Commissions</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-discord" className="block text-xs text-zinc-400 mb-1">
              Discord Invite URL
            </label>
            <input
              id="set-discord"
              type="url"
              value={discordUrl}
              onChange={(e) => setDiscordUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
          <div>
            <label htmlFor="set-email" className="block text-xs text-zinc-400 mb-1">
              Studio Support Email
            </label>
            <input
              id="set-email"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn-crimson px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
        >
          Save Studio Settings
        </button>
      </form>

      <form
        onSubmit={handleRotatePassword}
        className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4"
      >
        <h2 className="text-lg font-display font-semibold text-white">Admin Security</h2>
        {envOverrideActive ? (
          <p className="text-xs text-zinc-400">
            Admin access is currently locked to the <span className="font-mono text-zinc-200">ADMIN_PASSCODE</span>{' '}
            environment secret. Update that secret in your hosting environment to rotate credentials.
          </p>
        ) : (
          <>
            <div>
              <label htmlFor="rot-curr" className="block text-xs text-zinc-400 mb-1">
                Current Admin Password
              </label>
              <input
                id="rot-curr"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
              />
            </div>
            <div>
              <label htmlFor="rot-new" className="block text-xs text-zinc-400 mb-1">
                New Admin Password (min 8 characters)
              </label>
              <input
                id="rot-new"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold border border-white/15 hover:bg-white/5 text-white rounded-lg cursor-pointer"
            >
              Update Admin Password
            </button>
          </>
        )}
      </form>
    </div>
  );
}
