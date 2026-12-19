import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Blocks,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Gift,
  ImagePlus,
  KeyRound,
  Layers,
  Megaphone,
  PackageOpen,
  Pencil,
  Percent,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Ticket,
  Trash2,
  Truck,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { RED_PACKET_IMAGE } from '../data/seedCatalog';
import type {
  LedgerEntryType,
  Pack,
  PackPrize,
  PrizeFulfillmentType,
  PrizeTier,
  RedPacketCampaign,
} from '../types/cre';
import {
  computeInversePriceDropRates,
  formatPackCountdown,
  formatPrizePrice,
  formatPrizeProbability,
  getActualPrizeProbabilities,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  getPrizeTierBadgeClass,
  getWarehouseStatusLabel,
  isDropRateTotalValid,
  normalizePrizeTier,
  normalizeRedPacketRange,
  PRIZE_TIERS,
} from '../utils/drawLogic';
import { processImageFileUpload } from '../utils/imageUpload';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';
import { SearchableUserPicker } from './SearchableUserPicker';
import { StackBlocksBuilder } from './StackBlocksBuilder';

type AdminTab =
  | 'packs'
  | 'prizes'
  | 'redpackets'
  | 'users'
  | 'banners'
  | 'builder';
type PrizesSubTab = 'list' | 'rigging';
type LedgerFilter = 'ALL' | LedgerEntryType;
type UsersHubMode = 'ALL' | 'UNHANDLED' | 'HISTORY';
type UserCardSubTab = 'profile' | 'warehouse' | 'history';

const ADMIN_TAB_LABELS: Record<AdminTab, string> = {
  packs: 'Packs & Deadlines',
  prizes: 'Pack Prizes & Rigging',
  redpackets: 'Red Packets & Free Pack',
  users: 'Users, Requests & History',
  banners: 'Popup Banners',
  builder: 'Visual Page Builder',
};

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminDashboard() {
  const {
    isAdmin,
    packs,
    prizes,
    banners,
    ledger,
    warehouseItems,
    redPackets,
    redPacketClaims,
    riggedDraws,
    freePackConfig,
    dailyCheckInConfig,
    drawMilestoneConfig,
    usersDirectory,
    setActiveView,
    openRedPacketModal,
    openBannerModal,
    updateFreePackConfig,
    updateDailyCheckInConfig,
    updateDrawMilestoneConfig,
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
    createRedPacket,
    updateRedPacket,
    toggleRedPacketActive,
    deleteRedPacket,
    revokeRedPacketClaim,
    createRiggedDrawRule,
    toggleRiggedDrawRule,
    deleteRiggedDrawRule,
    grantDrawChances,
    adminUpdateUserProfile,
    adminTriggerUserCheckIn,
    toggleBanUser,
    toggleUserRole,
    fulfillWarehouseShipping,
    fulfillWarehouseCode,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('packs');
  const [prizesSubTab, setPrizesSubTab] = useState<PrizesSubTab>('list');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Pack form state
  const [packName, setPackName] = useState('');
  const [packSeries, setPackSeries] = useState('');
  const [packDesc, setPackDesc] = useState('');
  const [packEndsAtLocal, setPackEndsAtLocal] = useState('');
  const [packFulfillment, setPackFulfillment] = useState<PrizeFulfillmentType>('shipping');
  const [packIsActive, setPackIsActive] = useState(true);
  const [packImage, setPackImage] = useState('');
  const [packDeadlineDrafts, setPackDeadlineDrafts] = useState<Record<string, string>>({});

  // Edit Pack modal state
  const [editingPack, setEditingPack] = useState<Pack | null>(null);
  const [editPackName, setEditPackName] = useState('');
  const [editPackSeries, setEditPackSeries] = useState('');
  const [editPackDesc, setEditPackDesc] = useState('');
  const [editPackEndsAtLocal, setEditPackEndsAtLocal] = useState('');
  const [editPackFulfillment, setEditPackFulfillment] = useState<PrizeFulfillmentType>('shipping');
  const [editPackIsActive, setEditPackIsActive] = useState(true);
  const [editPackImage, setEditPackImage] = useState('');
  const [editPackPityEnabled, setEditPackPityEnabled] = useState(false);
  const [editPackPityThreshold, setEditPackPityThreshold] = useState('10');
  const [editPackShowPityNotice, setEditPackShowPityNotice] = useState(true);
  const [editPackPityPrizeIds, setEditPackPityPrizeIds] = useState<string[]>([]);

  // Prize 2-step folder manager state (null = show pack selector cards)
  const [prizeFolderPackId, setPrizeFolderPackId] = useState<string | null>(null);
  const [prizeNameInput, setPrizeNameInput] = useState('');
  const [prizePriceInput, setPrizePriceInput] = useState('');
  const [prizeTier, setPrizeTier] = useState<PrizeTier>('V1');
  const [prizeDropRateInput, setPrizeDropRateInput] = useState('');
  const [prizeFulfillment, setPrizeFulfillment] = useState<PrizeFulfillmentType>('both');
  const [prizeUndrawable, setPrizeUndrawable] = useState(false);
  const [prizeDesignatedWinnerUid, setPrizeDesignatedWinnerUid] = useState('');
  const [stagedPrizeImages, setStagedPrizeImages] = useState<string[]>([]);
  const [prizeImageUrlInput, setPrizeImageUrlInput] = useState('');
  const [processingPrizes, setProcessingPrizes] = useState(false);

  // 100% Draw Chance % Distribution Drafts per Pack Folder
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [savingRates, setSavingRates] = useState(false);

  // Edit Prize modal state
  const [editingPrize, setEditingPrize] = useState<PackPrize | null>(null);
  const [editPrizePackId, setEditPrizePackId] = useState('');
  const [editPrizeName, setEditPrizeName] = useState('');
  const [editPrizePrice, setEditPrizePrice] = useState('');
  const [editPrizeTier, setEditPrizeTier] = useState<PrizeTier>('V1');
  const [editPrizeImage, setEditPrizeImage] = useState('');
  const [editPrizeDropRate, setEditPrizeDropRate] = useState('');
  const [editPrizeFulfillment, setEditPrizeFulfillment] = useState<PrizeFulfillmentType>('both');
  const [editPrizeUndrawable, setEditPrizeUndrawable] = useState(false);
  const [editPrizeDesignatedWinnerUid, setEditPrizeDesignatedWinnerUid] = useState('');

  // Draw Rigging (inside Pack Prizes) state
  const [rigUserUid, setRigUserUid] = useState('');
  const [rigPrizeId, setRigPrizeId] = useState('');
  const [rigUses, setRigUses] = useState('1');
  const [rigNote, setRigNote] = useState('');

  // Merged Users + Warehouse Requests + History Hub state
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [usersViewMode, setUsersViewMode] = useState<UsersHubMode>('ALL');
  const [userSubTabMap, setUserSubTabMap] = useState<Record<string, UserCardSubTab>>({});
  const [chanceAmountMap, setChanceAmountMap] = useState<Record<string, string>>({});
  const [chanceNoteMap, setChanceNoteMap] = useState<Record<string, string>>({});
  const [chanceReasonErrorMap, setChanceReasonErrorMap] = useState<Record<string, string>>({});
  const [editNameMap, setEditNameMap] = useState<Record<string, string>>({});
  const [editAvatarMap, setEditAvatarMap] = useState<Record<string, string>>({});
  const [editPasswordMap, setEditPasswordMap] = useState<Record<string, string>>({});
  const [banReasonMap, setBanReasonMap] = useState<Record<string, string>>({});
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('ALL');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});

  // Image-Only Popup Banner form state
  const [bannerImage, setBannerImage] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerTargetView, setBannerTargetView] = useState<'packs' | 'home'>('packs');

  // Red Packet form state
  const [rpTitle, setRpTitle] = useState('');
  const [rpSubtitle, setRpSubtitle] = useState('');
  const [rpMinChances, setRpMinChances] = useState('1');
  const [rpMaxChances, setRpMaxChances] = useState('5');
  const [rpMaxClaimsPerUser, setRpMaxClaimsPerUser] = useState('1');
  const [rpTotalStock, setRpTotalStock] = useState('');
  const [rpEndsAtLocal, setRpEndsAtLocal] = useState('');
  const [rpIsActive, setRpIsActive] = useState(true);
  const [rpImage, setRpImage] = useState(RED_PACKET_IMAGE);
  const [rpTargetPackId, setRpTargetPackId] = useState('');
  const [rpTargetPrizeIds, setRpTargetPrizeIds] = useState<string[]>([]);
  const [revokeReasonMap, setRevokeReasonMap] = useState<Record<string, string>>({});
  const [revokeErrorMap, setRevokeErrorMap] = useState<Record<string, string>>({});

  // Draw Milestone Bonus local form state
  const [milestoneEnabled, setMilestoneEnabled] = useState(drawMilestoneConfig.enabled);
  const [milestoneDrawsRequired, setMilestoneDrawsRequired] = useState(
    String(drawMilestoneConfig.drawsRequired || 10)
  );
  const [milestoneBonusChances, setMilestoneBonusChances] = useState(
    String(drawMilestoneConfig.bonusChances || 1)
  );
  const [milestoneTargetPackId, setMilestoneTargetPackId] = useState(
    drawMilestoneConfig.targetPackId ?? ''
  );

  // Edit Red Packet modal state
  const [editingRedPacket, setEditingRedPacket] = useState<RedPacketCampaign | null>(null);
  const [editRpTitle, setEditRpTitle] = useState('');
  const [editRpSubtitle, setEditRpSubtitle] = useState('');
  const [editRpMinChances, setEditRpMinChances] = useState('1');
  const [editRpMaxChances, setEditRpMaxChances] = useState('5');
  const [editRpMaxClaimsPerUser, setEditRpMaxClaimsPerUser] = useState('1');
  const [editRpTotalStock, setEditRpTotalStock] = useState('');
  const [editRpEndsAtLocal, setEditRpEndsAtLocal] = useState('');
  const [editRpIsActive, setEditRpIsActive] = useState(true);
  const [editRpImage, setEditRpImage] = useState(RED_PACKET_IMAGE);
  const [editRpTargetPackId, setEditRpTargetPackId] = useState('');
  const [editRpTargetPrizeIds, setEditRpTargetPrizeIds] = useState<string[]>([]);

  useEffect(() => {
    setMilestoneEnabled(drawMilestoneConfig.enabled);
    setMilestoneDrawsRequired(String(drawMilestoneConfig.drawsRequired || 10));
    setMilestoneBonusChances(String(drawMilestoneConfig.bonusChances || 1));
    setMilestoneTargetPackId(drawMilestoneConfig.targetPackId ?? '');
  }, [drawMilestoneConfig]);

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'ALL') return ledger;
    return ledger.filter((entry) => entry.type === ledgerFilter);
  }, [ledger, ledgerFilter]);

  const totalDrawsCount = useMemo(
    () => ledger.filter((l) => l.type === 'PACK_DRAW').length,
    [ledger]
  );

  const pendingWarehouseItems = useMemo(
    () =>
      warehouseItems.filter(
        (w) => w.status === 'shipping_requested' || w.status === 'code_requested'
      ),
    [warehouseItems]
  );

  const pendingWarehouseCount = pendingWarehouseItems.length;

  const activeRiggedCount = useMemo(
    () => riggedDraws.filter((r) => r.active && r.remainingUses > 0).length,
    [riggedDraws]
  );

  const filteredUsersDirectory = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return usersDirectory.filter((u) => {
      if (q) {
        const matches =
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (usersViewMode === 'UNHANDLED') {
        return pendingWarehouseItems.some((w) => w.uid === u.uid);
      }
      return true;
    });
  }, [usersDirectory, userSearchQuery, usersViewMode, pendingWarehouseItems]);

  const activeFolderPack = useMemo(
    () => packs.find((p) => p.id === prizeFolderPackId) ?? null,
    [packs, prizeFolderPackId]
  );

  const selectedPackPrizes = useMemo(
    () => (prizeFolderPackId ? prizes.filter((p) => p.packId === prizeFolderPackId) : []),
    [prizes, prizeFolderPackId]
  );

  const selectedPackRiggedRules = useMemo(
    () =>
      prizeFolderPackId
        ? riggedDraws.filter((r) => r.packId === prizeFolderPackId)
        : riggedDraws,
    [riggedDraws, prizeFolderPackId]
  );

  const selectedPackProbabilities = useMemo(
    () => getPrizeNormalizedProbabilities(selectedPackPrizes),
    [selectedPackPrizes]
  );

  const selectedPackActualProbabilities = useMemo(
    () => getActualPrizeProbabilities(selectedPackPrizes),
    [selectedPackPrizes]
  );

  const effectiveRigPrizeId =
    selectedPackPrizes.some((p) => p.id === rigPrizeId)
      ? rigPrizeId
      : selectedPackPrizes[0]?.id || '';
  const effectiveRigUserUid =
    usersDirectory.some((u) => u.uid === rigUserUid)
      ? rigUserUid
      : usersDirectory.find((u) => u.role === 'collector')?.uid ||
        usersDirectory[0]?.uid ||
        '';

  const configuredRateSum = useMemo(
    () =>
      selectedPackPrizes.reduce((acc, p) => {
        if (typeof p.dropRate === 'number' && Number.isFinite(p.dropRate) && p.dropRate > 0) {
          return acc + p.dropRate;
        }
        return acc;
      }, 0),
    [selectedPackPrizes]
  );

  useEffect(() => {
    if (!prizeFolderPackId) {
      setRateDrafts({});
      return;
    }
    const next: Record<string, string> = {};
    for (const prize of selectedPackPrizes) {
      const val =
        typeof prize.dropRate === 'number' && Number.isFinite(prize.dropRate)
          ? prize.dropRate
          : selectedPackProbabilities.get(prize.id) ?? 0;
      next[prize.id] = val.toFixed(1).replace(/\.0$/, '');
    }
    setRateDrafts(next);
  }, [prizeFolderPackId, selectedPackPrizes, selectedPackProbabilities]);

  const draftRateEntries = useMemo(
    () =>
      selectedPackPrizes.map((p) => {
        const raw = rateDrafts[p.id] ?? '';
        const parsed = Number.parseFloat(raw);
        return {
          prizeId: p.id,
          dropRate: Number.isFinite(parsed) ? Math.max(0, parsed) : 0,
        };
      }),
    [selectedPackPrizes, rateDrafts]
  );

  const draftRateSum = useMemo(
    () => draftRateEntries.reduce((sum, item) => sum + item.dropRate, 0),
    [draftRateEntries]
  );

  const isDraftRatesTotal100 = useMemo(
    () =>
      selectedPackPrizes.length > 0 &&
      isDropRateTotalValid(
        draftRateEntries.map((item) => item.dropRate),
        0.05
      ),
    [selectedPackPrizes.length, draftRateEntries]
  );

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Shield className="w-12 h-12 mx-auto text-[#141418]" />
        <h1 className="text-3xl text-[#141418]">Admin Access Required</h1>
        <p className="text-sm text-[#141418]/75">
          Sign in with an administrator account to manage packs, upload prize
          artworks, grant draw chances, ban users, and view the ledger.
        </p>
        <button
          type="button"
          onClick={() => setActiveView('profile')}
          className="px-5 py-2.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm cursor-pointer"
        >
          Back to Profile
        </button>
      </div>
    );
  }

  const handlePackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processImageFileUpload(file, 640, 0.82);
      setPackImage(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleCreatePack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packName.trim() || !packSeries.trim() || !packImage) {
      setUploadError('Please enter Pack Name, Series, and upload a pack image file.');
      return;
    }
    setUploadError(null);
    const endsAtIso = packEndsAtLocal
      ? new Date(packEndsAtLocal).toISOString()
      : null;

    await createPack({
      name: packName.trim(),
      series: packSeries.trim(),
      description: packDesc.trim() || 'CRE CARD collectible booster pack.',
      imageUrl: packImage,
      accentTheme: 'baby-blue',
      fulfillmentType: packFulfillment,
      isActive: packIsActive,
      endsAt: endsAtIso,
    });
    setPackName('');
    setPackSeries('');
    setPackDesc('');
    setPackEndsAtLocal('');
    setPackFulfillment('shipping');
    setPackImage('');
  };

  const openEditPackModal = (pack: Pack) => {
    setEditingPack(pack);
    setEditPackName(pack.name);
    setEditPackSeries(pack.series);
    setEditPackDesc(pack.description || '');
    setEditPackEndsAtLocal(toDatetimeLocalValue(pack.endsAt));
    setEditPackFulfillment(pack.fulfillmentType ?? 'both');
    setEditPackIsActive(pack.isActive);
    setEditPackImage(pack.imageUrl);
    setEditPackPityEnabled(Boolean(pack.pityEnabled));
    setEditPackPityThreshold(String(pack.pityThreshold || 10));
    setEditPackShowPityNotice(pack.showPityNotice ?? true);
    setEditPackPityPrizeIds(Array.isArray(pack.pityPrizeIds) ? pack.pityPrizeIds : []);
    setUploadError(null);
  };

  const handleEditPackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFileUpload(file, 640, 0.82);
      setEditPackImage(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSavePackEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPack) return;
    if (!editPackName.trim() || !editPackSeries.trim() || !editPackImage.trim()) {
      showToast('Pack Name, Series, and Cover Image are required.');
      return;
    }
    const nextEndsAt = editPackEndsAtLocal
      ? new Date(editPackEndsAtLocal).toISOString()
      : null;
    const parsedThreshold = Number.parseInt(editPackPityThreshold, 10);
    const safeThreshold =
      Number.isFinite(parsedThreshold) && parsedThreshold >= 1
        ? Math.min(500, parsedThreshold)
        : 10;

    await updatePack(editingPack.id, {
      name: editPackName.trim(),
      series: editPackSeries.trim(),
      description: editPackDesc.trim() || 'CRE CARD collectible booster pack.',
      imageUrl: editPackImage.trim(),
      fulfillmentType: editPackFulfillment,
      isActive: editPackIsActive,
      endsAt: nextEndsAt,
      pityEnabled: editPackPityEnabled,
      pityThreshold: safeThreshold,
      showPityNotice: editPackShowPityNotice,
      pityPrizeIds: editPackPityPrizeIds,
    });
    setEditingPack(null);
  };

  const handleSavePackDeadline = async (packId: string, rawLocalValue: string) => {
    const nextIso = rawLocalValue ? new Date(rawLocalValue).toISOString() : null;
    await updatePack(packId, { endsAt: nextIso });
  };

  const handleStagePrizeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadError(null);
    setProcessingPrizes(true);
    try {
      const processed: string[] = [];
      for (const file of files) {
        const dataUrl = await processImageFileUpload(file, 640, 0.82);
        processed.push(dataUrl);
      }
      setStagedPrizeImages((prev) => [...prev, ...processed]);
      e.target.value = '';
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Prize image upload failed.');
    } finally {
      setProcessingPrizes(false);
    }
  };

  const handleAddUrlToStaged = () => {
    const trimmed = prizeImageUrlInput.trim();
    if (!trimmed) return;
    setUploadError(null);
    setStagedPrizeImages((prev) => [...prev, trimmed]);
    setPrizeImageUrlInput('');
  };

  const handleCommitPrizes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prizeFolderPackId) {
      setUploadError('Please select a pack first.');
      return;
    }

    const imagesToAdd = [...stagedPrizeImages];
    if (prizeImageUrlInput.trim()) {
      imagesToAdd.push(prizeImageUrlInput.trim());
    }

    if (imagesToAdd.length === 0) {
      setUploadError(
        'Please select at least one prize image file (or paste an image URL) first.'
      );
      return;
    }

    let parsedDropRate: number | undefined;
    if (prizeDropRateInput.trim() !== '') {
      const num = Number.parseFloat(prizeDropRateInput);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        setUploadError('Draw chance % must be a number between 0 and 100.');
        return;
      }
      const existingPackPrizes = prizes.filter((p) => p.packId === prizeFolderPackId);
      const projectedRates = [
        ...existingPackPrizes.map((p) => p.dropRate ?? 0),
        ...imagesToAdd.map(() => num),
      ];
      if (!isDropRateTotalValid(projectedRates, 0.05)) {
        setUploadError(
          `总几率必须等于 100% 才能保存（添加后总计 ${projectedRates
            .reduce((s, r) => s + r, 0)
            .toFixed(1)}%）。请留空后在右侧「100% 奖池几率分配」面板中按价格自动分配并保存。`
        );
        return;
      }
      parsedDropRate = num;
    }

    setUploadError(null);
    setProcessingPrizes(true);
    try {
      for (const imgUrl of imagesToAdd) {
        await createPrize(prizeFolderPackId, imgUrl, 'pastel-foil', false, {
          name: prizeNameInput.trim() || undefined,
          price: prizePriceInput.trim() || undefined,
          tier: prizeTier,
          dropRate: parsedDropRate,
          fulfillmentType: prizeFulfillment,
          undrawable: prizeUndrawable,
          designatedWinnerUid: prizeDesignatedWinnerUid || null,
        });
      }
      setStagedPrizeImages([]);
      setPrizeImageUrlInput('');
      setPrizeNameInput('');
      setPrizePriceInput('');
      setPrizeDropRateInput('');
      setPrizeUndrawable(false);
      setPrizeDesignatedWinnerUid('');
      showToast(
        `Added ${imagesToAdd.length} prize${imagesToAdd.length === 1 ? '' : 's'} to pack!`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to add prizes.');
    } finally {
      setProcessingPrizes(false);
    }
  };

  const handleAutoInverseRates = () => {
    if (selectedPackPrizes.length === 0) return;
    const computed = computeInversePriceDropRates(selectedPackPrizes);
    const next: Record<string, string> = {};
    for (const prize of selectedPackPrizes) {
      const rate = computed.get(prize.id) ?? 0;
      next[prize.id] = rate.toFixed(1).replace(/\.0$/, '');
    }
    setRateDrafts(next);
    showToast('已按价格自动计算几率（价格越高几率越低，总计 100%），请点击保存！');
  };

  const handleSaveBatchRates = async () => {
    if (!isDraftRatesTotal100) {
      showToast(
        `总几率必须等于 100%（当前 ${draftRateSum.toFixed(1)}%），无法保存！`
      );
      return;
    }
    setSavingRates(true);
    try {
      await batchUpdatePrizeDropRates(draftRateEntries);
    } finally {
      setSavingRates(false);
    }
  };

  const openEditPrizeModal = (prize: PackPrize) => {
    setEditingPrize(prize);
    setEditPrizePackId(prize.packId);
    setEditPrizeName(prize.name ?? '');
    setEditPrizePrice(prize.price ?? '');
    setEditPrizeTier(normalizePrizeTier(prize.tier));
    setEditPrizeImage(prize.imageUrl);
    setEditPrizeDropRate(
      typeof prize.dropRate === 'number' ? String(prize.dropRate) : ''
    );
    setEditPrizeFulfillment(prize.fulfillmentType ?? 'both');
    setEditPrizeUndrawable(Boolean(prize.undrawable));
    setEditPrizeDesignatedWinnerUid(prize.designatedWinnerUid ?? '');
    setUploadError(null);
  };

  const handleEditPrizeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFileUpload(file, 640, 0.82);
      setEditPrizeImage(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Prize upload failed.');
    }
  };

  const handleSavePrizeEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPrize) return;
    if (!editPrizeImage.trim() || !editPrizePackId) {
      showToast('Prize image and target pack are required.');
      return;
    }

    let parsedRate: number | undefined;
    if (editPrizeDropRate.trim() !== '') {
      const num = Number.parseFloat(editPrizeDropRate);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        showToast('Draw chance % must be between 0 and 100.');
        return;
      }
      const targetPackPrizes = prizes.filter(
        (p) => p.packId === editPrizePackId && p.id !== editingPrize.id
      );
      const projectedRates = [
        ...targetPackPrizes.map((p) => p.dropRate ?? 0),
        num,
      ];
      if (!isDropRateTotalValid(projectedRates, 0.05)) {
        showToast(
          `总几率必须等于 100%（当前将变为 ${projectedRates
            .reduce((s, r) => s + r, 0)
            .toFixed(1)}%），请先在「100% 奖池几率分配」面板调整！`
        );
        return;
      }
      parsedRate = num;
    }

    await updatePrize(editingPrize.id, {
      packId: editPrizePackId,
      name: editPrizeName.trim(),
      price: editPrizePrice.trim(),
      tier: editPrizeTier,
      imageUrl: editPrizeImage.trim(),
      dropRate: parsedRate,
      fulfillmentType: editPrizeFulfillment,
      undrawable: editPrizeUndrawable,
      designatedWinnerUid: editPrizeDesignatedWinnerUid || null,
    });
    setEditingPrize(null);
  };

  const handleCreateRiggedRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prizeFolderPackId || !effectiveRigUserUid || !effectiveRigPrizeId) {
      showToast('Please select Customer and Prize.');
      return;
    }
    const parsedUses = Number.parseInt(rigUses, 10);
    if (Number.isNaN(parsedUses) || parsedUses < 1) {
      showToast('Remaining uses must be at least 1.');
      return;
    }
    await createRiggedDrawRule({
      uid: effectiveRigUserUid,
      packId: prizeFolderPackId,
      prizeId: effectiveRigPrizeId,
      remainingUses: parsedUses,
      note: rigNote,
    });
    setRigNote('');
    setRigUses('1');
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processImageFileUpload(file, 960, 0.85);
      setBannerImage(dataUrl);
      e.target.value = '';
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Banner upload failed.');
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerImage.trim()) {
      showToast('请上传 Banner 活动图片或输入图片链接！');
      return;
    }
    await createBanner({
      imageUrl: bannerImage.trim(),
      title: bannerTitle.trim() || undefined,
      targetView: bannerTargetView,
      active: true,
    });
    setBannerImage('');
    setBannerTitle('');
  };

  const handleUserAvatarFileChange = async (
    uid: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processImageFileUpload(file, 360, 0.85);
      setEditAvatarMap((prev) => ({ ...prev, [uid]: dataUrl }));
      e.target.value = '';
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  const handleAdminAdjustChances = async (uid: string, delta: number) => {
    const note = (chanceNoteMap[uid] ?? '').trim();
    if (!note) {
      setChanceReasonErrorMap((prev) => ({
        ...prev,
        [uid]: '请先填写添加或扣除原因！',
      }));
      showToast('请输入添加或扣除抽奖次数的理由！');
      return;
    }
    setChanceReasonErrorMap((prev) => ({ ...prev, [uid]: '' }));
    const ok = await grantDrawChances(uid, delta, note);
    if (ok) {
      setChanceNoteMap((prev) => ({ ...prev, [uid]: '' }));
    }
  };

  const handleRpFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processImageFileUpload(file, 640, 0.85);
      setter(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Red packet image upload failed.');
    }
  };

  const handleCreateRedPacket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rpTitle.trim()) {
      setUploadError('Please enter a Red Packet event title.');
      return;
    }
    const parsedMin = Number.parseInt(rpMinChances, 10);
    const parsedMax = Number.parseInt(rpMaxChances, 10);
    const parsedPerUser = Number.parseInt(rpMaxClaimsPerUser, 10);
    if (
      Number.isNaN(parsedMin) ||
      Number.isNaN(parsedMax) ||
      parsedMin < 1 ||
      parsedMax < 1
    ) {
      setUploadError('Min and Max draw chances must be at least 1.');
      return;
    }
    if (Number.isNaN(parsedPerUser) || parsedPerUser < 1) {
      setUploadError('Max claims per user must be at least 1.');
      return;
    }
    const parsedStock = rpTotalStock.trim()
      ? Number.parseInt(rpTotalStock, 10)
      : null;
    if (parsedStock !== null && (Number.isNaN(parsedStock) || parsedStock < 1)) {
      setUploadError('Total stock must be empty (unlimited) or at least 1.');
      return;
    }

    setUploadError(null);
    const { min, max } = normalizeRedPacketRange(parsedMin, parsedMax);
    const endsAtIso = rpEndsAtLocal ? new Date(rpEndsAtLocal).toISOString() : null;

    await createRedPacket({
      title: rpTitle.trim(),
      subtitle: rpSubtitle.trim() || undefined,
      imageUrl: rpImage.trim() || RED_PACKET_IMAGE,
      minChances: min,
      maxChances: max,
      maxClaimsPerUser: parsedPerUser,
      totalStock: parsedStock,
      isActive: rpIsActive,
      endsAt: endsAtIso,
      targetPackId: rpTargetPackId || null,
      targetPrizeIds: rpTargetPrizeIds.length > 0 ? rpTargetPrizeIds : undefined,
    });
    setRpTitle('');
    setRpSubtitle('');
    setRpMinChances('1');
    setRpMaxChances('5');
    setRpMaxClaimsPerUser('1');
    setRpTotalStock('');
    setRpEndsAtLocal('');
    setRpTargetPackId('');
    setRpTargetPrizeIds([]);
    setRpImage(RED_PACKET_IMAGE);
  };

  const handleRevokeRedPacketClaim = async (claimId: string) => {
    const reason = (revokeReasonMap[claimId] ?? '').trim();
    if (!reason) {
      setRevokeErrorMap((prev) => ({
        ...prev,
        [claimId]: '请填写收回理由！',
      }));
      showToast('请输入收回红包次数的理由！');
      return;
    }
    setRevokeErrorMap((prev) => ({ ...prev, [claimId]: '' }));
    const ok = await revokeRedPacketClaim(claimId, reason);
    if (ok) {
      setRevokeReasonMap((prev) => ({ ...prev, [claimId]: '' }));
    }
  };

  const handleSaveMilestoneConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const req = Number.parseInt(milestoneDrawsRequired, 10);
    const bonus = Number.parseInt(milestoneBonusChances, 10);
    if (Number.isNaN(req) || req < 1 || Number.isNaN(bonus) || bonus < 1) {
      showToast('满抽次数和回馈机会必须大于等于 1。');
      return;
    }
    await updateDrawMilestoneConfig({
      enabled: milestoneEnabled,
      drawsRequired: req,
      bonusChances: bonus,
      targetPackId: milestoneTargetPackId || null,
    });
  };

  const openEditRedPacketModal = (rp: RedPacketCampaign) => {
    setEditingRedPacket(rp);
    setEditRpTitle(rp.title);
    setEditRpSubtitle(rp.subtitle ?? '');
    setEditRpMinChances(String(rp.minChances));
    setEditRpMaxChances(String(rp.maxChances));
    setEditRpMaxClaimsPerUser(String(rp.maxClaimsPerUser));
    setEditRpTotalStock(
      typeof rp.totalStock === 'number' && rp.totalStock > 0
        ? String(rp.totalStock)
        : ''
    );
    setEditRpEndsAtLocal(toDatetimeLocalValue(rp.endsAt));
    setEditRpIsActive(rp.isActive);
    setEditRpImage(rp.imageUrl || RED_PACKET_IMAGE);
    setEditRpTargetPackId(rp.targetPackId ?? '');
    setEditRpTargetPrizeIds(Array.isArray(rp.targetPrizeIds) ? rp.targetPrizeIds : []);
    setUploadError(null);
  };

  const handleSaveRedPacketEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRedPacket) return;
    if (!editRpTitle.trim()) {
      showToast('Red Packet title is required.');
      return;
    }
    const parsedMin = Number.parseInt(editRpMinChances, 10);
    const parsedMax = Number.parseInt(editRpMaxChances, 10);
    const parsedPerUser = Number.parseInt(editRpMaxClaimsPerUser, 10);
    if (
      Number.isNaN(parsedMin) ||
      Number.isNaN(parsedMax) ||
      parsedMin < 1 ||
      parsedMax < 1 ||
      Number.isNaN(parsedPerUser) ||
      parsedPerUser < 1
    ) {
      showToast('Chances range and max claims per user must be at least 1.');
      return;
    }
    const parsedStock = editRpTotalStock.trim()
      ? Number.parseInt(editRpTotalStock, 10)
      : null;
    if (parsedStock !== null && (Number.isNaN(parsedStock) || parsedStock < 1)) {
      showToast('Total stock must be blank (unlimited) or at least 1.');
      return;
    }

    const { min, max } = normalizeRedPacketRange(parsedMin, parsedMax);
    await updateRedPacket(editingRedPacket.id, {
      title: editRpTitle.trim(),
      subtitle: editRpSubtitle.trim(),
      imageUrl: editRpImage.trim() || RED_PACKET_IMAGE,
      minChances: min,
      maxChances: max,
      maxClaimsPerUser: parsedPerUser,
      totalStock: parsedStock,
      isActive: editRpIsActive,
      endsAt: editRpEndsAtLocal ? new Date(editRpEndsAtLocal).toISOString() : null,
      targetPackId: editRpTargetPackId || null,
      targetPrizeIds: editRpTargetPrizeIds,
    });
    setEditingRedPacket(null);
  };

  const navGroups: {
    group: string;
    items: {
      id: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      hasRedDot?: boolean;
    }[];
  }[] = [
    {
      group: 'Catalog & Odds',
      items: [
        { id: 'packs', label: 'Packs & Deadlines', icon: Layers },
        {
          id: 'prizes',
          label: 'Prizes & Rigging',
          icon: ImagePlus,
          badge: activeRiggedCount > 0 ? activeRiggedCount : undefined,
        },
      ],
    },
    {
      group: 'Users, Requests & History',
      items: [
        { id: 'redpackets', label: 'Red Packets & Free Pack', icon: Gift },
        {
          id: 'users',
          label: 'Users, Requests & History',
          icon: Users,
          badge: pendingWarehouseCount > 0 ? pendingWarehouseCount : undefined,
          hasRedDot: pendingWarehouseCount > 0,
        },
      ],
    },
    {
      group: 'Storefront Design',
      items: [
        { id: 'banners', label: 'Popup Banners', icon: Megaphone },
        { id: 'builder', label: 'Page Builder', icon: Blocks },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const freePackTargetPack = freePackConfig.packId
    ? packs.find((p) => p.id === freePackConfig.packId) || null
    : null;

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', onClick: () => setActiveView('home') },
          { label: 'Profile', onClick: () => setActiveView('profile') },
          {
            label: 'Studio Admin',
            onClick:
              tab === 'prizes' && activeFolderPack
                ? () => setPrizeFolderPackId(null)
                : undefined,
          },
          {
            label: ADMIN_TAB_LABELS[tab],
            onClick:
              tab === 'prizes' && activeFolderPack
                ? () => setPrizeFolderPackId(null)
                : undefined,
          },
          ...(tab === 'prizes' && activeFolderPack
            ? [{ label: activeFolderPack.name }]
            : []),
        ]}
      />

      {/* Unified Studio Header + Clean Single-Level KPI Strip */}
      <div className="rounded-3xl bg-white border border-[#141418]/12 shadow-[0_8px_28px_rgba(20,20,24,0.04)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveView('profile')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141418]/65 hover:text-[#3C8EC9] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Profile
            </button>
            <h1 className="text-2xl sm:text-3xl text-[#141418] tracking-tight">
              CRE Studio Workspace
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E3F4FF] hover:bg-[#9CD8FF] text-xs font-bold text-[#141418] border border-[#141418]/15 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3C8EC9]" />
            View Live Storefront
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-[#F6FBFF] border border-[#9CD8FF]/50 px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#141418]/65">Card Packs</div>
              <div className="text-2xl font-bold text-[#141418] tabular-nums mt-0.5">
                {packs.length}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#E3F4FF] flex items-center justify-center text-[#3C8EC9]">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF6FA] border border-[#FFD6E8]/70 px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#141418]/65">Total Prizes</div>
              <div className="text-2xl font-bold text-[#141418] tabular-nums mt-0.5">
                {prizes.length}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#FFD6E8] flex items-center justify-center text-[#D93A55]">
              <ImagePlus className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-2xl bg-[#F7F4FF] border border-[#EAE2FF] px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#141418]/65">Collectors</div>
              <div className="text-2xl font-bold text-[#141418] tabular-nums mt-0.5">
                {usersDirectory.length}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#EAE2FF] flex items-center justify-center text-[#6A57F2]">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFCF7] border border-[#141418]/12 px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#141418]/65">Total Draws</div>
              <div className="text-2xl font-bold text-[#141418] tabular-nums mt-0.5">
                {totalDrawsCount}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#FFF2B2] flex items-center justify-center text-[#D6731E]">
              <Ticket className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tab Strip */}
      <div className="flex lg:hidden gap-2 overflow-x-auto cre-no-scrollbar pb-1">
        {allNavItems.map(({ id, label, icon: Icon, badge, hasRedDot }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setUploadError(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
              tab === id
                ? 'bg-[#9CD8FF] border-[#141418] text-[#141418]'
                : 'bg-white border-[#141418]/15 text-[#141418]/75'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
            {hasRedDot && (
              <span
                aria-label={`${badge} unhandled warehouse requests`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#D93A55] text-white text-[10px] font-bold tabular-nums"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                {badge}
              </span>
            )}
            {!hasRedDot && badge !== undefined && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#FFD6E8] text-[#141418] text-[10px] tabular-nums">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Desktop Left Sidebar + Main Workspace Canvas */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Admin workspace navigation"
          className="hidden lg:block w-64 shrink-0 sticky top-24 rounded-3xl bg-white border border-[#141418]/12 shadow-[0_8px_28px_rgba(20,20,24,0.04)] p-4 space-y-5"
        >
          {navGroups.map((group) => (
            <div key={group.group} className="space-y-1.5">
              <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#141418]/45">
                {group.group}
              </div>
              <div className="space-y-1">
                {group.items.map(({ id, label, icon: Icon, badge, hasRedDot }) => {
                  const isActive = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTab(id);
                        setUploadError(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer transition-all ${
                        isActive
                          ? 'bg-[#E3F4FF] text-[#141418] font-bold border border-[#9CD8FF]'
                          : 'text-[#141418]/75 hover:bg-[#F5F8FB] border border-transparent'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#3C8EC9]' : 'text-[#141418]/55'
                          }`}
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {hasRedDot ? (
                        <span
                          aria-label={`${badge} unhandled requests`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D93A55] text-white text-[11px] font-bold tabular-nums shrink-0"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          {badge}
                        </span>
                      ) : badge !== undefined ? (
                        <span className="px-2 py-0.5 rounded-lg bg-[#FFD6E8] text-[#141418] text-[11px] font-bold tabular-nums shrink-0">
                          {badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <div className="flex-1 min-w-0 w-full space-y-6">
          {uploadError && (
            <div role="alert" className="p-4 rounded-2xl bg-[#FFD6E8] border border-[#141418]/20 text-sm text-[#141418]">
              {uploadError}
            </div>
          )}

          {/* TAB 1: PACKS & DEADLINES */}
          {tab === 'packs' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreatePack}
                className="xl:col-span-5 bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4"
              >
                <h2 className="text-xl text-[#141418]">Create Pack &amp; Set End Time</h2>

                <div className="space-y-1">
                  <label htmlFor="admin-pack-name" className="block text-xs font-bold text-[#141418]/80">
                    Pack Name
                  </label>
                  <input
                    id="admin-pack-name"
                    type="text"
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                    placeholder="Pastel Starburst Edition"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="admin-pack-series" className="block text-xs font-bold text-[#141418]/80">
                    Collection Series
                  </label>
                  <input
                    id="admin-pack-series"
                    type="text"
                    value={packSeries}
                    onChange={(e) => setPackSeries(e.target.value)}
                    placeholder="Cloud Meadow 04"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="admin-pack-ends-at" className="block text-xs font-bold text-[#141418]/80">
                    End Time (Optional)
                  </label>
                  <input
                    id="admin-pack-ends-at"
                    type="datetime-local"
                    value={packEndsAtLocal}
                    onChange={(e) => setPackEndsAtLocal(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[#141418]/80">
                    Warehouse Claim Method (寄出 / 兑换码)
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['shipping', 'Delivery Only'],
                        ['code', 'Redemption Code'],
                        ['both', 'Both'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPackFulfillment(mode)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                          packFulfillment === mode
                            ? 'bg-[#9CD8FF] border-[#141418] text-[#141418]'
                            : 'bg-[#FFFCF7] border-[#141418]/15 text-[#141418]/75 hover:bg-[#E3F4FF]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="admin-pack-desc" className="block text-xs font-bold text-[#141418]/80">
                    Pack Description (Optional)
                  </label>
                  <textarea
                    id="admin-pack-desc"
                    rows={2}
                    value={packDesc}
                    onChange={(e) => setPackDesc(e.target.value)}
                    placeholder="Describe this pack edition..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="admin-pack-upload" className="block text-xs font-bold text-[#141418]/80">
                    Upload Pack Cover Image
                  </label>
                  <input
                    id="admin-pack-upload"
                    type="file"
                    accept="image/*"
                    onChange={handlePackFileChange}
                    className="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-[#141418]/25 file:bg-[#E3F4FF] file:text-[#141418] file:font-semibold file:cursor-pointer"
                  />
                  {packImage && (
                    <div className="w-24 aspect-[3/4] rounded-xl border border-[#141418]/20 overflow-hidden cre-alpha-checker p-1">
                      <img
                        src={packImage}
                        alt="Uploaded pack preview"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={packIsActive}
                    onChange={(e) => setPackIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#3C8EC9]"
                  />
                  Allow customers to draw immediately
                </label>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#9CD8FF] hover:bg-[#84CEFF] text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Publish Pack
                </button>
              </form>

              <div className="xl:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl text-[#141418]">Managed Packs ({packs.length})</h2>
                </div>
                <div className="space-y-4">
                  {packs.map((pack) => {
                    const draftVal =
                      packDeadlineDrafts[pack.id] ?? toDatetimeLocalValue(pack.endsAt);
                    const prizeCount = prizes.filter((p) => p.packId === pack.id).length;

                    return (
                      <div
                        key={pack.id}
                        className="bg-white rounded-2xl border border-[#141418]/12 shadow-xs p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="w-16 aspect-[3/4] rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] p-1 shrink-0">
                              <SafeArtwork
                                src={pack.imageUrl}
                                alt={pack.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs text-[#141418]/65 truncate">
                                {pack.series} · {prizeCount} Prizes ·{' '}
                                {formatPackCountdown(pack.endsAt)}
                              </div>
                              <div className="text-lg font-bold text-[#141418] truncate">
                                {pack.name}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditPackModal(pack)}
                              aria-label={`Edit pack ${pack.name}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs font-semibold cursor-pointer hover:bg-[#E3F4FF]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPrizeFolderPackId(pack.id);
                                setPrizesSubTab('list');
                                setTab('prizes');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#EAE2FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer hover:bg-[#DDD1FF]"
                            >
                              Prizes &amp; Rigging
                            </button>
                            <button
                              type="button"
                              onClick={() => togglePackActive(pack.id)}
                              className={`px-3 py-1.5 rounded-xl border border-[#141418]/20 text-xs font-semibold cursor-pointer ${
                                pack.isActive ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                              }`}
                            >
                              {pack.isActive ? 'Open' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePack(pack.id)}
                              aria-label={`Delete pack ${pack.name}`}
                              className="p-2 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#141418]/10 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs text-[#141418]/70">
                              <Truck className="w-3.5 h-3.5" />
                              Warehouse Claim:
                            </span>
                            {(
                              [
                                ['shipping', 'Delivery Only'],
                                ['code', 'Redemption Code'],
                                ['both', 'Both'],
                              ] as const
                            ).map(([mode, label]) => {
                              const currentMode = pack.fulfillmentType ?? 'both';
                              const active = currentMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => updatePack(pack.id, { fulfillmentType: mode })}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                    active
                                      ? mode === 'code'
                                        ? 'bg-[#FFD6E8] border-[#141418] text-[#141418]'
                                        : mode === 'shipping'
                                          ? 'bg-[#9CD8FF] border-[#141418] text-[#141418]'
                                          : 'bg-[#EAE2FF] border-[#141418] text-[#141418]'
                                      : 'bg-[#FFFCF7] border-[#141418]/15 text-[#141418]/65 hover:bg-[#E3F4FF]'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs text-[#141418]/70">
                              <Clock className="w-3.5 h-3.5" />
                              End Time:
                            </span>
                            <input
                              type="datetime-local"
                              aria-label={`End time for ${pack.name}`}
                              value={draftVal}
                              onChange={(e) =>
                                setPackDeadlineDrafts((prev) => ({
                                  ...prev,
                                  [pack.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSavePackDeadline(pack.id, draftVal)}
                              className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            {pack.endsAt && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPackDeadlineDrafts((prev) => ({ ...prev, [pack.id]: '' }));
                                  handleSavePackDeadline(pack.id, '');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs cursor-pointer"
                              >
                                Always Open
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PACK PRIZES + INTEGRATED DRAW RIGGING (抽奖调控直接在奖品这边) */}
          {tab === 'prizes' && (
            <div className="space-y-6">
              {!activeFolderPack ? (
                <div className="space-y-5">
                  <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6">
                    <h2 className="text-xl text-[#141418]">
                      Select a Pack Folder — Prizes &amp; Draw Rigging
                    </h2>
                    <p className="text-xs text-[#141418]/70 mt-1">
                      Open any pack folder below to upload prize artworks, toggle「抽不出」, assign exclusive winners, or configure「指定必中」rules directly inside the pack.
                    </p>
                  </div>

                  {packs.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-[#141418]/12 p-10 text-center text-sm text-[#141418]/70">
                      Create a pack first in Packs &amp; Deadlines before uploading prizes.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {packs.map((pack) => {
                        const packPrizes = prizes.filter((p) => p.packId === pack.id);
                        const rigCount = riggedDraws.filter(
                          (r) => r.packId === pack.id && r.active && r.remainingUses > 0
                        ).length;
                        const hiddenPoolCount = packPrizes.filter((p) => p.undrawable).length;

                        return (
                          <button
                            key={pack.id}
                            type="button"
                            onClick={() => {
                              setPrizeFolderPackId(pack.id);
                              setPrizesSubTab('list');
                              setStagedPrizeImages([]);
                              setPrizeImageUrlInput('');
                              setUploadError(null);
                            }}
                            className="group bg-white rounded-2xl border border-[#141418]/15 shadow-xs hover:shadow-md p-4 flex items-center gap-4 text-left cursor-pointer transition-all hover:-translate-y-0.5"
                          >
                            <div className="w-20 aspect-[3/4] rounded-xl border border-[#141418]/15 bg-[#FFFCF7] p-1.5 shrink-0 overflow-hidden">
                              <SafeArtwork
                                src={pack.imageUrl}
                                alt={pack.name}
                                className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="text-xs text-[#141418]/60 truncate">
                                {pack.series}
                              </div>
                              <div className="text-lg font-bold text-[#141418] truncate">
                                {pack.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E3F4FF] text-[11px] font-medium">
                                  <FolderOpen className="w-3 h-3 text-[#3C8EC9]" />
                                  {packPrizes.length} Prizes
                                </span>
                                {(rigCount > 0 || hiddenPoolCount > 0) && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EAE2FF] text-[11px] font-medium text-[#6A57F2]">
                                    <Sliders className="w-3 h-3" />
                                    {rigCount} Rig · {hiddenPoolCount} 抽不出
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {riggedDraws.length > 0 && (
                    <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-[#141418] flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-[#6A57F2]" />
                          All Active &amp; Recent Rigged Rules ({riggedDraws.length})
                        </h3>
                      </div>
                      <div className="divide-y divide-[#141418]/10">
                        {riggedDraws.slice(0, 6).map((rule) => (
                          <div
                            key={rule.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-bold text-[#141418]">{rule.userName}</span>
                              <span className="text-[#141418]/50">→</span>
                              <span className="font-semibold text-[#3C8EC9] truncate">
                                {rule.prizeName}
                              </span>
                              <span className="text-[#141418]/60 truncate">({rule.packName})</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2 py-0.5 rounded-md bg-[#EAE2FF] tabular-nums">
                                Left: {rule.remainingUses}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPrizeFolderPackId(rule.packId);
                                  setPrizesSubTab('rigging');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#E3F4FF] font-semibold cursor-pointer"
                              >
                                Open Pack
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Selected Pack Header Bar + Integrated Sub-Tab Switch */}
                  <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPrizeFolderPackId(null);
                          setStagedPrizeImages([]);
                          setPrizeImageUrlInput('');
                          setUploadError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs font-semibold cursor-pointer hover:bg-[#E3F4FF] shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        All Packs
                      </button>
                      <div className="w-11 aspect-[3/4] rounded-xl border border-[#141418]/15 bg-[#FFFCF7] p-0.5 shrink-0 overflow-hidden">
                        <SafeArtwork
                          src={activeFolderPack.imageUrl}
                          alt={activeFolderPack.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs text-[#141418]/65 truncate">
                          {activeFolderPack.series} · {selectedPackPrizes.length} Prizes ·{' '}
                          Weight Sum: {configuredRateSum.toFixed(1).replace(/\.0$/, '')}%
                        </div>
                        <h2 className="text-xl font-bold text-[#141418] truncate">
                          {activeFolderPack.name}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#F4F2EE] p-1 rounded-xl shrink-0">
                      <button
                        type="button"
                        onClick={() => setPrizesSubTab('list')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          prizesSubTab === 'list'
                            ? 'bg-white text-[#141418] shadow-xs'
                            : 'text-[#141418]/70 hover:text-[#141418]'
                        }`}
                      >
                        Prizes ({selectedPackPrizes.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrizesSubTab('rigging')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          prizesSubTab === 'rigging'
                            ? 'bg-[#EAE2FF] text-[#141418] shadow-xs'
                            : 'text-[#141418]/70 hover:text-[#141418]'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        抽奖调控 &amp; 必中 ({selectedPackRiggedRules.length})
                      </button>
                    </div>
                  </div>

                  {prizesSubTab === 'list' ? (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      <form
                        onSubmit={handleCommitPrizes}
                        className="xl:col-span-5 bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4"
                      >
                        <h3 className="text-lg font-bold text-[#141418]">
                          Add Prize to {activeFolderPack.name}
                        </h3>

                        <div className="space-y-1">
                          <label htmlFor="admin-prize-name" className="block text-xs font-bold text-[#141418]/80">
                            Prize Name
                          </label>
                          <input
                            id="admin-prize-name"
                            type="text"
                            maxLength={80}
                            value={prizeNameInput}
                            onChange={(e) => setPrizeNameInput(e.target.value)}
                            placeholder="e.g. Nimbus Cloud Drake"
                            className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="admin-prize-price" className="block text-xs font-bold text-[#141418]/80">
                              Prize Price
                            </label>
                            <input
                              id="admin-prize-price"
                              type="text"
                              maxLength={40}
                              value={prizePriceInput}
                              onChange={(e) => setPrizePriceInput(e.target.value)}
                              placeholder="e.g. RM 188"
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <label htmlFor="admin-prize-tier" className="block text-xs font-bold text-[#141418]/80">
                              Tier (等级)
                            </label>
                            <select
                              id="admin-prize-tier"
                              value={prizeTier}
                              onChange={(e) => setPrizeTier(e.target.value as PrizeTier)}
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                            >
                              {PRIZE_TIERS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="admin-prize-droprate" className="block text-xs font-bold text-[#141418]/80">
                              Draw Chance %
                            </label>
                            <input
                              id="admin-prize-droprate"
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              value={prizeDropRateInput}
                              onChange={(e) => setPrizeDropRateInput(e.target.value)}
                              placeholder="Auto (equal)"
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                            />
                          </div>

                          <div className="space-y-1">
                            <label htmlFor="admin-prize-fulfillment" className="block text-xs font-bold text-[#141418]/80">
                              Claim Option
                            </label>
                            <select
                              id="admin-prize-fulfillment"
                              value={prizeFulfillment}
                              onChange={(e) =>
                                setPrizeFulfillment(e.target.value as PrizeFulfillmentType)
                              }
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                            >
                              <option value="both">Ship or Code</option>
                              <option value="shipping">Shipping Only</option>
                              <option value="code">Redemption Code Only</option>
                            </select>
                          </div>
                        </div>

                        {/* Admin Rigging Controls Right Inside Prize Creator */}
                        <div className="p-3.5 rounded-2xl bg-[#F7F4FF] border border-[#EAE2FF] space-y-2.5">
                          <div className="text-xs font-bold text-[#141418] flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-[#6A57F2]" />
                            后台奖池调控 (Admin Only)
                          </div>
                          <label className="flex items-start gap-2 text-xs text-[#141418] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={prizeUndrawable}
                              onChange={(e) => setPrizeUndrawable(e.target.checked)}
                              className="w-4 h-4 mt-0.5 accent-[#6A57F2]"
                            />
                            <span>
                              <strong>仅展示 · 抽不出</strong> — 顾客端正常显示概率，随机抽不中
                            </span>
                          </label>
                          <div className="space-y-1">
                            <label htmlFor="admin-prize-winner" className="block text-xs text-[#141418]/80">
                              仅限指定用户可中 (搜索名字或邮箱 · Optional)
                            </label>
                            <SearchableUserPicker
                              id="admin-prize-winner"
                              ariaLabel="Search exclusive winner for new prize"
                              users={usersDirectory}
                              value={prizeDesignatedWinnerUid}
                              onChange={setPrizeDesignatedWinnerUid}
                              allowClear
                              emptyLabel="All Users (Public Draw Pool)"
                              placeholder="输入用户名或邮箱搜索..."
                            />
                          </div>
                        </div>

                        <div className="space-y-2 pt-1">
                          <label htmlFor="admin-prize-upload" className="block text-xs font-bold text-[#141418]/80">
                            Upload Prize Image File(s)
                          </label>
                          <input
                            id="admin-prize-upload"
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={processingPrizes}
                            onChange={handleStagePrizeFiles}
                            className="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-[#141418]/25 file:bg-[#FFD6E8] file:text-[#141418] file:font-semibold file:cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor="admin-prize-url" className="block text-xs font-bold text-[#141418]/80">
                            Or Paste Image URL
                          </label>
                          <div className="flex gap-2">
                            <input
                              id="admin-prize-url"
                              type="text"
                              inputMode="url"
                              value={prizeImageUrlInput}
                              onChange={(e) => setPrizeImageUrlInput(e.target.value)}
                              placeholder="https://..."
                              className="flex-1 px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                            />
                            <button
                              type="button"
                              onClick={handleAddUrlToStaged}
                              className="px-3 py-2 rounded-xl bg-[#E3F4FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Queue URL
                            </button>
                          </div>
                        </div>

                        {stagedPrizeImages.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <div className="text-xs text-[#141418]/75">
                              Ready to add ({stagedPrizeImages.length}):
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {stagedPrizeImages.map((src, idx) => (
                                <div
                                  key={`${idx}-${src.slice(0, 24)}`}
                                  className="relative aspect-[3/4] rounded-xl border border-[#141418]/20 overflow-hidden cre-alpha-checker p-1"
                                >
                                  <img
                                    src={src}
                                    alt={`Staged prize ${idx + 1}`}
                                    className="w-full h-full object-contain"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStagedPrizeImages((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                    aria-label={`Remove staged prize ${idx + 1}`}
                                    className="absolute top-1 right-1 w-5 h-5 rounded-md bg-white border border-[#141418]/30 text-[10px] flex items-center justify-center cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={processingPrizes}
                          className="w-full py-3 rounded-xl bg-[#9CD8FF] hover:bg-[#84CEFF] text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer text-sm"
                        >
                          <Plus className="w-4 h-4" />
                          {processingPrizes
                            ? 'Processing...'
                            : stagedPrizeImages.length > 0
                            ? `Add ${stagedPrizeImages.length} Prize${stagedPrizeImages.length === 1 ? '' : 's'}`
                            : 'Add Prize(s) to Pack'}
                        </button>
                      </form>

                      <div className="xl:col-span-7 space-y-5">
                        {/* 100% Draw Chance Distribution Panel */}
                        {selectedPackPrizes.length > 0 && (
                          <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-3.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <h3 className="text-base font-bold text-[#141418] flex items-center gap-2">
                                  <Percent className="w-4 h-4 text-[#3C8EC9]" />
                                  100% 奖池几率分配 (Draw Chance %)
                                </h3>
                                <p className="text-xs text-[#141418]/65 mt-0.5">
                                  所有奖品几率总和必须等于 100% 才能保存。可点击「按价格自动分配」让高价奖品几率更低。
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={handleAutoInverseRates}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAE2FF] hover:bg-[#DDD1FF] border border-[#141418]/20 text-xs font-bold text-[#141418] cursor-pointer shrink-0"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-[#6A57F2]" />
                                按价格自动分配 (价高几率低)
                              </button>
                            </div>

                            <div className="max-h-60 overflow-y-auto divide-y divide-[#141418]/10 border border-[#141418]/12 rounded-2xl px-3">
                              {selectedPackPrizes.map((prize) => {
                                const title = prize.name?.trim() || 'Collector Prize';
                                return (
                                  <div
                                    key={prize.id}
                                    className="py-2 flex items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-semibold text-[#141418] truncate">
                                        {title}
                                      </div>
                                      <div className="text-[11px] text-[#3C8EC9] tabular-nums">
                                        {formatPrizePrice(prize.price)} · {normalizePrizeTier(prize.tier)}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        max="100"
                                        aria-label={`Draw chance % for ${title}`}
                                        value={rateDrafts[prize.id] ?? ''}
                                        onChange={(e) =>
                                          setRateDrafts((prev) => ({
                                            ...prev,
                                            [prize.id]: e.target.value,
                                          }))
                                        }
                                        className="w-20 px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs text-right tabular-nums"
                                      />
                                      <span className="text-xs text-[#141418]/70">%</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-bold tabular-nums ${
                                    isDraftRatesTotal100
                                      ? 'bg-[#E3F4FF] border-[#3C8EC9]/40 text-[#141418]'
                                      : 'bg-[#FFD6E8] border-[#D93A55]/50 text-[#B91C1C]'
                                  }`}
                                >
                                  当前总几率: {draftRateSum.toFixed(1)}% / 100%
                                </span>
                                {!isDraftRatesTotal100 && (
                                  <span className="text-xs font-semibold text-[#D93A55]">
                                    必须等于 100% 才能保存
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={!isDraftRatesTotal100 || savingRates}
                                onClick={handleSaveBatchRates}
                                className="px-4 py-2 rounded-xl bg-[#9CD8FF] hover:bg-[#84CEFF] border border-[#141418] text-xs font-bold text-[#141418] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                              >
                                {savingRates ? 'Saving...' : 'Save 100% Rates'}
                              </button>
                            </div>
                          </div>
                        )}

                        {selectedPackPrizes.length === 0 ? (
                          <div className="bg-white rounded-3xl border border-[#141418]/12 p-10 text-center text-sm text-[#141418]/70">
                            No prizes in this pack yet. Upload images on the left to begin.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                            {selectedPackPrizes.map((prize) => {
                              const normalizedPct =
                                selectedPackProbabilities.get(prize.id) ?? 0;
                              const actualPct =
                                selectedPackActualProbabilities.get(prize.id) ?? 0;
                              const tier = normalizePrizeTier(prize.tier);
                              const prizeTitle = prize.name?.trim() || 'Collector Prize';
                              const exclusiveUser = prize.designatedWinnerUid
                                ? usersDirectory.find((u) => u.uid === prize.designatedWinnerUid)
                                : null;

                              return (
                                <div
                                  key={prize.id}
                                  className="bg-white rounded-2xl border border-[#141418]/15 shadow-xs overflow-hidden flex flex-col"
                                >
                                  <div className="relative aspect-[4/4.2] bg-[#FFFCF7] border-b border-[#141418]/10 overflow-hidden p-2">
                                    <SafeArtwork
                                      src={prize.imageUrl}
                                      alt={prizeTitle}
                                      className="w-full h-full object-contain"
                                    />
                                    <span
                                      className={`absolute top-2 left-2 px-1.5 py-0.5 rounded-md border border-[#141418] text-[10px] leading-none font-bold ${getPrizeTierBadgeClass(tier)}`}
                                    >
                                      {tier}
                                    </span>
                                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-white/95 border border-[#141418]/20 text-[10px] leading-none tabular-nums text-[#141418]">
                                      {formatPrizeProbability(normalizedPct)}
                                    </span>
                                    {prize.undrawable && (
                                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FFD6E8] border border-[#141418]/40 text-[10px] leading-none font-semibold text-[#B91C1C]">
                                        <EyeOff className="w-3 h-3" />
                                        抽不出
                                      </span>
                                    )}
                                    {prize.designatedWinnerUid && (
                                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EAE2FF] border border-[#141418]/40 text-[10px] leading-none font-semibold text-[#141418] max-w-[110px] truncate">
                                        <UserCheck className="w-3 h-3 shrink-0" />
                                        {exclusiveUser?.displayName || '指定'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="p-2.5 bg-white space-y-2">
                                    <div className="space-y-0.5">
                                      <div className="text-xs text-[#141418] truncate font-semibold">
                                        {prizeTitle}
                                      </div>
                                      <div className="flex items-center justify-between gap-1 text-[11px] text-[#141418]/70">
                                        <span className="text-[#3C8EC9] tabular-nums truncate">
                                          {formatPrizePrice(prize.price)}
                                        </span>
                                        <span className="truncate">
                                          {actualPct !== normalizedPct
                                            ? `真实 ${formatPrizeProbability(actualPct)}`
                                            : getFulfillmentLabel(prize.fulfillmentType)}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Inline Quick Rig Controls directly on each Prize Card */}
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updatePrize(prize.id, { undrawable: !prize.undrawable })
                                        }
                                        className={`flex-1 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                                          prize.undrawable
                                            ? 'bg-[#FFD6E8] border-[#D93A55]/40 text-[#B91C1C]'
                                            : 'bg-[#FFFCF7] border-[#141418]/15 text-[#141418]/75 hover:bg-[#FFD6E8]/50'
                                        }`}
                                      >
                                        {prize.undrawable ? '已设抽不出' : '设为抽不出'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRigPrizeId(prize.id);
                                          setPrizesSubTab('rigging');
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#EAE2FF] border border-[#141418]/15 text-[10px] font-semibold cursor-pointer"
                                      >
                                        必中
                                      </button>
                                    </div>

                                    <div className="flex items-center justify-between gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openEditPrizeModal(prize)}
                                        aria-label={`Edit ${prizeTitle}`}
                                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#E3F4FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deletePrize(prize.id)}
                                        aria-label={`Delete ${prizeTitle}`}
                                        className="p-1.5 rounded-lg bg-[#FFD6E8] border border-[#141418]/20 cursor-pointer shrink-0"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* INTEGRATED DRAW RIGGING & POOL PROBABILITY VIEW INSIDE PACK PRIZES */
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      <form
                        onSubmit={handleCreateRiggedRule}
                        className="xl:col-span-5 bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4"
                      >
                        <div className="space-y-1">
                          <h3 className="text-lg font-bold text-[#141418]">
                            指定必中规则 · {activeFolderPack.name}
                          </h3>
                          <p className="text-xs text-[#141418]/70 leading-relaxed">
                            指定某位顾客抽这个卡包时必定抽中目标奖品（即使该奖品已设为「仅展示·抽不出」也能强制中奖）。
                          </p>
                        </div>

                        <div className="space-y-1">
                          <label htmlFor="rig-user" className="block text-xs font-bold text-[#141418]/80">
                            Customer (搜索指定顾客)
                          </label>
                          <SearchableUserPicker
                            id="rig-user"
                            ariaLabel="Search customer for rigged rule"
                            users={usersDirectory}
                            value={effectiveRigUserUid}
                            onChange={setRigUserUid}
                            allowClear={false}
                            placeholder="输入顾客名字或邮箱搜索..."
                          />
                        </div>

                        <div className="space-y-1">
                          <label htmlFor="rig-prize" className="block text-xs font-bold text-[#141418]/80">
                            Guaranteed Prize (必中奖品)
                          </label>
                          <select
                            id="rig-prize"
                            value={effectiveRigPrizeId}
                            onChange={(e) => setRigPrizeId(e.target.value)}
                            disabled={selectedPackPrizes.length === 0}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                          >
                            {selectedPackPrizes.length === 0 ? (
                              <option value="">No prizes in this pack</option>
                            ) : (
                              selectedPackPrizes.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {(p.name?.trim() || 'Collector Prize')} · {normalizePrizeTier(p.tier)}
                                  {p.undrawable ? ' [抽不出]' : ''}
                                  {p.designatedWinnerUid ? ' [指定专属]' : ''}
                                </option>
                              ))
                            )}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="rig-uses" className="block text-xs font-bold text-[#141418]/80">
                              Trigger Count
                            </label>
                            <input
                              id="rig-uses"
                              type="number"
                              min="1"
                              max="100"
                              value={rigUses}
                              onChange={(e) => setRigUses(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="rig-note" className="block text-xs font-bold text-[#141418]/80">
                              Admin Note
                            </label>
                            <input
                              id="rig-note"
                              type="text"
                              maxLength={120}
                              value={rigNote}
                              onChange={(e) => setRigNote(e.target.value)}
                              placeholder="e.g. VIP 内定测试"
                              className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={!effectiveRigUserUid || !effectiveRigPrizeId}
                          className="w-full py-3 rounded-xl bg-[#EAE2FF] hover:bg-[#DDD1FF] text-[#141418] font-bold cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm"
                        >
                          <Plus className="w-4 h-4" />
                          Save Rigged Rule (添加指定必中)
                        </button>
                      </form>

                      <div className="xl:col-span-7 space-y-6">
                        {/* PACK PITY GUARANTEE SETTINGS */}
                        <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold text-[#141418]">
                                保底抽奖设置 (Pity Guarantee) · {activeFolderPack.name}
                              </h3>
                              <p className="text-xs text-[#141418]/65 mt-0.5">
                                抽满指定次数自动必出保底奖池奖品，可选择是否在顾客端显示通知/进度。
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updatePack(activeFolderPack.id, {
                                  pityEnabled: !activeFolderPack.pityEnabled,
                                })
                              }
                              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                                activeFolderPack.pityEnabled
                                  ? 'bg-[#FFF2B2] border-[#141418] text-[#141418]'
                                  : 'bg-[#F1F3F6] border-[#141418]/20 text-[#141418]/65'
                              }`}
                            >
                              {activeFolderPack.pityEnabled ? '已开启保底' : '已关闭保底'}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                            <div className="space-y-1">
                              <label
                                htmlFor="rig-pity-threshold"
                                className="block text-xs font-bold text-[#141418]/80"
                              >
                                抽几次触发保底
                              </label>
                              <input
                                id="rig-pity-threshold"
                                type="number"
                                min="1"
                                max="500"
                                value={activeFolderPack.pityThreshold ?? 10}
                                onChange={(e) => {
                                  const num = Number.parseInt(e.target.value, 10);
                                  if (!Number.isNaN(num) && num >= 1) {
                                    void updatePack(activeFolderPack.id, {
                                      pityThreshold: Math.min(500, num),
                                    });
                                  }
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                              />
                            </div>
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#141418] cursor-pointer pt-4">
                              <input
                                type="checkbox"
                                checked={activeFolderPack.showPityNotice ?? true}
                                onChange={(e) =>
                                  updatePack(activeFolderPack.id, {
                                    showPityNotice: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 accent-[#6A57F2]"
                              />
                              <span>顾客端显示保底进度/通知（不勾则静默保底）</span>
                            </label>
                          </div>

                          {selectedPackPrizes.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-xs font-bold text-[#141418]/75">
                                指定保底奖品（不勾则自动从最高稀有度 V4/V3/V2 中保底）
                              </div>
                              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/12">
                                {selectedPackPrizes.map((p) => {
                                  const selectedIds = activeFolderPack.pityPrizeIds || [];
                                  const checked = selectedIds.includes(p.id);
                                  return (
                                    <label
                                      key={p.id}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                                        checked
                                          ? 'bg-[#FFF2B2] border-[#141418] font-semibold'
                                          : 'bg-white border-[#141418]/15'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          const nextIds = checked
                                            ? selectedIds.filter((id) => id !== p.id)
                                            : [...selectedIds, p.id];
                                          void updatePack(activeFolderPack.id, {
                                            pityPrizeIds: nextIds,
                                          });
                                        }}
                                        className="w-3.5 h-3.5 accent-[#6A57F2]"
                                      />
                                      <span className="truncate max-w-[140px]">
                                        {p.name?.trim() || 'Collector Prize'} ({normalizePrizeTier(p.tier)})
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4">
                          <h3 className="text-lg font-bold text-[#141418]">
                            Rigged Rules for {activeFolderPack.name} ({selectedPackRiggedRules.length})
                          </h3>

                          {selectedPackRiggedRules.length === 0 ? (
                            <p className="text-xs text-[#141418]/65 py-3">
                              No rigged rules on this pack yet.
                            </p>
                          ) : (
                            <div className="divide-y divide-[#141418]/10">
                              {selectedPackRiggedRules.map((rule) => {
                                const isLive = rule.active && rule.remainingUses > 0;
                                return (
                                  <div
                                    key={rule.id}
                                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-11 aspect-[3/4] rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] p-0.5 shrink-0">
                                        <SafeArtwork
                                          src={rule.prizeImageUrl}
                                          alt={rule.prizeName}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                                          <span className="font-bold text-[#141418]">
                                            {rule.userName}
                                          </span>
                                          <span className="text-[#141418]/50">→</span>
                                          <span className="text-[#3C8EC9] font-semibold truncate">
                                            {rule.prizeName}
                                          </span>
                                        </div>
                                        <div className="text-xs text-[#141418]/65 truncate">
                                          Remaining: <strong className="tabular-nums">{rule.remainingUses}</strong>
                                          {rule.note ? ` · ${rule.note}` : ''}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => toggleRiggedDrawRule(rule.id)}
                                        disabled={rule.remainingUses <= 0}
                                        className={`px-3 py-1.5 rounded-xl border border-[#141418]/20 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                                          isLive ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                                        }`}
                                      >
                                        {rule.remainingUses <= 0
                                          ? 'Used'
                                          : rule.active
                                          ? 'Active'
                                          : 'Paused'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteRiggedDrawRule(rule.id)}
                                        aria-label={`Delete rigged rule for ${rule.userName}`}
                                        className="p-2 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4">
                          <div>
                            <h3 className="text-lg font-bold text-[#141418]">
                              奖池概率调控 (Display % vs Real %)
                            </h3>
                            <p className="text-xs text-[#141418]/65 mt-0.5">
                              一键切换「仅展示·抽不出」或设置「仅限指定用户可中」。
                            </p>
                          </div>

                          {selectedPackPrizes.length === 0 ? (
                            <p className="text-xs text-[#141418]/65">No prizes in this pack.</p>
                          ) : (
                            <div className="divide-y divide-[#141418]/10">
                              {selectedPackPrizes.map((p) => {
                                const displayPct = selectedPackProbabilities.get(p.id) ?? 0;
                                const actualPct = selectedPackActualProbabilities.get(p.id) ?? 0;
                                const tier = normalizePrizeTier(p.tier);
                                const title = p.name?.trim() || 'Collector Prize';

                                return (
                                  <div
                                    key={p.id}
                                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-10 aspect-square rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] p-1 shrink-0">
                                        <SafeArtwork
                                          src={p.imageUrl}
                                          alt={title}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-sm font-semibold text-[#141418] truncate">
                                            {title}
                                          </span>
                                          <span
                                            className={`px-1.5 py-0.5 rounded border border-[#141418] text-[10px] leading-none font-bold ${getPrizeTierBadgeClass(tier)}`}
                                          >
                                            {tier}
                                          </span>
                                        </div>
                                        <div className="text-xs text-[#141418]/70 tabular-nums">
                                          显示: <strong>{formatPrizeProbability(displayPct)}</strong> · 真实:{' '}
                                          <strong className={actualPct === 0 ? 'text-[#D93A55]' : 'text-[#3C8EC9]'}>
                                            {formatPrizeProbability(actualPct)}
                                          </strong>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updatePrize(p.id, { undrawable: !p.undrawable })
                                        }
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                                          p.undrawable
                                            ? 'bg-[#FFD6E8] border-[#D93A55]/40 text-[#B91C1C]'
                                            : 'bg-[#FFFCF7] border-[#141418]/20 text-[#141418]'
                                        }`}
                                      >
                                        <EyeOff className="w-3.5 h-3.5" />
                                        {p.undrawable ? '已设抽不出' : '设为抽不出'}
                                      </button>

                                      <div className="w-52">
                                        <SearchableUserPicker
                                          compact
                                          ariaLabel={`Exclusive winner for ${title}`}
                                          users={usersDirectory}
                                          value={p.designatedWinnerUid ?? ''}
                                          onChange={(uid) =>
                                            updatePrize(p.id, {
                                              designatedWinnerUid: uid || null,
                                            })
                                          }
                                          allowClear
                                          emptyLabel="公开奖池 (所有人)"
                                          placeholder="搜索指定用户..."
                                        />
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RED PACKETS & NEW USER FREE PACK CONFIG */}
          {tab === 'redpackets' && (
            <div className="space-y-6">
              {/* FREE PACK ADMIN CONTROL CARD */}
              <div className="bg-gradient-to-r from-[#FFF4FA] via-white to-[#EEF8FF] rounded-3xl border border-[#141418]/12 shadow-xs p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 aspect-[3/4] rounded-xl border border-[#141418]/15 bg-white p-1 shrink-0 overflow-hidden">
                      {freePackTargetPack ? (
                        <SafeArtwork
                          src={freePackTargetPack.imageUrl}
                          alt={freePackTargetPack.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#FFD6E8]/40 rounded-lg">
                          <Gift className="w-6 h-6 text-[#D93A55]" />
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#D93A55]">
                        New Collector Welcome Gift
                      </div>
                      <h2 className="text-xl font-bold text-[#141418]">
                        Free Pack Settings (新人免费卡包设置)
                      </h2>
                      <p className="text-xs text-[#141418]/70">
                        Choose which specific booster pack new users receive for free, or let them choose any active pack.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <select
                      aria-label="Free Pack target booster pack"
                      value={freePackConfig.packId ?? ''}
                      onChange={(e) =>
                        updateFreePackConfig({ packId: e.target.value || null })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-[#141418]/20 text-sm min-w-[220px]"
                    >
                      <option value="">Collector Picks Any Active Pack</option>
                      {packs.map((p) => (
                        <option key={p.id} value={p.id}>
                          Fixed Pack: {p.name} ({p.series})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        updateFreePackConfig({ enabled: !freePackConfig.enabled })
                      }
                      className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        freePackConfig.enabled
                          ? 'bg-[#FFD6E8] border-[#141418] text-[#141418]'
                          : 'bg-[#F1F3F6] border-[#141418]/20 text-[#141418]/65'
                      }`}
                    >
                      {freePackConfig.enabled ? 'Free Pack Active' : 'Paused'}
                    </button>
                  </div>
                </div>
              </div>

              {/* DAILY CHECK-IN TARGET PACK & DRAW MILESTONE BONUS CARDS */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-[#3C8EC9]" />
                    <h3 className="text-base font-bold text-[#141418]">
                      每日签到指定卡包 (Daily Check-In Pack)
                    </h3>
                  </div>
                  <p className="text-xs text-[#141418]/70">
                    指定后，用户每日签到（及后台代签）获得的机会将仅限用于该卡包。
                  </p>
                  <select
                    aria-label="Daily check-in target pack"
                    value={dailyCheckInConfig.targetPackId ?? ''}
                    onChange={(e) =>
                      updateDailyCheckInConfig({ targetPackId: e.target.value || null })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                  >
                    <option value="">通用机会 (可用于全部卡包)</option>
                    {packs.map((p) => (
                      <option key={p.id} value={p.id}>
                        仅限卡包：{p.name} ({p.series})
                      </option>
                    ))}
                  </select>
                </div>

                <form
                  onSubmit={handleSaveMilestoneConfig}
                  className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#6A57F2]" />
                      <h3 className="text-base font-bold text-[#141418]">
                        满几抽回馈抽奖机会 (Milestone Bonus)
                      </h3>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={milestoneEnabled}
                        onChange={(e) => setMilestoneEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#6A57F2]"
                      />
                      启用
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="ms-draws" className="block text-[11px] font-bold text-[#141418]/75">
                        满几抽
                      </label>
                      <input
                        id="ms-draws"
                        type="number"
                        min="1"
                        max="1000"
                        value={milestoneDrawsRequired}
                        onChange={(e) => setMilestoneDrawsRequired(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="ms-bonus" className="block text-[11px] font-bold text-[#141418]/75">
                        回馈几次
                      </label>
                      <input
                        id="ms-bonus"
                        type="number"
                        min="1"
                        max="100"
                        value={milestoneBonusChances}
                        onChange={(e) => setMilestoneBonusChances(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 space-y-1">
                      <label htmlFor="ms-pack" className="block text-[11px] font-bold text-[#141418]/75">
                        回馈范围
                      </label>
                      <select
                        id="ms-pack"
                        value={milestoneTargetPackId}
                        onChange={(e) => setMilestoneTargetPackId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                      >
                        <option value="">通用</option>
                        {packs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-[#EAE2FF] hover:bg-[#DDD1FF] border border-[#141418]/20 text-xs font-bold cursor-pointer"
                  >
                    保存满抽回馈设置
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleCreateRedPacket}
                  className="xl:col-span-5 bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4"
                >
                  <h2 className="text-xl text-[#141418]">Create Red Packet Event</h2>
                  <p className="text-xs text-[#141418]/70 leading-relaxed">
                    Configure a random draw-chance range (e.g. 1 to 5 chances). Customers tap「開」to claim.
                  </p>

                  <div className="space-y-1">
                    <label htmlFor="admin-rp-title" className="block text-xs font-bold text-[#141418]/80">
                      Event Title
                    </label>
                    <input
                      id="admin-rp-title"
                      type="text"
                      maxLength={100}
                      value={rpTitle}
                      onChange={(e) => setRpTitle(e.target.value)}
                      placeholder="e.g. CRE 新春幸运红包"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="admin-rp-subtitle" className="block text-xs font-bold text-[#141418]/80">
                      Subtitle / Note (Optional)
                    </label>
                    <input
                      id="admin-rp-subtitle"
                      type="text"
                      maxLength={240}
                      value={rpSubtitle}
                      onChange={(e) => setRpSubtitle(e.target.value)}
                      placeholder="点击「開」随机领抽卡机会..."
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="admin-rp-min" className="block text-xs font-bold text-[#141418]/80">
                        Min Chances
                      </label>
                      <input
                        id="admin-rp-min"
                        type="number"
                        min="1"
                        max="100"
                        value={rpMinChances}
                        onChange={(e) => setRpMinChances(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="admin-rp-max" className="block text-xs font-bold text-[#141418]/80">
                        Max Chances
                      </label>
                      <input
                        id="admin-rp-max"
                        type="number"
                        min="1"
                        max="100"
                        value={rpMaxChances}
                        onChange={(e) => setRpMaxChances(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="admin-rp-limit" className="block text-xs font-bold text-[#141418]/80">
                        Claims / User
                      </label>
                      <input
                        id="admin-rp-limit"
                        type="number"
                        min="1"
                        max="100"
                        value={rpMaxClaimsPerUser}
                        onChange={(e) => setRpMaxClaimsPerUser(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="admin-rp-stock" className="block text-xs font-bold text-[#141418]/80">
                        Total Stock
                      </label>
                      <input
                        id="admin-rp-stock"
                        type="number"
                        min="1"
                        max="1000000"
                        value={rpTotalStock}
                        onChange={(e) => setRpTotalStock(e.target.value)}
                        placeholder="Unlimited"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="admin-rp-target-pack" className="block text-xs font-bold text-[#141418]/80">
                      指定卡包范围 (Target Pack · Optional)
                    </label>
                    <select
                      id="admin-rp-target-pack"
                      value={rpTargetPackId}
                      onChange={(e) => {
                        setRpTargetPackId(e.target.value);
                        setRpTargetPrizeIds([]);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                    >
                      <option value="">All Packs (Universal Chances)</option>
                      {packs.map((p) => (
                        <option key={p.id} value={p.id}>
                          Only Pack: {p.name} ({p.series})
                        </option>
                      ))}
                    </select>

                    {rpTargetPackId && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-[#141418]/70">
                          指定奖品范围（可选，不勾则可抽该卡包全部奖品）
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/12">
                          {prizes
                            .filter((pr) => pr.packId === rpTargetPackId)
                            .map((pr) => {
                              const checked = rpTargetPrizeIds.includes(pr.id);
                              return (
                                <label
                                  key={pr.id}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                                    checked
                                      ? 'bg-[#FFD6E8] border-[#141418] font-semibold'
                                      : 'bg-white border-[#141418]/15'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setRpTargetPrizeIds((prev) =>
                                        checked
                                          ? prev.filter((id) => id !== pr.id)
                                          : [...prev, pr.id]
                                      )
                                    }
                                    className="w-3 h-3 accent-[#D9383A]"
                                  />
                                  <span className="truncate max-w-[130px]">
                                    {pr.name?.trim() || 'Collector Prize'}
                                  </span>
                                </label>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="admin-rp-ends-at" className="block text-xs font-bold text-[#141418]/80">
                      End Time (Optional)
                    </label>
                    <input
                      id="admin-rp-ends-at"
                      type="datetime-local"
                      value={rpEndsAtLocal}
                      onChange={(e) => setRpEndsAtLocal(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="admin-rp-upload" className="block text-xs font-bold text-[#141418]/80">
                        Red Packet Artwork
                      </label>
                      {rpImage !== RED_PACKET_IMAGE && (
                        <button
                          type="button"
                          onClick={() => setRpImage(RED_PACKET_IMAGE)}
                          className="text-xs text-[#3C8EC9] cursor-pointer"
                        >
                          Use Default Replica
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-14 aspect-[853/1844] rounded-xl border border-[#141418]/20 overflow-hidden bg-white shrink-0">
                        <SafeArtwork
                          src={rpImage}
                          alt="Red packet preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <input
                        id="admin-rp-upload"
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleRpFileChange(e, setRpImage)}
                        className="block w-full text-xs file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border file:border-[#141418]/25 file:bg-[#FFD6E8] file:text-[#141418] file:font-semibold file:cursor-pointer"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rpIsActive}
                      onChange={(e) => setRpIsActive(e.target.checked)}
                      className="w-4 h-4 accent-[#D9383A]"
                    />
                    Activate Red Packet immediately
                  </label>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#D9383A] hover:bg-[#C62F31] text-[#FFF4D6] font-bold cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Publish Red Packet Event
                  </button>
                </form>

                <div className="xl:col-span-7 space-y-4">
                  <h2 className="text-xl text-[#141418]">
                    Red Packet Campaigns ({redPackets.length})
                  </h2>

                  {redPackets.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-[#141418]/12 p-8 text-center text-sm text-[#141418]/70">
                      No Red Packet events yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {redPackets.map((rp) => {
                        const range = normalizeRedPacketRange(rp.minChances, rp.maxChances);
                        const rangeText =
                          range.min === range.max
                            ? `${range.min} Chance`
                            : `${range.min}–${range.max} Chances`;

                        return (
                          <div
                            key={rp.id}
                            className="bg-white rounded-2xl border border-[#141418]/12 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-12 aspect-[853/1844] rounded-xl border border-[#141418]/15 overflow-hidden bg-white shrink-0">
                                <SafeArtwork
                                  src={rp.imageUrl}
                                  alt={rp.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="px-2 py-0.5 rounded-md bg-[#FFD6E8] font-medium">
                                    {rangeText}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-[#E3F4FF] tabular-nums">
                                    Max {rp.maxClaimsPerUser}/user
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-[#EAE2FF] tabular-nums">
                                    Claimed: {rp.claimedCount}
                                    {rp.totalStock ? ` / ${rp.totalStock}` : ''}
                                  </span>
                                  {rp.targetPackId && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#FFF2B2] font-semibold">
                                      限定：{packs.find((p) => p.id === rp.targetPackId)?.name || rp.targetPackId}
                                      {rp.targetPrizeIds?.length
                                        ? ` (${rp.targetPrizeIds.length} 奖品)`
                                        : ''}
                                    </span>
                                  )}
                                </div>
                                <div className="text-base font-bold text-[#141418] truncate">
                                  {rp.title}
                                </div>
                                <div className="text-xs text-[#141418]/65 truncate">
                                  {formatPackCountdown(rp.endsAt)}
                                  {rp.subtitle ? ` · ${rp.subtitle}` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openRedPacketModal(rp.id)}
                                className="px-3 py-1.5 rounded-xl bg-[#FFF2B2] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                              >
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditRedPacketModal(rp)}
                                aria-label={`Edit red packet ${rp.title}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs font-semibold cursor-pointer hover:bg-[#E3F4FF]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleRedPacketActive(rp.id)}
                                className={`px-3 py-1.5 rounded-xl border border-[#141418]/20 text-xs font-semibold cursor-pointer ${
                                  rp.isActive ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                                }`}
                              >
                                {rp.isActive ? 'Active' : 'Paused'}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteRedPacket(rp.id)}
                                aria-label={`Delete red packet ${rp.title}`}
                                className="p-2 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-3">
                    <h3 className="text-base font-bold text-[#141418]">
                      Recent Claims &amp; Revoke ({redPacketClaims.length})
                    </h3>
                    {redPacketClaims.length === 0 ? (
                      <p className="text-xs text-[#141418]/65 py-2">
                        No customers have opened a Red Packet yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#141418]/10 max-h-96 overflow-y-auto">
                        {redPacketClaims.slice(0, 30).map((c) => {
                          const targetPack = c.targetPackId
                            ? packs.find((p) => p.id === c.targetPackId) || null
                            : null;
                          const reasonVal = revokeReasonMap[c.id] ?? '';
                          const errVal = revokeErrorMap[c.id] ?? '';
                          return (
                            <div key={c.id} className="py-3 space-y-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#141418] truncate flex flex-wrap items-center gap-1.5">
                                    <span>
                                      {c.userName} · {c.campaignTitle}
                                    </span>
                                    {targetPack && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#E3F4FF] text-[10px] font-bold">
                                        {targetPack.name}
                                        {c.targetPrizeIds?.length
                                          ? ` (${c.targetPrizeIds.length}奖品)`
                                          : ''}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[#141418]/60">
                                    {new Date(c.createdAt).toLocaleString()}
                                  </div>
                                </div>
                                {c.revoked ? (
                                  <span className="px-2.5 py-1 rounded-lg bg-[#FFD6E8] text-[#B91C1C] font-bold shrink-0">
                                    已收回 · {c.revokedReason}
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg bg-[#FFF2B2] text-[#141418] font-bold tabular-nums shrink-0">
                                    +{c.chancesAwarded} Chances
                                  </span>
                                )}
                              </div>

                              {!c.revoked && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    aria-label={`Revoke reason for ${c.userName} claim ${c.id}`}
                                    placeholder="必填收回理由（如：重复领取/活动取消）..."
                                    value={reasonVal}
                                    onChange={(e) => {
                                      setRevokeReasonMap((prev) => ({
                                        ...prev,
                                        [c.id]: e.target.value,
                                      }));
                                      if (errVal) {
                                        setRevokeErrorMap((prev) => ({
                                          ...prev,
                                          [c.id]: '',
                                        }));
                                      }
                                    }}
                                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeRedPacketClaim(c.id)}
                                    className="px-3 py-1.5 rounded-xl bg-[#FFD6E8] hover:bg-[#FFC2DC] border border-[#D93A55]/40 text-[#B91C1C] text-xs font-bold cursor-pointer shrink-0"
                                  >
                                    收回次数
                                  </button>
                                  {errVal && (
                                    <span className="text-[11px] font-semibold text-[#D93A55] w-full">
                                      {errVal}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: UNIFIED USERS + WAREHOUSE REQUESTS + HISTORY HUB */}
          {tab === 'users' && (
            <div className="space-y-6">
              {/* Hub Controls Bar */}
              <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl text-[#141418] flex items-center gap-2">
                      Users, Warehouse Requests &amp; History
                      {pendingWarehouseCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D93A55] text-white text-xs font-bold tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                          {pendingWarehouseCount} Unhandled
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-[#141418]/70 mt-0.5">
                      管理用户头像、昵称、密码、代签签到、查看并处理仓库发货/兑换码申请，添加或扣除次数须填写理由。
                    </p>
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-[#141418]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      aria-label="Search users"
                      placeholder="搜索用户名字或邮箱..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setUsersViewMode('ALL')}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      usersViewMode === 'ALL'
                        ? 'bg-[#9CD8FF] border-[#141418]'
                        : 'bg-[#FFFCF7] border-[#141418]/20'
                    }`}
                  >
                    All Users ({usersDirectory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsersViewMode('UNHANDLED')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      usersViewMode === 'UNHANDLED'
                        ? 'bg-[#FFD6E8] border-[#141418]'
                        : 'bg-[#FFFCF7] border-[#141418]/20'
                    }`}
                  >
                    {pendingWarehouseCount > 0 && (
                      <span className="w-2 h-2 rounded-full bg-[#D93A55] animate-pulse" />
                    )}
                    Unhandled Requests ({pendingWarehouseCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsersViewMode('HISTORY')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      usersViewMode === 'HISTORY'
                        ? 'bg-[#EAE2FF] border-[#141418]'
                        : 'bg-[#FFFCF7] border-[#141418]/20'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Full History (流水 {ledger.length})
                  </button>
                </div>
              </div>

              {/* Quick Unhandled Warehouse Queue (Shown when pending > 0 in UNHANDLED or ALL mode) */}
              {usersViewMode !== 'HISTORY' && pendingWarehouseCount > 0 && (
                <div className="bg-white rounded-3xl border border-[#D93A55]/35 shadow-xs p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D93A55] animate-pulse" />
                    <h3 className="text-base font-bold text-[#141418]">
                      Pending Warehouse Requests ({pendingWarehouseCount})
                    </h3>
                  </div>

                  <div className="divide-y divide-[#141418]/10">
                    {pendingWarehouseItems.map((item) => {
                      const trackingVal = trackingDrafts[item.id] ?? '';
                      const codeVal = codeDrafts[item.id] ?? '';
                      return (
                        <div
                          key={item.id}
                          className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="w-12 aspect-[3/4] rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] p-0.5 shrink-0">
                              <SafeArtwork
                                src={item.prizeImageUrl}
                                alt="Pending request prize"
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-[#141418]">
                                  {item.userName}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-[#FFD6E8] text-[#B91C1C] text-[11px] font-bold">
                                  {getWarehouseStatusLabel(item.status)}
                                </span>
                                <span className="text-xs text-[#141418]/65">
                                  {item.packName}
                                </span>
                              </div>
                              {item.status === 'shipping_requested' && (
                                <div className="text-xs text-[#141418]/80">
                                  Ship to: <strong>{item.recipientName}</strong> ({item.recipientPhone}) ·{' '}
                                  {item.shippingAddress}
                                  {item.shippingNote ? ` · Note: ${item.shippingNote}` : ''}
                                </div>
                              )}
                              {item.status === 'code_requested' && (
                                <div className="text-xs text-[#141418]/80">
                                  Requested Redemption Code
                                  {item.requestNote ? ` · Note: ${item.requestNote}` : ''}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {item.status === 'shipping_requested' && (
                              <>
                                <input
                                  type="text"
                                  aria-label={`Queue tracking for ${item.id}`}
                                  placeholder="Tracking / Courier..."
                                  value={trackingVal}
                                  onChange={(e) =>
                                    setTrackingDrafts((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs w-40"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    fulfillWarehouseShipping(item.id, trackingVal);
                                    setTrackingDrafts((prev) => ({ ...prev, [item.id]: '' }));
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/25 text-xs font-semibold cursor-pointer"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  Mark Shipped
                                </button>
                              </>
                            )}
                            {item.status === 'code_requested' && (
                              <>
                                <input
                                  type="text"
                                  aria-label={`Queue redemption code for ${item.id}`}
                                  placeholder="Enter redemption code..."
                                  value={codeVal}
                                  onChange={(e) =>
                                    setCodeDrafts((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs w-40"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    fulfillWarehouseCode(item.id, codeVal);
                                    setCodeDrafts((prev) => ({ ...prev, [item.id]: '' }));
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFD6E8] border border-[#141418]/25 text-xs font-semibold cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  Issue Code
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Users List (With Inline Chances+Reason, Profile/Password/CheckIn, Warehouse, History) */}
              {usersViewMode !== 'HISTORY' && (
                <div className="space-y-4">
                  {filteredUsersDirectory.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-[#141418]/12 p-10 text-center text-sm text-[#141418]/70">
                      {usersViewMode === 'UNHANDLED'
                        ? '目前没有未处理的仓库申请。'
                        : '没有找到匹配的用户。'}
                    </div>
                  ) : (
                    filteredUsersDirectory.map((u) => {
                      const userWarehouse = warehouseItems.filter((w) => w.uid === u.uid);
                      const userPendingCount = userWarehouse.filter(
                        (w) =>
                          w.status === 'shipping_requested' || w.status === 'code_requested'
                      ).length;
                      const userLedger = ledger.filter((entry) => entry.uid === u.uid);
                      const activeSubTab: UserCardSubTab =
                        userSubTabMap[u.uid] ??
                        (usersViewMode === 'UNHANDLED' ? 'warehouse' : 'profile');

                      const customAmount = chanceAmountMap[u.uid] ?? '3';
                      const customNote = chanceNoteMap[u.uid] ?? '';
                      const reasonError = chanceReasonErrorMap[u.uid] ?? '';
                      const banReason = banReasonMap[u.uid] ?? '';
                      const draftName = editNameMap[u.uid] ?? u.displayName;
                      const draftAvatar = editAvatarMap[u.uid] ?? (u.avatarUrl ?? '');
                      const draftPassword = editPasswordMap[u.uid] ?? '';

                      return (
                        <div
                          key={u.uid}
                          className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-5 space-y-4"
                        >
                          {/* User Card Header */}
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 rounded-full border border-[#141418]/20 bg-[#EAE2FF] overflow-hidden flex items-center justify-center shrink-0">
                                {u.avatarUrl ? (
                                  <SafeArtwork
                                    src={u.avatarUrl}
                                    alt={u.displayName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-base font-bold text-[#141418]">
                                    {(u.displayName?.[0] || 'C').toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-base font-bold text-[#141418]">
                                    {u.displayName}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-[#EAE2FF] text-xs font-semibold">
                                    {u.role}
                                  </span>
                                  {u.banned ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFD6E8] text-xs text-[#B91C1C]">
                                      <Ban className="w-3 h-3" />
                                      Banned
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E3F4FF] text-xs">
                                      <CheckCircle2 className="w-3 h-3 text-[#3C8EC9]" />
                                      Active
                                    </span>
                                  )}
                                  {userPendingCount > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D93A55] text-white text-[11px] font-bold">
                                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                      {userPendingCount} Pending
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[#141418]/65 mt-0.5 truncate">
                                  {u.email} · 连续签到 {u.checkInStreak ?? 0} 天
                                  {u.banned && u.banReason ? ` · Ban Reason: ${u.banReason}` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/15 text-xs">
                                <Ticket className="w-3.5 h-3.5 text-[#3C8EC9]" />
                                <span className="tabular-nums font-bold">{u.drawChances}</span>
                                <span>Chances</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleUserRole(u.uid)}
                                className="px-3 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs font-semibold cursor-pointer hover:bg-[#EAE2FF]"
                              >
                                Switch Role
                              </button>
                            </div>
                          </div>

                          {/* Per-User Workspace Tabs */}
                          <div className="flex flex-wrap gap-1.5 border-b border-[#141418]/10 pb-3">
                            <button
                              type="button"
                              onClick={() =>
                                setUserSubTabMap((prev) => ({ ...prev, [u.uid]: 'profile' }))
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                activeSubTab === 'profile'
                                  ? 'bg-[#9CD8FF] text-[#141418]'
                                  : 'bg-[#F4F2EE] text-[#141418]/75'
                              }`}
                            >
                              <UserCog className="w-3.5 h-3.5" />
                              Chances &amp; Profile
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setUserSubTabMap((prev) => ({ ...prev, [u.uid]: 'warehouse' }))
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                activeSubTab === 'warehouse'
                                  ? 'bg-[#9CD8FF] text-[#141418]'
                                  : 'bg-[#F4F2EE] text-[#141418]/75'
                              }`}
                            >
                              <PackageOpen className="w-3.5 h-3.5" />
                              Warehouse ({userWarehouse.length})
                              {userPendingCount > 0 && (
                                <span className="w-2 h-2 rounded-full bg-[#D93A55]" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setUserSubTabMap((prev) => ({ ...prev, [u.uid]: 'history' }))
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                activeSubTab === 'history'
                                  ? 'bg-[#9CD8FF] text-[#141418]'
                                  : 'bg-[#F4F2EE] text-[#141418]/75'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              History ({userLedger.length})
                            </button>
                          </div>

                          {/* INNER TAB 1: CHANCES (WITH REQUIRED REASON) + PROFILE EDITOR + CHECK-IN */}
                          {activeSubTab === 'profile' && (
                            <div className="space-y-4">
                              {/* Draw Chances Adjuster with Required Reason */}
                              <div className="p-3.5 rounded-2xl bg-[#FFFCF7] border border-[#141418]/12 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#141418]">
                                    添加 / 扣除抽奖次数（必须填写理由）
                                  </span>
                                  {reasonError && (
                                    <span className="text-xs font-semibold text-[#D93A55]">
                                      {reasonError}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    placeholder="必填理由：如 活动补偿 / 管理员扣除..."
                                    aria-label={`Chance reason for ${u.displayName}`}
                                    value={customNote}
                                    onChange={(e) => {
                                      setChanceNoteMap((prev) => ({
                                        ...prev,
                                        [u.uid]: e.target.value,
                                      }));
                                      if (reasonError) {
                                        setChanceReasonErrorMap((prev) => ({
                                          ...prev,
                                          [u.uid]: '',
                                        }));
                                      }
                                    }}
                                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleAdminAdjustChances(u.uid, 1)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    +1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminAdjustChances(u.uid, 5)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    +5
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminAdjustChances(u.uid, 10)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    +10
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminAdjustChances(u.uid, -1)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    -1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAdminAdjustChances(u.uid, -5)}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    -5
                                  </button>
                                  <input
                                    type="number"
                                    aria-label={`Custom chances for ${u.displayName}`}
                                    value={customAmount}
                                    onChange={(e) =>
                                      setChanceAmountMap((prev) => ({
                                        ...prev,
                                        [u.uid]: e.target.value,
                                      }))
                                    }
                                    className="w-16 px-2 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const parsed = Number.parseInt(customAmount, 10);
                                      if (!Number.isNaN(parsed) && parsed !== 0) {
                                        handleAdminAdjustChances(u.uid, parsed);
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                  >
                                    Apply
                                  </button>
                                </div>
                              </div>

                              {/* Admin Profile, Avatar, Password & Check-In Controls */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                {/* Name + Avatar */}
                                <div className="p-3.5 rounded-2xl bg-[#FFFCF7] border border-[#141418]/12 space-y-2.5">
                                  <div className="text-xs font-bold text-[#141418]">
                                    修改名字与头像
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      aria-label={`Edit name for ${u.displayName}`}
                                      placeholder="用户昵称"
                                      value={draftName}
                                      onChange={(e) =>
                                        setEditNameMap((prev) => ({
                                          ...prev,
                                          [u.uid]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        adminUpdateUserProfile(u.uid, {
                                          displayName: draftName,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      Save Name
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      type="text"
                                      aria-label={`Avatar URL for ${u.displayName}`}
                                      placeholder="头像图片 URL..."
                                      value={draftAvatar}
                                      onChange={(e) =>
                                        setEditAvatarMap((prev) => ({
                                          ...prev,
                                          [u.uid]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs"
                                    />
                                    <label className="px-2.5 py-1.5 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 text-xs font-semibold cursor-pointer">
                                      上传头像
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => handleUserAvatarFileChange(u.uid, e)}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        adminUpdateUserProfile(u.uid, {
                                          avatarUrl: draftAvatar,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                    >
                                      Save Avatar
                                    </button>
                                  </div>
                                </div>

                                {/* Password + Check-In + Ban */}
                                <div className="p-3.5 rounded-2xl bg-[#FFFCF7] border border-[#141418]/12 space-y-2.5">
                                  <div className="text-xs font-bold text-[#141418]">
                                    修改密码 · 签到 · 封禁
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="password"
                                      aria-label={`New password for ${u.displayName}`}
                                      placeholder="新密码（至少 6 位）"
                                      value={draftPassword}
                                      onChange={(e) =>
                                        setEditPasswordMap((prev) => ({
                                          ...prev,
                                          [u.uid]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await adminUpdateUserProfile(u.uid, {
                                          password: draftPassword,
                                        });
                                        if (ok) {
                                          setEditPasswordMap((prev) => ({
                                            ...prev,
                                            [u.uid]: '',
                                          }));
                                        }
                                      }}
                                      className="px-3 py-1.5 rounded-xl bg-[#EAE2FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      Update Password
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => adminTriggerUserCheckIn(u.uid, 'today')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFF2B2] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                    >
                                      <CalendarCheck className="w-3.5 h-3.5" />
                                      帮用户签到 (+1/+2)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        adminTriggerUserCheckIn(u.uid, 'reset_today')
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      重置今日签到
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {!u.banned && (
                                      <input
                                        type="text"
                                        placeholder="Ban reason (optional)"
                                        aria-label={`Ban reason for ${u.displayName}`}
                                        value={banReason}
                                        onChange={(e) =>
                                          setBanReasonMap((prev) => ({
                                            ...prev,
                                            [u.uid]: e.target.value,
                                          }))
                                        }
                                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#141418]/20 text-xs"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => toggleBanUser(u.uid, banReason)}
                                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#141418]/20 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                                        u.banned
                                          ? 'bg-[#E3F4FF] text-[#141418]'
                                          : 'bg-[#FFD6E8] text-[#B91C1C]'
                                      }`}
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      {u.banned ? 'Unban User' : 'Ban User'}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* INNER TAB 2: PER-USER WAREHOUSE & REQUESTS */}
                          {activeSubTab === 'warehouse' && (
                            <div className="space-y-3">
                              {userWarehouse.length === 0 ? (
                                <p className="text-xs text-[#141418]/65 py-4">
                                  该用户仓库暂无奖品记录。
                                </p>
                              ) : (
                                <div className="divide-y divide-[#141418]/10">
                                  {userWarehouse.map((item) => {
                                    const trackingVal = trackingDrafts[item.id] ?? '';
                                    const codeVal = codeDrafts[item.id] ?? '';
                                    const isPending =
                                      item.status === 'shipping_requested' ||
                                      item.status === 'code_requested';
                                    return (
                                      <div
                                        key={item.id}
                                        className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                      >
                                        <div className="flex items-start gap-3 min-w-0">
                                          <div className="w-12 aspect-[3/4] rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] p-0.5 shrink-0">
                                            <SafeArtwork
                                              src={item.prizeImageUrl}
                                              alt={item.packName}
                                              className="w-full h-full object-contain"
                                            />
                                          </div>
                                          <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="text-xs font-bold text-[#141418]">
                                                {item.packName}
                                              </span>
                                              <span
                                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                                  isPending
                                                    ? 'bg-[#FFD6E8] text-[#B91C1C]'
                                                    : 'bg-[#EAE2FF] text-[#141418]'
                                                }`}
                                              >
                                                {getWarehouseStatusLabel(item.status)}
                                              </span>
                                            </div>
                                            {(item.status === 'shipping_requested' ||
                                              item.status === 'shipped') && (
                                              <div className="text-xs text-[#141418]/75">
                                                Ship to: {item.recipientName} ({item.recipientPhone}) ·{' '}
                                                {item.shippingAddress}
                                                {item.trackingNumber
                                                  ? ` · Tracking: ${item.trackingNumber}`
                                                  : ''}
                                              </div>
                                            )}
                                            {item.status === 'code_requested' && (
                                              <div className="text-xs text-[#141418]/75">
                                                Requested Code
                                                {item.requestNote ? ` · ${item.requestNote}` : ''}
                                              </div>
                                            )}
                                            {item.status === 'code_issued' &&
                                              item.redemptionCode && (
                                                <div className="text-xs text-[#3C8EC9] font-semibold">
                                                  Code: {item.redemptionCode}
                                                </div>
                                              )}
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                          {(item.status === 'shipping_requested' ||
                                            item.status === 'stored') && (
                                            <>
                                              <input
                                                type="text"
                                                aria-label={`Tracking number for ${item.id}`}
                                                placeholder="Tracking..."
                                                value={trackingVal}
                                                onChange={(e) =>
                                                  setTrackingDrafts((prev) => ({
                                                    ...prev,
                                                    [item.id]: e.target.value,
                                                  }))
                                                }
                                                className="px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs w-36"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  fulfillWarehouseShipping(item.id, trackingVal);
                                                  setTrackingDrafts((prev) => ({
                                                    ...prev,
                                                    [item.id]: '',
                                                  }));
                                                }}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#9CD8FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                              >
                                                <Truck className="w-3.5 h-3.5" />
                                                Mark Shipped
                                              </button>
                                            </>
                                          )}
                                          {(item.status === 'code_requested' ||
                                            item.status === 'stored') && (
                                            <>
                                              <input
                                                type="text"
                                                aria-label={`Redemption code for ${item.id}`}
                                                placeholder="Code..."
                                                value={codeVal}
                                                onChange={(e) =>
                                                  setCodeDrafts((prev) => ({
                                                    ...prev,
                                                    [item.id]: e.target.value,
                                                  }))
                                                }
                                                className="px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs w-36"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  fulfillWarehouseCode(item.id, codeVal);
                                                  setCodeDrafts((prev) => ({
                                                    ...prev,
                                                    [item.id]: '',
                                                  }));
                                                }}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                                              >
                                                <KeyRound className="w-3.5 h-3.5" />
                                                Issue Code
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* INNER TAB 3: PER-USER HISTORY */}
                          {activeSubTab === 'history' && (
                            <div className="space-y-2">
                              {userLedger.length === 0 ? (
                                <p className="text-xs text-[#141418]/65 py-4">
                                  该用户暂无流水记录。
                                </p>
                              ) : (
                                <div className="divide-y divide-[#141418]/10 max-h-72 overflow-y-auto">
                                  {userLedger.map((entry) => (
                                    <div
                                      key={entry.id}
                                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-semibold text-[#141418]">
                                          {entry.note}
                                        </div>
                                        <div className="text-[11px] text-[#141418]/60">
                                          {new Date(entry.createdAt).toLocaleString()} · By:{' '}
                                          {entry.actorName}
                                        </div>
                                      </div>
                                      <div className="text-right shrink-0 tabular-nums">
                                        <div
                                          className={
                                            entry.deltaChances > 0
                                              ? 'text-[#3C8EC9] font-bold'
                                              : entry.deltaChances < 0
                                              ? 'text-[#D93A55] font-bold'
                                              : 'text-[#141418]/60'
                                          }
                                        >
                                          {entry.deltaChances > 0
                                            ? `+${entry.deltaChances}`
                                            : entry.deltaChances}{' '}
                                          chances
                                        </div>
                                        <div className="text-[11px] text-[#141418]/55">
                                          Bal: {entry.balanceAfter}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* FULL LEDGER HISTORY (Shown when HISTORY mode selected or directly inside the merged hub) */}
              {usersViewMode === 'HISTORY' && (
                <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#141418]">
                        Activity Ledger (全站流水记录)
                      </h3>
                      <p className="text-xs text-[#141418]/70 mt-0.5">
                        Complete chronological record of draws, check-ins, chance adjustments with reasons, and warehouse fulfillments.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['ALL', 'All'],
                          ['PACK_DRAW', 'Draws'],
                          ['DAILY_CHECK_IN', 'Check-In'],
                          ['WELCOME_FREE_PACK', 'Free Pack'],
                          ['RED_PACKET_CLAIM', 'Red Packets'],
                          ['RED_PACKET_REVOKE', 'RP Revoke'],
                          ['DRAW_MILESTONE_BONUS', 'Milestone'],
                          ['GRANT_CHANCES', 'Chance Grants'],
                          ['WAREHOUSE_SHIP_REQUEST', 'Ship Req'],
                          ['WAREHOUSE_CODE_REQUEST', 'Code Req'],
                          ['WAREHOUSE_FULFILL', 'Fulfilled'],
                          ['BAN_USER', 'Bans'],
                        ] as [LedgerFilter, string][]
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setLedgerFilter(key)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            ledgerFilter === key
                              ? 'bg-[#9CD8FF] border-[#141418]'
                              : 'bg-[#FFFCF7] border-[#141418]/15'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredLedger.length === 0 ? (
                    <p className="text-sm text-[#141418]/70 py-8 text-center">
                      No ledger entries match this filter yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[#141418]/20 text-xs text-[#141418]/65">
                            <th className="py-2.5 pr-3">Time</th>
                            <th className="py-2.5 pr-3">Type</th>
                            <th className="py-2.5 pr-3">Customer</th>
                            <th className="py-2.5 pr-3">Pack / Prize</th>
                            <th className="py-2.5 pr-3">Chances</th>
                            <th className="py-2.5 pr-3">Balance</th>
                            <th className="py-2.5">Reason / Note / Actor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#141418]/10">
                          {filteredLedger.map((entry) => (
                            <tr key={entry.id} className="align-middle">
                              <td className="py-3 pr-3 text-xs text-[#141418]/65 whitespace-nowrap">
                                {new Date(entry.createdAt).toLocaleString()}
                              </td>
                              <td className="py-3 pr-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-semibold ${
                                    entry.type === 'PACK_DRAW' || entry.type === 'WAREHOUSE_FULFILL'
                                      ? 'bg-[#E3F4FF]'
                                      : entry.type === 'RED_PACKET_CLAIM' ||
                                        entry.type === 'DAILY_CHECK_IN'
                                      ? 'bg-[#FFF2B2]'
                                      : entry.type === 'WELCOME_FREE_PACK'
                                      ? 'bg-[#FFD6E8]'
                                      : 'bg-[#EAE2FF]'
                                  }`}
                                >
                                  {entry.type === 'PACK_DRAW'
                                    ? 'Draw'
                                    : entry.type === 'DAILY_CHECK_IN'
                                    ? 'Check-In'
                                    : entry.type === 'WELCOME_FREE_PACK'
                                    ? 'Free Pack'
                                    : entry.type === 'RED_PACKET_CLAIM'
                                    ? 'Red Packet'
                                    : entry.type === 'RED_PACKET_REVOKE'
                                    ? 'RP Revoke'
                                    : entry.type === 'DRAW_MILESTONE_BONUS'
                                    ? 'Milestone'
                                    : entry.type === 'GRANT_CHANCES'
                                    ? 'Grant'
                                    : entry.type === 'WAREHOUSE_SHIP_REQUEST'
                                    ? 'Ship Req'
                                    : entry.type === 'WAREHOUSE_CODE_REQUEST'
                                    ? 'Code Req'
                                    : entry.type === 'WAREHOUSE_FULFILL'
                                    ? 'Fulfilled'
                                    : entry.type === 'BAN_USER'
                                    ? 'Ban'
                                    : 'Unban'}
                                </span>
                              </td>
                              <td className="py-3 pr-3">
                                <div className="text-sm font-medium text-[#141418]">
                                  {entry.userName}
                                </div>
                                <div className="text-xs text-[#141418]/60">{entry.userEmail}</div>
                              </td>
                              <td className="py-3 pr-3">
                                {entry.packName || entry.prizeImageUrl ? (
                                  <div className="flex items-center gap-2">
                                    {entry.prizeImageUrl && (
                                      <div className="w-9 aspect-[3/4] rounded-md border border-[#141418]/15 overflow-hidden bg-transparent p-0.5 shrink-0">
                                        <SafeArtwork
                                          src={entry.prizeImageUrl}
                                          alt="Prize"
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                    )}
                                    <span className="text-xs text-[#141418]">
                                      {entry.packName || 'CRE Pack'}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[#141418]/50">—</span>
                                )}
                              </td>
                              <td className="py-3 pr-3 tabular-nums whitespace-nowrap">
                                <span
                                  className={
                                    entry.deltaChances > 0
                                      ? 'text-[#3C8EC9] font-semibold'
                                      : entry.deltaChances < 0
                                      ? 'text-[#D93A55] font-semibold'
                                      : 'text-[#141418]/60'
                                  }
                                >
                                  {entry.deltaChances > 0
                                    ? `+${entry.deltaChances}`
                                    : entry.deltaChances}
                                </span>
                              </td>
                              <td className="py-3 pr-3 tabular-nums whitespace-nowrap">
                                {entry.balanceAfter}
                              </td>
                              <td className="py-3">
                                <div className="text-xs text-[#141418]">{entry.note}</div>
                                <div className="text-[11px] text-[#141418]/55">
                                  By: {entry.actorName}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: IMAGE-ONLY POPUP BANNERS */}
          {tab === 'banners' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreateBanner}
                className="xl:col-span-5 bg-white rounded-3xl border border-[#141418]/12 shadow-xs p-6 space-y-4"
              >
                <div>
                  <h2 className="text-xl text-[#141418]">Add Image Popup Banner</h2>
                  <p className="text-xs text-[#141418]/65 mt-0.5">
                    弹窗只显示活动图片（无叠加文字），同时自动同步到个人主页 IG 活动 Story 圈圈。
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="banner-upload" className="block text-xs font-bold text-[#141418]/80">
                    Upload Banner Image (必填)
                  </label>
                  <input
                    id="banner-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleBannerFileChange}
                    className="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-[#141418]/25 file:bg-[#9CD8FF] file:text-[#141418] file:font-semibold file:cursor-pointer"
                  />
                  <input
                    type="text"
                    inputMode="url"
                    aria-label="Banner image URL"
                    value={bannerImage}
                    onChange={(e) => setBannerImage(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                  />
                  {bannerImage && (
                    <div className="aspect-[16/10] w-full rounded-2xl border border-[#141418]/20 overflow-hidden bg-[#FFFCF7]">
                      <SafeArtwork
                        src={bannerImage}
                        alt="Popup banner preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="banner-label" className="block text-xs font-bold text-[#141418]/80">
                      Internal Label (仅后台识别)
                    </label>
                    <input
                      id="banner-label"
                      type="text"
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="e.g. 新年活动海报"
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="banner-target" className="block text-xs font-bold text-[#141418]/80">
                      Click Target
                    </label>
                    <select
                      id="banner-target"
                      value={bannerTargetView}
                      onChange={(e) => setBannerTargetView(e.target.value as 'packs' | 'home')}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-xs"
                    >
                      <option value="packs">Open Packs Page</option>
                      <option value="home">Stay on Home</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#9CD8FF] hover:bg-[#84CEFF] font-bold cre-outline cre-shadow-sm cre-btn-press cursor-pointer text-sm"
                >
                  Publish Image Banner
                </button>
              </form>

              <div className="xl:col-span-7 space-y-4">
                <h2 className="text-xl text-[#141418]">Managed Popup Banners ({banners.length})</h2>
                <div className="space-y-3">
                  {banners.map((b, idx) => (
                    <div
                      key={b.id}
                      className="bg-white rounded-2xl border border-[#141418]/12 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-24 aspect-[16/10] rounded-xl border border-[#141418]/15 overflow-hidden bg-[#FFFCF7] shrink-0">
                          <SafeArtwork
                            src={b.imageUrl}
                            alt={b.title || `Banner ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-bold text-[#141418] truncate">
                            {b.title?.trim() || `Event Banner #${idx + 1}`}
                          </div>
                          <div className="text-xs text-[#141418]/65">
                            Click → {b.targetView === 'packs' ? 'Packs Page' : 'Home'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openBannerModal(b.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAE2FF] border border-[#141418]/20 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBannerActive(b.id)}
                          className={`px-3 py-1.5 rounded-xl border border-[#141418]/20 text-xs font-semibold cursor-pointer ${
                            b.active ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                          }`}
                        >
                          {b.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBanner(b.id)}
                          aria-label={`Delete banner ${b.title || b.id}`}
                          className="p-2 rounded-xl bg-[#FFD6E8] border border-[#141418]/20 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: MULTI-PAGE VISUAL PAGE BUILDER */}
          {tab === 'builder' && <StackBlocksBuilder />}
        </div>
      </div>

      {/* EDIT PACK MODAL */}
      {editingPack && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit pack ${editingPack.name}`}
          className="fixed inset-0 z-50 bg-[#141418]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingPack(null)}
        >
          <form
            onSubmit={handleSavePackEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full max-h-[90vh] overflow-y-auto bg-white rounded-3xl cre-outline cre-shadow-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl text-[#141418]">Edit Pack</h2>
              <button
                type="button"
                onClick={() => setEditingPack(null)}
                aria-label="Close edit pack modal"
                className="w-9 h-9 rounded-xl bg-[#FFFCF7] cre-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-pack-name" className="block text-sm">
                Pack Name
              </label>
              <input
                id="edit-pack-name"
                type="text"
                value={editPackName}
                onChange={(e) => setEditPackName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-pack-series" className="block text-sm">
                Collection Series
              </label>
              <input
                id="edit-pack-series"
                type="text"
                value={editPackSeries}
                onChange={(e) => setEditPackSeries(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-pack-ends-at" className="block text-sm">
                End Time (Leave blank for Always Open)
              </label>
              <div className="flex gap-2">
                <input
                  id="edit-pack-ends-at"
                  type="datetime-local"
                  value={editPackEndsAtLocal}
                  onChange={(e) => setEditPackEndsAtLocal(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
                />
                {editPackEndsAtLocal && (
                  <button
                    type="button"
                    onClick={() => setEditPackEndsAtLocal('')}
                    className="px-3 py-2 rounded-xl bg-[#E3F4FF] cre-outline text-xs cursor-pointer"
                  >
                    Always Open
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-pack-fulfillment" className="block text-sm">
                Warehouse Claim Method (寄出 / 兑换码)
              </label>
              <select
                id="edit-pack-fulfillment"
                value={editPackFulfillment}
                onChange={(e) =>
                  setEditPackFulfillment(e.target.value as PrizeFulfillmentType)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              >
                <option value="shipping">Delivery Only (Only Request Shipping button)</option>
                <option value="code">Redemption Code Only (Only Redemption Code button)</option>
                <option value="both">Both (Let customer choose Ship or Code)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-pack-desc" className="block text-sm">
                Description
              </label>
              <textarea
                id="edit-pack-desc"
                rows={2}
                value={editPackDesc}
                onChange={(e) => setEditPackDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-pack-upload" className="block text-sm">
                Replace Pack Cover Image (Optional)
              </label>
              <input
                id="edit-pack-upload"
                type="file"
                accept="image/*"
                onChange={handleEditPackFileChange}
                className="block w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#E3F4FF] file:text-[#141418] file:cursor-pointer"
              />
              <input
                type="text"
                inputMode="url"
                aria-label="Edit pack image URL"
                value={editPackImage}
                onChange={(e) => setEditPackImage(e.target.value)}
                placeholder="Or paste image URL"
                className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
              />
              {editPackImage && (
                <div className="w-24 aspect-[3/4] rounded-xl cre-outline overflow-hidden cre-alpha-checker p-1">
                  <SafeArtwork
                    src={editPackImage}
                    alt="Edit pack preview"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF9E6] cre-outline space-y-2.5">
              <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editPackPityEnabled}
                  onChange={(e) => setEditPackPityEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#6A57F2]"
                />
                启用保底抽奖 (Pity Guarantee)
              </label>

              {editPackPityEnabled && (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div className="space-y-1">
                      <label htmlFor="edit-pack-pity-threshold" className="block text-xs font-bold">
                        抽几次保底
                      </label>
                      <input
                        id="edit-pack-pity-threshold"
                        type="number"
                        min="1"
                        max="500"
                        value={editPackPityThreshold}
                        onChange={(e) => setEditPackPityThreshold(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white cre-outline text-sm tabular-nums"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer pt-4">
                      <input
                        type="checkbox"
                        checked={editPackShowPityNotice}
                        onChange={(e) => setEditPackShowPityNotice(e.target.checked)}
                        className="w-4 h-4 accent-[#6A57F2]"
                      />
                      <span>显示保底通知/进度（不勾则静默保底）</span>
                    </label>
                  </div>

                  {editingPack && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[#141418]/75">
                        指定保底奖品（不勾则自动从最高稀有度中保底）
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-white border border-[#141418]/15">
                        {prizes
                          .filter((p) => p.packId === editingPack.id)
                          .map((p) => {
                            const checked = editPackPityPrizeIds.includes(p.id);
                            return (
                              <label
                                key={p.id}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                                  checked
                                    ? 'bg-[#FFF2B2] border-[#141418] font-semibold'
                                    : 'bg-[#FFFCF7] border-[#141418]/15'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setEditPackPityPrizeIds((prev) =>
                                      checked
                                        ? prev.filter((id) => id !== p.id)
                                        : [...prev, p.id]
                                    )
                                  }
                                  className="w-3 h-3 accent-[#6A57F2]"
                                />
                                <span className="truncate max-w-[130px]">
                                  {p.name?.trim() || 'Collector Prize'} ({normalizePrizeTier(p.tier)})
                                </span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={editPackIsActive}
                onChange={(e) => setEditPackIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#3C8EC9]"
              />
              Pack is Open for Draws
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingPack(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-sm cursor-pointer"
              >
                Save Pack Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT PRIZE MODAL */}
      {editingPrize && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit prize settings"
          className="fixed inset-0 z-50 bg-[#141418]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingPrize(null)}
        >
          <form
            onSubmit={handleSavePrizeEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full max-h-[90vh] overflow-y-auto bg-white rounded-3xl cre-outline cre-shadow-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl text-[#141418]">Edit Prize</h2>
              <button
                type="button"
                onClick={() => setEditingPrize(null)}
                aria-label="Close edit prize modal"
                className="w-9 h-9 rounded-xl bg-[#FFFCF7] cre-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-prize-pack" className="block text-sm">
                Pack Folder
              </label>
              <select
                id="edit-prize-pack"
                value={editPrizePackId}
                onChange={(e) => setEditPrizePackId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              >
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.series})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-prize-name" className="block text-sm">
                Prize Name
              </label>
              <input
                id="edit-prize-name"
                type="text"
                maxLength={80}
                value={editPrizeName}
                onChange={(e) => setEditPrizeName(e.target.value)}
                placeholder="e.g. Nimbus Cloud Drake"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-prize-price" className="block text-sm">
                  Prize Price
                </label>
                <input
                  id="edit-prize-price"
                  type="text"
                  maxLength={40}
                  value={editPrizePrice}
                  onChange={(e) => setEditPrizePrice(e.target.value)}
                  placeholder="e.g. RM 188"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-prize-tier" className="block text-sm">
                  Tier (等级)
                </label>
                <select
                  id="edit-prize-tier"
                  value={editPrizeTier}
                  onChange={(e) => setEditPrizeTier(e.target.value as PrizeTier)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                >
                  {PRIZE_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-prize-droprate" className="block text-sm">
                  Draw Chance %
                </label>
                <input
                  id="edit-prize-droprate"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={editPrizeDropRate}
                  onChange={(e) => setEditPrizeDropRate(e.target.value)}
                  placeholder="Auto (equal)"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-prize-fulfillment" className="block text-sm">
                  Claim Option
                </label>
                <select
                  id="edit-prize-fulfillment"
                  value={editPrizeFulfillment}
                  onChange={(e) =>
                    setEditPrizeFulfillment(e.target.value as PrizeFulfillmentType)
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                >
                  <option value="both">Ship or Code</option>
                  <option value="shipping">Shipping Only</option>
                  <option value="code">Redemption Code Only</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-prize-upload" className="block text-sm">
                Replace Prize Image (Optional)
              </label>
              <input
                id="edit-prize-upload"
                type="file"
                accept="image/*"
                onChange={handleEditPrizeFileChange}
                className="block w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#FFD6E8] file:text-[#141418] file:cursor-pointer"
              />
              <input
                type="text"
                inputMode="url"
                aria-label="Edit prize image URL"
                value={editPrizeImage}
                onChange={(e) => setEditPrizeImage(e.target.value)}
                placeholder="Or paste image URL"
                className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
              />
              {editPrizeImage && (
                <div className="w-24 aspect-[3/4] rounded-xl cre-outline overflow-hidden cre-alpha-checker p-1">
                  <SafeArtwork
                    src={editPrizeImage}
                    alt="Edit prize preview"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-[#EAE2FF]/50 cre-outline space-y-2.5">
              <div className="text-xs font-semibold text-[#141418] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                后台奖池调控 (Admin Rigging Controls)
              </div>
              <label className="flex items-start gap-2 text-xs text-[#141418] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editPrizeUndrawable}
                  onChange={(e) => setEditPrizeUndrawable(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#6A57F2]"
                />
                <span>
                  <strong>仅展示 · 抽不出 (Display-Only)</strong> — 顾客端仍显示概率，随机抽不中
                </span>
              </label>
              <div className="space-y-1">
                <label htmlFor="edit-prize-winner" className="block text-xs">
                  仅限指定用户可中 (搜索名字或邮箱 · Optional)
                </label>
                <SearchableUserPicker
                  id="edit-prize-winner"
                  ariaLabel="Search exclusive winner for editing prize"
                  users={usersDirectory}
                  value={editPrizeDesignatedWinnerUid}
                  onChange={setEditPrizeDesignatedWinnerUid}
                  allowClear
                  emptyLabel="All Users (Public Draw Pool)"
                  placeholder="输入用户名字或邮箱搜索..."
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingPrize(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-sm cursor-pointer"
              >
                Save Prize Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT RED PACKET MODAL */}
      {editingRedPacket && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit red packet ${editingRedPacket.title}`}
          className="fixed inset-0 z-50 bg-[#141418]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingRedPacket(null)}
        >
          <form
            onSubmit={handleSaveRedPacketEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full max-h-[90vh] overflow-y-auto bg-white rounded-3xl cre-outline cre-shadow-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl text-[#141418]">Edit Red Packet Event</h2>
              <button
                type="button"
                onClick={() => setEditingRedPacket(null)}
                aria-label="Close edit red packet modal"
                className="w-9 h-9 rounded-xl bg-[#FFFCF7] cre-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-rp-title" className="block text-sm">
                Event Title
              </label>
              <input
                id="edit-rp-title"
                type="text"
                maxLength={100}
                value={editRpTitle}
                onChange={(e) => setEditRpTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-rp-subtitle" className="block text-sm">
                Subtitle (Optional)
              </label>
              <input
                id="edit-rp-subtitle"
                type="text"
                maxLength={240}
                value={editRpSubtitle}
                onChange={(e) => setEditRpSubtitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-rp-min" className="block text-sm">
                  Min Chances
                </label>
                <input
                  id="edit-rp-min"
                  type="number"
                  min="1"
                  max="100"
                  value={editRpMinChances}
                  onChange={(e) => setEditRpMinChances(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-rp-max" className="block text-sm">
                  Max Chances
                </label>
                <input
                  id="edit-rp-max"
                  type="number"
                  min="1"
                  max="100"
                  value={editRpMaxChances}
                  onChange={(e) => setEditRpMaxChances(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-rp-limit" className="block text-sm">
                  Max Claims / User
                </label>
                <input
                  id="edit-rp-limit"
                  type="number"
                  min="1"
                  max="100"
                  value={editRpMaxClaimsPerUser}
                  onChange={(e) => setEditRpMaxClaimsPerUser(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-rp-stock" className="block text-sm">
                  Total Stock (Blank = Unlimited)
                </label>
                <input
                  id="edit-rp-stock"
                  type="number"
                  min="1"
                  max="1000000"
                  value={editRpTotalStock}
                  onChange={(e) => setEditRpTotalStock(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="edit-rp-ends-at" className="block text-sm">
                End Time (Leave blank for Always Open)
              </label>
              <div className="flex gap-2">
                <input
                  id="edit-rp-ends-at"
                  type="datetime-local"
                  value={editRpEndsAtLocal}
                  onChange={(e) => setEditRpEndsAtLocal(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
                />
                {editRpEndsAtLocal && (
                  <button
                    type="button"
                    onClick={() => setEditRpEndsAtLocal('')}
                    className="px-3 py-2 rounded-xl bg-[#E3F4FF] cre-outline text-xs cursor-pointer"
                  >
                    Always Open
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-rp-target-pack" className="block text-sm">
                Target Pack Scope (指定卡包 · Optional)
              </label>
              <select
                id="edit-rp-target-pack"
                value={editRpTargetPackId}
                onChange={(e) => {
                  setEditRpTargetPackId(e.target.value);
                  setEditRpTargetPrizeIds([]);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              >
                <option value="">All Packs (Universal Chances)</option>
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    Only Pack: {p.name} ({p.series})
                  </option>
                ))}
              </select>

              {editRpTargetPackId && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#141418]/75">
                    指定奖品范围（可选，不勾则可抽该卡包全部奖品）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/15">
                    {prizes
                      .filter((pr) => pr.packId === editRpTargetPackId)
                      .map((pr) => {
                        const checked = editRpTargetPrizeIds.includes(pr.id);
                        return (
                          <label
                            key={pr.id}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                              checked
                                ? 'bg-[#FFD6E8] border-[#141418] font-semibold'
                                : 'bg-white border-[#141418]/15'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setEditRpTargetPrizeIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== pr.id)
                                    : [...prev, pr.id]
                                )
                              }
                              className="w-3 h-3 accent-[#D9383A]"
                            />
                            <span className="truncate max-w-[130px]">
                              {pr.name?.trim() || 'Collector Prize'}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-rp-upload" className="block text-sm">
                Red Packet Artwork
              </label>
              <div className="flex items-center gap-3">
                <div className="w-14 aspect-[853/1844] rounded-xl cre-outline overflow-hidden bg-white shrink-0">
                  <SafeArtwork
                    src={editRpImage}
                    alt="Edit red packet preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <input
                  id="edit-rp-upload"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleRpFileChange(e, setEditRpImage)}
                  className="block w-full text-xs file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#FFD6E8] file:text-[#141418] file:cursor-pointer"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={editRpIsActive}
                onChange={(e) => setEditRpIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#D9383A]"
              />
              Red Packet Event is Active
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingRedPacket(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#D9383A] text-[#FFF4D6] cre-outline cre-shadow-sm text-sm cursor-pointer"
              >
                Save Red Packet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
