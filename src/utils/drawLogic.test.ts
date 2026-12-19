import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canClaimRedPacket,
  canUserDraw,
  formatPackCountdown,
  formatPrizePrice,
  getActualPrizeProbabilities,
  getEligiblePrizePoolForUser,
  getEligibleRedPacketsForUser,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  getPrizeTierBadgeClass,
  getUserRedPacketClaimsCount,
  getWarehouseStatusLabel,
  isPackAvailableForDraw,
  isPackExpired,
  isRedPacketAvailable,
  normalizePrizeTier,
  normalizeRedPacketRange,
  pickPackPrize,
  pickRandomRedPacketChances,
  resolveEffectiveFulfillment,
  resolvePackDrawPrize,
  validateShippingInput,
  getLocalDateKey,
  getYesterdayDateKey,
  canClaimDailyCheckIn,
  computeNextCheckInState,
  getCheckInRewardChances,
  canClaimWelcomeFreePack,
  getDeliveryStepIndex,
  parsePrizePriceValue,
  isDropRateTotalValid,
  computeInversePriceDropRates,
  getUsablePackChances,
  consumeOneDrawChance,
  computeMilestoneProgressUpdate,
  revokeRedPacketClaimOnUser,
} from './drawLogic';
import type {
  DrawMilestoneConfig,
  Pack,
  PackPrize,
  RedPacketCampaign,
  RedPacketClaim,
  RiggedDrawRule,
  UserProfile,
} from '../types/cre';

const basePack: Pack = {
  id: 'pack-1',
  name: 'Sky Breeze Edition',
  series: 'Cloud Meadow 01',
  description: 'Test pack',
  imageUrl: '/pack.jpg',
  accentTheme: 'baby-blue',
  isActive: true,
  endsAt: '2026-12-01T00:00:00.000Z',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const samplePrizes: PackPrize[] = [
  {
    id: 'prize-1',
    packId: 'pack-1',
    imageUrl: '/p1.jpg',
    finishStyle: 'pastel-foil',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'prize-2',
    packId: 'pack-1',
    imageUrl: '/p2.jpg',
    finishStyle: 'sakura-holo',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

const activeUser: UserProfile = {
  uid: 'u1',
  displayName: 'Mina',
  email: 'mina@example.com',
  bio: '',
  soundEnabled: true,
  role: 'collector',
  drawChances: 2,
  banned: false,
  emailVerified: true,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

test('isPackExpired and formatPackCountdown handle open and ended deadlines', () => {
  const beforeEnd = Date.parse('2026-11-30T12:00:00.000Z');
  const afterEnd = Date.parse('2026-12-02T00:00:00.000Z');

  assert.equal(isPackExpired(basePack, beforeEnd), false);
  assert.equal(isPackAvailableForDraw(basePack, beforeEnd), true);
  assert.equal(formatPackCountdown(basePack.endsAt, beforeEnd), '12h 0m left');

  assert.equal(isPackExpired(basePack, afterEnd), true);
  assert.equal(isPackAvailableForDraw(basePack, afterEnd), false);
  assert.equal(formatPackCountdown(basePack.endsAt, afterEnd), 'Ended');
  assert.equal(formatPackCountdown(null, afterEnd), 'Always Open');
});

test('canUserDraw enforces auth, ban status, draw chances, and pack expiry', () => {
  const now = Date.parse('2026-11-20T00:00:00.000Z');

  assert.equal(canUserDraw(null, basePack, samplePrizes, now).allowed, false);
  assert.equal(
    canUserDraw({ ...activeUser, banned: true }, basePack, samplePrizes, now)
      .allowed,
    false
  );
  assert.equal(
    canUserDraw({ ...activeUser, drawChances: 0 }, basePack, samplePrizes, now)
      .allowed,
    false
  );
  assert.equal(canUserDraw(activeUser, basePack, [], now).allowed, false);
  assert.equal(
    canUserDraw(
      activeUser,
      basePack,
      samplePrizes,
      Date.parse('2026-12-05T00:00:00.000Z')
    ).allowed,
    false
  );
  assert.equal(canUserDraw(activeUser, basePack, samplePrizes, now).allowed, true);
});

test('pickPackPrize selects deterministically based on random generator', () => {
  assert.equal(pickPackPrize([], () => 0.5), null);
  assert.equal(pickPackPrize(samplePrizes, () => 0.0)?.id, 'prize-1');
  assert.equal(pickPackPrize(samplePrizes, () => 0.99)?.id, 'prize-2');
});

test('validateShippingInput and getWarehouseStatusLabel validate customer warehouse requests', () => {
  assert.equal(
    validateShippingInput({
      recipientName: '',
      recipientPhone: '0123456789',
      shippingAddress: '123 Cloud Lane, KL',
    }).valid,
    false
  );
  assert.equal(
    validateShippingInput({
      recipientName: 'Mina',
      recipientPhone: '12',
      shippingAddress: '123 Cloud Lane, KL',
    }).valid,
    false
  );
  assert.equal(
    validateShippingInput({
      recipientName: 'Mina',
      recipientPhone: '+60123456789',
      shippingAddress: 'abc',
    }).valid,
    false
  );
  assert.equal(
    validateShippingInput({
      recipientName: 'Mina Collector',
      recipientPhone: '+60123456789',
      shippingAddress: '88 Pastel Way, Kuala Lumpur',
    }).valid,
    true
  );

  assert.equal(getWarehouseStatusLabel('stored'), 'In Warehouse');
  assert.equal(getWarehouseStatusLabel('shipping_requested'), 'Shipping Requested');
  assert.equal(getWarehouseStatusLabel('shipped'), 'Shipped');
  assert.equal(getWarehouseStatusLabel('code_requested'), 'Code Requested');
  assert.equal(getWarehouseStatusLabel('code_issued'), 'Code Issued');
});

test('normalizePrizeTier, getPrizeTierBadgeClass, and formatPrizePrice format V1-V4 tiers and prices', () => {
  assert.equal(normalizePrizeTier(undefined), 'V1');
  assert.equal(normalizePrizeTier('invalid'), 'V1');
  assert.equal(normalizePrizeTier('V2'), 'V2');
  assert.equal(normalizePrizeTier('V3'), 'V3');
  assert.equal(normalizePrizeTier('V4'), 'V4');

  assert.match(getPrizeTierBadgeClass('V4'), /FFF2B2/);
  assert.match(getPrizeTierBadgeClass('V3'), /FFD6E8/);
  assert.match(getPrizeTierBadgeClass('V2'), /9CD8FF/);
  assert.match(getPrizeTierBadgeClass('V1'), /EAE2FF/);

  assert.equal(formatPrizePrice('  RM 188  '), 'RM 188');
  assert.equal(formatPrizePrice(''), '—');
  assert.equal(formatPrizePrice(undefined), '—');
});

test('normalizeRedPacketRange and pickRandomRedPacketChances respect min/max bounds', () => {
  assert.deepEqual(normalizeRedPacketRange(5, 2), { min: 2, max: 5 });
  assert.deepEqual(normalizeRedPacketRange(0, 150), { min: 1, max: 100 });

  assert.equal(pickRandomRedPacketChances(3, 3, () => 0.5), 3);
  assert.equal(pickRandomRedPacketChances(1, 5, () => 0.0), 1);
  assert.equal(pickRandomRedPacketChances(1, 5, () => 0.9999), 5);
  assert.equal(pickRandomRedPacketChances(2, 6, () => 0.5), 4);
});

test('canClaimRedPacket enforces auth, ban, active status, expiry, stock, and per-user claim limits', () => {
  const now = Date.parse('2026-11-20T00:00:00.000Z');
  const campaign: RedPacketCampaign = {
    id: 'rp-1',
    title: 'CRE 幸运红包',
    imageUrl: '/assets/aistudio/image_19432743.png',
    minChances: 1,
    maxChances: 5,
    maxClaimsPerUser: 1,
    totalStock: 10,
    claimedCount: 2,
    isActive: true,
    endsAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };
  const existingClaims: RedPacketClaim[] = [
    {
      id: 'c-1',
      campaignId: 'rp-1',
      campaignTitle: campaign.title,
      uid: 'u1',
      userName: 'Mina',
      chancesAwarded: 3,
      createdAt: '2026-11-19T00:00:00.000Z',
    },
  ];

  assert.equal(isRedPacketAvailable(campaign, now), true);
  assert.equal(canClaimRedPacket(null, campaign, [], now).allowed, false);
  assert.equal(
    canClaimRedPacket({ ...activeUser, banned: true }, campaign, [], now).allowed,
    false
  );
  assert.equal(
    canClaimRedPacket(activeUser, { ...campaign, isActive: false }, [], now).allowed,
    false
  );
  assert.equal(
    canClaimRedPacket(
      activeUser,
      campaign,
      [],
      Date.parse('2026-12-05T00:00:00.000Z')
    ).allowed,
    false
  );
  assert.equal(
    canClaimRedPacket(activeUser, { ...campaign, claimedCount: 10 }, [], now).allowed,
    false
  );
  assert.equal(getUserRedPacketClaimsCount(existingClaims, 'rp-1', 'u1'), 1);
  assert.equal(canClaimRedPacket(activeUser, campaign, existingClaims, now).allowed, false);
  assert.equal(
    canClaimRedPacket(
      activeUser,
      { ...campaign, maxClaimsPerUser: 2 },
      existingClaims,
      now
    ).allowed,
    true
  );

  // Eligibility helper for auto-popup banner (never pops again once claimed)
  assert.equal(
    getEligibleRedPacketsForUser([campaign], existingClaims, activeUser, [], now).length,
    0
  );
  assert.equal(
    getEligibleRedPacketsForUser([campaign], [], activeUser, ['rp-1'], now).length,
    0
  );
  assert.equal(
    getEligibleRedPacketsForUser([campaign], [], { ...activeUser, banned: true }, [], now)
      .length,
    0
  );
  assert.equal(
    getEligibleRedPacketsForUser([campaign], [], null, [], now).length,
    1
  );
});

test('resolvePackDrawPrize skips undrawable prizes, restricts exclusive prizes, and forces rigged winner rules', () => {
  const riggedPackPrizes: PackPrize[] = [
    {
      ...samplePrizes[0],
      id: 'prize-display-only',
      dropRate: 50,
      undrawable: true,
    },
    {
      ...samplePrizes[1],
      id: 'prize-vip-only',
      dropRate: 30,
      designatedWinnerUid: 'vip-user',
    },
    {
      ...samplePrizes[1],
      id: 'prize-normal',
      dropRate: 20,
    },
  ];

  // Displayed odds still show configured % for undrawable showcase prizes
  const displayed = getPrizeNormalizedProbabilities(riggedPackPrizes);
  assert.equal(displayed.get('prize-display-only'), 50);

  // Actual public pool assigns 0% to display-only & exclusive prizes, 100% to normal pool
  const actual = getActualPrizeProbabilities(riggedPackPrizes);
  assert.equal(actual.get('prize-display-only'), 0);
  assert.equal(actual.get('prize-vip-only'), 0);
  assert.equal(actual.get('prize-normal'), 100);

  // Normal user u1 can only draw prize-normal
  assert.deepEqual(
    getEligiblePrizePoolForUser(riggedPackPrizes, 'u1').map((p) => p.id),
    ['prize-normal']
  );
  const normalResult = resolvePackDrawPrize(riggedPackPrizes, activeUser, [], 'pack-1', () => 0.0);
  assert.equal(normalResult.prize?.id, 'prize-normal');
  assert.equal(normalResult.matchedRule, null);

  // VIP user can draw both vip-only and normal (even at 0.0 roll selects vip-only first)
  const vipResult = resolvePackDrawPrize(
    riggedPackPrizes,
    { uid: 'vip-user' },
    [],
    'pack-1',
    () => 0.0
  );
  assert.equal(vipResult.prize?.id, 'prize-vip-only');

  // Admin forced RiggedDrawRule awards even a display-only prize to the designated user
  const riggedRule: RiggedDrawRule = {
    id: 'rig-1',
    uid: 'u1',
    userName: 'Mina',
    packId: 'pack-1',
    packName: 'Sky Breeze Edition',
    prizeId: 'prize-display-only',
    prizeName: 'Secret Grand Prize',
    prizeImageUrl: '/p1.png',
    remainingUses: 1,
    active: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };

  const forcedResult = resolvePackDrawPrize(
    riggedPackPrizes,
    activeUser,
    [riggedRule],
    'pack-1',
    () => 0.99
  );
  assert.equal(forcedResult.prize?.id, 'prize-display-only');
  assert.equal(forcedResult.matchedRule?.id, 'rig-1');

  // Exhausted or inactive rigged rules are ignored
  const exhaustedResult = resolvePackDrawPrize(
    riggedPackPrizes,
    activeUser,
    [{ ...riggedRule, remainingUses: 0 }],
    'pack-1',
    () => 0.0
  );
  assert.equal(exhaustedResult.prize?.id, 'prize-normal');
  assert.equal(exhaustedResult.matchedRule, null);
});

test('daily check-in, welcome free pack, and delivery steps enforce once-per-day and progression rules', () => {
  const day1 = new Date(2026, 11, 16, 10, 0, 0);
  const day2 = new Date(2026, 11, 17, 10, 0, 0);
  const day1Key = getLocalDateKey(day1);
  const yesterdayFromDay2 = getYesterdayDateKey(day2);
  assert.equal(day1Key, yesterdayFromDay2);

  assert.equal(canClaimDailyCheckIn(null, day1Key).allowed, false);
  assert.equal(canClaimDailyCheckIn(activeUser, day1Key).allowed, true);
  assert.equal(
    canClaimDailyCheckIn({ ...activeUser, lastCheckInDate: day1Key }, day1Key).allowed,
    false
  );

  const streak1 = computeNextCheckInState(activeUser, day1);
  assert.equal(streak1.nextStreak, 1);
  assert.equal(streak1.rewardChances, 1);
  assert.equal(streak1.dateKey, day1Key);

  const streak2 = computeNextCheckInState(
    {
      lastCheckInDate: streak1.dateKey,
      checkInStreak: streak1.nextStreak,
      checkInHistory: streak1.history,
    },
    day2
  );
  assert.equal(streak2.nextStreak, 2);
  assert.equal(streak2.rewardChances, 1);

  const streak7 = computeNextCheckInState(
    {
      lastCheckInDate: day1Key,
      checkInStreak: 6,
      checkInHistory: [day1Key],
    },
    day2
  );
  assert.equal(streak7.nextStreak, 7);
  assert.equal(streak7.rewardChances, 2);
  assert.equal(getCheckInRewardChances(6), 1);
  assert.equal(getCheckInRewardChances(7), 2);

  const wrapAround = computeNextCheckInState(
    {
      lastCheckInDate: day1Key,
      checkInStreak: 7,
      checkInHistory: [day1Key],
    },
    day2
  );
  assert.equal(wrapAround.nextStreak, 1);
  assert.equal(wrapAround.rewardChances, 1);

  assert.equal(canClaimWelcomeFreePack(null).allowed, false);
  assert.equal(canClaimWelcomeFreePack(activeUser).allowed, true);
  assert.equal(
    canClaimWelcomeFreePack({ ...activeUser, welcomePackClaimed: true }).allowed,
    false
  );

  assert.equal(getDeliveryStepIndex('stored'), 0);
  assert.equal(getDeliveryStepIndex('shipping_requested'), 1);
  assert.equal(getDeliveryStepIndex('shipped'), 2);

  assert.equal(resolveEffectiveFulfillment('shipping', 'both'), 'shipping');
  assert.equal(resolveEffectiveFulfillment('code', 'shipping'), 'code');
  assert.equal(resolveEffectiveFulfillment('both', 'code'), 'code');
  assert.equal(resolveEffectiveFulfillment(undefined, undefined), 'both');
});

test('computeInversePriceDropRates assigns strictly lower odds to higher prices and totals 100%', () => {
  assert.equal(parsePrizePriceValue('RM 188'), 188);
  assert.equal(parsePrizePriceValue('$1,250.50'), 1250.5);
  assert.equal(parsePrizePriceValue('—'), null);

  assert.equal(isDropRateTotalValid([50, 50]), true);
  assert.equal(isDropRateTotalValid([33.3, 33.3, 33.4]), true);
  assert.equal(isDropRateTotalValid([40, 40]), false);
  assert.equal(isDropRateTotalValid([60, 60]), false);
  assert.equal(isDropRateTotalValid([]), false);

  const pricedPrizes: Pick<PackPrize, 'id' | 'price'>[] = [
    { id: 'cheap', price: 'RM 50' },
    { id: 'mid', price: 'RM 100' },
    { id: 'rare', price: 'RM 500' },
  ];

  const rates = computeInversePriceDropRates(pricedPrizes);
  const cheapRate = rates.get('cheap')!;
  const midRate = rates.get('mid')!;
  const rareRate = rates.get('rare')!;

  assert.ok(cheapRate > midRate);
  assert.ok(midRate > rareRate);
  assert.equal(isDropRateTotalValid([cheapRate, midRate, rareRate]), true);
  assert.equal(Math.round((cheapRate + midRate + rareRate) * 10) / 10, 100);
});

test('scoped pack/prize chances, pity guarantee, draw milestones, and red packet revoke work accurately', () => {
  const richUser: UserProfile = {
    ...activeUser,
    drawChances: 1,
    packChances: { 'pack-1': 1 },
    scopedPrizeCredits: [
      {
        id: 'credit-1',
        claimId: 'claim-scoped',
        packId: 'pack-1',
        prizeIds: ['prize-2'],
        remaining: 1,
        source: 'Test Red Packet',
      },
    ],
  };

  // Total usable chances in pack-1 = 1 universal + 1 pack + 1 scoped = 3; in pack-2 = 1 universal
  assert.deepEqual(getUsablePackChances(richUser, 'pack-1'), {
    total: 3,
    universal: 1,
    packSpecific: 1,
    scoped: 1,
  });
  assert.deepEqual(getUsablePackChances(richUser, 'pack-2'), {
    total: 1,
    universal: 1,
    packSpecific: 0,
    scoped: 0,
  });

  // Consuming prioritizes scoped -> pack -> universal
  const step1 = consumeOneDrawChance(richUser, 'pack-1');
  assert.equal(step1.consumedSource, 'scoped');
  assert.deepEqual(step1.usedCredit?.prizeIds, ['prize-2']);
  assert.equal(step1.nextUser.scopedPrizeCredits?.length, 0);

  // Scoped prize pool limits to prize-2 even if random roll is 0.0
  const scopedDraw = resolvePackDrawPrize(
    samplePrizes,
    richUser,
    [],
    'pack-1',
    () => 0.0,
    { allowedPrizeIds: step1.usedCredit?.prizeIds }
  );
  assert.equal(scopedDraw.prize?.id, 'prize-2');

  const step2 = consumeOneDrawChance(step1.nextUser, 'pack-1');
  assert.equal(step2.consumedSource, 'pack');
  assert.equal(step2.nextUser.packChances?.['pack-1'], undefined);

  const step3 = consumeOneDrawChance(step2.nextUser, 'pack-1');
  assert.equal(step3.consumedSource, 'universal');
  assert.equal(step3.nextUser.drawChances, 0);

  // Pity guarantee triggers on the Nth draw when packDrawCount reaches pityThreshold - 1
  const pityPack: Pack = {
    ...basePack,
    pityEnabled: true,
    pityThreshold: 5,
    pityPrizeIds: ['prize-2'],
    showPityNotice: false,
  };
  const beforePity = resolvePackDrawPrize(
    samplePrizes,
    activeUser,
    [],
    'pack-1',
    () => 0.0,
    { pack: pityPack, packDrawCount: 3 }
  );
  assert.equal(beforePity.pityTriggered, false);
  assert.equal(beforePity.prize?.id, 'prize-1');

  const atPity = resolvePackDrawPrize(
    samplePrizes,
    activeUser,
    [],
    'pack-1',
    () => 0.0,
    { pack: pityPack, packDrawCount: 4 }
  );
  assert.equal(atPity.pityTriggered, true);
  assert.equal(atPity.prize?.id, 'prize-2');

  // Draw milestone bonus awards after every N draws and carries remainder
  const milestoneCfg: DrawMilestoneConfig = {
    enabled: true,
    drawsRequired: 3,
    bonusChances: 2,
    targetPackId: 'pack-1',
  };
  assert.deepEqual(computeMilestoneProgressUpdate(1, milestoneCfg), {
    nextProgress: 2,
    bonusAwarded: 0,
    triggeredCount: 0,
  });
  assert.deepEqual(computeMilestoneProgressUpdate(2, milestoneCfg), {
    nextProgress: 0,
    bonusAwarded: 2,
    triggeredCount: 1,
  });

  // Revoking red packet claims deducts from scoped/pack/universal cleanly and clamps >= 0
  const scopedClaim: RedPacketClaim = {
    id: 'claim-scoped',
    campaignId: 'rp-1',
    campaignTitle: 'Scoped RP',
    uid: 'u1',
    userName: 'Mina',
    chancesAwarded: 1,
    targetPackId: 'pack-1',
    targetPrizeIds: ['prize-2'],
    createdAt: '2026-11-20T00:00:00.000Z',
  };
  const afterRevokeScoped = revokeRedPacketClaimOnUser(richUser, scopedClaim);
  assert.equal(afterRevokeScoped.deductedChances, 1);
  assert.equal(afterRevokeScoped.nextUser.scopedPrizeCredits?.length, 0);

  const packClaim: RedPacketClaim = {
    id: 'claim-pack',
    campaignId: 'rp-2',
    campaignTitle: 'Pack RP',
    uid: 'u1',
    userName: 'Mina',
    chancesAwarded: 3,
    targetPackId: 'pack-1',
    createdAt: '2026-11-20T00:00:00.000Z',
  };
  const afterRevokePack = revokeRedPacketClaimOnUser(richUser, packClaim);
  assert.equal(afterRevokePack.deductedChances, 1);
  assert.equal(afterRevokePack.nextUser.packChances?.['pack-1'], undefined);

  // Revoked claims do not count against user claim limits
  assert.equal(
    getUserRedPacketClaimsCount(
      [{ ...scopedClaim, revoked: true, revokedReason: 'Test error' }],
      'rp-1',
      'u1'
    ),
    0
  );
});

