import React, { useEffect, useMemo, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import type { EditableBlockField, HomeBlockConfig } from '../types/cre';
import { SafeArtwork } from './CreLogo';

interface ScrollMarqueeRowsProps {
  block?: HomeBlockConfig;
  previewMode?: boolean;
  onSelectElement?: (field: EditableBlockField) => void;
  selectedField?: EditableBlockField | null;
}

export function ScrollMarqueeRows({
  previewMode = false,
  onSelectElement,
  selectedField,
}: ScrollMarqueeRowsProps) {
  const { prizes } = useStore();
  const sectionRef = useRef<HTMLElement | null>(null);
  const topRowRef = useRef<HTMLDivElement | null>(null);
  const bottomRowRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(() => {
    const source = prizes.length > 0 ? prizes : [];
    if (source.length === 0) return [];
    const list = [];
    while (list.length < 8) {
      for (const p of source) {
        list.push(p);
        if (list.length >= 8) break;
      }
    }
    return [...list, ...list];
  }, [prizes]);

  useEffect(() => {
    if (previewMode) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;
    let baseDrift = 0;

    const update = () => {
      const scrollOffset = window.scrollY * 0.28;
      baseDrift = (baseDrift + 0.35) % 900;
      const topShift = -((scrollOffset + baseDrift) % 900);
      const bottomShift = -900 + ((scrollOffset + baseDrift * 0.85) % 900);

      if (topRowRef.current) {
        topRowRef.current.style.transform = `translate3d(${topShift.toFixed(1)}px, 0, 0)`;
      }
      if (bottomRowRef.current) {
        bottomRowRef.current.style.transform = `translate3d(${bottomShift.toFixed(1)}px, 0, 0)`;
      }
      rafId = window.requestAnimationFrame(update);
    };

    rafId = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(rafId);
  }, [items.length, previewMode]);

  if (items.length === 0) return null;

  return (
    <section
      ref={sectionRef}
      data-tour="marquee-gallery"
      className="py-5 sm:py-7 overflow-hidden select-none space-y-5"
      aria-label="Scroll-driven prize showcase marquee"
    >
      {/* Row 1 (Scrolls Left) — Pure Artwork Glass Showcase */}
      <div className="relative w-full overflow-hidden py-2">
        <div
          ref={topRowRef}
          className="flex gap-5 w-max will-change-transform"
        >
          {items.map((prize, idx) => (
            <div
              key={`top-${prize.id}-${idx}`}
              onClick={(e) => {
                if (previewMode && onSelectElement) {
                  e.stopPropagation();
                  onSelectElement('imageUrl');
                }
              }}
              className={`group w-[164px] sm:w-[196px] shrink-0 rounded-3xl bg-gradient-to-br from-white/95 via-[#F6FBFF]/90 to-[#EAE2FF]/45 border border-[#9CD8FF]/45 shadow-[0_12px_30px_rgba(60,142,201,0.12)] p-3 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_16px_36px_rgba(60,142,201,0.2)] ${
                previewMode && selectedField === 'imageUrl'
                  ? 'ring-2 ring-[#3C8EC9]'
                  : ''
              }`}
            >
              <div className="aspect-[3/4] rounded-2xl bg-gradient-to-b from-[#FFFCF7] to-[#F3F8FF] overflow-hidden p-2">
                <SafeArtwork
                  src={prize.imageUrl}
                  alt={prize.name || 'CRE Prize Artwork'}
                  fallbackBg="bg-transparent"
                  className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(20,20,24,0.12)] transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 2 (Scrolls Right) */}
      {!previewMode && (
        <div className="relative w-full overflow-hidden py-2">
          <div
            ref={bottomRowRef}
            className="flex gap-5 w-max will-change-transform"
          >
            {[...items].reverse().map((prize, idx) => (
              <div
                key={`bot-${prize.id}-${idx}`}
                className="group w-[164px] sm:w-[196px] shrink-0 rounded-3xl bg-gradient-to-br from-white/95 via-[#FFF6FA]/90 to-[#FFD6E8]/45 border border-[#FFD6E8]/55 shadow-[0_12px_30px_rgba(217,58,85,0.09)] p-3 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_16px_36px_rgba(217,58,85,0.16)]"
              >
                <div className="aspect-[3/4] rounded-2xl bg-gradient-to-b from-white to-[#FFF7FB] overflow-hidden p-2">
                  <SafeArtwork
                    src={prize.imageUrl}
                    alt={prize.name || 'CRE Prize Artwork'}
                    fallbackBg="bg-transparent"
                    className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(20,20,24,0.12)] transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
