import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CopyPlus, Eye, EyeOff, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  buildProductPath,
  formatPriceUsd,
  getCategoryMeta,
  PRODUCT_CATEGORIES,
  slugifyProductName,
  type Product,
  type ProductCategorySlug,
} from '../../shared/catalog';

interface AdminCatalogSectionProps {
  adminToken: string;
  products: Product[];
  onRefresh: () => void;
  setFeedback: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}

export function AdminCatalogSection({
  adminToken,
  products,
  onRefresh,
  setFeedback,
  setError,
}: AdminCatalogSectionProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pName, setPName] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pSlugManual, setPSlugManual] = useState(false);
  const [pCategory, setPCategory] = useState<ProductCategorySlug>('minecraft-plugins');
  const [pPriceUsd, setPPriceUsd] = useState('19.99');
  const [pVersion, setPVersion] = useState('1.0.0');
  const [pCompatibility, setPCompatibility] = useState('Paper 1.20–1.21');
  const [pShortDesc, setPShortDesc] = useState('');
  const [pFullDesc, setPFullDesc] = useState('');
  const [pFeatures, setPFeatures] = useState('');
  const [pThumbnailUrl, setPThumbnailUrl] = useState('');
  const [pDownloadUrl, setPDownloadUrl] = useState('');
  const [pSeoKeywords, setPSeoKeywords] = useState('');
  const [pPublished, setPPublished] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const resetProductForm = () => {
    setEditingId(null);
    setPName('');
    setPSlug('');
    setPSlugManual(false);
    setPCategory('minecraft-plugins');
    setPPriceUsd('19.99');
    setPVersion('1.0.0');
    setPCompatibility('Paper 1.20–1.21');
    setPShortDesc('');
    setPFullDesc('');
    setPFeatures('');
    setPThumbnailUrl('');
    setPDownloadUrl('');
    setPSeoKeywords('');
    setPPublished(true);
  };

  const loadProductIntoForm = (product: Product, asDuplicate: boolean) => {
    setEditingId(asDuplicate ? null : product.id);
    setPName(asDuplicate ? `${product.name} Copy` : product.name);
    setPSlug(asDuplicate ? `${product.slug}-copy` : product.slug);
    setPSlugManual(!asDuplicate);
    setPCategory(product.category);
    setPPriceUsd((product.priceCents / 100).toFixed(2));
    setPVersion(product.version);
    setPCompatibility(product.compatibility);
    setPShortDesc(product.shortDescription);
    setPFullDesc(product.fullDescription);
    setPFeatures(product.features.join('\n'));
    setPThumbnailUrl(product.thumbnailUrl);
    setPDownloadUrl(product.downloadUrl);
    setPSeoKeywords(product.seoKeywords);
    setPPublished(asDuplicate ? false : product.published);
  };

  const handleFileUpload = async (file: File, target: 'thumbnail' | 'download') => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Upload failed.');
      return;
    }
    if (target === 'thumbnail') {
      setPThumbnailUrl(data.url);
    } else {
      setPDownloadUrl(data.url);
    }
    setFeedback(`Uploaded ${file.name}`);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSavingProduct(true);

    const effectiveSlug = pSlugManual && pSlug.trim() ? slugifyProductName(pSlug) : slugifyProductName(pName);

    try {
      const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: pName,
          slug: effectiveSlug,
          category: pCategory,
          priceUsd: pPriceUsd,
          version: pVersion,
          compatibility: pCompatibility,
          shortDescription: pShortDesc,
          fullDescription: pFullDesc,
          features: pFeatures
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          thumbnailUrl: pThumbnailUrl,
          downloadUrl: pDownloadUrl,
          seoKeywords: pSeoKeywords,
          published: pPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save product.');
        return;
      }
      const savedPath = buildProductPath(data.product.category, data.product.slug);
      setFeedback(
        `${data.product.published ? 'Published' : 'Saved draft'} "${data.product.name}" (${savedPath})`
      );
      resetProductForm();
      onRefresh();
    } catch {
      setError('Network error saving product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleTogglePublish = async (product: Product) => {
    setError(null);
    const res = await fetch(`/api/admin/products/${product.id}/publish`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ published: !product.published }),
    });
    if (res.ok) {
      setFeedback(
        `${!product.published ? 'Published' : 'Moved to draft'}: "${product.name}".`
      );
      onRefresh();
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback(`Deleted "${product.name}".`);
      onRefresh();
    }
  };

  const previewSlug =
    pSlugManual && pSlug.trim() ? slugifyProductName(pSlug) : slugifyProductName(pName || 'product-name');
  const previewPath = buildProductPath(pCategory, previewSlug);

  const filteredProducts = products.filter((prod) => {
    const matchesCat = categoryFilter === 'all' || prod.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      prod.name.toLowerCase().includes(q) ||
      prod.slug.toLowerCase().includes(q) ||
      prod.seoKeywords.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={handleSaveProduct}
        className="xl:col-span-6 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-semibold text-white">
            {editingId ? 'Edit Product' : 'Publish New Product'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetProductForm}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="rounded-lg border border-white/[0.06] bg-[#09090B] px-3.5 py-2.5 text-xs text-zinc-400 flex items-center justify-between gap-2">
          <span className="truncate">
            Route Preview: <span className="font-mono text-red-300">{previewPath}</span>
          </span>
          <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={pPublished}
              onChange={(e) => setPPublished(e.target.checked)}
              className="accent-red-600"
            />
            <span>Published</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-name" className="block text-xs font-medium text-zinc-300 mb-1">
              Product Name
            </label>
            <input
              id="prod-name"
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="RoseEconomy Core"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label htmlFor="prod-cat" className="block text-xs font-medium text-zinc-300 mb-1">
              Category
            </label>
            <select
              id="prod-cat"
              value={pCategory}
              onChange={(e) => setPCategory(e.target.value as ProductCategorySlug)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prod-slug" className="block text-xs font-medium text-zinc-300 mb-1">
              URL Slug (optional)
            </label>
            <input
              id="prod-slug"
              type="text"
              value={pSlug}
              onChange={(e) => {
                setPSlugManual(true);
                setPSlug(e.target.value);
              }}
              placeholder={slugifyProductName(pName || 'product-name')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white font-mono focus:outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label htmlFor="prod-price" className="block text-xs font-medium text-zinc-300 mb-1">
              Price (USD)
            </label>
            <input
              id="prod-price"
              type="number"
              step="0.01"
              min="0"
              required
              value={pPriceUsd}
              onChange={(e) => setPPriceUsd(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white font-mono focus:outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label htmlFor="prod-ver" className="block text-xs font-medium text-zinc-300 mb-1">
              Version
            </label>
            <input
              id="prod-ver"
              type="text"
              value={pVersion}
              onChange={(e) => setPVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white font-mono focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-compat" className="block text-xs font-medium text-zinc-300 mb-1">
              Compatibility
            </label>
            <input
              id="prod-compat"
              type="text"
              value={pCompatibility}
              onChange={(e) => setPCompatibility(e.target.value)}
              placeholder="Paper 1.20–1.21 / Pterodactyl 1.11"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label htmlFor="prod-seo" className="block text-xs font-medium text-zinc-300 mb-1">
              SEO Keywords
            </label>
            <input
              id="prod-seo"
              type="text"
              value={pSeoKeywords}
              onChange={(e) => setPSeoKeywords(e.target.value)}
              placeholder="minecraft economy plugin, folia"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prod-short" className="block text-xs font-medium text-zinc-300 mb-1">
            Short Summary (10–260 chars, used in SEO meta)
          </label>
          <input
            id="prod-short"
            type="text"
            required
            minLength={10}
            maxLength={260}
            value={pShortDesc}
            onChange={(e) => setPShortDesc(e.target.value)}
            placeholder="High-concurrency economy plugin for Paper and Folia networks."
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
          />
        </div>

        <div>
          <label htmlFor="prod-full" className="block text-xs font-medium text-zinc-300 mb-1">
            Full Description
          </label>
          <textarea
            id="prod-full"
            rows={4}
            required
            minLength={10}
            value={pFullDesc}
            onChange={(e) => setPFullDesc(e.target.value)}
            placeholder="Describe installation, configuration, dependencies, and performance characteristics..."
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
          />
        </div>

        <div>
          <label htmlFor="prod-features" className="block text-xs font-medium text-zinc-300 mb-1">
            Key Features (one per line)
          </label>
          <textarea
            id="prod-features"
            rows={3}
            value={pFeatures}
            onChange={(e) => setPFeatures(e.target.value)}
            placeholder={'Async SQLite & MySQL storage\nPlaceholderAPI support\nZero main-thread blocking'}
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-thumb" className="block text-xs font-medium text-zinc-300 mb-1">
              Thumbnail Image URL or Upload
            </label>
            <div className="flex gap-2">
              <input
                id="prod-thumb"
                type="text"
                value={pThumbnailUrl}
                onChange={(e) => setPThumbnailUrl(e.target.value)}
                placeholder="/api/uploads/..."
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-white/10 rounded-lg text-zinc-200 hover:bg-white/5 cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, 'thumbnail');
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="prod-dl" className="block text-xs font-medium text-zinc-300 mb-1">
              Download Package URL or Upload
            </label>
            <div className="flex gap-2">
              <input
                id="prod-dl"
                type="text"
                value={pDownloadUrl}
                onChange={(e) => setPDownloadUrl(e.target.value)}
                placeholder="/api/uploads/... or https://..."
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-white/10 rounded-lg text-zinc-200 hover:bg-white/5 cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, 'download');
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProduct}
          className="btn-crimson w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {savingProduct
              ? 'Saving...'
              : editingId
              ? 'Update Product'
              : pPublished
              ? 'Publish Product'
              : 'Save Draft Product'}
          </span>
        </button>
      </form>

      <div className="xl:col-span-6 rounded-xl border border-white/[0.08] bg-[#121217] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-display font-semibold text-white">
            Catalog Inventory ({filteredProducts.length})
          </h2>
          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-44">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white focus:outline-none focus:border-red-500"
              />
            </div>
            <select
              aria-label="Filter catalog by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[#09090B] border border-white/10 text-white"
            >
              <option value="all">All Categories</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6">
            {products.length === 0 ? (
              <>
                No products stored yet. Publish your first product using the form to create its route at{' '}
                <span className="font-mono text-zinc-200">/product/category/product-name</span> and update{' '}
                <span className="font-mono text-zinc-200">/sitemap.xml</span>.
              </>
            ) : (
              'No products match the active search or category filter.'
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {filteredProducts.map((prod) => {
              const catMeta = getCategoryMeta(prod.category);
              const url = buildProductPath(prod.category, prod.slug);
              return (
                <div
                  key={prod.id}
                  className="rounded-lg border border-white/[0.08] bg-[#09090B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-zinc-400">
                      {catMeta?.label ?? prod.category} · v{prod.version} ·{' '}
                      <span className={prod.published ? 'text-emerald-400' : 'text-amber-400'}>
                        {prod.published ? 'Published' : 'Draft'}
                      </span>
                    </p>
                    <p className="text-sm font-semibold text-white truncate">{prod.name}</p>
                    <Link
                      to={url}
                      className="inline-block font-mono text-xs text-red-400 hover:underline truncate max-w-full"
                    >
                      {url}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-semibold text-white tabular-nums mr-1">
                      {formatPriceUsd(prod.priceCents)}
                    </span>
                    <button
                      type="button"
                      aria-label={prod.published ? `Unpublish ${prod.name}` : `Publish ${prod.name}`}
                      onClick={() => handleTogglePublish(prod)}
                      className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                      title={prod.published ? 'Move to draft' : 'Publish'}
                    >
                      {prod.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate ${prod.name}`}
                      onClick={() => loadProductIntoForm(prod, true)}
                      className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                      title="Duplicate into form"
                    >
                      <CopyPlus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${prod.name}`}
                      onClick={() => loadProductIntoForm(prod, false)}
                      className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                      title="Edit product"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${prod.name}`}
                      onClick={() => handleDeleteProduct(prod)}
                      className="p-2 rounded-lg border border-white/10 text-zinc-400 hover:text-red-400 cursor-pointer"
                      title="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
