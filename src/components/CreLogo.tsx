import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CRE_UPLOADED_LOGO } from '../data/seedCatalog';
import type { AccentTheme, FinishStyle } from '../types/cre';

export function CreLogo({
  compact = false,
  showText = true,
}: {
  compact?: boolean;
  showText?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <span
        className={`inline-flex items-center justify-center overflow-hidden shrink-0 ${
          !showText
            ? 'w-12 h-12 rounded-xl bg-transparent'
            : `rounded-xl bg-white cre-outline cre-shadow-sm ${
                compact ? 'w-9 h-9' : 'w-11 h-11'
              }`
        }`}
      >
        <img
          src={CRE_UPLOADED_LOGO}
          alt="CRE Logo"
          className="w-full h-full object-contain scale-125 mix-blend-multiply"
        />
      </span>
      {showText && (
        <span className="text-[22px] leading-none tracking-tight text-[#141418]">
          CRE <span className="text-[#3C8EC9]">CARD</span>
        </span>
      )}
    </span>
  );
}

export function getThemeBg(theme: AccentTheme): string {
  switch (theme) {
    case 'soft-pink':
      return 'bg-[#FFD6E8]';
    case 'pale-lavender':
      return 'bg-[#EAE2FF]';
    case 'baby-blue':
    default:
      return 'bg-[#9CD8FF]';
  }
}

export function getFinishLabel(finish: FinishStyle): string {
  switch (finish) {
    case 'sakura-holo':
      return 'Sakura Holo';
    case 'lavender-prism':
      return 'Lavender Prism';
    case 'crystal-gloss':
      return 'Crystal Gloss';
    case 'pastel-foil':
    default:
      return 'Pastel Foil';
  }
}

export function getFinishOverlayClass(finish: FinishStyle): string {
  switch (finish) {
    case 'sakura-holo':
      return 'from-[#FFD6E8]/45 via-white/30 to-[#EAE2FF]/45';
    case 'lavender-prism':
      return 'from-[#EAE2FF]/50 via-white/30 to-[#9CD8FF]/45';
    case 'crystal-gloss':
      return 'from-[#E3F4FF]/45 via-white/35 to-[#9CD8FF]/35';
    case 'pastel-foil':
    default:
      return 'from-[#9CD8FF]/40 via-white/30 to-[#FFD6E8]/40';
  }
}

export function SafeArtwork({
  src,
  alt,
  className = '',
  fallbackBg = 'bg-[#E3F4FF]',
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackBg?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center ${fallbackBg} text-[#141418] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="w-8 h-8 mb-2 opacity-70" />
        <span className="text-sm leading-tight">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
