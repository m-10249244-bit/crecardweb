import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Maximize2, Sparkles, X, ZoomOut } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatPackCountdown,
  formatPrizePrice,
  formatPrizeProbability,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  getPrizeTierBadgeClass,
  normalizePrizeTier,
  resolveEffectiveFulfillment,
} from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

export function CardDetailModal() {
  const {
    selectedPrizeDetail,
    setSelectedPrizeDetail,
    packs,
    prizes,
    setActiveView,
  } = useStore();
  const [enlarged, setEnlarged] = useState(false);

  const packPrizes = useMemo(
    () =>
      selectedPrizeDetail
        ? prizes.filter((p) => p.packId === selectedPrizeDetail.packId)
        : [],
    [prizes, selectedPrizeDetail]
  );
  const probMap = useMemo(
    () => getPrizeNormalizedProbabilities(packPrizes),
    [packPrizes]
  );

  if (!selectedPrizeDetail) return null;

  const prize = selectedPrizeDetail;
  const parentPack = packs.find((p) => p.id === prize.packId) || packs[0];
  const probLabel = formatPrizeProbability(probMap.get(prize.id) ?? 0);
  const effectiveClaimMode = resolveEffectiveFulfillment(
    parentPack?.fulfillmentType,
    prize.fulfillmentType
  );

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Prize artwork preview"
        className="fixed inset-0 z-40 bg-[#141418]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-[#FFFCF7] rounded-3xl cre-outline cre-shadow-lg max-w-3xl w-full overflow-hidden my-auto"
        >
          {/* Header Bar */}
          <div className="px-6 py-4 bg-[#E3F4FF] border-b-[2.5px] border-[#141418] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-[#141418]/75 truncate">
                {parentPack?.name || 'CRE Pack'} · {parentPack?.series || 'CRE Studio Series'}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`px-2 py-0.5 rounded-md border border-[#141418] text-xs font-bold shrink-0 ${getPrizeTierBadgeClass(prize.tier)}`}
                >
                  {normalizePrizeTier(prize.tier)}
                </span>
                <h2 className="text-2xl text-[#141418] truncate">
                  {prize.name?.trim() || 'Collector Prize'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEnlarged(false);
                setSelectedPrizeDetail(null);
              }}
              aria-label="Close prize detail modal"
              className="w-10 h-10 rounded-xl bg-white cre-outline flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Two-Column Body */}
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Left Large Click-to-Enlarge Artwork */}
            <div className="md:col-span-6 space-y-3">
              <button
                type="button"
                onClick={() => setEnlarged(true)}
                aria-label="Enlarge prize artwork"
                className="group relative block w-full aspect-[3/4] rounded-2xl cre-outline cre-shadow overflow-hidden bg-transparent p-2 cursor-zoom-in"
              >
                <SafeArtwork
                  src={prize.imageUrl}
                  alt={prize.name?.trim() || (parentPack ? `${parentPack.name} prize artwork` : 'Prize artwork')}
                  className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 cre-outline text-xs text-[#141418]">
                  <Maximize2 className="w-3.5 h-3.5" />
                  Click to Enlarge
                </span>
              </button>
            </div>

            {/* Right Pack Context & Action */}
            <div className="md:col-span-6 space-y-6">
              <div className="space-y-2">
                <h3 className="text-xl text-[#141418]">
                  {prize.name?.trim() || 'Pack Prize Pool Artwork'}
                </h3>
                <p className="text-sm text-[#141418]/80 leading-relaxed">
                  {parentPack?.description ||
                    'Draw from this pack on the Packs page to reveal one of its featured prizes.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-white rounded-2xl cre-outline p-4">
                <div>
                  <div className="text-xs text-[#141418]/65">Prize Price</div>
                  <div className="text-base text-[#3C8EC9] mt-0.5 tabular-nums truncate">
                    {formatPrizePrice(prize.price)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#141418]/65">Tier</div>
                  <div className="text-base text-[#141418] mt-0.5">
                    {normalizePrizeTier(prize.tier)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#141418]/65">Draw Chance</div>
                  <div className="text-base text-[#141418] mt-0.5 tabular-nums">
                    {probLabel}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#141418]/65">Claim Option</div>
                  <div className="text-base text-[#141418] mt-0.5 truncate">
                    {getFulfillmentLabel(effectiveClaimMode)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#141418]/65">Pack Edition</div>
                  <div className="text-base text-[#141418] mt-0.5 truncate">
                    {parentPack?.name || 'CRE Edition'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#141418]/65">Draw Window</div>
                  <div className="text-base text-[#141418] mt-0.5">
                    {parentPack ? formatPackCountdown(parentPack.endsAt) : 'Open'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEnlarged(false);
                    setSelectedPrizeDetail(null);
                    setActiveView('packs');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-base cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Go to Packs to Draw
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Enlarged Full-Viewport Lightbox View */}
      {enlarged && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged prize artwork"
          onClick={() => setEnlarged(false)}
          className="fixed inset-0 z-50 bg-[#141418]/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-md w-full"
          >
            <button
              type="button"
              onClick={() => setEnlarged(false)}
              aria-label="Close enlarged view"
              className="absolute -top-12 right-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-[#141418] cre-outline text-sm cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
              Close Zoom
            </button>
            <div className="rounded-3xl cre-outline cre-shadow-lg overflow-hidden bg-transparent aspect-[3/4]">
              <SafeArtwork
                src={prize.imageUrl}
                alt="Enlarged prize artwork"
                className="w-full h-full object-contain"
              />
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}
