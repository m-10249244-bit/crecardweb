import type {
  DrawMilestoneConfig,
  Pack,
  PackPrize,
  PrizeTier,
  RedPacketCampaign,
  RedPacketClaim,
  RiggedDrawRule,
  ScopedPrizeCredit,
  UserProfile,
  WarehouseItemStatus,
} from '../types/cre';

export const PRIZE_TIERS: PrizeTier[] = ['V1', 'V2', 'V3', 'V4'];

export function normalizePrizeTier(tier?: string | null): PrizeTier {
  if (tier === 'V1' || tier === 'V2' || tier === 'V3' || tier === 'V4') {
    return tier;
  }
  return 'V1';
}

export function getPrizeTierBadgeClass(tier?: PrizeTier | string): string {
  switch (normalizePrizeTier(tier)) {
    case 'V4':
      return 'bg-[#FFF2B2] text-[#141418]';
    case 'V3':
      return 'bg-[#FFD6E8] text-[#141418]';
    case 'V2':
      return 'bg-[#9CD8FF] text-[#141418]';
    case 'V1':
    default:
      return 'bg-[#EAE2FF] text-[#141418]';
  }
}

export function formatPrizePrice(price?: string): string {
  const trimmed = price?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : '—';
}

export function isPackExpired(pack: Pack, nowMs = Date.now()): boolean {
  if (!pack.endsAt) return false;
  const endMs = Date.parse(pack.endsAt);
  if (Number.isNaN(endMs)) return false;
  return nowMs >= endMs;
}

export function isPackAvailableForDraw(pack: Pack, nowMs = Date.now()): boolean {
  if (!pack.isActive) return false;
  return !isPackExpired(pack, nowMs);
}

export function formatPackCountdown(
  endsAt: string | null,
  nowMs = Date.now()
): string {
  if (!endsAt) return 'Always Open';
  const endMs = Date.parse(endsAt);
  if (Number.isNaN(endMs)) return 'Always Open';
  const diff = endMs - nowMs;
  if (diff <= 0) return 'Ended';

  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export interface DrawEligibility {
  allowed: boolean;
  reason?: string;
}

export function getUsablePackChances(
  user: UserProfile | null,
  packId: string
): { total: number; universal: number; packSpecific: number; scoped: number } {
  if (!user) {
    return { total: 0, universal: 0, packSpecific: 0, scoped: 0 };
  }
  const universal = Math.max(0, user.drawChances ?? 0);
  const packSpecific = Math.max(0, user.packChances?.[packId] ?? 0);
  const scoped = (user.scopedPrizeCredits || [])
    .filter((c) => c.remaining > 0 && (!c.packId || c.packId === packId))
    .reduce((sum, c) => sum + c.remaining, 0);
  return {
    total: universal + packSpecific + scoped,
    universal,
    packSpecific,
    scoped,
  };
}

export function getNextMatchingScopedCredit(
  user: UserProfile | null,
  packId: string
): ScopedPrizeCredit | null {
  if (!user?.scopedPrizeCredits) return null;
  return (
    user.scopedPrizeCredits.find(
      (c) => c.remaining > 0 && (!c.packId || c.packId === packId) && c.prizeIds.length > 0
    ) ?? null
  );
}

export function consumeOneDrawChance(
  user: UserProfile,
  packId: string
): {
  nextUser: UserProfile;
  consumedSource: 'scoped' | 'pack' | 'universal';
  usedCredit: ScopedPrizeCredit | null;
} {
  const credits = Array.isArray(user.scopedPrizeCredits) ? user.scopedPrizeCredits : [];
  const matchingCreditIdx = credits.findIndex(
    (c) => c.remaining > 0 && (!c.packId || c.packId === packId)
  );
  if (matchingCreditIdx !== -1) {
    const usedCredit = credits[matchingCreditIdx];
    const nextCredits = credits
      .map((c, idx) =>
        idx === matchingCreditIdx ? { ...c, remaining: Math.max(0, c.remaining - 1) } : c
      )
      .filter((c) => c.remaining > 0);
    return {
      nextUser: {
        ...user,
        scopedPrizeCredits: nextCredits,
      },
      consumedSource: 'scoped',
      usedCredit,
    };
  }

  const packBalance = Math.max(0, user.packChances?.[packId] ?? 0);
  if (packBalance > 0) {
    const nextPackChances = { ...(user.packChances || {}) };
    const updatedPackBalance = packBalance - 1;
    if (updatedPackBalance > 0) {
      nextPackChances[packId] = updatedPackBalance;
    } else {
      delete nextPackChances[packId];
    }
    return {
      nextUser: {
        ...user,
        packChances: nextPackChances,
      },
      consumedSource: 'pack',
      usedCredit: null,
    };
  }

  return {
    nextUser: {
      ...user,
      drawChances: Math.max(0, (user.drawChances ?? 0) - 1),
    },
    consumedSource: 'universal',
    usedCredit: null,
  };
}

export function canUserDraw(
  user: UserProfile | null,
  pack: Pack,
  packPrizes: PackPrize[],
  nowMs = Date.now()
): DrawEligibility {
  if (!user) {
    return { allowed: false, reason: 'Please login to draw from this pack.' };
  }
  if (user.banned) {
    return {
      allowed: false,
      reason: user.banReason
        ? `Account banned: ${user.banReason}`
        : 'Your account has been banned by an administrator.',
    };
  }
  if (!pack.isActive) {
    return { allowed: false, reason: 'This pack is currently paused by admin.' };
  }
  if (isPackExpired(pack, nowMs)) {
    return { allowed: false, reason: 'This pack drawing period has ended.' };
  }
  if (packPrizes.length === 0) {
    return { allowed: false, reason: 'No prize images uploaded for this pack yet.' };
  }
  if (getUsablePackChances(user, pack.id).total <= 0) {
    return {
      allowed: false,
      reason: 'No draw chances left. Ask an admin to add draw chances.',
    };
  }
  return { allowed: true };
}

export function parsePrizePriceValue(price?: string): number | null {
  if (!price) return null;
  const cleaned = price.replace(/,/g, '');
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function isDropRateTotalValid(
  rates: number[],
  tolerance = 0.05
): boolean {
  if (rates.length === 0) return false;
  for (const r of rates) {
    if (!Number.isFinite(r) || r < 0 || r > 100) return false;
  }
  const sum = rates.reduce((acc, r) => acc + r, 0);
  return Math.abs(sum - 100) <= tolerance;
}

export function computeInversePriceDropRates(
  packPrizes: Pick<PackPrize, 'id' | 'price'>[]
): Map<string, number> {
  const result = new Map<string, number>();
  if (packPrizes.length === 0) return result;
  if (packPrizes.length === 1) {
    result.set(packPrizes[0].id, 100);
    return result;
  }

  const parsedPrices = packPrizes.map((p) => parsePrizePriceValue(p.price));
  const validSorted = parsedPrices
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const medianPrice =
    validSorted.length > 0
      ? validSorted[Math.floor(validSorted.length / 2)]
      : 100;

  // Higher price => strictly lower inverse weight
  const rawWeights = parsedPrices.map((val) => {
    const effective = val ?? medianPrice;
    return 1 / Math.max(0.01, effective);
  });
  const totalWeight = rawWeights.reduce((acc, w) => acc + w, 0);

  const rounded = rawWeights.map((w) =>
    Math.round(((w / totalWeight) * 100) * 10) / 10
  );

  // Clamp min 0.1% when pack has <= 500 prizes so every item retains non-zero display odds
  if (packPrizes.length <= 500) {
    for (let i = 0; i < rounded.length; i++) {
      if (rounded[i] <= 0) rounded[i] = 0.1;
    }
  }

  // Adjust the largest-weight item so sum equals exact 100.0
  let maxIdx = 0;
  for (let i = 1; i < rounded.length; i++) {
    if (rounded[i] > rounded[maxIdx]) maxIdx = i;
  }
  const sumOthers = rounded.reduce(
    (acc, val, idx) => (idx === maxIdx ? acc : acc + val),
    0
  );
  rounded[maxIdx] = Math.max(
    0,
    Math.round((100 - sumOthers) * 10) / 10
  );

  packPrizes.forEach((p, idx) => {
    result.set(p.id, rounded[idx]);
  });
  return result;
}

export function getPrizeNormalizedProbabilities(
  packPrizes: PackPrize[]
): Map<string, number> {
  const result = new Map<string, number>();
  if (packPrizes.length === 0) return result;

  const fallbackWeight = 100 / packPrizes.length;
  const weights = packPrizes.map((prize) =>
    typeof prize.dropRate === 'number' && Number.isFinite(prize.dropRate) && prize.dropRate > 0
      ? prize.dropRate
      : fallbackWeight
  );

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0) {
    const equal = 100 / packPrizes.length;
    packPrizes.forEach((p) => result.set(p.id, equal));
    return result;
  }

  packPrizes.forEach((p, idx) => {
    result.set(p.id, (weights[idx] / totalWeight) * 100);
  });
  return result;
}

export function formatPrizeProbability(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  const rounded = Math.round(pct * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}

export function pickPackPrize(
  packPrizes: PackPrize[],
  randomFn: () => number = Math.random
): PackPrize | null {
  if (packPrizes.length === 0) return null;

  const probs = getPrizeNormalizedProbabilities(packPrizes);
  const roll = Math.max(0, Math.min(0.999999999, randomFn())) * 100;

  let cumulative = 0;
  for (const prize of packPrizes) {
    cumulative += probs.get(prize.id) ?? 0;
    if (roll < cumulative) {
      return prize;
    }
  }
  return packPrizes[packPrizes.length - 1];
}

export function getEligiblePrizePoolForUser(
  packPrizes: PackPrize[],
  userUid?: string | null
): PackPrize[] {
  return packPrizes.filter((prize) => {
    if (prize.undrawable) return false;
    if (prize.designatedWinnerUid && prize.designatedWinnerUid !== userUid) {
      return false;
    }
    return true;
  });
}

export function getActualPrizeProbabilities(
  packPrizes: PackPrize[]
): Map<string, number> {
  const result = new Map<string, number>();
  const drawablePool = packPrizes.filter(
    (p) => !p.undrawable && !p.designatedWinnerUid
  );
  const drawableProbs = getPrizeNormalizedProbabilities(drawablePool);
  for (const prize of packPrizes) {
    result.set(prize.id, drawableProbs.get(prize.id) ?? 0);
  }
  return result;
}

export function getPityPoolForPack(
  pack: Pick<Pack, 'pityPrizeIds'>,
  eligiblePool: PackPrize[]
): PackPrize[] {
  if (eligiblePool.length === 0) return [];
  if (pack.pityPrizeIds && pack.pityPrizeIds.length > 0) {
    const idSet = new Set(pack.pityPrizeIds);
    const designated = eligiblePool.filter((p) => idSet.has(p.id));
    if (designated.length > 0) return designated;
  }
  const v4 = eligiblePool.filter((p) => normalizePrizeTier(p.tier) === 'V4');
  if (v4.length > 0) return v4;
  const v3Plus = eligiblePool.filter((p) => {
    const t = normalizePrizeTier(p.tier);
    return t === 'V4' || t === 'V3';
  });
  if (v3Plus.length > 0) return v3Plus;
  const v2Plus = eligiblePool.filter((p) => normalizePrizeTier(p.tier) === 'V2');
  if (v2Plus.length > 0) return v2Plus;
  return eligiblePool;
}

export interface ResolvePackDrawOptions {
  pack?: Pick<Pack, 'pityEnabled' | 'pityThreshold' | 'pityPrizeIds'>;
  packDrawCount?: number;
  allowedPrizeIds?: string[];
}

export function resolvePackDrawPrize(
  packPrizes: PackPrize[],
  user: Pick<UserProfile, 'uid'> | null,
  riggedRules: RiggedDrawRule[],
  packId: string,
  randomFn: () => number = Math.random,
  options?: ResolvePackDrawOptions
): { prize: PackPrize | null; matchedRule: RiggedDrawRule | null; pityTriggered: boolean } {
  if (packPrizes.length === 0) {
    return { prize: null, matchedRule: null, pityTriggered: false };
  }

  if (user) {
    const activeRule = riggedRules.find(
      (rule) =>
        rule.active &&
        rule.remainingUses > 0 &&
        rule.uid === user.uid &&
        rule.packId === packId &&
        packPrizes.some((p) => p.id === rule.prizeId)
    );
    if (activeRule) {
      const forcedPrize = packPrizes.find((p) => p.id === activeRule.prizeId) || null;
      if (forcedPrize) {
        return { prize: forcedPrize, matchedRule: activeRule, pityTriggered: false };
      }
    }
  }

  let eligiblePool = getEligiblePrizePoolForUser(packPrizes, user?.uid);
  if (eligiblePool.length === 0) {
    return { prize: null, matchedRule: null, pityTriggered: false };
  }

  if (options?.allowedPrizeIds && options.allowedPrizeIds.length > 0) {
    const allowedSet = new Set(options.allowedPrizeIds);
    const scopedPool = eligiblePool.filter((p) => allowedSet.has(p.id));
    if (scopedPool.length > 0) {
      eligiblePool = scopedPool;
    }
  }

  const pityThreshold =
    options?.pack?.pityEnabled && typeof options.pack.pityThreshold === 'number'
      ? Math.max(1, Math.floor(options.pack.pityThreshold))
      : 0;

  if (pityThreshold > 0) {
    const nextCount = Math.max(0, Math.floor(options?.packDrawCount ?? 0)) + 1;
    if (nextCount >= pityThreshold) {
      const pityPool = getPityPoolForPack(options!.pack!, eligiblePool);
      const pickedPity = pickPackPrize(pityPool, randomFn);
      if (pickedPity) {
        return { prize: pickedPity, matchedRule: null, pityTriggered: true };
      }
    }
  }

  const picked = pickPackPrize(eligiblePool, randomFn);
  return { prize: picked, matchedRule: null, pityTriggered: false };
}

export function computeMilestoneProgressUpdate(
  currentProgress: number,
  config: DrawMilestoneConfig
): { nextProgress: number; bonusAwarded: number; triggeredCount: number } {
  const safeCurrent = Math.max(0, Math.floor(currentProgress || 0));
  const incremented = safeCurrent + 1;
  if (!config.enabled || config.drawsRequired < 1 || config.bonusChances < 1) {
    return { nextProgress: incremented, bonusAwarded: 0, triggeredCount: 0 };
  }
  const req = Math.floor(config.drawsRequired);
  const perHit = Math.floor(config.bonusChances);
  const triggeredCount = Math.floor(incremented / req);
  if (triggeredCount <= 0) {
    return { nextProgress: incremented, bonusAwarded: 0, triggeredCount: 0 };
  }
  return {
    nextProgress: incremented % req,
    bonusAwarded: triggeredCount * perHit,
    triggeredCount,
  };
}

export function resolveEffectiveFulfillment(
  packFulfillment?: 'both' | 'shipping' | 'code',
  itemOrPrizeFulfillment?: 'both' | 'shipping' | 'code'
): 'both' | 'shipping' | 'code' {
  if (packFulfillment === 'shipping' || packFulfillment === 'code') {
    return packFulfillment;
  }
  return itemOrPrizeFulfillment ?? packFulfillment ?? 'both';
}

export function getFulfillmentLabel(
  mode?: 'both' | 'shipping' | 'code'
): string {
  switch (mode) {
    case 'shipping':
      return 'Delivery Only';
    case 'code':
      return 'Redemption Code Only';
    case 'both':
    default:
      return 'Ship or Code';
  }
}

export interface ShippingInput {
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  shippingNote?: string;
}

export function validateShippingInput(input: ShippingInput): {
  valid: boolean;
  error?: string;
} {
  if (!input.recipientName.trim() || input.recipientName.trim().length > 80) {
    return { valid: false, error: 'Please enter a valid recipient name (1–80 chars).' };
  }
  if (!input.recipientPhone.trim() || input.recipientPhone.trim().length < 5 || input.recipientPhone.trim().length > 40) {
    return { valid: false, error: 'Please enter a valid contact phone number.' };
  }
  if (!input.shippingAddress.trim() || input.shippingAddress.trim().length < 6 || input.shippingAddress.trim().length > 300) {
    return { valid: false, error: 'Please enter a complete shipping address.' };
  }
  return { valid: true };
}

export function getWarehouseStatusLabel(status: WarehouseItemStatus): string {
  switch (status) {
    case 'stored':
      return 'In Warehouse';
    case 'shipping_requested':
      return 'Shipping Requested';
    case 'shipped':
      return 'Shipped';
    case 'code_requested':
      return 'Code Requested';
    case 'code_issued':
      return 'Code Issued';
  }
}

export function normalizeRedPacketRange(
  minChances: number,
  maxChances: number
): { min: number; max: number } {
  const safeMin = Number.isFinite(minChances) ? Math.max(1, Math.min(100, Math.floor(minChances))) : 1;
  const safeMax = Number.isFinite(maxChances) ? Math.max(1, Math.min(100, Math.floor(maxChances))) : safeMin;
  return safeMin <= safeMax
    ? { min: safeMin, max: safeMax }
    : { min: safeMax, max: safeMin };
}

export function pickRandomRedPacketChances(
  minChances: number,
  maxChances: number,
  randomFn: () => number = Math.random
): number {
  const { min, max } = normalizeRedPacketRange(minChances, maxChances);
  if (min === max) return min;
  const roll = Math.max(0, Math.min(0.999999999, randomFn()));
  return min + Math.floor(roll * (max - min + 1));
}

export function isRedPacketExpired(
  campaign: Pick<RedPacketCampaign, 'endsAt'>,
  nowMs = Date.now()
): boolean {
  if (!campaign.endsAt) return false;
  const endMs = Date.parse(campaign.endsAt);
  if (Number.isNaN(endMs)) return false;
  return nowMs >= endMs;
}

export function isRedPacketAvailable(
  campaign: RedPacketCampaign,
  nowMs = Date.now()
): boolean {
  if (!campaign.isActive) return false;
  if (isRedPacketExpired(campaign, nowMs)) return false;
  if (
    typeof campaign.totalStock === 'number' &&
    Number.isFinite(campaign.totalStock) &&
    campaign.totalStock > 0 &&
    campaign.claimedCount >= campaign.totalStock
  ) {
    return false;
  }
  return true;
}

export function getUserRedPacketClaimsCount(
  claims: RedPacketClaim[],
  campaignId: string,
  uid?: string | null
): number {
  if (!uid) return 0;
  return claims.filter((c) => !c.revoked && c.campaignId === campaignId && c.uid === uid).length;
}

export function revokeRedPacketClaimOnUser(
  user: UserProfile,
  claim: RedPacketClaim
): { nextUser: UserProfile; deductedChances: number } {
  const targetAmount = Math.max(0, Math.floor(claim.chancesAwarded || 0));
  if (targetAmount === 0) {
    return { nextUser: user, deductedChances: 0 };
  }

  if (claim.targetPrizeIds && claim.targetPrizeIds.length > 0) {
    const credits = Array.isArray(user.scopedPrizeCredits) ? user.scopedPrizeCredits : [];
    const idx = credits.findIndex((c) => c.claimId === claim.id);
    if (idx !== -1) {
      const matched = credits[idx];
      const deduct = Math.min(targetAmount, matched.remaining);
      const nextCredits = credits.filter((_, i) => i !== idx);
      return {
        nextUser: {
          ...user,
          scopedPrizeCredits: nextCredits,
        },
        deductedChances: deduct,
      };
    }
  }

  if (claim.targetPackId) {
    const currentPackBalance = Math.max(0, user.packChances?.[claim.targetPackId] ?? 0);
    const deduct = Math.min(targetAmount, currentPackBalance);
    const nextPackChances = { ...(user.packChances || {}) };
    const remainingPack = currentPackBalance - deduct;
    if (remainingPack > 0) {
      nextPackChances[claim.targetPackId] = remainingPack;
    } else {
      delete nextPackChances[claim.targetPackId];
    }
    return {
      nextUser: {
        ...user,
        packChances: nextPackChances,
      },
      deductedChances: deduct,
    };
  }

  const currentUniversal = Math.max(0, user.drawChances ?? 0);
  const deduct = Math.min(targetAmount, currentUniversal);
  return {
    nextUser: {
      ...user,
      drawChances: currentUniversal - deduct,
    },
    deductedChances: deduct,
  };
}

export function canClaimRedPacket(
  user: UserProfile | null,
  campaign: RedPacketCampaign,
  claims: RedPacketClaim[],
  nowMs = Date.now()
): DrawEligibility {
  if (!user) {
    return { allowed: false, reason: 'Please login to open this Red Packet.' };
  }
  if (user.banned) {
    return {
      allowed: false,
      reason: user.banReason
        ? `Account banned: ${user.banReason}`
        : 'Your account has been banned by an administrator.',
    };
  }
  if (!campaign.isActive) {
    return { allowed: false, reason: 'This Red Packet event is currently paused.' };
  }
  if (isRedPacketExpired(campaign, nowMs)) {
    return { allowed: false, reason: 'This Red Packet event has ended.' };
  }
  if (
    typeof campaign.totalStock === 'number' &&
    Number.isFinite(campaign.totalStock) &&
    campaign.totalStock > 0 &&
    campaign.claimedCount >= campaign.totalStock
  ) {
    return { allowed: false, reason: 'All Red Packets in this event have been claimed!' };
  }
  const maxPerUser = Math.max(1, Math.floor(campaign.maxClaimsPerUser || 1));
  const userClaims = getUserRedPacketClaimsCount(claims, campaign.id, user.uid);
  if (userClaims >= maxPerUser) {
    return {
      allowed: false,
      reason: `You already claimed this Red Packet (${userClaims}/${maxPerUser}).`,
    };
  }
  return { allowed: true };
}

export function getEligibleRedPacketsForUser(
  campaigns: RedPacketCampaign[],
  claims: RedPacketClaim[],
  user: UserProfile | null,
  dismissedIds: string[] = [],
  nowMs = Date.now()
): RedPacketCampaign[] {
  if (user?.banned) return [];
  const dismissedSet = new Set(dismissedIds);
  return campaigns.filter((campaign) => {
    if (dismissedSet.has(campaign.id)) return false;
    if (!isRedPacketAvailable(campaign, nowMs)) return false;
    if (!user) return true;
    const maxPerUser = Math.max(1, Math.floor(campaign.maxClaimsPerUser || 1));
    const claimed = getUserRedPacketClaimsCount(claims, campaign.id, user.uid);
    return claimed < maxPerUser;
  });
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getCheckInRewardChances(streakDay: number): number {
  return streakDay === 7 ? 2 : 1;
}

export function canClaimDailyCheckIn(
  user: UserProfile | null,
  todayKey: string = getLocalDateKey()
): DrawEligibility {
  if (!user) {
    return { allowed: false, reason: 'Sign up or login to claim your daily check-in chance.' };
  }
  if (user.banned) {
    return {
      allowed: false,
      reason: user.banReason
        ? `Account banned: ${user.banReason}`
        : 'Your account has been banned by an administrator.',
    };
  }
  if (user.lastCheckInDate === todayKey) {
    return {
      allowed: false,
      reason: 'Already checked in today! Come back tomorrow for your next bonus.',
    };
  }
  return { allowed: true };
}

export function computeNextCheckInState(
  user: Pick<UserProfile, 'lastCheckInDate' | 'checkInStreak' | 'checkInHistory'>,
  now: Date = new Date()
): { dateKey: string; nextStreak: number; rewardChances: number; history: string[] } {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayDateKey(now);
  const currentStreak = Math.max(0, Math.floor(user.checkInStreak || 0));

  let nextStreak = 1;
  if (user.lastCheckInDate === yesterdayKey) {
    nextStreak = currentStreak >= 7 ? 1 : currentStreak + 1;
  } else if (user.lastCheckInDate === todayKey) {
    nextStreak = Math.max(1, currentStreak);
  }

  const prevHistory = Array.isArray(user.checkInHistory) ? user.checkInHistory : [];
  const nextHistory = prevHistory.includes(todayKey)
    ? prevHistory
    : [...prevHistory, todayKey].slice(-30);

  return {
    dateKey: todayKey,
    nextStreak,
    rewardChances: getCheckInRewardChances(nextStreak),
    history: nextHistory,
  };
}

export function canClaimWelcomeFreePack(user: UserProfile | null): DrawEligibility {
  if (!user) {
    return { allowed: false, reason: 'Create an account or sign in to open your Free Pack.' };
  }
  if (user.banned) {
    return {
      allowed: false,
      reason: user.banReason
        ? `Account banned: ${user.banReason}`
        : 'Your account has been banned by an administrator.',
    };
  }
  if (user.welcomePackClaimed) {
    return { allowed: false, reason: 'Welcome Free Pack has already been claimed.' };
  }
  return { allowed: true };
}

export function getDeliveryStepIndex(status: WarehouseItemStatus): number {
  switch (status) {
    case 'stored':
      return 0;
    case 'shipping_requested':
      return 1;
    case 'shipped':
      return 2;
    case 'code_requested':
      return 1;
    case 'code_issued':
      return 3;
    default:
      return 0;
  }
}

