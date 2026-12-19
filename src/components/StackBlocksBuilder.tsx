import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  Home,
  ImagePlus,
  Layers,
  LayoutTemplate,
  MousePointerClick,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOME_BLOCKS,
  DEFAULT_PAGE_OVERRIDES,
  useStore,
} from '../context/StoreContext';
import type {
  EditableBlockField,
  EditablePageKey,
  HomeBlockConfig,
  PageElementOverride,
} from '../types/cre';
import { processImageFileUpload } from '../utils/imageUpload';
import { SafeArtwork } from './CreLogo';
import { StorefrontBlockRenderer } from './HomePage';

const ACCENT_SWATCHES = [
  { label: 'Baby Blue', value: '#E3F4FF' },
  { label: 'Soft Pink', value: '#FFD6E8' },
  { label: 'Lavender', value: '#EAE2FF' },
  { label: 'Butter', value: '#FFF2B2' },
  { label: 'Cream', value: '#FFFCF7' },
  { label: 'White', value: '#FFFFFF' },
];

const PAGE_TABS: {
  key: EditablePageKey;
  label: string;
  zhLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'home', label: 'Home Page', zhLabel: '首页', icon: Home },
  { key: 'packs', label: 'Packs Page', zhLabel: '卡包页', icon: Layers },
  { key: 'warehouse', label: 'Warehouse', zhLabel: '仓库页', icon: Package },
  { key: 'profile', label: 'Profile Page', zhLabel: '个人页', icon: UserCircle2 },
];

const FIELD_LABELS: Record<EditableBlockField, string> = {
  container: 'section.box',
  kicker: 'div.kicker',
  title: 'h1/h2.title',
  description: 'p.description',
  ctaLabel: 'button.primary',
  secondaryCtaLabel: 'button.secondary',
  imageUrl: 'div.image',
};

export function StackBlocksBuilder() {
  const {
    packs,
    prizes,
    homeBlocks,
    pageOverrides,
    updateHomeBlocks,
    resetHomeBlocks,
    updatePageOverrides,
    resetPageOverrides,
    showToast,
  } = useStore();

  const [activePage, setActivePage] = useState<EditablePageKey>('home');

  // Home Page Draft State
  const [draftBlocks, setDraftBlocks] = useState<HomeBlockConfig[]>(homeBlocks);
  const [selectedId, setSelectedId] = useState<string>(
    () => homeBlocks[0]?.id || ''
  );
  const [selectedField, setSelectedField] = useState<EditableBlockField | null>(
    null
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [hasPendingHomeEdits, setHasPendingHomeEdits] = useState(false);

  // Other Pages Draft State (Packs / Warehouse / Profile)
  const [draftOverrides, setDraftOverrides] =
    useState<PageElementOverride[]>(pageOverrides);
  const [selectedOverrideId, setSelectedOverrideId] = useState<string>(
    () => pageOverrides.find((o) => o.page === 'packs')?.id || ''
  );
  const [hasPendingPageEdits, setHasPendingPageEdits] = useState(false);

  // Shared Upload & Focus Refs
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const inspectorRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const kickerInputRef = useRef<HTMLInputElement | null>(null);
  const descInputRef = useRef<HTMLTextAreaElement | null>(null);
  const ctaInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryCtaInputRef = useRef<HTMLInputElement | null>(null);
  const imageUrlInputRef = useRef<HTMLInputElement | null>(null);
  const overrideTextInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftBlocks(homeBlocks);
    setSelectedId((prev) =>
      homeBlocks.some((b) => b.id === prev) ? prev : homeBlocks[0]?.id || ''
    );
  }, [homeBlocks]);

  useEffect(() => {
    setDraftOverrides(pageOverrides);
  }, [pageOverrides]);

  useEffect(() => {
    if (activePage !== 'home') {
      const firstForPage = draftOverrides.find((o) => o.page === activePage);
      setSelectedOverrideId((prev) =>
        draftOverrides.some((o) => o.id === prev && o.page === activePage)
          ? prev
          : firstForPage?.id || ''
      );
    }
  }, [activePage, draftOverrides]);

  const selectedBlock = useMemo(
    () => draftBlocks.find((b) => b.id === selectedId) || draftBlocks[0] || null,
    [draftBlocks, selectedId]
  );

  const selectedOverride = useMemo(
    () =>
      draftOverrides.find(
        (o) => o.id === selectedOverrideId && o.page === activePage
      ) ||
      draftOverrides.find((o) => o.page === activePage) ||
      null,
    [draftOverrides, selectedOverrideId, activePage]
  );

  const missingDefaults = useMemo(() => {
    const existingTypes = new Set(draftBlocks.map((b) => b.type));
    return DEFAULT_HOME_BLOCKS.filter((def) => !existingTypes.has(def.type));
  }, [draftBlocks]);

  const focusFieldInput = (field: EditableBlockField) => {
    window.setTimeout(() => {
      if (field === 'title') titleInputRef.current?.focus();
      else if (field === 'kicker') kickerInputRef.current?.focus();
      else if (field === 'description') descInputRef.current?.focus();
      else if (field === 'ctaLabel') ctaInputRef.current?.focus();
      else if (field === 'secondaryCtaLabel') secondaryCtaInputRef.current?.focus();
      else if (field === 'imageUrl') imageUrlInputRef.current?.focus();
    }, 30);
  };

  // --- Home Block Handlers ---
  const commitBlocks = (next: HomeBlockConfig[]) => {
    setDraftBlocks(next);
    setHasPendingHomeEdits(false);
    void updateHomeBlocks(next);
  };

  const patchBlock = (
    id: string,
    patch: Partial<HomeBlockConfig>,
    persistNow = false
  ) => {
    const next = draftBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b));
    setDraftBlocks(next);
    if (persistNow) {
      setHasPendingHomeEdits(false);
      void updateHomeBlocks(next);
    } else {
      setHasPendingHomeEdits(true);
    }
  };

  const toggleBlockFieldVisibility = (
    block: HomeBlockConfig,
    field: EditableBlockField
  ) => {
    if (field === 'container') {
      patchBlock(block.id, { enabled: !block.enabled }, true);
      return;
    }
    const current = new Set(block.hiddenFields || []);
    if (current.has(field)) {
      current.delete(field);
    } else {
      current.add(field);
    }
    patchBlock(block.id, { hiddenFields: Array.from(current) }, true);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draftBlocks.length) return;
    const copy = [...draftBlocks];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    commitBlocks(copy);
  };

  const handleDropOnBlock = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = draftBlocks.findIndex((b) => b.id === draggedId);
    const toIdx = draftBlocks.findIndex((b) => b.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const copy = [...draftBlocks];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedId(null);
    setDragOverId(null);
    commitBlocks(copy);
  };

  const deleteBlock = (id: string) => {
    const next = draftBlocks.filter((b) => b.id !== id);
    if (selectedId === id) {
      setSelectedId(next[0]?.id || '');
      setSelectedField(null);
    }
    commitBlocks(next);
    showToast('Section removed from homepage.');
  };

  const addCustomSection = () => {
    const newId = `block-custom-${Date.now()}`;
    const newBlock: HomeBlockConfig = {
      id: newId,
      type: 'custom-banner',
      kicker: 'Studio Highlight',
      title: 'Limited Collector Showcase',
      description:
        'Click any text, image, or button inside this block to edit copy, replace artwork, or hide individual elements.',
      ctaLabel: 'Explore Packs',
      accentColor: '#FFD6E8',
      enabled: true,
    };
    const next = [...draftBlocks, newBlock];
    setSelectedId(newId);
    setSelectedField('title');
    commitBlocks(next);
  };

  const restoreDefaultSection = (def: HomeBlockConfig) => {
    const clone: HomeBlockConfig = {
      ...def,
      id: draftBlocks.some((b) => b.id === def.id)
        ? `${def.id}-${Date.now()}`
        : def.id,
      enabled: true,
    };
    const next = [...draftBlocks, clone];
    setSelectedId(clone.id);
    commitBlocks(next);
  };

  // --- Sub-Page Element Override Handlers ---
  const commitOverrides = (next: PageElementOverride[]) => {
    setDraftOverrides(next);
    setHasPendingPageEdits(false);
    void updatePageOverrides(next);
  };

  const patchOverride = (
    id: string,
    patch: Partial<PageElementOverride>,
    persistNow = false
  ) => {
    const next = draftOverrides.map((o) =>
      o.id === id ? { ...o, ...patch } : o
    );
    setDraftOverrides(next);
    if (persistNow) {
      setHasPendingPageEdits(false);
      void updatePageOverrides(next);
    } else {
      setHasPendingPageEdits(true);
    }
  };

  const selectSubPageElement = (id: string) => {
    setSelectedOverrideId(id);
    window.setTimeout(() => {
      overrideTextInputRef.current?.focus();
    }, 30);
  };

  const handleImageFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: { mode: 'home'; blockId: string } | { mode: 'page'; overrideId: string }
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploadError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await processImageFileUpload(file, 720, 0.78);
      if (target.mode === 'home') {
        patchBlock(target.blockId, { imageUrl: dataUrl }, true);
      } else {
        patchOverride(target.overrideId, { imageUrl: dataUrl }, true);
      }
      e.target.value = '';
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'Image upload failed.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const flushTextEdits = () => {
    if (hasPendingHomeEdits) {
      commitBlocks(draftBlocks);
    }
    if (hasPendingPageEdits) {
      commitOverrides(draftOverrides);
    }
  };

  const getOv = (id: string) =>
    draftOverrides.find((o) => o.id === id) ||
    DEFAULT_PAGE_OVERRIDES.find((o) => o.id === id);

  const subPageSlotProps = (id: string, domTag: string) => {
    const isSel = selectedOverride?.id === id;
    return {
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        selectSubPageElement(id);
      },
      'data-builder-tag': domTag,
      className: `relative group/el cursor-pointer rounded-xl transition-all hover:outline-2 hover:outline-dashed hover:outline-[#3C8EC9] hover:outline-offset-2 ${
        isSel
          ? 'outline-2 outline-[#3C8EC9] outline-offset-2 bg-[#9CD8FF]/18'
          : ''
      }`,
    };
  };

  const activeCount = draftBlocks.filter((b) => b.enabled).length;
  const hasAnyPending =
    activePage === 'home' ? hasPendingHomeEdits : hasPendingPageEdits;

  const selectedHiddenSet = new Set(selectedBlock?.hiddenFields || []);

  const fieldRing = (field: EditableBlockField) =>
    selectedField === field
      ? 'ring-2 ring-[#3C8EC9] bg-[#E3F4FF]/45 rounded-2xl p-2.5 -m-1 transition-all'
      : '';

  return (
    <div className="space-y-4">
      {/* Top Action Bar + Page Selector */}
      <div className="bg-white rounded-3xl border border-[#141418]/12 shadow-[0_10px_28px_rgba(20,20,24,0.06)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl text-[#141418] flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-[#3C8EC9]" />
              Visual Page Builder (全站元素可视化排版)
            </h2>
            <p className="text-xs text-[#141418]/70 mt-0.5 flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5 text-[#3C8EC9] shrink-0" />
              Switch pages below, then click any heading, text, image, button, or card box like a DOM div to edit, swap image, or hide it.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activePage === 'home' && (
              <button
                type="button"
                onClick={addCustomSection}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFD6E8] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer hover:bg-[#FFC4DF]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Text / Image Block
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (activePage === 'home') {
                  setHasPendingHomeEdits(false);
                  setSelectedField(null);
                  void resetHomeBlocks();
                } else {
                  setHasPendingPageEdits(false);
                  void resetPageOverrides();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-xs cursor-pointer hover:bg-[#E3F4FF]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={() => {
                if (activePage === 'home') {
                  commitBlocks(draftBlocks);
                } else {
                  commitOverrides(draftOverrides);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl cre-outline cre-shadow-sm text-xs font-bold cursor-pointer ${
                hasAnyPending
                  ? 'bg-[#3C8EC9] text-white'
                  : 'bg-[#9CD8FF] text-[#141418]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {hasAnyPending ? 'Save & Publish Changes' : 'Saved Live'}
            </button>
          </div>
        </div>

        {/* Page Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Editable Storefront Pages"
          className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#141418]/10"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#141418]/55 mr-1">
            Editing Page:
          </span>
          {PAGE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activePage === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  flushTextEdits();
                  setActivePage(tab.key);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  active
                    ? 'bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm'
                    : 'bg-[#F5F3EF] text-[#141418]/75 border border-[#141418]/12 hover:bg-[#E3F4FF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-70">({tab.zhLabel})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Restore Deleted Default Sections Strip (Home only) */}
      {activePage === 'home' && missingDefaults.length > 0 && (
        <div className="bg-[#FFF2B2]/70 rounded-2xl cre-outline px-4 py-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#141418]">
            Deleted Default Sections:
          </span>
          {missingDefaults.map((def) => (
            <button
              key={def.id}
              type="button"
              onClick={() => restoreDefaultSection(def)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white cre-outline text-xs font-semibold cursor-pointer hover:bg-[#E3F4FF]"
            >
              <Plus className="w-3 h-3" />
              Restore {def.title}
            </button>
          ))}
        </div>
      )}

      {/* Main Split: Live Interactive Page Canvas (Left) + DOM Element Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT CANVAS */}
        <div className="lg:col-span-8 rounded-3xl cre-outline cre-shadow bg-[#F4F2EE] overflow-hidden">
          {/* Mock Browser Header */}
          <div className="px-4 py-2.5 bg-[#E3F4FF] border-b-[2.5px] border-[#141418] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFD6E8] border border-[#141418]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFF2B2] border border-[#141418]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#9CD8FF] border border-[#141418]" />
              <span className="ml-2 text-xs font-bold text-[#141418]">
                CRE CARD ·{' '}
                {PAGE_TABS.find((t) => t.key === activePage)?.label} Canvas
              </span>
            </div>
            <span className="text-[11px] text-[#141418]/75 tabular-nums">
              {activePage === 'home'
                ? `${activeCount} visible · ${draftBlocks.length} sections`
                : `${
                    draftOverrides.filter((o) => o.page === activePage).length
                  } editable elements`}
            </span>
          </div>

          {/* Mini Interactive Navbar inside Mock Browser */}
          <div className="bg-[#FFFCF7] border-b-2 border-[#141418]/15 px-4 py-2.5 flex items-center justify-between text-xs text-[#141418]/75">
            <span className="font-bold text-[#141418]">CRE CARD</span>
            <div className="flex gap-2 text-[11px]">
              {PAGE_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    flushTextEdits();
                    setActivePage(t.key);
                  }}
                  className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                    activePage === t.key
                      ? 'bg-[#9CD8FF] font-bold text-[#141418]'
                      : 'hover:bg-[#E3F4FF]'
                  }`}
                >
                  {t.key.charAt(0).toUpperCase() + t.key.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* HOME PAGE VISUAL CANVAS (Full clickable inner elements + Drag Reorder) */}
          {activePage === 'home' && (
            <div className="bg-gradient-to-b from-[#EBF7FF] via-[#FFFCF7] to-[#F3EEFF] min-h-[420px] p-3 sm:p-4 space-y-5">
              {draftBlocks.length === 0 ? (
                <div className="bg-white rounded-2xl cre-outline p-10 text-center space-y-3">
                  <Blocks className="w-10 h-10 mx-auto text-[#141418]/45" />
                  <div className="text-base font-bold text-[#141418]">
                    Homepage is Currently Empty
                  </div>
                  <p className="text-xs text-[#141418]/70">
                    Add a Custom Section or Restore Default Sections above to build your page.
                  </p>
                </div>
              ) : (
                draftBlocks.map((block, idx) => {
                  const isSelected = selectedBlock?.id === block.id;
                  const isDragOver =
                    dragOverId === block.id && draggedId && draggedId !== block.id;

                  return (
                    <div
                      key={block.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(block.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverId(block.id);
                      }}
                      onDragLeave={() => {
                        setDragOverId((prev) => (prev === block.id ? null : prev));
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnBlock(block.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      onClick={() => {
                        setSelectedId(block.id);
                        setSelectedField('container');
                      }}
                      className={`group relative rounded-3xl transition-all cursor-pointer ${
                        isSelected
                          ? 'ring-3 ring-[#3C8EC9] shadow-[0_0_0_2px_#141418]'
                          : 'hover:ring-2 hover:ring-[#141418]/50'
                      } ${isDragOver ? 'translate-y-1 ring-4 ring-[#9CD8FF]' : ''} ${
                        !block.enabled ? 'opacity-50 grayscale-[35%]' : ''
                      }`}
                    >
                      {/* Section Action Toolbar Overlay */}
                      <div
                        className="sticky top-2 z-20 mx-3 mb-2 pt-2 flex flex-wrap items-center justify-between gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(block.id);
                            setSelectedField('container');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-[#141418] text-[11px] font-bold shadow-[2px_2px_0_#141418] cursor-grab active:cursor-grabbing ${
                            isSelected
                              ? 'bg-[#9CD8FF] text-[#141418]'
                              : 'bg-white text-[#141418]'
                          }`}
                        >
                          <GripVertical className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            #{idx + 1} · {block.title || block.type}
                          </span>
                          {isSelected && selectedField && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-white text-[#3C8EC9] text-[10px] font-mono">
                              &lt;{FIELD_LABELS[selectedField]}&gt;
                            </span>
                          )}
                          {!block.enabled && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-[#EAE7E1] text-[10px]">
                              Hidden
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-1 bg-white/95 rounded-xl border-2 border-[#141418] p-1 shadow-[2px_2px_0_#141418]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(block.id);
                              setSelectedField('title');
                              focusFieldInput('title');
                              inspectorRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'nearest',
                              });
                            }}
                            title="Edit text & image"
                            aria-label={`Edit ${block.title}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E3F4FF] hover:bg-[#9CD8FF] text-[11px] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, -1)}
                            disabled={idx === 0}
                            title="Move up"
                            aria-label={`Move ${block.title} up`}
                            className="w-7 h-7 rounded-lg bg-[#FFFCF7] hover:bg-[#E3F4FF] flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 1)}
                            disabled={idx === draftBlocks.length - 1}
                            title="Move down"
                            aria-label={`Move ${block.title} down`}
                            className="w-7 h-7 rounded-lg bg-[#FFFCF7] hover:bg-[#E3F4FF] flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchBlock(block.id, { enabled: !block.enabled }, true)
                            }
                            title={block.enabled ? 'Hide section' : 'Show section'}
                            aria-label={
                              block.enabled
                                ? `Hide ${block.title}`
                                : `Show ${block.title}`
                            }
                            className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                              block.enabled
                                ? 'bg-[#9CD8FF] text-[#141418]'
                                : 'bg-[#EAE7E1] text-[#141418]'
                            }`}
                          >
                            {block.enabled ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBlock(block.id)}
                            title="Delete section"
                            aria-label={`Delete ${block.title}`}
                            className="w-7 h-7 rounded-lg bg-[#FFD6E8] hover:bg-[#FFB7D5] text-[#141418] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Actual Interactive Storefront Block Preview (Every inner text/image/button clickable!) */}
                      <div className="overflow-hidden rounded-b-3xl pb-3">
                        <StorefrontBlockRenderer
                          block={block}
                          previewMode
                          selectedField={isSelected ? selectedField : null}
                          onSelectElement={(field) => {
                            setSelectedId(block.id);
                            setSelectedField(field);
                            focusFieldInput(field);
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* PACKS PAGE VISUAL CANVAS */}
          {activePage === 'packs' && (
            <div className="bg-gradient-to-b from-[#EBF7FF] via-[#FFFCF7] to-[#F3EEFF] min-h-[420px] p-5 sm:p-7 space-y-6">
              <div className="inline-flex items-center gap-1.5 text-[11px] text-[#141418]/65 bg-white/80 px-3 py-1 rounded-full border border-[#141418]/10">
                <span>Home</span>
                <span>/</span>
                <span className="font-bold text-[#141418]">
                  {getOv('packs.listTitle')?.text || 'Active Card Packs'}
                </span>
              </div>

              <div>
                <h1
                  {...subPageSlotProps('packs.listTitle', 'h1.packsTitle')}
                  className={`text-2xl sm:text-3xl text-[#141418] inline-block px-2 py-1 ${
                    getOv('packs.listTitle')?.hidden ? 'opacity-40 line-through' : ''
                  } ${subPageSlotProps('packs.listTitle', 'h1.packsTitle').className}`}
                >
                  {getOv('packs.listTitle')?.text || 'Active Card Packs'}
                </h1>
              </div>

              {/* Sample Pack Cards Mirroring PacksPage */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {packs.slice(0, 2).map((pack) => (
                  <div
                    key={pack.id}
                    className="bg-white rounded-3xl cre-outline cre-shadow-sm p-4 flex items-center gap-4"
                  >
                    <div className="w-24 aspect-[3/4] shrink-0">
                      <SafeArtwork
                        src={pack.imageUrl}
                        alt={pack.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <div className="text-lg font-bold text-[#141418] truncate">
                        {pack.name}
                      </div>
                      <button
                        type="button"
                        {...subPageSlotProps('packs.enterBtn', 'button.enterPack')}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9CD8FF] cre-outline text-xs font-bold ${
                          getOv('packs.enterBtn')?.hidden ? 'opacity-40 line-through' : ''
                        } ${subPageSlotProps('packs.enterBtn', 'button.enterPack').className}`}
                      >
                        {getOv('packs.enterBtn')?.text || 'Enter Pack'} →
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pack Prizes Heading Preview */}
              <div className="bg-white/85 rounded-3xl border border-[#141418]/12 p-5 space-y-3">
                <h2
                  {...subPageSlotProps('packs.prizesHeading', 'h2.prizesHeading')}
                  className={`text-xl font-bold text-[#141418] inline-block px-2 py-1 ${
                    getOv('packs.prizesHeading')?.hidden
                      ? 'opacity-40 line-through'
                      : ''
                  } ${
                    subPageSlotProps('packs.prizesHeading', 'h2.prizesHeading')
                      .className
                  }`}
                >
                  {getOv('packs.prizesHeading')?.text || 'Pack Prizes'}
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {prizes.slice(0, 3).map((pr) => (
                    <div
                      key={pr.id}
                      className="rounded-2xl bg-[#FFFCF7] border border-[#141418]/10 p-2 text-center"
                    >
                      <SafeArtwork
                        src={pr.imageUrl}
                        alt={pr.name || 'Prize'}
                        className="w-full h-20 object-contain mx-auto"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* WAREHOUSE PAGE VISUAL CANVAS */}
          {activePage === 'warehouse' && (
            <div className="bg-gradient-to-b from-[#EBF7FF] via-[#FFFCF7] to-[#F3EEFF] min-h-[420px] p-5 sm:p-7 space-y-5">
              <div className="inline-flex items-center gap-1.5 text-[11px] text-[#141418]/65 bg-white/80 px-3 py-1 rounded-full border border-[#141418]/10">
                <span>Home</span>
                <span>/</span>
                <span className="font-bold text-[#141418]">
                  {getOv('warehouse.title')?.text || 'Prize Warehouse'}
                </span>
              </div>

              <div
                {...subPageSlotProps('warehouse.headerBanner', 'section.banner')}
                className={`rounded-2xl cre-outline cre-shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  getOv('warehouse.headerBanner')?.hidden ? 'opacity-40' : ''
                } ${
                  subPageSlotProps('warehouse.headerBanner', 'section.banner')
                    .className
                }`}
                style={{
                  backgroundColor:
                    getOv('warehouse.headerBanner')?.accentColor || '#E3F4FF',
                }}
              >
                <div className="space-y-1.5 max-w-lg">
                  <div
                    {...subPageSlotProps('warehouse.kicker', 'div.kicker')}
                    className={`text-[11px] font-bold uppercase tracking-wider text-[#141418]/70 inline-block px-1.5 py-0.5 ${
                      getOv('warehouse.kicker')?.hidden
                        ? 'opacity-40 line-through'
                        : ''
                    } ${
                      subPageSlotProps('warehouse.kicker', 'div.kicker').className
                    }`}
                  >
                    {getOv('warehouse.kicker')?.text || 'CRE CARD Storage'}
                  </div>

                  <div>
                    <h1
                      {...subPageSlotProps('warehouse.title', 'h1.title')}
                      className={`text-2xl text-[#141418] inline-block px-1.5 py-0.5 ${
                        getOv('warehouse.title')?.hidden
                          ? 'opacity-40 line-through'
                          : ''
                      } ${
                        subPageSlotProps('warehouse.title', 'h1.title').className
                      }`}
                    >
                      {getOv('warehouse.title')?.text || 'Prize Warehouse'}
                    </h1>
                  </div>

                  <p
                    {...subPageSlotProps('warehouse.subtitle', 'p.subtitle')}
                    className={`text-xs text-[#141418]/75 px-1.5 py-0.5 ${
                      getOv('warehouse.subtitle')?.hidden
                        ? 'opacity-40 line-through'
                        : ''
                    } ${
                      subPageSlotProps('warehouse.subtitle', 'p.subtitle')
                        .className
                    }`}
                  >
                    {getOv('warehouse.subtitle')?.text ||
                      'Won cards arrive here. Claim each prize according to its pack delivery or redemption setting.'}
                  </p>
                </div>

                <button
                  type="button"
                  {...subPageSlotProps('warehouse.ctaButton', 'button.cta')}
                  className={`px-4 py-2.5 rounded-xl bg-white cre-outline text-xs font-bold shrink-0 ${
                    getOv('warehouse.ctaButton')?.hidden
                      ? 'opacity-40 line-through'
                      : ''
                  } ${
                    subPageSlotProps('warehouse.ctaButton', 'button.cta').className
                  }`}
                >
                  {getOv('warehouse.ctaButton')?.text || 'Draw More Packs'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 opacity-80">
                {prizes.slice(0, 3).map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-2xl bg-white border border-[#141418]/12 p-3 text-center space-y-1.5"
                  >
                    <SafeArtwork
                      src={pr.imageUrl}
                      alt={pr.name || 'Warehouse prize'}
                      className="w-full h-24 object-contain"
                    />
                    <div className="text-[11px] font-bold text-[#141418]/70 truncate">
                      {pr.name || 'Stored Card'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE PAGE VISUAL CANVAS */}
          {activePage === 'profile' && (
            <div className="bg-gradient-to-b from-[#EBF7FF] via-[#FFFCF7] to-[#F3EEFF] min-h-[420px] p-5 sm:p-7 space-y-5">
              {/* IG Profile Header Mockup */}
              <div className="bg-white rounded-3xl cre-outline cre-shadow-sm p-5 flex items-center gap-5">
                <div
                  {...subPageSlotProps('profile.avatarFallback', 'img.defaultAvatar')}
                  className={`w-20 h-20 rounded-full p-1 bg-gradient-to-tr from-[#FF9F68] via-[#FF5E8E] to-[#9CD8FF] border-2 border-[#141418] shrink-0 ${
                    subPageSlotProps('profile.avatarFallback', 'img.defaultAvatar')
                      .className
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-[#FFFCF7] overflow-hidden border border-[#141418]">
                    <SafeArtwork
                      src={getOv('profile.avatarFallback')?.imageUrl || ''}
                      alt="Default Collector Avatar"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-lg font-bold text-[#141418]">
                    Collector Profile Header
                  </div>
                  <p className="text-xs text-[#141418]/65">
                    Click the circular avatar on the left to replace the default badge image shown for new collectors.
                  </p>
                </div>
              </div>

              {/* Delivery Tracker Editable Header Mockup */}
              <div className="bg-white rounded-3xl cre-outline cre-shadow-sm p-5 space-y-2">
                <h2
                  {...subPageSlotProps('profile.trackerTitle', 'h2.trackerTitle')}
                  className={`text-xl font-bold text-[#141418] inline-block px-1.5 py-0.5 ${
                    getOv('profile.trackerTitle')?.hidden
                      ? 'opacity-40 line-through'
                      : ''
                  } ${
                    subPageSlotProps('profile.trackerTitle', 'h2.trackerTitle')
                      .className
                  }`}
                >
                  {getOv('profile.trackerTitle')?.text ||
                    'Live Parcel Delivery Tracker'}
                </h2>
                <p
                  {...subPageSlotProps('profile.trackerDesc', 'p.trackerDesc')}
                  className={`text-xs text-[#141418]/75 px-1.5 py-0.5 ${
                    getOv('profile.trackerDesc')?.hidden
                      ? 'opacity-40 line-through'
                      : ''
                  } ${
                    subPageSlotProps('profile.trackerDesc', 'p.trackerDesc')
                      .className
                  }`}
                >
                  {getOv('profile.trackerDesc')?.text ||
                    'Request shipping on any prize in your Warehouse to follow live courier steps below.'}
                </p>
                <div className="pt-2 flex items-center gap-2 text-[11px] text-[#141418]/55">
                  <span className="px-2.5 py-1 rounded-full bg-[#E3F4FF] border border-[#141418]/15">
                    Ordered
                  </span>
                  <span>→</span>
                  <span className="px-2.5 py-1 rounded-full bg-[#FFF2B2] border border-[#141418]/15">
                    Packed
                  </span>
                  <span>→</span>
                  <span className="px-2.5 py-1 rounded-full bg-[#EAE2FF] border border-[#141418]/15">
                    Delivered
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Mini Footer Preview */}
          <div className="bg-[#FFFCF7] border-t-2 border-[#141418]/15 px-4 py-2.5 text-center text-[11px] text-[#141418]/65">
            CRE CARD Studio Footer
          </div>
        </div>

        {/* RIGHT INSPECTOR PANEL */}
        <div
          ref={inspectorRef}
          className="lg:col-span-4 lg:sticky lg:top-4 bg-white rounded-3xl cre-outline cre-shadow p-5 space-y-4"
        >
          {/* HOME BLOCK INSPECTOR */}
          {activePage === 'home' ? (
            !selectedBlock ? (
              <div className="py-10 text-center space-y-2 text-xs text-[#141418]/70">
                <Type className="w-8 h-8 mx-auto text-[#141418]/40" />
                <div>
                  Click any text, image, button, or section box on the left canvas to edit it here.
                </div>
              </div>
            ) : (
              <>
                <div className="pb-3 border-b border-[#141418]/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#3C8EC9]">
                      <span>{selectedBlock.type}</span>
                      {selectedField && (
                        <span className="px-1.5 py-0.5 rounded bg-[#E3F4FF] text-[#141418] font-mono lowercase">
                          &lt;{FIELD_LABELS[selectedField]}&gt;
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[#141418] truncate mt-0.5">
                      {selectedBlock.title || 'Untitled Section'}
                    </h3>
                  </div>
                  <span className="text-xs text-[#141418]/65 shrink-0">
                    #{draftBlocks.findIndex((b) => b.id === selectedBlock.id) + 1}
                  </span>
                </div>

                {/* Quick Clickable Element Chips for this section */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'title',
                      'kicker',
                      'description',
                      'imageUrl',
                      ...(selectedBlock.type !== 'hero' &&
                      selectedBlock.type !== 'marquee'
                        ? (['ctaLabel'] as EditableBlockField[])
                        : []),
                      ...(selectedBlock.type === 'daily-checkin'
                        ? (['secondaryCtaLabel'] as EditableBlockField[])
                        : []),
                    ] as EditableBlockField[]
                  ).map((f) => {
                    const active = selectedField === f;
                    const hidden = selectedHiddenSet.has(f);
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          setSelectedField(f);
                          focusFieldInput(f);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-mono border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#9CD8FF] border-[#141418] font-bold text-[#141418]'
                            : 'bg-[#F5F3EF] border-[#141418]/15 text-[#141418]/75 hover:bg-[#E3F4FF]'
                        } ${hidden ? 'opacity-50 line-through' : ''}`}
                      >
                        {FIELD_LABELS[f]}
                      </button>
                    );
                  })}
                </div>

                {/* Heading / Title */}
                <div className={`space-y-1 ${fieldRing('title')}`}>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="builder-title"
                      className="block text-xs font-bold text-[#141418]"
                    >
                      Heading / Title (标题文字)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        toggleBlockFieldVisibility(selectedBlock, 'title')
                      }
                      aria-label="Toggle heading visibility"
                      className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                    >
                      {selectedHiddenSet.has('title') ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Hidden
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Visible
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    ref={titleInputRef}
                    id="builder-title"
                    type="text"
                    maxLength={100}
                    value={selectedBlock.title}
                    onChange={(e) =>
                      patchBlock(selectedBlock.id, { title: e.target.value })
                    }
                    onBlur={flushTextEdits}
                    placeholder="Enter heading text..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                  />
                </div>

                {/* Small Kicker */}
                <div className={`space-y-1 ${fieldRing('kicker')}`}>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="builder-kicker"
                      className="block text-xs font-bold text-[#141418]"
                    >
                      Small Label / Kicker (顶部小字)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        toggleBlockFieldVisibility(selectedBlock, 'kicker')
                      }
                      aria-label="Toggle kicker visibility"
                      className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                    >
                      {selectedHiddenSet.has('kicker') ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Hidden
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Visible
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    ref={kickerInputRef}
                    id="builder-kicker"
                    type="text"
                    maxLength={80}
                    value={selectedBlock.kicker ?? ''}
                    onChange={(e) =>
                      patchBlock(selectedBlock.id, { kicker: e.target.value })
                    }
                    onBlur={flushTextEdits}
                    placeholder="e.g. Limited Collection"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                  />
                </div>

                {/* Description / Body Copy */}
                <div className={`space-y-1 ${fieldRing('description')}`}>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="builder-desc"
                      className="block text-xs font-bold text-[#141418]"
                    >
                      Subtitle / Description (说明文字)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        toggleBlockFieldVisibility(selectedBlock, 'description')
                      }
                      aria-label="Toggle description visibility"
                      className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                    >
                      {selectedHiddenSet.has('description') ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Hidden
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Visible
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    ref={descInputRef}
                    id="builder-desc"
                    rows={3}
                    maxLength={320}
                    value={selectedBlock.description}
                    onChange={(e) =>
                      patchBlock(selectedBlock.id, {
                        description: e.target.value,
                      })
                    }
                    onBlur={flushTextEdits}
                    placeholder="Enter subtitle or body copy..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                  />
                </div>

                {/* Button Labels */}
                {selectedBlock.type !== 'hero' &&
                  selectedBlock.type !== 'marquee' && (
                    <div className="grid grid-cols-1 gap-3">
                      <div className={`space-y-1 ${fieldRing('ctaLabel')}`}>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="builder-cta"
                            className="block text-xs font-bold text-[#141418]"
                          >
                            Button Text (按钮文字)
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              toggleBlockFieldVisibility(
                                selectedBlock,
                                'ctaLabel'
                              )
                            }
                            aria-label="Toggle primary button visibility"
                            className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                          >
                            {selectedHiddenSet.has('ctaLabel') ? (
                              <>
                                <EyeOff className="w-3 h-3" /> Hidden
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3" /> Visible
                              </>
                            )}
                          </button>
                        </div>
                        <input
                          ref={ctaInputRef}
                          id="builder-cta"
                          type="text"
                          maxLength={40}
                          value={selectedBlock.ctaLabel ?? ''}
                          onChange={(e) =>
                            patchBlock(selectedBlock.id, {
                              ctaLabel: e.target.value,
                            })
                          }
                          onBlur={flushTextEdits}
                          placeholder="e.g. Explore Packs"
                          className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                        />
                      </div>

                      {selectedBlock.type === 'daily-checkin' && (
                        <div
                          className={`space-y-1 ${fieldRing(
                            'secondaryCtaLabel'
                          )}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="builder-cta-2"
                              className="block text-xs font-bold text-[#141418]"
                            >
                              Secondary Button Text
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                toggleBlockFieldVisibility(
                                  selectedBlock,
                                  'secondaryCtaLabel'
                                )
                              }
                              aria-label="Toggle secondary button visibility"
                              className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                            >
                              {selectedHiddenSet.has('secondaryCtaLabel') ? (
                                <>
                                  <EyeOff className="w-3 h-3" /> Hidden
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" /> Visible
                                </>
                              )}
                            </button>
                          </div>
                          <input
                            ref={secondaryCtaInputRef}
                            id="builder-cta-2"
                            type="text"
                            maxLength={40}
                            value={selectedBlock.secondaryCtaLabel ?? ''}
                            onChange={(e) =>
                              patchBlock(selectedBlock.id, {
                                secondaryCtaLabel: e.target.value,
                              })
                            }
                            onBlur={flushTextEdits}
                            placeholder="How to Open Packs"
                            className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                          />
                        </div>
                      )}
                    </div>
                  )}

                {/* Image Upload / URL Replacement */}
                <div
                  className={`space-y-2 p-3 rounded-2xl bg-[#FFFCF7] cre-outline ${
                    selectedField === 'imageUrl'
                      ? 'ring-2 ring-[#3C8EC9]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#141418] flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#3C8EC9]" />
                      Section Image (更改图片)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          toggleBlockFieldVisibility(selectedBlock, 'imageUrl')
                        }
                        aria-label="Toggle image visibility"
                        className="text-[11px] inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] cursor-pointer"
                      >
                        {selectedHiddenSet.has('imageUrl') ? (
                          <>
                            <EyeOff className="w-3 h-3" /> Hidden
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" /> Visible
                          </>
                        )}
                      </button>
                      {selectedBlock.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            patchBlock(
                              selectedBlock.id,
                              { imageUrl: undefined },
                              true
                            )
                          }
                          className="text-[11px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedBlock.imageUrl && (
                    <div className="rounded-xl cre-outline bg-white p-1.5 overflow-hidden">
                      <SafeArtwork
                        src={selectedBlock.imageUrl}
                        alt={selectedBlock.title}
                        className="w-full h-28 object-contain"
                      />
                    </div>
                  )}

                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingImage}
                    aria-label="Upload section image"
                    onChange={(e) =>
                      handleImageFileUpload(e, {
                        mode: 'home',
                        blockId: selectedBlock.id,
                      })
                    }
                    className="block w-full text-xs file:mr-2.5 file:py-1.5 file:px-3 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#E3F4FF] file:text-[#141418] file:font-semibold file:cursor-pointer"
                  />

                  <input
                    ref={imageUrlInputRef}
                    type="text"
                    inputMode="url"
                    aria-label="Paste image URL"
                    value={selectedBlock.imageUrl ?? ''}
                    onChange={(e) =>
                      patchBlock(selectedBlock.id, {
                        imageUrl: e.target.value,
                      })
                    }
                    onBlur={flushTextEdits}
                    placeholder="Or paste image URL..."
                    className="w-full px-3 py-1.5 rounded-xl bg-white cre-outline text-xs"
                  />

                  {imageUploadError && (
                    <p className="text-[11px] text-[#B91C1C]">
                      {imageUploadError}
                    </p>
                  )}
                </div>

                {/* Background Accent Color */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[#141418]">
                    Section Accent Tint
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_SWATCHES.map((swatch) => {
                      const active =
                        (selectedBlock.accentColor || '').toUpperCase() ===
                        swatch.value.toUpperCase();
                      return (
                        <button
                          key={swatch.value}
                          type="button"
                          onClick={() =>
                            patchBlock(
                              selectedBlock.id,
                              { accentColor: swatch.value },
                              true
                            )
                          }
                          title={swatch.label}
                          aria-label={`Set color ${swatch.label}`}
                          className={`w-7 h-7 rounded-lg border-2 border-[#141418] cursor-pointer transition-transform ${
                            active ? 'scale-110 ring-2 ring-[#3C8EC9]' : ''
                          }`}
                          style={{ backgroundColor: swatch.value }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Quick Section Actions */}
                <div className="pt-2 border-t border-[#141418]/15 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => commitBlocks(draftBlocks)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer hover:bg-[#82CCFF]"
                  >
                    Save &amp; Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBlock(selectedBlock.id)}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-[#FFD6E8] cre-outline text-xs font-bold cursor-pointer hover:bg-[#FFC4DF]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </>
            )
          ) : (
            /* PACKS / WAREHOUSE / PROFILE ELEMENT INSPECTOR */
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#141418]/15">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#3C8EC9]">
                  {PAGE_TABS.find((t) => t.key === activePage)?.label} · DOM Element Inspector
                </div>
                <h3 className="text-lg font-bold text-[#141418] mt-0.5">
                  {selectedOverride?.label || 'Select an element'}
                </h3>
              </div>

              {/* Element selector pills for this page */}
              <div className="flex flex-wrap gap-1.5">
                {draftOverrides
                  .filter((o) => o.page === activePage)
                  .map((ov) => (
                    <button
                      key={ov.id}
                      type="button"
                      onClick={() => selectSubPageElement(ov.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                        selectedOverride?.id === ov.id
                          ? 'bg-[#9CD8FF] border-[#141418] font-bold text-[#141418]'
                          : 'bg-[#F5F3EF] border-[#141418]/15 text-[#141418]/75 hover:bg-[#E3F4FF]'
                      } ${ov.hidden ? 'opacity-50 line-through' : ''}`}
                    >
                      {ov.label}
                    </button>
                  ))}
              </div>

              {selectedOverride && (
                <div className="space-y-4 pt-1">
                  {/* Text Input for text / button */}
                  {(selectedOverride.kind === 'text' ||
                    selectedOverride.kind === 'button') && (
                    <div className="space-y-1">
                      <label
                        htmlFor="override-text-input"
                        className="block text-xs font-bold text-[#141418]"
                      >
                        Element Text (文字内容)
                      </label>
                      <input
                        ref={overrideTextInputRef}
                        id="override-text-input"
                        type="text"
                        maxLength={220}
                        value={selectedOverride.text ?? ''}
                        onChange={(e) =>
                          patchOverride(selectedOverride.id, {
                            text: e.target.value,
                          })
                        }
                        onBlur={flushTextEdits}
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
                      />
                    </div>
                  )}

                  {/* Image Upload / URL for image element */}
                  {selectedOverride.kind === 'image' && (
                    <div className="space-y-2 p-3 rounded-2xl bg-[#FFFCF7] cre-outline">
                      <span className="text-xs font-bold text-[#141418] flex items-center gap-1.5">
                        <ImagePlus className="w-3.5 h-3.5 text-[#3C8EC9]" />
                        Element Image (更改图片)
                      </span>
                      {selectedOverride.imageUrl && (
                        <div className="rounded-xl cre-outline bg-white p-1.5 overflow-hidden">
                          <SafeArtwork
                            src={selectedOverride.imageUrl}
                            alt={selectedOverride.label}
                            className="w-full h-28 object-contain"
                          />
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        aria-label="Upload element image"
                        onChange={(e) =>
                          handleImageFileUpload(e, {
                            mode: 'page',
                            overrideId: selectedOverride.id,
                          })
                        }
                        className="block w-full text-xs file:mr-2.5 file:py-1.5 file:px-3 file:rounded-xl file:border-2 file:border-[#141418] file:bg-[#E3F4FF] file:text-[#141418] file:font-semibold file:cursor-pointer"
                      />
                      <input
                        type="text"
                        inputMode="url"
                        aria-label="Paste element image URL"
                        value={selectedOverride.imageUrl ?? ''}
                        onChange={(e) =>
                          patchOverride(selectedOverride.id, {
                            imageUrl: e.target.value,
                          })
                        }
                        onBlur={flushTextEdits}
                        placeholder="Or paste image URL..."
                        className="w-full px-3 py-1.5 rounded-xl bg-white cre-outline text-xs"
                      />
                      {imageUploadError && (
                        <p className="text-[11px] text-[#B91C1C]">
                          {imageUploadError}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Section Accent Color */}
                  {selectedOverride.kind === 'section' && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-[#141418]">
                        Banner Background Tint
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {ACCENT_SWATCHES.map((swatch) => {
                          const active =
                            (selectedOverride.accentColor || '').toUpperCase() ===
                            swatch.value.toUpperCase();
                          return (
                            <button
                              key={swatch.value}
                              type="button"
                              onClick={() =>
                                patchOverride(
                                  selectedOverride.id,
                                  { accentColor: swatch.value },
                                  true
                                )
                              }
                              title={swatch.label}
                              aria-label={`Set tint ${swatch.label}`}
                              className={`w-7 h-7 rounded-lg border-2 border-[#141418] cursor-pointer transition-transform ${
                                active ? 'scale-110 ring-2 ring-[#3C8EC9]' : ''
                              }`}
                              style={{ backgroundColor: swatch.value }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Show / Hide Toggle + Save */}
                  <div className="pt-2 border-t border-[#141418]/15 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        patchOverride(
                          selectedOverride.id,
                          { hidden: !selectedOverride.hidden },
                          true
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl cre-outline text-xs font-bold cursor-pointer ${
                        selectedOverride.hidden
                          ? 'bg-[#EAE7E1] text-[#141418]'
                          : 'bg-[#FFD6E8] text-[#141418]'
                      }`}
                    >
                      {selectedOverride.hidden ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          Show Element
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          Hide Element
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => commitOverrides(draftOverrides)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer hover:bg-[#82CCFF]"
                    >
                      Save &amp; Publish
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function StackBlocksModal() {
  const { isAdmin, builderModalOpen, setBuilderModalOpen } = useStore();

  useEffect(() => {
    if (!builderModalOpen || !isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuilderModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [builderModalOpen, isAdmin, setBuilderModalOpen]);

  if (!isAdmin || !builderModalOpen) return null;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Visual Page Builder"
        className="fixed inset-0 z-50 bg-[#141418]/70 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        onClick={() => setBuilderModalOpen(false)}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-7xl rounded-3xl bg-[#FFFCF7] cre-outline cre-shadow-lg overflow-hidden my-auto max-h-[92vh] flex flex-col"
        >
          <div className="px-5 py-3.5 bg-[#EAE2FF] border-b-[2.5px] border-[#141418] flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl text-[#141418] flex items-center gap-2">
              <Blocks className="w-5 h-5" />
              Visual Storefront Page Builder
            </h2>
            <button
              type="button"
              onClick={() => setBuilderModalOpen(false)}
              aria-label="Close Page Builder modal"
              className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto">
            <StackBlocksBuilder />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
