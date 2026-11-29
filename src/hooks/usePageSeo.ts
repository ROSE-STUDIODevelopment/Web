import { useEffect } from 'react';

interface PageSeoOptions {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product';
  ogImage?: string;
  jsonLd?: Record<string, unknown>[];
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function usePageSeo({
  title,
  description,
  keywords,
  canonicalPath,
  ogType = 'website',
  ogImage,
  jsonLd,
}: PageSeoOptions) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = title;

    const origin = window.location.origin;
    const path = canonicalPath ?? window.location.pathname;
    const fullUrl = `${origin}${path}`;
    const resolvedImage = ogImage
      ? ogImage.startsWith('http')
        ? ogImage
        : `${origin}${ogImage}`
      : `${origin}/assets/aistudio/banner-not-bg_173e6b47.png`;

    upsertMeta('name', 'description', description);
    if (keywords) {
      upsertMeta('name', 'keywords', keywords);
    }
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', fullUrl);
    upsertMeta('property', 'og:image', resolvedImage);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = fullUrl;

    const existingDynamicScripts = document.head.querySelectorAll('script[data-rose-seo-ld="true"]');
    existingDynamicScripts.forEach((node) => node.remove());

    if (jsonLd && jsonLd.length > 0) {
      for (const schema of jsonLd) {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.dataset.roseSeoLd = 'true';
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);
      }
    }
  }, [title, description, keywords, canonicalPath, ogType, ogImage, jsonLdString]);
}
