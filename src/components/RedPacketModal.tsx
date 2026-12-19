import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { RED_PACKET_IMAGE } from '../data/seedCatalog';
import {
  canClaimRedPacket,
  getUserRedPacketClaimsCount,
  isRedPacketAvailable,
} from '../utils/drawLogic';
import { playStageSound } from '../utils/soundFx';

export function RedPacketModal() {
  const {
    packs,
    redPackets,
    redPacketClaims,
    redPacketModalOpen,
    activeRedPacketId,
    closeRedPacketModal,
    claimRedPacket,
    user,
    muted,
    setAuthModalOpen,
    showToast,
  } = useStore();

  const [opening, setOpening] = useState(false);
  const [revealedChances, setRevealedChances] = useState<number | null>(null);

  const availableCampaigns = useMemo(
    () => redPackets.filter((r) => isRedPacketAvailable(r)),
    [redPackets]
  );

  const campaign = useMemo(() => {
    if (activeRedPacketId) {
      const exact = redPackets.find((r) => r.id === activeRedPacketId);
      if (exact) return exact;
    }
    return availableCampaigns[0] ?? redPackets[0] ?? null;
  }, [activeRedPacketId, availableCampaigns, redPackets]);

  // Reset transient modal reveal state whenever modal opens or campaign switches
  useEffect(() => {
    setOpening(false);
    setRevealedChances(null);
  }, [redPacketModalOpen, campaign?.id]);

  // Close on Escape
  useEffect(() => {
    if (!redPacketModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRedPacketModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redPacketModalOpen, closeRedPacketModal]);

  if (!redPacketModalOpen || !campaign) return null;

  const myClaims = redPacketClaims.filter(
    (c) => c.campaignId === campaign.id && c.uid === user?.uid
  );
  const myClaimCount = getUserRedPacketClaimsCount(
    redPacketClaims,
    campaign.id,
    user?.uid
  );
  const maxPerUser = Math.max(1, Math.floor(campaign.maxClaimsPerUser || 1));
  const eligibility = canClaimRedPacket(user, campaign, redPacketClaims);
  const lastClaim = myClaims[0] ?? null;

  const handleOpenCoin = async () => {
    if (opening) return;

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (!eligibility.allowed) {
      showToast(eligibility.reason || 'Unable to claim this Red Packet.');
      return;
    }

    setOpening(true);
    playStageSound('opening', muted);

    await new Promise((resolve) => window.setTimeout(resolve, 480));
    const result = await claimRedPacket(campaign.id);
    setOpening(false);

    if (result.ok && typeof result.chancesAwarded === 'number') {
      playStageSound('reveal', muted);
      setRevealedChances(result.chancesAwarded);
    } else if (result.error) {
      showToast(result.error);
    }
  };

  const envelopeImage = campaign.imageUrl || RED_PACKET_IMAGE;
  const showRewardOnPocket =
    revealedChances !== null ||
    (Boolean(user) && myClaimCount >= maxPerUser && Boolean(lastClaim));
  const displayedChances = revealedChances ?? lastClaim?.chancesAwarded ?? 0;

  const targetPack = campaign.targetPackId
    ? packs.find((p) => p.id === campaign.targetPackId) || null
    : null;
  const scopedPrizeCount = campaign.targetPrizeIds?.length ?? 0;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={campaign.title}
        className="fixed inset-0 z-50 bg-[#141418]/75 flex items-center justify-center p-2 sm:p-4"
        onClick={closeRedPacketModal}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-[min(68vw,calc(66vh*853/1844))] max-w-[300px] aspect-[853/1844] rounded-[24px] overflow-hidden border-[3px] border-[#141418] shadow-[0_24px_48px_rgba(20,20,24,0.42)] bg-[#D9383A] select-none"
        >
          {/* Close (X) inside top-right corner of the Red Packet */}
          <button
            type="button"
            onClick={closeRedPacketModal}
            aria-label="Close Red Packet modal"
            className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/95 border-2 border-[#141418] shadow-md flex items-center justify-center cursor-pointer hover:bg-[#FFD6E8] transition-colors"
          >
            <X className="w-4 h-4 text-[#141418]" />
          </button>

          {/* Red Packet Artwork */}
          <img
            src={envelopeImage}
            alt={campaign.title}
            className="w-full h-full object-cover pointer-events-none block"
          />

          {/* Pixel-exact centered wrapper for the "開" coin hotspot */}
          {!showRewardOnPocket && (
            <div className="absolute left-[49.94%] top-[70.77%] -translate-x-1/2 -translate-y-1/2 w-[29.6%] aspect-square z-10">
              <motion.button
                type="button"
                onClick={handleOpenCoin}
                disabled={opening}
                aria-label="Open Red Packet (開)"
                animate={
                  opening
                    ? { rotateY: [0, 360, 720], scale: [1, 1.08, 0.96] }
                    : { rotateY: 0, scale: 1 }
                }
                transition={{ duration: 0.48, ease: 'easeInOut' }}
                whileHover={opening ? undefined : { scale: 1.04 }}
                whileTap={opening ? undefined : { scale: 0.95 }}
                className="group relative w-full h-full rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF2B2] bg-transparent border-0 p-0"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-[#FFF2B2]/75 shadow-[0_0_18px_rgba(255,242,178,0.65)] group-hover:border-white transition-colors"
                />
              </motion.button>
            </div>
          )}

          {/* Opened Result rendered seamlessly in gold/cream directly over the crimson red pocket */}
          {showRewardOnPocket && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-[16%] top-[77.5%] bottom-[12.5%] z-10 flex flex-col items-center justify-center text-center pointer-events-none"
            >
              <div className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#FFE9A3] drop-shadow-[0_2px_4px_rgba(92,10,16,0.95)]">
                {revealedChances !== null ? '恭喜获得' : '已领取'}
              </div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-[#FFF7D6] drop-shadow-[0_2px_8px_rgba(88,8,14,0.98)] tabular-nums whitespace-nowrap">
                +{displayedChances} 次抽奖机会
              </div>
              {(targetPack || scopedPrizeCount > 0) && (
                <div className="mt-1 text-[10px] font-medium text-[#FFE9A3]/95 drop-shadow-[0_2px_4px_rgba(92,10,16,0.95)] leading-tight">
                  {targetPack ? `仅限 ${targetPack.name}` : '指定奖品范围'}
                  {scopedPrizeCount > 0 ? ` · ${scopedPrizeCount} 件限定` : ''}
                </div>
              )}
            </motion.div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
