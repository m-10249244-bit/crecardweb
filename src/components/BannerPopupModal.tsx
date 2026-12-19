import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EyeOff, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SafeArtwork } from './CreLogo';

export function BannerPopupModal() {
  const {
    banners,
    bannerModalOpen,
    activeBannerId,
    closeBannerModal,
    setActiveView,
    setSelectedPackId,
  } = useStore();

  const activeBanners = useMemo(
    () => banners.filter((b) => b.active && Boolean(b.imageUrl)),
    [banners]
  );

  const banner = useMemo(() => {
    if (activeBannerId) {
      const exact = banners.find((b) => b.id === activeBannerId);
      if (exact && exact.imageUrl) return exact;
    }
    return activeBanners[0] ?? null;
  }, [activeBannerId, banners, activeBanners]);

  useEffect(() => {
    if (!bannerModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeBannerModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bannerModalOpen, closeBannerModal]);

  if (!bannerModalOpen || !banner) return null;

  const handleClose = () => {
    closeBannerModal(false);
  };

  const handleDismissForever = () => {
    closeBannerModal(true);
  };

  const handleImageClick = () => {
    closeBannerModal(false);
    if (banner.targetView === 'packs') {
      setSelectedPackId(null);
      setActiveView('packs');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setActiveView('home');
    }
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={banner.title || 'Event Banner'}
        className="fixed inset-0 z-50 bg-[#141418]/70 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={handleClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md space-y-3"
        >
          {/* Image-Only Banner Poster Card */}
          <div className="relative rounded-[28px] overflow-hidden border-[3px] border-[#141418] shadow-[0_24px_48px_rgba(20,20,24,0.38)] bg-[#FFFCF7]">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close banner popup"
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/95 border-2 border-[#141418] shadow-md flex items-center justify-center cursor-pointer hover:bg-[#FFD6E8] transition-colors"
            >
              <X className="w-4 h-4 text-[#141418]" />
            </button>

            <button
              type="button"
              onClick={handleImageClick}
              aria-label={banner.title || 'Open event banner'}
              className="block w-full bg-transparent border-0 p-0 cursor-pointer group focus-visible:outline-none"
            >
              <SafeArtwork
                src={banner.imageUrl}
                alt={banner.title || 'CRE CARD Event'}
                className="w-full max-h-[72vh] object-cover block transition-transform duration-300 group-hover:scale-[1.015]"
              />
            </button>
          </div>

          {/* Single Dismiss Action Button */}
          <div className="flex items-center justify-end px-2">
            <button
              type="button"
              onClick={handleDismissForever}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/95 hover:bg-[#FFD6E8] text-[#141418] border-2 border-[#141418] text-xs font-bold cursor-pointer transition-colors shadow-[2px_2px_0_#141418]"
            >
              <EyeOff className="w-3.5 h-3.5" />
              看了不再提醒
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
