import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  History,
  LogOut,
  MailWarning,
  Save,
  Shield,
  Ticket,
  UserCircle2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ProfilePage() {
  const {
    user,
    isAdmin,
    setAuthModalOpen,
    setActiveView,
    updateUserProfile,
    resendVerificationEmail,
    logout,
    muted,
    setMuted,
  } = useStore();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setBio(user.bio);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-3xl cre-outline cre-shadow p-8 sm:p-10 text-center space-y-5">
          <UserCircle2 className="w-14 h-14 mx-auto text-[#3C8EC9]" />
          <h1 className="text-3xl text-[#141418]">Customer Profile</h1>
          <p className="text-base text-[#141418]/75 max-w-md mx-auto">
            Sign in or create a CRE CARD account to view your granted draw
            chances, check recent pack draws, and customize your studio
            preferences.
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        soundEnabled: !muted,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Profile Summary Header */}
      <div className="bg-[#E3F4FF] rounded-3xl cre-outline cre-shadow p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs text-[#141418]/70">
            {user.role === 'admin' ? 'Studio Admin Account' : 'Customer Account'}
          </div>
          <h1 className="text-3xl text-[#141418]">{user.displayName}</h1>
          <p className="text-sm text-[#141418]/80">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFD6E8] text-[#141418] cre-outline text-sm">
            <Ticket className="w-4 h-4" />
            <span className="tabular-nums">{user.drawChances}</span>
            <span>Draw Chances</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveView('activity');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
          >
            <History className="w-4 h-4" />
            Activity History
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAE2FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Ban Notice if Suspended */}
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

      {/* Email Verification Status */}
      <div
        className={`rounded-2xl cre-outline p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          user.emailVerified ? 'bg-[#FFFCF7]' : 'bg-[#FFD6E8]'
        }`}
      >
        <div className="flex items-center gap-3">
          {user.emailVerified ? (
            <CheckCircle2 className="w-5 h-5 text-[#3C8EC9] shrink-0" />
          ) : (
            <MailWarning className="w-5 h-5 text-[#141418] shrink-0" />
          )}
          <div>
            <div className="text-base text-[#141418]">
              {user.emailVerified
                ? 'Email Address Verified'
                : 'Email Verification Pending'}
            </div>
            <div className="text-xs text-[#141418]/75">
              {user.emailVerified
                ? 'Your account is verified and synced.'
                : 'Please verify your email address to unlock full cloud synchronization.'}
            </div>
          </div>
        </div>

        {!user.emailVerified && (
          <button
            type="button"
            onClick={resendVerificationEmail}
            className="px-4 py-2 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm text-sm cursor-pointer shrink-0"
          >
            Resend Verification Email
          </button>
        )}
      </div>


      {/* Account Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl cre-outline cre-shadow p-6 sm:p-8 space-y-5"
      >
        <h2 className="text-2xl text-[#141418]">Account Settings</h2>

        <div className="space-y-1.5">
          <label htmlFor="profile-display-name" className="block text-sm text-[#141418]">
            Display Name
          </label>
          <input
            id="profile-display-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-bio" className="block text-sm text-[#141418]">
            Bio
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-[#FFFCF7] cre-outline text-sm"
          />
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#141418]/15">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#141418]">
            <input
              type="checkbox"
              checked={!muted}
              onChange={(e) => setMuted(!e.target.checked)}
              className="w-4 h-4 accent-[#3C8EC9]"
            />
            Enable pack opening sound effects
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
