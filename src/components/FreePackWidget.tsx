import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { canClaimWelcomeFreePack, isPackAvailableForDraw } from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

export function FreePackWidget() {
  const {
    user,
    packs,
    freePackConfig,
    activeView,
    openingTarget,
    authModalOpen,
    redPacketModalOpen,
    dailyCheckInModalOpen,
    freePackModalOpen,
    setFreePackModalOpen,
    tourOpen,
  } = useStore();

  const [dismissed, setDismissed] = useState(false);

  // Only show when enabled and to guests or collectors who haven't claimed their Free Pack yet
  const isEligibleToSee = freePackConfig.enabled && (!user || !user.welcomePackClaimed);
  const hideForOverlay =
    activeView !== 'home' ||
    Boolean(openingTarget) ||
    authModalOpen ||
    redPacketModalOpen ||
    dailyCheckInModalOpen ||
    freePackModalOpen;

  if (!isEligibleToSee || dismissed || hideForOverlay) return null;

  const configuredPack = freePackConfig.packId
    ? packs.find((p) => p.id === freePackConfig.packId)
    : null;
  const previewPacks = configuredPack ? [configuredPack] : packs.slice(0, 3);

  return (
    <div
      data-tour="free-pack-widget"
      className="fixed bottom-4 right-3 sm:bottom-6 sm:right-6 z-30 flex flex-col items-end select-none"
    >
      <div className="relative group">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss Free Pack widget"
          className="absolute -top-2 -right-2 z-20 w-6 h-6 rounded-full bg-[#141418] text-white border-2 border-[#FFFCF7] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
        >
          <X className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={() => setFreePackModalOpen(true)}
          aria-label="Open New User Free Pack"
          className={`flex flex-col items-center cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141418] rounded-2xl ${
            tourOpen ? 'pointer-events-none' : ''
          }`}
        >
          {/* Fanned mini pack stack (or Admin's designated single pack) */}
          <div className="relative w-[84px] h-[64px] flex items-end justify-center pointer-events-none">
            {previewPacks.length === 1 ? (
              <div className="w-12 aspect-[3/4] z-10 drop-shadow-lg transition-transform duration-200 group-hover:-translate-y-1">
                <SafeArtwork
                  src={previewPacks[0].imageUrl}
                  alt={previewPacks[0].name}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <>
                {previewPacks[0] && (
                  <div className="w-10 aspect-[3/4] -rotate-12 -mr-3 translate-y-1 drop-shadow-md transition-transform duration-200 group-hover:-rotate-16">
                    <SafeArtwork
                      src={previewPacks[0].imageUrl}
                      alt={previewPacks[0].name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                {previewPacks[1] && (
                  <div className="w-11 aspect-[3/4] z-10 drop-shadow-lg transition-transform duration-200 group-hover:-translate-y-1">
                    <SafeArtwork
                      src={previewPacks[1].imageUrl}
                      alt={previewPacks[1].name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                {previewPacks[2] && (
                  <div className="w-10 aspect-[3/4] rotate-12 -ml-3 translate-y-1 drop-shadow-md transition-transform duration-200 group-hover:rotate-16">
                    <SafeArtwork
                      src={previewPacks[2].imageUrl}
                      alt={previewPacks[2].name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <span className="-mt-1.5 relative z-10 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FFD6E8] via-[#FFF2B2] to-[#9CD8FF] text-[#141418] font-bold text-xs tracking-wider uppercase border-2 border-[#141418] shadow-[2.5px_2.5px_0px_#141418] group-hover:-translate-y-0.5 transition-transform whitespace-nowrap">
            FREE PACK
          </span>
        </button>
      </div>
    </div>
  );
}

export function FreePackModal() {
  const {
    user,
    packs,
    prizes,
    freePackConfig,
    freePackModalOpen,
    setFreePackModalOpen,
    claimWelcomeFreePack,
    setAuthModalOpen,
  } = useStore();

  const availablePacks = useMemo(
    () =>
      packs.filter(
        (p) =>
          isPackAvailableForDraw(p) && prizes.some((pr) => pr.packId === p.id)
      ),
    [packs, prizes]
  );

  const lockedPack = useMemo(
    () =>
      freePackConfig.packId
        ? packs.find((p) => p.id === freePackConfig.packId) || null
        : null,
    [packs, freePackConfig.packId]
  );

  const [selectedPackId, setSelectedPackId] = useState<string>(
    () => lockedPack?.id || availablePacks[0]?.id || ''
  );
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (lockedPack) {
      setSelectedPackId(lockedPack.id);
    } else if (!selectedPackId && availablePacks[0]) {
      setSelectedPackId(availablePacks[0].id);
    }
  }, [lockedPack, availablePacks, selectedPackId]);

  useEffect(() => {
    if (!freePackModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFreePackModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [freePackModalOpen, setFreePackModalOpen]);

  if (!freePackModalOpen) return null;

  const eligibility = canClaimWelcomeFreePack(user);

  const handleClaim = async () => {
    if (opening) return;
    if (!user) {
      setFreePackModalOpen(false);
      setAuthModalOpen(true);
      return;
    }
    if (!eligibility.allowed) return;
    setOpening(true);
    await claimWelcomeFreePack(lockedPack?.id || selectedPackId || availablePacks[0]?.id);
    setOpening(false);
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New Collector Free Welcome Pack"
        className="fixed inset-0 z-50 bg-[#141418]/70 flex items-center justify-center p-4 overflow-y-auto"
        onClick={() => setFreePackModalOpen(false)}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg rounded-3xl bg-[#FFFCF7] cre-outline cre-shadow-lg overflow-hidden my-auto"
        >
          <div className="px-6 py-4 bg-gradient-to-r from-[#FFD6E8] via-[#FFF2B2] to-[#9CD8FF] border-b-[2.5px] border-[#141418] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#141418]" />
              <h2 className="text-xl sm:text-2xl text-[#141418]">
                New Collector Free Pack
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFreePackModalOpen(false)}
              aria-label="Close Free Pack modal"
              className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer hover:bg-[#E3F4FF]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {!freePackConfig.enabled ? (
              <div className="p-4 rounded-2xl bg-[#EAE2FF] cre-outline text-sm text-center text-[#141418]">
                The New Collector Free Pack event is currently paused by Studio Admin.
              </div>
            ) : (
              <>
                <p className="text-sm text-[#141418]/80 leading-relaxed">
                  {lockedPack
                    ? `Welcome to CRE CARD! Studio Admin prepared "${lockedPack.name}" as your complimentary 1-time New Collector gift pack — no Draw Chances needed.`
                    : user
                    ? 'Welcome to CRE CARD! Pick any active booster pack below to rip open your complimentary 1-time New Collector Free Pack without using your Draw Chances.'
                    : 'Sign up or log in to claim 1 complimentary CRE CARD booster pack! Your pulled card is saved directly in your Warehouse.'}
                </p>

                {/* Pack Showcase (Locked by Admin vs Collector Choice) */}
                {lockedPack ? (
                  <div className="rounded-2xl bg-gradient-to-br from-[#FFF4FA] via-white to-[#EBF7FF] cre-outline p-5 flex items-center gap-5">
                    <div className="w-24 aspect-[3/4] shrink-0">
                      <SafeArtwork
                        src={lockedPack.imageUrl}
                        alt={lockedPack.name}
                        className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(20,20,24,0.16)]"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#3C8EC9]">
                        {lockedPack.series}
                      </div>
                      <div className="text-xl text-[#141418] truncate">
                        {lockedPack.name}
                      </div>
                      <p className="text-xs text-[#141418]/75 line-clamp-2">
                        {lockedPack.description}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {availablePacks.slice(0, 3).map((pack) => {
                      const isSelected =
                        (selectedPackId || availablePacks[0]?.id) === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => setSelectedPackId(pack.id)}
                          className={`rounded-2xl p-2.5 flex flex-col items-center gap-2 text-center cre-outline transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#E3F4FF] -translate-y-0.5 cre-shadow-sm'
                              : 'bg-white hover:bg-[#FFF4FA]'
                          }`}
                        >
                          <SafeArtwork
                            src={pack.imageUrl}
                            alt={pack.name}
                            className="w-20 aspect-[3/4] object-contain"
                          />
                          <span className="text-xs text-[#141418] line-clamp-1">
                            {pack.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {user && user.welcomePackClaimed ? (
                  <div className="p-3.5 rounded-2xl bg-[#EAE2FF] cre-outline text-sm text-center text-[#141418]">
                    You have already opened your New Collector Free Pack!
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleClaim}
                    disabled={opening}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFD6E8] via-[#FFF2B2] to-[#9CD8FF] hover:brightness-95 text-[#141418] font-bold text-base cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                    {!user
                      ? 'Sign Up / Login to Claim Free Pack'
                      : opening
                        ? 'Preparing Free Pack...'
                        : 'Open My Free Pack Now'}
                  </button>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
