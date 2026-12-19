import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  History,
  PackageOpen,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { LedgerEntryType } from '../types/cre';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';

type ActivityFilter = 'ALL' | 'DRAWS' | 'CHANCES' | 'WAREHOUSE';

export function ActivityPage() {
  const { user, ledger, setActiveView, setSelectedPackId, setAuthModalOpen } =
    useStore();
  const [filter, setFilter] = useState<ActivityFilter>('ALL');

  const personalLedger = useMemo(() => {
    if (!user) return [];
    return ledger.filter((entry) => entry.uid === user.uid);
  }, [ledger, user]);

  const filteredEntries = useMemo(() => {
    if (filter === 'ALL') return personalLedger;
    if (filter === 'DRAWS') {
      return personalLedger.filter((e) => e.type === 'PACK_DRAW');
    }
    if (filter === 'CHANCES') {
      return personalLedger.filter(
        (e) =>
          e.type === 'GRANT_CHANCES' ||
          e.type === 'RED_PACKET_CLAIM' ||
          e.type === 'DAILY_CHECK_IN' ||
          e.type === 'WELCOME_FREE_PACK' ||
          e.type === 'BAN_USER' ||
          e.type === 'UNBAN_USER'
      );
    }
    const warehouseTypes: LedgerEntryType[] = [
      'WAREHOUSE_SHIP_REQUEST',
      'WAREHOUSE_CODE_REQUEST',
      'WAREHOUSE_FULFILL',
    ];
    return personalLedger.filter((e) => warehouseTypes.includes(e.type));
  }, [personalLedger, filter]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Breadcrumb
          items={[
            { label: 'Home', onClick: () => setActiveView('home') },
            { label: 'Profile', onClick: () => setActiveView('profile') },
            { label: 'Activity History' },
          ]}
        />
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-8 sm:p-10 text-center space-y-5">
          <History className="w-14 h-14 mx-auto text-[#3C8EC9]" />
          <h1 className="text-3xl text-[#141418]">Activity History</h1>
          <p className="text-base text-[#141418]/75 max-w-md mx-auto">
            Sign in to view your pack draw logs, granted draw chances, and
            warehouse request updates.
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', onClick: () => setActiveView('home') },
          { label: 'Profile', onClick: () => setActiveView('profile') },
          { label: 'Activity History' },
        ]}
      />
      {/* Header Summary Card */}
      <div className="bg-[#E3F4FF] rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setActiveView('profile')}
            className="inline-flex items-center gap-1.5 text-sm text-[#141418]/75 hover:text-[#141418] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Profile
          </button>
          <h1 className="text-3xl sm:text-4xl text-[#141418]">
            Your Activity History
          </h1>
          <p className="text-sm sm:text-base text-[#141418]/80">
            Track every pack draw, chance grant, and warehouse update for{' '}
            {user.displayName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline text-sm">
            <Ticket className="w-4 h-4" />
            <span className="tabular-nums">{user.drawChances}</span>
            <span>Chances</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('warehouse')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAE2FF] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
          >
            <PackageOpen className="w-4 h-4" />
            Warehouse
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedPackId(null);
              setActiveView('packs');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Go to Packs
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ALL', `All (${personalLedger.length})`],
            ['DRAWS', 'Pack Draws'],
            ['CHANCES', 'Chances & Account'],
            ['WAREHOUSE', 'Warehouse'],
          ] as [ActivityFilter, string][]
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

      {/* Activity Feed */}
      <div className="bg-white rounded-3xl cre-outline cre-shadow p-6 sm:p-8">
        {filteredEntries.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <History className="w-10 h-10 mx-auto text-[#141418]/45" />
            <p className="text-base text-[#141418]">
              No activity entries in this view yet.
            </p>
            <p className="text-sm text-[#141418]/65">
              Draw a pack or submit a warehouse request to see updates here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#141418]/15">
            {filteredEntries.map((entry) => (
              <div
                key={entry.id}
                className="py-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {entry.prizeImageUrl && (
                    <div className="w-12 aspect-[3/4] rounded-xl cre-outline overflow-hidden bg-transparent p-0.5 shrink-0">
                      <SafeArtwork
                        src={entry.prizeImageUrl}
                        alt="Drawn prize"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-base text-[#141418] truncate">
                      {entry.type === 'PACK_DRAW'
                        ? `Drew from ${entry.packName || 'CRE Pack'}`
                        : entry.note}
                    </div>
                    <div className="text-xs text-[#141418]/65">
                      {new Date(entry.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-sm tabular-nums ${
                      entry.deltaChances > 0
                        ? 'text-[#15803D]'
                        : entry.deltaChances < 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#141418]/70'
                    }`}
                  >
                    {entry.deltaChances > 0
                      ? `+${entry.deltaChances}`
                      : entry.deltaChances}{' '}
                    chances
                  </div>
                  <div className="text-xs text-[#141418]/65 tabular-nums">
                    Balance: {entry.balanceAfter}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
