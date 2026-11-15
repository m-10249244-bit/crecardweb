import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Eye,
  Hand,
  PackageOpen,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { CARD_BACK_IMAGE } from '../data/seedCatalog';
import { useStore } from '../context/StoreContext';
import type { Pack, PackPrize } from '../types/cre';
import {
  canUserDraw,
  formatPrizeProbability,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
} from '../utils/drawLogic';
import {
  calculatePullProgress,
  calculateTearProgress,
  IDLE_HINT_DELAY_MS,
  isPullComplete,
  isTearComplete,
  preloadImageUrls,
  type InteractiveOpenerStep,
} from '../utils/packAnimation';
import { playStageSound } from '../utils/soundFx';
import { SafeArtwork } from './CreLogo';

interface CardPackOpenerProps {
  pack: Pack;
  prize: PackPrize;
  onClose: () => void;
  onViewPrizeDetails: (prize: PackPrize) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

const PASTEL_PARTICLE_COLORS = [
  '#9CD8FF',
  '#FFD6E8',
  '#EAE2FF',
  '#FFF2B2',
];

export function CardPackOpener({
  pack,
  prize,
  onClose,
  onViewPrizeDetails,
}: CardPackOpenerProps) {
  const { muted, user, prizes, drawPack, setActiveView } = useStore();
  const [step, setStep] = useState<InteractiveOpenerStep>('tear');
  const [tearProgress, setTearProgress] = useState(0);
  const [pullProgress, setPullProgress] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [showIdleHint, setShowIdleHint] = useState(false);
  const [pointerTilt, setPointerTilt] = useState({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const tearZoneRef = useRef<HTMLDivElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const tearGestureRef = useRef<{
    active: boolean;
    startX: number;
    moved: boolean;
  }>({ active: false, startX: 0, moved: false });

  const pullGestureRef = useRef<{
    active: boolean;
    startY: number;
    moved: boolean;
  }>({ active: false, startY: 0, moved: false });

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const packPrizes = useMemo(
    () => prizes.filter((p) => p.packId === pack.id),
    [prizes, pack.id]
  );
  const canDrawAgain = canUserDraw(user, pack, packPrizes);

  const prizeProbability = useMemo(() => {
    const map = getPrizeNormalizedProbabilities(packPrizes);
    return map.get(prize.id) ?? 0;
  }, [packPrizes, prize.id]);
  const fulfillmentLabel = getFulfillmentLabel(prize.fulfillmentType);

  const clearIdleTimer = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  };

  const resetIdleTimer = () => {
    clearIdleTimer();
    setShowIdleHint(false);
    if (!assetsReady || step === 'reveal') return;
    idleTimerRef.current = window.setTimeout(() => {
      setShowIdleHint(true);
    }, IDLE_HINT_DELAY_MS);
  };

  // Reset & preload whenever a newly drawn prize pops in
  useEffect(() => {
    let active = true;
    setStep('tear');
    setTearProgress(0);
    setPullProgress(0);
    setCardFlipped(false);
    setShowIdleHint(false);
    setPointerTilt({ x: 0, y: 0 });
    setAssetsReady(false);

    preloadImageUrls([pack.imageUrl, CARD_BACK_IMAGE, prize.imageUrl]).then(() => {
      if (!active) return;
      setAssetsReady(true);
      playStageSound('intro', muted);
    });

    return () => {
      active = false;
    };
  }, [pack.id, pack.imageUrl, prize.id, prize.imageUrl]);

  // 10-second inactivity gesture hint timer for 'tear' and 'pull' steps
  useEffect(() => {
    if (!assetsReady || step === 'reveal') {
      clearIdleTimer();
      setShowIdleHint(false);
      return;
    }
    resetIdleTimer();
    return () => clearIdleTimer();
  }, [assetsReady, step]);

  // Escape closes overlay cleanly without leaving current page
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const completeTear = () => {
    if (step !== 'tear') return;
    clearIdleTimer();
    setShowIdleHint(false);
    setTearProgress(1);
    playStageSound('opening', muted);
    setStep('pull');
  };

  const completePull = () => {
    if (step !== 'pull') return;
    clearIdleTimer();
    setShowIdleHint(false);
    setPullProgress(1);
    playStageSound('flip', muted);
    setStep('reveal');
  };

  // Trigger 3D flip + celebratory reveal chime & particles when step enters 'reveal'
  useEffect(() => {
    if (step !== 'reveal') return;
    let rafId = 0;

    const flipTimer = window.setTimeout(
      () => {
        setCardFlipped(true);
        playStageSound('reveal', muted);

        if (!reducedMotion && canvasRef.current) {
          const canvas = canvasRef.current;
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
          const ctx = canvas.getContext('2d');
          const cx = canvas.width / 2;
          const cy = canvas.height / 2 - 20;
          particlesRef.current = [];
          for (let i = 0; i < 36; i++) {
            const angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.25;
            const speed = 2.6 + Math.random() * 4.8;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.4,
              size: 4 + Math.random() * 5,
              alpha: 0.95,
              color: PASTEL_PARTICLE_COLORS[i % PASTEL_PARTICLE_COLORS.length],
              life: 0,
              maxLife: 40 + Math.random() * 20,
            });
          }

          if (ctx) {
            const render = () => {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              const nextParticles: Particle[] = [];
              for (const p of particlesRef.current) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.1;
                p.vx *= 0.98;
                p.life += 1;
                const fade = Math.max(0, 1 - p.life / p.maxLife);
                if (fade <= 0.01) continue;
                ctx.globalAlpha = fade;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                nextParticles.push(p);
              }
              ctx.globalAlpha = 1;
              particlesRef.current = nextParticles;
              if (particlesRef.current.length > 0) {
                rafId = window.requestAnimationFrame(render);
              } else {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
              }
            };
            rafId = window.requestAnimationFrame(render);
          }
        }
      },
      reducedMotion ? 80 : 180
    );

    return () => {
      window.clearTimeout(flipTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [step, muted, reducedMotion]);

  // Step 1: Horizontal tear drag handlers
  const handleTearPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (step !== 'tear') return;
    resetIdleTimer();
    e.currentTarget.setPointerCapture(e.pointerId);
    tearGestureRef.current = {
      active: true,
      startX: e.clientX,
      moved: false,
    };
  };

  const handleTearPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (step !== 'tear' || !tearGestureRef.current.active) return;
    const dx = e.clientX - tearGestureRef.current.startX;
    if (Math.abs(dx) > 6) {
      tearGestureRef.current.moved = true;
    }
    const width = tearZoneRef.current?.clientWidth || 300;
    const progress = calculateTearProgress(dx, width);
    setTearProgress(progress);
    if (isTearComplete(progress)) {
      tearGestureRef.current.active = false;
      completeTear();
    }
  };

  const handleTearPointerUp = () => {
    if (step !== 'tear' || !tearGestureRef.current.active) return;
    const wasTap = !tearGestureRef.current.moved;
    tearGestureRef.current.active = false;
    if (wasTap || isTearComplete(tearProgress)) {
      completeTear();
    } else {
      setTearProgress(0);
    }
  };

  // Step 2: Vertical upward pull drag handlers
  const handlePullPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (step !== 'pull') return;
    resetIdleTimer();
    e.currentTarget.setPointerCapture(e.pointerId);
    pullGestureRef.current = {
      active: true,
      startY: e.clientY,
      moved: false,
    };
  };

  const handlePullPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (step !== 'pull' || !pullGestureRef.current.active) return;
    const dy = e.clientY - pullGestureRef.current.startY;
    if (Math.abs(dy) > 6) {
      pullGestureRef.current.moved = true;
    }
    const progress = calculatePullProgress(dy, 165);
    setPullProgress(progress);
    if (isPullComplete(progress)) {
      pullGestureRef.current.active = false;
      completePull();
    }
  };

  const handlePullPointerUp = () => {
    if (step !== 'pull' || !pullGestureRef.current.active) return;
    const wasTap = !pullGestureRef.current.moved;
    pullGestureRef.current.active = false;
    if (wasTap || isPullComplete(pullProgress)) {
      completePull();
    } else {
      setPullProgress(0);
    }
  };

  const handleStageTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || step !== 'reveal') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const handleDrawAgain = async () => {
    setPointerTilt({ x: 0, y: 0 });
    await drawPack(pack);
  };

  const cardPullTranslateY =
    step === 'pull' ? -40 - pullProgress * 210 : step === 'reveal' ? 0 : 28;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive pack opening for ${pack.name}`}
      data-testid="pack-opener-overlay"
      data-step={step}
      onClick={(e) => {
        if (e.target === e.currentTarget && step === 'reveal') {
          onClose();
        }
      }}
      onPointerMove={handleStageTilt}
      onPointerLeave={() => setPointerTilt({ x: 0, y: 0 })}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141418]/45 backdrop-blur-sm overflow-y-auto"
    >
      {/* Celebratory Particle Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />

      {/* Centered Popup Stage (Stays on the Same Page, Clean Minimal Chrome) */}
      <div className="relative z-10 w-full max-w-xl flex flex-col items-center justify-center py-4">
        <div className="relative w-full flex items-center justify-center min-h-[430px] sm:min-h-[520px] perspective-1400">
          {/* STEP 1 & 2: Enlarged Popped Pack + Clean Interactive Tear & Upward Pull */}
          {step !== 'reveal' && (
            <motion.div
              key={`pack-${prize.id}`}
              initial={{ scale: 0.72, opacity: 0, y: 36 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 22,
              }}
              className="relative w-[300px] sm:w-[370px] md:w-[410px] aspect-[3/4] select-none"
            >
              {/* Inner Foil Opening Glow once Torn */}
              {step === 'pull' && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1.15 }}
                  className="absolute top-[6%] left-1/2 -translate-x-1/2 w-[260px] h-[120px] rounded-full pointer-events-none z-10"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(156,216,255,0.55) 55%, rgba(255,255,255,0) 100%)',
                  }}
                />
              )}

              {/* Peeking Prize Card Back (sits between inner pouch & front pack body) */}
              {step === 'pull' && (
                <div
                  data-testid="pack-pull-zone"
                  role="slider"
                  aria-label="Pull prize card upward out of pack"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(pullProgress * 100)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      completePull();
                    }
                  }}
                  onPointerDown={handlePullPointerDown}
                  onPointerMove={handlePullPointerMove}
                  onPointerUp={handlePullPointerUp}
                  onPointerCancel={handlePullPointerUp}
                  className="absolute inset-x-[10%] top-[6%] bottom-[12%] z-20 cursor-grab active:cursor-grabbing touch-none"
                  style={{
                    transform: `translateY(${cardPullTranslateY}px) scale(${0.92 + pullProgress * 0.1})`,
                    transition: pullGestureRef.current.active
                      ? 'none'
                      : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <div
                    className="w-full h-full rounded-[20px] overflow-hidden cre-outline bg-[#E3F4FF]"
                    style={{
                      boxShadow:
                        '0 0 24px 6px rgba(156, 216, 255, 0.85), 0 12px 24px rgba(20, 20, 24, 0.25)',
                    }}
                  >
                    <SafeArtwork
                      src={CARD_BACK_IMAGE}
                      alt="CRE Prize Card Back"
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>
                </div>
              )}

              {/* Front Lower Pack Body (bottom 79.5% of pack artwork overlaps seam seamlessly) */}
              <div
                className={`absolute inset-0 z-30 pointer-events-none ${
                  step === 'pull'
                    ? 'drop-shadow-[0_22px_32px_rgba(20,20,24,0.28)]'
                    : ''
                }`}
                style={{
                  clipPath: 'inset(20.5% 0 0 0 round 0 0 20px 20px)',
                }}
              >
                <SafeArtwork
                  src={pack.imageUrl}
                  alt={pack.name}
                  className="w-full h-full object-contain drop-shadow-[0_20px_28px_rgba(20,20,24,0.24)]"
                />
              </div>

              {/* Top Tear Strip (top 21% of pack artwork, flies away when torn; gentle partial peek demo after 10s idle without opening) */}
              <motion.div
                animate={
                  step === 'pull'
                    ? { y: -115, x: 56, rotate: 18, opacity: 0 }
                    : showIdleHint && tearProgress === 0
                    ? {
                        y: [0, -10, 0],
                        x: [0, 5, 0],
                        rotate: [0, 3, 0],
                        opacity: 1,
                      }
                    : {
                        y: -tearProgress * 26,
                        x: tearProgress * 14,
                        rotate: tearProgress * 8,
                        opacity: 1,
                      }
                }
                transition={
                  step === 'pull'
                    ? { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                    : showIdleHint && tearProgress === 0
                    ? { duration: 1.6, repeat: Infinity, repeatDelay: 0.6, ease: 'easeInOut' }
                    : { duration: 0.08 }
                }
                className="absolute inset-0 z-40 pointer-events-none"
                style={{
                  clipPath: 'inset(0 0 79% 0 round 20px 20px 0 0)',
                  transformOrigin: 'left center',
                }}
              >
                <SafeArtwork
                  src={pack.imageUrl}
                  alt=""
                  className="w-full h-full object-contain"
                />
              </motion.div>

              {/* Step 1 Interactive Tear Hit Zone (clean & invisible by default) */}
              {step === 'tear' && (
                <div
                  ref={tearZoneRef}
                  data-testid="pack-tear-zone"
                  role="slider"
                  aria-label="Swipe across top seam to tear pack open"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(tearProgress * 100)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      completeTear();
                    }
                  }}
                  onPointerDown={handleTearPointerDown}
                  onPointerMove={handleTearPointerMove}
                  onPointerUp={handleTearPointerUp}
                  onPointerCancel={handleTearPointerUp}
                  className="absolute top-[10%] inset-x-0 h-[22%] z-50 cursor-ew-resize touch-none"
                />
              )}

              {/* 10-Second Idle Visual Gesture Demo ONLY (shows how to swipe/pull without completing) */}
              {showIdleHint && step === 'tear' && (
                <div
                  data-testid="idle-gesture-hint"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[17%] inset-x-[12%] z-50 flex items-center"
                >
                  <motion.div
                    initial={{ x: '0%', opacity: 0.85 }}
                    animate={{
                      x: ['0%', '68%', '0%'],
                      opacity: [0.65, 1, 1, 0.65],
                    }}
                    transition={{
                      duration: 1.6,
                      repeat: Infinity,
                      repeatDelay: 0.6,
                      ease: 'easeInOut',
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#FFFCF7] cre-outline cre-shadow-sm flex items-center justify-center text-[#141418]">
                      <Hand className="w-5 h-5" />
                    </div>
                  </motion.div>
                </div>
              )}

              {showIdleHint && step === 'pull' && (
                <div
                  data-testid="idle-gesture-hint"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[2%] left-1/2 -translate-x-1/2 z-50 flex flex-col items-center"
                >
                  <motion.div
                    initial={{ y: 20, opacity: 0.85 }}
                    animate={{
                      y: [20, -48, 20],
                      opacity: [0.65, 1, 1, 0.65],
                    }}
                    transition={{
                      duration: 1.6,
                      repeat: Infinity,
                      repeatDelay: 0.6,
                      ease: 'easeInOut',
                    }}
                  >
                    <div className="w-11 h-11 rounded-full bg-[#FFFCF7] cre-outline cre-shadow-sm flex items-center justify-center text-[#141418]">
                      <Hand className="w-5 h-5" />
                    </div>
                  </motion.div>
                </div>
              )}
            </motion.div>
          )}

          {/* STEP 3: Freed Enlarged Card Emerges & Flips 180deg to Reveal Prize Artwork */}
          {step === 'reveal' && (
            <motion.div
              key={`reveal-${prize.id}`}
              initial={{ y: -36, scale: 0.92, opacity: 0.95 }}
              animate={{
                y: 0,
                scale: 1,
                opacity: 1,
                rotateX: pointerTilt.y * -7,
                rotateY: pointerTilt.x * 9,
              }}
              transition={{
                duration: reducedMotion ? 0.2 : 0.48,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative w-[285px] sm:w-[340px] md:w-[375px] aspect-[3/4] perspective-1400 z-30"
            >
              {/* Soft Floor Shadow */}
              <div
                aria-hidden="true"
                className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[78%] h-5 rounded-full bg-[#141418]/25 pointer-events-none"
                style={{ filter: 'blur(7px)' }}
              />

              {/* 3D Flip Container */}
              <motion.div
                animate={{ rotateY: cardFlipped ? 180 : 0 }}
                transition={{
                  duration: reducedMotion ? 0.25 : 0.72,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  transformStyle: 'preserve-3d',
                  boxShadow: cardFlipped
                    ? '0 0 0 3px #141418, 0 0 32px 8px rgba(156, 216, 255, 0.95), 0 18px 34px rgba(20, 20, 24, 0.24)'
                    : '0 18px 34px rgba(20, 20, 24, 0.22)',
                }}
                className="relative w-full h-full rounded-[22px] preserve-3d"
              >
                {/* Back Face (rotateY(0deg)) */}
                <div
                  className="absolute inset-0 rounded-[22px] overflow-hidden cre-outline bg-[#E3F4FF] backface-hidden"
                  style={{ transform: 'rotateY(0deg)' }}
                >
                  <SafeArtwork
                    src={CARD_BACK_IMAGE}
                    alt="CRE CARD Back Crest"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Front Prize Face (rotateY(180deg), NO PRIZE NAME) */}
                <div
                  className="absolute inset-0 rounded-[22px] overflow-hidden cre-outline bg-[#E3F4FF] backface-hidden flex flex-col"
                  style={{ transform: 'rotateY(180deg)' }}
                >
                  <div className="px-4 py-2.5 bg-[#E3F4FF] border-b-[2.5px] border-[#141418] flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm text-[#141418] truncate">
                      {pack.series}
                    </span>
                    <Sparkles className="w-4 h-4 text-[#141418] shrink-0" />
                  </div>

                  <div className="relative flex-1 overflow-hidden bg-transparent p-2.5">
                    <SafeArtwork
                      src={prize.imageUrl}
                      alt={`${pack.name} prize artwork`}
                      className="w-full h-full object-contain"
                    />
                    {cardFlipped && !reducedMotion && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                      >
                        <div className="w-1/2 h-[170%] -top-[35%] bg-gradient-to-r from-transparent via-white/60 to-transparent absolute animate-holo-sweep" />
                      </div>
                    )}
                  </div>

                  <div className="px-4 py-2.5 bg-[#FFFCF7]/95 border-t-[2.5px] border-[#141418] flex items-center justify-between gap-2 text-xs sm:text-sm text-[#141418]/85">
                    <span className="truncate">{pack.name}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatPrizeProbability(prizeProbability)}
                    </span>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </div>

        {/* Reveal Summary & Actions (ONLY shown after prize card comes out) */}
        {step === 'reveal' && (
          <div className="mt-4 w-full max-w-md flex flex-col items-center gap-3">
            <div className="w-full bg-white/95 rounded-2xl cre-outline cre-shadow px-4 py-3 text-center">
              <div className="text-xs text-[#141418]/70">
                {pack.series} · {formatPrizeProbability(prizeProbability)} · {fulfillmentLabel}
              </div>
              <h2 className="text-lg sm:text-xl text-[#141418] mt-0.5">
                Saved to Your Warehouse!
              </h2>
              {user && (
                <p className="text-xs text-[#141418]/80 mt-1 inline-flex items-center justify-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5" />
                  Remaining Chances: <strong className="tabular-nums">{user.drawChances}</strong>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleDrawAgain}
                disabled={!canDrawAgain.allowed}
                title={canDrawAgain.reason || 'Draw another prize from this pack'}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl cre-outline cre-shadow-sm cre-btn-press text-sm whitespace-nowrap ${
                  canDrawAgain.allowed
                    ? 'bg-[#9CD8FF] text-[#141418] cursor-pointer'
                    : 'bg-[#F1F3F6] text-[#141418]/50 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Draw Again (-1)
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveView('warehouse');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAE2FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
              >
                <PackageOpen className="w-4 h-4" />
                Warehouse
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewPrizeDetails(prize);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                Inspect
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFCF7] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
