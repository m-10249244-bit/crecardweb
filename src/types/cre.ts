export type AccentTheme = 'baby-blue' | 'soft-pink' | 'pale-lavender';

export type FinishStyle =
  | 'pastel-foil'
  | 'sakura-holo'
  | 'lavender-prism'
  | 'crystal-gloss';

export type PrizeFulfillmentType = 'both' | 'shipping' | 'code';

export type PrizeTier = 'V1' | 'V2' | 'V3' | 'V4';

export type PageView =
  | 'home'
  | 'packs'
  | 'pack-prizes'
  | 'warehouse'
  | 'profile'
  | 'admin';

export interface Pack {
  id: string;
  name: string;
  series: string;
  description: string;
  imageUrl: string;
  accentTheme: AccentTheme;
  fulfillmentType?: PrizeFulfillmentType;
  isActive: boolean;
  endsAt: string | null;
  pityEnabled?: boolean;
  pityThreshold?: number;
  pityPrizeIds?: string[];
  showPityNotice?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PackPrize {
  id: string;
  packId: string;
  name?: string;
  price?: string;
  tier?: PrizeTier;
  imageUrl: string;
  finishStyle: FinishStyle;
  dropRate?: number;
  fulfillmentType?: PrizeFulfillmentType;
  popular?: boolean;
  undrawable?: boolean;
  designatedWinnerUid?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RiggedDrawRule {
  id: string;
  uid: string;
  userName: string;
  userEmail?: string;
  packId: string;
  packName: string;
  prizeId: string;
  prizeName: string;
  prizeImageUrl: string;
  remainingUses: number;
  active: boolean;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  kicker?: string;
  ctaLabel?: string;
  targetView: 'packs' | 'home';
  accentTheme?: AccentTheme;
  active: boolean;
  createdAt: string;
}

export type WarehouseItemStatus =
  | 'stored'
  | 'shipping_requested'
  | 'shipped'
  | 'code_requested'
  | 'code_issued';

export interface WarehouseItem {
  id: string;
  uid: string;
  userName: string;
  userEmail: string;
  packId: string;
  packName: string;
  prizeId: string;
  prizeImageUrl: string;
  finishStyle: FinishStyle;
  fulfillmentType?: PrizeFulfillmentType;
  status: WarehouseItemStatus;
  recipientName?: string;
  recipientPhone?: string;
  shippingAddress?: string;
  shippingNote?: string;
  trackingNumber?: string;
  requestNote?: string;
  redemptionCode?: string;
  createdAt: string;
  updatedAt: string;
}

export type LedgerEntryType =
  | 'PACK_DRAW'
  | 'GRANT_CHANCES'
  | 'RED_PACKET_CLAIM'
  | 'RED_PACKET_REVOKE'
  | 'DAILY_CHECK_IN'
  | 'WELCOME_FREE_PACK'
  | 'DRAW_MILESTONE_BONUS'
  | 'BAN_USER'
  | 'UNBAN_USER'
  | 'WAREHOUSE_SHIP_REQUEST'
  | 'WAREHOUSE_CODE_REQUEST'
  | 'WAREHOUSE_FULFILL';

export interface LedgerEntry {
  id: string;
  type: LedgerEntryType;
  uid: string;
  userName: string;
  userEmail: string;
  packId?: string;
  packName?: string;
  prizeId?: string;
  prizeImageUrl?: string;
  deltaChances: number;
  balanceAfter: number;
  note: string;
  actorName: string;
  createdAt: string;
}

export interface RedPacketCampaign {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  minChances: number;
  maxChances: number;
  maxClaimsPerUser: number;
  totalStock?: number | null;
  claimedCount: number;
  targetPackId?: string | null;
  targetPrizeIds?: string[];
  isActive: boolean;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RedPacketClaim {
  id: string;
  campaignId: string;
  campaignTitle: string;
  uid: string;
  userName: string;
  userEmail?: string;
  chancesAwarded: number;
  targetPackId?: string | null;
  targetPrizeIds?: string[];
  revoked?: boolean;
  revokedReason?: string;
  revokedAt?: string;
  revokedBy?: string;
  createdAt: string;
}

export interface ScopedPrizeCredit {
  id: string;
  claimId?: string;
  packId?: string | null;
  prizeIds: string[];
  remaining: number;
  source: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  bio: string;
  avatarUrl?: string;
  soundEnabled: boolean;
  role: 'collector' | 'admin';
  drawChances: number;
  packChances?: Record<string, number>;
  packDrawCounts?: Record<string, number>;
  scopedPrizeCredits?: ScopedPrizeCredit[];
  milestoneDrawProgress?: number;
  banned: boolean;
  banReason?: string;
  emailVerified: boolean;
  lastCheckInDate?: string;
  checkInStreak?: number;
  checkInHistory?: string[];
  welcomePackClaimed?: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type HomeBlockType =
  | 'hero'
  | 'expanding-panels'
  | 'marquee'
  | 'daily-checkin'
  | 'active-packs'
  | 'custom-banner';

export interface HomeBlockConfig {
  id: string;
  type: HomeBlockType;
  title: string;
  kicker?: string;
  description: string;
  ctaLabel?: string;
  secondaryCtaLabel?: string;
  imageUrl?: string;
  accentColor: string;
  enabled: boolean;
  hiddenFields?: EditableBlockField[];
}

export interface FreePackConfig {
  enabled: boolean;
  packId: string | null;
}

export interface DailyCheckInConfig {
  targetPackId: string | null;
}

export interface DrawMilestoneConfig {
  enabled: boolean;
  drawsRequired: number;
  bonusChances: number;
  targetPackId: string | null;
}

export type EditablePageKey = 'home' | 'packs' | 'warehouse' | 'profile';

export type EditableBlockField =
  | 'container'
  | 'kicker'
  | 'title'
  | 'description'
  | 'ctaLabel'
  | 'secondaryCtaLabel'
  | 'imageUrl';

export interface PageElementOverride {
  id: string;
  page: Exclude<EditablePageKey, 'home'>;
  label: string;
  kind: 'text' | 'image' | 'button' | 'section';
  text?: string;
  imageUrl?: string;
  accentColor?: string;
  hidden?: boolean;
}
