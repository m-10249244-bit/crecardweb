export type PackAnimationStage =
  | 'idle'
  | 'intro'
  | 'movement'
  | 'opening'
  | 'emergence'
  | 'flip'
  | 'reveal'
  | 'collection';

export const ANIMATION_STAGE_ORDER: Exclude<PackAnimationStage, 'idle'>[] = [
  'intro',
  'movement',
  'opening',
  'emergence',
  'flip',
  'reveal',
  'collection',
];

export const STAGE_DURATIONS_MS: Record<
  Exclude<PackAnimationStage, 'idle' | 'collection'>,
  number
> = {
  intro: 850,
  movement: 1350,
  opening: 1250,
  emergence: 1350,
  flip: 1050,
  reveal: 1150,
};

export const REDUCED_MOTION_DURATIONS_MS: Record<
  Exclude<PackAnimationStage, 'idle' | 'collection'>,
  number
> = {
  intro: 250,
  movement: 250,
  opening: 300,
  emergence: 300,
  flip: 300,
  reveal: 300,
};

export const STAGE_METADATA: Record<
  PackAnimationStage,
  { step: number; title: string; subtitle: string }
> = {
  idle: {
    step: 0,
    title: 'Ready',
    subtitle: 'Preparing pack showcase',
  },
  intro: {
    step: 1,
    title: 'Stage 1 · Pack Introduction',
    subtitle: 'Centering collectible foil wrapper',
  },
  movement: {
    step: 2,
    title: 'Stage 2 · Foil Shimmer & Tilt',
    subtitle: 'Move pointer to inspect light reflections, or tap Open Pack',
  },
  opening: {
    step: 3,
    title: 'Stage 3 · Unfolding Seal',
    subtitle: 'Separating top crimp and releasing inner glow',
  },
  emergence: {
    step: 4,
    title: 'Stage 4 · Card Emergence',
    subtitle: 'Rising smoothly from the opened pack',
  },
  flip: {
    step: 5,
    title: 'Stage 5 · 3D Card Flip',
    subtitle: 'Turning from CRE crest back to full artwork',
  },
  reveal: {
    step: 6,
    title: 'Stage 6 · Final Prize Reveal',
    subtitle: 'Illuminating pastel foil finish and artwork',
  },
  collection: {
    step: 7,
    title: 'Stage 7 · Draw Complete',
    subtitle: 'Your revealed prize artwork from this pack',
  },
};

export function getStageIndex(stage: PackAnimationStage): number {
  if (stage === 'idle') return 0;
  return ANIMATION_STAGE_ORDER.indexOf(stage) + 1;
}

export function getNextAnimationStage(
  current: PackAnimationStage
): PackAnimationStage {
  if (current === 'idle') return 'intro';
  const idx = ANIMATION_STAGE_ORDER.indexOf(current);
  if (idx === -1 || idx >= ANIMATION_STAGE_ORDER.length - 1) {
    return 'collection';
  }
  return ANIMATION_STAGE_ORDER[idx + 1];
}

export function getStageDuration(
  stage: PackAnimationStage,
  reducedMotion: boolean
): number | null {
  if (stage === 'idle' || stage === 'collection') {
    return null;
  }
  return reducedMotion
    ? REDUCED_MOTION_DURATIONS_MS[stage]
    : STAGE_DURATIONS_MS[stage];
}

export function isCardFlippedToFront(stage: PackAnimationStage): boolean {
  return stage === 'flip' || stage === 'reveal' || stage === 'collection';
}

export function isPackVisible(stage: PackAnimationStage): boolean {
  return (
    stage === 'intro' ||
    stage === 'movement' ||
    stage === 'opening' ||
    stage === 'emergence'
  );
}

export function preloadImageUrls(urls: string[]): Promise<void> {
  if (typeof Image === 'undefined') {
    return Promise.resolve();
  }
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  return Promise.all(
    uniqueUrls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  ).then(() => undefined);
}

export type InteractiveOpenerStep = 'tear' | 'pull' | 'reveal';

export const TEAR_COMPLETE_THRESHOLD = 0.7;
export const PULL_COMPLETE_THRESHOLD = 0.7;
export const IDLE_HINT_DELAY_MS = 10000;

export function calculateTearProgress(deltaX: number, trackWidth: number): number {
  const effectiveDistance = Math.max(80, trackWidth * 0.55);
  return Math.max(0, Math.min(1, Math.abs(deltaX) / effectiveDistance));
}

export function calculatePullProgress(deltaY: number, pullDistance = 150): number {
  const effectiveDistance = Math.max(60, pullDistance);
  return Math.max(0, Math.min(1, -deltaY / effectiveDistance));
}

export function isTearComplete(progress: number): boolean {
  return progress >= TEAR_COMPLETE_THRESHOLD;
}

export function isPullComplete(progress: number): boolean {
  return progress >= PULL_COMPLETE_THRESHOLD;
}
