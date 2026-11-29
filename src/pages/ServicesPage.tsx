import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageSeo } from '../hooks/usePageSeo';
import { PRODUCT_CATEGORIES } from '../shared/catalog';

const SERVICE_DELIVERABLES: Record<string, string[]> = {
  'minecraft-servers': [
    'Velocity / BungeeCord proxy architecture & firewall hardening',
    'Custom economy, ranks, crates, and balanced gameplay loops',
    'Spark profiler optimization & async chunk configuration',
  ],
  'minecraft-plugins': [
    'Clean Paper, Folia & Spigot Java 21 architecture',
    'Asynchronous SQLite / MySQL data layers with zero main-thread lag',
    'PlaceholderAPI hooks, MiniMessage formatting & full source delivery options',
  ],
  websites: [
    'Multi-page SEO-optimized React & Node.js applications',
    'Tebex / PayPal storefronts, client dashboards & admin CMS',
    'Schema.org structured data, sitemaps & sub-second asset delivery',
  ],
  'discord-bots': [
    'Slash-command ticket systems with transcript archiving',
    'Minecraft ↔ Discord account linking & live status embeds',
    'Automated moderation, role sync & audit logging',
  ],
  'pterodactyl-themes': [
    'Responsive dark-mode UI built for desktop and mobile operators',
    'Custom crimson/obsidian design tokens & legible typography',
    'Clean installation scripts compatible with Pterodactyl 1.11+',
  ],
  'pterodactyl-addons': [
    'Automated modpack, plugin & version installers',
    'Backup managers, scheduled task extensions & billing integrations',
    'Modular blueprint/controller patches with upgrade safety',
  ],
};

const SERVICE_BACKGROUNDS: Record<string, string> = {
  'minecraft-servers': '/src/assets/images/bg_voxel_citadel_night_1795810768464.jpg',
  'minecraft-plugins': '/src/assets/images/bg_minecraft_systems_1795808232304.jpg',
  websites: '/src/assets/images/bg_web_discord_1795808233846.jpg',
  'discord-bots': '/src/assets/images/bg_studio_hero_1795808232984.jpg',
  'pterodactyl-themes': '/src/assets/images/bg_pterodactyl_panel_1795808234298.jpg',
  'pterodactyl-addons': '/src/assets/images/bg_datacenter_crimson_1795810770276.jpg',
};

export function ServicesPage() {
  usePageSeo({
    title: 'Services – Minecraft, Discord, Web & Pterodactyl | Rose Studio',
    description:
      'Explore custom Minecraft server engineering, Java plugin development, Discord bot automation, web platforms, and Pterodactyl panel themes.',
    keywords:
      'Minecraft server commissions, custom Java plugins, Discord bot developer, Pterodactyl themes, Pterodactyl addons, gaming websites',
    canonicalPath: '/services',
  });

  return (
    <div className="pb-20">
      {/* Header Banner */}
      <section className="relative border-b border-white/[0.08] overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/bg_datacenter_crimson_1795810770276.jpg"
            alt="Rose Studio crimson datacenter infrastructure"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/70 to-[#09090B]/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/40 via-transparent to-[#09090B]" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <p className="text-xs font-medium text-red-400 mb-2">Studio Capabilities</p>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white max-w-2xl text-balance">
            Six engineering disciplines crafted for high-uptime networks.
          </h1>
          <p className="mt-4 text-base text-zinc-200 max-w-2xl leading-relaxed">
            Whether you need a turnkey product from our catalog or a ground-up custom commission, every deliverable is built for reliability, clean code, and long-term maintainability.
          </p>
        </div>
      </section>

      {/* Disciplines Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PRODUCT_CATEGORIES.map((cat, idx) => {
            const num = String(idx + 1).padStart(2, '0');
            const deliverables = SERVICE_DELIVERABLES[cat.slug] ?? [];
            const cardBg =
              SERVICE_BACKGROUNDS[cat.slug] ||
              '/src/assets/images/bg_crimson_silk_abstract_1795810769809.jpg';

            return (
              <article
                key={cat.slug}
                className="group relative rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden flex flex-col justify-between"
              >
                <div className="relative h-40 border-b border-white/[0.06] overflow-hidden">
                  <img
                    src={cardBg}
                    alt={`${cat.label} engineering environment`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-75 group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121217] via-[#121217]/35 to-transparent" />
                  <div className="absolute bottom-3 left-6 right-6 flex items-center justify-between text-xs text-zinc-300">
                    <span className="font-medium text-red-400">{num}. {cat.label}</span>
                    <span className="tabular-nums">Turnaround: {cat.turnaround}</span>
                  </div>
                </div>

                <div className="p-6 sm:p-8 pt-5 flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <h2 className="text-xl font-display font-semibold text-white">{cat.label}</h2>
                    <p className="text-sm text-zinc-300 leading-relaxed">{cat.description}</p>
                    <ul className="space-y-2 pt-2 border-t border-white/[0.06] text-sm text-zinc-400">
                      {deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span className="text-red-500 mt-0.5" aria-hidden="true">—</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-zinc-400">
                      Custom builds from <span className="font-mono text-white font-semibold tabular-nums">{cat.startingPrice}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/products/${cat.slug}`}
                        className="text-xs font-medium text-zinc-300 hover:text-white transition-colors"
                      >
                        View Products
                      </Link>
                      <Link
                        to={`/custom-orders?category=${cat.slug}`}
                        className="btn-crimson inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
                      >
                        <span>Request Quote</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
