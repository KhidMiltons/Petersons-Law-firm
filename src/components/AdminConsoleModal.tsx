import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BriefcaseBusiness, LockKeyhole, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';

type AdminProfile = {
  id: string;
  email: string | null;
  full_name: string;
  role: string;
  account_status: string;
};

type MatterRow = {
  id: string;
  reference: string;
  title: string;
  status: string;
  forum: string;
  cts_number: string;
  next_hearing_at: string | null;
  opened_at: string;
};

interface AdminConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('servedupon@gmail.com');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [matters, setMatters] = useState<MatterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAdminWorkspace = useCallback(async () => {
    const client = requireSupabase();
    setLoading(true);
    setError('');
    try {
      // A signed-out visitor should see the login form without an auth error.
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        setProfile(null);
        setMatters([]);
        return;
      }

      // Once a session exists, verify the identity with the Auth server.
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setProfile(null);
        setMatters([]);
        return;
      }

      const { data: account, error: profileError } = await client
        .from('profiles')
        .select('id,email,full_name,role,account_status')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      if (!account || account.role !== 'admin' || account.account_status !== 'active') {
        setProfile(null);
        setMatters([]);
        setError('This account is not authorised for the Admin Console. Please sign in with the approved administrator account.');
        return;
      }

      setProfile(account as AdminProfile);
      const { data: rows, error: mattersError } = await client
        .from('matters')
        .select('id,reference,title,status,forum,cts_number,next_hearing_at,opened_at')
        .order('updated_at', { ascending: false });
      if (mattersError) throw mattersError;
      setMatters((rows || []) as MatterRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the Admin Console.');
      setProfile(null);
      setMatters([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) void loadAdminWorkspace();
  }, [isOpen, loadAdminWorkspace]);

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
      await loadAdminWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    setError('');
    try {
      const client = requireSupabase();
      const { error: signOutError } = await client.auth.signOut();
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6">
      <section className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b111c] text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#101827] px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c5a880]/10 text-[#c5a880]">
              <ShieldCheck size={21} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-semibold tracking-wide">Petersons Advocates · Admin Console</h2>
              <p className="text-xs text-slate-400">{profile ? `Signed in as ${profile.email || email}` : 'Authorised firm administration'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {profile && (
              <button type="button" onClick={handleSignOut} disabled={submitting} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50">
                <LogOut size={14} /> Sign out
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close Admin Console" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white">
              <X size={19} />
            </button>
          </div>
        </header>

        <div className="overflow-y-auto p-5 sm:p-7">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl bg-rose-500/10 p-4 text-sm text-rose-200">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-400">
              <RefreshCw size={18} className="animate-spin" /> Verifying administrator access…
            </div>
          ) : profile ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-white/[0.04] p-5">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Total matters</p>
                  <p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{matters.length}</p>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-5">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Open matters</p>
                  <p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{matters.filter((matter) => matter.status.toLowerCase() === 'open').length}</p>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-5">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Staff accounts</p>
                  <p className="mt-2 text-3xl font-semibold text-[#d6bd98]">1</p>
                  <p className="mt-1 text-xs text-slate-500">Only the primary administrator is enabled at this stage.</p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl bg-white/[0.035]">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <BriefcaseBusiness size={17} className="text-[#c5a880]" />
                    <h3 className="font-medium">Matter register</h3>
                  </div>
                  <button type="button" onClick={() => void loadAdminWorkspace()} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/5">
                    <RefreshCw size={14} /> Refresh
                  </button>
                </div>
                {matters.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wider text-slate-500">
                        <tr><th className="px-5 py-3">Reference</th><th className="px-5 py-3">Matter</th><th className="px-5 py-3">Forum</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Next hearing</th></tr>
                      </thead>
                      <tbody>
                        {matters.map((matter) => (
                          <tr key={matter.id} className="border-t border-white/[0.06]">
                            <td className="px-5 py-3 font-medium text-[#d6bd98]">{matter.reference}</td>
                            <td className="px-5 py-3 text-slate-200">{matter.title}</td>
                            <td className="px-5 py-3 text-slate-400">{matter.forum || '—'}</td>
                            <td className="px-5 py-3 text-slate-300">{matter.status}</td>
                            <td className="px-5 py-3 text-slate-400">{matter.next_hearing_at ? new Date(matter.next_hearing_at).toLocaleString() : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="px-5 py-8 text-sm text-slate-400">No matters have been added to the register yet.</p>}
              </div>
              <p className="text-xs text-slate-500">Staff onboarding is disabled until each advocate’s identity and practising details are verified by the firm.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-md py-8">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c5a880]/10 text-[#c5a880]">
                  <LockKeyhole size={25} />
                </div>
                <h3 className="font-serif text-2xl">Administrator sign in</h3>
                <p className="mt-2 text-sm text-slate-400">Access is limited to the approved firm administrator.</p>
              </div>
              <form onSubmit={handleSignIn} className="space-y-4">
                <label className="block text-xs text-slate-400">Administrator email
                  <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white outline-none focus:border-[#c5a880]/60" />
                </label>
                <label className="block text-xs text-slate-400">Password
                  <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#111b2a] px-4 py-3 text-sm text-white outline-none focus:border-[#c5a880]/60" />
                </label>
                <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#c5a880] px-4 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#d7bd98] disabled:opacity-50">
                  {submitting ? 'Verifying…' : 'Sign in to Admin Console'}
                </button>
              </form>
              <p className="mt-5 text-center text-xs text-slate-500">Approved account: servedupon@gmail.com</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
