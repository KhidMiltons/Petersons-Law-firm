import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

function isPasswordSetupRedirect(): boolean {
  if (typeof window === 'undefined') return false;

  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  return (
    ['recovery', 'invite'].includes(query.get('type') || '') ||
    ['recovery', 'invite'].includes(hash.get('type') || '') ||
    query.has('token_hash') && ['recovery', 'invite'].includes(query.get('type') || '')
  );
}

type PasswordRecoveryPageProps = {
  onReturnToLogin: () => void;
};

export const PasswordRecoveryPage: React.FC<PasswordRecoveryPageProps> = ({ onReturnToLogin }) => {
  const [isRecovery, setIsRecovery] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    let mounted = true;
    const passwordSetupRedirect = isPasswordSetupRedirect();
    const callbackQuery = new URLSearchParams(window.location.search);
    const callbackHash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const hasAuthCode = callbackQuery.has('code');
    const callbackError = callbackHash.get('error_description') || callbackQuery.get('error_description');
    const callbackErrorCode = callbackHash.get('error_code') || callbackQuery.get('error_code');

    if (callbackError || callbackErrorCode) {
      setRecoveryError(
        callbackErrorCode === 'otp_expired'
          ? 'This account link has expired or has already been used. Please contact the firm administrator for a fresh invitation or password-reset link.'
          : (callbackError || 'This account link could not be verified. Please contact the firm administrator for help.')
      );
    }

    // Subscribe before checking the existing session so we don't miss a
    // PASSWORD_RECOVERY event while Supabase finishes processing the callback.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
        setError('');
      } else if (event === 'INITIAL_SESSION' && (passwordSetupRedirect || hasAuthCode) && session) {
        // In PKCE redirects, the code may already have been exchanged before
        // this component mounts. The recovery marker preserves the intent.
        setIsRecovery(true);
      }
    });

    // Also handle a callback whose auth event fired before this component
    // subscribed. Only expose the form when the URL identifies a recovery
    // flow and Supabase has established a session.
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) {
        setError(sessionError.message);
        return;
      }
      if ((passwordSetupRedirect || hasAuthCode) && data.session) setIsRecovery(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (!supabase) {
      setError('The secure account service is unavailable. Please try again later.');
      return;
    }

    setSaving(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        throw new Error('Your secure account-setup session is missing or has expired. Please request a fresh account link.');
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      setMessage('Your password has been set successfully. You can now return to the appropriate secure portal and sign in.');
      setPassword('');
      setConfirmPassword('');
      await supabase.auth.signOut();
      // Keep the success message visible after signing out.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not set your password. Please request a fresh account link.');
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToLogin = () => {
    window.history.replaceState({}, document.title, window.location.pathname);
    setIsRecovery(false);
    onReturnToLogin();
  };

  if (recoveryError && !isRecovery) {
    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#05070B]/95 px-5 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111722] p-7 shadow-2xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.24em] text-[#C5A880]">Petersons Advocates · Secure Access</p>
          <h1 className="mb-2 text-2xl font-semibold text-white">Account link unavailable</h1>
          <p role="alert" className="rounded-xl bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">{recoveryError}</p>
          <p className="mt-5 text-sm leading-6 text-slate-300">For your security, an expired or invalid link cannot be used to set a password.</p>
        </div>
      </div>
    );
  }

  if (!isRecovery) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#05070B]/95 px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111722] p-7 shadow-2xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.24em] text-[#C5A880]">Petersons Advocates · Secure Access</p>
        <h1 className="mb-2 text-2xl font-semibold text-white">Set your password</h1>
        <p className="mb-6 text-sm leading-6 text-slate-300">Choose a secure password for your Petersons Advocates account.</p>
        {message ? (
          <div className="space-y-5">
            <div className="rounded-xl bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-200">{message}</div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleReturnToLogin}
                aria-label="Close password reset confirmation and return to login"
                title="Return to Client Portal login"
                className="inline-flex items-center gap-2 rounded-xl border border-[#C5A880]/50 bg-[#C5A880]/15 px-4 py-2.5 text-sm font-semibold text-[#F0D9B5] transition hover:bg-[#C5A880]/25 hover:text-white"
              >
                <span aria-hidden="true" className="text-lg leading-none">×</span>
                Close and return to login
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-sm text-slate-300">New password
              <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#C5A880]" />
            </label>
            <label className="block text-sm text-slate-300">Confirm new password
              <input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-[#C5A880]" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
            <button type="submit" disabled={saving} className="w-full rounded-xl bg-[#C5A880] px-4 py-3 font-semibold text-[#10131A] disabled:opacity-60">{saving ? 'Updating password…' : 'Update password'}</button>
          </form>
        )}
      </div>
    </div>
  );
};
