import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export const PasswordRecoveryPage: React.FC = () => {
  const [isRecovery, setIsRecovery] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true);
    });
    return () => subscription.unsubscribe();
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
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage('Your password has been updated successfully. You can now return to the Client Portal and sign in.');
      setPassword('');
      setConfirmPassword('');
      await supabase.auth.signOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not update your password. Please request a new recovery email.');
    } finally {
      setSaving(false);
    }
  };

  if (!isRecovery) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#05070B]/95 px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111722] p-7 shadow-2xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.24em] text-[#C5A880]">Petersons Advocates · Secure Access</p>
        <h1 className="mb-2 text-2xl font-semibold text-white">Set your password</h1>
        <p className="mb-6 text-sm leading-6 text-slate-300">Choose a new password for your client portal account.</p>
        {message ? (
          <div className="rounded-xl bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-200">{message}</div>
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
