import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Mail, RefreshCw, X } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';
import { useLanguage } from '../context/LanguageContext';

type PublicAdvocate = {
  id: string;
  owner_uid: string;
  name: string;
  title: string;
  role_title: string;
  credentials: string;
  bio: string;
  specialties: string[];
  roll_number: string;
  availability_status: string;
  photo_url: string | null;
};

interface AdvocatesTeamProps {
  onOpenConsultation: (practice?: string, estimate?: string, advocate?: string) => void;
  onOpenAdvocatePortal?: (advocateId?: string) => void;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0,2).map((part) => part[0]?.toUpperCase()).join('');

export const AdvocatesTeam: React.FC<AdvocatesTeamProps> = ({ onOpenConsultation }) => {
  const { language, t } = useLanguage();
  const [advocates, setAdvocates] = useState<PublicAdvocate[]>([]);
  const [activeAdvocate, setActiveAdvocate] = useState<PublicAdvocate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedPhotoIds, setFailedPhotoIds] = useState<string[]>([]);

  const loadAdvocates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: queryError } = await requireSupabase()
        .from('advocate_public_profiles')
        .select('id,owner_uid,name,title,role_title,credentials,bio,specialties,roll_number,availability_status,photo_url')
        .eq('is_public_directory', true)
        .eq('profile_review_status', 'approved')
        .not('owner_uid', 'is', null)
        .order('name', { ascending: true });
      if (queryError) throw queryError;
      setFailedPhotoIds([]);
      setAdvocates((data || []) as PublicAdvocate[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The advocate directory is temporarily unavailable.');
      setAdvocates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAdvocates(); }, [loadAdvocates]);

  return (
    <section id="advocates" className="relative border-b border-[#1E2536] bg-[#080B11] py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#C5A880]">{t('advocates.kicker')}</p>
            <h2 className="font-cinzel text-3xl tracking-tight text-white lg:text-4xl">{t('advocates.title')}</h2>
            <p className="mt-4 leading-relaxed text-[#9BA5B7]">{t('advocates.subtitle')}</p>
          </div>
          <button type="button" onClick={() => void loadAdvocates()} className="inline-flex items-center gap-2 self-start rounded-xl border border-[#C5A880]/40 bg-[#111B2A] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#C5A880] hover:bg-[#172337]">
            <RefreshCw size={14}/> {language === 'sw' ? 'Onyesha upya' : 'Refresh directory'}
          </button>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0,1,2].map((item) => <div key={item} className="animate-pulse rounded-2xl border border-[#1C263A] bg-[#0E1522] p-6">
              <div className="flex items-center gap-4"><div className="h-16 w-16 rounded-2xl bg-[#1B2739]"/><div className="flex-1 space-y-2"><div className="h-3 w-2/3 rounded bg-[#1B2739]"/><div className="h-3 w-1/2 rounded bg-[#1B2739]"/></div></div>
              <div className="mt-6 h-3 w-full rounded bg-[#1B2739]"/><div className="mt-3 h-3 w-4/5 rounded bg-[#1B2739]"/></div>)}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-400/20 bg-[#111B2A] p-6 text-sm text-rose-200">{error}</div>
        ) : advocates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#344158] bg-[#0E1522]/70 px-6 py-12 text-center">
            <p className="font-cinzel text-xl text-white">{language === 'sw' ? 'Orodha ya Mawakili' : 'Our advocates'}</p>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#9BA5B7]">
              {language === 'sw' ? 'Wasifu wa mawakili utaonekana baada ya kuidhinishwa na kusasishwa.' : 'Approved advocate profiles will appear here once the firm has authorised their accounts and their professional profiles are ready.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {advocates.map((advocate) => (
              <article key={advocate.id} className="flex flex-col justify-between rounded-2xl border border-[#1C263A] bg-[#0E1522] p-6 transition hover:-translate-y-1 hover:border-[#C5A880]/60">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-3 text-xs text-[#C5A880]">
                    <span>{advocate.roll_number || 'Advocate'}</span>
                    <span className="rounded bg-[#C5A880]/10 px-2 py-1">{advocate.availability_status || 'In Chambers'}</span>
                  </div>
                  <div className="mb-4 flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#C5A880]/40 bg-[#141D2D] font-cinzel text-lg font-bold text-[#C5A880]">
                      {advocate.photo_url && !failedPhotoIds.includes(advocate.id) ? <img src={advocate.photo_url} alt={advocate.name} loading="lazy" className="h-full w-full object-cover" onError={() => setFailedPhotoIds((current) => current.includes(advocate.id) ? current : [...current, advocate.id])}/> : initials(advocate.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-cinzel text-lg font-bold leading-snug text-white">{advocate.name}</h3>
                      <p className="mt-1 text-xs text-[#9BA5B7]">{advocate.role_title || advocate.title || 'Advocate'}</p>
                    </div>
                  </div>
                  <p className="line-clamp-4 text-xs leading-relaxed text-[#BAC5D6]">{advocate.bio || 'Professional profile details will be updated by this advocate.'}</p>
                  <div className="mt-4 border-t border-[#1C263A] pt-3">
                    <p className="text-[11px] text-[#9BA5B7]"><strong className="text-white">Credentials:</strong> {advocate.credentials || 'To be updated'}</p>
                    {advocate.specialties?.length > 0 && <p className="mt-2 text-[11px] text-[#C5A880]">{advocate.specialties.slice(0,3).join(' · ')}</p>}
                  </div>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#1C263A] pt-4">
                  <button type="button" onClick={() => setActiveAdvocate(advocate)} className="text-xs text-[#9BA5B7] hover:text-white">View profile</button>
                  <button type="button" onClick={() => onOpenConsultation(undefined, undefined, advocate.name)} className="inline-flex items-center gap-2 rounded-lg border border-[#C5A880]/40 bg-[#141C2B] px-3.5 py-2 text-xs font-semibold text-[#C5A880] hover:bg-[#C5A880] hover:text-[#080B11]">
                    Instruct <ArrowRight size={13}/>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {activeAdvocate && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
        <section role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#C5A880]/30 bg-[#0D131F] text-[#B2BDCE] shadow-2xl">
          <header className="flex items-center justify-between gap-4 border-b border-[#222E46] bg-[#121927] p-5">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#C5A880]/40 bg-[#141D2D] font-cinzel text-lg font-bold text-[#C5A880]">
                {activeAdvocate.photo_url ? <img src={activeAdvocate.photo_url} alt={activeAdvocate.name} className="h-full w-full object-cover" onError={(event)=>{event.currentTarget.style.display='none';}}/> : initials(activeAdvocate.name)}
              </div>
              <div className="min-w-0"><p className="text-xs uppercase tracking-widest text-[#C5A880]">{activeAdvocate.roll_number || 'Petersons Advocates'}</p><h3 className="mt-1 font-cinzel text-xl text-white">{activeAdvocate.name}</h3><p className="text-xs text-[#8C98AE]">{activeAdvocate.role_title || activeAdvocate.title}</p></div>
            </div>
            <button type="button" onClick={() => setActiveAdvocate(null)} aria-label="Close advocate profile" className="shrink-0 rounded-lg p-2 hover:bg-[#1C263A]"><X size={19}/></button>
          </header>
          <div className="space-y-5 overflow-y-auto p-6 text-sm leading-relaxed">
            <p>{activeAdvocate.bio || 'Professional profile details will be updated by this advocate.'}</p>
            <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white">Professional credentials</h4><p>{activeAdvocate.credentials || 'To be updated'}</p></div>
            <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white">Practice areas</h4><div className="flex flex-wrap gap-2">{(activeAdvocate.specialties || []).map((item) => <span key={item} className="rounded border border-[#C5A880]/20 bg-[#141B28] px-3 py-1 text-xs text-[#E4C999]">{item}</span>)}</div></div>
          </div>
          <footer className="flex justify-end border-t border-[#222E46] bg-[#121927] p-4">
            <button type="button" onClick={() => { const name=activeAdvocate.name; setActiveAdvocate(null); onOpenConsultation(undefined,undefined,name); }} className="inline-flex items-center gap-2 rounded-lg bg-[#C5A880] px-4 py-2.5 text-xs font-semibold uppercase text-[#080B11]">Request a consultation <ArrowRight size={14}/></button>
          </footer>
        </section>
      </div>}
    </section>
  );
};
