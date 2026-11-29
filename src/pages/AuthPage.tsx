import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { setClientSession } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discordTag, setDiscordTag] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageSeo({
    title: mode === 'login' ? 'Client Sign In | Rose Studio' : 'Create Client Account | Rose Studio',
    description:
      'Access your Rose Studio client dashboard, purchased licenses, downloads, PayPal Sandbox orders, and support tickets.',
    canonicalPath: mode === 'login' ? '/login' : '/register',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, discordTag, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      setClientSession(data.token, data.user);
      navigate('/dashboard');
    } catch {
      setError('Network error while authenticating.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6">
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
      <div className="relative max-w-md mx-auto">
        <div className="rounded-xl border border-white/[0.08] bg-[#121217]/90 backdrop-blur-md p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-red-400">Rose Studio Client Portal</p>
          <h1 className="text-2xl font-display font-bold text-white">
            {mode === 'login' ? 'Sign In to Dashboard' : 'Create Client Account'}
          </h1>
          <p className="text-sm text-zinc-400">
            {mode === 'login'
              ? 'Manage your licenses, downloads, commissions, and support tickets.'
              : 'Register to purchase products via PayPal Sandbox and track commissions.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Display Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label htmlFor="auth-discord" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Discord Username (optional)
                </label>
                <input
                  id="auth-discord"
                  type="text"
                  value={discordTag}
                  onChange={(e) => setDiscordTag(e.target.value)}
                  placeholder="@alex"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-crimson w-full inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
          >
            {loading
              ? mode === 'login'
                ? 'Signing In...'
                : 'Creating Account...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
          <span>
            {mode === 'login' ? 'New to Rose Studio?' : 'Already have an account?'}
          </span>
          <Link
            to={mode === 'login' ? '/register' : '/login'}
            className="text-red-400 hover:text-red-300 font-medium"
          >
            {mode === 'login' ? 'Create Account' : 'Sign In'}
          </Link>
        </div>

        <div className="text-center">
          <Link to="/admin" className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
            Studio Admin Console →
          </Link>
        </div>
      </div>
      </div>
    </div>
  );
}
