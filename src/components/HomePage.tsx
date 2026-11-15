import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SafeArtwork } from './CreLogo';

export function HomePage() {
  const {
    packs,
    setActiveView,
    setSelectedPackId,
  } = useStore();

  const hotPacks = useMemo(() => {
    const active = packs.filter((p) => p.isActive);
    const source = active.length >= 3 ? active : packs;
    return source.slice(0, 3);
  }, [packs]);

  return (
    <div className="space-y-16 pb-16">
      {/* 1. HERO SHOWCASE: 火热卡包 + 3 Pack Images (Center Larger, Sides Smaller) */}
      <section className="relative overflow-hidden border-b-[2.5px] border-[#141418] bg-gradient-to-br from-[#E3F4FF] via-[#FFFCF7] to-[#EAE2FF]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-1/4 w-[420px] h-[420px] rounded-full bg-[#FFD6E8]/45 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 w-[380px] h-[380px] rounded-full bg-[#9CD8FF]/45 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="flex flex-col items-center text-center space-y-8 sm:space-y-10">
            <h1 className="font-decorative text-4xl sm:text-5xl lg:text-[56px] leading-[1.1] text-[#141418] tracking-wide">
              火热卡包
            </h1>

            <div className="w-full flex items-end justify-center gap-3 sm:gap-8 lg:gap-12 pt-2">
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
                    onClick={() => {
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

      {/* 2. ACTIVE CARD PACKS (Large Image-Only Buttons — Zero Background & Zero Text) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl text-[#141418]">
            Active Card Packs
          </h2>
          <button
            type="button"
            onClick={() => {
              setSelectedPackId(null);
              setActiveView('packs');
            }}
            className="inline-flex items-center gap-1.5 text-base text-[#141418] hover:text-[#3C8EC9] cursor-pointer whitespace-nowrap"
          >
            Go to Packs
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
          {packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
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
    </div>
  );
}
