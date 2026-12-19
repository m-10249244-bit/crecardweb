import React from 'react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { setActiveView, setSelectedPackId } = useStore();

  return (
    <footer className="mt-16 border-t-[2.5px] border-[#141418] bg-[#E3F4FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#141418]/75">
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
