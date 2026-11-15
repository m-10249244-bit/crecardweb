import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Lock, Play, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  canUserDraw,
  formatPackCountdown,
  formatPrizeProbability,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  isPackExpired,
} from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

export function PackPrizesPage() {
  const {
    packs,
    prizes,
    user,
    selectedPackId,
    setActiveView,
    drawPack,
    setSelectedPrizeDetail,
  } = useStore();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const pack =
    packs.find((p) => p.id === selectedPackId) || packs[0] || null;

  const packPrizes = useMemo(
    () => (pack ? prizes.filter((p) => p.packId === pack.id) : []),
    [prizes, pack]
  );

  const probabilityMap = useMemo(
    () => getPrizeNormalizedProbabilities(packPrizes),
    [packPrizes]
  );

  if (!pack) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-3xl text-[#141418]">Pack Not Found</h1>
        <button
          type="button"
          onClick={() => setActiveView('packs')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Packs
        </button>
      </div>
    );
  }

  const expired = isPackExpired(pack, nowMs);
  const countdownLabel = formatPackCountdown(pack.endsAt, nowMs);
  const eligibility = canUserDraw(user, pack, packPrizes, nowMs);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="bg-[#E3F4FF] rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveView('packs')}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Pack
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className="px-3 py-1 rounded-xl bg-[#EAE2FF] cre-outline text-[#141418]">
              {pack.series}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl cre-outline ${
                !pack.isActive || expired
                  ? 'bg-[#FFD6E8] text-[#141418]'
                  : 'bg-white text-[#141418]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {!pack.isActive ? 'Paused' : countdownLabel}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl text-[#141418]">
            {pack.name} — Prize Pool ({packPrizes.length})
          </h1>
        </div>

        <button
          type="button"
          onClick={() => drawPack(pack)}
          disabled={Boolean(user) && !eligibility.allowed}
          className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl cre-outline cre-shadow-sm cre-btn-press text-lg whitespace-nowrap shrink-0 ${
            !user || eligibility.allowed
              ? 'bg-[#9CD8FF] text-[#141418] cursor-pointer'
              : 'bg-[#F1F3F6] text-[#141418]/55 cursor-not-allowed'
          }`}
        >
          {!user ? (
            <>
              <Sparkles className="w-5 h-5" />
              Draw Pack
            </>
          ) : eligibility.allowed ? (
            <>
              <Play className="w-5 h-5 fill-[#141418]" />
              Draw Pack (-1)
            </>
          ) : (
            <>
              <Lock className="w-5 h-5" />
              {expired
                ? 'Ended'
                : !pack.isActive
                ? 'Paused'
                : user.banned
                ? 'Banned'
                : 'No Chances'}
            </>
          )}
        </button>
      </div>

      {/* Full-Page Prize Pool Artwork Grid */}
      {packPrizes.length === 0 ? (
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-12 text-center">
          <p className="text-base text-[#141418]/75">
            No prize artworks uploaded to this pack yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
          {packPrizes.map((prize) => {
            const pct = probabilityMap.get(prize.id) ?? 0;
            return (
              <button
                key={prize.id}
                type="button"
                onClick={() => setSelectedPrizeDetail(prize)}
                aria-label="Enlarge prize artwork"
                className="group bg-transparent rounded-3xl cre-outline cre-shadow overflow-hidden text-left cursor-pointer transition-transform duration-200 hover:-translate-y-1 flex flex-col"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-transparent border-b-[2.5px] border-[#141418] p-2">
                  <SafeArtwork
                    src={prize.imageUrl}
                    alt="Pack prize artwork"
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-[#FFD6E8] cre-outline text-xs text-[#141418] tabular-nums">
                    {formatPrizeProbability(pct)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#141418]/85 bg-white">
                  <span className="truncate">
                    {getFulfillmentLabel(prize.fulfillmentType)}
                  </span>
                  <span className="text-[#3C8EC9] tabular-nums shrink-0">
                    {formatPrizeProbability(pct)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
