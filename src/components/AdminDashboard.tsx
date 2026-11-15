import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  ImagePlus,
  KeyRound,
  Layers,
  Megaphone,
  PackageOpen,
  Pencil,
  Percent,
  Plus,
  Shield,
  Ticket,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type {
  LedgerEntryType,
  Pack,
  PackPrize,
  PrizeFulfillmentType,
} from '../types/cre';
import {
  formatPackCountdown,
  formatPrizeProbability,
  getFulfillmentLabel,
  getPrizeNormalizedProbabilities,
  getWarehouseStatusLabel,
} from '../utils/drawLogic';
import { processImageFileUpload } from '../utils/imageUpload';
import { SafeArtwork } from './CreLogo';

type AdminTab = 'packs' | 'prizes' | 'warehouse' | 'users' | 'ledger' | 'banners';
type LedgerFilter = 'ALL' | LedgerEntryType;
type WarehouseAdminFilter = 'PENDING' | 'ALL' | 'COMPLETED';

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
    usersDirectory,
    setActiveView,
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
    fulfillWarehouseShipping,
    fulfillWarehouseCode,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('packs');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Pack form state
  const [packName, setPackName] = useState('');
  const [packSeries, setPackSeries] = useState('');
  const [packDesc, setPackDesc] = useState('');
  const [packEndsAtLocal, setPackEndsAtLocal] = useState('');
  const [packIsActive, setPackIsActive] = useState(true);
  const [packImage, setPackImage] = useState('');
  const [packDeadlineDrafts, setPackDeadlineDrafts] = useState<Record<string, string>>({});

  // Edit Pack modal state
  const [editingPack, setEditingPack] = useState<Pack | null>(null);
  const [editPackName, setEditPackName] = useState('');
  const [editPackSeries, setEditPackSeries] = useState('');
  const [editPackDesc, setEditPackDesc] = useState('');
  const [editPackEndsAtLocal, setEditPackEndsAtLocal] = useState('');
  const [editPackIsActive, setEditPackIsActive] = useState(true);
  const [editPackImage, setEditPackImage] = useState('');

  // Prize 2-step folder manager state (null = show pack selector cards)
  const [prizeFolderPackId, setPrizeFolderPackId] = useState<string | null>(null);
  const [prizeDropRateInput, setPrizeDropRateInput] = useState('');
  const [prizeFulfillment, setPrizeFulfillment] = useState<PrizeFulfillmentType>('both');
  const [stagedPrizeImages, setStagedPrizeImages] = useState<string[]>([]);
  const [prizeImageUrlInput, setPrizeImageUrlInput] = useState('');
  const [processingPrizes, setProcessingPrizes] = useState(false);

  // Edit Prize modal state
  const [editingPrize, setEditingPrize] = useState<PackPrize | null>(null);
  const [editPrizePackId, setEditPrizePackId] = useState('');
  const [editPrizeImage, setEditPrizeImage] = useState('');
  const [editPrizeDropRate, setEditPrizeDropRate] = useState('');
  const [editPrizeFulfillment, setEditPrizeFulfillment] = useState<PrizeFulfillmentType>('both');

  // User chance / ban inputs per user
  const [chanceAmountMap, setChanceAmountMap] = useState<Record<string, string>>({});
  const [chanceNoteMap, setChanceNoteMap] = useState<Record<string, string>>({});
  const [banReasonMap, setBanReasonMap] = useState<Record<string, string>>({});

  // Ledger filter
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('ALL');

  // Warehouse admin fulfillment drafts
  const [whFilter, setWhFilter] = useState<WarehouseAdminFilter>('PENDING');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});

  // Banner form state
  const [bannerKicker, setBannerKicker] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Choose a Pack to Draw');

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'ALL') return ledger;
    return ledger.filter((entry) => entry.type === ledgerFilter);
  }, [ledger, ledgerFilter]);

  const totalDrawsCount = useMemo(
    () => ledger.filter((l) => l.type === 'PACK_DRAW').length,
    [ledger]
  );

  const pendingWarehouseCount = useMemo(
    () =>
      warehouseItems.filter(
        (w) => w.status === 'shipping_requested' || w.status === 'code_requested'
      ).length,
    [warehouseItems]
  );

  const filteredWarehouseItems = useMemo(() => {
    if (whFilter === 'ALL') return warehouseItems;
    if (whFilter === 'PENDING') {
      return warehouseItems.filter(
        (w) => w.status === 'shipping_requested' || w.status === 'code_requested'
      );
    }
    return warehouseItems.filter(
      (w) => w.status === 'shipped' || w.status === 'code_issued'
    );
  }, [warehouseItems, whFilter]);

  const activeFolderPack = useMemo(
    () => packs.find((p) => p.id === prizeFolderPackId) ?? null,
    [packs, prizeFolderPackId]
  );

  const selectedPackPrizes = useMemo(
    () => (prizeFolderPackId ? prizes.filter((p) => p.packId === prizeFolderPackId) : []),
    [prizes, prizeFolderPackId]
  );

  const selectedPackProbabilities = useMemo(
    () => getPrizeNormalizedProbabilities(selectedPackPrizes),
    [selectedPackPrizes]
  );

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
      isActive: packIsActive,
      endsAt: endsAtIso,
    });
    setPackName('');
    setPackSeries('');
    setPackDesc('');
    setPackEndsAtLocal('');
    setPackImage('');
  };

  const openEditPackModal = (pack: Pack) => {
    setEditingPack(pack);
    setEditPackName(pack.name);
    setEditPackSeries(pack.series);
    setEditPackDesc(pack.description || '');
    setEditPackEndsAtLocal(toDatetimeLocalValue(pack.endsAt));
    setEditPackIsActive(pack.isActive);
    setEditPackImage(pack.imageUrl);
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

    await updatePack(editingPack.id, {
      name: editPackName.trim(),
      series: editPackSeries.trim(),
      description: editPackDesc.trim() || 'CRE CARD collectible booster pack.',
      imageUrl: editPackImage.trim(),
      isActive: editPackIsActive,
      endsAt: nextEndsAt,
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
      parsedDropRate = num;
    }

    setUploadError(null);
    setProcessingPrizes(true);
    try {
      for (const imgUrl of imagesToAdd) {
        await createPrize(prizeFolderPackId, imgUrl, 'pastel-foil', false, {
          dropRate: parsedDropRate,
          fulfillmentType: prizeFulfillment,
        });
      }
      setStagedPrizeImages([]);
      setPrizeImageUrlInput('');
      setPrizeDropRateInput('');
      showToast(
        `Added ${imagesToAdd.length} prize${imagesToAdd.length === 1 ? '' : 's'} to pack!`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to add prizes.');
    } finally {
      setProcessingPrizes(false);
    }
  };

  const openEditPrizeModal = (prize: PackPrize) => {
    setEditingPrize(prize);
    setEditPrizePackId(prize.packId);
    setEditPrizeImage(prize.imageUrl);
    setEditPrizeDropRate(
      typeof prize.dropRate === 'number' ? String(prize.dropRate) : ''
    );
    setEditPrizeFulfillment(prize.fulfillmentType ?? 'both');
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
      parsedRate = num;
    }

    await updatePrize(editingPrize.id, {
      packId: editPrizePackId,
      imageUrl: editPrizeImage.trim(),
      dropRate: parsedRate,
      fulfillmentType: editPrizeFulfillment,
    });
    setEditingPrize(null);
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim() || !bannerSubtitle.trim() || !bannerKicker.trim()) {
      showToast('Please enter a banner kicker, headline, and subtitle.');
      return;
    }
    await createBanner({
      kicker: bannerKicker.trim(),
      title: bannerTitle.trim(),
      subtitle: bannerSubtitle.trim(),
      ctaLabel: bannerCta.trim() || 'Choose a Pack to Draw',
      targetView: 'packs',
      accentTheme: 'baby-blue',
      active: true,
    });
    setBannerKicker('');
    setBannerTitle('');
    setBannerSubtitle('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Admin Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => setActiveView('profile')}
            className="inline-flex items-center gap-1.5 text-sm text-[#141418]/75 hover:text-[#141418] mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Profile
          </button>
          <h1 className="text-3xl sm:text-4xl text-[#141418]">
            CRE Studio Admin Dashboard
          </h1>
        </div>
      </div>

      {/* Studio Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#E3F4FF] rounded-2xl cre-outline p-4">
          <div className="text-xs text-[#141418]/70">Total Card Packs</div>
          <div className="text-3xl text-[#141418] tabular-nums mt-1">{packs.length}</div>
        </div>
        <div className="bg-[#FFD6E8] rounded-2xl cre-outline p-4">
          <div className="text-xs text-[#141418]/70">Uploaded Prize Images</div>
          <div className="text-3xl text-[#141418] tabular-nums mt-1">{prizes.length}</div>
        </div>
        <div className="bg-[#EAE2FF] rounded-2xl cre-outline p-4">
          <div className="text-xs text-[#141418]/70">Customer Accounts</div>
          <div className="text-3xl text-[#141418] tabular-nums mt-1">
            {usersDirectory.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl cre-outline p-4">
          <div className="text-xs text-[#141418]/70">Pack Draws (流水)</div>
          <div className="text-3xl text-[#141418] tabular-nums mt-1">
            {totalDrawsCount}
          </div>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['packs', 'Packs & Deadlines', Layers],
            ['prizes', 'Pack Prizes (Upload)', ImagePlus],
            [
              'warehouse',
              pendingWarehouseCount > 0
                ? `Warehouse Requests (${pendingWarehouseCount})`
                : 'Warehouse Requests',
              PackageOpen,
            ],
            ['users', 'Users, Chances & Bans', Users],
            ['ledger', 'Ledger (流水)', FileText],
            ['banners', 'Homepage Banners', Megaphone],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setUploadError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl cre-outline text-sm cursor-pointer transition-colors ${
              tab === id
                ? 'bg-[#9CD8FF] text-[#141418] cre-shadow-sm'
                : 'bg-white text-[#141418]/80 hover:bg-[#E3F4FF]'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {uploadError && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FFD6E8] cre-outline text-sm">
          {uploadError}
        </div>
      )}

      {/* TAB 1: PACKS & DEADLINES */}
      {tab === 'packs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleCreatePack}
            className="lg:col-span-5 bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-4"
          >
            <h2 className="text-2xl text-[#141418]">Create Pack &amp; Set End Time</h2>

            <div className="space-y-1">
              <label htmlFor="admin-pack-name" className="block text-sm">
                Pack Name
              </label>
              <input
                id="admin-pack-name"
                type="text"
                value={packName}
                onChange={(e) => setPackName(e.target.value)}
                placeholder="Pastel Starburst Edition"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-pack-series" className="block text-sm">
                Collection Series
              </label>
              <input
                id="admin-pack-series"
                type="text"
                value={packSeries}
                onChange={(e) => setPackSeries(e.target.value)}
                placeholder="Cloud Meadow 04"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-pack-ends-at" className="block text-sm">
                End Time (Optional)
              </label>
              <input
                id="admin-pack-ends-at"
                type="datetime-local"
                value={packEndsAtLocal}
                onChange={(e) => setPackEndsAtLocal(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-pack-desc" className="block text-sm">
                Pack Description (Optional)
              </label>
              <textarea
                id="admin-pack-desc"
                rows={2}
                value={packDesc}
                onChange={(e) => setPackDesc(e.target.value)}
                placeholder="Describe this pack edition..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="admin-pack-upload" className="block text-sm">
                Upload Pack Cover Image (PNG / JPG / WebP)
              </label>
              <input
                id="admin-pack-upload"
                type="file"
                accept="image/*"
                onChange={handlePackFileChange}
                className="block w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#E3F4FF] file:text-[#141418] file:cursor-pointer"
              />
              {packImage && (
                <div className="w-24 aspect-[3/4] rounded-xl cre-outline overflow-hidden cre-alpha-checker p-1">
                  <img
                    src={packImage}
                    alt="Uploaded pack preview"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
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
              className="w-full py-3 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Publish Pack
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl text-[#141418]">Managed Packs ({packs.length})</h2>
            <div className="space-y-4">
              {packs.map((pack) => {
                const draftVal =
                  packDeadlineDrafts[pack.id] ?? toDatetimeLocalValue(pack.endsAt);
                const prizeCount = prizes.filter((p) => p.packId === pack.id).length;

                return (
                  <div
                    key={pack.id}
                    className="bg-white rounded-2xl cre-outline p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-16 aspect-[3/4] rounded-xl cre-outline overflow-hidden bg-transparent p-1 shrink-0">
                          <SafeArtwork
                            src={pack.imageUrl}
                            alt={pack.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-[#141418]/70 truncate">
                            {pack.series} · {prizeCount} Prizes ·{' '}
                            {formatPackCountdown(pack.endsAt)}
                          </div>
                          <div className="text-xl text-[#141418] truncate">{pack.name}</div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditPackModal(pack)}
                          aria-label={`Edit pack ${pack.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs cursor-pointer hover:bg-[#E3F4FF]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPrizeFolderPackId(pack.id);
                            setTab('prizes');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#EAE2FF] cre-outline text-xs cursor-pointer"
                        >
                          Manage Prizes
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePackActive(pack.id)}
                          className={`px-3 py-1.5 rounded-xl cre-outline text-xs cursor-pointer ${
                            pack.isActive ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                          }`}
                        >
                          {pack.isActive ? 'Open' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePack(pack.id)}
                          aria-label={`Delete pack ${pack.name}`}
                          className="p-2 rounded-xl bg-[#FFD6E8] cre-outline cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Inline End Time Editor */}
                    <div className="pt-3 border-t border-[#141418]/15 flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 text-xs text-[#141418]/75">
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
                        className="px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSavePackDeadline(pack.id, draftVal)}
                        className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] cre-outline text-xs cursor-pointer"
                      >
                        Save End Time
                      </button>
                      {pack.endsAt && (
                        <button
                          type="button"
                          onClick={() => {
                            setPackDeadlineDrafts((prev) => ({ ...prev, [pack.id]: '' }));
                            handleSavePackDeadline(pack.id, '');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white cre-outline text-xs cursor-pointer"
                        >
                          Always Open
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PACK PRIZES (2-STEP PER-PACK PRIZE MANAGER — NO CROWDING) */}
      {tab === 'prizes' && (
        <div className="space-y-6">
          {!activeFolderPack ? (
            <div className="space-y-4">
              <div className="bg-white rounded-3xl cre-outline cre-shadow p-6">
                <h2 className="text-2xl text-[#141418]">
                  Select a Pack to Manage Prizes
                </h2>
                <p className="text-xs text-[#141418]/75 mt-1">
                  Pick a pack folder below to view, upload, edit, set draw percentages (%),
                  or configure Shipping / Redemption Code options cleanly without crowding.
                </p>
              </div>

              {packs.length === 0 ? (
                <div className="bg-white rounded-3xl cre-outline p-10 text-center text-sm text-[#141418]/70">
                  Create a pack first in the Packs &amp; Deadlines tab before uploading prizes.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {packs.map((pack) => {
                    const count = prizes.filter((p) => p.packId === pack.id).length;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => {
                          setPrizeFolderPackId(pack.id);
                          setStagedPrizeImages([]);
                          setPrizeImageUrlInput('');
                          setUploadError(null);
                        }}
                        className="group bg-white rounded-3xl cre-outline cre-shadow p-5 flex items-center gap-4 text-left cursor-pointer transition-transform duration-200 hover:-translate-y-1"
                      >
                        <div className="w-20 aspect-[3/4] rounded-2xl cre-outline bg-transparent p-1.5 shrink-0 overflow-hidden">
                          <SafeArtwork
                            src={pack.imageUrl}
                            alt={pack.name}
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="text-xs text-[#141418]/70 truncate">
                            {pack.series}
                          </div>
                          <div className="text-xl text-[#141418] truncate">
                            {pack.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E3F4FF] cre-outline text-xs">
                              <FolderOpen className="w-3.5 h-3.5" />
                              {count} {count === 1 ? 'Prize' : 'Prizes'}
                            </span>
                            <span className="text-xs text-[#3C8EC9]">
                              Open Folder →
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Selected Pack Header Bar */}
              <div className="bg-white rounded-3xl cre-outline cre-shadow p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPrizeFolderPackId(null);
                      setStagedPrizeImages([]);
                      setPrizeImageUrlInput('');
                      setUploadError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs cursor-pointer hover:bg-[#E3F4FF] shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to All Packs
                  </button>
                  <div className="w-12 aspect-[3/4] rounded-xl cre-outline bg-transparent p-1 shrink-0 overflow-hidden">
                    <SafeArtwork
                      src={activeFolderPack.imageUrl}
                      alt={activeFolderPack.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-[#141418]/70 truncate">
                      {activeFolderPack.series} · {selectedPackPrizes.length} Prizes
                    </div>
                    <h2 className="text-2xl text-[#141418] truncate">
                      {activeFolderPack.name}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAE2FF] cre-outline tabular-nums">
                    <Percent className="w-3.5 h-3.5" />
                    Configured Weight Sum: {configuredRateSum.toFixed(1).replace(/\.0$/, '')}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form
                  onSubmit={handleCommitPrizes}
                  className="lg:col-span-5 bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-4"
                >
                  <h3 className="text-2xl text-[#141418]">
                    Add Prize Images to {activeFolderPack.name}
                  </h3>
                  <p className="text-xs text-[#141418]/75 leading-relaxed">
                    Upload transparent PNG / WebP / JPG prize artwork, set the draw
                    chance % and choose whether customers claim by Shipping or
                    Redemption Code.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="admin-prize-droprate" className="block text-sm">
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
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm tabular-nums"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="admin-prize-fulfillment" className="block text-sm">
                        Claim Option
                      </label>
                      <select
                        id="admin-prize-fulfillment"
                        value={prizeFulfillment}
                        onChange={(e) =>
                          setPrizeFulfillment(e.target.value as PrizeFulfillmentType)
                        }
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                      >
                        <option value="both">Ship or Code</option>
                        <option value="shipping">Shipping Only</option>
                        <option value="code">Redemption Code Only</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label htmlFor="admin-prize-upload" className="block text-sm">
                      1. Upload Prize Image File(s)
                    </label>
                    <input
                      id="admin-prize-upload"
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={processingPrizes}
                      onChange={handleStagePrizeFiles}
                      className="block w-full text-sm file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#FFD6E8] file:text-[#141418] file:cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-prize-url" className="block text-sm">
                      2. Or Paste Image URL (Optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="admin-prize-url"
                        type="text"
                        inputMode="url"
                        value={prizeImageUrlInput}
                        onChange={(e) => setPrizeImageUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleAddUrlToStaged}
                        className="px-3 py-2 rounded-xl bg-[#E3F4FF] cre-outline text-xs cursor-pointer whitespace-nowrap"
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
                            className="relative aspect-[3/4] rounded-xl cre-outline overflow-hidden cre-alpha-checker p-1"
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
                              className="absolute top-1 right-1 w-5 h-5 rounded-md bg-white cre-outline text-[10px] flex items-center justify-center cursor-pointer"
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
                    className="w-full py-3 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {processingPrizes
                      ? 'Processing Images...'
                      : stagedPrizeImages.length > 0
                      ? `Add ${stagedPrizeImages.length} Prize${stagedPrizeImages.length === 1 ? '' : 's'} to Pack`
                      : 'Add Prize(s) to Pack'}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-2xl text-[#141418]">
                      Prizes in {activeFolderPack.name} ({selectedPackPrizes.length})
                    </h3>
                  </div>

                  {selectedPackPrizes.length === 0 ? (
                    <div className="bg-white rounded-3xl cre-outline p-10 text-center text-sm text-[#141418]/70">
                      No prizes in this pack yet. Upload images on the left and click Add
                      Prize(s) to Pack.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {selectedPackPrizes.map((prize) => {
                        const normalizedPct =
                          selectedPackProbabilities.get(prize.id) ?? 0;

                        return (
                          <div
                            key={prize.id}
                            className="bg-transparent rounded-2xl cre-outline overflow-hidden flex flex-col"
                          >
                            <div className="relative aspect-[3/4] bg-transparent border-b-[2px] border-[#141418] overflow-hidden p-2">
                              <SafeArtwork
                                src={prize.imageUrl}
                                alt="Uploaded prize artwork"
                                className="w-full h-full object-contain"
                              />
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#FFD6E8] cre-outline text-xs tabular-nums text-[#141418]">
                                {formatPrizeProbability(normalizedPct)}
                              </span>
                            </div>
                            <div className="p-2.5 bg-white/95 space-y-2">
                              <div className="flex items-center justify-between gap-1 text-xs text-[#141418]/80">
                                <span className="truncate">
                                  {getFulfillmentLabel(prize.fulfillmentType)}
                                </span>
                                {typeof prize.dropRate === 'number' && (
                                  <span className="text-[11px] text-[#3C8EC9] shrink-0 tabular-nums">
                                    W:{prize.dropRate}%
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditPrizeModal(prize)}
                                  aria-label="Edit prize"
                                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#E3F4FF] cre-outline text-xs cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deletePrize(prize.id)}
                                  aria-label="Delete prize artwork"
                                  className="p-1.5 rounded-lg bg-[#FFD6E8] cre-outline cursor-pointer shrink-0"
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
            </div>
          )}
        </div>
      )}

      {/* TAB 2.5: WAREHOUSE SHIPPING & REDEMPTION CODE REQUESTS */}
      {tab === 'warehouse' && (
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl text-[#141418]">
                Customer Warehouse Requests ({filteredWarehouseItems.length})
              </h2>
              <p className="text-xs text-[#141418]/70 mt-0.5">
                Fulfill customer shipping requests (寄出) with tracking numbers or
                issue redemption codes (兑换码).
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['PENDING', `Pending (${pendingWarehouseCount})`],
                  ['COMPLETED', 'Completed'],
                  ['ALL', `All (${warehouseItems.length})`],
                ] as [WarehouseAdminFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setWhFilter(key)}
                  className={`px-3 py-1.5 rounded-xl cre-outline text-xs cursor-pointer ${
                    whFilter === key ? 'bg-[#9CD8FF]' : 'bg-[#FFFCF7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredWarehouseItems.length === 0 ? (
            <p className="text-sm text-[#141418]/70 py-8 text-center">
              No warehouse items in this filter right now.
            </p>
          ) : (
            <div className="divide-y divide-[#141418]/15">
              {filteredWarehouseItems.map((item) => {
                const trackingVal = trackingDrafts[item.id] ?? '';
                const codeVal = codeDrafts[item.id] ?? '';

                return (
                  <div
                    key={item.id}
                    className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-16 aspect-[3/4] rounded-xl cre-outline overflow-hidden bg-transparent p-1 shrink-0">
                        <SafeArtwork
                          src={item.prizeImageUrl}
                          alt="Warehouse prize"
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base text-[#141418]">
                            {item.userName}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#EAE2FF] cre-outline text-xs">
                            {getWarehouseStatusLabel(item.status)}
                          </span>
                          <span className="text-xs text-[#141418]/65">
                            {item.packName} · {getFulfillmentLabel(item.fulfillmentType)}
                          </span>
                        </div>
                        <div className="text-xs text-[#141418]/70">
                          {item.userEmail}
                        </div>

                        {(item.status === 'shipping_requested' ||
                          item.status === 'shipped') && (
                          <div className="text-xs text-[#141418]/85 bg-[#FFFCF7] rounded-xl cre-outline px-3 py-2 mt-1">
                            <div>
                              <strong>Ship to:</strong> {item.recipientName} (
                              {item.recipientPhone})
                            </div>
                            <div className="break-words">
                              <strong>Address:</strong> {item.shippingAddress}
                            </div>
                            {item.shippingNote && (
                              <div>
                                <strong>Note:</strong> {item.shippingNote}
                              </div>
                            )}
                            {item.trackingNumber && (
                              <div className="text-[#3C8EC9]">
                                <strong>Tracking:</strong> {item.trackingNumber}
                              </div>
                            )}
                          </div>
                        )}

                        {item.status === 'code_requested' && (
                          <div className="text-xs text-[#141418]/85 bg-[#FFFCF7] rounded-xl cre-outline px-3 py-2 mt-1">
                            Requested Redemption Code
                            {item.requestNote ? ` · Note: ${item.requestNote}` : ''}
                          </div>
                        )}

                        {item.status === 'code_issued' && item.redemptionCode && (
                          <div className="text-xs text-[#141418] bg-[#E3F4FF] rounded-xl cre-outline px-3 py-1.5 mt-1 inline-block">
                            Issued Code: <code>{item.redemptionCode}</code>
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
                            placeholder="Tracking / Courier..."
                            value={trackingVal}
                            onChange={(e) =>
                              setTrackingDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs w-44"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              fulfillWarehouseShipping(item.id, trackingVal);
                              setTrackingDrafts((prev) => ({ ...prev, [item.id]: '' }));
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9CD8FF] cre-outline text-xs cursor-pointer"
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
                            placeholder="Enter redemption code..."
                            value={codeVal}
                            onChange={(e) =>
                              setCodeDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs w-44"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              fulfillWarehouseCode(item.id, codeVal);
                              setCodeDrafts((prev) => ({ ...prev, [item.id]: '' }));
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFD6E8] cre-outline text-xs cursor-pointer"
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

      {/* TAB 3: USERS, DRAW CHANCES & BAN CONTROL */}
      {tab === 'users' && (
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-5">
          <div>
            <h2 className="text-2xl text-[#141418]">
              Customers, Draw Chances &amp; Ban Control
            </h2>
            <p className="text-xs text-[#141418]/70 mt-1">
              Add draw chances so customers can draw packs, or ban/unban customer
              accounts. Every action is recorded in the Ledger (流水).
            </p>
          </div>

          <div className="divide-y divide-[#141418]/15">
            {usersDirectory.map((u) => {
              const customAmount = chanceAmountMap[u.uid] ?? '3';
              const customNote = chanceNoteMap[u.uid] ?? '';
              const banReason = banReasonMap[u.uid] ?? '';

              return (
                <div key={u.uid} className="py-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg text-[#141418]">{u.displayName}</span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#EAE2FF] cre-outline text-xs">
                          {u.role}
                        </span>
                        {u.banned ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FFD6E8] cre-outline text-xs text-[#B91C1C]">
                            <Ban className="w-3 h-3" />
                            Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E3F4FF] cre-outline text-xs">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#141418]/70 mt-0.5">
                        {u.email}
                        {u.banned && u.banReason ? ` · Reason: ${u.banReason}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm">
                        <Ticket className="w-4 h-4 text-[#3C8EC9]" />
                        <span className="tabular-nums font-bold">{u.drawChances}</span>
                        <span>Chances</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleUserRole(u.uid)}
                        className="px-3 py-1.5 rounded-xl bg-white cre-outline text-xs cursor-pointer hover:bg-[#EAE2FF]"
                      >
                        Switch Role
                      </button>
                    </div>
                  </div>

                  {/* Quick Chance Grant + Ban Controls */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
                    <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => grantDrawChances(u.uid, 1, customNote)}
                        className="px-3 py-1.5 rounded-xl bg-[#9CD8FF] cre-outline text-xs cursor-pointer"
                      >
                        +1 Chance
                      </button>
                      <button
                        type="button"
                        onClick={() => grantDrawChances(u.uid, 5, customNote)}
                        className="px-3 py-1.5 rounded-xl bg-[#9CD8FF] cre-outline text-xs cursor-pointer"
                      >
                        +5 Chances
                      </button>
                      <button
                        type="button"
                        onClick={() => grantDrawChances(u.uid, 10, customNote)}
                        className="px-3 py-1.5 rounded-xl bg-[#9CD8FF] cre-outline text-xs cursor-pointer"
                      >
                        +10 Chances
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
                        className="w-16 px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs tabular-nums"
                      />
                      <input
                        type="text"
                        placeholder="Optional note..."
                        aria-label={`Chance grant note for ${u.displayName}`}
                        value={customNote}
                        onChange={(e) =>
                          setChanceNoteMap((prev) => ({
                            ...prev,
                            [u.uid]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-[130px] px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = Number.parseInt(customAmount, 10);
                          if (!Number.isNaN(parsed) && parsed !== 0) {
                            grantDrawChances(u.uid, parsed, customNote);
                            setChanceNoteMap((prev) => ({ ...prev, [u.uid]: '' }));
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] cre-outline text-xs cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>

                    <div className="lg:col-span-5 flex items-center gap-2">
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
                          className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#FFFCF7] cre-outline text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => toggleBanUser(u.uid, banReason)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl cre-outline text-xs cursor-pointer whitespace-nowrap ${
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
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: LEDGER (流水) */}
      {tab === 'ledger' && (
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl text-[#141418]">Activity Ledger (流水)</h2>
              <p className="text-xs text-[#141418]/70 mt-0.5">
                Complete chronological record of pack draws, admin chance grants, and user bans.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'All'],
                  ['PACK_DRAW', 'Draws'],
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
                  className={`px-3 py-1.5 rounded-xl cre-outline text-xs cursor-pointer ${
                    ledgerFilter === key ? 'bg-[#9CD8FF]' : 'bg-[#FFFCF7]'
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
                  <tr className="border-b-[2px] border-[#141418] text-xs text-[#141418]/70">
                    <th className="py-2.5 pr-3">Time</th>
                    <th className="py-2.5 pr-3">Type</th>
                    <th className="py-2.5 pr-3">Customer</th>
                    <th className="py-2.5 pr-3">Pack / Prize</th>
                    <th className="py-2.5 pr-3">Chances</th>
                    <th className="py-2.5 pr-3">Balance</th>
                    <th className="py-2.5">Note / Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141418]/15">
                  {filteredLedger.map((entry) => (
                    <tr key={entry.id} className="align-middle">
                      <td className="py-3 pr-3 text-xs text-[#141418]/70 whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg cre-outline text-xs ${
                            entry.type === 'PACK_DRAW' || entry.type === 'WAREHOUSE_FULFILL'
                              ? 'bg-[#E3F4FF]'
                              : entry.type === 'GRANT_CHANCES' ||
                                entry.type === 'WAREHOUSE_SHIP_REQUEST' ||
                                entry.type === 'WAREHOUSE_CODE_REQUEST'
                              ? 'bg-[#EAE2FF]'
                              : 'bg-[#FFD6E8]'
                          }`}
                        >
                          {entry.type === 'PACK_DRAW'
                            ? 'Draw'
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
                        <div className="text-sm text-[#141418]">{entry.userName}</div>
                        <div className="text-xs text-[#141418]/65">{entry.userEmail}</div>
                      </td>
                      <td className="py-3 pr-3">
                        {entry.packName || entry.prizeImageUrl ? (
                          <div className="flex items-center gap-2">
                            {entry.prizeImageUrl && (
                              <div className="w-9 aspect-[3/4] rounded-md cre-outline overflow-hidden bg-transparent p-0.5 shrink-0">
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
                              ? 'text-[#15803D]'
                              : entry.deltaChances < 0
                              ? 'text-[#B91C1C]'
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
                        <div className="text-[11px] text-[#141418]/60">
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

      {/* TAB 5: HOMEPAGE BANNERS */}
      {tab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleCreateBanner}
            className="lg:col-span-5 bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-4"
          >
            <h2 className="text-2xl text-[#141418]">Add Homepage Banner</h2>
            <div className="space-y-1">
              <label htmlFor="banner-kicker" className="block text-sm">
                Banner Kicker
              </label>
              <input
                id="banner-kicker"
                type="text"
                value={bannerKicker}
                onChange={(e) => setBannerKicker(e.target.value)}
                placeholder="New Release · Twilight Crest 03"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="banner-title" className="block text-sm">
                Banner Headline
              </label>
              <input
                id="banner-title"
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Draw Limited Pastel Foil Packs"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="banner-subtitle" className="block text-sm">
                Banner Subtitle
              </label>
              <textarea
                id="banner-subtitle"
                rows={2}
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Short editorial description..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="banner-cta" className="block text-sm">
                CTA Label
              </label>
              <input
                id="banner-cta"
                type="text"
                value={bannerCta}
                onChange={(e) => setBannerCta(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm cre-btn-press cursor-pointer"
            >
              Publish Banner
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl text-[#141418]">Managed Banners ({banners.length})</h2>
            <div className="space-y-3">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl cre-outline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[#141418]/70">{b.kicker}</div>
                    <div className="text-lg text-[#141418]">{b.title}</div>
                    <div className="text-xs text-[#141418]/75 mt-0.5">{b.subtitle}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleBannerActive(b.id)}
                      className={`px-3 py-1.5 rounded-xl cre-outline text-xs cursor-pointer ${
                        b.active ? 'bg-[#9CD8FF]' : 'bg-[#F1F3F6]'
                      }`}
                    >
                      {b.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBanner(b.id)}
                      aria-label={`Delete banner ${b.title}`}
                      className="p-2 rounded-xl bg-[#FFD6E8] cre-outline cursor-pointer"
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
    </div>
  );
}
