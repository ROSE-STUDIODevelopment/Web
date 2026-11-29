import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const DISCORD_INVITE_URL = 'https://discord.gg/Qj2nN7CcDG';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, adminUser, cart } = useAuth();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 py-1 ${
      isActive ? 'text-white' : 'text-zinc-400 hover:text-white'
    }`;

  const primaryActionPath = user ? '/dashboard' : adminUser ? '/admin' : '/login';
  const primaryActionLabel = user ? 'Dashboard' : adminUser ? 'Admin Console' : 'Client Portal';

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-display font-semibold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-md"
        >
          <img
            src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
            alt="Rose Studio mark"
            className="w-6 h-6 object-contain"
          />
          <span>Rose Studio</span>
        </Link>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          <NavLink to="/" end className={navLinkClass}>
            {({ isActive }) => (
              <span className="inline-flex flex-col items-center">
                <span>Home</span>
                {isActive && <span className="w-full h-0.5 bg-red-600 rounded-full mt-0.5" />}
              </span>
            )}
          </NavLink>
          <NavLink to="/services" className={navLinkClass}>
            {({ isActive }) => (
              <span className="inline-flex flex-col items-center">
                <span>Services</span>
                {isActive && <span className="w-full h-0.5 bg-red-600 rounded-full mt-0.5" />}
              </span>
            )}
          </NavLink>
          <NavLink to="/products" className={navLinkClass}>
            {({ isActive }) => (
              <span className="inline-flex flex-col items-center">
                <span>Products</span>
                {isActive && <span className="w-full h-0.5 bg-red-600 rounded-full mt-0.5" />}
              </span>
            )}
          </NavLink>
          <NavLink to="/custom-orders" className={navLinkClass}>
            {({ isActive }) => (
              <span className="inline-flex flex-col items-center">
                <span>Custom Order</span>
                {isActive && <span className="w-full h-0.5 bg-red-600 rounded-full mt-0.5" />}
              </span>
            )}
          </NavLink>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-zinc-400 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 py-1"
          >
            Discord
          </a>
        </nav>

        {/* Zone 3: Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {cartCount > 0 && (
            <Link
              to="/checkout"
              aria-label={`Cart with ${cartCount} items`}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-red-500/40"
            >
              <ShoppingBag className="w-4 h-4 text-red-500" />
              <span className="tabular-nums">{cartCount}</span>
            </Link>
          )}
          <Link
            to={primaryActionPath}
            className="btn-crimson hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            {primaryActionLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/10 text-zinc-200 hover:bg-white/5 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0E0E12] border-b border-white/10 px-4 py-4 space-y-2">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-200 hover:bg-white/5"
            >
              Home
            </NavLink>
            <NavLink
              to="/services"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-200 hover:bg-white/5"
            >
              Services
            </NavLink>
            <NavLink
              to="/products"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-200 hover:bg-white/5"
            >
              Products
            </NavLink>
            <NavLink
              to="/custom-orders"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-200 hover:bg-white/5"
            >
              Custom Order
            </NavLink>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-200 hover:bg-white/5"
            >
              Discord Community
            </a>
            {cartCount > 0 && (
              <NavLink
                to="/checkout"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:bg-white/5"
              >
                Checkout ({cartCount})
              </NavLink>
            )}
          </nav>
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            <Link
              to={primaryActionPath}
              onClick={() => setMobileOpen(false)}
              className="btn-crimson w-full inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg"
            >
              {primaryActionLabel}
            </Link>
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-zinc-300 border border-white/10 hover:bg-white/5 rounded-lg"
            >
              Admin Panel
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
