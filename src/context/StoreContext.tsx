import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  CRE_UPLOADED_LOGO,
  SEED_BANNERS,
  SEED_LEDGER,
  SEED_PACKS,
  SEED_PRIZES,
  SEED_RED_PACKETS,
  SEED_USERS,
  SEED_WAREHOUSE,
} from '../data/seedCatalog';
import {
  canClaimDailyCheckIn,
  canClaimRedPacket,
  canClaimWelcomeFreePack,
  canUserDraw,
  computeMilestoneProgressUpdate,
  computeNextCheckInState,
  consumeOneDrawChance,
  getEligibleRedPacketsForUser,
  getLocalDateKey,
  getUsablePackChances,
  getYesterdayDateKey,
  isDropRateTotalValid,
  normalizeRedPacketRange,
  pickRandomRedPacketChances,
  resolveEffectiveFulfillment,
  resolvePackDrawPrize,
  revokeRedPacketClaimOnUser,
  validateShippingInput,
  type ShippingInput,
} from '../utils/drawLogic';
import type {
  Banner,
  DailyCheckInConfig,
  DrawMilestoneConfig,
  FinishStyle,
  FreePackConfig,
  HomeBlockConfig,
  LedgerEntry,
  Pack,
  PackPrize,
  PageElementOverride,
  PageView,
  PrizeFulfillmentType,
  PrizeTier,
  RedPacketCampaign,
  RedPacketClaim,
  RiggedDrawRule,
  ScopedPrizeCredit,
  UserProfile,
  WarehouseItem,
} from '../types/cre';

const LS_KEYS = {
  PACKS: 'cre_card_packs_v2',
  PRIZES: 'cre_card_prizes_v2',
  BANNERS: 'cre_card_banners_v2',
  LEDGER: 'cre_card_ledger_v2',
  WAREHOUSE: 'cre_card_warehouse_v1',
  RED_PACKETS: 'cre_card_red_packets_v1',
  RED_PACKET_CLAIMS: 'cre_card_red_packet_claims_v1',
  RIGGED_DRAWS: 'cre_card_rigged_draws_v1',
  HOME_BLOCKS: 'cre_card_home_blocks_v1',
  FREE_PACK_CONFIG: 'cre_card_free_pack_v1',
  DAILY_CHECK_IN: 'cre_card_daily_checkin_v1',
  DRAW_MILESTONE: 'cre_card_draw_milestone_v1',
  PAGE_OVERRIDES: 'cre_card_page_overrides_v1',
  USERS: 'cre_card_users_v2',
  DEMO_USER: 'cre_card_demo_user_v2',
  DEMO_PASSWORDS: 'cre_card_demo_passwords_v1',
  DISMISSED_BANNERS: 'cre_card_dismissed_banners_v1',
  MUTED: 'cre_card_muted_v2',
};

export const DEFAULT_FREE_PACK_CONFIG: FreePackConfig = {
  enabled: true,
  packId: null,
};

export const DEFAULT_DAILY_CHECK_IN_CONFIG: DailyCheckInConfig = {
  targetPackId: null,
};

export const DEFAULT_DRAW_MILESTONE_CONFIG: DrawMilestoneConfig = {
  enabled: false,
  drawsRequired: 10,
  bonusChances: 1,
  targetPackId: null,
};

export const DEFAULT_PAGE_OVERRIDES: PageElementOverride[] = [
  {
    id: 'packs.listTitle',
    page: 'packs',
    label: 'Packs Page Heading',
    kind: 'text',
    text: 'Active Card Packs',
  },
  {
    id: 'packs.enterBtn',
    page: 'packs',
    label: 'Enter Pack Button Label',
    kind: 'button',
    text: 'Enter Pack',
  },
  {
    id: 'packs.prizesHeading',
    page: 'packs',
    label: 'Pack Prizes Heading',
    kind: 'text',
    text: 'Pack Prizes',
  },
  {
    id: 'warehouse.headerBanner',
    page: 'warehouse',
    label: 'Warehouse Top Banner',
    kind: 'section',
    accentColor: '#E3F4FF',
  },
  {
    id: 'warehouse.kicker',
    page: 'warehouse',
    label: 'Warehouse Kicker',
    kind: 'text',
    text: 'CRE CARD Storage',
  },
  {
    id: 'warehouse.title',
    page: 'warehouse',
    label: 'Warehouse Heading',
    kind: 'text',
    text: 'Prize Warehouse',
  },
  {
    id: 'warehouse.subtitle',
    page: 'warehouse',
    label: 'Warehouse Subtitle',
    kind: 'text',
    text: 'Won cards arrive here. Claim each prize according to its pack delivery or redemption setting.',
  },
  {
    id: 'warehouse.ctaButton',
    page: 'warehouse',
    label: 'Warehouse Action Button',
    kind: 'button',
    text: 'Draw More Packs',
  },
  {
    id: 'profile.trackerTitle',
    page: 'profile',
    label: 'Delivery Tracker Heading',
    kind: 'text',
    text: 'Live Parcel Delivery Tracker',
  },
  {
    id: 'profile.trackerDesc',
    page: 'profile',
    label: 'Delivery Tracker Subtitle',
    kind: 'text',
    text: 'Request shipping on any prize in your Warehouse to follow live courier steps below.',
  },
  {
    id: 'profile.avatarFallback',
    page: 'profile',
    label: 'Default Profile Badge Image',
    kind: 'image',
    imageUrl: CRE_UPLOADED_LOGO,
  },
];

export const DEFAULT_HOME_BLOCKS: HomeBlockConfig[] = [
  {
    id: 'block-hero',
    type: 'hero',
    kicker: '',
    title: '火热卡包',
    description: 'Three-pack showcase stage with centered featured booster pack.',
    accentColor: '#E3F4FF',
    enabled: true,
  },
  {
    id: 'block-panels',
    type: 'expanding-panels',
    kicker: 'Interactive Edition Showcase',
    title: 'Side-Expanding Pack Panels',
    description: 'Hover or tap a panel to expand chase artwork',
    ctaLabel: 'Open Pack',
    accentColor: '#FFD6E8',
    enabled: true,
  },
  {
    id: 'block-marquee',
    type: 'marquee',
    kicker: 'Scroll-Driven Collector Gallery',
    title: 'Featured Cards in Motion',
    description: 'Scroll to glide · Tap any card to inspect',
    accentColor: '#EAE2FF',
    enabled: true,
  },
  {
    id: 'block-checkin',
    type: 'daily-checkin',
    kicker: 'Daily Collector Bonus · Pack Guide',
    title: 'Daily Check-In (+1/Day · Day 7 +2)',
    description:
      'Check in once each calendar day for +1 draw chance (and +2 on Day 7!), or take our quick step-by-step tour to learn how to open blind packs.',
    ctaLabel: 'Daily Check-In',
    secondaryCtaLabel: 'How to Open Packs',
    accentColor: '#FFF2B2',
    enabled: true,
  },
  {
    id: 'block-active-packs',
    type: 'active-packs',
    kicker: '',
    title: 'Active Card Packs',
    description: 'Browse all active CRE CARD packs ready to rip open.',
    ctaLabel: 'Go to Packs',
    accentColor: '#E3F4FF',
    enabled: true,
  },
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string' && val.length > 0) return val;
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function mergeById<T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) {
    map.set(item.id, item);
  }
  for (const item of remoteItems) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export type LegalDocKey =
  | 'about'
  | 'support'
  | 'faq'
  | 'privacy'
  | 'terms';

export interface OpeningTarget {
  pack: Pack;
  prize: PackPrize;
}

interface StoreContextValue {
  activeView: PageView;
  setActiveView: (view: PageView) => void;
  selectedPackId: string | null;
  setSelectedPackId: (packId: string | null) => void;
  packs: Pack[];
  prizes: PackPrize[];
  banners: Banner[];
  ledger: LedgerEntry[];
  warehouseItems: WarehouseItem[];
  redPackets: RedPacketCampaign[];
  redPacketClaims: RedPacketClaim[];
  riggedDraws: RiggedDrawRule[];
  redPacketModalOpen: boolean;
  activeRedPacketId: string | null;
  openRedPacketModal: (campaignId?: string | null) => void;
  closeRedPacketModal: () => void;
  bannerModalOpen: boolean;
  activeBannerId: string | null;
  dismissedBannerIds: string[];
  openBannerModal: (bannerId?: string | null) => void;
  closeBannerModal: (dontShowAgain?: boolean) => void;
  user: UserProfile | null;
  firebaseUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  muted: boolean;
  setMuted: (muted: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  selectedPrizeDetail: PackPrize | null;
  setSelectedPrizeDetail: (prize: PackPrize | null) => void;
  openingTarget: OpeningTarget | null;
  drawPack: (pack: Pack) => Promise<boolean>;
  closePackAnimation: () => void;
  legalModal: LegalDocKey | null;
  setLegalModal: (docKey: LegalDocKey | null) => void;
  dailyCheckInModalOpen: boolean;
  setDailyCheckInModalOpen: (open: boolean) => void;
  freePackModalOpen: boolean;
  setFreePackModalOpen: (open: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  builderModalOpen: boolean;
  setBuilderModalOpen: (open: boolean) => void;
  homeBlocks: HomeBlockConfig[];
  updateHomeBlocks: (blocks: HomeBlockConfig[]) => Promise<void>;
  resetHomeBlocks: () => Promise<void>;
  freePackConfig: FreePackConfig;
  updateFreePackConfig: (patch: Partial<FreePackConfig>) => Promise<void>;
  dailyCheckInConfig: DailyCheckInConfig;
  updateDailyCheckInConfig: (patch: Partial<DailyCheckInConfig>) => Promise<void>;
  drawMilestoneConfig: DrawMilestoneConfig;
  updateDrawMilestoneConfig: (patch: Partial<DrawMilestoneConfig>) => Promise<void>;
  pageOverrides: PageElementOverride[];
  updatePageOverrides: (items: PageElementOverride[]) => Promise<void>;
  resetPageOverrides: () => Promise<void>;
  cloudConnectionIssue: string | null;
  retryCloudConnection: () => Promise<boolean>;
  usersDirectory: UserProfile[];
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Auth actions
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  loginAsDemoUser: (role: 'collector' | 'admin') => void;
  logout: () => Promise<void>;
  updateUserProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'avatarUrl' | 'soundEnabled'>>
  ) => Promise<void>;

  // Daily Check-In & New-User Free Pack actions
  claimDailyCheckIn: () => Promise<{ ok: boolean; streak?: number; error?: string }>;
  claimWelcomeFreePack: (packId?: string) => Promise<boolean>;

  // Red Packet actions
  claimRedPacket: (
    campaignId: string
  ) => Promise<{ ok: boolean; chancesAwarded?: number; error?: string }>;
  revokeRedPacketClaim: (claimId: string, reason: string) => Promise<boolean>;
  createRedPacket: (
    input: Omit<RedPacketCampaign, 'id' | 'claimedCount' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateRedPacket: (
    campaignId: string,
    patch: Partial<RedPacketCampaign>
  ) => Promise<void>;
  toggleRedPacketActive: (campaignId: string) => Promise<void>;
  deleteRedPacket: (campaignId: string) => Promise<void>;

  // Draw Rigging (Admin Cheat) actions
  createRiggedDrawRule: (input: {
    uid: string;
    packId: string;
    prizeId: string;
    remainingUses?: number;
    note?: string;
  }) => Promise<void>;
  toggleRiggedDrawRule: (ruleId: string) => Promise<void>;
  deleteRiggedDrawRule: (ruleId: string) => Promise<void>;

  // Warehouse actions (customer & admin)
  requestWarehouseShipping: (itemId: string, input: ShippingInput) => Promise<boolean>;
  requestWarehouseCode: (itemId: string, requestNote?: string) => Promise<boolean>;
  fulfillWarehouseShipping: (itemId: string, trackingNumber?: string) => Promise<void>;
  fulfillWarehouseCode: (itemId: string, redemptionCode: string) => Promise<void>;

  // Admin actions
  createPack: (packInput: Omit<Pack, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updatePack: (packId: string, patch: Partial<Pack>) => Promise<void>;
  togglePackActive: (packId: string) => Promise<void>;
  deletePack: (packId: string) => Promise<void>;
  createPrize: (
    packId: string,
    imageUrl: string,
    finishStyle?: FinishStyle,
    popular?: boolean,
    options?: {
      name?: string;
      price?: string;
      tier?: PrizeTier;
      dropRate?: number;
      fulfillmentType?: PrizeFulfillmentType;
      undrawable?: boolean;
      designatedWinnerUid?: string | null;
    }
  ) => Promise<PackPrize>;
  updatePrize: (prizeId: string, patch: Partial<PackPrize>) => Promise<void>;
  batchUpdatePrizeDropRates: (
    updates: { prizeId: string; dropRate: number }[]
  ) => Promise<boolean>;
  deletePrize: (prizeId: string) => Promise<void>;
  createBanner: (bannerInput: Omit<Banner, 'id' | 'createdAt'>) => Promise<void>;
  toggleBannerActive: (bannerId: string) => Promise<void>;
  deleteBanner: (bannerId: string) => Promise<void>;
  grantDrawChances: (uid: string, delta: number, note?: string) => Promise<boolean>;
  adminUpdateUserProfile: (
    uid: string,
    patch: { displayName?: string; avatarUrl?: string; password?: string }
  ) => Promise<boolean>;
  adminTriggerUserCheckIn: (
    uid: string,
    mode: 'today' | 'reset_today'
  ) => Promise<boolean>;
  toggleBanUser: (uid: string, reason?: string) => Promise<void>;
  toggleUserRole: (uid: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [activeView, setActiveView] = useState<PageView>('home');
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [packs, setPacks] = useState<Pack[]>(() => readStorage(LS_KEYS.PACKS, SEED_PACKS));
  const [prizes, setPrizes] = useState<PackPrize[]>(() =>
    readStorage(LS_KEYS.PRIZES, SEED_PRIZES)
  );
  const [banners, setBanners] = useState<Banner[]>(() => {
    const stored = readStorage<Banner[]>(LS_KEYS.BANNERS, SEED_BANNERS);
    return stored.map((b, idx) => ({
      ...b,
      imageUrl:
        b.imageUrl ||
        SEED_BANNERS[idx % SEED_BANNERS.length]?.imageUrl ||
        '/src/assets/images/pack_sky_breeze_1794727172913.jpg',
    }));
  });
  const [ledger, setLedger] = useState<LedgerEntry[]>(() =>
    readStorage(LS_KEYS.LEDGER, SEED_LEDGER)
  );
  const [warehouseItems, setWarehouseItems] = useState<WarehouseItem[]>(() =>
    readStorage(LS_KEYS.WAREHOUSE, SEED_WAREHOUSE)
  );
  const [redPackets, setRedPackets] = useState<RedPacketCampaign[]>(() =>
    readStorage(LS_KEYS.RED_PACKETS, SEED_RED_PACKETS)
  );
  const [redPacketClaims, setRedPacketClaims] = useState<RedPacketClaim[]>(() =>
    readStorage(LS_KEYS.RED_PACKET_CLAIMS, [])
  );
  const [riggedDraws, setRiggedDraws] = useState<RiggedDrawRule[]>(() =>
    readStorage(LS_KEYS.RIGGED_DRAWS, [])
  );
  const [redPacketModalOpen, setRedPacketModalOpen] = useState(false);
  const [activeRedPacketId, setActiveRedPacketId] = useState<string | null>(null);
  const [dismissedRedPacketIds, setDismissedRedPacketIds] = useState<string[]>([]);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [activeBannerId, setActiveBannerId] = useState<string | null>(null);
  const [dismissedBannerMap, setDismissedBannerMap] = useState<Record<string, string[]>>(() =>
    readStorage<Record<string, string[]>>(LS_KEYS.DISMISSED_BANNERS, {})
  );
  const [sessionSeenBannerIds, setSessionSeenBannerIds] = useState<string[]>([]);
  const [usersDirectory, setUsersDirectory] = useState<UserProfile[]>(() =>
    readStorage(LS_KEYS.USERS, SEED_USERS)
  );
  const [user, setUser] = useState<UserProfile | null>(() => {
    const stored = readStorage<UserProfile | null>(LS_KEYS.DEMO_USER, null);
    if (!stored) return null;
    const directoryMatch = readStorage<UserProfile[]>(LS_KEYS.USERS, SEED_USERS).find(
      (u) => u.uid === stored.uid
    );
    return directoryMatch ? { ...stored, ...directoryMatch } : stored;
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [muted, setMutedState] = useState<boolean>(() => readStorage(LS_KEYS.MUTED, false));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedPrizeDetail, setSelectedPrizeDetail] = useState<PackPrize | null>(null);
  const [openingTarget, setOpeningTarget] = useState<OpeningTarget | null>(null);
  const [legalModal, setLegalModal] = useState<LegalDocKey | null>(null);
  const [dailyCheckInModalOpen, setDailyCheckInModalOpen] = useState(false);
  const [freePackModalOpen, setFreePackModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [builderModalOpen, setBuilderModalOpen] = useState(false);
  const [homeBlocks, setHomeBlocks] = useState<HomeBlockConfig[]>(() =>
    readStorage(LS_KEYS.HOME_BLOCKS, DEFAULT_HOME_BLOCKS)
  );
  const [freePackConfig, setFreePackConfig] = useState<FreePackConfig>(() =>
    readStorage(LS_KEYS.FREE_PACK_CONFIG, DEFAULT_FREE_PACK_CONFIG)
  );
  const [dailyCheckInConfig, setDailyCheckInConfig] = useState<DailyCheckInConfig>(() =>
    readStorage(LS_KEYS.DAILY_CHECK_IN, DEFAULT_DAILY_CHECK_IN_CONFIG)
  );
  const [drawMilestoneConfig, setDrawMilestoneConfig] = useState<DrawMilestoneConfig>(() =>
    readStorage(LS_KEYS.DRAW_MILESTONE, DEFAULT_DRAW_MILESTONE_CONFIG)
  );
  const [pageOverrides, setPageOverrides] = useState<PageElementOverride[]>(() =>
    mergeById(
      DEFAULT_PAGE_OVERRIDES,
      readStorage<PageElementOverride[]>(LS_KEYS.PAGE_OVERRIDES, [])
    )
  );
  const [cloudConnectionIssue, setCloudConnectionIssue] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const setMuted = (next: boolean) => {
    setMutedState(next);
    writeStorage(LS_KEYS.MUTED, next);
  };

  const upsertDirectoryUser = (nextProfile: UserProfile) => {
    setUsersDirectory((prev) => {
      const exists = prev.some((u) => u.uid === nextProfile.uid);
      const next = exists
        ? prev.map((u) => (u.uid === nextProfile.uid ? nextProfile : u))
        : [nextProfile, ...prev];
      writeStorage(LS_KEYS.USERS, next);
      return next;
    });
  };

  const appendLedgerEntry = async (entry: Omit<LedgerEntry, 'id' | 'createdAt'>) => {
    const id = `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const fullEntry: LedgerEntry = {
      ...entry,
      id,
      createdAt: nowIso,
    };

    setLedger((prev) => {
      const next = [fullEntry, ...prev].slice(0, 200);
      writeStorage(LS_KEYS.LEDGER, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo) {
      try {
        await setDoc(doc(db, 'ledger', id), {
          ...entry,
          id,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Local storage already updated cleanly
      }
    }
  };

  // Sync Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const isBootstrappedAdmin =
          fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          fbUser.emailVerified;
        const existingLocal = readStorage<UserProfile[]>(LS_KEYS.USERS, SEED_USERS).find(
          (u) => u.uid === fbUser.uid
        );
        const profile: UserProfile = {
          uid: fbUser.uid,
          displayName:
            fbUser.displayName ||
            existingLocal?.displayName ||
            fbUser.email?.split('@')[0] ||
            'CRE Collector',
          email: fbUser.email || '',
          bio: existingLocal?.bio || 'Exploring CRE CARD collectible packs.',
          avatarUrl: existingLocal?.avatarUrl,
          soundEnabled: !muted,
          role: isBootstrappedAdmin ? 'admin' : existingLocal?.role || 'collector',
          drawChances: existingLocal?.drawChances ?? 0,
          packChances: existingLocal?.packChances,
          packDrawCounts: existingLocal?.packDrawCounts,
          scopedPrizeCredits: existingLocal?.scopedPrizeCredits,
          milestoneDrawProgress: existingLocal?.milestoneDrawProgress ?? 0,
          banned: existingLocal?.banned ?? false,
          banReason: existingLocal?.banReason,
          emailVerified: fbUser.emailVerified,
          lastCheckInDate: existingLocal?.lastCheckInDate,
          checkInStreak: existingLocal?.checkInStreak ?? 0,
          checkInHistory: existingLocal?.checkInHistory ?? [],
          welcomePackClaimed: existingLocal?.welcomePackClaimed ?? false,
          isDemo: false,
          createdAt: existingLocal?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setUser(profile);
        upsertDirectoryUser(profile);
        writeStorage(LS_KEYS.DEMO_USER, null);

        try {
          const userRef = doc(db, 'users', fbUser.uid);
          await setDoc(
            userRef,
            {
              uid: fbUser.uid,
              displayName: profile.displayName,
              email: profile.email,
              bio: profile.bio,
              soundEnabled: profile.soundEnabled,
              role: 'collector',
              drawChances: profile.drawChances,
              banned: profile.banned,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch {
          // Non-fatal if rules prevent overwrite of protected fields
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const retryCloudConnection = async (): Promise<boolean> => {
    const res = await testFirestoreConnection();
    if (res.ok) {
      setCloudConnectionIssue(null);
      showToast('Cloud Studio connected!');
      return true;
    }
    setCloudConnectionIssue(res.message || 'Cloud Firestore unavailable.');
    return false;
  };

  useEffect(() => {
    void testFirestoreConnection().then((res) => {
      if (!res.ok) {
        setCloudConnectionIssue(res.message || 'Cloud Firestore offline.');
      }
    });
  }, []);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    return (
      user.role === 'admin' ||
      (user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        user.emailVerified)
    );
  }, [user]);

  // Listen to own user document in Firestore for live drawChances / check-in / ban updates
  useEffect(() => {
    if (!firebaseUser || user?.isDemo) return;
    const unsub = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  displayName: raw.displayName || prev.displayName,
                  bio: raw.bio ?? prev.bio,
                  avatarUrl: raw.avatarUrl ?? prev.avatarUrl,
                  role: raw.role || prev.role,
                  drawChances:
                    typeof raw.drawChances === 'number'
                      ? raw.drawChances
                      : prev.drawChances,
                  packChances:
                    raw.packChances && typeof raw.packChances === 'object'
                      ? (raw.packChances as Record<string, number>)
                      : prev.packChances,
                  packDrawCounts:
                    raw.packDrawCounts && typeof raw.packDrawCounts === 'object'
                      ? (raw.packDrawCounts as Record<string, number>)
                      : prev.packDrawCounts,
                  scopedPrizeCredits: Array.isArray(raw.scopedPrizeCredits)
                    ? (raw.scopedPrizeCredits as ScopedPrizeCredit[])
                    : prev.scopedPrizeCredits,
                  milestoneDrawProgress:
                    typeof raw.milestoneDrawProgress === 'number'
                      ? raw.milestoneDrawProgress
                      : prev.milestoneDrawProgress,
                  lastCheckInDate: raw.lastCheckInDate ?? prev.lastCheckInDate,
                  checkInStreak:
                    typeof raw.checkInStreak === 'number'
                      ? raw.checkInStreak
                      : prev.checkInStreak,
                  checkInHistory: Array.isArray(raw.checkInHistory)
                    ? raw.checkInHistory
                    : prev.checkInHistory,
                  welcomePackClaimed:
                    typeof raw.welcomePackClaimed === 'boolean'
                      ? raw.welcomePackClaimed
                      : prev.welcomePackClaimed,
                  banned: Boolean(raw.banned),
                  banReason: raw.banReason || undefined,
                }
              : prev
          );
        }
      },
      () => undefined
    );
    return () => unsub();
  }, [firebaseUser, user?.isDemo]);

  // Listen to public Firestore catalog (packs, prizes, banners)
  useEffect(() => {
    const unsubPacks = onSnapshot(
      query(collection(db, 'packs'), orderBy('createdAt', 'asc')),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              isActive: raw.isActive ?? true,
              endsAt: raw.endsAt ?? null,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as Pack;
          });
          setPacks((prev) => {
            const merged = mergeById(prev, remote);
            writeStorage(LS_KEYS.PACKS, merged);
            return merged;
          });
        }
      },
      () => undefined
    );

    const unsubPrizes = onSnapshot(
      query(collection(db, 'prizes'), orderBy('createdAt', 'asc')),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as PackPrize;
          });
          setPrizes((prev) => {
            const merged = mergeById(prev, remote);
            writeStorage(LS_KEYS.PRIZES, merged);
            return merged;
          });
        }
      },
      () => undefined
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), orderBy('createdAt', 'asc')),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d, idx) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              imageUrl:
                raw.imageUrl ||
                SEED_BANNERS[idx % SEED_BANNERS.length]?.imageUrl ||
                '/src/assets/images/pack_sky_breeze_1794727172913.jpg',
              createdAt: toIsoString(raw.createdAt),
            } as Banner;
          });
          setBanners((prev) => {
            const merged = mergeById(prev, remote);
            writeStorage(LS_KEYS.BANNERS, merged);
            return merged;
          });
        }
      },
      () => undefined
    );

    const unsubRedPackets = onSnapshot(
      query(collection(db, 'redPackets'), orderBy('createdAt', 'desc')),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              isActive: raw.isActive ?? true,
              claimedCount: typeof raw.claimedCount === 'number' ? raw.claimedCount : 0,
              endsAt: raw.endsAt ?? null,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as RedPacketCampaign;
          });
          setRedPackets((prev) => {
            const merged = mergeById(prev, remote);
            writeStorage(LS_KEYS.RED_PACKETS, merged);
            return merged;
          });
        }
      },
      () => undefined
    );

    const unsubHomeBlocks = onSnapshot(
      doc(db, 'siteConfig', 'homeBlocks'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          if (Array.isArray(raw.blocks)) {
            const remoteBlocks = raw.blocks as HomeBlockConfig[];
            setHomeBlocks(remoteBlocks);
            writeStorage(LS_KEYS.HOME_BLOCKS, remoteBlocks);
          }
        }
      },
      () => undefined
    );

    const unsubFreePack = onSnapshot(
      doc(db, 'siteConfig', 'freePack'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          if (Array.isArray(raw.blocks) && raw.blocks[0]) {
            const cfg = raw.blocks[0] as { enabled?: boolean; packId?: string | null };
            const normalized: FreePackConfig = {
              enabled: typeof cfg.enabled === 'boolean' ? cfg.enabled : true,
              packId: typeof cfg.packId === 'string' && cfg.packId.trim() ? cfg.packId : null,
            };
            setFreePackConfig(normalized);
            writeStorage(LS_KEYS.FREE_PACK_CONFIG, normalized);
          }
        }
      },
      () => undefined
    );

    const unsubDailyCheckIn = onSnapshot(
      doc(db, 'siteConfig', 'dailyCheckIn'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          if (Array.isArray(raw.blocks) && raw.blocks[0]) {
            const cfg = raw.blocks[0] as { targetPackId?: string | null };
            const normalized: DailyCheckInConfig = {
              targetPackId:
                typeof cfg.targetPackId === 'string' && cfg.targetPackId.trim()
                  ? cfg.targetPackId.trim()
                  : null,
            };
            setDailyCheckInConfig(normalized);
            writeStorage(LS_KEYS.DAILY_CHECK_IN, normalized);
          }
        }
      },
      () => undefined
    );

    const unsubDrawMilestone = onSnapshot(
      doc(db, 'siteConfig', 'drawMilestone'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          if (Array.isArray(raw.blocks) && raw.blocks[0]) {
            const cfg = raw.blocks[0] as {
              enabled?: boolean;
              drawsRequired?: number;
              bonusChances?: number;
              targetPackId?: string | null;
            };
            const normalized: DrawMilestoneConfig = {
              enabled: Boolean(cfg.enabled),
              drawsRequired:
                typeof cfg.drawsRequired === 'number' && cfg.drawsRequired >= 1
                  ? Math.floor(cfg.drawsRequired)
                  : 10,
              bonusChances:
                typeof cfg.bonusChances === 'number' && cfg.bonusChances >= 1
                  ? Math.floor(cfg.bonusChances)
                  : 1,
              targetPackId:
                typeof cfg.targetPackId === 'string' && cfg.targetPackId.trim()
                  ? cfg.targetPackId.trim()
                  : null,
            };
            setDrawMilestoneConfig(normalized);
            writeStorage(LS_KEYS.DRAW_MILESTONE, normalized);
          }
        }
      },
      () => undefined
    );

    const unsubPageElements = onSnapshot(
      doc(db, 'siteConfig', 'pageElements'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data();
          if (Array.isArray(raw.blocks)) {
            const merged = mergeById(
              DEFAULT_PAGE_OVERRIDES,
              raw.blocks as PageElementOverride[]
            );
            setPageOverrides(merged);
            writeStorage(LS_KEYS.PAGE_OVERRIDES, merged);
          }
        }
      },
      () => undefined
    );

    return () => {
      unsubPacks();
      unsubPrizes();
      unsubBanners();
      unsubRedPackets();
      unsubHomeBlocks();
      unsubFreePack();
      unsubDailyCheckIn();
      unsubDrawMilestone();
      unsubPageElements();
    };
  }, []);

  // Listen to ledger entries in Firestore (admin: all, customer: own uid)
  useEffect(() => {
    if (!firebaseUser || user?.isDemo) return;
    const ledgerQuery = isAdmin
      ? query(collection(db, 'ledger'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'ledger'), where('uid', '==', firebaseUser.uid));

    const unsub = onSnapshot(
      ledgerQuery,
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              createdAt: toIsoString(raw.createdAt),
            } as LedgerEntry;
          });
          setLedger((prev) => {
            const merged = mergeById(prev, remote).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            writeStorage(LS_KEYS.LEDGER, merged);
            return merged;
          });
        }
      },
      () => undefined
    );
    return () => unsub();
  }, [firebaseUser, user?.isDemo, isAdmin]);

  // Listen to warehouse items in Firestore (admin: all, customer: own uid)
  useEffect(() => {
    if (!firebaseUser || user?.isDemo) return;
    const whQuery = isAdmin
      ? query(collection(db, 'warehouse'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'warehouse'), where('uid', '==', firebaseUser.uid));

    const unsub = onSnapshot(
      whQuery,
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as WarehouseItem;
          });
          setWarehouseItems((prev) => {
            const merged = mergeById(prev, remote).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            writeStorage(LS_KEYS.WAREHOUSE, merged);
            return merged;
          });
        }
      },
      () => undefined
    );
    return () => unsub();
  }, [firebaseUser, user?.isDemo, isAdmin]);

  // Listen to Red Packet claims in Firestore (admin: all, customer: own uid)
  useEffect(() => {
    if (!firebaseUser || user?.isDemo) return;
    const claimsQuery = isAdmin
      ? query(collection(db, 'redPacketClaims'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'redPacketClaims'), where('uid', '==', firebaseUser.uid));

    const unsub = onSnapshot(
      claimsQuery,
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              createdAt: toIsoString(raw.createdAt),
            } as RedPacketClaim;
          });
          setRedPacketClaims((prev) => {
            const merged = mergeById(prev, remote).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            writeStorage(LS_KEYS.RED_PACKET_CLAIMS, merged);
            return merged;
          });
        }
      },
      () => undefined
    );
    return () => unsub();
  }, [firebaseUser, user?.isDemo, isAdmin]);

  // Listen to RiggedDrawRule records in Firestore (admin: all, customer: own uid)
  useEffect(() => {
    if (!firebaseUser || user?.isDemo) return;
    const riggedQuery = isAdmin
      ? query(collection(db, 'riggedDraws'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'riggedDraws'), where('uid', '==', firebaseUser.uid));

    const unsub = onSnapshot(
      riggedQuery,
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as RiggedDrawRule;
          });
          setRiggedDraws((prev) => {
            const merged = mergeById(prev, remote).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            writeStorage(LS_KEYS.RIGGED_DRAWS, merged);
            return merged;
          });
        }
      },
      () => undefined
    );
    return () => unsub();
  }, [firebaseUser, user?.isDemo, isAdmin]);

  const drawPack = async (pack: Pack): Promise<boolean> => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Please login to draw from this pack.');
      return false;
    }

    const packPrizes = prizes.filter((p) => p.packId === pack.id);
    const eligibility = canUserDraw(user, pack, packPrizes);
    if (!eligibility.allowed) {
      showToast(eligibility.reason || 'Unable to draw from this pack.');
      return false;
    }

    const { prize: chosenPrize, matchedRule, pityTriggered } = resolvePackDrawPrize(
      packPrizes,
      user,
      riggedDraws,
      pack.id,
      Math.random,
      {
        pack,
        packDrawCount: user.packDrawCounts?.[pack.id] ?? 0,
        allowedPrizeIds: consumeOneDrawChance(user, pack.id).usedCredit?.prizeIds,
      }
    );
    if (!chosenPrize) {
      showToast('No drawable prizes available in this pack right now.');
      return false;
    }

    const { nextUser: afterConsume } = consumeOneDrawChance(user, pack.id);
    const prevPackDraws = Math.max(0, user.packDrawCounts?.[pack.id] ?? 0);
    const hitPityPrize =
      pityTriggered || Boolean(pack.pityPrizeIds?.includes(chosenPrize.id));
    const nextPackDrawCount = hitPityPrize ? 0 : prevPackDraws + 1;
    const nextPackDrawCounts = {
      ...(afterConsume.packDrawCounts || {}),
      [pack.id]: nextPackDrawCount,
    };

    const milestoneUpdate = computeMilestoneProgressUpdate(
      user.milestoneDrawProgress ?? 0,
      drawMilestoneConfig
    );

    const milestoneTargetPack =
      milestoneUpdate.bonusAwarded > 0 && drawMilestoneConfig.targetPackId
        ? packs.find((p) => p.id === drawMilestoneConfig.targetPackId) || null
        : null;

    let nextUniversalChances = afterConsume.drawChances ?? 0;
    const nextPackChances = { ...(afterConsume.packChances || {}) };

    if (milestoneUpdate.bonusAwarded > 0) {
      if (milestoneTargetPack) {
        nextPackChances[milestoneTargetPack.id] =
          (nextPackChances[milestoneTargetPack.id] ?? 0) + milestoneUpdate.bonusAwarded;
      } else {
        nextUniversalChances += milestoneUpdate.bonusAwarded;
      }
    }

    const nowIso = new Date().toISOString();
    const updatedUser: UserProfile = {
      ...afterConsume,
      drawChances: nextUniversalChances,
      packChances: nextPackChances,
      packDrawCounts: nextPackDrawCounts,
      milestoneDrawProgress: milestoneUpdate.nextProgress,
      updatedAt: nowIso,
    };

    setUser(updatedUser);
    upsertDirectoryUser(updatedUser);
    if (user.isDemo) {
      writeStorage(LS_KEYS.DEMO_USER, updatedUser);
    }

    if (firebaseUser && !user.isDemo) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          drawChances: updatedUser.drawChances,
          packChances: updatedUser.packChances || {},
          packDrawCounts: updatedUser.packDrawCounts || {},
          scopedPrizeCredits: updatedUser.scopedPrizeCredits || [],
          milestoneDrawProgress: updatedUser.milestoneDrawProgress ?? 0,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore draw update note:', err);
      }
    }

    const remainingUsable = getUsablePackChances(updatedUser, pack.id).total;

    // Store drawn prize into User Warehouse
    const whId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const itemFulfillment: PrizeFulfillmentType = resolveEffectiveFulfillment(
      pack.fulfillmentType,
      chosenPrize.fulfillmentType
    );
    const newWarehouseItem: WarehouseItem = {
      id: whId,
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: pack.id,
      packName: pack.name,
      prizeId: chosenPrize.id,
      prizeImageUrl: chosenPrize.imageUrl,
      finishStyle: chosenPrize.finishStyle,
      fulfillmentType: itemFulfillment,
      status: 'stored',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setWarehouseItems((prev) => {
      const next = [newWarehouseItem, ...prev];
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user.isDemo) {
      try {
        await setDoc(doc(db, 'warehouse', whId), {
          id: whId,
          uid: user.uid,
          userName: user.displayName,
          userEmail: user.email,
          packId: pack.id,
          packName: pack.name,
          prizeId: chosenPrize.id,
          prizeImageUrl: chosenPrize.imageUrl,
          finishStyle: chosenPrize.finishStyle,
          fulfillmentType: itemFulfillment,
          status: 'stored',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore warehouse insert note:', err);
      }
    }

    await appendLedgerEntry({
      type: 'PACK_DRAW',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: pack.id,
      packName: pack.name,
      prizeId: chosenPrize.id,
      prizeImageUrl: chosenPrize.imageUrl,
      deltaChances: -1,
      balanceAfter: remainingUsable,
      note:
        pityTriggered && pack.showPityNotice
          ? `Drew 1 prize from ${pack.name} (Pity guarantee triggered)`
          : `Drew 1 prize from ${pack.name} (stored in Warehouse)`,
      actorName: user.displayName,
    });

    if (milestoneUpdate.bonusAwarded > 0) {
      await appendLedgerEntry({
        type: 'DRAW_MILESTONE_BONUS',
        uid: user.uid,
        userName: user.displayName,
        userEmail: user.email,
        ...(milestoneTargetPack
          ? { packId: milestoneTargetPack.id, packName: milestoneTargetPack.name }
          : {}),
        deltaChances: milestoneUpdate.bonusAwarded,
        balanceAfter: milestoneTargetPack
          ? getUsablePackChances(updatedUser, milestoneTargetPack.id).total
          : updatedUser.drawChances,
        note: `Milestone bonus (${drawMilestoneConfig.drawsRequired} draws): +${milestoneUpdate.bonusAwarded} chance${milestoneUpdate.bonusAwarded > 1 ? 's' : ''}${milestoneTargetPack ? ` for ${milestoneTargetPack.name}` : ''}`,
        actorName: 'System',
      });
    }

    if (matchedRule) {
      const nextRemaining = Math.max(0, matchedRule.remainingUses - 1);
      const nextActive = nextRemaining > 0;
      setRiggedDraws((prev) => {
        const next = prev.map((r) =>
          r.id === matchedRule.id
            ? {
                ...r,
                remainingUses: nextRemaining,
                active: nextActive,
                updatedAt: nowIso,
              }
            : r
        );
        writeStorage(LS_KEYS.RIGGED_DRAWS, next);
        return next;
      });

      if (firebaseUser && !user.isDemo) {
        try {
          await updateDoc(doc(db, 'riggedDraws', matchedRule.id), {
            remainingUses: nextRemaining,
            active: nextActive,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore riggedDraw decrement note:', err);
        }
      }
    }

    if (pityTriggered && pack.showPityNotice) {
      showToast(`保底触发！已为你保底抽出 ${pack.name} 的限定大奖！`);
    } else if (milestoneUpdate.bonusAwarded > 0) {
      showToast(
        `满抽回馈！已赠送 +${milestoneUpdate.bonusAwarded} 次${milestoneTargetPack ? `「${milestoneTargetPack.name}」` : '通用'}抽奖机会！`
      );
    }

    setOpeningTarget({ pack, prize: chosenPrize });
    return true;
  };

  const closePackAnimation = () => {
    setOpeningTarget(null);
  };

  const requestWarehouseShipping = async (
    itemId: string,
    input: ShippingInput
  ): Promise<boolean> => {
    if (!user) return false;
    const item = warehouseItems.find((w) => w.id === itemId && w.uid === user.uid);
    if (!item || item.status !== 'stored') {
      showToast('This prize has already been requested or fulfilled.');
      return false;
    }
    const parentPack = packs.find((p) => p.id === item.packId);
    const effectiveMode = resolveEffectiveFulfillment(
      parentPack?.fulfillmentType,
      item.fulfillmentType
    );
    if (effectiveMode === 'code') {
      showToast('This prize can only be claimed via Redemption Code.');
      return false;
    }

    const check = validateShippingInput(input);
    if (!check.valid) {
      showToast(check.error || 'Please complete your shipping details.');
      return false;
    }

    const nowIso = new Date().toISOString();
    const patch = {
      status: 'shipping_requested' as const,
      recipientName: input.recipientName.trim(),
      recipientPhone: input.recipientPhone.trim(),
      shippingAddress: input.shippingAddress.trim(),
      shippingNote: input.shippingNote?.trim() || undefined,
      updatedAt: nowIso,
    };

    setWarehouseItems((prev) => {
      const next = prev.map((w) => (w.id === itemId ? { ...w, ...patch } : w));
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user.isDemo) {
      try {
        const updatePayload: Record<string, unknown> = {
          status: 'shipping_requested',
          recipientName: patch.recipientName,
          recipientPhone: patch.recipientPhone,
          shippingAddress: patch.shippingAddress,
          updatedAt: serverTimestamp(),
        };
        if (patch.shippingNote) {
          updatePayload.shippingNote = patch.shippingNote;
        }
        await updateDoc(doc(db, 'warehouse', itemId), updatePayload);
      } catch (err) {
        console.warn('Firestore shipping request note:', err);
      }
    }

    await appendLedgerEntry({
      type: 'WAREHOUSE_SHIP_REQUEST',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: item.packId,
      packName: item.packName,
      prizeId: item.prizeId,
      prizeImageUrl: item.prizeImageUrl,
      deltaChances: 0,
      balanceAfter: user.drawChances,
      note: `Requested shipping to ${patch.recipientName} (${patch.recipientPhone})`,
      actorName: user.displayName,
    });

    showToast('Shipping request submitted! Studio Admin will process dispatch.');
    return true;
  };

  const requestWarehouseCode = async (
    itemId: string,
    requestNote?: string
  ): Promise<boolean> => {
    if (!user) return false;
    const item = warehouseItems.find((w) => w.id === itemId && w.uid === user.uid);
    if (!item || item.status !== 'stored') {
      showToast('This prize has already been requested or fulfilled.');
      return false;
    }
    const parentPack = packs.find((p) => p.id === item.packId);
    const effectiveMode = resolveEffectiveFulfillment(
      parentPack?.fulfillmentType,
      item.fulfillmentType
    );
    if (effectiveMode === 'shipping') {
      showToast('This prize is physical shipping only.');
      return false;
    }

    const nowIso = new Date().toISOString();
    const cleanedNote = requestNote?.trim() || undefined;

    setWarehouseItems((prev) => {
      const next = prev.map((w) =>
        w.id === itemId
          ? {
              ...w,
              status: 'code_requested' as const,
              requestNote: cleanedNote,
              updatedAt: nowIso,
            }
          : w
      );
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user.isDemo) {
      try {
        const updatePayload: Record<string, unknown> = {
          status: 'code_requested',
          updatedAt: serverTimestamp(),
        };
        if (cleanedNote) {
          updatePayload.requestNote = cleanedNote;
        }
        await updateDoc(doc(db, 'warehouse', itemId), updatePayload);
      } catch (err) {
        console.warn('Firestore code request note:', err);
      }
    }

    await appendLedgerEntry({
      type: 'WAREHOUSE_CODE_REQUEST',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: item.packId,
      packName: item.packName,
      prizeId: item.prizeId,
      prizeImageUrl: item.prizeImageUrl,
      deltaChances: 0,
      balanceAfter: user.drawChances,
      note: cleanedNote
        ? `Requested redemption code (${cleanedNote})`
        : 'Requested redemption code from Warehouse',
      actorName: user.displayName,
    });

    showToast('Redemption code request submitted to Studio Admin!');
    return true;
  };

  const fulfillWarehouseShipping = async (
    itemId: string,
    trackingNumber?: string
  ) => {
    const item = warehouseItems.find((w) => w.id === itemId);
    if (!item) return;

    const cleanedTracking = trackingNumber?.trim() || 'Dispatched by CRE Studio';
    const nowIso = new Date().toISOString();

    setWarehouseItems((prev) => {
      const next = prev.map((w) =>
        w.id === itemId
          ? {
              ...w,
              status: 'shipped' as const,
              trackingNumber: cleanedTracking,
              updatedAt: nowIso,
            }
          : w
      );
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'warehouse', itemId), {
          status: 'shipped',
          trackingNumber: cleanedTracking,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore fulfill shipping note:', err);
      }
    }

    const ownerProfile = usersDirectory.find((u) => u.uid === item.uid);
    await appendLedgerEntry({
      type: 'WAREHOUSE_FULFILL',
      uid: item.uid,
      userName: item.userName,
      userEmail: item.userEmail,
      packId: item.packId,
      packName: item.packName,
      prizeId: item.prizeId,
      prizeImageUrl: item.prizeImageUrl,
      deltaChances: 0,
      balanceAfter: ownerProfile?.drawChances ?? 0,
      note: `Marked shipped (${cleanedTracking})`,
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(`Marked ${item.userName}'s prize as Shipped.`);
  };

  const fulfillWarehouseCode = async (itemId: string, redemptionCode: string) => {
    const item = warehouseItems.find((w) => w.id === itemId);
    const cleanedCode = redemptionCode.trim();
    if (!item || !cleanedCode) {
      showToast('Please enter a redemption code first.');
      return;
    }

    const nowIso = new Date().toISOString();

    setWarehouseItems((prev) => {
      const next = prev.map((w) =>
        w.id === itemId
          ? {
              ...w,
              status: 'code_issued' as const,
              redemptionCode: cleanedCode,
              updatedAt: nowIso,
            }
          : w
      );
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'warehouse', itemId), {
          status: 'code_issued',
          redemptionCode: cleanedCode,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore issue code note:', err);
      }
    }

    const ownerProfile = usersDirectory.find((u) => u.uid === item.uid);
    await appendLedgerEntry({
      type: 'WAREHOUSE_FULFILL',
      uid: item.uid,
      userName: item.userName,
      userEmail: item.userEmail,
      packId: item.packId,
      packName: item.packName,
      prizeId: item.prizeId,
      prizeImageUrl: item.prizeImageUrl,
      deltaChances: 0,
      balanceAfter: ownerProfile?.drawChances ?? 0,
      note: `Issued redemption code ${cleanedCode}`,
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(`Issued redemption code to ${item.userName}.`);
  };

  const loginWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleAuthProvider);
    if (result.user) {
      setAuthModalOpen(false);
      showToast(`Welcome back, ${result.user.displayName || 'Collector'}!`);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const demoPasswords = readStorage<Record<string, string>>(LS_KEYS.DEMO_PASSWORDS, {});
    const normalizedEmail = email.trim().toLowerCase();
    const demoMatch = usersDirectory.find(
      (u) => u.isDemo && u.email.toLowerCase() === normalizedEmail
    );
    if (demoMatch && demoPasswords[demoMatch.uid] && demoPasswords[demoMatch.uid] === password) {
      const demoSession = { ...demoMatch, isDemo: true, soundEnabled: !muted };
      setUser(demoSession);
      writeStorage(LS_KEYS.DEMO_USER, demoSession);
      setAuthModalOpen(false);
      showToast(`Signed in as ${demoMatch.displayName}`);
      return;
    }

    const cred = await signInWithEmailAndPassword(auth, email, password);
    setAuthModalOpen(false);
    showToast(`Signed in as ${cred.user.displayName || email}`);
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName: string
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateFirebaseProfile(cred.user, { displayName });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email best-effort
    }
    setAuthModalOpen(false);
    showToast('Account created! Please check your inbox to verify your email.');
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    showToast('Password reset link sent to your email.');
  };

  const resendVerificationEmail = async () => {
    if (firebaseUser && !firebaseUser.emailVerified) {
      await sendEmailVerification(firebaseUser);
      showToast('Verification email sent!');
    } else if (user?.isDemo) {
      setUser({ ...user, emailVerified: true });
      showToast('Demo account email marked verified.');
    }
  };

  const loginAsDemoUser = (role: 'collector' | 'admin') => {
    const targetUid = role === 'admin' ? 'demo-admin' : 'demo-collector';
    const existing = usersDirectory.find((u) => u.uid === targetUid);
    const now = new Date().toISOString();
    const demoProfile: UserProfile = existing
      ? { ...existing, isDemo: true, soundEnabled: !muted }
      : {
          uid: targetUid,
          displayName: role === 'admin' ? 'CRE Studio Admin' : 'Mina Collector',
          email:
            role === 'admin'
              ? BOOTSTRAPPED_ADMIN_EMAIL
              : 'mina.collector@crecard.studio',
          bio:
            role === 'admin'
              ? 'Managing packs, prize images, customer draw chances, and warehouse fulfillment.'
              : 'Drawing pastel cards from active CRE packs.',
          soundEnabled: !muted,
          role,
          drawChances: role === 'admin' ? 5 : 3,
          banned: false,
          emailVerified: true,
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        };
    setUser(demoProfile);
    upsertDirectoryUser(demoProfile);
    writeStorage(LS_KEYS.DEMO_USER, demoProfile);
    setAuthModalOpen(false);
    showToast(
      role === 'admin'
        ? 'Signed in to Studio Admin mode.'
        : 'Signed in as Mina Collector.'
    );
  };

  const logout = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setUser(null);
    writeStorage(LS_KEYS.DEMO_USER, null);
    if (activeView === 'admin') {
      setActiveView('home');
    }
    showToast('Signed out cleanly.');
  };

  const updateUserProfile = async (
    patch: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'avatarUrl' | 'soundEnabled'>>
  ) => {
    if (!user) return;
    const updated: UserProfile = {
      ...user,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setUser(updated);
    upsertDirectoryUser(updated);
    if (user.isDemo) {
      writeStorage(LS_KEYS.DEMO_USER, updated);
    }
    if (typeof patch.soundEnabled === 'boolean') {
      setMuted(!patch.soundEnabled);
    }
    if (firebaseUser && !user.isDemo) {
      const path = `users/${firebaseUser.uid}`;
      try {
        const cleanPatch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (v !== undefined) cleanPatch[k] = v;
        }
        await updateDoc(doc(db, path), {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
    showToast('Profile settings saved.');
  };

  const claimDailyCheckIn = async (): Promise<{
    ok: boolean;
    streak?: number;
    error?: string;
  }> => {
    if (!user) {
      setAuthModalOpen(true);
      return { ok: false, error: 'Please sign in or register first.' };
    }
    const eligibility = canClaimDailyCheckIn(user);
    if (!eligibility.allowed) {
      showToast(eligibility.reason || 'Already checked in today.');
      return { ok: false, error: eligibility.reason };
    }

    const { dateKey, nextStreak, rewardChances, history } = computeNextCheckInState(user);
    const targetPack = dailyCheckInConfig.targetPackId
      ? packs.find((p) => p.id === dailyCheckInConfig.targetPackId) || null
      : null;

    const nextChances = targetPack
      ? user.drawChances ?? 0
      : (user.drawChances ?? 0) + rewardChances;
    const nextPackChances = targetPack
      ? {
          ...(user.packChances || {}),
          [targetPack.id]: (user.packChances?.[targetPack.id] ?? 0) + rewardChances,
        }
      : user.packChances || {};

    const nowIso = new Date().toISOString();

    const updatedUser: UserProfile = {
      ...user,
      drawChances: nextChances,
      packChances: nextPackChances,
      lastCheckInDate: dateKey,
      checkInStreak: nextStreak,
      checkInHistory: history,
      updatedAt: nowIso,
    };

    setUser(updatedUser);
    upsertDirectoryUser(updatedUser);
    if (user.isDemo) {
      writeStorage(LS_KEYS.DEMO_USER, updatedUser);
    }

    if (firebaseUser && !user.isDemo) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          drawChances: nextChances,
          packChances: nextPackChances,
          lastCheckInDate: dateKey,
          checkInStreak: nextStreak,
          checkInHistory: history,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore daily check-in sync note:', err);
      }
    }

    const balanceAfter = targetPack
      ? getUsablePackChances(updatedUser, targetPack.id).total
      : nextChances;

    await appendLedgerEntry({
      type: 'DAILY_CHECK_IN',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      ...(targetPack ? { packId: targetPack.id, packName: targetPack.name } : {}),
      deltaChances: rewardChances,
      balanceAfter,
      note: `Daily Check-In Day ${nextStreak} (+${rewardChances} Draw Chance${rewardChances > 1 ? 's' : ''}${targetPack ? ` for ${targetPack.name}` : ''})`,
      actorName: user.displayName,
    });

    showToast(
      `Day ${nextStreak} Check-In claimed! +${rewardChances} ${targetPack ? `${targetPack.name} ` : ''}Draw Chance${rewardChances > 1 ? 's' : ''} added.`
    );
    return { ok: true, streak: nextStreak };
  };

  const claimWelcomeFreePack = async (packId?: string): Promise<boolean> => {
    if (!freePackConfig.enabled) {
      showToast('Free Pack event is currently paused by Studio Admin.');
      return false;
    }

    if (!user) {
      setAuthModalOpen(true);
      showToast('Create an account or sign in to open your Free Pack.');
      return false;
    }

    const eligibility = canClaimWelcomeFreePack(user);
    if (!eligibility.allowed) {
      showToast(eligibility.reason || 'Welcome Free Pack already claimed.');
      return false;
    }

    const targetPackId = freePackConfig.packId || packId;
    const chosenPack =
      (targetPackId ? packs.find((p) => p.id === targetPackId) : null) ||
      packs.find((p) => p.isActive && prizes.some((pr) => pr.packId === p.id)) ||
      packs[0];
    if (!chosenPack) {
      showToast('No packs available right now.');
      return false;
    }

    const packPrizes = prizes.filter((p) => p.packId === chosenPack.id);
    const { prize: chosenPrize } = resolvePackDrawPrize(
      packPrizes,
      user,
      riggedDraws,
      chosenPack.id
    );
    if (!chosenPrize) {
      showToast('No drawable prizes available in this pack.');
      return false;
    }

    const nowIso = new Date().toISOString();
    const updatedUser: UserProfile = {
      ...user,
      welcomePackClaimed: true,
      updatedAt: nowIso,
    };

    setUser(updatedUser);
    upsertDirectoryUser(updatedUser);
    if (user.isDemo) {
      writeStorage(LS_KEYS.DEMO_USER, updatedUser);
    }

    if (firebaseUser && !user.isDemo) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          welcomePackClaimed: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore welcomePackClaimed sync note:', err);
      }
    }

    const whId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const itemFulfillment: PrizeFulfillmentType = resolveEffectiveFulfillment(
      chosenPack.fulfillmentType,
      chosenPrize.fulfillmentType
    );
    const newWarehouseItem: WarehouseItem = {
      id: whId,
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: chosenPack.id,
      packName: chosenPack.name,
      prizeId: chosenPrize.id,
      prizeImageUrl: chosenPrize.imageUrl,
      finishStyle: chosenPrize.finishStyle,
      fulfillmentType: itemFulfillment,
      status: 'stored',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setWarehouseItems((prev) => {
      const next = [newWarehouseItem, ...prev];
      writeStorage(LS_KEYS.WAREHOUSE, next);
      return next;
    });

    if (firebaseUser && !user.isDemo) {
      try {
        await setDoc(doc(db, 'warehouse', whId), {
          id: whId,
          uid: user.uid,
          userName: user.displayName,
          userEmail: user.email,
          packId: chosenPack.id,
          packName: chosenPack.name,
          prizeId: chosenPrize.id,
          prizeImageUrl: chosenPrize.imageUrl,
          finishStyle: chosenPrize.finishStyle,
          fulfillmentType: itemFulfillment,
          status: 'stored',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore welcome pack warehouse note:', err);
      }
    }

    await appendLedgerEntry({
      type: 'WELCOME_FREE_PACK',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      packId: chosenPack.id,
      packName: chosenPack.name,
      prizeId: chosenPrize.id,
      prizeImageUrl: chosenPrize.imageUrl,
      deltaChances: 0,
      balanceAfter: user.drawChances,
      note: `Opened New Collector Free Pack (${chosenPack.name})`,
      actorName: user.displayName,
    });

    setFreePackModalOpen(false);
    setOpeningTarget({ pack: chosenPack, prize: chosenPrize });
    return true;
  };

  const updateHomeBlocks = async (nextBlocks: HomeBlockConfig[]) => {
    if (!isAdmin) return;
    const sanitizedBlocks: HomeBlockConfig[] = nextBlocks.map((b) => {
      const clean: HomeBlockConfig = {
        id: b.id,
        type: b.type,
        title: b.title,
        description: b.description,
        accentColor: b.accentColor,
        enabled: b.enabled,
      };
      if (b.kicker?.trim()) clean.kicker = b.kicker.trim();
      if (b.ctaLabel?.trim()) clean.ctaLabel = b.ctaLabel.trim();
      if (b.secondaryCtaLabel?.trim()) clean.secondaryCtaLabel = b.secondaryCtaLabel.trim();
      if (b.imageUrl?.trim()) clean.imageUrl = b.imageUrl.trim();
      if (Array.isArray(b.hiddenFields) && b.hiddenFields.length > 0) {
        clean.hiddenFields = b.hiddenFields;
      }
      return clean;
    });
    setHomeBlocks(sanitizedBlocks);
    writeStorage(LS_KEYS.HOME_BLOCKS, sanitizedBlocks);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'siteConfig', 'homeBlocks'), {
          id: 'homeBlocks',
          blocks: sanitizedBlocks,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore siteConfig sync note:', err);
      }
    }
    showToast('Homepage block layout saved!');
  };

  const resetHomeBlocks = async () => {
    if (!isAdmin) return;
    await updateHomeBlocks(DEFAULT_HOME_BLOCKS);
  };

  const updateFreePackConfig = async (patch: Partial<FreePackConfig>) => {
    if (!isAdmin) return;
    const next: FreePackConfig = {
      ...freePackConfig,
      ...patch,
      packId:
        patch.packId === undefined
          ? freePackConfig.packId
          : patch.packId || null,
    };
    setFreePackConfig(next);
    writeStorage(LS_KEYS.FREE_PACK_CONFIG, next);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'siteConfig', 'freePack'), {
          id: 'freePack',
          blocks: [{ enabled: next.enabled, packId: next.packId || '' }],
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore freePack config sync note:', err);
      }
    }
    showToast('Free Pack settings saved!');
  };

  const updateDailyCheckInConfig = async (patch: Partial<DailyCheckInConfig>) => {
    if (!isAdmin) return;
    const next: DailyCheckInConfig = {
      targetPackId:
        patch.targetPackId === undefined
          ? dailyCheckInConfig.targetPackId
          : patch.targetPackId || null,
    };
    setDailyCheckInConfig(next);
    writeStorage(LS_KEYS.DAILY_CHECK_IN, next);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'siteConfig', 'dailyCheckIn'), {
          id: 'dailyCheckIn',
          blocks: [{ targetPackId: next.targetPackId || '' }],
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore dailyCheckIn config sync note:', err);
      }
    }
    showToast('每日签到指定卡包已保存！');
  };

  const updateDrawMilestoneConfig = async (patch: Partial<DrawMilestoneConfig>) => {
    if (!isAdmin) return;
    const next: DrawMilestoneConfig = {
      enabled:
        patch.enabled !== undefined ? Boolean(patch.enabled) : drawMilestoneConfig.enabled,
      drawsRequired:
        typeof patch.drawsRequired === 'number' && Number.isFinite(patch.drawsRequired)
          ? Math.max(1, Math.min(1000, Math.floor(patch.drawsRequired)))
          : drawMilestoneConfig.drawsRequired,
      bonusChances:
        typeof patch.bonusChances === 'number' && Number.isFinite(patch.bonusChances)
          ? Math.max(1, Math.min(100, Math.floor(patch.bonusChances)))
          : drawMilestoneConfig.bonusChances,
      targetPackId:
        patch.targetPackId === undefined
          ? drawMilestoneConfig.targetPackId
          : patch.targetPackId || null,
    };
    setDrawMilestoneConfig(next);
    writeStorage(LS_KEYS.DRAW_MILESTONE, next);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'siteConfig', 'drawMilestone'), {
          id: 'drawMilestone',
          blocks: [
            {
              enabled: next.enabled,
              drawsRequired: next.drawsRequired,
              bonusChances: next.bonusChances,
              targetPackId: next.targetPackId || '',
            },
          ],
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore drawMilestone config sync note:', err);
      }
    }
    showToast('满抽回馈机会规则已保存！');
  };

  const updatePageOverrides = async (items: PageElementOverride[]) => {
    if (!isAdmin) return;
    const sanitized: PageElementOverride[] = items.map((item) => {
      const clean: PageElementOverride = {
        id: item.id,
        page: item.page,
        label: item.label,
        kind: item.kind,
      };
      if (item.text !== undefined) clean.text = item.text;
      if (item.imageUrl?.trim()) clean.imageUrl = item.imageUrl.trim();
      if (item.accentColor?.trim()) clean.accentColor = item.accentColor.trim();
      if (item.hidden) clean.hidden = true;
      return clean;
    });
    setPageOverrides(sanitized);
    writeStorage(LS_KEYS.PAGE_OVERRIDES, sanitized);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'siteConfig', 'pageElements'), {
          id: 'pageElements',
          blocks: sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore pageElements sync note:', err);
      }
    }
    showToast('Page elements saved live!');
  };

  const resetPageOverrides = async () => {
    if (!isAdmin) return;
    await updatePageOverrides(DEFAULT_PAGE_OVERRIDES);
  };

  // Admin CRUD operations
  const createPack = async (
    packInput: Omit<Pack, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `pack-${Date.now()}`;
    const now = new Date().toISOString();
    const newPack: Pack = {
      ...packInput,
      id,
      createdAt: now,
      updatedAt: now,
    };
    setPacks((prev) => {
      const next = [...prev, newPack];
      writeStorage(LS_KEYS.PACKS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'packs', id), {
          ...packInput,
          id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore pack sync note:', err);
        showToast('Saved locally; cloud sync requires verified Studio Admin permissions.');
      }
    }
    showToast(`Pack "${newPack.name}" published.`);
  };

  const updatePack = async (packId: string, patch: Partial<Pack>) => {
    const now = new Date().toISOString();
    setPacks((prev) => {
      const next = prev.map((p) =>
        p.id === packId ? { ...p, ...patch, updatedAt: now } : p
      );
      writeStorage(LS_KEYS.PACKS, next);
      return next;
    });
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        const cleanPatch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (v !== undefined) {
            cleanPatch[k] = v;
          }
        }
        await updateDoc(doc(db, 'packs', packId), {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
    showToast('Pack settings updated.');
  };

  const togglePackActive = async (packId: string) => {
    const target = packs.find((p) => p.id === packId);
    if (!target) return;
    await updatePack(packId, { isActive: !target.isActive });
  };

  const deletePack = async (packId: string) => {
    setPacks((prev) => {
      const next = prev.filter((p) => p.id !== packId);
      writeStorage(LS_KEYS.PACKS, next);
      return next;
    });
    if (selectedPackId === packId) {
      setSelectedPackId(null);
    }
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await deleteDoc(doc(db, 'packs', packId));
      } catch {
        // local updated
      }
    }
    showToast('Pack deleted.');
  };

  const createPrize = async (
    packId: string,
    imageUrl: string,
    finishStyle: FinishStyle = 'pastel-foil',
    popular = true,
    options?: {
      name?: string;
      price?: string;
      tier?: PrizeTier;
      dropRate?: number;
      fulfillmentType?: PrizeFulfillmentType;
      undrawable?: boolean;
      designatedWinnerUid?: string | null;
    }
  ): Promise<PackPrize> => {
    const id = `prize-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const now = new Date().toISOString();
    const fulfillmentType: PrizeFulfillmentType =
      options?.fulfillmentType ?? 'both';
    const hasDropRate =
      typeof options?.dropRate === 'number' &&
      Number.isFinite(options.dropRate) &&
      options.dropRate >= 0;
    const cleanName = options?.name?.trim().slice(0, 80) || undefined;
    const cleanPrice = options?.price?.trim().slice(0, 40) || undefined;
    const tier: PrizeTier = options?.tier ?? 'V1';
    const undrawable = Boolean(options?.undrawable);
    const designatedWinnerUid = options?.designatedWinnerUid?.trim() || null;

    const newPrize: PackPrize = {
      id,
      packId,
      ...(cleanName ? { name: cleanName } : {}),
      ...(cleanPrice ? { price: cleanPrice } : {}),
      tier,
      imageUrl,
      finishStyle,
      fulfillmentType,
      ...(hasDropRate ? { dropRate: Math.min(100, Math.max(0, options!.dropRate!)) } : {}),
      ...(undrawable ? { undrawable: true } : {}),
      ...(designatedWinnerUid ? { designatedWinnerUid } : {}),
      popular,
      createdAt: now,
      updatedAt: now,
    };
    setPrizes((prev) => {
      const next = [...prev, newPrize];
      writeStorage(LS_KEYS.PRIZES, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'prizes', id), {
          id,
          packId,
          ...(cleanName ? { name: cleanName } : {}),
          ...(cleanPrice ? { price: cleanPrice } : {}),
          tier,
          imageUrl,
          finishStyle,
          fulfillmentType,
          ...(hasDropRate ? { dropRate: newPrize.dropRate } : {}),
          ...(undrawable ? { undrawable: true } : {}),
          ...(designatedWinnerUid ? { designatedWinnerUid } : {}),
          popular,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore prize sync note:', err);
        showToast('Saved locally; cloud sync failed (check image size or admin login).');
      }
    }
    return newPrize;
  };

  const updatePrize = async (prizeId: string, patch: Partial<PackPrize>) => {
    const now = new Date().toISOString();
    const applyPatch = (p: PackPrize): PackPrize => {
      const merged: PackPrize = { ...p, ...patch, updatedAt: now };
      if (Object.prototype.hasOwnProperty.call(patch, 'dropRate') && patch.dropRate === undefined) {
        delete merged.dropRate;
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'name') && !patch.name?.trim()) {
        delete merged.name;
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'price') && !patch.price?.trim()) {
        delete merged.price;
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'designatedWinnerUid') && !patch.designatedWinnerUid) {
        delete merged.designatedWinnerUid;
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'undrawable') && !patch.undrawable) {
        delete merged.undrawable;
      }
      return merged;
    };

    setPrizes((prev) => {
      const next = prev.map((p) => (p.id === prizeId ? applyPatch(p) : p));
      writeStorage(LS_KEYS.PRIZES, next);
      return next;
    });
    if (selectedPrizeDetail?.id === prizeId) {
      setSelectedPrizeDetail(applyPatch(selectedPrizeDetail));
    }
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        const cleanPatch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (k === 'dropRate' && v === undefined) {
            cleanPatch.dropRate = deleteField();
          } else if ((k === 'name' || k === 'price') && (!v || (typeof v === 'string' && !v.trim()))) {
            cleanPatch[k] = deleteField();
          } else if (k === 'designatedWinnerUid' && !v) {
            cleanPatch.designatedWinnerUid = deleteField();
          } else if (v !== undefined) {
            cleanPatch[k] = typeof v === 'string' ? v.trim() : v;
          }
        }
        await updateDoc(doc(db, 'prizes', prizeId), {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
    showToast('Prize updated.');
  };

  const batchUpdatePrizeDropRates = async (
    updates: { prizeId: string; dropRate: number }[]
  ): Promise<boolean> => {
    if (updates.length === 0) return false;
    if (!isDropRateTotalValid(updates.map((u) => u.dropRate))) {
      showToast('总概率必须等于 100% 才能保存！');
      return false;
    }

    const rateMap = new Map<string, number>();
    for (const u of updates) {
      rateMap.set(u.prizeId, Math.round(u.dropRate * 10) / 10);
    }

    const now = new Date().toISOString();
    setPrizes((prev) => {
      const next = prev.map((p) => {
        const nextRate = rateMap.get(p.id);
        return nextRate !== undefined
          ? { ...p, dropRate: nextRate, updatedAt: now }
          : p;
      });
      writeStorage(LS_KEYS.PRIZES, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      await Promise.all(
        updates.map(async ({ prizeId, dropRate }) => {
          try {
            await updateDoc(doc(db, 'prizes', prizeId), {
              dropRate: Math.round(dropRate * 10) / 10,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // local updated
          }
        })
      );
    }

    showToast('奖池 100% 概率配置已保存！');
    return true;
  };

  const deletePrize = async (prizeId: string) => {
    setPrizes((prev) => {
      const next = prev.filter((p) => p.id !== prizeId);
      writeStorage(LS_KEYS.PRIZES, next);
      return next;
    });
    if (selectedPrizeDetail?.id === prizeId) {
      setSelectedPrizeDetail(null);
    }
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await deleteDoc(doc(db, 'prizes', prizeId));
      } catch {
        // local updated
      }
    }
    showToast('Prize removed from pack.');
  };

  const createBanner = async (
    bannerInput: Omit<Banner, 'id' | 'createdAt'>
  ) => {
    const id = `banner-${Date.now()}`;
    const cleanImageUrl = bannerInput.imageUrl.trim();
    const newBanner: Banner = {
      id,
      imageUrl: cleanImageUrl,
      ...(bannerInput.title?.trim() ? { title: bannerInput.title.trim().slice(0, 120) } : {}),
      targetView: bannerInput.targetView,
      accentTheme: bannerInput.accentTheme ?? 'baby-blue',
      active: bannerInput.active,
      createdAt: new Date().toISOString(),
    };
    setBanners((prev) => {
      const next = [...prev, newBanner];
      writeStorage(LS_KEYS.BANNERS, next);
      return next;
    });
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'banners', id), {
          id,
          imageUrl: newBanner.imageUrl,
          ...(newBanner.title ? { title: newBanner.title } : {}),
          targetView: newBanner.targetView,
          accentTheme: newBanner.accentTheme,
          active: newBanner.active,
          createdAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
    showToast('Banner popup image published.');
  };

  const toggleBannerActive = async (bannerId: string) => {
    const target = banners.find((b) => b.id === bannerId);
    if (!target) return;
    setBanners((prev) => {
      const next = prev.map((b) =>
        b.id === bannerId ? { ...b, active: !b.active } : b
      );
      writeStorage(LS_KEYS.BANNERS, next);
      return next;
    });
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'banners', bannerId), {
          active: !target.active,
        });
      } catch {
        // local updated
      }
    }
  };

  const deleteBanner = async (bannerId: string) => {
    setBanners((prev) => {
      const next = prev.filter((b) => b.id !== bannerId);
      writeStorage(LS_KEYS.BANNERS, next);
      return next;
    });
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await deleteDoc(doc(db, 'banners', bannerId));
      } catch {
        // local updated
      }
    }
    showToast('Banner deleted.');
  };

  const grantDrawChances = async (
    uid: string,
    delta: number,
    note?: string
  ): Promise<boolean> => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target || delta === 0) return false;

    const cleanNote = note?.trim() || '';
    if (!cleanNote) {
      showToast('请输入添加或扣除抽奖次数的理由！');
      return false;
    }

    const nextBalance = Math.max(0, (target.drawChances ?? 0) + delta);
    const actualDelta = nextBalance - (target.drawChances ?? 0);
    if (actualDelta === 0 && delta < 0) {
      showToast(`${target.displayName} currently has 0 chances.`);
      return false;
    }
    const nowIso = new Date().toISOString();
    const updatedTarget: UserProfile = {
      ...target,
      drawChances: nextBalance,
      updatedAt: nowIso,
    };

    upsertDirectoryUser(updatedTarget);
    if (user?.uid === uid) {
      setUser(updatedTarget);
      if (user.isDemo) {
        writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
      }
    }

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          drawChances: nextBalance,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }

    await appendLedgerEntry({
      type: 'GRANT_CHANCES',
      uid: target.uid,
      userName: target.displayName,
      userEmail: target.email,
      deltaChances: actualDelta,
      balanceAfter: nextBalance,
      note: cleanNote.slice(0, 240),
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(
      `Updated ${target.displayName}'s draw chances (${actualDelta > 0 ? `+${actualDelta}` : actualDelta} → ${nextBalance} left).`
    );
    return true;
  };

  const adminUpdateUserProfile = async (
    uid: string,
    patch: { displayName?: string; avatarUrl?: string; password?: string }
  ): Promise<boolean> => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target) return false;

    const cleanName = patch.displayName?.trim();
    if (patch.displayName !== undefined && (!cleanName || cleanName.length > 60)) {
      showToast('请输入有效的用户名字 (1–60 字)。');
      return false;
    }

    const cleanPassword = patch.password?.trim();
    if (cleanPassword && cleanPassword.length < 6) {
      showToast('新密码至少需要 6 位字符。');
      return false;
    }

    const nowIso = new Date().toISOString();
    const updatedTarget: UserProfile = {
      ...target,
      ...(cleanName ? { displayName: cleanName } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl.trim() || undefined } : {}),
      updatedAt: nowIso,
    };

    upsertDirectoryUser(updatedTarget);
    if (user?.uid === uid) {
      setUser(updatedTarget);
      if (user.isDemo) {
        writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
      }
    }

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        const fsPatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (cleanName) fsPatch.displayName = cleanName;
        if (patch.avatarUrl !== undefined && patch.avatarUrl.trim()) {
          fsPatch.avatarUrl = patch.avatarUrl.trim();
        }
        await updateDoc(doc(db, 'users', uid), fsPatch);
      } catch {
        // local updated
      }
    }

    if (cleanPassword) {
      const demoPasswords = readStorage<Record<string, string>>(LS_KEYS.DEMO_PASSWORDS, {});
      demoPasswords[uid] = cleanPassword;
      writeStorage(LS_KEYS.DEMO_PASSWORDS, demoPasswords);

      if (!target.isDemo && target.email) {
        try {
          await sendPasswordResetEmail(auth, target.email);
          showToast(
            `已更新资料并发送密码重设邮件至 ${target.email}。`
          );
          return true;
        } catch {
          showToast(`已记录密码更新（${target.displayName}）。`);
          return true;
        }
      }
      showToast(`已更新 ${updatedTarget.displayName} 的登录密码。`);
      return true;
    }

    showToast(`已更新 ${updatedTarget.displayName} 的资料。`);
    return true;
  };

  const adminTriggerUserCheckIn = async (
    uid: string,
    mode: 'today' | 'reset_today'
  ): Promise<boolean> => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target) return false;
    const todayKey = getLocalDateKey();
    const nowIso = new Date().toISOString();

    if (mode === 'reset_today') {
      const nextHistory = (target.checkInHistory || []).filter((d) => d !== todayKey);
      const prevDate =
        nextHistory.length > 0
          ? nextHistory[nextHistory.length - 1]
          : getYesterdayDateKey();
      const nextStreak = Math.max(0, (target.checkInStreak ?? 1) - 1);

      const updatedTarget: UserProfile = {
        ...target,
        lastCheckInDate: prevDate === todayKey ? '' : prevDate,
        checkInStreak: nextStreak,
        checkInHistory: nextHistory,
        updatedAt: nowIso,
      };
      upsertDirectoryUser(updatedTarget);
      if (user?.uid === uid) {
        setUser(updatedTarget);
        if (user.isDemo) writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
      }
      if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            lastCheckInDate: updatedTarget.lastCheckInDate || '',
            checkInStreak: nextStreak,
            checkInHistory: nextHistory,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // local updated
        }
      }
      showToast(`已重置 ${target.displayName} 今日的签到状态。`);
      return true;
    }

    if (target.lastCheckInDate === todayKey) {
      showToast(`${target.displayName} 今天已经签过到了。`);
      return false;
    }

    const { dateKey, nextStreak, rewardChances, history } = computeNextCheckInState(target);
    const targetPack = dailyCheckInConfig.targetPackId
      ? packs.find((p) => p.id === dailyCheckInConfig.targetPackId) || null
      : null;

    const nextChances = targetPack
      ? target.drawChances ?? 0
      : (target.drawChances ?? 0) + rewardChances;
    const nextPackChances = targetPack
      ? {
          ...(target.packChances || {}),
          [targetPack.id]: (target.packChances?.[targetPack.id] ?? 0) + rewardChances,
        }
      : target.packChances || {};

    const updatedTarget: UserProfile = {
      ...target,
      drawChances: nextChances,
      packChances: nextPackChances,
      lastCheckInDate: dateKey,
      checkInStreak: nextStreak,
      checkInHistory: history,
      updatedAt: nowIso,
    };

    upsertDirectoryUser(updatedTarget);
    if (user?.uid === uid) {
      setUser(updatedTarget);
      if (user.isDemo) writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
    }

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          drawChances: nextChances,
          packChances: nextPackChances,
          lastCheckInDate: dateKey,
          checkInStreak: nextStreak,
          checkInHistory: history,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }

    const balanceAfter = targetPack
      ? getUsablePackChances(updatedTarget, targetPack.id).total
      : nextChances;

    await appendLedgerEntry({
      type: 'DAILY_CHECK_IN',
      uid: target.uid,
      userName: target.displayName,
      userEmail: target.email,
      ...(targetPack ? { packId: targetPack.id, packName: targetPack.name } : {}),
      deltaChances: rewardChances,
      balanceAfter,
      note: `Admin marked Day ${nextStreak} Check-In (+${rewardChances} Draw Chance${rewardChances > 1 ? 's' : ''}${targetPack ? ` for ${targetPack.name}` : ''})`,
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(
      `已帮 ${target.displayName} 完成第 ${nextStreak} 天签到 (+${rewardChances} 次${targetPack ? `「${targetPack.name}」` : ''}抽奖机会)！`
    );
    return true;
  };

  const toggleBanUser = async (uid: string, reason?: string) => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target) return;
    if (target.uid === user?.uid) {
      showToast('You cannot ban the currently signed-in admin.');
      return;
    }

    const nextBanned = !target.banned;
    const nowIso = new Date().toISOString();
    const updatedTarget: UserProfile = {
      ...target,
      banned: nextBanned,
      banReason: nextBanned ? reason?.trim() || 'Suspended by administrator' : undefined,
      updatedAt: nowIso,
    };

    upsertDirectoryUser(updatedTarget);
    if (user?.uid === uid) {
      setUser(updatedTarget);
      if (user.isDemo) {
        writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
      }
    }

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          banned: nextBanned,
          banReason: updatedTarget.banReason || null,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }

    await appendLedgerEntry({
      type: nextBanned ? 'BAN_USER' : 'UNBAN_USER',
      uid: target.uid,
      userName: target.displayName,
      userEmail: target.email,
      deltaChances: 0,
      balanceAfter: target.drawChances,
      note: nextBanned
        ? `Account banned${updatedTarget.banReason ? `: ${updatedTarget.banReason}` : ''}`
        : 'Account ban lifted by administrator',
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(
      nextBanned
        ? `${target.displayName} has been banned.`
        : `${target.displayName} has been unbanned.`
    );
  };

  const toggleUserRole = async (uid: string) => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target) return;
    const nextRole = target.role === 'admin' ? 'collector' : 'admin';
    const updatedTarget: UserProfile = {
      ...target,
      role: nextRole,
      updatedAt: new Date().toISOString(),
    };
    upsertDirectoryUser(updatedTarget);
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
    showToast('User role updated.');
  };

  const openRedPacketModal = (campaignId?: string | null) => {
    if (campaignId) {
      setActiveRedPacketId(campaignId);
    } else if (!activeRedPacketId && redPackets.length > 0) {
      const firstActive = redPackets.find((r) => r.isActive) ?? redPackets[0];
      setActiveRedPacketId(firstActive?.id ?? null);
    }
    setRedPacketModalOpen(true);
  };

  const closeRedPacketModal = () => {
    if (activeRedPacketId) {
      setDismissedRedPacketIds((prev) =>
        prev.includes(activeRedPacketId) ? prev : [...prev, activeRedPacketId]
      );
    }
    setRedPacketModalOpen(false);
  };

  const currentBannerKey = user?.uid || 'guest';
  const dismissedBannerIds = useMemo(
    () => dismissedBannerMap[currentBannerKey] || [],
    [dismissedBannerMap, currentBannerKey]
  );

  const openBannerModal = (bannerId?: string | null) => {
    if (bannerId) {
      setActiveBannerId(bannerId);
    } else {
      const firstActive = banners.find((b) => b.active && b.imageUrl) ?? banners[0];
      setActiveBannerId(firstActive?.id ?? null);
    }
    setBannerModalOpen(true);
  };

  const closeBannerModal = (dontShowAgain = false) => {
    if (activeBannerId) {
      setSessionSeenBannerIds((prev) =>
        prev.includes(activeBannerId) ? prev : [...prev, activeBannerId]
      );
      if (dontShowAgain) {
        const idsToDismiss = Array.from(
          new Set([
            activeBannerId,
            ...banners.filter((b) => b.active && b.imageUrl).map((b) => b.id),
          ])
        );
        setDismissedBannerMap((prev) => {
          const existingList = prev[currentBannerKey] || [];
          const merged = Array.from(new Set([...existingList, ...idsToDismiss]));
          const next = {
            ...prev,
            [currentBannerKey]: merged,
          };
          writeStorage(LS_KEYS.DISMISSED_BANNERS, next);
          return next;
        });
      }
    }
    setBannerModalOpen(false);
  };

  // Clear per-session dismissal list when switching user identity
  useEffect(() => {
    setDismissedRedPacketIds([]);
    setSessionSeenBannerIds([]);
  }, [user?.uid]);

  // Automatically pop up a random eligible unclaimed Red Packet banner (stops once claimed)
  useEffect(() => {
    if (
      !authReady ||
      activeView === 'admin' ||
      redPacketModalOpen ||
      bannerModalOpen ||
      dailyCheckInModalOpen ||
      freePackModalOpen ||
      tourOpen ||
      builderModalOpen ||
      openingTarget ||
      authModalOpen
    ) {
      return;
    }

    const eligible = getEligibleRedPacketsForUser(
      redPackets,
      redPacketClaims,
      user,
      dismissedRedPacketIds
    );
    if (eligible.length === 0) return;

    const delayMs = 450 + Math.floor(Math.random() * 550);
    const timer = window.setTimeout(() => {
      const chosen = eligible[Math.floor(Math.random() * eligible.length)];
      if (chosen) {
        setActiveRedPacketId(chosen.id);
        setRedPacketModalOpen(true);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    activeView,
    redPackets,
    redPacketClaims,
    user,
    dismissedRedPacketIds,
    redPacketModalOpen,
    bannerModalOpen,
    dailyCheckInModalOpen,
    freePackModalOpen,
    tourOpen,
    builderModalOpen,
    openingTarget,
    authModalOpen,
  ]);

  // Auto-popup active event Banner image (skips if user clicked "看了不再提醒" or saw one this session)
  useEffect(() => {
    if (
      !authReady ||
      activeView === 'admin' ||
      bannerModalOpen ||
      redPacketModalOpen ||
      dailyCheckInModalOpen ||
      freePackModalOpen ||
      tourOpen ||
      builderModalOpen ||
      openingTarget ||
      authModalOpen ||
      sessionSeenBannerIds.length > 0
    ) {
      return;
    }

    // Let Red Packet popup go first if one is still eligible
    const eligibleRedPackets = getEligibleRedPacketsForUser(
      redPackets,
      redPacketClaims,
      user,
      dismissedRedPacketIds
    );
    if (eligibleRedPackets.length > 0) return;

    const dismissedSet = new Set(dismissedBannerIds);
    const eligibleBanners = banners.filter(
      (b) => b.active && Boolean(b.imageUrl) && !dismissedSet.has(b.id)
    );
    if (eligibleBanners.length === 0) return;

    const timer = window.setTimeout(() => {
      const targetBanner = eligibleBanners[eligibleBanners.length - 1] ?? eligibleBanners[0];
      if (targetBanner) {
        setActiveBannerId(targetBanner.id);
        setBannerModalOpen(true);
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    activeView,
    banners,
    dismissedBannerIds,
    sessionSeenBannerIds,
    redPackets,
    redPacketClaims,
    user,
    dismissedRedPacketIds,
    bannerModalOpen,
    redPacketModalOpen,
    dailyCheckInModalOpen,
    freePackModalOpen,
    tourOpen,
    builderModalOpen,
    openingTarget,
    authModalOpen,
  ]);

  const createRedPacket = async (
    input: Omit<RedPacketCampaign, 'id' | 'claimedCount' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = `rp-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const { min, max } = normalizeRedPacketRange(input.minChances, input.maxChances);
    const maxClaimsPerUser = Math.max(1, Math.min(100, Math.floor(input.maxClaimsPerUser || 1)));
    const totalStock =
      typeof input.totalStock === 'number' && Number.isFinite(input.totalStock) && input.totalStock > 0
        ? Math.floor(input.totalStock)
        : null;

    const targetPackId = input.targetPackId?.trim() || null;
    const targetPrizeIds = Array.isArray(input.targetPrizeIds)
      ? input.targetPrizeIds.filter((pid) => typeof pid === 'string' && pid.trim().length > 0)
      : [];

    const campaign: RedPacketCampaign = {
      id,
      title: input.title.trim().slice(0, 100),
      ...(input.subtitle?.trim() ? { subtitle: input.subtitle.trim().slice(0, 240) } : {}),
      imageUrl: input.imageUrl.trim(),
      minChances: min,
      maxChances: max,
      maxClaimsPerUser,
      totalStock,
      claimedCount: 0,
      isActive: input.isActive,
      endsAt: input.endsAt,
      targetPackId,
      ...(targetPrizeIds.length > 0 ? { targetPrizeIds } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setRedPackets((prev) => {
      const next = [campaign, ...prev];
      writeStorage(LS_KEYS.RED_PACKETS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'redPackets', id), {
          id,
          title: campaign.title,
          ...(campaign.subtitle ? { subtitle: campaign.subtitle } : {}),
          imageUrl: campaign.imageUrl,
          minChances: campaign.minChances,
          maxChances: campaign.maxChances,
          maxClaimsPerUser: campaign.maxClaimsPerUser,
          totalStock: campaign.totalStock ?? null,
          claimedCount: 0,
          isActive: campaign.isActive,
          endsAt: campaign.endsAt,
          targetPackId: campaign.targetPackId ?? null,
          ...(campaign.targetPrizeIds?.length ? { targetPrizeIds: campaign.targetPrizeIds } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore redPacket create note:', err);
      }
    }
    showToast(`Red Packet event "${campaign.title}" created.`);
  };

  const updateRedPacket = async (
    campaignId: string,
    patch: Partial<RedPacketCampaign>
  ) => {
    const existing = redPackets.find((r) => r.id === campaignId);
    if (!existing) return;

    const rawMin = patch.minChances ?? existing.minChances;
    const rawMax = patch.maxChances ?? existing.maxChances;
    const { min, max } = normalizeRedPacketRange(rawMin, rawMax);
    const nowIso = new Date().toISOString();

    const mergedPatch: Partial<RedPacketCampaign> = {
      ...patch,
      minChances: min,
      maxChances: max,
      ...(patch.maxClaimsPerUser !== undefined
        ? { maxClaimsPerUser: Math.max(1, Math.min(100, Math.floor(patch.maxClaimsPerUser))) }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(patch, 'totalStock')
        ? {
            totalStock:
              typeof patch.totalStock === 'number' &&
              Number.isFinite(patch.totalStock) &&
              patch.totalStock > 0
                ? Math.floor(patch.totalStock)
                : null,
          }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(patch, 'targetPackId')
        ? { targetPackId: patch.targetPackId?.trim() || null }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(patch, 'targetPrizeIds')
        ? {
            targetPrizeIds: Array.isArray(patch.targetPrizeIds)
              ? patch.targetPrizeIds.filter((pid) => typeof pid === 'string' && pid.trim().length > 0)
              : [],
          }
        : {}),
      updatedAt: nowIso,
    };

    setRedPackets((prev) => {
      const next = prev.map((r) => {
        if (r.id !== campaignId) return r;
        const updated = { ...r, ...mergedPatch };
        if (Object.prototype.hasOwnProperty.call(patch, 'subtitle') && !patch.subtitle?.trim()) {
          delete updated.subtitle;
        }
        if (
          Object.prototype.hasOwnProperty.call(patch, 'targetPrizeIds') &&
          (!mergedPatch.targetPrizeIds || mergedPatch.targetPrizeIds.length === 0)
        ) {
          delete updated.targetPrizeIds;
        }
        return updated;
      });
      writeStorage(LS_KEYS.RED_PACKETS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        const cleanPatch: Record<string, unknown> = {
          minChances: min,
          maxChances: max,
          updatedAt: serverTimestamp(),
        };
        for (const [k, v] of Object.entries(mergedPatch)) {
          if (k === 'updatedAt' || k === 'minChances' || k === 'maxChances') continue;
          if (k === 'subtitle' && (!v || (typeof v === 'string' && !v.trim()))) {
            cleanPatch.subtitle = deleteField();
          } else if (k === 'targetPrizeIds' && Array.isArray(v) && v.length === 0) {
            cleanPatch.targetPrizeIds = deleteField();
          } else if (v !== undefined) {
            cleanPatch[k] = typeof v === 'string' ? v.trim() : v;
          }
        }
        await updateDoc(doc(db, 'redPackets', campaignId), cleanPatch);
      } catch {
        // local updated
      }
    }
    showToast('Red Packet settings updated.');
  };

  const toggleRedPacketActive = async (campaignId: string) => {
    const target = redPackets.find((r) => r.id === campaignId);
    if (!target) return;
    await updateRedPacket(campaignId, { isActive: !target.isActive });
  };

  const deleteRedPacket = async (campaignId: string) => {
    setRedPackets((prev) => {
      const next = prev.filter((r) => r.id !== campaignId);
      writeStorage(LS_KEYS.RED_PACKETS, next);
      return next;
    });
    if (activeRedPacketId === campaignId) {
      setActiveRedPacketId(null);
    }
    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await deleteDoc(doc(db, 'redPackets', campaignId));
      } catch {
        // local updated
      }
    }
    showToast('Red Packet event deleted.');
  };

  const claimRedPacket = async (
    campaignId: string
  ): Promise<{ ok: boolean; chancesAwarded?: number; error?: string }> => {
    if (!user) {
      setAuthModalOpen(true);
      return { ok: false, error: 'Please login to open this Red Packet.' };
    }
    const campaign = redPackets.find((r) => r.id === campaignId);
    if (!campaign) {
      return { ok: false, error: 'Red Packet campaign not found.' };
    }

    const eligibility = canClaimRedPacket(user, campaign, redPacketClaims);
    if (!eligibility.allowed) {
      showToast(eligibility.reason || 'Unable to claim this Red Packet.');
      return { ok: false, error: eligibility.reason };
    }

    const chancesAwarded = pickRandomRedPacketChances(
      campaign.minChances,
      campaign.maxChances
    );
    const nowIso = new Date().toISOString();
    const claimId = `rpc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hasScopedPrizes = Boolean(
      campaign.targetPrizeIds && campaign.targetPrizeIds.length > 0
    );
    const targetPackId = campaign.targetPackId || null;
    const targetPack = targetPackId ? packs.find((p) => p.id === targetPackId) || null : null;

    let nextChances = user.drawChances ?? 0;
    const nextPackChances = { ...(user.packChances || {}) };
    const nextScopedCredits: ScopedPrizeCredit[] = [
      ...(user.scopedPrizeCredits || []),
    ];

    if (hasScopedPrizes) {
      nextScopedCredits.push({
        id: `sc-${claimId}`,
        claimId,
        packId: targetPackId,
        prizeIds: campaign.targetPrizeIds!,
        remaining: chancesAwarded,
        source: campaign.title,
      });
    } else if (targetPackId) {
      nextPackChances[targetPackId] =
        (nextPackChances[targetPackId] ?? 0) + chancesAwarded;
    } else {
      nextChances += chancesAwarded;
    }

    const updatedUser: UserProfile = {
      ...user,
      drawChances: nextChances,
      packChances: nextPackChances,
      scopedPrizeCredits: nextScopedCredits,
      updatedAt: nowIso,
    };
    setUser(updatedUser);
    upsertDirectoryUser(updatedUser);
    if (user.isDemo) {
      writeStorage(LS_KEYS.DEMO_USER, updatedUser);
    }

    const newClaim: RedPacketClaim = {
      id: claimId,
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      chancesAwarded,
      targetPackId,
      ...(hasScopedPrizes ? { targetPrizeIds: campaign.targetPrizeIds } : {}),
      createdAt: nowIso,
    };

    setRedPacketClaims((prev) => {
      const next = [newClaim, ...prev];
      writeStorage(LS_KEYS.RED_PACKET_CLAIMS, next);
      return next;
    });

    const nextClaimedCount = (campaign.claimedCount ?? 0) + 1;
    setRedPackets((prev) => {
      const next = prev.map((r) =>
        r.id === campaign.id
          ? { ...r, claimedCount: nextClaimedCount, updatedAt: nowIso }
          : r
      );
      writeStorage(LS_KEYS.RED_PACKETS, next);
      return next;
    });

    if (firebaseUser && !user.isDemo) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          drawChances: nextChances,
          packChances: nextPackChances,
          scopedPrizeCredits: nextScopedCredits,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'redPacketClaims', claimId), {
          id: claimId,
          campaignId: campaign.id,
          campaignTitle: campaign.title,
          uid: user.uid,
          userName: user.displayName,
          userEmail: user.email,
          chancesAwarded,
          targetPackId,
          ...(hasScopedPrizes ? { targetPrizeIds: campaign.targetPrizeIds } : {}),
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'redPackets', campaign.id), {
          claimedCount: nextClaimedCount,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore red packet claim sync note:', err);
      }
    }

    const balanceAfter = targetPackId
      ? getUsablePackChances(updatedUser, targetPackId).total
      : nextChances;

    const scopeSuffix = hasScopedPrizes
      ? ` (scoped to ${campaign.targetPrizeIds!.length} prize${campaign.targetPrizeIds!.length > 1 ? 's' : ''}${targetPack ? ` in ${targetPack.name}` : ''})`
      : targetPack
        ? ` (for ${targetPack.name})`
        : '';

    await appendLedgerEntry({
      type: 'RED_PACKET_CLAIM',
      uid: user.uid,
      userName: user.displayName,
      userEmail: user.email,
      ...(targetPack ? { packId: targetPack.id, packName: targetPack.name } : {}),
      deltaChances: chancesAwarded,
      balanceAfter,
      note: `Claimed Red Packet "${campaign.title}" (+${chancesAwarded} Draw Chances)${scopeSuffix}`,
      actorName: user.displayName,
    });

    showToast(
      `Red Packet opened! +${chancesAwarded} ${targetPack ? `${targetPack.name} ` : ''}draw chances added.`
    );
    return { ok: true, chancesAwarded };
  };

  const revokeRedPacketClaim = async (
    claimId: string,
    reason: string
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const cleanReason = reason.trim().slice(0, 200);
    if (!cleanReason) {
      showToast('请输入收回红包次数的理由！');
      return false;
    }

    const claim = redPacketClaims.find((c) => c.id === claimId);
    if (!claim) {
      showToast('未找到该红包领取记录。');
      return false;
    }
    if (claim.revoked) {
      showToast('该红包记录已被收回。');
      return false;
    }

    const targetUser = usersDirectory.find((u) => u.uid === claim.uid);
    const nowIso = new Date().toISOString();
    let deductedChances = 0;
    let balanceAfter = 0;

    if (targetUser) {
      const { nextUser, deductedChances: actualDeducted } =
        revokeRedPacketClaimOnUser(targetUser, claim);
      deductedChances = actualDeducted;
      const updatedTarget: UserProfile = {
        ...nextUser,
        updatedAt: nowIso,
      };
      upsertDirectoryUser(updatedTarget);
      if (user?.uid === updatedTarget.uid) {
        setUser(updatedTarget);
        if (user.isDemo) {
          writeStorage(LS_KEYS.DEMO_USER, updatedTarget);
        }
      }
      balanceAfter = claim.targetPackId
        ? getUsablePackChances(updatedTarget, claim.targetPackId).total
        : updatedTarget.drawChances;

      if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', updatedTarget.uid), {
            drawChances: updatedTarget.drawChances,
            packChances: updatedTarget.packChances || {},
            scopedPrizeCredits: updatedTarget.scopedPrizeCredits || [],
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore revoke user sync note:', err);
        }
      }
    }

    const actorName = user?.displayName || 'Studio Admin';
    setRedPacketClaims((prev) => {
      const next = prev.map((c) =>
        c.id === claimId
          ? {
              ...c,
              revoked: true,
              revokedReason: cleanReason,
              revokedAt: nowIso,
              revokedBy: actorName,
            }
          : c
      );
      writeStorage(LS_KEYS.RED_PACKET_CLAIMS, next);
      return next;
    });

    const campaign = redPackets.find((r) => r.id === claim.campaignId);
    const nextClaimedCount = campaign
      ? Math.max(0, (campaign.claimedCount ?? 0) - 1)
      : 0;
    if (campaign) {
      setRedPackets((prev) => {
        const next = prev.map((r) =>
          r.id === campaign.id
            ? { ...r, claimedCount: nextClaimedCount, updatedAt: nowIso }
            : r
        );
        writeStorage(LS_KEYS.RED_PACKETS, next);
        return next;
      });
    }

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'redPacketClaims', claimId), {
          revoked: true,
          revokedReason: cleanReason,
          revokedAt: nowIso,
          revokedBy: actorName,
        });
        if (campaign) {
          await updateDoc(doc(db, 'redPackets', campaign.id), {
            claimedCount: nextClaimedCount,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Firestore revoke claim sync note:', err);
      }
    }

    const targetPack = claim.targetPackId
      ? packs.find((p) => p.id === claim.targetPackId) || null
      : null;

    await appendLedgerEntry({
      type: 'RED_PACKET_REVOKE',
      uid: claim.uid,
      userName: claim.userName,
      userEmail: claim.userEmail || '',
      ...(targetPack ? { packId: targetPack.id, packName: targetPack.name } : {}),
      deltaChances: -deductedChances,
      balanceAfter,
      note: `Revoked Red Packet "${claim.campaignTitle}" (-${deductedChances}/${claim.chancesAwarded}) · Reason: ${cleanReason}`,
      actorName,
    });

    showToast(
      `已收回 ${claim.userName} 的红包机会 (-${deductedChances} 次)，理由：${cleanReason}`
    );
    return true;
  };

  // Load users directory in admin view when authenticated as Firebase admin
  useEffect(() => {
    if (!isAdmin || !firebaseUser || user?.isDemo) return;
    getDocs(collection(db, 'users'))
      .then((snap) => {
        if (!snap.empty) {
          const remoteUsers = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              drawChances: typeof raw.drawChances === 'number' ? raw.drawChances : 0,
              packChances:
                raw.packChances && typeof raw.packChances === 'object'
                  ? (raw.packChances as Record<string, number>)
                  : {},
              packDrawCounts:
                raw.packDrawCounts && typeof raw.packDrawCounts === 'object'
                  ? (raw.packDrawCounts as Record<string, number>)
                  : {},
              scopedPrizeCredits: Array.isArray(raw.scopedPrizeCredits)
                ? (raw.scopedPrizeCredits as ScopedPrizeCredit[])
                : [],
              milestoneDrawProgress:
                typeof raw.milestoneDrawProgress === 'number'
                  ? raw.milestoneDrawProgress
                  : 0,
              banned: Boolean(raw.banned),
              emailVerified: true,
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as UserProfile;
          });
          setUsersDirectory((prev) => {
            const map = new Map<string, UserProfile>();
            for (const u of prev) map.set(u.uid, u);
            for (const u of remoteUsers) map.set(u.uid, u);
            const merged = Array.from(map.values());
            writeStorage(LS_KEYS.USERS, merged);
            return merged;
          });
        }
      })
      .catch(() => undefined);
  }, [isAdmin, firebaseUser, user?.isDemo]);

  const createRiggedDrawRule = async (input: {
    uid: string;
    packId: string;
    prizeId: string;
    remainingUses?: number;
    note?: string;
  }) => {
    const targetUser = usersDirectory.find((u) => u.uid === input.uid);
    const targetPack = packs.find((p) => p.id === input.packId);
    const targetPrize = prizes.find(
      (p) => p.id === input.prizeId && p.packId === input.packId
    );
    if (!targetUser || !targetPack || !targetPrize) {
      showToast('Please select a valid Customer, Pack, and Prize.');
      return;
    }

    const id = `rig-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const nowIso = new Date().toISOString();
    const uses = Math.max(1, Math.min(100, Math.floor(input.remainingUses || 1)));
    const prizeName = targetPrize.name?.trim() || 'Collector Prize';
    const cleanNote = input.note?.trim().slice(0, 240) || undefined;

    const newRule: RiggedDrawRule = {
      id,
      uid: targetUser.uid,
      userName: targetUser.displayName,
      userEmail: targetUser.email,
      packId: targetPack.id,
      packName: targetPack.name,
      prizeId: targetPrize.id,
      prizeName,
      prizeImageUrl: targetPrize.imageUrl,
      remainingUses: uses,
      active: true,
      ...(cleanNote ? { note: cleanNote } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setRiggedDraws((prev) => {
      const next = [newRule, ...prev];
      writeStorage(LS_KEYS.RIGGED_DRAWS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(db, 'riggedDraws', id), {
          id,
          uid: newRule.uid,
          userName: newRule.userName,
          userEmail: newRule.userEmail,
          packId: newRule.packId,
          packName: newRule.packName,
          prizeId: newRule.prizeId,
          prizeName: newRule.prizeName,
          prizeImageUrl: newRule.prizeImageUrl,
          remainingUses: newRule.remainingUses,
          active: true,
          ...(cleanNote ? { note: cleanNote } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore riggedDraw create note:', err);
      }
    }

    showToast(
      `Rigged draw rule saved: ${targetUser.displayName} will draw "${prizeName}".`
    );
  };

  const toggleRiggedDrawRule = async (ruleId: string) => {
    const existing = riggedDraws.find((r) => r.id === ruleId);
    if (!existing) return;
    const nextActive = !existing.active;
    const nowIso = new Date().toISOString();

    setRiggedDraws((prev) => {
      const next = prev.map((r) =>
        r.id === ruleId ? { ...r, active: nextActive, updatedAt: nowIso } : r
      );
      writeStorage(LS_KEYS.RIGGED_DRAWS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'riggedDraws', ruleId), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
  };

  const deleteRiggedDrawRule = async (ruleId: string) => {
    setRiggedDraws((prev) => {
      const next = prev.filter((r) => r.id !== ruleId);
      writeStorage(LS_KEYS.RIGGED_DRAWS, next);
      return next;
    });

    if (firebaseUser && !user?.isDemo && firebaseUser.emailVerified) {
      try {
        await deleteDoc(doc(db, 'riggedDraws', ruleId));
      } catch {
        // local updated
      }
    }
    showToast('Rigged draw rule removed.');
  };

  const value: StoreContextValue = {
    activeView,
    setActiveView,
    selectedPackId,
    setSelectedPackId,
    packs,
    prizes,
    banners,
    ledger,
    warehouseItems,
    redPackets,
    redPacketClaims,
    riggedDraws,
    redPacketModalOpen,
    activeRedPacketId,
    openRedPacketModal,
    closeRedPacketModal,
    bannerModalOpen,
    activeBannerId,
    dismissedBannerIds,
    openBannerModal,
    closeBannerModal,
    user,
    firebaseUser,
    authReady,
    isAdmin,
    muted,
    setMuted,
    authModalOpen,
    setAuthModalOpen,
    selectedPrizeDetail,
    setSelectedPrizeDetail,
    openingTarget,
    drawPack,
    closePackAnimation,
    legalModal,
    setLegalModal,
    dailyCheckInModalOpen,
    setDailyCheckInModalOpen,
    freePackModalOpen,
    setFreePackModalOpen,
    tourOpen,
    setTourOpen,
    builderModalOpen,
    setBuilderModalOpen,
    homeBlocks,
    updateHomeBlocks,
    resetHomeBlocks,
    freePackConfig,
    updateFreePackConfig,
    dailyCheckInConfig,
    updateDailyCheckInConfig,
    drawMilestoneConfig,
    updateDrawMilestoneConfig,
    pageOverrides,
    updatePageOverrides,
    resetPageOverrides,
    cloudConnectionIssue,
    retryCloudConnection,
    usersDirectory,
    toastMessage,
    showToast,
    loginWithGoogle,
    loginWithEmail,
    signUpWithEmail,
    sendResetPassword,
    resendVerificationEmail,
    loginAsDemoUser,
    logout,
    updateUserProfile,
    claimDailyCheckIn,
    claimWelcomeFreePack,
    claimRedPacket,
    revokeRedPacketClaim,
    createRedPacket,
    updateRedPacket,
    toggleRedPacketActive,
    deleteRedPacket,
    createRiggedDrawRule,
    toggleRiggedDrawRule,
    deleteRiggedDrawRule,
    requestWarehouseShipping,
    requestWarehouseCode,
    fulfillWarehouseShipping,
    fulfillWarehouseCode,
    createPack,
    updatePack,
    togglePackActive,
    deletePack,
    createPrize,
    updatePrize,
    batchUpdatePrizeDropRates,
    deletePrize,
    createBanner,
    toggleBannerActive,
    deleteBanner,
    grantDrawChances,
    adminUpdateUserProfile,
    adminTriggerUserCheckIn,
    toggleBanUser,
    toggleUserRole,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
