import type {
  Pack,
  PackPrize,
  UserProfile,
  WarehouseItemStatus,
} from '../types/cre';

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
  if (user.drawChances <= 0) {
    return {
      allowed: false,
      reason: 'No draw chances left. Ask an admin to add draw chances.',
    };
  }
  return { allowed: true };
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

export function getFulfillmentLabel(
  mode?: 'both' | 'shipping' | 'code'
): string {
  switch (mode) {
    case 'shipping':
      return 'Shipping Only';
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
