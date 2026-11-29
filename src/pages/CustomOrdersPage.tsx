import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import { isValidCategory, PRODUCT_CATEGORIES } from '../shared/catalog';

export function CustomOrdersPage() {
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || '';
  const { user, token } = useAuth();

  const [clientName, setClientName] = useState(user?.name || '');
  const [clientEmail, setClientEmail] = useState(user?.email || '');
  const [discordTag, setDiscordTag] = useState(user?.discordTag || '');
  const [category, setCategory] = useState(
    isValidCategory(initialCat) ? initialCat : PRODUCT_CATEGORIES[0].slug
  );
  const [budgetTier, setBudgetTier] = useState('$100 – $300');
  const [timeline, setTimeline] = useState('1–2 Weeks');
  const [projectBrief, setProjectBrief] = useState('');
  const [commissionsOpen, setCommissionsOpen] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/studio/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.commissionsOpen === 'boolean') {
          setCommissionsOpen(data.commissionsOpen);
        }
      })
      .catch(() => {});
  }, []);

  usePageSeo({
    title: 'Commission Custom Build | Rose Studio',
    description:
      'Request a custom Minecraft server setup, Java plugin, Discord bot, website, or Pterodactyl theme directly from Rose Studio.',
    keywords: 'commission Minecraft developer, custom Discord bot quote, custom Pterodactyl theme quote',
    canonicalPath: '/custom-orders',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/custom-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          clientName,
          clientEmail,
          discordTag,
          category,
          budgetTier,
          timeline,
          projectBrief,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit commission request.');
        return;
      }
      setSubmittedCode(data.requestCode);
    } catch {
      setError('Network error submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-16 space-y-10">
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/bg_crimson_obsidian_hero_1795810768137.jpg"
            alt="Rose Studio bespoke build commissions"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/70 to-[#09090B]/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/40 via-transparent to-[#09090B]" />
        </div>
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-2">
          <p className="text-xs font-medium text-red-400">Bespoke Commissions</p>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
            Commission a Custom Build
          </h1>
          <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-2xl">
            Describe your target architecture, compatibility requirements, and timeline. Once reviewed by our engineers, you can pay your quote via PayPal Sandbox directly inside your Client Dashboard.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
      {!commissionsOpen && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-5 py-4 flex items-start gap-3 text-sm text-amber-200">
          <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-white">Commission Queue Temporarily Paused</p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              You can still log a project brief for our next engineering sprint or message us in Discord for availability.
            </p>
          </div>
        </div>
      )}

      {submittedCode ? (
        <div className="rounded-xl border border-emerald-500/30 bg-[#121217] p-8 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-display font-semibold text-white">
                Commission Request Received ({submittedCode})
              </h2>
              <p className="text-sm text-zinc-300 mt-1.5 leading-relaxed">
                Your brief has been logged in our engineering queue. If you have a Rose Studio account matching{' '}
                <span className="text-white font-medium">{clientEmail}</span>, you can track quotes and status updates in your Dashboard.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              {user ? 'Open Dashboard' : 'Create Client Account'}
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedCode(null);
                setProjectBrief('');
              }}
              className="px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="comm-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Your Name
              </label>
              <input
                id="comm-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label htmlFor="comm-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Email Address
              </label>
              <input
                id="comm-email"
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="you@network.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label htmlFor="comm-discord" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Discord Username
              </label>
              <input
                id="comm-discord"
                type="text"
                required
                value={discordTag}
                onChange={(e) => setDiscordTag(e.target.value)}
                placeholder="@username"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label htmlFor="comm-category" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Service Discipline
              </label>
              <select
                id="comm-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="comm-budget" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Estimated Budget (USD)
              </label>
              <select
                id="comm-budget"
                value={budgetTier}
                onChange={(e) => setBudgetTier(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              >
                <option value="$35 – $100">$35 – $100</option>
                <option value="$100 – $300">$100 – $300</option>
                <option value="$300 – $750">$300 – $750</option>
                <option value="$750+">$750+</option>
              </select>
            </div>

            <div>
              <label htmlFor="comm-timeline" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Target Timeline
              </label>
              <select
                id="comm-timeline"
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              >
                <option value="2–5 Days">2–5 Days</option>
                <option value="1–2 Weeks">1–2 Weeks</option>
                <option value="2–4 Weeks">2–4 Weeks</option>
                <option value="Flexible">Flexible</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="comm-brief" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Project Scope & Technical Requirements
            </label>
            <textarea
              id="comm-brief"
              rows={5}
              required
              value={projectBrief}
              onChange={(e) => setProjectBrief(e.target.value)}
              placeholder="Outline server versions (e.g. Paper 1.21 / Pterodactyl 1.11), required integrations, features, and visual direction..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-zinc-500">
              Need immediate pre-sales advice? Reach us on Discord anytime.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="btn-crimson inline-flex items-center justify-center px-6 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
            >
              {submitting ? 'Submitting Brief...' : 'Submit Commission Request'}
            </button>
          </div>
        </form>
      )}
      </div>
    </div>
  );
}
