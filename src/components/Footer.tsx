import React from 'react';
import { useStore, type LegalDocKey } from '../context/StoreContext';
import { CreLogo } from './CreLogo';

const FOOTER_LINKS: { key: LegalDocKey; label: string }[] = [
  { key: 'about', label: 'About CRE' },
  { key: 'support', label: 'Customer Support' },
  { key: 'faq', label: 'FAQ' },
  { key: 'privacy', label: 'Privacy Policy' },
  { key: 'terms', label: 'Terms & Conditions' },
];

export function Footer() {
  const { setActiveView, setSelectedPackId, setLegalModal } = useStore();

  return (
    <footer className="mt-16 border-t-[2.5px] border-[#141418] bg-[#E3F4FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <CreLogo compact />
            <p className="text-sm text-[#141418]/80 leading-relaxed">
              A cute, modern collectible card studio dedicated to pastel
              illustration curation, tactile 3D pack openings, and scheduled
              pack draws.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-3"
          >
            {FOOTER_LINKS.map((link) => (
              <button
                key={link.key}
                type="button"
                onClick={() => setLegalModal(link.key)}
                className="text-sm text-[#141418] hover:text-[#3C8EC9] hover:underline cursor-pointer whitespace-nowrap"
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6 border-t border-[#141418]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#141418]/75">
          <p>© 2026 CRE CARD Studio. Non-monetary collectible card showcase.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setSelectedPackId(null);
                setActiveView('packs');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:underline cursor-pointer"
            >
              Packs
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('warehouse');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:underline cursor-pointer"
            >
              Warehouse
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('profile');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:underline cursor-pointer"
            >
              Profile
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
