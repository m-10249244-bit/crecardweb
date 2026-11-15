import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, PackageOpen, Ticket, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PageView } from '../types/cre';
import { CreLogo } from './CreLogo';

const NAV_ITEMS: { id: PageView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'packs', label: 'Packs' },
  { id: 'warehouse', label: 'Warehouse' },
  { id: 'activity', label: 'Activity' },
  { id: 'profile', label: 'Profile' },
];

export function Navbar() {
  const {
    activeView,
    setActiveView,
    setSelectedPackId,
    user,
    warehouseItems,
    setAuthModalOpen,
  } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const storedCount = user
    ? warehouseItems.filter((w) => w.uid === user.uid && w.status === 'stored').length
    : 0;

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const navigate = (view: PageView) => {
    if (view === 'packs') {
      setSelectedPackId(null);
    }
    setActiveView(view);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FFFCF7]/95 backdrop-blur-sm border-b-[2.5px] border-[#141418]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] grid grid-cols-3 items-center gap-3 sm:gap-6">
          {/* Zone 1 (Left): Menu Trigger (Collapsed by Default on All Viewports) */}
          <div className="flex items-center justify-self-start">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#E3F4FF] cre-outline cre-shadow-sm cre-btn-press cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Zone 2 (Center): Centered Brand Logo Only (No Company Name) */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="justify-self-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141418] rounded-xl"
            aria-label="Home"
          >
            <CreLogo showText={false} />
          </button>

          {/* Zone 3 (Right): Balanced Spacer (Actions Placed Inside Collapsible Menu) */}
          <div aria-hidden="true" className="justify-self-end w-11" />
        </div>
      </header>

      {/* Top-Left Floating Popup Menu with Page Backdrop Blur */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 bg-[#141418]/20 backdrop-blur-md"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ opacity: 0, scale: 0.92, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-4 left-4 sm:left-6 w-[min(320px,calc(100vw-2rem))] rounded-3xl bg-[#FFFCF7] cre-outline cre-shadow-lg p-5 space-y-4 origin-top-left"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-lg text-[#141418]">Menu</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu popup"
                  className="w-9 h-9 rounded-xl bg-[#E3F4FF] cre-outline flex items-center justify-center cursor-pointer hover:bg-[#9CD8FF] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav aria-label="Primary navigation" className="space-y-2">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    activeView === item.id ||
                    (item.id === 'packs' && activeView === 'pack-prizes') ||
                    (item.id === 'profile' && activeView === 'admin');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full text-left px-4 py-3 rounded-2xl text-base cre-outline transition-colors cursor-pointer flex items-center justify-between ${
                        isActive
                          ? 'bg-[#9CD8FF] cre-shadow-sm text-[#141418]'
                          : 'bg-white hover:bg-[#E3F4FF] text-[#141418]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.id === 'warehouse' && storedCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#EAE2FF] border border-[#141418] text-xs tabular-nums">
                          {storedCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="pt-2 border-t-[2px] border-[#141418]/15 space-y-2.5">
                {user ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('warehouse')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#EAE2FF] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
                      >
                        <PackageOpen className="w-4 h-4" />
                        <span className="tabular-nums">{storedCount} Stored</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('packs')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
                      >
                        <Ticket className="w-4 h-4" />
                        <span className="tabular-nums">{user.drawChances} Chances</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('profile')}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#E3F4FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer truncate"
                    >
                      Signed in: {user.displayName}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-base cursor-pointer"
                  >
                    Login / Sign Up
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
