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
import { getFulfillmentLabel, getWarehouseStatusLabel } from '../utils/drawLogic';
import { SafeArtwork } from './CreLogo';

type WarehouseFilter = 'all' | 'stored' | 'shipping' | 'code';

export function WarehousePage() {
  const {
    user,
    warehouseItems,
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-8 sm:p-10 text-center space-y-5">
          <PackageOpen className="w-14 h-14 mx-auto text-[#3C8EC9]" />
          <h1 className="text-3xl text-[#141418]">Prize Warehouse</h1>
          <p className="text-base text-[#141418]/75 max-w-md mx-auto">
            Sign in to view prizes you have drawn and request physical shipping
            or digital redemption codes.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-6 py-3 rounded-2xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-lg cursor-pointer"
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header + Summary Metrics */}
      <div className="bg-[#E3F4FF] rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs text-[#141418]/75">CRE CARD Customer Storage</div>
          <h1 className="text-3xl sm:text-4xl text-[#141418]">Prize Warehouse</h1>
          <p className="text-base text-[#141418]/80 leading-relaxed">
            Every prize won from pack draws arrives here. Choose to ship an
            item out to your delivery address or request a redemption code from
            Studio Admin.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0">
          <div className="bg-white rounded-2xl cre-outline px-4 py-3 text-center">
            <div className="text-xs text-[#141418]/70">In Storage</div>
            <div className="text-2xl text-[#141418] tabular-nums mt-0.5">
              {counts.stored}
            </div>
          </div>
          <div className="bg-[#FFD6E8] rounded-2xl cre-outline px-4 py-3 text-center">
            <div className="text-xs text-[#141418]/70">Shipping</div>
            <div className="text-2xl text-[#141418] tabular-nums mt-0.5">
              {counts.shipping}
            </div>
          </div>
          <div className="bg-[#EAE2FF] rounded-2xl cre-outline px-4 py-3 text-center">
            <div className="text-xs text-[#141418]/70">Codes</div>
            <div className="text-2xl text-[#141418] tabular-nums mt-0.5">
              {counts.code}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `All (${myItems.length})`],
              ['stored', `In Warehouse (${counts.stored})`],
              ['shipping', `Shipping (${counts.shipping})`],
              ['code', `Redemption Codes (${counts.code})`],
            ] as [WarehouseFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-4 py-2 rounded-xl cre-outline text-sm cursor-pointer transition-colors ${
                filter === key ? 'bg-[#9CD8FF]' : 'bg-white hover:bg-[#E3F4FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedPackId(null);
            setActiveView('packs');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Draw More Packs
        </button>
      </div>

      {/* Warehouse Items Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-12 text-center space-y-3">
          <PackageOpen className="w-11 h-11 mx-auto text-[#141418]/50" />
          <h2 className="text-2xl text-[#141418]">No Prizes in This View</h2>
          <p className="text-sm text-[#141418]/75 max-w-md mx-auto">
            Head to the Packs page to draw prizes. Every drawn prize is
            automatically stored in your Warehouse.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const statusBg =
              item.status === 'stored'
                ? 'bg-[#E3F4FF]'
                : item.status === 'shipping_requested' || item.status === 'code_requested'
                ? 'bg-[#FFD6E8]'
                : 'bg-[#EAE2FF]';

            return (
              <article
                key={item.id}
                className="bg-transparent rounded-3xl cre-outline cre-shadow overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[3/4] bg-transparent border-b-[2.5px] border-[#141418] overflow-hidden relative p-2">
                  <SafeArtwork
                    src={item.prizeImageUrl}
                    alt={`${item.packName} drawn prize`}
                    className="w-full h-full object-contain"
                  />
                  <span
                    className={`absolute top-3 left-3 px-3 py-1 rounded-xl cre-outline text-xs text-[#141418] ${statusBg}`}
                  >
                    {getWarehouseStatusLabel(item.status)}
                  </span>
                </div>

                <div className="bg-white/95 flex-1 flex flex-col justify-between">
                  <div className="p-5 space-y-2">
                    <div className="text-xs text-[#141418]/65">
                      {getFulfillmentLabel(item.fulfillmentType)} · Drawn{' '}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                    <h2 className="text-xl text-[#141418]">{item.packName}</h2>

                    {item.status === 'shipping_requested' && (
                      <div className="mt-2 p-3 rounded-xl bg-[#FFFCF7] cre-outline text-xs space-y-1 text-[#141418]/85">
                        <div>
                          <strong>Recipient:</strong> {item.recipientName} ({item.recipientPhone})
                        </div>
                        <div className="break-words">
                          <strong>Address:</strong> {item.shippingAddress}
                        </div>
                        {item.shippingNote && (
                          <div>
                            <strong>Note:</strong> {item.shippingNote}
                          </div>
                        )}
                      </div>
                    )}

                    {item.status === 'shipped' && (
                      <div className="mt-2 p-3 rounded-xl bg-[#E3F4FF] cre-outline text-xs space-y-1 text-[#141418]">
                        <div className="inline-flex items-center gap-1.5 font-bold">
                          <PackageCheck className="w-4 h-4" />
                          Shipped Out
                        </div>
                        {item.trackingNumber && (
                          <div>Tracking / Courier: {item.trackingNumber}</div>
                        )}
                        {item.recipientName && (
                          <div className="text-[#141418]/75">
                            To: {item.recipientName}
                          </div>
                        )}
                      </div>
                    )}

                    {item.status === 'code_requested' && (
                      <div className="mt-2 p-3 rounded-xl bg-[#FFFCF7] cre-outline text-xs text-[#141418]/85">
                        Redemption code requested — waiting for Studio Admin to issue your code.
                        {item.requestNote ? ` (${item.requestNote})` : ''}
                      </div>
                    )}

                    {item.status === 'code_issued' && item.redemptionCode && (
                      <div className="mt-2 p-3 rounded-xl bg-[#EAE2FF] cre-outline space-y-2">
                        <div className="text-xs text-[#141418]/75">
                          Your Redemption Code:
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-white rounded-xl cre-outline px-3 py-2">
                          <code className="text-sm font-bold text-[#141418] break-all">
                            {item.redemptionCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.id, item.redemptionCode!)}
                            aria-label="Copy redemption code"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#9CD8FF] cre-outline text-xs cursor-pointer shrink-0"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                {item.status === 'stored' && (() => {
                  const allowShipping = item.fulfillmentType !== 'code';
                  const allowCode = item.fulfillmentType !== 'shipping';
                  return (
                    <div
                      className={`px-5 pb-5 grid gap-2.5 ${
                        allowShipping && allowCode
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1'
                      }`}
                    >
                      {allowShipping && (
                        <button
                          type="button"
                          onClick={() => openShippingModal(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs cursor-pointer"
                        >
                          <Truck className="w-4 h-4" />
                          Request Shipping
                        </button>
                      )}
                      {allowCode && (
                        <button
                          type="button"
                          onClick={() => openCodeModal(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-xs cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                          Redemption Code
                        </button>
                      )}
                    </div>
                  );
                })()}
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
