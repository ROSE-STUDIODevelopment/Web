import type { Request } from 'express';
import { db } from './db';
import {
  buildProductPath,
  formatPriceUsd,
  getCategoryMeta,
  isValidCategory,
} from '../src/shared/catalog';

interface SeoMeta {
  title: string;
  description: string;
  keywords: string;
  canonicalPath: string;
  ogType: 'website' | 'product';
  ogImage: string;
  jsonLd: Record<string, unknown>[];
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolveBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export function resolveRouteSeo(reqPath: string, baseUrl: string): SeoMeta {
  const cleanPath = reqPath.split('?')[0] || '/';

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Rose Studio',
    url: baseUrl,
    logo: `${baseUrl}/assets/aistudio/logo_bf738185.png`,
    sameAs: ['https://discord.gg/Qj2nN7CcDG'],
  };

  if (cleanPath === '/' || cleanPath === '') {
    return {
      title: 'Rose Studio – Minecraft, Web, Discord & Pterodactyl Engineering',
      description:
        'Rose Studio builds custom Minecraft servers, Java plugins, Discord bots, full-stack websites, and Pterodactyl panel themes and addons.',
      keywords:
        'Rose Studio, Minecraft plugins, Minecraft server setups, Pterodactyl themes, Pterodactyl addons, Discord bots, web development studio',
      canonicalPath: '/',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Rose Studio',
          url: baseUrl,
        },
      ],
    };
  }

  if (cleanPath === '/services') {
    return {
      title: 'Services – Minecraft, Discord, Web & Pterodactyl | Rose Studio',
      description:
        'Explore custom Minecraft server engineering, Java plugin development, Discord bot automation, web platforms, and Pterodactyl panel themes.',
      keywords:
        'Minecraft server commissions, custom Java plugin developer, Discord bot studio, Pterodactyl theme design, full-stack gaming web apps',
      canonicalPath: '/services',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [orgSchema],
    };
  }

  if (cleanPath === '/products') {
    return {
      title: 'Product Catalog – Plugins, Themes & Addons | Rose Studio',
      description:
        'Browse digital products engineered by Rose Studio including Minecraft plugins, server setups, websites, Discord bots, and Pterodactyl addons.',
      keywords:
        'buy Minecraft plugins, Pterodactyl themes store, Pterodactyl addons, Discord bot scripts, Rose Studio catalog',
      canonicalPath: '/products',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [orgSchema],
    };
  }

  const categoryMatch = cleanPath.match(/^\/products\/([^/]+)$/);
  if (categoryMatch && isValidCategory(categoryMatch[1])) {
    const meta = getCategoryMeta(categoryMatch[1])!;
    return {
      title: `${meta.label} Catalog | Rose Studio`,
      description: meta.description,
      keywords: meta.keywords,
      canonicalPath: `/products/${meta.slug}`,
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Products', item: `${baseUrl}/products` },
            { '@type': 'ListItem', position: 3, name: meta.label, item: `${baseUrl}/products/${meta.slug}` },
          ],
        },
      ],
    };
  }

  const productMatch = cleanPath.match(/^\/product\/([^/]+)\/([^/]+)$/);
  if (productMatch) {
    const [, category, slug] = productMatch;
    const row = db
      .prepare(
        `SELECT id, name, slug, category, price_cents, short_description, seo_keywords, thumbnail_url, version
         FROM products WHERE category = ? AND slug = ? AND published = 1`
      )
      .get(category, slug) as
      | {
          id: number;
          name: string;
          slug: string;
          category: string;
          price_cents: number;
          short_description: string;
          seo_keywords: string;
          thumbnail_url: string;
          version: string;
        }
      | undefined;

    if (row) {
      const catMeta = getCategoryMeta(row.category);
      const productUrl = `${baseUrl}${buildProductPath(row.category, row.slug)}`;
      const ogImg = row.thumbnail_url
        ? row.thumbnail_url.startsWith('http')
          ? row.thumbnail_url
          : `${baseUrl}${row.thumbnail_url}`
        : `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`;

      return {
        title: `${row.name} – ${catMeta?.label ?? row.category} | Rose Studio`,
        description: row.short_description,
        keywords: row.seo_keywords || catMeta?.keywords || 'Rose Studio product',
        canonicalPath: buildProductPath(row.category, row.slug),
        ogType: 'product',
        ogImage: ogImg,
        jsonLd: [
          orgSchema,
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: row.name,
            description: row.short_description,
            image: ogImg,
            url: productUrl,
            category: catMeta?.label ?? row.category,
            softwareVersion: row.version,
            brand: { '@type': 'Brand', name: 'Rose Studio' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'USD',
              price: (row.price_cents / 100).toFixed(2),
              availability: 'https://schema.org/InStock',
              url: productUrl,
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl },
              { '@type': 'ListItem', position: 2, name: catMeta?.label ?? row.category, item: `${baseUrl}/products/${row.category}` },
              { '@type': 'ListItem', position: 3, name: `${row.name} (${formatPriceUsd(row.price_cents)})`, item: productUrl },
            ],
          },
        ],
      };
    }
  }

  if (cleanPath === '/custom-orders') {
    return {
      title: 'Commission Custom Build | Rose Studio',
      description:
        'Request a custom Minecraft server setup, Java plugin, Discord bot, website, or Pterodactyl theme directly from Rose Studio.',
      keywords: 'commission Minecraft developer, custom Discord bot quote, custom Pterodactyl theme quote',
      canonicalPath: '/custom-orders',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [orgSchema],
    };
  }

  if (cleanPath === '/faq') {
    return {
      title: 'FAQ, Licensing & PayPal Sandbox Guide | Rose Studio',
      description:
        'Answers on Rose Studio software licensing, server IP bindings, PayPal Sandbox testing, custom commissions, and Pterodactyl installation.',
      keywords:
        'Rose Studio FAQ, Minecraft plugin licensing, Pterodactyl theme installation, PayPal Sandbox checkout',
      canonicalPath: '/faq',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'How are Rose Studio licenses delivered after checkout?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Immediately after PayPal Sandbox confirmation, license keys and downloadable packages appear in your Client Dashboard.',
              },
            },
            {
              '@type': 'Question',
              name: 'How do custom commissions and quotes work?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Submit your project brief on the Custom Orders page. Once an engineer posts a USD quote, you can review and pay it inside your Client Dashboard.',
              },
            },
          ],
        },
      ],
    };
  }

  if (cleanPath.startsWith('/dashboard')) {
    return {
      title: 'Client Dashboard | Rose Studio',
      description: 'Manage your Rose Studio orders, license keys, downloads, custom quotes, and support tickets.',
      keywords: 'Rose Studio dashboard, client portal, license manager',
      canonicalPath: cleanPath,
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [orgSchema],
    };
  }

  if (cleanPath.startsWith('/admin')) {
    return {
      title: 'Admin Console | Rose Studio',
      description: 'Rose Studio administrative catalog, license, order, coupon, and client management console.',
      keywords: 'Rose Studio admin',
      canonicalPath: '/admin',
      ogType: 'website',
      ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
      jsonLd: [orgSchema],
    };
  }

  return {
    title: 'Rose Studio – Minecraft, Web, Discord & Pterodactyl Engineering',
    description:
      'Rose Studio builds custom Minecraft servers, Java plugins, Discord bots, full-stack websites, and Pterodactyl panel themes and addons.',
    keywords: 'Rose Studio, Minecraft plugins, Pterodactyl themes, Discord bots',
    canonicalPath: cleanPath,
    ogType: 'website',
    ogImage: `${baseUrl}/assets/aistudio/banner-not-bg_173e6b47.png`,
    jsonLd: [orgSchema],
  };
}

export function injectSeoIntoHtml(html: string, req: Request): string {
  const baseUrl = resolveBaseUrl(req);
  const seo = resolveRouteSeo(req.originalUrl, baseUrl);
  const canonicalUrl = `${baseUrl}${seo.canonicalPath}`;

  const schemaScripts = seo.jsonLd
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`)
    .join('\n    ');

  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlAttr(seo.title)}</title>`)
    .replace(
      /<meta[^>]*?\bname="description"[^>]*?>/,
      `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
    )
    .replace(
      /<meta[^>]*?\bname="keywords"[^>]*?>/,
      `<meta name="keywords" content="${escapeHtmlAttr(seo.keywords)}" />`
    )
    .replace(
      '<!--SSR_CANONICAL_HEAD-->',
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
    )
    .replace(
      /<meta[^>]*?\bproperty="og:type"[^>]*?>/,
      `<meta property="og:type" content="${seo.ogType}" />`
    )
    .replace(
      /<meta[^>]*?\bproperty="og:title"[^>]*?>/,
      `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`
    )
    .replace(
      /<meta[^>]*?\bproperty="og:description"[^>]*?>/,
      `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`
    )
    .replace(
      /<meta[^>]*?\bproperty="og:image"[^>]*?>/,
      `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`
    )
    .replace(
      /<meta[^>]*?\bname="twitter:title"[^>]*?>/,
      `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`
    )
    .replace(
      /<meta[^>]*?\bname="twitter:description"[^>]*?>/,
      `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`
    )
    .replace(
      /<meta[^>]*?\bname="twitter:image"[^>]*?>/,
      `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`
    )
    .replace('<!--SSR_SCHEMA_HEAD-->', schemaScripts);
}
