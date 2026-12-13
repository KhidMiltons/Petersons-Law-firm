import React, { useEffect, useState } from 'react';
import { Camera, Save } from 'lucide-react';
import { requireSupabase } from '../lib/supabase';

type Row = { id:string; owner_uid:string; title:string; role_title:string; credentials:string; bio:string; specialties:string[]; roll_number:string; availability_status:string; photo_url:string|null; profile_review_status:string };

export const AdvocatePublicProfileEditor: React.FC<{ advocateId:string; fullName:string; registrationNumber:string }> = ({advocateId,fullName,registrationNumber}) => {
  const [row,setRow]=useState<Row|null>(null);
  const [form,setForm]=useState({title:'Advocate',role_title:'Advocate',credentials:'',bio:'',specialties:'',roll_number:registrationNumber,availability_status:'In Chambers'});
  const [photo,setPhoto]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  useEffect(()=>{let alive=true;(async()=>{const {data,error}=await requireSupabase().from('advocate_public_profiles').select('id,owner_uid,title,role_title,credentials,bio,specialties,roll_number,availability_status,photo_url,profile_review_status').eq('owner_uid',advocateId).maybeSingle();if(!alive)return;if(error){setError(error.message);return;}setRow(data as Row|null);if(data)setForm({title:data.title||'Advocate',role_title:data.role_title||'Advocate',credentials:data.credentials||'',bio:data.bio||'',specialties:(data.specialties||[]).join(', '),roll_number:data.roll_number||registrationNumber,availability_status:data.availability_status||'In Chambers'});})();return()=>{alive=false;};},[advocateId,registrationNumber]);

  const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');setMessage('');try{const client=requireSupabase();let photoUrl=row?.photo_url||null;if(photo){if(photo.size>5*1024*1024)throw new Error('Profile photo must be 5 MB or smaller.');if(!['image/jpeg','image/png','image/webp'].includes(photo.type))throw new Error('Use a JPG, PNG or WebP photo.');const ext=photo.type==='image/png'?'png':photo.type==='image/webp'?'webp':'jpg';const path=advocateId+'/'+crypto.randomUUID()+'.'+ext;const {error:uploadError}=await client.storage.from('advocate-profile-photos').upload(path,photo,{contentType:photo.type,upsert:false});if(uploadError)throw uploadError;photoUrl=client.storage.from('advocate-profile-photos').getPublicUrl(path).data.publicUrl;}
    const payload={id:advocateId,owner_uid:advocateId,name:fullName,title:form.title.trim()||'Advocate',role_title:form.role_title.trim()||'Advocate',credentials:form.credentials.trim(),bio:form.bio.trim(),specialties:form.specialties.split(',').map(x=>x.trim()).filter(Boolean),roll_number:form.roll_number.trim(),availability_status:form.availability_status,photo_url:photoUrl,updated_at:new Date().toISOString()};
    const {data,error}=await client.from('advocate_public_profiles').upsert(payload,{onConflict:'owner_uid'}).select('id,owner_uid,title,role_title,credentials,bio,specialties,roll_number,availability_status,photo_url,profile_review_status').single();if(error)throw error;setRow(data as Row);setPhoto(null);setMessage('Your public profile is saved. Approved changes are reflected in the website directory.');
  }catch(err){setError(err instanceof Error?err.message:'Unable to save your profile.');}finally{setBusy(false);}};
  const field='mt-1 w-full rounded-xl border border-white/10 bg-[#111B2A] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C5A880]/60';
  const label='block text-xs text-slate-300';
  return <section className="rounded-xl border border-white/10 bg-[#0E1624] p-5">
    <div className="mb-4 flex items-center gap-2"><Camera size={18} className="text-[#C5A880]"/><div><h3 className="font-semibold text-white">Public website profile</h3><p className="text-xs text-slate-400">Your photo, biography and practice details are managed here.</p></div></div>
    {error&&<p role="alert" className="mb-3 text-sm text-rose-300">{error}</p>}{message&&<p role="status" className="mb-3 text-sm text-emerald-300">{message}</p>}
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Professional title<input className={field} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
      <label className={label}>Position<input className={field} value={form.role_title} onChange={e=>setForm({...form,role_title:e.target.value})}/></label>
      <label className={label+' sm:col-span-2'}>Credentials<textarea rows={2} className={field} value={form.credentials} onChange={e=>setForm({...form,credentials:e.target.value})}/></label>
      <label className={label+' sm:col-span-2'}>Biography<textarea rows={4} className={field} value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})}/></label>
      <label className={label+' sm:col-span-2'}>Practice areas (comma-separated)<input className={field} value={form.specialties} onChange={e=>setForm({...form,specialties:e.target.value})}/></label>
      <label className={label}>Roll number<input className={field} value={form.roll_number} onChange={e=>setForm({...form,roll_number:e.target.value})}/></label>
      <label className={label}>Availability<select className={field} value={form.availability_status} onChange={e=>setForm({...form,availability_status:e.target.value})}><option>In Chambers</option><option>Available</option><option>Limited Availability</option></select></label>
      <div className="sm:col-span-2 rounded-xl border border-[#C5A880]/25 bg-[#111B2A] p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C5A880]/60 bg-[#0B111C] text-2xl font-semibold text-[#C5A880]">
            {photo ? <img src={URL.createObjectURL(photo)} alt="Selected profile preview" className="h-full w-full object-cover"/> : row?.photo_url ? <img src={row.photo_url} alt="Current advocate profile" className="h-full w-full object-cover"/> : (fullName||'A').split(/\\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Upload profile picture</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">Choose a clear professional headshot. JPG, PNG or WebP · maximum 5 MB.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label htmlFor="advocate-public-profile-photo" className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#C5A880] px-3 py-2 text-xs font-semibold text-[#080B11] hover:bg-[#d7bd98]"><Camera size={14}/> {photo?'Choose another picture':'Choose profile picture'}</label>
              <input id="advocate-public-profile-photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/>
              {photo&&<span className="max-w-full truncate text-xs text-[#E4C999]">{photo.name}</span>}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">{row?.photo_url?'Your current picture is shown above.':'No profile picture has been uploaded yet.'} After choosing a picture, click “Save website profile” below to upload it.</p>
      </div>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#C5A880] px-4 py-2.5 text-sm font-semibold text-[#080B11] disabled:opacity-50"><Save size={15}/>{busy?'Saving…':'Save website profile'}</button><span className="text-xs text-slate-400">{row?.profile_review_status==='approved'?'Published profile':'Publication is subject to firm approval'}</span></div>
    </form>
  </section>;
};
