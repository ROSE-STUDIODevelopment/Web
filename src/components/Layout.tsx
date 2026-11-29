import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { PetalCanvas } from './PetalCanvas';

interface StudioBannerState {
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
}

function isExternalHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const [banner, setBanner] = useState<StudioBannerState | null>(null);
  const [dismissedText, setDismissedText] = useState<string | null>(null);

  const fetchSettings = useCallback(() => {
    fetch('/api/studio/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setBanner({
            announcementEnabled: Boolean(data.announcementEnabled),
            announcementText: String(data.announcementText || ''),
            announcementLink: String(data.announcementLink || '/products'),
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchSettings();
    const handler = () => fetchSettings();
    window.addEventListener('rose:settings-updated', handler);
    return () => window.removeEventListener('rose:settings-updated', handler);
  }, [fetchSettings]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  const showBanner =
    banner?.announcementEnabled && banner.announcementText.trim().length > 0 && dismissedText !== banner.announcementText;

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-zinc-100 relative">
      <PetalCanvas />
      {showBanner && banner && (
        <div className="relative z-40 h-9 bg-red-700/95 border-b border-red-500/40 px-4 flex items-center justify-center text-xs font-medium text-white">
          <div className="max-w-7xl w-full flex items-center justify-center gap-3 pr-6 truncate">
            {isExternalHttpUrl(banner.announcementLink) ? (
              <a
                href={banner.announcementLink}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline truncate"
              >
                {banner.announcementText}
              </a>
            ) : (
              <Link to={banner.announcementLink || '/products'} className="hover:underline truncate">
                {banner.announcementText}
              </Link>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss studio announcement"
            onClick={() => setDismissedText(banner.announcementText)}
            className="absolute right-3 p-1 text-red-100 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <Navbar />
      <main key={pathname} className="flex-1 relative z-20 page-enter">
        {children}
      </main>
      <Footer />
    </div>
  );
}
