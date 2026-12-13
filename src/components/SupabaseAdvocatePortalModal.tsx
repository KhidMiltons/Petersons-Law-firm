import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BriefcaseBusiness, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';
import { registerAdvocate } from '../lib/auth';

type AdvocateProfile = {
  id: string;
  email: string | null;
  full_name: string;
  role: string;
  account_status: string;
};

type AssignedMatter = {
  id: string;
  reference: string;
  title: string;
  status: string;
  forum: string;
  next_hearing_at: string | null;
};

interface SupabaseAdvocatePortalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SupabaseAdvocatePortalModal: React.FC<SupabaseAdvocatePortalModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationName, setRegistrationName] = useState('');
  const [registrationPhone, setRegistrationPhone] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState<AdvocateProfile | null>(null);
  const [matters, setMatters] = useState<AssignedMatter[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const client = requireSupabase();
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        setProfile(null);
        setMatters([]);
        return;
      }

      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setProfile(null);
        setMatters([]);
        return;
      }

      const { data: account, error: profileError } = await client
        .from('profiles')
        .select('id,email,full_name,role,account_status,requested_role')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      if (account?.account_status === 'pending') {
        await client.auth.signOut();
        setProfile(null);
        setMatters([]);
        setError('Your advocate application is awaiting administrator approval. Please verify your email and wait for the firm to approve your application.');
        return;
      }
      if (!account || account.role !== 'advocate' || account.account_status !== 'active') {
        setProfile(null);
        setMatters([]);
        setError('This account is not authorised for the Advocate Portal. Please contact the firm administrator.');
        return;
      }

      setProfile(account as AdvocateProfile);
      const { data: rows, error: mattersError } = await client
        .from('matters')
        .select('id,reference,title,status,forum,next_hearing_at')
        .eq('assigned_advocate_id', user.id)
        .order('updated_at', { ascending: false });
      if (mattersError) throw mattersError;
      setMatters((rows || []) as AssignedMatter[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the Advocate Portal.');
      setProfile(null);
      setMatters([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) void loadWorkspace();
  }, [isOpen, loadWorkspace]);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError('');
    }
  }, [isOpen]);

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const client = requireSupabase();
      const { error: signInError } = await client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) throw signInError;
      setPassword('');
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvocateRegistration = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { data, error: registrationError } = await registerAdvocate({
        email,
        password,
        fullName: registrationName,
        phone: registrationPhone,
        professionalRegistrationNumber: registrationNumber,
      });
      if (registrationError) throw registrationError;
      if (data.session) await requireSupabase().auth.signOut();
      setPassword('');
      setIsRegistering(false);
      setNotice('Your advocate application has been submitted. Please verify your email using the link sent to your inbox. The firm administrator will review your application before granting portal access.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your advocate application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    setError('');
    try {
      const { error: signOutError } = await requireSupabase().auth.signOut();
      if (signOutError) throw signOutError;
      setProfile(null);
      setMatters([]);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-label="Advocate Portal">
      <section className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b111c] text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#101827] px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c5a880]/10 text-[#c5a880]"><BriefcaseBusiness size={21} /></div>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-semibold tracking-wide">Petersons Advocates · Advocate Portal</h2>
              <p className="text-xs text-slate-400">{profile ? `Signed in as ${profile.full_name || profile.email}` : 'Secure access for authorised advocates'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {profile && <button type="button" onClick={handleSignOut} disabled={submitting} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"><LogOut size={14} /> Sign out</button>}
            <button type="button" onClick={onClose} aria-label="Close Advocate Portal" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"><X size={19} /></button>
          </div>
        </header>
        <div className="overflow-y-auto p-5 sm:p-7">
          {error && <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl bg-rose-500/10 p-4 text-sm text-rose-200"><AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-400"><RefreshCw size={18} className="animate-spin" /> Verifying advocate access…</div>
          ) : profile ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-white/[0.04] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Assigned matters</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{matters.length}</p></div>
                <div className="rounded-xl bg-white/[0.04] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Account</p><p className="mt-2 text-lg font-semibold text-[#d6bd98]">Active advocate</p><p className="mt-1 text-xs text-slate-500">{profile.email || ''}</p></div>
              </div>
              <div className="overflow-hidden rounded-xl bg-white/[0.035]">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-[#c5a880]" /><h3 className="font-medium">My assigned matters</h3></div><button type="button" onClick={() => void loadWorkspace()} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/5"><RefreshCw size={14} /> Refresh</button></div>
                {matters.length ? <div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Reference</th><th className="px-5 py-3">Matter</th><th className="px-5 py-3">Forum</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Next hearing</th></tr></thead><tbody>{matters.map((matter) => <tr key={matter.id} className="border-t border-white/[0.06]"><td className="px-5 py-3 font-medium text-[#d6bd98]">{matter.reference}</td><td className="px-5 py-3 text-slate-200">{matter.title}</td><td className="px-5 py-3 text-slate-400">{matter.forum || '—'}</td><td className="px-5 py-3 text-slate-300">{matter.status}</td><td className="px-5 py-3 text-slate-400">{matter.next_hearing_at ? new Date(matter.next_hearing_at).toLocaleString() : '—'}</td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-sm text-slate-400">No matters are currently assigned to your account.</p>}
              </div>
              <p className="text-xs text-slate-500">You can access only matters assigned to your advocate account. Matter updates and document actions will be enabled after the firm completes staff onboarding and permissions.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-md py-8">
              <div className="mb-6 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c5a880]/10 text-[#c5a880]"><BriefcaseBusiness size={25} /></div><h3 className="font-serif text-2xl">Advocate sign in</h3><p className="mt-2 text-sm text-slate-400">Access is limited to active advocate accounts authorised by the firm.</p></div>
              {notice && <div role="status" className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-200">{notice}</div>}
              {isRegistering ? (
                <form onSubmit={handleAdvocateRegistration} className="space-y-4">
                  <label className="block text-xs text-slate-400">Full legal name<input required value={registrationName} onChange={(event) => setRegistrationName(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white" /></label>
                  <label className="block text-xs text-slate-400">Professional email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white" /></label>
                  <label className="block text-xs text-slate-400">Phone number<input type="tel" required value={registrationPhone} onChange={(event) => setRegistrationPhone(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white" /></label>
                  <label className="block text-xs text-slate-400">LSK practising certificate / registration number<input required value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white" /></label>
                  <label className="block text-xs text-slate-400">Create password<input type="password" minLength={8} autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white" /></label>
                  <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#c5a880] px-4 py-3 text-sm font-semibold text-[#111827] disabled:opacity-50">{submitting ? 'Submitting…' : 'Submit advocate application'}</button>
                  <button type="button" onClick={() => { setIsRegistering(false); setError(''); }} className="w-full rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300">Back to sign in</button>
                </form>
              ) : (
                <>
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <label className="block text-xs text-slate-400">Advocate email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white outline-none focus:border-[#c5a880]/60" /></label>
                    <label className="block text-xs text-slate-400">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white outline-none focus:border-[#c5a880]/60" /></label>
                    <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#c5a880] px-4 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#d7bd98] disabled:opacity-50">{submitting ? 'Verifying…' : 'Sign in to Advocate Portal'}</button>
                  </form>
                  <button type="button" onClick={() => { setIsRegistering(true); setNotice(''); setError(''); }} className="mt-4 w-full rounded-xl border border-[#c5a880]/50 px-4 py-3 text-sm font-semibold text-[#e0c59d] hover:bg-[#c5a880]/10">Register as an advocate</button>
                  <p className="mt-5 text-center text-xs text-slate-500">New applications require administrator verification and approval before portal access.</p>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
