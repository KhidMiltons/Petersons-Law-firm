import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, FileText, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { ClientMatter } from '../data/firmData';
import { getClientMatterDocumentUrl, loadClientPortalMatters } from '../lib/client-portal';
import { signInWithEmail, registerClient, getPortalProfile, signOutPortal, onPortalAuthStateChange, type PortalProfile } from '../lib/auth';
import { requireSupabase } from '../lib/supabase';
import { ClientServiceRequestPanel } from './ClientServiceRequestPanel';
import { PortalNotifications } from './PortalNotifications';

interface SecureClientPortalModalProps { isOpen: boolean; onClose: () => void; }
const field='mt-1 w-full rounded-xl border border-[#344054] bg-[#111B2A] px-3.5 py-3 text-sm text-[#E8EDF5] placeholder:text-[#7F8DA3] outline-none focus:border-[#C5A880] focus:ring-2 focus:ring-[#C5A880]/20';
const label='block text-xs font-medium text-[#B8C2D3]';
const primary='inline-flex items-center justify-center gap-2 rounded-xl bg-[#C5A880] px-4 py-3 text-sm font-semibold text-[#080B11] transition hover:bg-[#DFBE82] disabled:opacity-50';
const secondary='inline-flex items-center justify-center gap-2 rounded-xl border border-[#344054] bg-[#111B2A] px-4 py-3 text-sm font-medium text-[#C8D1DF] transition hover:bg-[#1A2638] disabled:opacity-50';

export const SecureClientPortalModal:React.FC<SecureClientPortalModalProps>=({isOpen,onClose})=>{
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [isRegistering,setIsRegistering]=useState(false);
  const [registrationName,setRegistrationName]=useState('');const [registrationPhone,setRegistrationPhone]=useState('');
  const [registrationOrganization,setRegistrationOrganization]=useState('');const [registrationContactRole,setRegistrationContactRole]=useState('');
  const [profile,setProfile]=useState<PortalProfile|null>(null);const [matters,setMatters]=useState<ClientMatter[]>([]);const [profilePhotoUrl,setProfilePhotoUrl]=useState('');const [photoBusy,setPhotoBusy]=useState(false);
  const [activeMatterId,setActiveMatterId]=useState('');const [activeTab,setActiveTab]=useState<'matters'|'updates'|'documents'>('matters');
  const [loading,setLoading]=useState(false);const [submitting,setSubmitting]=useState(false);const [sendingReset,setSendingReset]=useState(false);
  const [error,setError]=useState('');const [notice,setNotice]=useState('');
  const activeMatter=useMemo(()=>matters.find(m=>m.reference===activeMatterId)||matters[0]||null,[matters,activeMatterId]);

  const loadWorkspace=useCallback(async(userId:string)=>{
    setLoading(true);setError('');
    try{
      const account=await getPortalProfile(userId);
      if(account.role!=='client')throw new Error('This account is not registered for the Client Portal.');
      if(account.account_status!=='active')throw new Error(account.account_status==='suspended'?'This account is suspended. Please contact the firm.':'Your account is awaiting activation by the firm.');
      const rows=await loadClientPortalMatters(userId);
      setProfile(account);setMatters(rows);setActiveMatterId(rows[0]?.reference||'');setActiveTab('matters');
      if(account.avatar_path){const {data:photoData}=await requireSupabase().storage.from('client-profile-photos').createSignedUrl(account.avatar_path,3600);setProfilePhotoUrl(photoData?.signedUrl||'');}else setProfilePhotoUrl('');
    }catch(err){setProfile(null);setMatters([]);setError(err instanceof Error?err.message:'Unable to load your client account.');}
    finally{setLoading(false);}
  },[]);

  useEffect(()=>{
    if(!isOpen)return;
    let mounted=true;
    const {data:{subscription}}=onPortalAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT'&&mounted){setProfile(null);setMatters([]);setActiveMatterId('');}
      if(event==='INITIAL_SESSION'&&session?.user?.id&&mounted){void loadWorkspace(session.user.id);}
    });
    void requireSupabase().auth.getSession().then(({data})=>{if(mounted&&data.session?.user?.id)void loadWorkspace(data.session.user.id);});
    return()=>{mounted=false;subscription.unsubscribe();};
  },[isOpen,loadWorkspace]);

  useEffect(()=>{if(!isOpen){setPassword('');setError('');setNotice('');}},[isOpen]);

  const handleSignIn=async(e:React.FormEvent)=>{e.preventDefault();setSubmitting(true);setError('');setNotice('');try{
    const {data,error:authError}=await signInWithEmail(email,password);if(authError)throw authError;if(!data.user)throw new Error('Unable to verify your account.');
    await loadWorkspace(data.user.id);setPassword('');
  }catch(err){setError(err instanceof Error?err.message:'Sign in failed. Check your details and try again.');}finally{setSubmitting(false);}};

  const handleRegister=async(e:React.FormEvent)=>{e.preventDefault();setSubmitting(true);setError('');setNotice('');try{
    const {data,error:registerError}=await registerClient({email,password,fullName:registrationName,phone:registrationPhone,organizationName:registrationOrganization,contactRole:registrationContactRole});
    if(registerError)throw registerError;if(data.session)await signOutPortal();setPassword('');setIsRegistering(false);
    setNotice('Your registration has been received. Verify your email using the link sent to your inbox. Your account will remain pending until the firm administrator approves it.');
  }catch(err){setError(err instanceof Error?err.message:'Unable to submit your registration.');}finally{setSubmitting(false);}};

  const handleForgotPassword=async()=>{setError('');setNotice('');if(!email.trim()){setError('Enter your account email address first.');return;}setSendingReset(true);try{
    const {error:resetError}=await requireSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:window.location.origin+'/'});
    if(resetError)throw resetError;setNotice('If an account exists for this email, a password-reset link has been sent.');
  }catch(err){setError(err instanceof Error?err.message:'Unable to send the password-reset email.');}finally{setSendingReset(false);}};

  const handleProfilePhotoUpload=async(file:File|null)=>{
    if(!profile||!file)return;
    setError('');setNotice('');
    if(file.size>5*1024*1024){setError('Profile photo must be 5 MB or smaller.');return;}
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Choose a JPG, PNG or WebP image.');return;}
    setPhotoBusy(true);
    try{
      const client=requireSupabase();
      const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
      const path=profile.id+'/'+crypto.randomUUID()+'.'+ext;
      const {error:uploadError}=await client.storage.from('client-profile-photos').upload(path,file,{contentType:file.type,upsert:false});
      if(uploadError)throw uploadError;
      const {error:updateError}=await client.from('profiles').update({avatar_path:path}).eq('id',profile.id);
      if(updateError){await client.storage.from('client-profile-photos').remove([path]);throw updateError;}
      setProfile({...profile,avatar_path:path});
      const {data:photoData,error:photoUrlError}=await client.storage.from('client-profile-photos').createSignedUrl(path,3600);if(photoUrlError)throw photoUrlError;setProfilePhotoUrl(photoData.signedUrl);
      setNotice('Your profile photo has been updated.');
    }catch(err){setError(err instanceof Error?err.message:'Unable to upload your profile photo.');}
    finally{setPhotoBusy(false);}
  };

  const handleSignOut=async()=>{setSubmitting(true);try{await signOutPortal();setProfile(null);setMatters([]);setPassword('');}catch(err){setError(err instanceof Error?err.message:'Unable to sign out.');}finally{setSubmitting(false);}};
  const openDocument=async(storagePath:string,name:string)=>{try{const url=await getClientMatterDocumentUrl(storagePath);window.open(url,'_blank','noopener,noreferrer');}
    catch(err){setError(err instanceof Error?err.message:`Unable to open ${name}.`);}};

  if(!isOpen)return null;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Client Portal">
    <section className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#29364A] bg-[#0B111C] text-[#E8EDF5] shadow-2xl">
      <header className="flex items-center justify-between border-b border-[#29364A] bg-[#0E1624] px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C5A880]/15 text-[#C5A880]"><span className="text-xl" aria-hidden="true">👤</span></div><div><h2 className="font-serif text-lg font-semibold text-[#E8EDF5]">👤 Petersons Advocates</h2><p className="text-xs text-[#93A2B8]">Client Portal{profile?' · '+(profile.full_name||profile.email):''}</p></div></div>
        <div className="flex items-center gap-2">{profile&&<button type="button" onClick={handleSignOut} disabled={submitting} className={secondary}><LogOut size={14}/> Sign out</button>}<button type="button" onClick={onClose} aria-label="Close Client Portal" className="rounded-lg p-2 text-[#93A2B8] hover:bg-[#1A2638]"><X size={19}/></button></div>
      </header>
      <main className="overflow-y-auto p-4 sm:p-7">
        {error&&<div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-rose-400/25 bg-rose-500/10 p-4 text-sm text-rose-200"><AlertCircle size={18} className="mt-0.5 shrink-0"/><span>{error}</span></div>}
        {notice&&<div role="status" className="mb-5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</div>}
        {loading?<div className="flex min-h-48 items-center justify-center gap-3 text-sm text-[#93A2B8]"><RefreshCw size={18} className="animate-spin"/> Loading your matters…</div>
        :profile?<div className="flex flex-col gap-5 lg:flex-row">
          <aside className="h-fit rounded-2xl border border-[#C5A880]/20 bg-[#101827] p-3 lg:sticky lg:top-2 lg:w-56 lg:shrink-0">
            <div className="mb-3 px-3 py-2"><p className="text-sm font-semibold text-white">👤 Client dashboard</p><p className="mt-1 text-[11px] text-slate-500">Your private legal workspace</p></div>
            <nav aria-label="Client dashboard sections" className="flex gap-2 overflow-x-auto lg:flex-col">
              {[['#client-overview','📊 Overview'],['#client-matters','⚖️ My matters'],['#client-services','📝 Legal services']].map(([href,label])=><a key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#C5A880]/10 hover:text-[#E4C999]">{label}</a>)}
            </nav>
          </aside>
          <div className="min-w-0 flex-1 space-y-6">
          <div id="client-overview" className="scroll-mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-4"><div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#C5A880]/40 bg-[#141D2D] text-xl font-semibold text-[#C5A880]">{profilePhotoUrl?<img src={profilePhotoUrl} alt="Your profile" className="h-full w-full object-cover"/>:(profile.full_name||'C').split(/\\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C5A880]">Your legal matters</p><h3 className="mt-1 font-serif text-2xl text-[#E8EDF5]">Welcome, {profile.full_name||'Client'}</h3><p className="mt-1 text-sm text-[#93A2B8]">View case progress, important dates and documents shared by the firm.</p><label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#C5A880] hover:underline">{photoBusy?'Uploading photo…':'📷 Change profile photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} className="hidden" onChange={e=>{void handleProfilePhotoUpload(e.target.files?.[0]||null);e.currentTarget.value='';}}/></label><p className="mt-1 text-[10px] text-[#7F8DA3]">JPG, PNG or WebP · Maximum 5 MB</p></div></div><button type="button" onClick={()=>profile&&void loadWorkspace(profile.id)} className={secondary}><RefreshCw size={14}/> Refresh</button></div>
          <PortalNotifications userId={profile.id}/>
          <div className="grid gap-4 sm:grid-cols-3"><div className="rounded-xl border border-[#29364A] bg-[#111B2A] p-5"><p className="text-xs text-[#93A2B8]">Your matters</p><p className="mt-2 text-3xl font-semibold text-[#E8EDF5]">{matters.length}</p></div><div className="rounded-xl border border-[#29364A] bg-[#111B2A] p-5"><p className="text-xs text-[#93A2B8]">Upcoming hearings</p><p className="mt-2 text-3xl font-semibold text-[#E8EDF5]">{matters.filter(m=>m.nextHearingDate&&m.nextHearingDate!=='Not scheduled').length}</p></div><div className="rounded-xl border border-[#29364A] bg-[#111B2A] p-5"><p className="text-xs text-[#93A2B8]">Account status</p><p className="mt-2 text-lg font-semibold text-emerald-300">Active</p></div></div>
          {matters.length===0?<div id="client-matters" className="scroll-mt-4 space-y-4">
            <div className="rounded-xl border border-dashed border-[#3A4960] bg-[#111B2A]/70 p-6 text-center sm:p-8"><FileText size={30} className="mx-auto text-[#C5A880]"/><h4 className="mt-3 font-semibold text-[#E8EDF5]">Your matter workspace is ready</h4><p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-[#A8B5C8]">No matters have been assigned to your account yet. When the firm opens a matter for you, its reference, assigned advocate, progress, hearing dates and shared documents will appear here.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {['Matter reference','Assigned advocate','Next hearing'].map(item=><div key={item} className="rounded-xl border border-dashed border-[#344054] bg-[#0E1726] p-4"><p className="text-xs font-medium text-[#C5A880]">{item}</p><div className="mt-3 h-3 w-2/3 rounded bg-[#263348]"/><p className="mt-2 text-xs text-[#7F8DA3]">Will appear when available</p></div>)}
              {['Case updates','Shared documents','Messages from the firm'].map(item=><div key={item} className="rounded-xl border border-dashed border-[#344054] bg-[#0E1726] p-4"><p className="text-xs font-medium text-[#C5A880]">{item}</p><div className="mt-3 h-3 w-full rounded bg-[#263348]"/><div className="mt-2 h-3 w-4/5 rounded bg-[#263348]"/><p className="mt-2 text-xs text-[#7F8DA3]">Updates will appear here</p></div>)}
            </div>
          </div>:<><div id="client-matters" className="scroll-mt-4 flex flex-wrap gap-2 border-b border-[#29364A] pb-3">{(['matters','updates','documents'] as const).map(tab=><button key={tab} type="button" onClick={()=>setActiveTab(tab)} className={'rounded-lg px-4 py-2 text-sm font-medium capitalize '+(activeTab===tab?'bg-[#C5A880] text-[#080B11]':'bg-[#111B2A] text-[#B8C2D3] hover:bg-[#1A2638]')}>{tab}</button>)}</div>
            <div className="grid gap-5 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.5fr)]">
              <div className="space-y-2">{matters.map(m=><button key={m.reference} type="button" onClick={()=>setActiveMatterId(m.reference)} className={'w-full rounded-xl border p-4 text-left transition '+(activeMatter?.reference===m.reference?'border-[#C5A880] bg-[#111B2A] shadow-sm':'border-[#29364A] bg-[#111B2A]/80 hover:bg-[#111B2A]')}><p className="text-xs text-[#C5A880]">{m.reference}</p><p className="mt-1 text-sm font-semibold text-[#E8EDF5]">{m.caseTitle}</p><p className="mt-1 text-xs capitalize text-[#93A2B8]">{m.status.replaceAll('_',' ')}</p></button>)}</div>
              {activeMatter&&<section className="rounded-xl border border-[#29364A] bg-[#111B2A] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-[#C5A880]">{activeMatter.reference}</p><h4 className="mt-1 font-serif text-xl text-[#E8EDF5]">{activeMatter.caseTitle}</h4><p className="mt-1 text-sm text-[#93A2B8]">{activeMatter.forum}</p></div><span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs capitalize text-emerald-300">{activeMatter.status.replaceAll('_',' ')}</span></div>
                {activeTab==='matters'&&<div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-[#0E1726] p-4"><p className="text-xs text-[#93A2B8]">Lead advocate</p><p className="mt-1 text-sm font-medium text-[#DCE4F0]">{activeMatter.leadAdvocate||'To be assigned'}</p></div><div className="rounded-lg bg-[#0E1726] p-4"><p className="text-xs text-[#93A2B8]">Next hearing</p><p className="mt-1 text-sm font-medium text-[#DCE4F0]">{activeMatter.nextHearingDate||'Not scheduled'}</p></div><div className="rounded-lg bg-[#0E1726] p-4 sm:col-span-2"><p className="text-xs text-[#93A2B8]">Court reference</p><p className="mt-1 text-sm font-medium text-[#DCE4F0]">{activeMatter.ctsNumber||'Not recorded'}</p></div></div>}
                {activeTab==='updates'&&<div className="mt-5 space-y-4">{activeMatter.chronology?.length?activeMatter.chronology.map((step,i)=><article key={i} className="flex gap-3 border-l-2 border-[#C5A880] pb-3 pl-4"><div className="min-w-0"><p className="text-sm font-semibold text-[#DCE4F0]">{step.stage}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#B8C2D3]">{step.notes}</p><p className="mt-1 text-xs text-[#7F8DA3]">{step.date}</p></div></article>):<p className="text-sm text-[#93A2B8]">The firm has not published any client-visible updates for this matter yet.</p>}</div>}
                {activeTab==='documents'&&<div className="mt-5 space-y-2">{activeMatter.documents?.length?activeMatter.documents.map(doc=><div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#253247] p-3"><div className="flex items-center gap-3"><div className="rounded-lg bg-[#0E1726] p-2 text-[#B8C2D3]"><FileText size={17}/></div><div><p className="text-sm font-medium text-[#DCE4F0]">{doc.name}</p><p className="text-xs text-[#93A2B8]">{doc.category} · {doc.date}</p></div></div>{doc.storagePath&&<button type="button" onClick={()=>void openDocument(doc.storagePath,doc.name)} className={secondary}><Download size={14}/> Open</button>}</div>):<p className="text-sm text-[#93A2B8]">No documents have been shared with you yet.</p>}</div>}
              </section>}
            </div></>}
          <div id="client-services" className="scroll-mt-4"><ClientServiceRequestPanel clientId={profile.id}/></div>
          </div>
        </div>
        :<div className="mx-auto max-w-md py-8">
          <div className="mb-6 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C5A880]/15 text-[#C5A880]"><ShieldCheck size={25}/></div><h3 className="font-serif text-2xl text-[#E8EDF5]">{isRegistering?'Create your client account':'Client Portal sign in'}</h3><p className="mt-2 text-sm text-[#93A2B8]">A private space to follow your legal matters and documents.</p></div>
          {isRegistering?<form onSubmit={handleRegister} className="space-y-4">
            <label className={label}>Full name<input required value={registrationName} onChange={e=>setRegistrationName(e.target.value)} className={field}/></label>
            <label className={label}>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
            <label className={label}>Phone number<input value={registrationPhone} onChange={e=>setRegistrationPhone(e.target.value)} className={field}/></label>
            <label className={label}>Organisation (optional)<input value={registrationOrganization} onChange={e=>setRegistrationOrganization(e.target.value)} className={field}/></label>
            <label className={label}>Your role / position (optional)<input value={registrationContactRole} onChange={e=>setRegistrationContactRole(e.target.value)} className={field}/></label>
            <label className={label}>Create password<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>
            <button disabled={submitting} className={primary+' w-full'}>{submitting?'Submitting…':'Create client account'}</button>
            <button type="button" onClick={()=>{setIsRegistering(false);setError('');}} className={secondary+' w-full'}>Back to sign in</button>
          </form>:<><form onSubmit={handleSignIn} className="space-y-4">
            <label className={label}>Email address<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
            <label className={label}>Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>
            <button disabled={submitting} className={primary+' w-full'}>{submitting?'Signing in…':'Sign in securely'}</button>
          </form><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={()=>void handleForgotPassword()} disabled={sendingReset} className="text-xs font-medium text-[#C5A880] hover:underline">{sendingReset?'Sending…':'Forgot password?'}</button><button type="button" onClick={()=>{setIsRegistering(true);setError('');setNotice('');}} className="text-xs font-medium text-[#C5A880] hover:underline">Create a client account</button></div></>}
        </div>}
      </main>
    </section>
  </div>;
};
