import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronRight, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  buildProductPath,
  formatPriceUsd,
  getCategoryMeta,
  type Product,
} from '../shared/catalog';

export function ProductDetailPage() {
  const { category = '', slug = '' } = useParams<{ category: string; slug: string }>();
  const navigate = useNavigate();
  const { addToCart } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const catMeta = getCategoryMeta(category);

  usePageSeo({
    title: product
      ? `${product.name} – ${catMeta?.label ?? product.category} | Rose Studio`
      : 'Product Details | Rose Studio',
    description:
      product?.shortDescription ??
      'Detailed specifications, compatibility, and PayPal Sandbox licensing for Rose Studio digital products.',
    keywords: product?.seoKeywords || catMeta?.keywords,
    canonicalPath: buildProductPath(category, slug),
    ogType: 'product',
    ogImage: product?.thumbnailUrl || undefined,
    jsonLd: product
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.name,
            description: product.shortDescription,
            category: catMeta?.label ?? product.category,
            softwareVersion: product.version,
            brand: { '@type': 'Brand', name: 'Rose Studio' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'USD',
              price: (product.priceCents / 100).toFixed(2),
              availability: 'https://schema.org/InStock',
            },
          },
        ]
      : undefined,
  });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/products/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (res.status === 404) {
          if (alive) setNotFound(true);
          return null;
        }
        if (!res.ok) throw new Error('Failed to load product');
        return res.json();
      })
      .then((data) => {
        if (alive && data?.product) {
          setProduct(data.product);
        }
      })
      .catch(() => {
        if (alive) setNotFound(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [category, slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="h-96 rounded-xl border border-white/[0.06] bg-[#121217] animate-pulse" />
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center space-y-4">
        <h1 className="text-3xl font-display font-bold text-white">Product Not Found</h1>
        <p className="text-sm text-zinc-400">
          This product does not exist or has been unpublished.
        </p>
        <div className="pt-2">
          <Link
            to="/products"
            className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
          >
            Back to Catalog
          </Link>
        </div>
      </div>
    );
  }

  const handleAdd = () => {
    addToCart(product);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    addToCart(product);
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
        <Link to="/" className="hover:text-white transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
        <Link to="/products" className="hover:text-white transition-colors">
          Products
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
        <Link to={`/products/${product.category}`} className="hover:text-white transition-colors">
          {catMeta?.label ?? product.category}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
        <span className="text-zinc-200">{product.name}</span>
      </nav>

      {/* Split-column PDP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Showcase & Specifications */}
        <div className="lg:col-span-7 space-y-8">
          <div className="aspect-[16/10] rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden">
            {product.thumbnailUrl ? (
              <img
                src={product.thumbnailUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#18181F] to-[#09090B] gap-3">
                <img
                  src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
                  alt={product.name}
                  className="w-16 h-16 object-contain opacity-70"
                />
                <span className="text-xs text-zinc-500">{catMeta?.label ?? product.category}</span>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-display font-semibold text-white">Overview</h2>
            <div className="text-sm sm:text-base text-zinc-300 leading-relaxed whitespace-pre-line">
              {product.fullDescription}
            </div>
          </div>

          {product.features.length > 0 && (
            <div className="space-y-4 pt-6 border-t border-white/[0.08]">
              <h2 className="text-xl font-display font-semibold text-white">Included Features</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {product.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-sm text-zinc-300 rounded-lg border border-white/[0.06] bg-[#121217] px-4 py-3"
                  >
                    <Check className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl border border-white/[0.08] bg-[#121217] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">
              {catMeta?.label ?? product.category} · Version {product.version}
              {product.compatibility ? ` · ${product.compatibility}` : ''}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white">{product.name}</h1>
            <p className="text-sm text-zinc-300 leading-relaxed">{product.shortDescription}</p>
          </div>

          <div className="py-4 border-y border-white/[0.08] flex items-baseline justify-between">
            <span className="text-xs text-zinc-400">Digital License (USD)</span>
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {formatPriceUsd(product.priceCents)}
            </span>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleBuyNow}
              className="btn-crimson w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
            >
              <span>Purchase with PayPal Sandbox</span>
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="btn-crimson w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium border border-white/15 bg-[#09090B] hover:bg-white/5 text-white rounded-lg cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-red-400" />
              <span>{addedFeedback ? 'Added to Cart' : 'Add to Cart'}</span>
            </button>
          </div>

          <dl className="pt-2 space-y-2.5 text-xs text-zinc-400">
            <div className="flex items-center justify-between">
              <dt>Delivery</dt>
              <dd className="text-zinc-200">Instant Dashboard Download</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Licensing</dt>
              <dd className="text-zinc-200">Unique ROSE License Key</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Gateway</dt>
              <dd className="text-zinc-200">PayPal Sandbox Supported</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
