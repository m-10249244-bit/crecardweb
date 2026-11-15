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
} from '../lib/firebase';
import {
  SEED_BANNERS,
  SEED_LEDGER,
  SEED_PACKS,
  SEED_PRIZES,
  SEED_USERS,
  SEED_WAREHOUSE,
} from '../data/seedCatalog';
import {
  canUserDraw,
  pickPackPrize,
  validateShippingInput,
  type ShippingInput,
} from '../utils/drawLogic';
import type {
  Banner,
  FinishStyle,
  LedgerEntry,
  Pack,
  PackPrize,
  PageView,
  PrizeFulfillmentType,
  UserProfile,
  WarehouseItem,
} from '../types/cre';

const LS_KEYS = {
  PACKS: 'cre_card_packs_v2',
  PRIZES: 'cre_card_prizes_v2',
  BANNERS: 'cre_card_banners_v2',
  LEDGER: 'cre_card_ledger_v2',
  WAREHOUSE: 'cre_card_warehouse_v1',
  USERS: 'cre_card_users_v2',
  DEMO_USER: 'cre_card_demo_user_v2',
  MUTED: 'cre_card_muted_v2',
};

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
  updateUserProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'soundEnabled'>>) => Promise<void>;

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
      dropRate?: number;
      fulfillmentType?: PrizeFulfillmentType;
    }
  ) => Promise<PackPrize>;
  updatePrize: (prizeId: string, patch: Partial<PackPrize>) => Promise<void>;
  deletePrize: (prizeId: string) => Promise<void>;
  createBanner: (bannerInput: Omit<Banner, 'id' | 'createdAt'>) => Promise<void>;
  toggleBannerActive: (bannerId: string) => Promise<void>;
  deleteBanner: (bannerId: string) => Promise<void>;
  grantDrawChances: (uid: string, delta: number, note?: string) => Promise<void>;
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
  const [banners, setBanners] = useState<Banner[]>(() =>
    readStorage(LS_KEYS.BANNERS, SEED_BANNERS)
  );
  const [ledger, setLedger] = useState<LedgerEntry[]>(() =>
    readStorage(LS_KEYS.LEDGER, SEED_LEDGER)
  );
  const [warehouseItems, setWarehouseItems] = useState<WarehouseItem[]>(() =>
    readStorage(LS_KEYS.WAREHOUSE, SEED_WAREHOUSE)
  );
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
          soundEnabled: !muted,
          role: isBootstrappedAdmin ? 'admin' : existingLocal?.role || 'collector',
          drawChances: existingLocal?.drawChances ?? 0,
          banned: existingLocal?.banned ?? false,
          banReason: existingLocal?.banReason,
          emailVerified: fbUser.emailVerified,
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

  const isAdmin = useMemo(() => {
    if (!user) return false;
    return (
      user.role === 'admin' ||
      (user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        user.emailVerified)
    );
  }, [user]);

  // Listen to own user document in Firestore for live drawChances / ban updates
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
                  role: raw.role || prev.role,
                  drawChances:
                    typeof raw.drawChances === 'number'
                      ? raw.drawChances
                      : prev.drawChances,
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
          const remote = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: raw.id || d.id,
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

    return () => {
      unsubPacks();
      unsubPrizes();
      unsubBanners();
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

    const chosenPrize = pickPackPrize(packPrizes);
    if (!chosenPrize) {
      showToast('No prize images uploaded for this pack yet.');
      return false;
    }

    const nextChances = Math.max(0, user.drawChances - 1);
    const nowIso = new Date().toISOString();
    const updatedUser: UserProfile = {
      ...user,
      drawChances: nextChances,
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
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore drawChances decrement note:', err);
      }
    }

    // Store drawn prize into User Warehouse
    const whId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const itemFulfillment: PrizeFulfillmentType =
      chosenPrize.fulfillmentType ?? 'both';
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
      balanceAfter: nextChances,
      note: `Drew 1 prize from ${pack.name} (stored in Warehouse)`,
      actorName: user.displayName,
    });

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
    if (item.fulfillmentType === 'code') {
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
    if (item.fulfillmentType === 'shipping') {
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
    patch: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'soundEnabled'>>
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
        await updateDoc(doc(db, path), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
    showToast('Profile settings saved.');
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
      dropRate?: number;
      fulfillmentType?: PrizeFulfillmentType;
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

    const newPrize: PackPrize = {
      id,
      packId,
      imageUrl,
      finishStyle,
      fulfillmentType,
      ...(hasDropRate ? { dropRate: Math.min(100, Math.max(0, options!.dropRate!)) } : {}),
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
          imageUrl,
          finishStyle,
          fulfillmentType,
          ...(hasDropRate ? { dropRate: newPrize.dropRate } : {}),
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
          } else if (v !== undefined) {
            cleanPatch[k] = v;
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
    const newBanner: Banner = {
      ...bannerInput,
      id,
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
          ...bannerInput,
          id,
          createdAt: serverTimestamp(),
        });
      } catch {
        // local updated
      }
    }
    showToast('Homepage banner published.');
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

  const grantDrawChances = async (uid: string, delta: number, note?: string) => {
    const target = usersDirectory.find((u) => u.uid === uid);
    if (!target || delta === 0) return;

    const nextBalance = Math.max(0, (target.drawChances ?? 0) + delta);
    const actualDelta = nextBalance - (target.drawChances ?? 0);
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
      note:
        note?.trim() ||
        (actualDelta > 0
          ? `Admin added ${actualDelta} draw chance${actualDelta === 1 ? '' : 's'}`
          : `Admin adjusted draw chances by ${actualDelta}`),
      actorName: user?.displayName || 'Studio Admin',
    });

    showToast(
      `Updated ${target.displayName}'s draw chances (${nextBalance} left).`
    );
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
    deletePrize,
    createBanner,
    toggleBannerActive,
    deleteBanner,
    grantDrawChances,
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
