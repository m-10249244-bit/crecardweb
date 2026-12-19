import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  canUserDraw,
  formatPackCountdown,
  formatPrizePrice,
  getPrizeTierBadgeClass,
  isPackExpired,
  normalizePrizeTier,
} from '../utils/drawLogic';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';
import { SlideAction462 } from './SlideAction462';

export function PackPrizesPage() {
  const {
    packs,
    prizes,
    user,
    selectedPackId,
    setSelectedPackId,
    setActiveView,
    drawPack,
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', onClick: () => setActiveView('home') },
          {
            label: 'Active Card Packs',
            onClick: () => {
              setSelectedPackId(null);
              setActiveView('packs');
            },
          },
          { label: pack.name, onClick: () => setActiveView('packs') },
          { label: 'Prize Pool' },
        ]}
      />

      {/* Header */}
      <div className="bg-[#E3F4FF] rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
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
          {user && pack.pityEnabled && pack.showPityNotice && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF2B2] border-2 border-[#141418] text-xs font-bold text-[#141418] tabular-nums">
              保底进度：{user.packDrawCounts?.[pack.id] ?? 0} / {pack.pityThreshold || 10}
            </div>
          )}
        </div>

        <div className="shrink-0 flex flex-col items-center">
          <SlideAction462
            label={
              !user
                ? 'Slide to login & draw'
                : eligibility.allowed
                ? 'Slide to draw (-1 Chance)'
                : expired
                ? 'Pack Ended'
                : !pack.isActive
                ? 'Pack Paused'
                : user.banned
                ? 'Account Banned'
                : 'No Chances Left'
            }
            doneLabel={user ? 'Opening!' : 'Sign In'}
            liveDoneText={`Drawing ${pack.name}`}
            ariaLabel={`Slide to draw from ${pack.name}`}
            disabled={Boolean(user) && !eligibility.allowed}
            onComplete={() => drawPack(pack)}
          />
        </div>
      </div>

      {/* Compact Prize Pool Grid */}
      {packPrizes.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-[#141418] p-10 text-center">
          <p className="text-base text-[#141418]/75">
            No prize artworks uploaded to this pack yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {packPrizes.map((prize) => {
            const tier = normalizePrizeTier(prize.tier);
            const prizeTitle = prize.name?.trim() || 'Collector Prize';
            const prizePrice = formatPrizePrice(prize.price);

            return (
              <div
                key={prize.id}
                className="bg-white rounded-2xl border-2 border-[#141418] shadow-[2px_2px_0_#141418] overflow-hidden text-left flex flex-col"
              >
                <div className="aspect-square w-full overflow-hidden bg-[#FFFCF7] border-b border-[#141418]/12 p-1.5">
                  <SafeArtwork
                    src={prize.imageUrl}
                    alt={prizeTitle}
                    fallbackBg="bg-transparent"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="px-2.5 py-2 space-y-1.5 bg-white">
                  <div className="text-xs text-[#141418] truncate leading-tight">
                    {prizeTitle}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
                    <span className="text-[#3C8EC9] tabular-nums truncate font-medium">
                      {prizePrice}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border border-[#141418] text-[10px] leading-none font-bold shrink-0 ${getPrizeTierBadgeClass(tier)}`}
                    >
                      {tier}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
