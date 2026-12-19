import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarCheck2, Check, Gift, Lock, Ticket, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  canClaimDailyCheckIn,
  getCheckInRewardChances,
  getLocalDateKey,
} from '../utils/drawLogic';
import { playStageSound } from '../utils/soundFx';

function getMidnightCountdown(): string {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0
  );
  const diff = Math.max(0, nextMidnight.getTime() - now.getTime());
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function DailyCheckInModal() {
  const {
    user,
    packs,
    dailyCheckInConfig,
    dailyCheckInModalOpen,
    setDailyCheckInModalOpen,
    claimDailyCheckIn,
    setAuthModalOpen,
    muted,
  } = useStore();

  const [claiming, setClaiming] = useState(false);
  const [countdown, setCountdown] = useState(() => getMidnightCountdown());

  useEffect(() => {
    if (!dailyCheckInModalOpen) return;
    setCountdown(getMidnightCountdown());
    const id = window.setInterval(() => setCountdown(getMidnightCountdown()), 30000);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDailyCheckInModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dailyCheckInModalOpen, setDailyCheckInModalOpen]);

  if (!dailyCheckInModalOpen) return null;

  const todayKey = getLocalDateKey();
  const alreadyClaimedToday = user?.lastCheckInDate === todayKey;
  const eligibility = canClaimDailyCheckIn(user, todayKey);
  const rawStreak = Math.max(0, Math.min(7, user?.checkInStreak || 0));
  const todayDayNumber = alreadyClaimedToday
    ? Math.max(1, rawStreak)
    : rawStreak >= 7
      ? 1
      : rawStreak + 1;
  const todayReward = getCheckInRewardChances(todayDayNumber);

  const days = [1, 2, 3, 4, 5, 6].map((dayNum) => {
    const claimed = dayNum <= rawStreak;
    const isToday = !alreadyClaimedToday && dayNum === todayDayNumber;
    return { dayNum, claimed, isToday };
  });

  const day7Claimed = alreadyClaimedToday && rawStreak >= 7;
  const day7IsToday = !alreadyClaimedToday && todayDayNumber === 7;

  const handleAction = async () => {
    if (claiming) return;
    if (!user) {
      setDailyCheckInModalOpen(false);
      setAuthModalOpen(true);
      return;
    }
    if (!eligibility.allowed) return;
    setClaiming(true);
    playStageSound('opening', muted);
    const res = await claimDailyCheckIn();
    setClaiming(false);
    if (res.ok) {
      playStageSound('reveal', muted);
    }
  };

  const targetCheckInPack = dailyCheckInConfig.targetPackId
    ? packs.find((p) => p.id === dailyCheckInConfig.targetPackId) || null
    : null;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Daily Check-In"
        className="fixed inset-0 z-50 bg-[#141418]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
        onClick={() => setDailyCheckInModalOpen(false)}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[430px] pt-20 sm:pt-24 my-auto"
        >
          {/* Floating Centered Transparent CRE CARD Logo */}
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none">
            <img
              src="/assets/aistudio/cre_logo_transparent.png"
              alt="CRE CARD Logo"
              className="w-40 sm:w-48 h-auto max-h-28 object-contain drop-shadow-[0_6px_14px_rgba(20,20,24,0.28)]"
            />
            <div className="mt-1 px-4 py-1 rounded-full bg-[#FFF2B2] border-2 border-[#141418] text-xs font-bold text-[#141418] shadow-[2px_2px_0_#141418] whitespace-nowrap">
              CRE CARD · Day 7 Bonus +2
            </div>
          </div>

          {/* Main Check-In Card in CRE Light Pastel + Ink Theme */}
          <div className="relative rounded-[28px] bg-gradient-to-b from-[#E3F4FF] via-[#FFFCF7] to-[#FFFCF7] cre-outline cre-shadow-lg p-5 sm:p-6 pt-14 sm:pt-16 text-[#141418]">
            <button
              type="button"
              onClick={() => setDailyCheckInModalOpen(false)}
              aria-label="Close Daily Check-In modal"
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white hover:bg-[#FFD6E8] cre-outline flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4 text-[#141418]" />
            </button>

            <div className="text-center space-y-1.5">
              <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141418]">
                Daily Check-In
              </h2>
              <p className="text-xs text-[#141418]/75 flex items-center justify-center gap-1.5">
                <CalendarCheck2 className="w-3.5 h-3.5 text-[#3C8EC9]" />
                <span>
                  Next Reset in <strong className="text-[#141418] tabular-nums">{countdown}</strong>
                  {' · '}Streak {rawStreak}/7 Days
                </span>
              </p>
              {targetCheckInPack && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#EAE2FF] border border-[#141418]/20 text-[11px] font-bold text-[#141418]">
                  指定卡包：{targetCheckInPack.name}
                </div>
              )}
            </div>

            {/* Days 1–6 Grid */}
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {days.map(({ dayNum, claimed, isToday }) => (
                <div
                  key={dayNum}
                  className={`rounded-2xl p-3 flex flex-col items-center justify-between min-h-[104px] border-2 border-[#141418] transition-all ${
                    claimed
                      ? 'bg-[#EAE2FF] text-[#141418]'
                      : isToday
                        ? 'bg-[#FFF2B2] text-[#141418] shadow-[3px_3px_0_#141418]'
                        : 'bg-white text-[#141418]/65'
                  }`}
                >
                  <span className="text-[11px] font-bold tracking-wider uppercase opacity-80">
                    DAY {dayNum}
                  </span>

                  <div
                    className={`w-10 h-10 rounded-full border-2 border-[#141418] flex items-center justify-center ${
                      claimed
                        ? 'bg-[#9CD8FF] text-[#141418]'
                        : isToday
                          ? 'bg-[#FFD6E8] text-[#141418]'
                          : 'bg-[#F4F2EE] text-[#141418]/50'
                    }`}
                  >
                    {claimed ? (
                      <Check className="w-5 h-5" />
                    ) : isToday ? (
                      <Ticket className="w-5 h-5" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>

                  <span className="text-[11px] font-bold tracking-tight text-center">
                    {claimed ? 'CLAIMED' : isToday ? '+1 CHANCE' : '+1 Chance'}
                  </span>
                </div>
              ))}
            </div>

            {/* Day 7 Wide Pass Card (+2 Chances!) */}
            <div
              className={`mt-2.5 rounded-2xl p-3.5 border-2 border-[#141418] flex items-center justify-between gap-3 ${
                day7Claimed
                  ? 'bg-[#EAE2FF]'
                  : day7IsToday
                    ? 'bg-gradient-to-r from-[#9CD8FF] via-[#FFF2B2] to-[#FFD6E8] shadow-[3px_3px_0_#141418]'
                    : 'bg-gradient-to-r from-[#E3F4FF] via-[#FFFCF7] to-[#FFD6E8]/70'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-[11px] font-bold tracking-wider uppercase text-[#3C8EC9]">
                  DAY 7 · +2 CHANCES
                </div>
                <div className="text-base font-bold text-[#141418] truncate">
                  Weekly Collector Bonus
                </div>
                <div className="text-xs text-[#141418]/75 truncate">
                  {day7Claimed
                    ? 'Day 7 double reward claimed (+2 Chances)'
                    : 'Check in on Day 7 for +2 Draw Chances'}
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                <span className="px-2 py-1 rounded-lg bg-[#FFF2B2] border-2 border-[#141418] text-xs font-bold text-[#141418] tabular-nums">
                  +2x
                </span>
                <div className="w-11 h-11 rounded-xl bg-white border-2 border-[#141418] flex items-center justify-center text-[#141418]">
                  {day7Claimed ? <Check className="w-5 h-5" /> : <Gift className="w-5 h-5 text-[#D93A55]" />}
                </div>
              </div>
            </div>

            {/* Primary CTA Button */}
            <button
              type="button"
              onClick={handleAction}
              disabled={Boolean(user) && (!eligibility.allowed || claiming)}
              className={`mt-5 w-full py-3.5 rounded-2xl font-bold text-base border-[2.5px] border-[#141418] transition-all cursor-pointer ${
                !user || eligibility.allowed
                  ? 'bg-[#9CD8FF] hover:bg-[#FFD6E8] text-[#141418] shadow-[4px_4px_0_#141418] active:translate-y-0.5 active:shadow-[2px_2px_0_#141418]'
                  : 'bg-[#EAE2FF]/65 text-[#141418]/60 cursor-not-allowed'
              }`}
            >
              {!user
                ? 'Sign Up / Login to Claim'
                : claiming
                  ? 'Claiming...'
                  : alreadyClaimedToday
                    ? `Checked In Today ✓ (+${todayReward} Added)`
                    : `Check In (+${todayReward} Draw Chance${todayReward > 1 ? 's' : ''})`}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
