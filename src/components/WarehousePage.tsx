import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  PackageCheck,
  PackageOpen,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { WarehouseItem } from '../types/cre';
import {
  getFulfillmentLabel,
  getWarehouseStatusLabel,
  resolveEffectiveFulfillment,
} from '../utils/drawLogic';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';
import { DeliveryTracker } from './DeliveryTracker';

type WarehouseFilter = 'all' | 'stored' | 'shipping' | 'code';

export function WarehousePage() {
  const {
    user,
    packs,
    prizes,
    warehouseItems,
    pageOverrides,
    setAuthModalOpen,
    setActiveView,
    setSelectedPackId,
    requestWarehouseShipping,
    requestWarehouseCode,
  } = useStore();

  const [filter, setFilter] = useState<WarehouseFilter>('all');
  const [shippingTarget, setShippingTarget] = useState<WarehouseItem | null>(null);
  const [codeTarget, setCodeTarget] = useState<WarehouseItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Shipping form fields
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingNote, setShippingNote] = useState('');

  // Code request note
  const [codeRequestNote, setCodeRequestNote] = useState('');

  const packMap = useMemo(
    () => new Map(packs.map((p) => [p.id, p])),
    [packs]
  );
  const prizeMap = useMemo(
    () => new Map(prizes.map((pr) => [pr.id, pr])),
    [prizes]
  );

  const myItems = useMemo(() => {
    if (!user) return [];
    return warehouseItems.filter((item) => item.uid === user.uid);
  }, [warehouseItems, user]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return myItems;
    if (filter === 'stored') return myItems.filter((i) => i.status === 'stored');
    if (filter === 'shipping') {
      return myItems.filter(
        (i) => i.status === 'shipping_requested' || i.status === 'shipped'
      );
    }
    return myItems.filter(
      (i) => i.status === 'code_requested' || i.status === 'code_issued'
    );
  }, [myItems, filter]);

  const counts = useMemo(
    () => ({
      stored: myItems.filter((i) => i.status === 'stored').length,
      shipping: myItems.filter(
        (i) => i.status === 'shipping_requested' || i.status === 'shipped'
      ).length,
      code: myItems.filter(
        (i) => i.status === 'code_requested' || i.status === 'code_issued'
      ).length,
    }),
    [myItems]
  );

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <Breadcrumb
          items={[
            { label: 'Home', onClick: () => setActiveView('home') },
            { label: 'Prize Warehouse' },
          ]}
        />
        <div className="bg-white rounded-2xl cre-outline cre-shadow p-6 sm:p-8 text-center space-y-4">
          <PackageOpen className="w-11 h-11 mx-auto text-[#3C8EC9]" />
          <h1 className="text-2xl text-[#141418]">Prize Warehouse</h1>
          <p className="text-sm text-[#141418]/75 max-w-md mx-auto">
            Sign in to view prizes you have drawn and claim shipping or redemption codes.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm font-bold cursor-pointer"
          >
            Login / Sign Up
          </button>
        </div>
      </div>
    );
  }

  const openShippingModal = (item: WarehouseItem) => {
    setRecipientName(user.displayName || '');
    setRecipientPhone('');
    setShippingAddress('');
    setShippingNote('');
    setShippingTarget(item);
  };

  const openCodeModal = (item: WarehouseItem) => {
    setCodeRequestNote('');
    setCodeTarget(item);
  };

  const handleSubmitShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingTarget) return;
    const ok = await requestWarehouseShipping(shippingTarget.id, {
      recipientName,
      recipientPhone,
      shippingAddress,
      shippingNote,
    });
    if (ok) {
      setShippingTarget(null);
    }
  };

  const handleSubmitCodeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeTarget) return;
    const ok = await requestWarehouseCode(codeTarget.id, codeRequestNote);
    if (ok) {
      setCodeTarget(null);
    }
  };

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const whBannerOv = pageOverrides.find((o) => o.id === 'warehouse.headerBanner');
  const whKickerOv = pageOverrides.find((o) => o.id === 'warehouse.kicker');
  const whTitleOv = pageOverrides.find((o) => o.id === 'warehouse.title');
  const whSubtitleOv = pageOverrides.find((o) => o.id === 'warehouse.subtitle');
  const whCtaOv = pageOverrides.find((o) => o.id === 'warehouse.ctaButton');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
      <Breadcrumb
        items={[
          { label: 'Home', onClick: () => setActiveView('home') },
          { label: whTitleOv?.text || 'Prize Warehouse' },
        ]}
      />

      {/* Compact Header + Summary Chips */}
      {!whBannerOv?.hidden && (
        <div
          className="rounded-2xl cre-outline cre-shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{ backgroundColor: whBannerOv?.accentColor || '#E3F4FF' }}
        >
          <div className="space-y-1 max-w-xl">
            {!whKickerOv?.hidden && (
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#141418]/65">
                {whKickerOv?.text || 'CRE CARD Storage'}
              </div>
            )}
            {!whTitleOv?.hidden && (
              <h1 className="text-xl sm:text-2xl text-[#141418]">
                {whTitleOv?.text || 'Prize Warehouse'}
              </h1>
            )}
            {!whSubtitleOv?.hidden && (
              <p className="text-xs sm:text-sm text-[#141418]/75">
                {whSubtitleOv?.text ||
                  'Won cards arrive here. Claim each prize according to its pack delivery or redemption setting.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 shrink-0">
            <div className="bg-white rounded-xl cre-outline px-3 py-2 text-center min-w-[74px]">
              <div className="text-[10px] text-[#141418]/65">Stored</div>
              <div className="text-lg font-bold text-[#141418] tabular-nums leading-tight mt-0.5">
                {counts.stored}
              </div>
            </div>
            <div className="bg-[#FFD6E8] rounded-xl cre-outline px-3 py-2 text-center min-w-[74px]">
              <div className="text-[10px] text-[#141418]/65">Shipping</div>
              <div className="text-lg font-bold text-[#141418] tabular-nums leading-tight mt-0.5">
                {counts.shipping}
              </div>
            </div>
            <div className="bg-[#EAE2FF] rounded-xl cre-outline px-3 py-2 text-center min-w-[74px]">
              <div className="text-[10px] text-[#141418]/65">Codes</div>
              <div className="text-lg font-bold text-[#141418] tabular-nums leading-tight mt-0.5">
                {counts.code}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${myItems.length})`],
              ['stored', `In Warehouse (${counts.stored})`],
              ['shipping', `Shipping (${counts.shipping})`],
              ['code', `Codes (${counts.code})`],
            ] as [WarehouseFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-xl cre-outline text-xs font-semibold cursor-pointer transition-colors ${
                filter === key ? 'bg-[#9CD8FF]' : 'bg-white hover:bg-[#E3F4FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {!whCtaOv?.hidden && (
          <button
            type="button"
            onClick={() => {
              setSelectedPackId(null);
              setActiveView('packs');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {whCtaOv?.text || 'Draw More Packs'}
          </button>
        )}
      </div>

      {/* Compact Warehouse Items Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl cre-outline cre-shadow-sm p-8 text-center space-y-2">
          <PackageOpen className="w-9 h-9 mx-auto text-[#141418]/45" />
          <h2 className="text-lg text-[#141418]">No Prizes in This View</h2>
          <p className="text-xs text-[#141418]/70 max-w-sm mx-auto">
            Head to the Packs page to draw prizes. Drawn prizes appear right here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {filteredItems.map((item) => {
            const parentPack = packMap.get(item.packId);
            const prizeObj = prizeMap.get(item.prizeId);
            const effectiveMode = resolveEffectiveFulfillment(
              parentPack?.fulfillmentType,
              item.fulfillmentType
            );
            const allowShipping = effectiveMode !== 'code';
            const allowCode = effectiveMode !== 'shipping';
            const statusBg =
              item.status === 'stored'
                ? 'bg-[#E3F4FF]'
                : item.status === 'shipping_requested' || item.status === 'code_requested'
                ? 'bg-[#FFD6E8]'
                : 'bg-[#EAE2FF]';

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl cre-outline cre-shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div className="h-36 sm:h-40 bg-[#FFFCF7] border-b-[2px] border-[#141418] overflow-hidden relative p-2">
                  <SafeArtwork
                    src={item.prizeImageUrl}
                    alt={prizeObj?.name || `${item.packName} drawn prize`}
                    fallbackBg="bg-transparent"
                    className="w-full h-full object-contain"
                  />
                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg border-[1.5px] border-[#141418] text-[10px] font-bold text-[#141418] ${statusBg}`}
                  >
                    {getWarehouseStatusLabel(item.status)}
                  </span>
                </div>

                <div className="bg-white flex-1 flex flex-col justify-between">
                  <div className="p-3 space-y-1.5">
                    <div className="text-[10px] text-[#141418]/65 truncate">
                      {getFulfillmentLabel(effectiveMode)} ·{' '}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                    <h2 className="text-sm font-bold text-[#141418] truncate leading-tight">
                      {prizeObj?.name || item.packName}
                    </h2>
                    {prizeObj?.name && (
                      <div className="text-[11px] text-[#141418]/65 truncate">
                        {item.packName}
                      </div>
                    )}

                    {item.status === 'shipping_requested' && (
                      <div className="pt-1 space-y-1.5">
                        <DeliveryTracker status={item.status} compact />
                        <div className="p-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-[11px] space-y-0.5 text-[#141418]/85">
                          <div className="truncate">
                            <strong>To:</strong> {item.recipientName} ({item.recipientPhone})
                          </div>
                          <div className="line-clamp-2 break-words">
                            <strong>Addr:</strong> {item.shippingAddress}
                          </div>
                        </div>
                      </div>
                    )}

                    {item.status === 'shipped' && (
                      <div className="pt-1 space-y-1.5">
                        <DeliveryTracker
                          status={item.status}
                          trackingNumber={item.trackingNumber}
                          compact
                        />
                        <div className="p-2 rounded-xl bg-[#E3F4FF] border border-[#141418]/20 text-[11px] space-y-0.5 text-[#141418]">
                          <div className="inline-flex items-center gap-1 font-bold">
                            <PackageCheck className="w-3.5 h-3.5" />
                            Shipped Out
                          </div>
                          {item.trackingNumber && (
                            <div className="truncate">Tracking: {item.trackingNumber}</div>
                          )}
                        </div>
                      </div>
                    )}

                    {item.status === 'code_requested' && (
                      <div className="pt-1 p-2 rounded-xl bg-[#FFFCF7] border border-[#141418]/20 text-[11px] text-[#141418]/80">
                        Code requested — awaiting Admin issue.
                      </div>
                    )}

                    {item.status === 'code_issued' && item.redemptionCode && (
                      <div className="pt-1 p-2 rounded-xl bg-[#EAE2FF] border border-[#141418]/25 space-y-1">
                        <div className="text-[10px] text-[#141418]/75">Redemption Code</div>
                        <div className="flex items-center justify-between gap-1.5 bg-white rounded-lg border border-[#141418]/30 px-2 py-1">
                          <code className="text-xs font-bold text-[#141418] truncate">
                            {item.redemptionCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.id, item.redemptionCode!)}
                            aria-label="Copy redemption code"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#9CD8FF] border border-[#141418] text-[10px] font-bold cursor-pointer shrink-0"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {item.status === 'stored' && (
                    <div
                      className={`px-3 pb-3 grid gap-2 ${
                        allowShipping && allowCode ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {allowShipping && (
                        <button
                          type="button"
                          onClick={() => openShippingModal(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs font-bold cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Request Shipping</span>
                        </button>
                      )}
                      {allowCode && (
                        <button
                          type="button"
                          onClick={() => openCodeModal(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs font-bold cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Redemption Code</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Shipping Request Modal */}
      {shippingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request shipping for drawn prize"
          className="fixed inset-0 z-50 bg-[#141418]/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitShipping}
            className="bg-[#FFFCF7] rounded-3xl cre-outline cre-shadow-lg max-w-md w-full overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#E3F4FF] border-b-[2.5px] border-[#141418] flex items-center justify-between">
              <h2 className="text-2xl text-[#141418]">Request Shipping (寄出)</h2>
              <button
                type="button"
                onClick={() => setShippingTarget(null)}
                aria-label="Close shipping modal"
                className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label htmlFor="wh-recipient-name" className="block text-sm">
                  Recipient Name
                </label>
                <input
                  id="wh-recipient-name"
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="wh-recipient-phone" className="block text-sm">
                  Phone Number
                </label>
                <input
                  id="wh-recipient-phone"
                  type="tel"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="+60 12-345 6789"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="wh-shipping-address" className="block text-sm">
                  Delivery Address
                </label>
                <textarea
                  id="wh-shipping-address"
                  rows={3}
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Street, unit, city, postcode..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="wh-shipping-note" className="block text-sm">
                  Note (Optional)
                </label>
                <input
                  id="wh-shipping-note"
                  type="text"
                  value={shippingNote}
                  onChange={(e) => setShippingNote(e.target.value)}
                  placeholder="Delivery instructions..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press cursor-pointer"
              >
                Submit Shipping Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Redemption Code Request Modal */}
      {codeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request redemption code for drawn prize"
          className="fixed inset-0 z-50 bg-[#141418]/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitCodeRequest}
            className="bg-[#FFFCF7] rounded-3xl cre-outline cre-shadow-lg max-w-md w-full overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#FFD6E8] border-b-[2.5px] border-[#141418] flex items-center justify-between">
              <h2 className="text-2xl text-[#141418]">Request Redemption Code (兑换码)</h2>
              <button
                type="button"
                onClick={() => setCodeTarget(null)}
                aria-label="Close code request modal"
                className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-[#141418]/80 leading-relaxed">
                Submit a request for Studio Admin to issue a redemption code for
                this prize from <strong>{codeTarget.packName}</strong>.
              </p>

              <div className="space-y-1">
                <label htmlFor="wh-code-note" className="block text-sm">
                  Note for Admin (Optional)
                </label>
                <input
                  id="wh-code-note"
                  type="text"
                  value={codeRequestNote}
                  onChange={(e) => setCodeRequestNote(e.target.value)}
                  placeholder="Preferred platform or account handle..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm cre-btn-press cursor-pointer"
              >
                Submit Code Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
