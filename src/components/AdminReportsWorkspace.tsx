import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Download,RefreshCw,BarChart3} from 'lucide-react';
import {requireSupabase} from '../lib/supabase';

type Matter={id:string;reference:string;title:string;status:string;opened_at:string;assigned_advocate_id:string|null};
type Request={id:string;status:string;quoted_price_kes:number|null;assigned_advocate_id:string|null;created_at:string};
type Person={id:string;full_name:string|null;email:string|null};
type Period='30'|'90'|'365'|'all'|'custom';
const money=(n:number)=>'KES '+n.toLocaleString('en-KE',{maximumFractionDigits:2});
const csvCell=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';

export const AdminReportsWorkspace:React.FC=()=>{
 const [matters,setMatters]=useState<Matter[]>([]);
 const [requests,setRequests]=useState<Request[]>([]);
 const [people,setPeople]=useState<Person[]>([]);
 const [period,setPeriod]=useState<Period>('30');
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const c=requireSupabase();
   const [m,r,p]=await Promise.all([
    c.from('matters').select('id,reference,title,status,opened_at,assigned_advocate_id').order('opened_at',{ascending:false}).limit(2000),
    c.from('service_requests').select('id,status,quoted_price_kes,assigned_advocate_id,created_at').order('created_at',{ascending:false}).limit(2000),
    c.from('profiles').select('id,full_name,email').eq('role','advocate').order('full_name').limit(1000)
   ]);
   for(const x of [m,r,p])if(x.error)throw x.error;
   setMatters((m.data||[]) as Matter[]);setRequests((r.data||[]) as Request[]);setPeople((p.data||[]) as Person[]);
  }catch(e){setError(e instanceof Error?e.message:'Unable to load practice reports.');}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const filtered=useMemo(()=>{
  const now=new Date();let start:Date|null=null;let end:Date|null=null;
  if(period==='custom'){if(from)start=new Date(from+'T00:00:00');if(to)end=new Date(to+'T23:59:59');}
  else if(period!=='all'){start=new Date(now);start.setDate(start.getDate()-Number(period));}
  const inside=(value:string)=>{const d=new Date(value);return (!start||d>=start)&&(!end||d<=end);};
  return {matters:matters.filter(x=>inside(x.opened_at)),requests:requests.filter(x=>inside(x.created_at))};
 },[matters,requests,period,from,to]);
 const matterCounts=useMemo(()=>filtered.matters.reduce<Record<string,number>>((a,x)=>{const k=x.status||'unknown';a[k]=(a[k]||0)+1;return a;},{}),[filtered]);
 const requestCounts=useMemo(()=>filtered.requests.reduce<Record<string,number>>((a,x)=>{const k=x.status||'unknown';a[k]=(a[k]||0)+1;return a;},{}),[filtered]);
 const accepted=filtered.requests.filter(x=>['accepted','assigned','in_progress','submitted_for_review','approved','delivered'].includes(x.status));
 const acceptedValue=accepted.reduce((sum,x)=>sum+Number(x.quoted_price_kes||0),0);
 const quoted=filtered.requests.filter(x=>x.status==='quoted');
 const quotedValue=quoted.reduce((sum,x)=>sum+Number(x.quoted_price_kes||0),0);
 const completed=filtered.requests.filter(x=>['approved','delivered'].includes(x.status)).length;
 const advocates=useMemo(()=>people.map(p=>{const jobs=filtered.requests.filter(r=>r.assigned_advocate_id===p.id);return {id:p.id,name:p.full_name||p.email||'Advocate',jobs:jobs.length,active:jobs.filter(j=>['assigned','in_progress','submitted_for_review'].includes(j.status)).length,completed:jobs.filter(j=>['approved','delivered'].includes(j.status)).length};}).filter(x=>x.jobs>0).sort((a,b)=>b.jobs-a.jobs),[people,filtered]);
 const exportCsv=()=>{
  const rows=[['Report','Practice performance'],['Period',period==='custom'?from+' to '+to:period==='all'?'All time':'Last '+period+' days'],[],['Matter status','Count'],...Object.entries(matterCounts),[],['Service request status','Count'],...Object.entries(requestCounts),[],['Financial metric','KES'],['Pending quotations value',quotedValue],['Accepted quotation value (not confirmed payments)',acceptedValue],[],['Advocate','Assigned jobs','Active jobs','Completed jobs'],...advocates.map(a=>[a.name,a.jobs,a.active,a.completed])];
  const blob=new Blob([rows.map(row=>row.map(csvCell).join(',')).join('\\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='petersons-advocates-practice-report.csv';a.click();URL.revokeObjectURL(url);
 };
 const card=(label:string,value:string,detail:string)=><div className="rounded-xl border border-white/10 bg-[#111B2A] p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-semibold text-white">{value}</p><p className="mt-1 text-[11px] text-slate-500">{detail}</p></div>;
 const rows=(data:Record<string,number>)=>Object.entries(data).sort((a,b)=>b[1]-a[1]);
 const bars=(data:Record<string,number>)=><div className="mt-3 space-y-3">{rows(data).length?rows(data).map(([name,count])=><div key={name}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="capitalize text-slate-300">{name.replaceAll('_',' ')}</span><span className="tabular-nums text-white">{count}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#C5A880]" style={{width:(count/Math.max(1,...Object.values(data))*100)+'%'}}/></div></div>):<p className="text-xs text-slate-500">No records in this period.</p>}</div>;
 return <section id="admin-reports" className="scroll-mt-4 space-y-5 rounded-2xl border border-white/10 bg-[#0E1624] p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="flex items-center gap-2 font-semibold text-white"><BarChart3 size={17} className="text-[#C5A880]"/>Practice reports & analytics</h3><p className="mt-1 text-xs text-slate-400">Operational reporting across matters, legal services and advocate workloads.</p></div><div className="flex gap-2"><button type="button" onClick={()=>void load()} disabled={loading} className="rounded-lg border border-white/10 p-2 text-slate-300" aria-label="Refresh reports"><RefreshCw size={14}/></button><button type="button" onClick={exportCsv} disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-[#C5A880] px-3 py-2 text-xs font-semibold text-[#080B11]"><Download size={14}/>Export CSV</button></div></div>
  <div className="flex flex-wrap items-end gap-3"><label className="text-xs text-slate-400">Reporting period<select value={period} onChange={e=>setPeriod(e.target.value as Period)} className="mt-1 block rounded-lg border border-white/10 bg-[#111B2A] px-3 py-2 text-sm text-white"><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option><option value="all">All time</option><option value="custom">Custom dates</option></select></label>{period==='custom'&&<><label className="text-xs text-slate-400">From<input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="mt-1 block rounded-lg border border-white/10 bg-[#111B2A] px-3 py-2 text-sm text-white"/></label><label className="text-xs text-slate-400">To<input type="date" value={to} onChange={e=>setTo(e.target.value)} className="mt-1 block rounded-lg border border-white/10 bg-[#111B2A] px-3 py-2 text-sm text-white"/></label></>}</div>
  {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{card('Matters opened',String(filtered.matters.length),'Within selected period')}{card('Service requests',String(filtered.requests.length),'Within selected period')}{card('Jobs completed',String(completed),'Approved or delivered')}{card('Advocates with assigned jobs',String(advocates.length),'Within selected period')}</div>
  <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-white/10 bg-[#111B2A] p-4"><h4 className="text-sm font-semibold text-white">Matter status</h4>{bars(matterCounts)}</div><div className="rounded-xl border border-white/10 bg-[#111B2A] p-4"><h4 className="text-sm font-semibold text-white">Legal-service request status</h4>{bars(requestCounts)}</div></div>
  <div className="rounded-xl border border-[#C5A880]/20 bg-[#111B2A] p-4"><h4 className="text-sm font-semibold text-white">Service quotation value</h4><p className="mt-1 text-xs text-slate-400">These figures are based on quotations recorded in service requests. They are not proof of payments received.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-slate-400">Outstanding quotations</p><p className="mt-1 text-xl font-semibold text-white">{money(quotedValue)}</p><p className="text-[11px] text-slate-500">{quoted.length} quotation(s) awaiting client response</p></div><div><p className="text-xs text-slate-400">Accepted quotation value</p><p className="mt-1 text-xl font-semibold text-white">{money(acceptedValue)}</p><p className="text-[11px] text-slate-500">{accepted.length} accepted or progressed job(s)</p></div></div></div>
  <div className="rounded-xl border border-white/10 bg-[#111B2A] p-4"><h4 className="text-sm font-semibold text-white">Advocate workload</h4>{advocates.length?<div className="mt-3 overflow-x-auto"><table className="w-full min-w-[500px] text-left text-xs"><thead className="text-slate-500"><tr><th className="pb-2">Advocate</th><th className="pb-2">Assigned</th><th className="pb-2">Active</th><th className="pb-2">Completed</th></tr></thead><tbody>{advocates.map(a=><tr key={a.id} className="border-t border-white/10 text-slate-300"><td className="py-3 pr-3 text-white">{a.name}</td><td>{a.jobs}</td><td>{a.active}</td><td>{a.completed}</td></tr>)}</tbody></table></div>:<p className="mt-3 text-xs text-slate-500">No advocate assignments in this period.</p>}</div>
  {loading&&<p className="text-xs text-slate-500">Refreshing report data…</p>}
 </section>;
};
