import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Hand,
  PackageOpen,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface TourStep {
  id: string;
  view: 'home' | 'packs';
  selector: string;
  kicker: string;
  title: string;
  description: string;
  pad?: number;
  radius?: number;
  showRipGuide?: boolean;
}

const BLIND_PACK_TOUR_STEPS: TourStep[] = [
  {
    id: 'choose-blind-pack',
    view: 'home',
    selector: '[data-tour="hot-packs"]',
    kicker: 'Step 1 of 5 · Pick Blind Box',
    title: 'Choose a Blind Pack',
    description:
      'Tap any highlighted CRE CARD booster pack here on Home to enter its live blind-box stage.',
    pad: 12,
    radius: 24,
  },
  {
    id: 'pick-booster',
    view: 'packs',
    selector: '[data-tour="pack-carousel"]',
    kicker: 'Step 2 of 5 · Select Pack',
    title: 'Swipe & Pick Your Lucky Pack',
    description:
      'Drag left or right across the booster pack strip and tap any sealed pack to bring it to the center.',
    pad: 10,
    radius: 24,
  },
  {
    id: 'inspect-prizes',
    view: 'packs',
    selector: '[data-tour="pack-prizes"]',
    kicker: 'Step 3 of 5 · Odds & Tiers',
    title: 'Preview Prizes (V1–V4) & Odds',
    description:
      'Every pack displays all possible V1–V4 prizes, drop probabilities, and whether prizes ship or redeem by code.',
    pad: 10,
    radius: 22,
  },
  {
    id: 'slide-to-draw',
    view: 'packs',
    selector: '[data-tour="slide-to-draw"]',
    kicker: 'Step 4 of 5 · Unlock Pack',
    title: 'Slide Right to Draw (-1 Chance)',
    description:
      'Drag the slider all the way to the right to spend 1 draw chance and pop your sealed booster onto the stage.',
    pad: 12,
    radius: 28,
  },
  {
    id: 'tear-and-pull',
    view: 'packs',
    selector: '[data-tour="pack-carousel"]',
    kicker: 'Step 5 of 5 · Tear & Pull',
    title: 'Tear Top Seam & Pull Card Up',
    description:
      'Once your sealed pack pops open: first swipe left-to-right across the top foil seam, then drag the CRE Logo card upward to reveal your prize and save it to Warehouse.',
    pad: 10,
    radius: 24,
    showRipGuide: true,
  },
];

interface HoleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export function GuidedSpotlightTour() {
  const {
    tourOpen,
    setTourOpen,
    activeView,
    setActiveView,
    packs,
    selectedPackId,
    setSelectedPackId,
  } = useStore();
  const maskId = useId();

  const [stepIdx, setStepIdx] = useState(0);
  const [hole, setHole] = useState<HoleRect>({ x: 40, y: 100, w: 280, h: 180, r: 20 });
  const [cardPos, setCardPos] = useState<{ left: number; top: number }>({
    left: 24,
    top: 320,
  });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const targetHoleRef = useRef<HoleRect>(hole);
  const currentHoleRef = useRef<HoleRect>(hole);
  const rafRef = useRef<number>(0);

  const safeIdx = Math.min(stepIdx, BLIND_PACK_TOUR_STEPS.length - 1);
  const currentStep = BLIND_PACK_TOUR_STEPS[safeIdx];

  const computeCardPlacement = useCallback((rect: HoleRect) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(360, vw - 28);
    const cardH = cardRef.current?.offsetHeight || 240;
    const gap = 14;

    const spaceBelow = vh - (rect.y + rect.h);
    const placement =
      spaceBelow >= cardH + gap || rect.y < cardH + gap ? 'bottom' : 'top';

    const rawLeft = rect.x + rect.w / 2 - cardW / 2;
    const left = Math.max(14, Math.min(vw - cardW - 14, rawLeft));
    const rawTop =
      placement === 'bottom' ? rect.y + rect.h + gap : rect.y - cardH - gap;
    const top = Math.max(14, Math.min(vh - cardH - 14, rawTop));

    setCardPos({ left, top });
  }, []);

  const syncHoleToStep = useCallback(
    (step: TourStep, shouldScroll: boolean) => {
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) return;

      if (shouldScroll) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }

      const measure = () => {
        const targetEl = document.querySelector(step.selector) as HTMLElement | null;
        if (!targetEl) return;
        const b = targetEl.getBoundingClientRect();
        const pad = step.pad ?? 10;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const next: HoleRect = {
          x: Math.max(6, b.left - pad),
          y: Math.max(6, b.top - pad),
          w: Math.min(vw - 12, b.width + pad * 2),
          h: Math.min(vh - 12, b.height + pad * 2),
          r: step.radius ?? 20,
        };
        targetHoleRef.current = next;
        computeCardPlacement(next);
      };

      measure();
      if (shouldScroll) {
        window.setTimeout(measure, 360);
      }
    },
    [computeCardPlacement]
  );

  // Reset tour to Step 1 when opened
  useEffect(() => {
    if (!tourOpen) return;
    setStepIdx(0);
  }, [tourOpen]);

  // Automatically navigate to the exact page required by the current tour step
  useEffect(() => {
    if (!tourOpen || !currentStep) return;
    if (currentStep.view === 'home') {
      if (activeView !== 'home') {
        setActiveView('home');
      }
    } else if (currentStep.view === 'packs') {
      const firstActive = packs.find((p) => p.isActive) || packs[0];
      if (firstActive && (!selectedPackId || !packs.some((p) => p.id === selectedPackId))) {
        setSelectedPackId(firstActive.id);
      }
      if (activeView !== 'packs') {
        setActiveView('packs');
      }
    }
  }, [
    tourOpen,
    currentStep,
    activeView,
    setActiveView,
    packs,
    selectedPackId,
    setSelectedPackId,
  ]);

  // Smooth spring/lerp animation loop for spotlight hole
  useEffect(() => {
    if (!tourOpen) return;
    const animate = () => {
      const cur = currentHoleRef.current;
      const tgt = targetHoleRef.current;
      const ease = 0.24;
      const next: HoleRect = {
        x: cur.x + (tgt.x - cur.x) * ease,
        y: cur.y + (tgt.y - cur.y) * ease,
        w: cur.w + (tgt.w - cur.w) * ease,
        h: cur.h + (tgt.h - cur.h) * ease,
        r: cur.r + (tgt.r - cur.r) * ease,
      };
      currentHoleRef.current = next;
      setHole(next);
      rafRef.current = window.requestAnimationFrame(animate);
    };
    rafRef.current = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, [tourOpen]);

  // Measure on step change, view change, resize, and scroll
  useEffect(() => {
    if (!tourOpen || !currentStep) return;
    const timer = window.setTimeout(() => syncHoleToStep(currentStep, true), 220);
    const onResizeOrScroll = () => syncHoleToStep(currentStep, false);
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll);
    };
  }, [tourOpen, currentStep, activeView, selectedPackId, syncHoleToStep]);

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!tourOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTourOpen(false);
      } else if (e.key === 'ArrowRight') {
        setStepIdx((prev) => {
          if (prev >= BLIND_PACK_TOUR_STEPS.length - 1) {
            setTourOpen(false);
            return prev;
          }
          return prev + 1;
        });
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourOpen, setTourOpen]);

  if (!tourOpen || !currentStep) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How to Open Blind Packs Tour"
      className="fixed inset-0 z-[70] pointer-events-auto"
    >
      {/* Fullscreen SVG Backdrop with Animated Even-Odd Cutout Hole */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none"
        viewBox={`0 0 ${vw} ${vh}`}
        preserveAspectRatio="none"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={vw} height={vh} fill="white" />
            <rect
              x={hole.x}
              y={hole.y}
              width={Math.max(0, hole.w)}
              height={Math.max(0, hole.h)}
              rx={hole.r}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={vw}
          height={vh}
          fill="rgba(20, 20, 24, 0.72)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Clicking darkened backdrop exits tour */}
      <div
        className="fixed inset-0"
        onClick={() => setTourOpen(false)}
        aria-hidden="true"
      />

      {/* Crisp Spotlight Ring Framing the Live UI Target */}
      <div
        aria-hidden="true"
        className="fixed pointer-events-none border-[3px] border-[#9CD8FF] shadow-[0_0_0_5px_rgba(156,216,255,0.28)]"
        style={{
          left: hole.x,
          top: hole.y,
          width: Math.max(0, hole.w),
          height: Math.max(0, hole.h),
          borderRadius: hole.r,
        }}
      />

      {/* CRE CARD Blind-Pack Tutorial Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: cardPos.left,
          top: cardPos.top,
          width: Math.min(360, vw - 28),
        }}
        className="fixed z-10 rounded-3xl bg-[#FFFCF7] cre-outline cre-shadow-lg p-5 space-y-3.5 transition-all duration-200"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#3C8EC9]">
              <Sparkles className="w-3.5 h-3.5" />
              {currentStep.kicker}
            </div>
            <h3 className="text-xl text-[#141418] leading-snug">
              {currentStep.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            aria-label="Close pack opening tour"
            className="w-8 h-8 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer hover:bg-[#FFD6E8] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#141418]/80 leading-relaxed">
          {currentStep.description}
        </p>

        {/* Step 5 Visual Mini Gesture Guide: Tear Top Seam -> Pull Card Up */}
        {currentStep.showRipGuide && (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-2xl bg-[#E3F4FF] border-2 border-[#141418] p-2.5 flex flex-col items-center text-center gap-1.5">
              <div className="relative w-full h-9 rounded-xl bg-white border border-[#141418] flex items-center px-2 overflow-hidden">
                <span className="text-[10px] font-bold text-[#141418]/60 mr-auto">
                  Top Seam
                </span>
                <motion.div
                  animate={{ x: [-24, 16, -24] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex items-center gap-0.5 text-[#3C8EC9]"
                >
                  <Hand className="w-3.5 h-3.5" />
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.div>
              </div>
              <span className="text-[11px] font-bold text-[#141418]">
                1. Swipe Right to Tear
              </span>
            </div>

            <div className="rounded-2xl bg-[#FFF2B2] border-2 border-[#141418] p-2.5 flex flex-col items-center text-center gap-1.5">
              <div className="relative w-full h-9 rounded-xl bg-white border border-[#141418] flex items-center justify-center gap-1.5 overflow-hidden">
                <motion.div
                  animate={{ y: [5, -5, 5] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex items-center gap-1 text-[#D93A55]"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <PackageOpen className="w-3.5 h-3.5" />
                </motion.div>
                <span className="text-[10px] font-bold text-[#141418]/65">
                  Reveal
                </span>
              </div>
              <span className="text-[11px] font-bold text-[#141418]">
                2. Pull Card Upward
              </span>
            </div>
          </div>
        )}

        {/* Step Dots + Navigation */}
        <div className="pt-2 border-t border-[#141418]/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {BLIND_PACK_TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Jump to step ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer border border-[#141418] ${
                  idx === safeIdx ? 'w-6 bg-[#9CD8FF]' : 'w-2 bg-white'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {safeIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white cre-outline text-xs font-bold cursor-pointer hover:bg-[#E3F4FF]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (safeIdx >= BLIND_PACK_TOUR_STEPS.length - 1) {
                  setTourOpen(false);
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer hover:bg-[#FFD6E8] transition-colors"
            >
              {safeIdx >= BLIND_PACK_TOUR_STEPS.length - 1 ? 'Got It!' : 'Next'}
              {safeIdx < BLIND_PACK_TOUR_STEPS.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
