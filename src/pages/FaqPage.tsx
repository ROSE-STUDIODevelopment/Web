import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { usePageSeo } from '../hooks/usePageSeo';
import { DISCORD_INVITE_URL } from '../components/Navbar';

interface FaqItem {
  question: string;
  answer: string;
  group: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    group: 'Licensing & Activation',
    question: 'How are Rose Studio licenses delivered after PayPal Sandbox checkout?',
    answer:
      'Immediately after PayPal Sandbox order capture completes, unique ROSE-XXXX license keys and download packages appear inside your Client Dashboard under Licenses & Downloads.',
  },
  {
    group: 'Licensing & Activation',
    question: 'Can I bind or update my Minecraft server IP or Pterodactyl panel domain later?',
    answer:
      'Yes. Inside /dashboard/licenses you can bind or update your active server IP or panel domain at any time. If you migrate hosts and need an administrative reset, our team can also clear bindings from the support desk.',
  },
  {
    group: 'Payments & Promo Codes',
    question: 'How does PayPal Sandbox integration work on Rose Studio?',
    answer:
      'Rose Studio supports both live PayPal Sandbox REST API credentials (via server-side secrets) and instant Sandbox Test Checkout so you can validate order creation, promo codes, payment capture, and automatic license provisioning end-to-end.',
  },
  {
    group: 'Payments & Promo Codes',
    question: 'Where do I apply a discount or promo code?',
    answer:
      'Enter an active promotional code directly inside the PayPal Sandbox summary card on /checkout before initiating your PayPal order. Valid discounts are calculated server-side and recorded on your invoice.',
  },
  {
    group: 'Custom Commissions',
    question: 'How do custom Minecraft setups, Java plugins, bots, and theme quotes work?',
    answer:
      'Submit your technical brief on /custom-orders. Once our engineers review scope and compatibility, we post a transparent USD quote and timeline directly to /dashboard/commissions where you can pay via PayPal Sandbox.',
  },
  {
    group: 'Compatibility & Support',
    question: 'Which server platforms and Pterodactyl versions do you target?',
    answer:
      'Minecraft plugins target Paper, Folia, Spigot, and Velocity (1.20–1.21+). Pterodactyl themes and addons target modern 1.11+ panel installations with clean Tailwind/React asset builds and installation docs.',
  },
];

export function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [selectedGroup, setSelectedGroup] = useState<string>('All');

  usePageSeo({
    title: 'FAQ, Licensing & PayPal Sandbox Guide | Rose Studio',
    description:
      'Answers on Rose Studio software licensing, server IP bindings, PayPal Sandbox testing, custom commissions, and Pterodactyl installation.',
    keywords:
      'Rose Studio FAQ, Minecraft plugin licensing, Pterodactyl theme installation, PayPal Sandbox checkout',
    canonicalPath: '/faq',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  });

  const groups = ['All', 'Licensing & Activation', 'Payments & Promo Codes', 'Custom Commissions', 'Compatibility & Support'];
  const visibleItems =
    selectedGroup === 'All' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.group === selectedGroup);

  return (
    <div className="pb-16 space-y-10">
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/src/assets/images/bg_pterodactyl_panel_1795808234298.jpg"
            alt="Rose Studio technical documentation and licensing FAQ"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/75 to-[#09090B]/35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/40 via-transparent to-[#09090B]" />
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-3">
          <p className="text-xs font-medium text-red-400">Knowledge Base</p>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
            Frequently Asked Questions
          </h1>
          <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-2xl">
            Everything you need to know about Rose Studio license keys, server IP bindings, PayPal Sandbox testing, and bespoke build commissions.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => {
                setSelectedGroup(group);
                setOpenIndex(0);
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                selectedGroup === group
                  ? 'bg-red-600 text-white'
                  : 'bg-[#121217] text-zinc-400 border border-white/[0.08] hover:text-white'
              }`}
            >
              {group}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {visibleItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.question}
                className="rounded-xl border border-white/[0.08] bg-[#121217] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-red-400 mb-0.5">{item.group}</p>
                    <h2 className="text-base font-display font-semibold text-white">{item.question}</h2>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-red-400' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 pt-1 text-sm text-zinc-300 leading-relaxed border-t border-white/[0.06]">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-display font-semibold text-white">Still need engineering help?</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Open a ticket inside your Client Dashboard or reach Rose Studio engineers directly on Discord.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/dashboard/tickets"
              className="btn-crimson px-4 py-2.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg"
            >
              Open Support Ticket
            </Link>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 text-xs font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
            >
              Join Discord
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
