export const PRODUCT_CATEGORIES = [
  {
    slug: 'minecraft-servers',
    label: 'Minecraft Servers',
    shortLabel: 'Servers',
    description: 'Complete custom network setups, hub cores, Skyblock, SMP, and Prison server configurations built for zero-lag TPS.',
    keywords: 'Minecraft server setup, custom Minecraft network, PaperMC configuration, Velocity proxy setup',
    turnaround: '5–10 days',
    startingPrice: '$120',
  },
  {
    slug: 'minecraft-plugins',
    label: 'Minecraft Plugins',
    shortLabel: 'Plugins',
    description: 'High-concurrency Java plugins for Paper, Folia, Spigot, and Velocity with SQLite/MySQL persistence and clean APIs.',
    keywords: 'Minecraft Java plugins, PaperMC plugins, Folia plugins, custom Spigot development',
    turnaround: '3–7 days',
    startingPrice: '$45',
  },
  {
    slug: 'websites',
    label: 'Websites',
    shortLabel: 'Websites',
    description: 'Fast multi-page web applications, Tebex/storefront portals, server dashboards, and studio landing architectures.',
    keywords: 'gaming website design, Minecraft store theme, full-stack web engineering, custom React Node website',
    turnaround: '7–14 days',
    startingPrice: '$180',
  },
  {
    slug: 'discord-bots',
    label: 'Discord Bots',
    shortLabel: 'Discord Bots',
    description: 'Ticket systems, verification bridges, Minecraft server status sync, economy engines, and automated moderation bots.',
    keywords: 'custom Discord bot, Discord Minecraft bridge, Discord ticket bot, TypeScript Discord bot',
    turnaround: '2–5 days',
    startingPrice: '$35',
  },
  {
    slug: 'pterodactyl-themes',
    label: 'Pterodactyl Themes',
    shortLabel: 'Ptero Themes',
    description: 'Bespoke dark-mode Pterodactyl panel UI overhauls with responsive layouts, custom color tokens, and clean UX.',
    keywords: 'Pterodactyl theme, Pterodactyl panel UI, custom Pterodactyl dark theme, hosting panel redesign',
    turnaround: '4–8 days',
    startingPrice: '$40',
  },
  {
    slug: 'pterodactyl-addons',
    label: 'Pterodactyl Addons',
    shortLabel: 'Ptero Addons',
    description: 'Functional Pterodactyl panel extensions including modpack installers, backup schedulers, billing hooks, and SFTP tools.',
    keywords: 'Pterodactyl addons, Pterodactyl extensions, game panel plugins, Pterodactyl mods',
    turnaround: '3–6 days',
    startingPrice: '$30',
  },
] as const;

export type ProductCategorySlug = (typeof PRODUCT_CATEGORIES)[number]['slug'];

export interface Product {
  id: number;
  name: string;
  slug: string;
  category: ProductCategorySlug;
  priceCents: number;
  shortDescription: string;
  fullDescription: string;
  version: string;
  compatibility: string;
  features: string[];
  thumbnailUrl: string;
  downloadUrl: string;
  seoKeywords: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemSummary {
  productId: number;
  productName: string;
  category: ProductCategorySlug;
  slug: string;
  priceCents: number;
  quantity: number;
}

export function isValidCategory(category: string): category is ProductCategorySlug {
  return PRODUCT_CATEGORIES.some((c) => c.slug === category);
}

export function getCategoryMeta(category: string) {
  return PRODUCT_CATEGORIES.find((c) => c.slug === category) ?? null;
}

export function slugifyProductName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'product';
}

export function buildProductPath(category: string, slug: string): string {
  return `/product/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`;
}

export function formatPriceUsd(priceCents: number): string {
  const safeCents = Number.isFinite(priceCents) ? Math.max(0, Math.round(priceCents)) : 0;
  return `$${(safeCents / 100).toFixed(2)}`;
}

export function calculateCartTotals(
  items: Array<{ priceCents: number; quantity: number }>
): { subtotalCents: number; itemCount: number } {
  let subtotalCents = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const price = Number.isFinite(item.priceCents) && item.priceCents >= 0 ? Math.round(item.priceCents) : 0;
    subtotalCents += price * qty;
    itemCount += qty;
  }

  return { subtotalCents, itemCount };
}

export function validateProductInput(input: {
  name?: string;
  slug?: string;
  category?: string;
  priceUsd?: number | string;
  shortDescription?: string;
  fullDescription?: string;
  version?: string;
  compatibility?: string;
}): { valid: true; priceCents: number; slug: string } | { valid: false; error: string } {
  const name = (input.name ?? '').trim();
  if (name.length < 2 || name.length > 120) {
    return { valid: false, error: 'Product name must be between 2 and 120 characters.' };
  }

  const category = (input.category ?? '').trim();
  if (!isValidCategory(category)) {
    return { valid: false, error: 'Please select a valid product category.' };
  }

  const rawPrice = typeof input.priceUsd === 'string' ? Number.parseFloat(input.priceUsd) : Number(input.priceUsd);
  if (!Number.isFinite(rawPrice) || rawPrice < 0 || rawPrice > 50000) {
    return { valid: false, error: 'Price must be a valid USD amount between $0.00 and $50,000.00.' };
  }

  const priceCents = Math.round(rawPrice * 100);
  const slug = slugifyProductName(input.slug?.trim() ? input.slug : name);

  const shortDescription = (input.shortDescription ?? '').trim();
  if (shortDescription.length < 10 || shortDescription.length > 260) {
    return { valid: false, error: 'Short summary must be between 10 and 260 characters.' };
  }

  const fullDescription = (input.fullDescription ?? '').trim();
  if (fullDescription.length < 10) {
    return { valid: false, error: 'Full description must be at least 10 characters.' };
  }

  return { valid: true, priceCents, slug };
}

export function normalizeCouponCode(raw: string): string {
  return raw
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function calculateDiscountedCents(
  subtotalCents: number,
  discountPercent: number
): { discountCents: number; finalCents: number } {
  const safeSubtotal = Number.isFinite(subtotalCents) ? Math.max(0, Math.round(subtotalCents)) : 0;
  const safePercent = Number.isFinite(discountPercent) ? Math.min(90, Math.max(0, Math.round(discountPercent))) : 0;
  if (safeSubtotal === 0 || safePercent === 0) {
    return { discountCents: 0, finalCents: safeSubtotal };
  }
  const rawDiscount = Math.round((safeSubtotal * safePercent) / 100);
  const maxDiscount = Math.max(0, safeSubtotal - 50); // PayPal minimum non-zero charge protection when discounted
  const discountCents = safeSubtotal >= 100 ? Math.min(rawDiscount, maxDiscount) : rawDiscount;
  return {
    discountCents,
    finalCents: Math.max(0, safeSubtotal - discountCents),
  };
}

export function formatLicenseKey(seedHex: string): string {
  const clean = seedHex.replace(/[^a-fA-F0-9]/g, '').toUpperCase().padEnd(16, '0').slice(0, 16);
  return `ROSE-${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}`;
}

export function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(
  baseUrl: string,
  products: Array<{ category: string; slug: string; updatedAt: string }>
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const staticRoutes = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/services', priority: '0.9', changefreq: 'monthly' },
    { path: '/products', priority: '0.9', changefreq: 'daily' },
    ...PRODUCT_CATEGORIES.map((c) => ({
      path: `/products/${c.slug}`,
      priority: '0.8',
      changefreq: 'daily',
    })),
    { path: '/custom-orders', priority: '0.8', changefreq: 'monthly' },
    { path: '/faq', priority: '0.7', changefreq: 'monthly' },
  ];

  const today = new Date().toISOString().split('T')[0];

  const urls = [
    ...staticRoutes.map(
      (route) => `  <url>
    <loc>${escapeXml(`${normalizedBase}${route.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
    ),
    ...products.map((product) => {
      const lastmod = product.updatedAt ? product.updatedAt.split('T')[0] : today;
      return `  <url>
    <loc>${escapeXml(`${normalizedBase}${buildProductPath(product.category, product.slug)}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`;
    }),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;
}
