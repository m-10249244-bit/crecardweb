import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { EditableBlockField, HomeBlockConfig } from '../types/cre';
import { formatPackCountdown } from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

const PANEL_THEMES = [
  'from-[#E3F4FF] via-[#FFFCF7] to-[#9CD8FF]/55',
  'from-[#FFE8F2] via-[#FFFCF7] to-[#FFD6E8]/70',
  'from-[#EFE9FF] via-[#FFFCF7] to-[#EAE2FF]/80',
  'from-[#FFF5D6] via-[#FFFCF7] to-[#FFE29C]/55',
];

interface SideExpandingPanelsProps {
  block?: HomeBlockConfig;
  previewMode?: boolean;
  onSelectElement?: (field: EditableBlockField) => void;
  selectedField?: EditableBlockField | null;
}

export function SideExpandingPanels({
  block,
  previewMode = false,
  onSelectElement,
  selectedField,
}: SideExpandingPanelsProps) {
  const { packs, prizes, setSelectedPackId, setActiveView } = useStore();

  const panelItems = useMemo(() => {
    const source = packs.slice(0, 4);
    return source.map((pack, idx) => {
      const packPrizes = prizes.filter((p) => p.packId === pack.id);
      return {
        pack,
        prizeCount: packPrizes.length,
        theme: PANEL_THEMES[idx % PANEL_THEMES.length],
      };
    });
  }, [packs, prizes]);

  const [activeIdx, setActiveIdx] = useState(0);

  if (panelItems.length === 0) return null;

  const hiddenFields = new Set(block?.hiddenFields || []);
  const ctaText = block?.ctaLabel?.trim() || 'Open Pack';

  return (
    <section
      data-tour="expanding-panels"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      aria-label="Side-expanding pack panels"
    >
      {/* Horizontal Accordion on Desktop / Clean Interactive Stack on Mobile */}
      <div className="flex flex-col md:flex-row gap-3 md:h-[380px]">
        {panelItems.map(({ pack, prizeCount, theme }, idx) => {
          const isExpanded = activeIdx === idx;
          return (
            <div
              key={pack.id}
              role="button"
              tabIndex={0}
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onClick={(e) => {
                if (previewMode && onSelectElement) {
                  e.stopPropagation();
                  setActiveIdx(idx);
                  onSelectElement('container');
                  return;
                }
                if (!isExpanded) {
                  setActiveIdx(idx);
                } else {
                  setSelectedPackId(pack.id);
                  setActiveView('packs');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (!isExpanded) {
                    setActiveIdx(idx);
                  } else if (!previewMode) {
                    setSelectedPackId(pack.id);
                    setActiveView('packs');
                  }
                }
              }}
              aria-expanded={isExpanded}
              className={`relative rounded-3xl cre-outline cre-shadow overflow-hidden bg-gradient-to-br ${theme} transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] cursor-pointer flex flex-col justify-between p-5 ${
                isExpanded
                  ? 'md:flex-[3.2] min-h-[260px] md:min-h-0'
                  : 'md:flex-[0.85] min-h-[96px] md:min-h-0 opacity-90 hover:opacity-100'
              }`}
            >
              {/* Top Label */}
              <div className="flex items-center justify-between gap-2 z-10">
                <span className="text-xs font-bold text-[#141418]/75 truncate">
                  {pack.series}
                </span>
                {isExpanded && (
                  <span className="text-xs text-[#141418]/75 shrink-0">
                    {prizeCount} Cards · {formatPackCountdown(pack.endsAt)}
                  </span>
                )}
              </div>

              {/* Center Visual: Pack Artwork Only */}
              <div
                onClick={(e) => {
                  if (previewMode && onSelectElement) {
                    e.stopPropagation();
                    onSelectElement('imageUrl');
                  }
                }}
                className={`relative flex-1 flex items-center justify-center my-2 min-h-0 ${
                  previewMode
                    ? `rounded-2xl transition-all hover:outline-2 hover:outline-dashed hover:outline-[#3C8EC9] ${
                        selectedField === 'imageUrl' ? 'ring-2 ring-[#3C8EC9]' : ''
                      }`
                    : ''
                }`}
              >
                <SafeArtwork
                  src={block?.imageUrl && idx === 0 ? block.imageUrl : pack.imageUrl}
                  alt={pack.name}
                  className={`object-contain drop-shadow-[0_14px_24px_rgba(20,20,24,0.18)] transition-all duration-500 ${
                    isExpanded
                      ? 'w-36 sm:w-48 h-48 sm:h-56'
                      : 'w-20 h-24 md:w-28 md:h-36'
                  }`}
                />
              </div>

              {/* Footer Info */}
              <div className="z-10 flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-2xl text-[#141418] truncate">
                    {pack.name}
                  </h3>
                </div>

                {isExpanded && !hiddenFields.has('ctaLabel') && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (previewMode) {
                        onSelectElement?.('ctaLabel');
                        return;
                      }
                      setSelectedPackId(pack.id);
                      setActiveView('packs');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs sm:text-sm font-bold cursor-pointer shrink-0 ${
                      previewMode && selectedField === 'ctaLabel'
                        ? 'ring-2 ring-[#3C8EC9]'
                        : ''
                    }`}
                  >
                    {ctaText}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
