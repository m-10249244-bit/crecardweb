import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Ban,
  Camera,
  CheckCircle2,
  LogOut,
  MailWarning,
  Save,
  Settings,
  Shield,
  Sparkles,
  Truck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CRE_UPLOADED_LOGO } from '../data/seedCatalog';
import { getWarehouseStatusLabel } from '../utils/drawLogic';
import { processImageFileUpload } from '../utils/imageUpload';
import { Breadcrumb } from './Breadcrumb';
import { SafeArtwork } from './CreLogo';
import { DeliveryTracker } from './DeliveryTracker';

export function ProfilePage() {
  const {
    user,
    isAdmin,
    banners,
    warehouseItems,
    ledger,
    pageOverrides,
    setAuthModalOpen,
    setActiveView,
    openBannerModal,
    updateUserProfile,
    resendVerificationEmail,
    logout,
    muted,
    setMuted,
  } = useStore();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  const myWarehouseItems = useMemo(() => {
    if (!user) return [];
    return warehouseItems.filter((item) => item.uid === user.uid);
  }, [warehouseItems, user]);

  const myShippingItems = useMemo(
    () =>
      myWarehouseItems.filter(
        (item) =>
          item.status === 'shipping_requested' || item.status === 'shipped'
      ),
    [myWarehouseItems]
  );

  const myDrawsCount = useMemo(() => {
    if (!user) return 0;
    return ledger.filter((l) => l.uid === user.uid && l.type === 'PACK_DRAW').length;
  }, [ledger, user]);

  const activeBannerStories = useMemo(
    () => banners.filter((b) => b.active && Boolean(b.imageUrl)),
    [banners]
  );

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Breadcrumb
          items={[
            { label: 'Home', onClick: () => setActiveView('home') },
            { label: 'Collector Profile' },
          ]}
        />
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-8 sm:p-10 text-center space-y-5">
          <UserCircle2 className="w-14 h-14 mx-auto text-[#3C8EC9]" />
          <h1 className="text-3xl text-[#141418]">Collector Profile</h1>
          <p className="text-base text-[#141418]/75 max-w-md mx-auto">
            Sign in or create an account to view your collector profile and track parcel deliveries.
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

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFileUpload(file, 400, 0.85);
      setAvatarUrl(dataUrl);
      await updateUserProfile({ avatarUrl: dataUrl });
    } catch {
      // Ignore invalid image
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
        soundEnabled: !muted,
      });
      setSettingsOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSlug = `@${(user.email?.split('@')[0] || user.displayName)
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')}`;

  const trackerTitleOv = pageOverrides.find((o) => o.id === 'profile.trackerTitle');
  const trackerDescOv = pageOverrides.find((o) => o.id === 'profile.trackerDesc');
  const avatarFallbackOv = pageOverrides.find((o) => o.id === 'profile.avatarFallback');
  const defaultProfileAvatar = avatarFallbackOv?.imageUrl || CRE_UPLOADED_LOGO;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', onClick: () => setActiveView('home') },
          { label: 'Collector Profile' },
        ]}
      />

      {/* IG-STYLE COLLECTOR PROFILE CARD */}
      <section className="rounded-[32px] bg-white cre-outline cre-shadow overflow-hidden">
        <div className="px-5 sm:px-8 py-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              {/* IG Gradient Story Ring Avatar */}
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[3.5px] bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] border-[2.5px] border-[#141418] shadow-md">
                  <div className="w-full h-full rounded-full bg-white border-2 border-white overflow-hidden flex items-center justify-center">
                    <img
                      src={avatarUrl || defaultProfileAvatar}
                      alt={user.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <label
                  htmlFor="ig-avatar-upload"
                  aria-label="Change profile photo"
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white cre-outline shadow-sm flex items-center justify-center cursor-pointer hover:bg-[#E3F4FF] transition-colors"
                >
                  <Camera className="w-4 h-4 text-[#141418]" />
                  <input
                    id="ig-avatar-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Clean Identity Header (No Bio) */}
              <div className="min-w-0 pb-1 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#141418] truncate">
                    {user.displayName}
                  </h1>
                  {user.emailVerified && (
                    <CheckCircle2
                      className="w-5 h-5 text-[#3C8EC9] shrink-0"
                      aria-label="Verified Collector"
                    />
                  )}
                </div>
                <div className="text-xs sm:text-sm text-[#141418]/65 truncate">
                  {handleSlug} · {user.role === 'admin' ? 'Studio Admin' : 'Collector'}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#9CD8FF] cre-outline text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E3F4FF] transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveView('admin')}
                  className="px-3.5 py-2 rounded-xl bg-[#EAE2FF] cre-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#DDD1FF] transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" />
                  Admin
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                aria-label="Logout"
                className="px-3 py-2 rounded-xl bg-white cre-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FFD6E8] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          </div>

          {/* IG Stats Strip */}
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-[#FFFCF7] border border-[#141418]/12 py-3.5 px-4 text-center">
            <div>
              <div className="text-xl sm:text-2xl font-bold text-[#141418] tabular-nums">
                {myDrawsCount}
              </div>
              <div className="text-[11px] font-medium text-[#141418]/60 uppercase tracking-wider">
                Draws
              </div>
            </div>
            <div className="border-x border-[#141418]/10">
              <div className="text-xl sm:text-2xl font-bold text-[#3C8EC9] tabular-nums">
                {(user.drawChances ?? 0) +
                  Object.values(user.packChances || {}).reduce((s, v) => s + Math.max(0, v), 0) +
                  (user.scopedPrizeCredits || []).reduce((s, c) => s + Math.max(0, c.remaining), 0)}
              </div>
              <div className="text-[11px] font-medium text-[#141418]/60 uppercase tracking-wider">
                Chances
              </div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-bold text-[#D93A55] tabular-nums">
                {user.checkInStreak || 0}d
              </div>
              <div className="text-[11px] font-medium text-[#141418]/60 uppercase tracking-wider">
                Streak
              </div>
            </div>
          </div>

          {/* IG BANNER ACTIVITY STORIES ONLY */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#141418]/65">
                <Sparkles className="w-3.5 h-3.5 text-[#DD2A7B]" />
                Event Stories
              </span>
            </div>

            {activeBannerStories.length === 0 ? (
              <div className="py-4 text-xs text-[#141418]/55">
                No active banner events right now.
              </div>
            ) : (
              <div className="flex items-start gap-4 sm:gap-5 overflow-x-auto cre-no-scrollbar py-1">
                {activeBannerStories.map((banner, idx) => (
                  <button
                    key={banner.id}
                    type="button"
                    onClick={() => openBannerModal(banner.id)}
                    aria-label={banner.title || `Event ${idx + 1}`}
                    className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group w-[72px]"
                  >
                    <div className="w-16 h-16 sm:w-[68px] sm:h-[68px] rounded-full p-[2.5px] bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] shadow-xs transition-transform duration-200 group-hover:scale-105">
                      <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden">
                        <SafeArtwork
                          src={banner.imageUrl}
                          alt={banner.title || `Event ${idx + 1}`}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[#141418]/85 truncate w-full text-center">
                      {banner.title?.trim() || `Event ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Alerts (Ban / Verification) */}
      {user.banned && (
        <div
          role="alert"
          className="rounded-2xl cre-outline p-4 sm:p-5 bg-[#FFD6E8] flex items-center gap-3"
        >
          <Ban className="w-5 h-5 text-[#141418] shrink-0" />
          <div>
            <div className="text-base text-[#141418]">Account Banned</div>
            <div className="text-xs text-[#141418]/80">
              {user.banReason || 'Your account has been suspended by a Studio Admin.'}
            </div>
          </div>
        </div>
      )}

      {!user.emailVerified && (
        <div className="rounded-2xl cre-outline p-4 sm:p-5 bg-[#FFD6E8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MailWarning className="w-5 h-5 text-[#141418] shrink-0" />
            <div>
              <div className="text-base text-[#141418]">Email Verification Pending</div>
              <div className="text-xs text-[#141418]/75">
                Please verify your email address to unlock full cloud synchronization.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={resendVerificationEmail}
            className="px-4 py-2 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer shrink-0"
          >
            Resend Verification Email
          </button>
        </div>
      )}

      {/* DELIVERY SECTION */}
      <section className="space-y-4" aria-label="Delivery tracking">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#141418]">
            <Truck className="w-4 h-4 text-[#3C8EC9]" />
            <span>Delivery Tracker ({myShippingItems.length})</span>
          </div>
        </div>

        {myShippingItems.length === 0 ? (
          <div className="bg-white rounded-3xl cre-outline cre-shadow p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                {!trackerTitleOv?.hidden && (
                  <h2 className="text-xl text-[#141418]">
                    {trackerTitleOv?.text || 'Live Parcel Delivery Tracker'}
                  </h2>
                )}
                {!trackerDescOv?.hidden && (
                  <p className="text-xs text-[#141418]/75">
                    {trackerDescOv?.text ||
                      'Request shipping on any prize in your Warehouse to follow live courier steps below.'}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveView('warehouse')}
                className="px-4 py-2 rounded-xl bg-[#9CD8FF] cre-outline cre-shadow-sm text-xs font-bold cursor-pointer"
              >
                Open Warehouse
              </button>
            </div>
            <DeliveryTracker
              status="shipped"
              trackingNumber="CRE-PREVIEW-8821"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {myShippingItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl cre-outline cre-shadow p-5 space-y-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 aspect-[3/4] rounded-xl bg-[#FFFCF7] cre-outline p-1 shrink-0 overflow-hidden">
                    <SafeArtwork
                      src={item.prizeImageUrl}
                      alt={item.packName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-[#141418]/65">
                      {getWarehouseStatusLabel(item.status)}
                    </div>
                    <h3 className="text-lg font-bold text-[#141418] truncate">
                      {item.packName}
                    </h3>
                    {item.recipientName && (
                      <p className="text-xs text-[#141418]/75 truncate">
                        Deliver to {item.recipientName} · {item.shippingAddress}
                      </p>
                    )}
                  </div>
                </div>
                <DeliveryTracker
                  status={item.status}
                  trackingNumber={item.trackingNumber}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RIGHT-SIDE SLIDE-OVER ACCOUNT SETTINGS DRAWER (No Bio) */}
      <AnimatePresence>
        {settingsOpen && (
          <>
            <motion.div
              key="settings-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSettingsOpen(false)}
              className="fixed inset-0 z-50 bg-[#141418]/45 backdrop-blur-xs"
            />

            <motion.aside
              key="settings-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Account Settings"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#FFFCF7] border-l-[2.5px] border-[#141418] shadow-2xl flex flex-col"
            >
              <div className="px-5 py-4 bg-white border-b-[2.5px] border-[#141418] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#9CD8FF] cre-outline flex items-center justify-center shrink-0">
                    <Settings className="w-4 h-4 text-[#141418]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-[#141418] leading-tight truncate">
                      Account Settings
                    </h2>
                    <div className="text-[11px] text-[#141418]/60 truncate">
                      {handleSlug}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close settings"
                  className="w-9 h-9 rounded-xl bg-[#F4F2EE] cre-outline flex items-center justify-center cursor-pointer hover:bg-[#FFD6E8] transition-colors shrink-0"
                >
                  <X className="w-4 h-4 text-[#141418]" />
                </button>
              </div>

              <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                  <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-white cre-outline">
                    <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#141418] bg-[#FFFCF7] shrink-0">
                      <img
                        src={avatarUrl || defaultProfileAvatar}
                        alt={user.displayName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-[#141418] truncate">
                        Profile Photo
                      </div>
                      <div className="text-[11px] text-[#141418]/65">
                        Square or portrait photo works best.
                      </div>
                    </div>
                    <label
                      htmlFor="drawer-avatar-upload"
                      className="px-3 py-1.5 rounded-xl bg-[#E3F4FF] cre-outline text-xs font-bold cursor-pointer hover:bg-[#9CD8FF] transition-colors shrink-0"
                    >
                      Change
                      <input
                        id="drawer-avatar-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-display-name"
                      className="block text-sm font-bold text-[#141418]"
                    >
                      Display Name
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-white cre-outline text-sm"
                    />
                  </div>

                  <div className="p-4 rounded-2xl bg-white cre-outline">
                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#141418]">
                      <span className="font-medium">
                        Enable pack opening sound effects
                      </span>
                      <input
                        type="checkbox"
                        checked={!muted}
                        onChange={(e) => setMuted(!e.target.checked)}
                        className="w-4 h-4 accent-[#3C8EC9]"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-5 bg-white border-t-[2.5px] border-[#141418] flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      logout();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#ffc4de] transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm font-bold cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
