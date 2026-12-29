import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, BriefcaseBusiness, CalendarClock, FilePlus2, FileText, LogOut, RefreshCw, ShieldCheck, UserRound, Upload, X } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';
import { registerAdvocate } from '../lib/auth';
import { AdvocatePublicProfileEditor } from './AdvocatePublicProfileEditor';
import { AdvocateJobsPanel } from './AdvocateJobsPanel';
import { PortalNotifications } from './PortalNotifications';

type AdvocateProfile = {
  id: string; email: string | null; full_name: string; phone: string | null;
  professional_registration_number: string; role: string; account_status: string;
};
type AssignedMatter = { id: string; reference: string; title: string; status: string; forum: string; next_hearing_at: string | null };
type MatterProposal = { id: string; client_name: string; client_email: string; title: string; proposed_reference: string; status: string; admin_note: string; created_at: string };
type Certificate = { id: string; certificate_number: string; certificate_year: number; expiry_date: string; file_name: string; status: string; admin_note: string; created_at: string };

interface SupabaseAdvocatePortalModalProps { isOpen: boolean; onClose: () => void; }
const field = 'mt-1 w-full rounded-xl border border-white/10 bg-[#0E1624] px-3.5 py-3 text-sm text-[#E8EDF5] outline-none transition focus:border-[#b89b70] focus:ring-2 focus:ring-[#b89b70]/15';
const label = 'block text-xs font-medium text-slate-300';
const buttonPrimary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#b89b70] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a98a5e] disabled:cursor-not-allowed disabled:opacity-50';
const buttonSecondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0E1624] px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-[#111B2A] disabled:opacity-50';

export const SupabaseAdvocatePortalModal: React.FC<SupabaseAdvocatePortalModalProps> = ({ isOpen, onClose }) => {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [isRegistering,setIsRegistering]=useState(false); const [registrationName,setRegistrationName]=useState('');
  const [registrationPhone,setRegistrationPhone]=useState(''); const [registrationNumber,setRegistrationNumber]=useState('');
  const [notice,setNotice]=useState(''); const [profile,setProfile]=useState<AdvocateProfile|null>(null);
  const [matters,setMatters]=useState<AssignedMatter[]>([]); const [proposals,setProposals]=useState<MatterProposal[]>([]);
  const [certificates,setCertificates]=useState<Certificate[]>([]); const [loading,setLoading]=useState(false);
  const [submitting,setSubmitting]=useState(false); const [error,setError]=useState('');
  const [profileForm,setProfileForm]=useState({full_name:'',phone:'',professional_registration_number:''});
  const [proposalForm,setProposalForm]=useState({client_name:'',client_email:'',client_phone:'',title:'',proposed_reference:'',forum:'',description:''});
  const [certificateForm,setCertificateForm]=useState({certificate_number:'',certificate_year:String(new Date().getFullYear()),expiry_date:'',file:null as File|null});

  const loadWorkspace=useCallback(async()=>{
    setLoading(true); setError('');
    try {
      const client=requireSupabase();
      const {data:{session},error:sessionError}=await client.auth.getSession(); if(sessionError) throw sessionError;
      if(!session){setProfile(null);setMatters([]);setProposals([]);setCertificates([]);return;}
      const {data:{user},error:userError}=await client.auth.getUser(); if(userError) throw userError;
      if(!user){setProfile(null);return;}
      const {data:account,error:profileError}=await client.from('profiles')
        .select('id,email,full_name,phone,professional_registration_number,role,account_status').eq('id',user.id).maybeSingle();
      if(profileError) throw profileError;
      if(account?.account_status==='pending'){
        await client.auth.signOut(); setProfile(null);setMatters([]);setProposals([]);setCertificates([]);
        setError('Your advocate application is awaiting administrator approval. Please verify your email and wait for the firm to approve your application.');return;
      }
      if(!account||account.role!=='advocate'||account.account_status!=='active'){
        setProfile(null);setMatters([]);setProposals([]);setCertificates([]);
        setError('This account is not authorised for the Advocate Portal. Please contact the firm administrator.');return;
      }
      setProfile(account as AdvocateProfile);
      setProfileForm({full_name:account.full_name||'',phone:account.phone||'',professional_registration_number:account.professional_registration_number||''});
      const [matterResult,proposalResult,certificateResult]=await Promise.all([
        client.from('matters').select('id,reference,title,status,forum,next_hearing_at').eq('assigned_advocate_id',user.id).order('updated_at',{ascending:false}),
        client.from('advocate_matter_proposals').select('id,client_name,client_email,title,proposed_reference,status,admin_note,created_at').eq('advocate_id',user.id).order('created_at',{ascending:false}),
        client.from('advocate_practising_certificates').select('id,certificate_number,certificate_year,expiry_date,file_name,status,admin_note,created_at').eq('advocate_id',user.id).order('expiry_date',{ascending:false}),
      ]);
      if(matterResult.error) throw matterResult.error;if(proposalResult.error) throw proposalResult.error;if(certificateResult.error) throw certificateResult.error;
      setMatters((matterResult.data||[]) as AssignedMatter[]);setProposals((proposalResult.data||[]) as MatterProposal[]);
      setCertificates((certificateResult.data||[]) as Certificate[]);
    } catch(err){setError(err instanceof Error?err.message:'Unable to load the Advocate Portal.');}
    finally{setLoading(false);}
  },[]);

  useEffect(()=>{if(isOpen) void loadWorkspace();},[isOpen,loadWorkspace]);
  useEffect(()=>{if(!isOpen){setPassword('');setError('');setNotice('');}},[isOpen]);

  const latestApprovedCertificate=useMemo(()=>certificates.find(c=>c.status==='approved'),[certificates]);
  const daysToExpiry=latestApprovedCertificate?Math.ceil((new Date(latestApprovedCertificate.expiry_date+'T23:59:59').getTime()-Date.now())/86400000):null;
  const certificateWarning=latestApprovedCertificate&&daysToExpiry!==null&&daysToExpiry<=60;
  const handleSignIn=async(e:React.FormEvent)=>{e.preventDefault();setSubmitting(true);setError('');try{
    const {error:signInError}=await requireSupabase().auth.signInWithPassword({email:email.trim().toLowerCase(),password});if(signInError)throw signInError;
    setPassword('');await loadWorkspace();
  }catch(err){setError(err instanceof Error?err.message:'Sign-in failed. Please check your details.');}finally{setSubmitting(false);}};

  const handleRegistration=async(e:React.FormEvent)=>{e.preventDefault();setSubmitting(true);setError('');setNotice('');try{
    const {data,error:registrationError}=await registerAdvocate({email,password,fullName:registrationName,phone:registrationPhone,professionalRegistrationNumber:registrationNumber});
    if(registrationError)throw registrationError;if(data.session)await requireSupabase().auth.signOut();setPassword('');setIsRegistering(false);
    setNotice('Your advocate application has been submitted. Verify your email and await administrator approval before signing in.');
  }catch(err){setError(err instanceof Error?err.message:'Unable to submit your advocate application.');}finally{setSubmitting(false);}};

  const handleSignOut=async()=>{setSubmitting(true);try{const {error:signOutError}=await requireSupabase().auth.signOut();if(signOutError)throw signOutError;setProfile(null);setMatters([]);setProposals([]);setCertificates([]);setPassword('');}
    catch(err){setError(err instanceof Error?err.message:'Unable to sign out.');}finally{setSubmitting(false);}};

  const handleSaveProfile=async(e:React.FormEvent)=>{e.preventDefault();if(!profile)return;setSubmitting(true);setError('');setNotice('');try{
    const {error:updateError}=await requireSupabase().from('profiles').update({
      full_name:profileForm.full_name.trim(),phone:profileForm.phone.trim(),
      professional_registration_number:profileForm.professional_registration_number.trim()
    }).eq('id',profile.id);if(updateError)throw updateError;
    setNotice('Your profile details have been updated.');await loadWorkspace();
  }catch(err){setError(err instanceof Error?err.message:'Unable to update your profile.');}finally{setSubmitting(false);}};

  const handleSubmitProposal=async(e:React.FormEvent)=>{e.preventDefault();if(!profile)return;setSubmitting(true);setError('');setNotice('');try{
    const payload={advocate_id:profile.id,client_name:proposalForm.client_name.trim(),client_email:proposalForm.client_email.trim().toLowerCase(),
      client_phone:proposalForm.client_phone.trim(),title:proposalForm.title.trim(),proposed_reference:proposalForm.proposed_reference.trim(),
      forum:proposalForm.forum.trim(),description:proposalForm.description.trim(),status:'pending'};
    if(!payload.client_name||!payload.client_email||!payload.title)throw new Error('Enter the client name, client email and matter title.');
    const {error:insertError}=await requireSupabase().from('advocate_matter_proposals').insert(payload);if(insertError)throw insertError;
    setProposalForm({client_name:'',client_email:'',client_phone:'',title:'',proposed_reference:'',forum:'',description:''});
    setNotice('Matter proposal submitted. It will appear in the firm register only after an administrator approves it.');await loadWorkspace();
  }catch(err){setError(err instanceof Error?err.message:'Unable to submit the proposed matter.');}finally{setSubmitting(false);}};

  const handleUploadCertificate=async(e:React.FormEvent)=>{e.preventDefault();if(!profile||!certificateForm.file)return;const file=certificateForm.file;
    if(file.size>10*1024*1024){setError('The certificate file exceeds the 10 MB limit.');return;}
    if(!['application/pdf','image/jpeg','image/png'].includes(file.type)){setError('Upload a PDF, JPG or PNG practising certificate.');return;}
    if(!certificateForm.certificate_number.trim()||!certificateForm.expiry_date){setError('Enter the certificate number and expiry date.');return;}
    setSubmitting(true);setError('');setNotice('');const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'-').slice(0,100);
    const storagePath=`${profile.id}/${crypto.randomUUID()}-${safeName}`;
    try{const client=requireSupabase();const {error:uploadError}=await client.storage.from('advocate-certificates').upload(storagePath,file,{contentType:file.type,upsert:false});
      if(uploadError)throw uploadError;
      const {error:recordError}=await client.from('advocate_practising_certificates').insert({advocate_id:profile.id,
        certificate_number:certificateForm.certificate_number.trim(),certificate_year:Number(certificateForm.certificate_year),
        expiry_date:certificateForm.expiry_date,storage_path:storagePath,file_name:file.name,status:'pending'});
      if(recordError){await client.storage.from('advocate-certificates').remove([storagePath]);throw recordError;}
      setCertificateForm({certificate_number:'',certificate_year:String(new Date().getFullYear()),expiry_date:'',file:null});
      setNotice('Practising certificate uploaded and sent to the administrator for verification.');await loadWorkspace();
    }catch(err){setError(err instanceof Error?err.message:'Unable to upload the practising certificate.');}finally{setSubmitting(false);}};

  const openCertificate=async(certificate:Certificate)=>{try{const {data,error:urlError}=await requireSupabase().from('advocate_practising_certificates').select('storage_path').eq('id',certificate.id).single();
    if(urlError)throw urlError;const {data:signed,error:signedError}=await requireSupabase().storage.from('advocate-certificates').createSignedUrl(data.storage_path,60);if(signedError)throw signedError;window.open(signed.signedUrl,'_blank','noopener,noreferrer');
  }catch(err){setError(err instanceof Error?err.message:'Unable to open certificate file.');}};

  if(!isOpen)return null;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Advocate Portal">
    <section className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B111C] text-[#E8EDF5] shadow-2xl">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0E1624] px-5 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#b89b70]/15 text-[#94774f]"><span className="text-xl" aria-hidden="true">⚖️</span></div>
          <div><h2 className="font-serif text-lg font-semibold text-white">⚖️ Petersons Advocates</h2><p className="text-xs text-slate-400">{profile?profile.full_name:'Advocate Portal'}</p></div></div>
        <div className="flex items-center gap-2">{profile&&<button type="button" onClick={handleSignOut} disabled={submitting} className={buttonSecondary}><LogOut size={14}/> Sign out</button>}
          <button type="button" onClick={onClose} aria-label="Close Advocate Portal" className="rounded-lg p-2 text-slate-400 hover:bg-[#172337]"><X size={19}/></button></div>
      </header>
      <main className="overflow-y-auto p-4 sm:p-7">
        {error&&<div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-300"><AlertCircle size={18} className="mt-0.5 shrink-0"/><span>{error}</span></div>}
        {notice&&<div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
        {loading?<div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-400"><RefreshCw size={18} className="animate-spin"/> Loading your workspace…</div>
        :profile?<div className="flex flex-col gap-5 lg:flex-row">
          <aside className="h-fit rounded-2xl border border-[#C5A880]/20 bg-[#101827] p-3 lg:sticky lg:top-2 lg:w-56 lg:shrink-0">
            <div className="mb-3 px-3 py-2"><p className="text-sm font-semibold text-white">⚖️ Advocate dashboard</p><p className="mt-1 text-[11px] text-slate-500">Your practice workspace</p></div>
            <nav aria-label="Advocate dashboard sections" className="flex gap-2 overflow-x-auto lg:flex-col">
              {[['#advocate-overview','📊 Overview'],['#advocate-profile','👤 My profile'],['#advocate-jobs','💼 Assigned jobs'],['#advocate-matters','⚖️ Matters'],['#advocate-certificate','📜 Practising certificate']].map(([href,label])=><a key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#C5A880]/10 hover:text-[#E4C999]">{label}</a>)}
            </nav>
          </aside>
          <div className="min-w-0 flex-1 space-y-6">
          {certificateWarning&&<div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-200"><CalendarClock size={19} className="mt-0.5 shrink-0"/><div><p className="font-semibold">Your practising certificate is nearing expiry</p><p className="mt-1">Your approved certificate expires on {new Date(latestApprovedCertificate!.expiry_date+'T00:00:00').toLocaleDateString('en-KE')}{daysToExpiry!>=0? ` (in ${daysToExpiry} days)`:' (expired)'}. Please upload your renewed certificate for administrator approval.</p></div></div>}
          {!latestApprovedCertificate&&<div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 p-4 text-sm text-amber-200"><ShieldCheck size={19} className="mt-0.5 shrink-0"/><div><p className="font-semibold">Practising certificate required</p><p className="mt-1">Upload your current annual practising certificate. The firm administrator must verify and approve it.</p></div></div>}
          <div id="advocate-overview" className="scroll-mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10"><p className="text-xs text-slate-400">Assigned matters</p><p className="mt-2 text-3xl font-semibold text-white">{matters.length}</p></div>
            <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10"><p className="text-xs text-slate-400">Matter proposals</p><p className="mt-2 text-3xl font-semibold text-white">{proposals.filter(p=>p.status==='pending').length}<span className="ml-2 text-xs font-normal text-slate-400">awaiting review</span></p></div>
            <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10"><p className="text-xs text-slate-400">Practising certificate</p><p className="mt-2 text-lg font-semibold text-white">{latestApprovedCertificate?latestApprovedCertificate.status==='approved'?'Approved':'Review required':'Not yet approved'}</p></div>
          </div>
          <PortalNotifications userId={profile.id}/>
          <div id="advocate-profile" className="scroll-mt-4 space-y-4">
          <AdvocatePublicProfileEditor advocateId={profile.id} fullName={profileForm.full_name} registrationNumber={profileForm.professional_registration_number}/>
          <section className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10">
            <div className="mb-4 flex items-center gap-2"><UserRound size={18} className="text-[#a4875e]"/><div><h3 className="font-semibold text-white">My professional profile</h3><p className="text-xs text-slate-400">Keep your contact and professional details current.</p></div></div>
            <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
              <label className={label}>Full name<input required value={profileForm.full_name} onChange={e=>setProfileForm({...profileForm,full_name:e.target.value})} className={field}/></label>
              <label className={label}>Email address<input disabled value={profile.email||''} className={field+' bg-[#111B2A] text-slate-400'}/></label>
              <label className={label}>Phone number<input value={profileForm.phone} onChange={e=>setProfileForm({...profileForm,phone:e.target.value})} className={field}/></label>
              <label className={label}>LSK / professional registration number<input value={profileForm.professional_registration_number} onChange={e=>setProfileForm({...profileForm,professional_registration_number:e.target.value})} className={field}/></label>
              <div className="sm:col-span-2"><button disabled={submitting} className={buttonPrimary}>Save profile details</button></div>
            </form>
          </section>
          </div>
          <div id="advocate-jobs" className="scroll-mt-4"><AdvocateJobsPanel advocateId={profile.id}/></div>
          <section id="advocate-matters" className="scroll-mt-4 rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10">
            <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><FilePlus2 size={18} className="text-[#a4875e]"/><div><h3 className="font-semibold text-white">Submit a new matter</h3><p className="text-xs text-slate-400">Proposals are reviewed by the administrator before entering the firm matter register.</p></div></div></div>
            <form onSubmit={handleSubmitProposal} className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Client full name<input required value={proposalForm.client_name} onChange={e=>setProposalForm({...proposalForm,client_name:e.target.value})} className={field}/></label>
              <label className={label}>Client email<input required type="email" value={proposalForm.client_email} onChange={e=>setProposalForm({...proposalForm,client_email:e.target.value})} className={field}/></label>
              <label className={label}>Client phone<input value={proposalForm.client_phone} onChange={e=>setProposalForm({...proposalForm,client_phone:e.target.value})} className={field}/></label>
              <label className={label}>Proposed matter title<input required value={proposalForm.title} onChange={e=>setProposalForm({...proposalForm,title:e.target.value})} className={field}/></label>
              <label className={label}>Proposed reference (optional)<input value={proposalForm.proposed_reference} onChange={e=>setProposalForm({...proposalForm,proposed_reference:e.target.value})} className={field}/></label>
              <label className={label}>Court / forum<input value={proposalForm.forum} onChange={e=>setProposalForm({...proposalForm,forum:e.target.value})} className={field}/></label>
              <label className={label+' sm:col-span-2'}>Matter summary<textarea rows={3} value={proposalForm.description} onChange={e=>setProposalForm({...proposalForm,description:e.target.value})} className={field}/></label>
              <div className="sm:col-span-2"><button disabled={submitting} className={buttonPrimary}>{submitting?'Submitting…':'Submit for administrator approval'}</button></div>
            </form>
          </section>
          <section id="advocate-certificate" className="scroll-mt-4 rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10">
            <div className="mb-4 flex items-center gap-2"><Upload size={18} className="text-[#a4875e]"/><div><h3 className="font-semibold text-white">Annual practising certificate</h3><p className="text-xs text-slate-400">Upload a PDF, JPG or PNG. Maximum 10 MB. Approval is required.</p></div></div>
            <form onSubmit={handleUploadCertificate} className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Certificate number<input required value={certificateForm.certificate_number} onChange={e=>setCertificateForm({...certificateForm,certificate_number:e.target.value})} className={field}/></label>
              <label className={label}>Certificate year<input required type="number" min="2000" max="2100" value={certificateForm.certificate_year} onChange={e=>setCertificateForm({...certificateForm,certificate_year:e.target.value})} className={field}/></label>
              <label className={label}>Expiry date<input required type="date" value={certificateForm.expiry_date} onChange={e=>setCertificateForm({...certificateForm,expiry_date:e.target.value})} className={field}/></label>
              <label className={label}>Certificate file<input required type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setCertificateForm({...certificateForm,file:e.target.files?.[0]||null})} className="mt-2 block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#172337] file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-200"/></label>
              <div className="sm:col-span-2"><button disabled={submitting||!certificateForm.file} className={buttonPrimary}>{submitting?'Uploading…':'Upload for administrator approval'}</button></div>
            </form>
            <div className="mt-5 space-y-2">{certificates.length?certificates.map(cert=><div key={cert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111B2A] p-3">
              <div><p className="text-sm font-medium text-[#E8EDF5]">{cert.file_name}</p><p className="text-xs text-slate-400">Year {cert.certificate_year} · Expires {new Date(cert.expiry_date+'T00:00:00').toLocaleDateString('en-KE')} · {cert.certificate_number}</p><p className="mt-1 text-xs capitalize text-slate-300">Status: {cert.status}{cert.admin_note?' · '+cert.admin_note:''}</p></div>
              <button type="button" onClick={()=>void openCertificate(cert)} className={buttonSecondary}><FileText size={14}/> View file</button>
            </div>):<p className="text-sm text-slate-400">No practising certificates have been uploaded yet.</p>}</div>
          </section>
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10"><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold text-white">My assigned matters</h3><button type="button" onClick={()=>void loadWorkspace()} className="text-xs text-slate-400 hover:text-white"><RefreshCw size={14}/></button></div>
              {matters.length?matters.map(m=><article key={m.id} className="border-t border-white/10 py-3 first:border-0"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium text-[#E8EDF5]">{m.title}</p><span className="text-xs capitalize text-slate-400">{m.status.replaceAll('_',' ')}</span></div><p className="mt-1 text-xs text-slate-400">{m.reference} · {m.forum||'Forum not recorded'}</p><p className="mt-1 text-xs text-slate-400">Next hearing: {m.next_hearing_at?new Date(m.next_hearing_at).toLocaleString('en-KE'):'Not scheduled'}</p></article>):<p className="text-sm text-slate-400">No matters have been assigned to your account yet.</p>}
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5 shadow-sm shadow-black/10"><h3 className="mb-4 font-semibold text-white">Matter submissions</h3>
              {proposals.length?proposals.map(p=><article key={p.id} className="border-t border-white/10 py-3 first:border-0"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium text-[#E8EDF5]">{p.title}</p><span className={'text-xs capitalize '+(p.status==='approved'?'text-emerald-300':p.status==='rejected'?'text-rose-300':'text-amber-300')}>{p.status}</span></div><p className="mt-1 text-xs text-slate-400">{p.client_name} · {p.client_email} · {new Date(p.created_at).toLocaleDateString('en-KE')}</p>{p.admin_note&&<p className="mt-1 text-xs text-slate-300">Administrator: {p.admin_note}</p>}</article>):<p className="text-sm text-slate-400">You have not submitted any proposed matters.</p>}
            </div>
          </section>
          <p className="text-xs leading-5 text-slate-400">Matter proposals and practising certificates remain pending until reviewed by the firm administrator. Your access is limited to matters assigned to your advocate account.</p>
          </div>
        </div>
        :<div className="mx-auto max-w-md py-8">
          <div className="mb-6 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#b89b70]/15 text-[#94774f]"><BriefcaseBusiness size={25}/></div><h3 className="font-serif text-2xl text-white">{isRegistering?'Advocate registration':'Advocate sign in'}</h3><p className="mt-2 text-sm text-slate-400">Secure access for authorised Petersons Advocates professionals.</p></div>
          {isRegistering?<form onSubmit={handleRegistration} className="space-y-4">
            <label className={label}>Full legal name<input required value={registrationName} onChange={e=>setRegistrationName(e.target.value)} className={field}/></label>
            <label className={label}>Professional email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
            <label className={label}>Phone number<input required value={registrationPhone} onChange={e=>setRegistrationPhone(e.target.value)} className={field}/></label>
            <label className={label}>LSK practising certificate / registration number<input required value={registrationNumber} onChange={e=>setRegistrationNumber(e.target.value)} className={field}/></label>
            <label className={label}>Create password<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>
            <button disabled={submitting} className={buttonPrimary+' w-full'}>{submitting?'Submitting…':'Submit advocate application'}</button>
            <button type="button" onClick={()=>{setIsRegistering(false);setError('');}} className={buttonSecondary+' w-full'}>Back to sign in</button>
          </form>:<><form onSubmit={handleSignIn} className="space-y-4">
            <label className={label}>Advocate email<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
            <label className={label}>Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>
            <button disabled={submitting} className={buttonPrimary+' w-full'}>{submitting?'Signing in…':'Sign in to Advocate Portal'}</button>
          </form><button type="button" onClick={()=>{setIsRegistering(true);setNotice('');setError('');}} className={buttonSecondary+' mt-4 w-full'}>Register as an advocate</button>
          <p className="mt-5 text-center text-xs text-slate-400">New applications require email verification and administrator approval.</p></>}
        </div>}
      </main>
    </section>
  </div>;
};
