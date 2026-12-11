import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { DISCORD_INVITE_URL } from '../components/Navbar';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  buildProductPath,
  formatPriceUsd,
  getCategoryMeta,
  PRODUCT_CATEGORIES,
  type Product,
} from '../shared/catalog';

export function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const homeRef = useRef<HTMLDivElement>(null);

  usePageSeo({
    title: 'Rose Studio – Minecraft, Web, Discord & Pterodactyl Engineering',
    description:
      'Rose Studio engineers custom Minecraft servers, Java plugins, Discord bots, full-stack websites, and Pterodactyl panel themes and addons.',
    keywords:
      'Rose Studio, Minecraft servers, Minecraft plugins, Pterodactyl themes, Pterodactyl addons, Discord bots, custom websites',
    canonicalPath: '/',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/products')
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.products)) {
          setFeaturedProducts(data.products.slice(0, 3));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const revealElements = homeRef.current?.querySelectorAll('.scroll-reveal');
    if (!revealElements?.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      revealElements.forEach((element) => element.classList.add('is-visible'));
      return;
    }

    document.documentElement.classList.add('scroll-reveal-ready');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    );
    revealElements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('scroll-reveal-ready');
    };
  }, []);

  return (
    <div ref={homeRef}>
      {/* Hero Section with dramatic obsidian & crimson volumetric backdrop */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/bg_crimson_obsidian_hero_1795810768137.jpg"
            alt="Rose Studio crimson obsidian architectural hall"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/65 to-[#09090B]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-[#09090B]/45" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs sm:text-sm font-medium text-red-400 tracking-normal">
              Minecraft · Web · Discord · Pterodactyl
            </p>
            <h1 className="text-[clamp(2.25rem,4.5vw,3.75rem)] font-display font-bold tracking-[-0.015em] text-white leading-[1.08] text-balance">
              Precision infrastructure and software for gaming communities.
            </h1>
            <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-2xl">
              Rose Studio builds custom Minecraft servers, high-concurrency Java plugins, Discord automation bots, full-stack websites, and bespoke Pterodactyl themes and addons.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/products"
                className="btn-crimson inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/custom-orders"
                className="btn-crimson inline-flex items-center gap-2 px-6 py-3 text-sm font-medium border border-white/15 bg-[#121217]/80 hover:bg-white/5 text-white rounded-lg"
              >
                <span>Commission Custom Build</span>
              </Link>
            </div>
          </div>

          {/* Grounded capability strip */}
          <div className="mt-16 pt-8 border-t border-white/[0.08] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-zinc-400">Core Disciplines</p>
              <p className="mt-1 text-lg font-display font-semibold text-white tabular-nums">6 Specialties</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Checkout Gateway</p>
              <p className="mt-1 text-lg font-display font-semibold text-white">PayPal Sandbox</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">License Delivery</p>
              <p className="mt-1 text-lg font-display font-semibold text-white">Instant Portal Keys</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Direct Support</p>
              <p className="mt-1 text-lg font-display font-semibold text-white">Tickets & Discord</p>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Disciplines Bento Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="scroll-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-red-400 mb-2">Engineering Disciplines</p>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-white">
              Built end-to-end under one studio roof.
            </h2>
          </div>
          <Link
            to="/services"
            className="text-sm font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Explore all services</span>
            <ArrowRight className="w-4 h-4 text-red-500" />
          </Link>
        </div>

        <div className="scroll-reveal grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Featured wide card: Minecraft Infrastructure */}
          <Link
            to="/products/minecraft-plugins"
            className="lg:col-span-2 group relative rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden min-h-[280px] flex flex-col justify-end p-6 sm:p-8 hover:border-red-500/40 transition-colors"
          >
            <img
              src="/src/assets/images/bg_voxel_citadel_night_1795810768464.jpg"
              alt="Minecraft server networks and Java plugins"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/55 to-transparent" />
            <div className="relative space-y-2 max-w-xl">
              <p className="text-xs text-red-400 font-medium">01 · Minecraft Networks & Plugins</p>
              <h3 className="text-xl sm:text-2xl font-display font-semibold text-white">
                Paper, Folia & Velocity systems engineered for scale.
              </h3>
              <p className="text-sm text-zinc-200 leading-relaxed">
                From custom gamemode setups and proxy routing to asynchronous Java plugins with SQLite and MySQL persistence.
              </p>
            </div>
          </Link>

          {/* Pterodactyl Themes & Addons */}
          <Link
            to="/products/pterodactyl-themes"
            className="group relative rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden min-h-[280px] flex flex-col justify-end p-6 sm:p-8 hover:border-red-500/40 transition-colors"
          >
            <img
              src="/src/assets/images/bg_datacenter_crimson_1795810770276.jpg"
              alt="Pterodactyl themes and panel addons"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-65 group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/60 to-transparent" />
            <div className="relative space-y-2">
              <p className="text-xs text-red-400 font-medium">02 · Pterodactyl Themes & Addons</p>
              <h3 className="text-xl font-display font-semibold text-white">
                Refined hosting panel interfaces.
              </h3>
              <p className="text-sm text-zinc-200 leading-relaxed">
                Clean dark-mode panel overhauls, custom resource views, and modular server management extensions.
              </p>
            </div>
          </Link>

          {/* Websites & Discord Bots */}
          <Link
            to="/products/websites"
            className="group relative rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden min-h-[240px] flex flex-col justify-end p-6 sm:p-8 hover:border-red-500/40 transition-colors"
          >
            <img
              src="/src/assets/images/bg_web_discord_1795808233846.jpg"
              alt="Websites and Discord bots engineering"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-65 group-hover:scale-[1.02] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/60 to-transparent" />
            <div className="relative space-y-2">
              <p className="text-xs text-red-400 font-medium">03 · Websites & Discord Bots</p>
              <h3 className="text-xl font-display font-semibold text-white">
                Connected web portals & automation.
              </h3>
              <p className="text-sm text-zinc-200 leading-relaxed">
                Fast SEO-indexed multi-page websites paired with custom Discord ticket, sync, and moderation bots.
              </p>
            </div>
          </Link>

          {/* Directory quick links */}
          <div className="lg:col-span-2 relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#121217] p-6 sm:p-8 flex flex-col justify-between">
            <img
              src="/src/assets/images/bg_crimson_silk_abstract_1795810769809.jpg"
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
            />
            <div className="absolute inset-0 bg-[#121217]/65 pointer-events-none" />
            <div className="relative">
              <p className="text-xs font-medium text-red-400 mb-2">Browse by Category</p>
              <h3 className="text-xl font-display font-semibold text-white mb-6">
                Direct routes for every Rose Studio product line.
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {PRODUCT_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/products/${cat.slug}`}
                    className="group flex items-center justify-between px-4 py-3 rounded-lg border border-white/[0.08] bg-[#09090B]/90 backdrop-blur-sm hover:border-red-500/40 transition-colors"
                  >
                    <span className="text-sm font-medium text-zinc-200 group-hover:text-white">
                      {cat.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-red-400 transition-colors" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/[0.08] bg-[#0C0C0F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="scroll-reveal max-w-2xl mb-10">
            <p className="text-xs font-medium text-red-400 mb-2">A Clear Path From Idea To Launch</p>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-white">
              Thoughtful engineering, without the guesswork.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-zinc-400 leading-relaxed">
              Work directly with the studio from the first brief through delivery and ongoing support.
            </p>
          </div>
          <div className="scroll-reveal grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                number: '01',
                title: 'Share the brief',
                description: 'Tell us what you are building, who it is for, and the details that matter most.',
              },
              {
                number: '02',
                title: 'Shape the solution',
                description: 'We align on scope, technical direction, and a practical plan before work begins.',
              },
              {
                number: '03',
                title: 'Build and deliver',
                description: 'Get a polished result, with a clear handoff and a direct line for support.',
              },
            ].map((step) => (
              <article
                key={step.number}
                className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 sm:p-7"
              >
                <span className="font-mono text-xs text-red-400">{step.number} / 03</span>
                <h3 className="mt-5 text-lg font-display font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{step.description}</p>
              </article>
            ))}
          </div>
          <div className="scroll-reveal mt-7">
            <Link
              to="/custom-orders"
              className="btn-crimson inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500"
            >
              <span>Start a custom project</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Live Catalog Section (Empty honestly until Admin adds products) */}
      <section className="relative overflow-hidden border-t border-white/[0.08] bg-[#0C0C0F]">
        <img
          src="/src/assets/images/bg_minecraft_systems_1795808232304.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/85 via-[#09090B]/75 to-[#09090B] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="scroll-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-red-400 mb-2">Digital Storefront</p>
              <h2 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-white">
                Released Products
              </h2>
            </div>
            <Link
              to="/products"
              className="text-sm font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1.5"
            >
              <span>Open full catalog</span>
              <ArrowRight className="w-4 h-4 text-red-500" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-72 rounded-xl border border-white/[0.06] bg-[#121217] animate-pulse" />
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#121217]/85 backdrop-blur-sm p-8 sm:p-12 text-center space-y-4">
              <img
                src="/assets/aistudio/logo-no-bg-ezgif.com-avif-to-png-converter_3514e973.png"
                alt="Rose Studio"
                className="w-10 h-10 mx-auto object-contain opacity-80"
              />
              <h3 className="text-xl font-display font-semibold text-white">
                First Releases In Development
              </h3>
              <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
                Our public catalog is preparing for launch. While our pre-built plugins, themes, and setups are being finalized, you can commission custom work directly or manage inventory in the Admin Console.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/custom-orders"
                  className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
                >
                  <span>Request Custom Commission</span>
                </Link>
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
                >
                  <span>Join Discord Updates</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredProducts.map((product) => {
                const catMeta = getCategoryMeta(product.category);
                return (
                  <Link
                    key={product.id}
                    to={buildProductPath(product.category, product.slug)}
                    className="group rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden hover:border-red-500/40 transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#09090B] border-b border-white/[0.06] overflow-hidden relative">
                      {product.thumbnailUrl ? (
                        <img
                          src={product.thumbnailUrl}
                          alt={product.name}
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
                        <h3 className="mt-1 text-base font-display font-semibold text-white group-hover:text-red-400 transition-colors">
                          {product.name}
                        </h3>
                        <p className="mt-1.5 text-sm text-zinc-400 line-clamp-2">
                          {product.shortDescription}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold text-white tabular-nums">
                          {formatPriceUsd(product.priceCents)}
                        </span>
                        <span className="text-xs font-medium text-red-400">View Details →</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Discord Community Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="scroll-reveal relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#121217] p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <img
            src="/src/assets/images/bg_studio_hero_1795808232984.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#121217]/95 via-[#121217]/80 to-[#121217]/40 pointer-events-none" />
          <div className="relative space-y-2 max-w-xl">
            <h2 className="text-2xl font-display font-semibold text-white">
              Join the Rose Studio Discord Community
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Get release announcements, pre-sales advice, direct engineer support, and custom commission updates on Discord.
            </p>
          </div>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="relative btn-crimson inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <span>Join Discord Server</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </section>
    </div>
  );
}
