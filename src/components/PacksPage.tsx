import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Clock,
  Layers,
  Lock,
  Play,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  canUserDraw,
  formatPackCountdown,
  formatPrizeProbability,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  isPackAvailableForDraw,
  isPackExpired,
} from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

const BASE_LOOP_COUNT = 8;
const TOTAL_LOOP_ITEMS = BASE_LOOP_COUNT * 3;
const INITIAL_CENTER_INDEX = BASE_LOOP_COUNT + Math.floor(BASE_LOOP_COUNT / 2);

export function PacksPage() {
  const {
    packs,
    prizes,
    user,
    selectedPackId,
    setSelectedPackId,
    drawPack,
    setAuthModalOpen,
    setSelectedPrizeDetail,
  } = useStore();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [centeredIndex, setCenteredIndex] = useState<number>(INITIAL_CENTER_INDEX);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, moved: false });
  const isAdjustingLoopRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedPack = selectedPackId
    ? packs.find((p) => p.id === selectedPackId) || null
    : null;

  const selectedPackPrizes = useMemo(
    () => (selectedPack ? prizes.filter((p) => p.packId === selectedPack.id) : []),
    [prizes, selectedPack]
  );

  const probabilityMap = useMemo(
    () => getPrizeNormalizedProbabilities(selectedPackPrizes),
    [selectedPackPrizes]
  );

  const updateCenteredIndexFromScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    const viewportCenter = el.scrollLeft + el.clientWidth / 2;
    let bestIdx = INITIAL_CENTER_INDEX;
    let bestDist = Infinity;
    for (let i = 0; i < TOTAL_LOOP_ITEMS; i += 1) {
      const btn = itemRefs.current[i];
      if (!btn) continue;
      const itemCenter = btn.offsetLeft + btn.offsetWidth / 2;
      const dist = Math.abs(itemCenter - viewportCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    setCenteredIndex(bestIdx);
  }, []);

  // Initialize infinite carousel at the middle set cleanly
  useEffect(() => {
    if (!selectedPack) return;
    const frame = window.requestAnimationFrame(() => {
      const el = carouselRef.current;
      const target = itemRefs.current[INITIAL_CENTER_INDEX];
      if (!el || !target) return;
      isAdjustingLoopRef.current = true;
      const targetLeft =
        target.offsetLeft + target.offsetWidth / 2 - el.clientWidth / 2;
      el.scrollLeft = Math.max(0, targetLeft);
      setCenteredIndex(INITIAL_CENTER_INDEX);
      window.requestAnimationFrame(() => {
        isAdjustingLoopRef.current = false;
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedPack?.id]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || isAdjustingLoopRef.current) return;

    const firstMiddle = itemRefs.current[BASE_LOOP_COUNT];
    const firstThird = itemRefs.current[BASE_LOOP_COUNT * 2];
    if (firstMiddle && firstThird) {
      const oneSetWidth = firstThird.offsetLeft - firstMiddle.offsetLeft;
      if (oneSetWidth > 0) {
        const middleCenterScrollLeft =
          firstMiddle.offsetLeft + oneSetWidth / 2 - el.clientWidth / 2;
        if (el.scrollLeft < middleCenterScrollLeft - oneSetWidth * 0.65) {
          isAdjustingLoopRef.current = true;
          el.scrollLeft += oneSetWidth;
          isAdjustingLoopRef.current = false;
        } else if (el.scrollLeft > middleCenterScrollLeft + oneSetWidth * 0.65) {
          isAdjustingLoopRef.current = true;
          el.scrollLeft -= oneSetWidth;
          isAdjustingLoopRef.current = false;
        }
      }
    }

    updateCenteredIndexFromScroll();
  };

  const centerItemAtIndex = (idx: number) => {
    const el = carouselRef.current;
    const target = itemRefs.current[idx];
    if (!el || !target) return;
    const targetLeft =
      target.offsetLeft + target.offsetWidth / 2 - el.clientWidth / 2;
    el.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
    setCenteredIndex(idx);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = carouselRef.current;
    if (!el) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = carouselRef.current;
    const state = dragStateRef.current;
    if (!el || !state.isDown) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      el.scrollLeft = state.startScrollLeft - dx;
    }
  };

  const handlePointerUpOrLeave = () => {
    dragStateRef.current.isDown = false;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Banned Banner if applicable */}
      {user?.banned && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FFD6E8] cre-outline p-4 flex items-center gap-3 text-sm text-[#141418]"
        >
          <Ban className="w-5 h-5 shrink-0" />
          <span>
            Your account is currently banned from drawing packs
            {user.banReason ? `: ${user.banReason}` : '.'}
          </span>
        </div>
      )}

      {/* VIEW 1: PACKS LIST (Left = Pack Image, Right = Pack Name + Enter Button) */}
      {!selectedPack ? (
        packs.length === 0 ? (
          <div className="bg-white rounded-3xl cre-outline cre-shadow p-12 text-center space-y-3">
            <Layers className="w-10 h-10 mx-auto text-[#141418]/60" />
            <h2 className="text-2xl text-[#141418]">No Packs Published Yet</h2>
            <p className="text-sm text-[#141418]/70">
              Packs configured from the Admin Dashboard will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {packs.map((pack) => {
              const available = isPackAvailableForDraw(pack, nowMs);
              const countdownLabel = formatPackCountdown(pack.endsAt, nowMs);

              return (
                <article
                  key={pack.id}
                  className={`bg-white rounded-3xl cre-outline cre-shadow p-5 sm:p-6 flex items-center gap-5 sm:gap-7 ${
                    !available ? 'opacity-85' : ''
                  }`}
                >
                  {/* Left: Pack Image Only */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPackId(pack.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-label={`Enter ${pack.name}`}
                    className="w-32 sm:w-44 aspect-[3/4] shrink-0 bg-transparent p-0 border-0 cursor-pointer transition-transform duration-300 hover:scale-[1.03]"
                  >
                    <SafeArtwork
                      src={pack.imageUrl}
                      alt={pack.name}
                      className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(20,20,24,0.14)]"
                    />
                  </button>

                  {/* Right: Pack Name + Button Below to Enter */}
                  <div className="flex-1 min-w-0 space-y-4">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#141418]/70">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{!pack.isActive ? 'Paused' : countdownLabel}</span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl text-[#141418] break-words">
                        {pack.name}
                      </h2>
                      <div className="text-xs text-[#141418]/65">
                        {pack.series}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPackId(pack.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-base cursor-pointer whitespace-nowrap"
                    >
                      Enter Pack
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* VIEW 2: PACK DETAIL (Top = Open Borderless Title/Info, Middle = Infinite Pack Strip + Draw Below, Bottom = Prizes) */
        (() => {
          const expired = isPackExpired(selectedPack, nowMs);
          const countdownLabel = formatPackCountdown(selectedPack.endsAt, nowMs);
          const eligibility = canUserDraw(user, selectedPack, selectedPackPrizes, nowMs);

          return (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedPackId(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to All Packs
                </button>

                {user ? (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white cre-outline text-sm text-[#141418]">
                    <Ticket className="w-4 h-4 text-[#3C8EC9]" />
                    <span className="tabular-nums">{user.drawChances}</span>
                    <span>Chances</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
                  >
                    Login to Draw
                  </button>
                )}
              </div>

              {/* TOP: Clean Open Title & Info (NO bordered box / 不要格子) */}
              <section className="text-center max-w-2xl mx-auto space-y-2.5 px-2">
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#141418]/75">
                  <span>{selectedPack.series}</span>
                  <span aria-hidden="true">·</span>
                  <span>{!selectedPack.isActive ? 'Paused' : countdownLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedPackPrizes.length} Prizes</span>
                </div>

                <h1 className="text-4xl sm:text-5xl text-[#141418]">
                  {selectedPack.name}
                </h1>

                <p className="text-base text-[#141418]/80 leading-relaxed">
                  {selectedPack.description}
                </p>

                {selectedPack.endsAt && (
                  <div className="text-xs text-[#141418]/65">
                    Ends: {new Date(selectedPack.endsAt).toLocaleString()}
                  </div>
                )}
              </section>

              {/* MIDDLE: Infinite Pack Strip (No Background, No Text, No Numbers, No Scrollbar, No Arrow Buttons) + Draw Button Below */}
              <section className="space-y-5" aria-label="Infinite pack selector">
                <div
                  ref={carouselRef}
                  data-testid="card-pick-carousel"
                  onScroll={handleCarouselScroll}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUpOrLeave}
                  onPointerCancel={handlePointerUpOrLeave}
                  onPointerLeave={handlePointerUpOrLeave}
                  className="cre-no-scrollbar flex items-center gap-5 sm:gap-8 overflow-x-auto py-6 px-[25%] sm:px-[32%] cursor-grab active:cursor-grabbing select-none"
                >
                  {Array.from({ length: TOTAL_LOOP_ITEMS }, (_, idx) => {
                    const isSelected = idx === centeredIndex;
                    return (
                      <button
                        key={idx}
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => {
                          if (dragStateRef.current.moved) {
                            dragStateRef.current.moved = false;
                            return;
                          }
                          centerItemAtIndex(idx);
                        }}
                        aria-label={`Select pack ${idx + 1}`}
                        aria-pressed={isSelected}
                        className={`shrink-0 w-36 sm:w-44 aspect-[3/4] bg-transparent border-0 p-0 cursor-pointer transition-all duration-300 ease-out ${
                          isSelected
                            ? 'scale-110 sm:scale-115 opacity-100 drop-shadow-[0_18px_28px_rgba(20,20,24,0.22)] z-10'
                            : 'scale-90 opacity-75 hover:opacity-95 drop-shadow-[0_8px_14px_rgba(20,20,24,0.12)]'
                        }`}
                      >
                        <SafeArtwork
                          src={selectedPack.imageUrl}
                          alt={selectedPack.name}
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Selected Pack Draw Action Displayed Directly Below */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => drawPack(selectedPack)}
                    disabled={Boolean(user) && !eligibility.allowed}
                    className={`inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl cre-outline cre-shadow-sm cre-btn-press text-lg whitespace-nowrap ${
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
                          : !selectedPack.isActive
                          ? 'Paused'
                          : user.banned
                          ? 'Banned'
                          : 'No Chances'}
                      </>
                    )}
                  </button>

                  {user && !eligibility.allowed && eligibility.reason && (
                    <p className="text-sm text-[#B91C1C] text-center">
                      {eligibility.reason}
                    </p>
                  )}
                </div>
              </section>

              {/* BOTTOM: Prizes Listed Directly Below with Images */}
              <section className="space-y-4 pt-2" aria-label="Pack prizes">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-2xl sm:text-3xl text-[#141418]">
                    Pack Prizes ({selectedPackPrizes.length})
                  </h2>
                  <span className="text-xs text-[#141418]/70">
                    Click any prize image to inspect details
                  </span>
                </div>

                {selectedPackPrizes.length === 0 ? (
                  <div className="bg-white rounded-3xl cre-outline cre-shadow p-10 text-center text-sm text-[#141418]/75">
                    No prize artworks uploaded to this pack yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                    {selectedPackPrizes.map((prize) => {
                      const pct = probabilityMap.get(prize.id) ?? 0;
                      return (
                        <button
                          key={prize.id}
                          type="button"
                          onClick={() => setSelectedPrizeDetail(prize)}
                          aria-label="Inspect prize artwork"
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
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#141418]/85 bg-white/95">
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
              </section>
            </div>
          );
        })()
      )}
    </div>
  );
}
