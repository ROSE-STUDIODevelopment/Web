import { Link } from 'react-router-dom';
import { PRODUCT_CATEGORIES } from '../shared/catalog';
import { DISCORD_INVITE_URL } from './Navbar';

export function Footer() {
  return (
    <footer className="relative z-20 border-t border-white/[0.08] bg-[#09090B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-base font-display font-semibold text-white">
              <img
                src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
                alt="Rose Studio"
                className="w-5 h-5 object-contain"
              />
              <span>Rose Studio</span>
            </Link>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-xs">
              Bespoke engineering for Minecraft networks, custom Java plugins, Discord automation, websites, and Pterodactyl infrastructure.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Studio</h3>
            <ul className="space-y-2 text-sm text-zinc-400">
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-white transition-colors">
                  Product Catalog
                </Link>
              </li>
              <li>
                <Link to="/custom-orders" className="hover:text-white transition-colors">
                  Commission Build
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-white transition-colors">
                  FAQ & Licensing
                </Link>
              </li>
              <li>
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Join Discord
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Categories</h3>
            <ul className="space-y-2 text-sm text-zinc-400">
              {PRODUCT_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link to={`/products/${cat.slug}`} className="hover:text-white transition-colors">
                    {cat.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Account & Indexing</h3>
            <ul className="space-y-2 text-sm text-zinc-400">
              <li>
                <Link to="/dashboard" className="hover:text-white transition-colors">
                  Client Dashboard
                </Link>
              </li>
              <li>
                <Link to="/dashboard/licenses" className="hover:text-white transition-colors">
                  Licenses & Downloads
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-white transition-colors">
                  PayPal Sandbox Checkout
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Admin Console
                </Link>
              </li>
              <li>
                <a href="/sitemap.xml" className="hover:text-white transition-colors">
                  XML Sitemap
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} Rose Studio. All rights reserved.</p>
          <p>PayPal Sandbox Testing Enabled · Direct Support via Discord</p>
        </div>
      </div>
    </footer>
  );
}
