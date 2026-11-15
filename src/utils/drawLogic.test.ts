import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUserDraw,
  formatPackCountdown,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  getWarehouseStatusLabel,
  isPackAvailableForDraw,
  isPackExpired,
  pickPackPrize,
  validateShippingInput,
} from './drawLogic';
import type { Pack, PackPrize, UserProfile } from '../types/cre';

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
