import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Clock,
  Layers,
  Ticket,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  canUserDraw,
  formatPackCountdown,
  formatPrizePrice,
  getPrizeTierBadgeClass,
  getUsablePackChances,
  isPackAvailableForDraw,
  isPackExpired,
  normalizePrizeTier,
} from '../utils/drawLogic';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';
import { SlideAction462 } from './SlideAction462';

const BASE_LOOP_COUNT = 8;
const TOTAL_LOOP_ITEMS = BASE_LOOP_COUNT * 3;
const INITIAL_CENTER_INDEX = BASE_LOOP_COUNT + Math.floor(BASE_LOOP_COUNT / 2);

export function PacksPage() {
  const {
    packs,
    prizes,
    user,
    pageOverrides,
    selectedPackId,
    setSelectedPackId,
    setActiveView,
    drawPack,
    setAuthModalOpen,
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

  const listTitleOv = pageOverrides.find((o) => o.id === 'packs.listTitle');
  const enterBtnOv = pageOverrides.find((o) => o.id === 'packs.enterBtn');
  const prizesHeadingOv = pageOverrides.find((o) => o.id === 'packs.prizesHeading');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <Breadcrumb
        items={[
          {
            label: 'Home',
            onClick: () => {
              setSelectedPackId(null);
              setActiveView('home');
            },
          },
          {
            label: listTitleOv?.text || 'Active Card Packs',
            onClick: selectedPack ? () => setSelectedPackId(null) : undefined,
          },
          ...(selectedPack ? [{ label: selectedPack.name }] : []),
        ]}
      />
      {!selectedPack && !listTitleOv?.hidden && (
        <h1 className="text-2xl sm:text-3xl text-[#141418]">
          {listTitleOv?.text || 'Active Card Packs'}
        </h1>
      )}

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

                    {!enterBtnOv?.hidden && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPackId(pack.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-base cursor-pointer whitespace-nowrap"
                      >
                        {enterBtnOv?.text || 'Enter Pack'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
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
              {/* TOP: Revamped Open Header (No redundant Back button, Ends timestamp, or Fulfillment clutter) */}
              <section className="relative pt-1 text-center max-w-3xl mx-auto space-y-3 px-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-[#141418]/75">
                    <span>{selectedPack.series}</span>
                    <span aria-hidden="true">·</span>
                    <span>{!selectedPack.isActive ? 'Paused' : countdownLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{selectedPackPrizes.length} Prizes</span>
                  </div>

                  {user ? (
                    <div className="inline-flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white cre-outline cre-shadow-sm text-xs font-bold text-[#141418]">
                        <Ticket className="w-4 h-4 text-[#3C8EC9]" />
                        <span className="tabular-nums">
                          {getUsablePackChances(user, selectedPack.id).total}
                        </span>
                        <span>Chances</span>
                      </div>
                      {selectedPack.pityEnabled && selectedPack.showPityNotice && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF2B2] border-2 border-[#141418] text-xs font-bold text-[#141418] tabular-nums">
                          保底进度：{user.packDrawCounts?.[selectedPack.id] ?? 0} /{' '}
                          {selectedPack.pityThreshold || 10}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-4 py-1.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs font-bold cursor-pointer"
                    >
                      Login to Draw
                    </button>
                  )}
                </div>

                <h1 className="text-4xl sm:text-5xl text-[#141418] leading-tight">
                  {selectedPack.name}
                </h1>

                {selectedPack.description && (
                  <p className="text-sm sm:text-base text-[#141418]/80 leading-relaxed max-w-xl mx-auto">
                    {selectedPack.description}
                  </p>
                )}
              </section>

              {/* MIDDLE: Infinite Pack Strip (No Background, No Text, No Numbers, No Scrollbar, No Arrow Buttons) + Draw Button Below */}
              <section className="space-y-5" aria-label="Infinite pack selector">
                <div
                  ref={carouselRef}
                  data-testid="card-pick-carousel"
                  data-tour="pack-carousel"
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

                {/* Selected Pack Slide-to-Draw Action Displayed Directly Below */}
                <div data-tour="slide-to-draw" className="flex flex-col items-center gap-2">
                  <SlideAction462
                    label={
                      !user
                        ? 'Slide to login & draw'
                        : eligibility.allowed
                        ? 'Slide to draw (-1 Chance)'
                        : expired
                        ? 'Pack Ended'
                        : !selectedPack.isActive
                        ? 'Pack Paused'
                        : user.banned
                        ? 'Account Banned'
                        : 'No Chances Left'
                    }
                    doneLabel={user ? 'Opening!' : 'Sign In'}
                    liveDoneText={`Drawing ${selectedPack.name}`}
                    ariaLabel={`Slide to draw from ${selectedPack.name}`}
                    disabled={Boolean(user) && !eligibility.allowed}
                    onComplete={() => drawPack(selectedPack)}
                  />

                  {user && !eligibility.allowed && eligibility.reason && (
                    <p className="text-sm text-[#B91C1C] text-center">
                      {eligibility.reason}
                    </p>
                  )}
                </div>
              </section>

              {/* BOTTOM: Compact Non-Clickable Prizes Grid (Image + Name + Price + Tier V1-V4) */}
              <section data-tour="pack-prizes" className="space-y-3 pt-2" aria-label="Pack prizes">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {!prizesHeadingOv?.hidden && (
                    <h2 className="text-xl sm:text-2xl text-[#141418]">
                      {prizesHeadingOv?.text || 'Pack Prizes'} ({selectedPackPrizes.length})
                    </h2>
                  )}
                </div>

                {selectedPackPrizes.length === 0 ? (
                  <div className="bg-white rounded-2xl border-2 border-[#141418] p-8 text-center text-sm text-[#141418]/75">
                    No prize artworks uploaded to this pack yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                    {selectedPackPrizes.map((prize) => {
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
              </section>
            </div>
          );
        })()
      )}
    </div>
  );
}
