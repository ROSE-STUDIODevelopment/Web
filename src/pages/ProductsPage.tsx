import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  buildProductPath,
  formatPriceUsd,
  getCategoryMeta,
  isValidCategory,
  PRODUCT_CATEGORIES,
  type Product,
} from '../shared/catalog';

const CATEGORY_BACKGROUNDS: Record<string, string> = {
  all: '/src/assets/images/bg_crimson_silk_abstract_1795810769809.jpg',
  'minecraft-servers': '/src/assets/images/bg_voxel_citadel_night_1795810768464.jpg',
  'minecraft-plugins': '/src/assets/images/bg_minecraft_systems_1795808232304.jpg',
  websites: '/src/assets/images/bg_web_discord_1795808233846.jpg',
  'discord-bots': '/src/assets/images/bg_studio_hero_1795808232984.jpg',
  'pterodactyl-themes': '/src/assets/images/bg_pterodactyl_panel_1795808234298.jpg',
  'pterodactyl-addons': '/src/assets/images/bg_datacenter_crimson_1795810770276.jpg',
};

export function ProductsPage() {
  const { category } = useParams<{ category?: string }>();
  const navigate = useNavigate();
  const { adminUser } = useAuth();

  const activeCategory = category && isValidCategory(category) ? category : 'all';
  const activeMeta = activeCategory !== 'all' ? getCategoryMeta(activeCategory) : null;
  const headerImage = CATEGORY_BACKGROUNDS[activeCategory] ?? CATEGORY_BACKGROUNDS.all;

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 160);
    return () => window.clearTimeout(timer);
  }, [search]);

  usePageSeo({
    title: activeMeta
      ? `${activeMeta.label} Catalog | Rose Studio`
      : 'Product Catalog – Plugins, Themes & Addons | Rose Studio',
    description:
      activeMeta?.description ??
      'Browse digital products engineered by Rose Studio including Minecraft plugins, server setups, websites, Discord bots, and Pterodactyl addons.',
    keywords:
      activeMeta?.keywords ??
      'Rose Studio products, Minecraft plugins, Pterodactyl themes, Pterodactyl addons, Discord bots',
    canonicalPath: activeCategory === 'all' ? '/products' : `/products/${activeCategory}`,
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (activeCategory !== 'all') {
      params.set('category', activeCategory);
    }
    if (debouncedSearch) {
      params.set('q', debouncedSearch);
    }

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load catalog');
        return res.json();
      })
      .then((data) => {
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load products.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [activeCategory, debouncedSearch]);

  return (
    <div className="pb-16 space-y-8">
      {/* Category Atmospheric Header */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <img
            src={headerImage}
            alt={activeMeta ? `${activeMeta.label} showcase` : 'Rose Studio product catalog'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/70 to-[#09090B]/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/40 via-transparent to-[#09090B]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-red-400">
              Rose Studio Storefront · {activeMeta ? activeMeta.label : 'All Categories'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
              {activeMeta ? activeMeta.label : 'Product Catalog'}
            </h1>
            <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
              {activeMeta
                ? activeMeta.description
                : 'Digital licenses, server configurations, websites, bots, and Pterodactyl panel modules engineered by Rose Studio.'}
            </p>
          </div>

          <div className="w-full md:w-72 relative">
            <label htmlFor="catalog-search" className="sr-only">
              Search catalog
            </label>
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-[#121217]/90 backdrop-blur-sm border border-white/15 text-white placeholder:text-zinc-400 focus:outline-none focus:border-red-500"
            />
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Category Filter Controls */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Product categories">
        <button
          type="button"
          onClick={() => navigate('/products')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-red-600 text-white'
              : 'bg-[#121217] text-zinc-400 border border-white/[0.08] hover:text-white'
          }`}
        >
          All Products
        </button>
        {PRODUCT_CATEGORIES.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => navigate(`/products/${cat.slug}`)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === cat.slug
                ? 'bg-red-600 text-white'
                : 'bg-[#121217] text-zinc-400 border border-white/[0.08] hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Content States */}
      {error ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-950/20 p-6 text-sm text-red-200">
          {error}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-80 rounded-xl border border-white/[0.06] bg-[#121217] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-10 sm:p-14 text-center space-y-4">
          <img
            src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
            alt="Rose Studio"
            className="w-10 h-10 mx-auto object-contain opacity-75"
          />
          <h2 className="text-xl font-display font-semibold text-white">
            {search.trim()
              ? 'No matching products found'
              : activeMeta
              ? `No ${activeMeta.label} published yet`
              : 'No products published yet'}
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            {search.trim()
              ? 'Try clearing your search query or switching to another category.'
              : 'Rose Studio has not released pre-built packages in this category yet. You can commission a custom build tailored to your network.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={activeCategory === 'all' ? '/custom-orders' : `/custom-orders?category=${activeCategory}`}
              className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              Commission Custom Build
            </Link>
            {adminUser && (
              <Link
                to="/admin"
                className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
              >
                Add Product in Admin
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const catMeta = getCategoryMeta(product.category);
            return (
              <Link
                key={product.id}
                to={buildProductPath(product.category, product.slug)}
                className="group rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden hover:border-red-500/40 transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#09090B] border-b border-white/[0.06] overflow-hidden">
                  {product.thumbnailUrl ? (
                    <img
                      src={product.thumbnailUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#18181F] to-[#09090B]">
                      <img
                        src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
                        alt={product.name}
                        className="w-12 h-12 object-contain opacity-60"
                      />
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-zinc-400">
                      {catMeta?.label ?? product.category} · v{product.version}
                    </p>
                    <h2 className="mt-1 text-base font-display font-semibold text-white group-hover:text-red-400 transition-colors">
                      {product.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-zinc-400 line-clamp-2">{product.shortDescription}</p>
                  </div>
                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {formatPriceUsd(product.priceCents)}
                    </span>
                    <span className="text-xs font-medium text-red-400">Inspect Product →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
