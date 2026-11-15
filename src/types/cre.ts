export type AccentTheme = 'baby-blue' | 'soft-pink' | 'pale-lavender';

export type FinishStyle =
  | 'pastel-foil'
  | 'sakura-holo'
  | 'lavender-prism'
  | 'crystal-gloss';

export type PrizeFulfillmentType = 'both' | 'shipping' | 'code';

export type PageView =
  | 'home'
  | 'packs'
  | 'pack-prizes'
  | 'warehouse'
  | 'activity'
  | 'profile'
  | 'admin';

export interface Pack {
  id: string;
  name: string;
  series: string;
  description: string;
  imageUrl: string;
  accentTheme: AccentTheme;
  isActive: boolean;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PackPrize {
  id: string;
  packId: string;
  imageUrl: string;
  finishStyle: FinishStyle;
  dropRate?: number;
  fulfillmentType?: PrizeFulfillmentType;
  popular?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  kicker: string;
  ctaLabel: string;
  targetView: 'packs' | 'home';
  accentTheme: AccentTheme;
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

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  bio: string;
  soundEnabled: boolean;
  role: 'collector' | 'admin';
  drawChances: number;
  banned: boolean;
  banReason?: string;
  emailVerified: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}
