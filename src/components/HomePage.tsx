import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Compass,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { EditableBlockField, HomeBlockConfig } from '../types/cre';
import { getLocalDateKey } from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';
import { PlugReconnectWidget } from './PlugReconnectWidget';
import { ScrollMarqueeRows } from './ScrollMarqueeRows';
import { SideExpandingPanels } from './SideExpandingPanels';

interface StorefrontBlockRendererProps {
  block: HomeBlockConfig;
  previewMode?: boolean;
  onSelectElement?: (field: EditableBlockField) => void;
  selectedField?: EditableBlockField | null;
}

export function StorefrontBlockRenderer({
  block,
  previewMode = false,
  onSelectElement,
  selectedField,
}: StorefrontBlockRendererProps) {
  const {
    packs,
    user,
    setActiveView,
    setSelectedPackId,
    setDailyCheckInModalOpen,
    setTourOpen,
  } = useStore();

  const hotPacks = useMemo(() => {
    const active = packs.filter((p) => p.isActive);
    const source = active.length >= 3 ? active : packs;
    return source.slice(0, 3);
  }, [packs]);

  const checkedInToday = user?.lastCheckInDate === getLocalDateKey();
  const hiddenFields = new Set(block.hiddenFields || []);

  const divProps = (field: EditableBlockField, tagLabel: string) => {
    if (!previewMode) return {};
    const isSel = selectedField === field;
    return {
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        onSelectElement?.(field);
      },
      'data-builder-tag': tagLabel,
      className: `relative group/el cursor-pointer rounded-lg transition-all hover:outline-2 hover:outline-dashed hover:outline-[#3C8EC9] hover:outline-offset-2 ${
        isSel ? 'outline-2 outline-[#3C8EC9] outline-offset-2 bg-[#9CD8FF]/15' : ''
      }`,
    };
  };

  switch (block.type) {
    case 'hero': {
      const heroTitle = block.title?.trim() || '火热卡包';
      const heroKicker = block.kicker?.trim();
      const heroDesc =
        block.description?.trim() &&
        block.description.trim() !==
          'Three-pack showcase stage with centered featured booster pack.'
          ? block.description.trim()
          : '';

      return (
        <section
          onClick={(e) => {
            if (previewMode && onSelectElement) {
              e.stopPropagation();
              onSelectElement('container');
            }
          }}
          className="relative overflow-hidden border-b-[2.5px] border-[#141418]"
          style={{
            background: `linear-gradient(135deg, ${block.accentColor || '#E3F4FF'} 0%, #FFFCF7 52%, #EAE2FF 100%)`,
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 w-[420px] h-[420px] rounded-full bg-[#FFD6E8]/45 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/4 w-[380px] h-[380px] rounded-full bg-[#9CD8FF]/45 blur-3xl"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <div className="flex flex-col items-center text-center space-y-6 sm:space-y-8">
              <div className="space-y-2 max-w-2xl">
                {!hiddenFields.has('kicker') && (heroKicker || previewMode) && (
                  <div
                    {...divProps('kicker', 'div.kicker')}
                    className={`text-xs font-bold uppercase tracking-wider text-[#141418]/70 ${
                      divProps('kicker', 'div.kicker').className || ''
                    }`}
                  >
                    {heroKicker || (previewMode ? '+ Add Hero Kicker' : '')}
                  </div>
                )}
                {!hiddenFields.has('title') && (
                  <h1
                    {...divProps('title', 'h1.title')}
                    className={`font-decorative text-4xl sm:text-5xl lg:text-[56px] leading-[1.1] text-[#141418] tracking-wide ${
                      divProps('title', 'h1.title').className || ''
                    }`}
                  >
                    {heroTitle}
                  </h1>
                )}
                {!hiddenFields.has('description') && (heroDesc || previewMode) && (
                  <p
                    {...divProps('description', 'p.description')}
                    className={`text-sm sm:text-base text-[#141418]/80 ${
                      divProps('description', 'p.description').className || ''
                    }`}
                  >
                    {heroDesc || (previewMode ? '+ Add Hero Subtitle' : '')}
                  </p>
                )}
              </div>

              {!hiddenFields.has('imageUrl') && (block.imageUrl || previewMode) && (
                <div
                  {...divProps('imageUrl', 'div.image')}
                  className={`w-full max-w-2xl rounded-3xl cre-outline cre-shadow-sm overflow-hidden bg-white p-1.5 ${
                    divProps('imageUrl', 'div.image').className || ''
                  }`}
                >
                  {block.imageUrl ? (
                    <SafeArtwork
                      src={block.imageUrl}
                      alt={heroTitle}
                      className="w-full max-h-56 object-cover rounded-2xl"
                    />
                  ) : (
                    <div className="py-4 text-xs text-[#141418]/50">
                      Click to add a Hero Banner Image (Optional)
                    </div>
                  )}
                </div>
              )}

              <div
                data-tour="hot-packs"
                className="w-full flex items-end justify-center gap-3 sm:gap-8 lg:gap-12 pt-2"
              >
                {hotPacks.map((pack, idx) => {
                  const isCenter =
                    hotPacks.length === 3
                      ? idx === 1
                      : hotPacks.length === 1
                        ? true
                        : idx === 0;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={(e) => {
                        if (previewMode) {
                          e.stopPropagation();
                          onSelectElement?.('imageUrl');
                          return;
                        }
                        setSelectedPackId(pack.id);
                        setActiveView('packs');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      aria-label={pack.name}
                      className={`group shrink-0 bg-transparent p-0 border-0 cursor-pointer transition-transform duration-300 hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141418] rounded-2xl ${
                        isCenter
                          ? 'w-[38%] max-w-[360px] sm:w-[300px] lg:w-[360px] -translate-y-2 sm:-translate-y-3 z-10'
                          : 'w-[26%] max-w-[250px] sm:w-[210px] lg:w-[250px] opacity-95'
                      }`}
                    >
                      <SafeArtwork
                        src={pack.imageUrl}
                        alt={pack.name}
                        className="w-full aspect-[3/4] object-contain drop-shadow-[0_14px_24px_rgba(20,20,24,0.18)] transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      );
    }

    case 'expanding-panels':
      return (
        <SideExpandingPanels
          block={block}
          previewMode={previewMode}
          onSelectElement={onSelectElement}
          selectedField={selectedField}
        />
      );

    case 'marquee':
      return (
        <ScrollMarqueeRows
          block={block}
          previewMode={previewMode}
          onSelectElement={onSelectElement}
          selectedField={selectedField}
        />
      );

    case 'daily-checkin': {
      const kickerText =
        block.kicker?.trim() || 'Daily Collector Bonus · Pack Guide';
      const titleText =
        block.title?.trim() || 'Daily Check-In (+1/Day · Day 7 +2)';
      const descText =
        block.description?.trim() ||
        'Check in once each calendar day for +1 draw chance (and +2 on Day 7!), or take our quick step-by-step tour to learn how to open blind packs.';
      const primaryCta = block.ctaLabel?.trim() || 'Daily Check-In';
      const secondaryCta = block.secondaryCtaLabel?.trim() || 'How to Open Packs';

      return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            data-tour="checkin-banner"
            onClick={(e) => {
              if (previewMode && onSelectElement) {
                e.stopPropagation();
                onSelectElement('container');
              }
            }}
            className="rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
            style={{
              background: `linear-gradient(90deg, ${block.accentColor || '#FFF2B2'} 0%, #FFFCF7 52%, #E3F4FF 100%)`,
            }}
          >
            <div className="flex items-center gap-5 max-w-2xl">
              {!hiddenFields.has('imageUrl') && (block.imageUrl || previewMode) && (
                <div
                  {...divProps('imageUrl', 'div.image')}
                  className={`w-20 h-20 rounded-2xl cre-outline bg-white p-1 shrink-0 overflow-hidden flex items-center justify-center ${
                    divProps('imageUrl', 'div.image').className || ''
                  }`}
                >
                  {block.imageUrl ? (
                    <SafeArtwork
                      src={block.imageUrl}
                      alt={titleText}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] text-[#141418]/50 text-center px-1">
                      + Image
                    </span>
                  )}
                </div>
              )}
              <div className="space-y-1.5">
                {!hiddenFields.has('kicker') && (
                  <div
                    {...divProps('kicker', 'div.kicker')}
                    className={`text-xs font-bold uppercase tracking-wider text-[#141418]/70 ${
                      divProps('kicker', 'div.kicker').className || ''
                    }`}
                  >
                    {kickerText}
                  </div>
                )}
                {!hiddenFields.has('title') && (
                  <h2
                    {...divProps('title', 'h2.title')}
                    className={`text-2xl sm:text-3xl text-[#141418] ${
                      divProps('title', 'h2.title').className || ''
                    }`}
                  >
                    {titleText}
                  </h2>
                )}
                {!hiddenFields.has('description') && (
                  <p
                    {...divProps('description', 'p.description')}
                    className={`text-sm text-[#141418]/80 leading-relaxed ${
                      divProps('description', 'p.description').className || ''
                    }`}
                  >
                    {descText}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {!hiddenFields.has('ctaLabel') && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (previewMode) {
                      e.stopPropagation();
                      onSelectElement?.('ctaLabel');
                      return;
                    }
                    setDailyCheckInModalOpen(true);
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FFF2B2] text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer hover:bg-[#FFD6E8] ${
                    previewMode && selectedField === 'ctaLabel'
                      ? 'ring-2 ring-[#3C8EC9]'
                      : ''
                  }`}
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  {checkedInToday && !previewMode ? `${primaryCta} ✓` : primaryCta}
                </button>
              )}
              {!hiddenFields.has('secondaryCtaLabel') && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (previewMode) {
                      e.stopPropagation();
                      onSelectElement?.('secondaryCtaLabel');
                      return;
                    }
                    setTourOpen(true);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#9CD8FF] text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer hover:bg-[#E3F4FF] ${
                    previewMode && selectedField === 'secondaryCtaLabel'
                      ? 'ring-2 ring-[#3C8EC9]'
                      : ''
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  {secondaryCta}
                </button>
              )}
            </div>
          </div>
        </section>
      );
    }

    case 'active-packs': {
      const kickerText = block.kicker?.trim();
      const titleText = block.title?.trim() || 'Active Card Packs';
      const ctaText = block.ctaLabel?.trim() || 'Go to Packs';
      const customDesc =
        block.description?.trim() &&
        block.description.trim() !==
          'Browse all active CRE CARD packs ready to rip open.'
          ? block.description.trim()
          : '';

      return (
        <section
          onClick={(e) => {
            if (previewMode && onSelectElement) {
              e.stopPropagation();
              onSelectElement('container');
            }
          }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6"
        >
          {!hiddenFields.has('imageUrl') && block.imageUrl && (
            <div
              {...divProps('imageUrl', 'div.image')}
              className={`rounded-3xl cre-outline cre-shadow-sm overflow-hidden bg-white p-1.5 ${
                divProps('imageUrl', 'div.image').className || ''
              }`}
            >
              <SafeArtwork
                src={block.imageUrl}
                alt={titleText}
                className="w-full max-h-52 object-cover rounded-2xl"
              />
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              {!hiddenFields.has('kicker') && (kickerText || previewMode) && (
                <div
                  {...divProps('kicker', 'div.kicker')}
                  className={`text-xs font-bold uppercase tracking-wider text-[#141418]/65 mb-0.5 ${
                    divProps('kicker', 'div.kicker').className || ''
                  }`}
                >
                  {kickerText || (previewMode ? '+ Add Kicker' : '')}
                </div>
              )}
              {!hiddenFields.has('title') && (
                <h2
                  {...divProps('title', 'h2.title')}
                  className={`text-3xl text-[#141418] ${
                    divProps('title', 'h2.title').className || ''
                  }`}
                >
                  {titleText}
                </h2>
              )}
              {!hiddenFields.has('description') && (customDesc || previewMode) && (
                <p
                  {...divProps('description', 'p.description')}
                  className={`text-sm text-[#141418]/75 mt-1 ${
                    divProps('description', 'p.description').className || ''
                  }`}
                >
                  {customDesc || (previewMode ? '+ Add Subtitle' : '')}
                </p>
              )}
            </div>
            {!hiddenFields.has('ctaLabel') && (
              <button
                type="button"
                onClick={(e) => {
                  if (previewMode) {
                    e.stopPropagation();
                    onSelectElement?.('ctaLabel');
                    return;
                  }
                  setSelectedPackId(null);
                  setActiveView('packs');
                }}
                className={`inline-flex items-center gap-1.5 text-base text-[#141418] hover:text-[#3C8EC9] cursor-pointer whitespace-nowrap rounded-lg px-2 py-1 ${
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {packs.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={(e) => {
                  if (previewMode) {
                    e.stopPropagation();
                    onSelectElement?.('container');
                    return;
                  }
                  setSelectedPackId(pack.id);
                  setActiveView('packs');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label={pack.name}
                className="group block w-full max-w-[380px] mx-auto bg-transparent p-0 border-0 cursor-pointer transition-transform duration-300 hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141418] rounded-2xl"
              >
                <SafeArtwork
                  src={pack.imageUrl}
                  alt={pack.name}
                  className="w-full aspect-[3/4] object-contain drop-shadow-[0_10px_20px_rgba(20,20,24,0.16)] transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </button>
            ))}
          </div>
        </section>
      );
    }

    case 'custom-banner': {
      const kickerText = block.kicker?.trim();
      const titleText = block.title?.trim() || 'Featured Promo Highlight';
      const descText = block.description?.trim();
      const ctaText = block.ctaLabel?.trim();

      return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            onClick={(e) => {
              if (previewMode && onSelectElement) {
                e.stopPropagation();
                onSelectElement('container');
              }
            }}
            className="rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
            style={{ backgroundColor: block.accentColor || '#E3F4FF' }}
          >
            <div className="space-y-2 max-w-xl">
              {!hiddenFields.has('kicker') && (kickerText || previewMode) && (
                <div
                  {...divProps('kicker', 'div.kicker')}
                  className={`text-xs font-bold uppercase tracking-wider text-[#141418]/70 ${
                    divProps('kicker', 'div.kicker').className || ''
                  }`}
                >
                  {kickerText || (previewMode ? '+ Add Kicker' : '')}
                </div>
              )}
              {!hiddenFields.has('title') && (
                <h2
                  {...divProps('title', 'h2.title')}
                  className={`text-2xl sm:text-3xl text-[#141418] ${
                    divProps('title', 'h2.title').className || ''
                  }`}
                >
                  {titleText}
                </h2>
              )}
              {!hiddenFields.has('description') && (descText || previewMode) && (
                <p
                  {...divProps('description', 'p.description')}
                  className={`text-sm text-[#141418]/80 leading-relaxed ${
                    divProps('description', 'p.description').className || ''
                  }`}
                >
                  {descText || (previewMode ? '+ Add Description' : '')}
                </p>
              )}
              {!hiddenFields.has('ctaLabel') && (ctaText || previewMode) && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (previewMode) {
                        e.stopPropagation();
                        onSelectElement?.('ctaLabel');
                        return;
                      }
                      setSelectedPackId(null);
                      setActiveView('packs');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer ${
                      previewMode && selectedField === 'ctaLabel'
                        ? 'ring-2 ring-[#3C8EC9]'
                        : ''
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    {ctaText || 'Explore Packs'}
                  </button>
                </div>
              )}
            </div>

            {!hiddenFields.has('imageUrl') && (block.imageUrl || previewMode) && (
              <div
                {...divProps('imageUrl', 'div.image')}
                className={`w-full md:w-72 rounded-2xl cre-outline bg-white p-1.5 overflow-hidden shrink-0 ${
                  divProps('imageUrl', 'div.image').className || ''
                }`}
              >
                {block.imageUrl ? (
                  <SafeArtwork
                    src={block.imageUrl}
                    alt={titleText}
                    className="w-full max-h-52 object-contain rounded-xl"
                  />
                ) : (
                  <div className="py-10 text-center text-xs text-[#141418]/50">
                    Click to upload banner image
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      );
    }
  }
}

export function HomePage() {
  const { homeBlocks, cloudConnectionIssue, retryCloudConnection } = useStore();

  return (
    <div className="space-y-10 sm:space-y-14 pb-16">
      {homeBlocks
        .filter((b) => b.enabled)
        .map((block) => (
          <StorefrontBlockRenderer key={block.id} block={block} />
        ))}

      {cloudConnectionIssue && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <PlugReconnectWidget
            compact
            title="Cloud Sync Unplugged"
            description={cloudConnectionIssue}
            onReconnect={retryCloudConnection}
          />
        </section>
      )}
    </div>
  );
}
