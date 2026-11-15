import React, { useState } from 'react';
import { KeyRound, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

type AuthMode = 'login' | 'signup' | 'forgot';

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    loginWithGoogle,
    loginWithEmail,
    signUpWithEmail,
    sendResetPassword,
    loginAsDemoUser,
  } = useStore();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode !== 'forgot' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && !displayName.trim()) {
      setErrorMsg('Please enter a collector display name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email.trim(), password);
      } else if (mode === 'signup') {
        await signUpWithEmail(email.trim(), password, displayName.trim());
      } else {
        await sendResetPassword(email.trim());
        setInfoMsg('Password reset instructions have been sent to your email.');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Authentication failed.';
      if (message.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In or Demo Collector access below.'
        );
      } else {
        setErrorMsg(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google Sign-In was cancelled or blocked.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CRE CARD Account Access"
      className="fixed inset-0 z-50 bg-[#141418]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#FFFCF7] rounded-3xl cre-outline cre-shadow-lg max-w-md w-full overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#9CD8FF] border-b-[2.5px] border-[#141418] flex items-center justify-between">
          <h2 className="text-2xl text-[#141418]">
            {mode === 'login'
              ? 'Collector Login'
              : mode === 'signup'
              ? 'Create Account'
              : 'Reset Password'}
          </h2>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close login modal"
            className="w-9 h-9 rounded-xl bg-white cre-outline flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F1F3F6] cre-outline">
            {(
              [
                ['login', 'Login'],
                ['signup', 'Sign Up'],
                ['forgot', 'Forgot'],
              ] as [AuthMode, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  mode === key
                    ? 'bg-white text-[#141418] cre-outline'
                    : 'text-[#141418]/70 hover:text-[#141418]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FFD6E8] cre-outline text-sm text-[#141418]"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-[#E3F4FF] cre-outline text-sm text-[#141418]">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1">
                <label htmlFor="auth-display-name" className="block text-sm text-[#141418]">
                  Display Name
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Mina Collector"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-sm text-[#141418]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="collector@crecard.studio"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
              />
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-1">
                <label htmlFor="auth-password" className="block text-sm text-[#141418]">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white cre-outline text-sm"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#9CD8FF] text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {mode === 'login' ? (
                <>
                  <KeyRound className="w-4 h-4" />
                  Sign In with Email
                </>
              ) : mode === 'signup' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  Create Account &amp; Verify Email
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Send Password Reset Email
                </>
              )}
            </button>
          </form>

          <div className="relative text-center text-xs text-[#141418]/60">
            <span className="bg-[#FFFCF7] px-2 relative z-10">or continue with</span>
            <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-[#141418]/15" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-white text-[#141418] cre-outline cre-shadow-sm cre-btn-press text-sm cursor-pointer"
          >
            Continue with Google
          </button>

          {/* Instant Studio Demo Access */}
          <div className="pt-2 border-t border-[#141418]/15 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => loginAsDemoUser('collector')}
              className="py-2 px-3 rounded-xl bg-[#E3F4FF] text-[#141418] cre-outline text-xs cursor-pointer hover:bg-[#9CD8FF] transition-colors"
            >
              Demo Collector
            </button>
            <button
              type="button"
              onClick={() => loginAsDemoUser('admin')}
              className="py-2 px-3 rounded-xl bg-[#EAE2FF] text-[#141418] cre-outline text-xs cursor-pointer hover:bg-[#FFD6E8] transition-colors inline-flex items-center justify-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Studio Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
