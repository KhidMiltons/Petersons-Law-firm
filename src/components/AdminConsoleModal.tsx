import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, BriefcaseBusiness, CalendarClock, FileText, LogOut,
  Plus, RefreshCw, ShieldCheck, Upload, X
} from 'lucide-react';
import { requireSupabase } from '../lib/supabase';
import { AdminServicesWorkspace } from './AdminServicesWorkspace';
import { AdminReportsWorkspace } from './AdminReportsWorkspace';

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string;
  role: 'client' | 'advocate' | 'admin';
  account_status: string;
  requested_role: 'client' | 'advocate';
  email_verified: boolean;
  phone?: string | null;
  professional_registration_number?: string;
  avatar_path?: string | null;
};

type MatterRow = {
  id: string;
  reference: string;
  title: string;
  description: string;
  status: string;
  forum: string;
  cts_number: string;
  next_hearing_at: string | null;
  opened_at: string;
  client_id: string;
  assigned_advocate_id: string | null;
};

type MatterProposalRow = { id:string; advocate_id:string; client_name:string; client_email:string; client_phone:string; title:string; description:string; forum:string; proposed_reference:string; status:string; admin_note:string; created_at:string; };
type CertificateRow = { id:string; advocate_id:string; certificate_number:string; certificate_year:number; expiry_date:string; storage_path:string; file_name:string; status:string; admin_note:string; created_at:string; };

type UpdateRow = {
  id: string;
  title: string;
  body: string;
  visibility: 'client' | 'firm';
  created_at: string;
};

interface AdminConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const inputClass = 'mt-1 w-full rounded-lg border border-white/10 bg-[#111b2a] px-3 py-2.5 text-sm text-white outline-none focus:border-[#c5a880]/60';
const labelClass = 'block text-xs text-slate-400';

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('servedupon@gmail.com');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [matters, setMatters] = useState<MatterRow[]>([]);
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [matterProposals, setMatterProposals] = useState<MatterProposalRow[]>([]);
  const [certificates, setCertificates] = useState<CertificateRow[]>([]);
  const [managementTab, setManagementTab] = useState<'clients' | 'advocates' | 'admins'>('clients');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedClientPhotoUrl, setSelectedClientPhotoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showMatterForm, setShowMatterForm] = useState(false);
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [showDocumentForm, setShowDocumentForm] = useState(false);

  const [matterForm, setMatterForm] = useState({
    reference: '', title: '', description: '', forum: '', cts_number: '',
    client_id: '', assigned_advocate_id: '', opened_at: new Date().toISOString().slice(0, 10),
    next_hearing_at: '', status: 'open',
  });
  const [updateForm, setUpdateForm] = useState({ title: '', body: '', visibility: 'client' as 'client' | 'firm' });
  const [documentForm, setDocumentForm] = useState({
    file: null as File | null, category: 'Pleadings', client_visible: false,
  });

  const selectedMatter = useMemo(
    () => matters.find((matter) => matter.id === selectedMatterId) || null,
    [matters, selectedMatterId]
  );
  const clients = useMemo(() => profiles.filter((item) => item.role === 'client'), [profiles]);
  const activeClients = useMemo(() => clients.filter((item) => item.account_status === 'active'), [clients]);
  const advocates = useMemo(() => profiles.filter((item) => item.role === 'advocate'), [profiles]);
  const administrators = useMemo(() => profiles.filter((item) => item.role === 'admin' && item.account_status === 'active'), [profiles]);
  const selectedClient = useMemo(() => clients.find((item) => item.id === selectedClientId) || null, [clients, selectedClientId]);
  const selectedClientMatters = useMemo(() => selectedClient ? matters.filter((item) => item.client_id === selectedClient.id) : [], [matters, selectedClient]);

  const loadAdminWorkspace = useCallback(async () => {
    const client = requireSupabase();
    setLoading(true);
    setError('');
    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        setProfile(null);
        setProfiles([]);
        setMatters([]);
        setUpdates([]);
        return;
      }

      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setProfile(null);
        setProfiles([]);
        setMatters([]);
        setUpdates([]);
        return;
      }

      const { data: account, error: profileError } = await client
        .from('profiles')
        .select('id,email,full_name,role,account_status,requested_role,email_verified')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      if (!account || account.role !== 'admin' || account.account_status !== 'active') {
        setProfile(null);
        setProfiles([]);
        setMatters([]);
        setUpdates([]);
        setError('This account is not authorised for the Admin Console. Please use the approved administrator account.');
        return;
      }

      setProfile(account as ProfileRow);
      const [profileResult, matterResult, proposalResult, certificateResult] = await Promise.all([
        client.from('profiles').select('id,email,full_name,role,account_status,requested_role,phone,professional_registration_number,email_verified,avatar_path').order('full_name'),
        client.from('matters').select('id,reference,title,description,status,forum,cts_number,next_hearing_at,opened_at,client_id,assigned_advocate_id').order('updated_at', { ascending: false }),
        client.from('advocate_matter_proposals').select('id,advocate_id,client_name,client_email,client_phone,title,description,forum,proposed_reference,status,admin_note,created_at').order('created_at',{ascending:false}),
        client.from('advocate_practising_certificates').select('id,advocate_id,certificate_number,certificate_year,expiry_date,storage_path,file_name,status,admin_note,created_at').order('expiry_date',{ascending:false}),
      ]);
      if (profileResult.error) throw profileResult.error;
      if (matterResult.error) throw matterResult.error;
      if (proposalResult.error) throw proposalResult.error;
      if (certificateResult.error) throw certificateResult.error;
      setProfiles((profileResult.data || []) as ProfileRow[]);
      setMatters((matterResult.data || []) as MatterRow[]);
      setMatterProposals((proposalResult.data || []) as MatterProposalRow[]);
      setCertificates((certificateResult.data || []) as CertificateRow[]);
      if (matterResult.data?.length && !matterResult.data.some((row: MatterRow) => row.id === selectedMatterId)) {
        setSelectedMatterId(matterResult.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the Admin Console.');
      setProfile(null);
      setProfiles([]);
      setMatters([]);
      setUpdates([]);
    } finally {
      setLoading(false);
    }
  }, [selectedMatterId]);

  const loadUpdates = useCallback(async (matterId: string) => {
    if (!matterId) {
      setUpdates([]);
      return;
    }
    const { data, error: updateError } = await requireSupabase()
      .from('matter_updates')
      .select('id,title,body,visibility,created_at')
      .eq('matter_id', matterId)
      .order('created_at', { ascending: false });
    if (updateError) throw updateError;
    setUpdates((data || []) as UpdateRow[]);
  }, []);

  useEffect(() => {
    if (isOpen) void loadAdminWorkspace();
  }, [isOpen, loadAdminWorkspace]);

  useEffect(() => {
    let active = true;
    const loadClientPhoto = async () => {
      if (!selectedClient?.avatar_path) { setSelectedClientPhotoUrl(''); return; }
      const { data, error: photoError } = await requireSupabase().storage
        .from('client-profile-photos').createSignedUrl(selectedClient.avatar_path, 3600);
      if (active) setSelectedClientPhotoUrl(photoError ? '' : data.signedUrl);
    };
    void loadClientPhoto();
    return () => { active = false; };
  }, [selectedClient?.avatar_path]);

  useEffect(() => {
    if (isOpen && selectedMatterId && profile) {
      void loadUpdates(selectedMatterId).catch((err) => setError(err instanceof Error ? err.message : 'Unable to load matter updates.'));
    }
  }, [isOpen, selectedMatterId, profile, loadUpdates]);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError('');
      setNotice('');
    }
  }, [isOpen]);

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { error: signInError } = await requireSupabase().auth.signInWithPassword({
        email: email.trim().toLowerCase(), password,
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
      const { error: signOutError } = await requireSupabase().auth.signOut();
      if (signOutError) throw signOutError;
      setProfile(null);
      setProfiles([]);
      setMatters([]);
      setUpdates([]);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewApplication = async (applicant: ProfileRow, approve: boolean) => {
    if (!profile || applicant.account_status !== 'pending') return;
    if (approve && !applicant.email_verified) {
      setError('The applicant must verify their email address before approval.');
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const client = requireSupabase();
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Your administrator session has expired. Please sign in again.');
      const { error: reviewError } = await client.from('profiles').update({
        role: approve ? applicant.requested_role : applicant.role,
        account_status: approve ? 'active' : 'suspended',
        application_reviewed_at: new Date().toISOString(),
        application_reviewed_by: user.id,
        application_review_note: approve ? 'Approved by firm administrator.' : 'Application declined by firm administrator.',
      }).eq('id', applicant.id).eq('account_status', 'pending');
      if (reviewError) throw reviewError;
      setNotice(approve
        ? `${applicant.full_name || applicant.email || 'Applicant'} approved as ${applicant.requested_role}.`
        : `Application for ${applicant.full_name || applicant.email || 'applicant'} declined.`);
      await loadAdminWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review this application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccountStatusChange = async (person: ProfileRow) => {
    if (!profile || person.role === 'admin' || person.id === profile.id) return;
    const deactivate = person.account_status === 'active';
    const action = deactivate ? 'deactivate' : 'reactivate';
    const confirmed = window.confirm(
      deactivate
        ? `Deactivate ${person.full_name || person.email || 'this account'}? They will lose portal access and their advocate profile will be hidden. Legal matters, documents and audit history will be retained.`
        : `Reactivate ${person.full_name || person.email || 'this account'}? This restores portal access. The advocate will also be made visible in the public directory.`
    );
    if (!confirmed) return;
    setSubmitting(true); setError(''); setNotice('');
    try {
      const client = requireSupabase();
      const nextStatus = deactivate ? 'suspended' : 'active';
      const { error: statusError } = await client.from('profiles')
        .update({ account_status: nextStatus })
        .eq('id', person.id)
        .eq('role', person.role);
      if (statusError) throw statusError;
      if (person.role === 'advocate') {
        const { error: directoryError } = await client.from('advocate_public_profiles')
          .update({ is_public_directory: !deactivate, profile_review_status: 'approved' })
          .eq('owner_uid', person.id);
        if (directoryError) throw directoryError;
      }
      setNotice(`${person.full_name || person.email || 'Account'} ${deactivate ? 'deactivated' : 'reactivated'}. Legal records have been retained.`);
      await loadAdminWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} this account.`);
    } finally { setSubmitting(false); }
  };

  const handleReviewCertificate = async (certificate: CertificateRow, approve: boolean) => {
    if (!profile || !['pending','rejected'].includes(certificate.status)) return;
    setSubmitting(true); setError(''); setNotice('');
    try {
      const { error: reviewError } = await requireSupabase().from('advocate_practising_certificates').update({
        status: approve ? 'approved' : 'rejected',
        admin_note: approve ? 'Verified and approved by firm administrator.' : 'Please upload a corrected practising certificate.',
        reviewed_by: profile.id, reviewed_at: new Date().toISOString(),
      }).eq('id', certificate.id);
      if (reviewError) throw reviewError;
      setNotice(approve ? 'Practising certificate approved.' : 'Practising certificate returned for correction.');
      await loadAdminWorkspace();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to review certificate.'); }
    finally { setSubmitting(false); }
  };

  const handleReviewMatterProposal = async (proposal: MatterProposalRow, approve: boolean) => {
    if (!profile || proposal.status !== 'pending') return;
    setSubmitting(true); setError(''); setNotice('');
    try {
      const clientAccount = activeClients.find((item) => (item.email || '').toLowerCase() === proposal.client_email.toLowerCase());
      if (approve && !clientAccount) throw new Error('No active client account matches this proposed client email. Ask the advocate to use an existing registered client email or register the client first.');
      if (approve && clientAccount) {
        const reference = proposal.proposed_reference.trim() || 'PA/' + new Date().getFullYear() + '/' + Date.now().toString().slice(-6);
        const { error: createError } = await requireSupabase().from('matters').insert({
          reference, title: proposal.title, description: proposal.description, forum: proposal.forum,
          client_id: clientAccount.id, assigned_advocate_id: proposal.advocate_id, status: 'open', created_by: profile.id,
        });
        if (createError) throw createError;
      }
      const { error: reviewError } = await requireSupabase().from('advocate_matter_proposals').update({
        status: approve ? 'approved' : 'rejected',
        admin_note: approve ? 'Approved and added to the firm matter register.' : 'Proposal declined by firm administrator.',
        reviewed_by: profile.id, reviewed_at: new Date().toISOString(),
      }).eq('id', proposal.id).eq('status','pending');
      if (reviewError) throw reviewError;
      setNotice(approve ? 'Matter proposal approved and added to the register.' : 'Matter proposal declined.');
      await loadAdminWorkspace();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to review matter proposal.'); }
    finally { setSubmitting(false); }
  };

  const handleOpenCertificate = async (certificate: CertificateRow) => {
    try {
      const { data, error: signedError } = await requireSupabase().storage.from('advocate-certificates').createSignedUrl(certificate.storage_path, 60);
      if (signedError) throw signedError;
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to open certificate.'); }
  };

  const handleCreateMatter = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!matterForm.client_id) {
      setError('Select an existing client account before creating the matter.');
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const client = requireSupabase();
      const { data: { user } } = await client.auth.getUser();
      if (!user) throw new Error('Your administrator session has expired. Please sign in again.');
      const payload = {
        reference: matterForm.reference.trim(),
        title: matterForm.title.trim(),
        description: matterForm.description.trim(),
        forum: matterForm.forum.trim(),
        cts_number: matterForm.cts_number.trim(),
        client_id: matterForm.client_id,
        assigned_advocate_id: matterForm.assigned_advocate_id || null,
        opened_at: matterForm.opened_at,
        next_hearing_at: matterForm.next_hearing_at ? new Date(matterForm.next_hearing_at).toISOString() : null,
        status: matterForm.status,
        created_by: user.id,
      };
      if (!payload.reference || !payload.title) throw new Error('Enter both a matter reference and matter title.');
      const { data, error: insertError } = await client.from('matters').insert(payload).select('id').single();
      if (insertError) throw insertError;
      setMatterForm({
        reference: '', title: '', description: '', forum: '', cts_number: '',
        client_id: '', assigned_advocate_id: '', opened_at: new Date().toISOString().slice(0, 10),
        next_hearing_at: '', status: 'open',
      });
      setShowMatterForm(false);
      setNotice('Matter created successfully.');
      await loadAdminWorkspace();
      if (data?.id) setSelectedMatterId(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create matter.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatter || !profile) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { error: insertError } = await requireSupabase().from('matter_updates').insert({
        matter_id: selectedMatter.id,
        author_id: profile.id,
        title: updateForm.title.trim(),
        body: updateForm.body.trim(),
        visibility: updateForm.visibility,
      });
      if (insertError) throw insertError;
      setUpdateForm({ title: '', body: '', visibility: 'client' });
      setShowUpdateForm(false);
      setNotice(updateForm.visibility === 'client'
        ? 'Update published to the matter timeline and client portal.'
        : 'Internal firm note saved. It is not visible to the client.');
      await loadUpdates(selectedMatter.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish the matter update.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMatterChange = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatter) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { error: updateError } = await requireSupabase().from('matters').update({
        status: selectedMatter.status,
        forum: selectedMatter.forum,
        cts_number: selectedMatter.cts_number,
        assigned_advocate_id: selectedMatter.assigned_advocate_id || null,
        next_hearing_at: selectedMatter.next_hearing_at || null,
      }).eq('id', selectedMatter.id);
      if (updateError) throw updateError;
      setNotice('Matter details saved.');
      await loadAdminWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save matter details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDocument = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatter || !profile || !documentForm.file) {
      setError('Choose a file before uploading.');
      return;
    }
    const file = documentForm.file;
    if (file.size > 50 * 1024 * 1024) {
      setError('The file is larger than the current 50 MB limit.');
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
    const storagePath = `${selectedMatter.id}/${crypto.randomUUID()}-${safeName}`;
    try {
      const client = requireSupabase();
      const { error: uploadError } = await client.storage.from('legal-documents')
        .upload(storagePath, file, { contentType: file.type || undefined, upsert: false });
      if (uploadError) throw uploadError;
      const { error: recordError } = await client.from('matter_documents').insert({
        matter_id: selectedMatter.id,
        uploaded_by: profile.id,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
        category: documentForm.category,
        lifecycle_stage: 'Drafting',
        progress_percent: 0,
        urgency: 'medium',
        client_visible: documentForm.client_visible,
      });
      if (recordError) {
        await client.storage.from('legal-documents').remove([storagePath]);
        throw recordError;
      }
      setDocumentForm({ file: null, category: 'Pleadings', client_visible: false });
      setShowDocumentForm(false);
      setNotice(documentForm.client_visible
        ? 'Document uploaded and made available in the client portal.'
        : 'Document uploaded securely for firm use only.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload the document.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6">
      <section className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b111c] text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#101827] px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c5a880]/10 text-[#c5a880]"><span className="text-xl" aria-hidden="true">🛡️</span></div>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-semibold tracking-wide">🛡️ Petersons Advocates · Admin Console</h2>
              <p className="text-xs text-slate-400">{profile ? `Signed in as ${profile.email || email}` : 'Authorised firm administration'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {profile && <button type="button" onClick={handleSignOut} disabled={submitting} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"><LogOut size={14} /> Sign out</button>}
            <button type="button" onClick={onClose} aria-label="Close Admin Console" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"><X size={19} /></button>
          </div>
        </header>

        <div className="overflow-y-auto p-5 sm:p-7">
          {error && <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl bg-rose-500/10 p-4 text-sm text-rose-200"><AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
          {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</div>}
          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-400"><RefreshCw size={18} className="animate-spin" /> Verifying administrator access…</div>
          ) : profile ? (
            <div className="flex flex-col gap-5 lg:flex-row">
              <aside className="h-fit rounded-2xl border border-[#c5a880]/20 bg-[#101827] p-3 lg:sticky lg:top-2 lg:w-56 lg:shrink-0">
                <div className="mb-3 px-3 py-2"><p className="text-sm font-semibold text-white">🛡️ Admin dashboard</p><p className="mt-1 text-[11px] text-slate-500">Firm control centre</p></div>
                <nav aria-label="Admin dashboard sections" className="flex gap-2 overflow-x-auto lg:flex-col">
                  <a href="#admin-overview" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">📊 Overview</a>
                  <a href="#admin-applications" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">📝 Applications</a>
                  <button type="button" onClick={()=>{setManagementTab('clients');document.getElementById('admin-people')?.scrollIntoView({behavior:'smooth',block:'start'});}} className={'whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-xs transition '+(managementTab==='clients'?'bg-[#c5a880]/15 text-[#e4c999]':'text-slate-300 hover:bg-[#c5a880]/10 hover:text-[#e4c999]')}>👥 Clients</button>
                  <button type="button" onClick={()=>{setManagementTab('advocates');document.getElementById('admin-people')?.scrollIntoView({behavior:'smooth',block:'start'});}} className={'whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-xs transition '+(managementTab==='advocates'?'bg-[#c5a880]/15 text-[#e4c999]':'text-slate-300 hover:bg-[#c5a880]/10 hover:text-[#e4c999]')}>⚖️ Advocates</button>
                  <a href="#admin-matters" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">⚖️ Matters</a>
                  <a href="#admin-services" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">💼 Legal services</a>
                  <a href="#admin-reports" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">📈 Reports & analytics</a>
                  <a href="#admin-activity" className="whitespace-nowrap rounded-lg px-3 py-2.5 text-xs text-slate-300 transition hover:bg-[#c5a880]/10 hover:text-[#e4c999]">🔔 Activity</a>
                </nav>
              </aside>
              <div className="min-w-0 flex-1">
            <div className="space-y-6">
              <section id="admin-applications" className="scroll-mt-4 rounded-xl border border-[#c5a880]/25 bg-white/[0.035] p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-medium">Account applications</h3>
                    <p className="mt-1 text-xs text-slate-400">Review new client and advocate registrations before granting portal access.</p>
                  </div>
                  <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">{profiles.filter((item) => item.account_status === 'pending').length} pending</span>
                </div>
                {profiles.filter((item) => item.account_status === 'pending').length ? (
                  <div className="space-y-3">
                    {profiles.filter((item) => item.account_status === 'pending').map((applicant) => (
                      <div key={applicant.id} className="flex flex-col gap-3 rounded-lg border border-white/10 bg-black/10 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-medium text-white">{applicant.full_name || 'Name not provided'}</p>
                          <p className="break-all text-xs text-slate-400">{applicant.email || 'No email'} · {applicant.requested_role === 'advocate' ? 'Advocate applicant' : 'Client applicant'}</p>
                          {applicant.phone && <p className="mt-1 text-xs text-slate-500">Phone: {applicant.phone}</p>}
                          <p className={`mt-1 text-xs ${applicant.email_verified ? 'text-emerald-300' : 'text-amber-200'}`}>{applicant.email_verified ? 'Email verified' : 'Email verification pending — approval disabled'}</p>
                          {applicant.requested_role === 'advocate' && applicant.professional_registration_number && <p className="mt-1 text-xs text-slate-500">LSK / practising certificate: {applicant.professional_registration_number}</p>}
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button type="button" disabled={submitting || !applicant.email_verified} onClick={() => void handleReviewApplication(applicant, true)} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827] disabled:opacity-50">Approve</button>
                          <button type="button" disabled={submitting} onClick={() => void handleReviewApplication(applicant, false)} className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs text-rose-200 disabled:opacity-50">Decline</button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="rounded-lg bg-black/10 px-4 py-5 text-sm text-slate-400">There are no pending account applications.</p>}
              </section>

              <section id="admin-people" className="scroll-mt-4 rounded-xl border border-white/10 bg-[#0E1624] p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div><h3 className="font-semibold text-white">{managementTab==='clients'?'Client management':managementTab==='advocates'?'Advocate management':'Administrator accounts'}</h3><p className="mt-1 text-xs text-slate-500">Manage each account group independently. Client matters and advocate professional records remain separate.</p></div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setManagementTab('clients')} className={'rounded-lg px-3 py-2 text-xs font-semibold ' + (managementTab === 'clients' ? 'bg-[#c5a880] text-[#111827]' : 'border border-white/10 text-slate-300')}>👥 Clients ({clients.length})</button>
                    <button type="button" onClick={() => setManagementTab('advocates')} className={'rounded-lg px-3 py-2 text-xs font-semibold ' + (managementTab === 'advocates' ? 'bg-[#c5a880] text-[#111827]' : 'border border-white/10 text-slate-300')}>⚖️ Advocates ({advocates.length})</button>
                    <button type="button" onClick={() => setManagementTab('admins')} className={'rounded-lg px-3 py-2 text-xs font-semibold ' + (managementTab === 'admins' ? 'bg-[#c5a880] text-[#111827]' : 'border border-white/10 text-slate-300')}>🛡️ Admins ({administrators.length})</button>
                  </div>
                </div>
                {managementTab === 'clients' ? (
                  <div id="admin-clients" className="scroll-mt-4 space-y-2">
                    {clients.length ? clients.map((person) => <div key={person.id} className={'flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 '+(selectedClientId===person.id?'bg-[#1b2a3d] ring-1 ring-[#c5a880]/50':'bg-[#111B2A]')}><div className="min-w-0"><button type="button" onClick={()=>{setSelectedClientId(person.id);setSelectedMatterId(matters.find(item=>item.client_id===person.id)?.id||'');}} className="text-left text-sm font-medium text-[#E8EDF5] hover:text-[#e4c999]">{person.full_name || 'Client'} <span className="ml-1 text-[10px] text-[#c5a880]">View profile ↗</span></button><p className="text-xs text-slate-500">{person.email || 'No email'}{person.phone ? ' · ' + person.phone : ''}</p><p className={'mt-1 text-xs '+(person.account_status==='active'?'text-emerald-300':person.account_status==='suspended'?'text-rose-300':'text-amber-200')}>{person.account_status==='active'?'Active client':person.account_status==='suspended'?'Deactivated':'Pending approval'}</p></div><div className="flex items-center gap-2">{person.account_status==='active'||person.account_status==='suspended'?<button type="button" disabled={submitting} onClick={()=>void handleAccountStatusChange(person)} className={'rounded-lg border px-3 py-2 text-xs disabled:opacity-50 '+(person.account_status==='active'?'border-rose-400/30 text-rose-200':'border-emerald-400/30 text-emerald-200')}>{person.account_status==='active'?'Deactivate':'Reactivate'}</button>:null}</div></div>) : <p className="py-5 text-sm text-slate-500">No client accounts found.</p>}
                    {selectedClient && <div className="mt-4 rounded-xl border border-[#c5a880]/30 bg-[#0c1421] p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3">{selectedClientPhotoUrl?<img src={selectedClientPhotoUrl} alt="Client profile" className="h-16 w-16 rounded-full border border-[#c5a880]/50 object-cover"/>:<div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#c5a880]/40 bg-[#111B2A] text-lg font-semibold text-[#c5a880]">{(selectedClient.full_name||'C').split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div>}<div><p className="text-[10px] uppercase tracking-[0.18em] text-[#c5a880]">Client profile</p><h4 className="mt-1 font-serif text-xl text-white">{selectedClient.full_name || 'Client'}</h4><p className="mt-1 text-xs text-slate-400">{selectedClient.email || 'No email on record'}</p><p className="mt-1 text-xs text-slate-400">{selectedClient.phone || 'No phone number on record'}</p><p className="mt-2 text-xs capitalize text-slate-300">Account: {selectedClient.account_status.replaceAll('_',' ')}</p></div></div><button type="button" onClick={()=>setSelectedClientId('')} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">Close profile</button></div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><div><h5 className="text-sm font-semibold text-white">Client matters and work</h5><p className="mt-1 text-xs text-slate-500">{selectedClientMatters.length} matter(s) linked to this client account.</p></div><button type="button" disabled={selectedClient.account_status!=='active'} onClick={()=>{setMatterForm(current=>({...current,client_id:selectedClient.id}));setShowMatterForm(true);document.getElementById('admin-matters')?.scrollIntoView({behavior:'smooth',block:'start'});}} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827] disabled:opacity-50">＋ Create matter for client</button></div>
                      {selectedClientMatters.length ? <div className="mt-3 space-y-2">{selectedClientMatters.map(matter=><button key={matter.id} type="button" onClick={()=>{setSelectedMatterId(matter.id);document.getElementById('admin-matters')?.scrollIntoView({behavior:'smooth',block:'start'});}} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111B2A] p-3 text-left hover:border-[#c5a880]/50"><span><span className="block text-xs font-semibold text-[#d6bd98]">{matter.reference}</span><span className="mt-1 block text-sm text-white">{matter.title}</span></span><span className="text-xs capitalize text-slate-400">{matter.status.replaceAll('_',' ')} · Manage ↗</span></button>)}</div> : <p className="mt-3 rounded-lg border border-dashed border-white/15 p-4 text-xs text-slate-400">No matters are linked to this client yet. Create a matter above to begin managing their legal work.</p>}
                    </div>}
                  </div>
                ) : managementTab === 'advocates' ? (
                  <div id="admin-advocates" className="scroll-mt-4 space-y-5">
                    <div className="space-y-2">
                      {advocates.length ? advocates.map((person) => {
                        const cert = certificates.find((item) => item.advocate_id === person.id && item.status === 'approved');
                        const days = cert ? Math.ceil((new Date(cert.expiry_date + 'T23:59:59').getTime() - Date.now()) / 86400000) : null;
                        return <div key={person.id} className="rounded-lg bg-[#111B2A] px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-medium text-[#E8EDF5]">{person.full_name || 'Advocate'}</p><p className="text-xs text-slate-500">{person.email || 'No email'}{person.phone ? ' · ' + person.phone : ''}</p><p className="mt-1 text-xs text-slate-500">LSK / registration: {person.professional_registration_number || 'Not recorded'}</p><p className={'mt-1 text-xs '+(person.account_status==='active'?'text-emerald-300':person.account_status==='suspended'?'text-rose-300':'text-amber-200')}>{person.account_status==='active'?'Active advocate':person.account_status==='suspended'?'Deactivated':'Pending approval'}</p></div><div className="flex flex-wrap items-center gap-2"><span className={'text-xs ' + (!cert ? 'text-amber-700' : days !== null && days <= 60 ? 'text-amber-700' : 'text-emerald-300')}>{!cert ? 'Certificate not approved' : days !== null && days <= 60 ? 'Renewal due' : 'Certificate approved'}</span>{person.account_status==='active'||person.account_status==='suspended'?<button type="button" disabled={submitting} onClick={()=>void handleAccountStatusChange(person)} className={'rounded-lg border px-3 py-2 text-xs disabled:opacity-50 '+(person.account_status==='active'?'border-rose-400/30 text-rose-200':'border-emerald-400/30 text-emerald-200')}>{person.account_status==='active'?'Deactivate':'Reactivate'}</button>:null}</div></div>{cert && <p className="mt-2 text-xs text-slate-500">Certificate {cert.certificate_year} · expires {new Date(cert.expiry_date + 'T00:00:00').toLocaleDateString('en-KE')}</p>}</div>;
                      }) : <p className="py-5 text-sm text-slate-500">No advocate accounts found.</p>}
                    </div>
                    <div className="border-t border-white/10 pt-4"><h4 className="mb-3 font-medium text-white">Practising certificate approvals</h4>
                      {certificates.filter((item) => item.status === 'pending' || item.status === 'rejected').length ? certificates.filter((item) => item.status === 'pending' || item.status === 'rejected').map((certificate) => {
                        const advocate = profiles.find((item) => item.id === certificate.advocate_id);
                        return <div key={certificate.id} className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 p-3"><div><p className="text-sm font-medium text-[#E8EDF5]">{advocate?.full_name || 'Advocate'} · {certificate.file_name}</p><p className="text-xs text-slate-500">Certificate {certificate.certificate_number} · Year {certificate.certificate_year} · Expires {new Date(certificate.expiry_date + 'T00:00:00').toLocaleDateString('en-KE')}</p><p className="mt-1 text-xs capitalize text-amber-700">{certificate.status}</p></div><div className="flex gap-2"><button type="button" onClick={() => void handleOpenCertificate(certificate)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">View</button><button type="button" disabled={submitting} onClick={() => void handleReviewCertificate(certificate,true)} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827] disabled:opacity-50">Approve</button><button type="button" disabled={submitting} onClick={() => void handleReviewCertificate(certificate,false)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs text-rose-700 disabled:opacity-50">Return</button></div></div>;
                      }) : <p className="text-sm text-slate-500">No practising certificates are awaiting review.</p>}
                    </div>
                    <div className="border-t border-white/10 pt-4"><h4 className="mb-3 font-medium text-white">Proposed matters awaiting approval</h4>
                      {matterProposals.filter((item) => item.status === 'pending').length ? matterProposals.filter((item) => item.status === 'pending').map((proposal) => {
                        const advocate = profiles.find((item) => item.id === proposal.advocate_id);
                        const matchedClient = activeClients.find((item) => (item.email || '').toLowerCase() === proposal.client_email.toLowerCase());
                        return <div key={proposal.id} className="mb-3 rounded-lg border border-white/10 p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-[#E8EDF5]">{proposal.title}</p><p className="text-xs text-slate-500">Submitted by {advocate?.full_name || 'Advocate'} · {new Date(proposal.created_at).toLocaleDateString('en-KE')}</p><p className="mt-2 text-xs text-slate-300">Client: {proposal.client_name} · {proposal.client_email}</p><p className={'mt-1 text-xs ' + (matchedClient ? 'text-emerald-300' : 'text-amber-700')}>{matchedClient ? 'Matching active client account found' : 'No matching active client account — approval unavailable'}</p>{proposal.description && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-500">{proposal.description}</p>}</div><div className="flex gap-2"><button type="button" disabled={submitting || !matchedClient} onClick={() => void handleReviewMatterProposal(proposal,true)} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827] disabled:opacity-50">Approve &amp; add</button><button type="button" disabled={submitting} onClick={() => void handleReviewMatterProposal(proposal,false)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs text-rose-700 disabled:opacity-50">Decline</button></div></div></div>;
                      }) : <p className="text-sm text-slate-500">No proposed matters are awaiting approval.</p>}
                    </div>
                  </div>
                ) : (
                  <div id="admin-admins" className="space-y-3">
                    <div className="rounded-lg border border-[#c5a880]/20 bg-[#111B2A] p-4">
                      <h4 className="font-medium text-white">🛡️ Administrator accounts</h4>
                      <p className="mt-1 text-xs leading-5 text-slate-400">This section is separate from client and advocate accounts. Administrator access is restricted and is not granted through public registration.</p>
                    </div>
                    {administrators.length ? administrators.map((person) => (
                      <div key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#111B2A] px-4 py-3">
                        <div><p className="text-sm font-medium text-[#E8EDF5]">{person.full_name || 'Administrator'}</p><p className="text-xs text-slate-500">{person.email || 'No email'}{person.phone ? ' · ' + person.phone : ''}</p></div>
                        <span className="text-xs text-emerald-300">Active administrator</span>
                      </div>
                    )) : <p className="py-5 text-sm text-slate-500">No active administrator accounts found.</p>}
                  </div>
                )}
              </section>

              <section id="admin-overview" className="scroll-mt-4 space-y-4">
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c5a880]">Firm administration</p><h3 className="mt-1 font-serif text-2xl text-white">Workspace overview</h3><p className="mt-1 text-sm text-slate-400">A clear view of firm activity, client accounts and advocate capacity.</p></div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Total matters</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{matters.length}</p></div>
                  <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Open matters</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{matters.filter((matter) => !['closed', 'archived'].includes(matter.status)).length}</p></div>
                  <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Active clients</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{activeClients.length}</p></div>
                  <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Active advocates</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{advocates.filter((item) => item.account_status === 'active').length}</p></div>
                  <div className="rounded-xl border border-white/10 bg-[#0E1624] p-5"><p className="text-xs uppercase tracking-widest text-slate-400">Pending approvals</p><p className="mt-2 text-3xl font-semibold text-[#d6bd98]">{profiles.filter((item) => item.account_status === 'pending').length}</p></div>
                </div>
              </section>

              <div id="admin-matters" className="scroll-mt-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 font-medium"><BriefcaseBusiness size={17} className="text-[#c5a880]" /> Matter management</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void loadAdminWorkspace()} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"><RefreshCw size={14} /> Refresh</button>
                  <button type="button" onClick={() => setShowMatterForm((value) => !value)} className="inline-flex items-center gap-2 rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#d7bd98]"><Plus size={14} /> New matter</button>
                </div>
              </div>

              {showMatterForm && (
                <form onSubmit={handleCreateMatter} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-4 sm:grid-cols-2">
                  <h4 className="font-medium sm:col-span-2">Register a client matter</h4>
                  <label className={labelClass}>Matter reference<input required value={matterForm.reference} onChange={(e) => setMatterForm({ ...matterForm, reference: e.target.value })} className={inputClass} placeholder="e.g. PA/2026/001" /></label>
                  <label className={labelClass}>Matter title<input required value={matterForm.title} onChange={(e) => setMatterForm({ ...matterForm, title: e.target.value })} className={inputClass} placeholder="Matter name" /></label>
                  <label className={labelClass}>Client account<select required value={matterForm.client_id} onChange={(e) => setMatterForm({ ...matterForm, client_id: e.target.value })} className={inputClass}><option value="">Select an active client</option>{clients.map((item) => <option key={item.id} value={item.id}>{item.full_name || item.email || item.id}</option>)}</select></label>
                  <label className={labelClass}>Assign advocate<select value={matterForm.assigned_advocate_id} onChange={(e) => setMatterForm({ ...matterForm, assigned_advocate_id: e.target.value })} className={inputClass}><option value="">Unassigned</option>{advocates.map((item) => <option key={item.id} value={item.id}>{item.full_name || item.email}</option>)}</select></label>
                  <label className={labelClass}>Court / forum<input value={matterForm.forum} onChange={(e) => setMatterForm({ ...matterForm, forum: e.target.value })} className={inputClass} /></label>
                  <label className={labelClass}>CTS number<input value={matterForm.cts_number} onChange={(e) => setMatterForm({ ...matterForm, cts_number: e.target.value })} className={inputClass} /></label>
                  <label className={labelClass}>Date opened<input type="date" required value={matterForm.opened_at} onChange={(e) => setMatterForm({ ...matterForm, opened_at: e.target.value })} className={inputClass} /></label>
                  <label className={labelClass}>Next hearing<input type="datetime-local" value={matterForm.next_hearing_at} onChange={(e) => setMatterForm({ ...matterForm, next_hearing_at: e.target.value })} className={inputClass} /></label>
                  <label className={labelClass}>Status<select value={matterForm.status} onChange={(e) => setMatterForm({ ...matterForm, status: e.target.value })} className={inputClass}><option value="open">Open</option><option value="in_progress">In progress</option><option value="awaiting_client">Awaiting client</option><option value="in_court">In court</option><option value="closed">Closed</option></select></label>
                  <label className={labelClass}>Matter description<textarea value={matterForm.description} onChange={(e) => setMatterForm({ ...matterForm, description: e.target.value })} className={inputClass} rows={2} /></label>
                  <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={submitting} className="rounded-lg bg-[#c5a880] px-4 py-2.5 text-sm font-semibold text-[#111827] disabled:opacity-50">{submitting ? 'Saving…' : 'Create matter'}</button><button type="button" onClick={() => setShowMatterForm(false)} className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300">Cancel</button></div>
                </form>
              )}

              <div id="admin-services" className="scroll-mt-4"><AdminServicesWorkspace adminId={profile.id}/></div>
              <div id="admin-reports" className="scroll-mt-4"><AdminReportsWorkspace /></div>

              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-xl bg-white/[0.035]">
                    <div className="border-b border-white/10 px-5 py-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-medium">Matter register{selectedClient ? ` · ${selectedClient.full_name || selectedClient.email || 'Selected client'}` : ''}</h4>{selectedClientId && <button type="button" onClick={()=>setSelectedClientId('')} className="text-xs text-[#d6bd98] hover:underline">Show all matters</button>}</div></div>
                    {(selectedClientId ? selectedClientMatters : matters).length ? <div className="max-h-80 overflow-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="sticky top-0 bg-[#151d2a] text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Matter</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Next hearing</th></tr></thead><tbody>{(selectedClientId ? selectedClientMatters : matters).map((matter) => <tr key={matter.id} onClick={() => setSelectedMatterId(matter.id)} className={`cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.04] ${selectedMatterId === matter.id ? 'bg-white/[0.06]' : ''}`}><td className="px-4 py-3 font-medium text-[#d6bd98]">{matter.reference}</td><td className="px-4 py-3 text-slate-200">{matter.title}</td><td className="px-4 py-3 text-slate-300">{matter.status.replaceAll('_', ' ')}</td><td className="px-4 py-3 text-slate-400">{matter.next_hearing_at ? new Date(matter.next_hearing_at).toLocaleString('en-KE') : '—'}</td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-sm text-slate-400">{selectedClientId ? 'This client has no matters yet.' : 'No matters have been added to the register yet.'}</p>}
                  </div>

                  {selectedMatter && (
                    <form onSubmit={handleMatterChange} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.035] p-4">
                      <h4 className="font-medium">Matter details · {selectedMatter.reference}</h4>
                      <label className={labelClass}>Status<select value={selectedMatter.status} onChange={(e) => setMatters((rows) => rows.map((row) => row.id === selectedMatter.id ? { ...row, status: e.target.value } : row))} className={inputClass}><option value="open">Open</option><option value="in_progress">In progress</option><option value="awaiting_client">Awaiting client</option><option value="in_court">In court</option><option value="closed">Closed</option><option value="archived">Archived</option></select></label>
                      <label className={labelClass}>Assigned advocate<select value={selectedMatter.assigned_advocate_id || ''} onChange={(e) => setMatters((rows) => rows.map((row) => row.id === selectedMatter.id ? { ...row, assigned_advocate_id: e.target.value || null } : row))} className={inputClass}><option value="">Unassigned</option>{advocates.map((item) => <option key={item.id} value={item.id}>{item.full_name || item.email}</option>)}</select></label>
                      <label className={labelClass}>Court / forum<input value={selectedMatter.forum || ''} onChange={(e) => setMatters((rows) => rows.map((row) => row.id === selectedMatter.id ? { ...row, forum: e.target.value } : row))} className={inputClass} /></label>
                      <label className={labelClass}>CTS number<input value={selectedMatter.cts_number || ''} onChange={(e) => setMatters((rows) => rows.map((row) => row.id === selectedMatter.id ? { ...row, cts_number: e.target.value } : row))} className={inputClass} /></label>
                      <label className={labelClass}>Next hearing date/time<input type="datetime-local" value={selectedMatter.next_hearing_at ? new Date(selectedMatter.next_hearing_at).toISOString().slice(0, 16) : ''} onChange={(e) => setMatters((rows) => rows.map((row) => row.id === selectedMatter.id ? { ...row, next_hearing_at: e.target.value ? new Date(e.target.value).toISOString() : null } : row))} className={inputClass} /></label>
                      <button disabled={submitting} className="rounded-lg border border-[#c5a880]/40 px-4 py-2.5 text-sm text-[#e0c59d] disabled:opacity-50">Save matter details</button>
                    </form>
                  )}
                </div>

                <div className="space-y-4">
                  {selectedMatter ? (
                    <>
                      <div className="rounded-xl bg-white/[0.035] p-4">
                        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="font-medium">Case updates</h4><button type="button" onClick={() => setShowUpdateForm((value) => !value)} className="inline-flex items-center gap-1 rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827]"><Plus size={13} /> Add update</button></div>
                        {showUpdateForm && <form onSubmit={handlePostUpdate} className="mb-4 space-y-3 rounded-lg border border-white/10 p-3"><label className={labelClass}>Update heading<input required value={updateForm.title} onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })} className={inputClass} /></label><label className={labelClass}>Update details<textarea required rows={4} value={updateForm.body} onChange={(e) => setUpdateForm({ ...updateForm, body: e.target.value })} className={inputClass} /></label><label className={labelClass}>Visibility<select value={updateForm.visibility} onChange={(e) => setUpdateForm({ ...updateForm, visibility: e.target.value as 'client' | 'firm' })} className={inputClass}><option value="client">Publish to client portal</option><option value="firm">Internal firm note only</option></select></label><div className="flex gap-2"><button disabled={submitting} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827]">{submitting ? 'Publishing…' : 'Publish update'}</button><button type="button" onClick={() => setShowUpdateForm(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Cancel</button></div></form>}
                        <div className="max-h-64 space-y-3 overflow-y-auto">{updates.length ? updates.map((update) => <article key={update.id} className="border-l-2 border-[#c5a880]/50 pl-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-slate-200">{update.title}</p><span className="text-[10px] uppercase tracking-wider text-slate-500">{update.visibility === 'client' ? 'Client visible' : 'Firm only'}</span></div><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-400">{update.body}</p><p className="mt-1 text-[10px] text-slate-300">{new Date(update.created_at).toLocaleString('en-KE')}</p></article>) : <p className="text-xs text-slate-500">No updates have been published for this matter.</p>}</div>
                      </div>

                      <div className="rounded-xl bg-white/[0.035] p-4">
                        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="font-medium">Matter documents</h4><button type="button" onClick={() => setShowDocumentForm((value) => !value)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"><Upload size={13} /> Upload</button></div>
                        {showDocumentForm && <form onSubmit={handleUploadDocument} className="space-y-3 rounded-lg border border-white/10 p-3"><label className={labelClass}>Choose document<input required type="file" onChange={(e) => setDocumentForm({ ...documentForm, file: e.target.files?.[0] || null })} className="mt-2 block w-full text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" /></label><label className={labelClass}>Category<select value={documentForm.category} onChange={(e) => setDocumentForm({ ...documentForm, category: e.target.value })} className={inputClass}><option>Pleadings</option><option>Judicial Order</option><option>Submissions</option><option>Evidence</option><option>Correspondence</option></select></label><label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={documentForm.client_visible} onChange={(e) => setDocumentForm({ ...documentForm, client_visible: e.target.checked })} /> Make this document available to the client</label><p className="text-[10px] text-slate-500">Private storage · Maximum file size 50 MB. Client access is controlled by matter permissions and this visibility setting.</p><div className="flex gap-2"><button disabled={submitting} className="rounded-lg bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#111827]">{submitting ? 'Uploading…' : 'Upload document'}</button><button type="button" onClick={() => setShowDocumentForm(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Cancel</button></div></form>}
                        <p className="text-xs text-slate-500">Documents are stored in the private legal-documents bucket. Only authorised matter participants can retrieve permitted files.</p>
                      </div>
                      <div className="rounded-xl border border-white/10 p-4"><div className="flex items-center gap-2 text-sm text-slate-300"><CalendarClock size={16} className="text-[#c5a880]" /> Client and advocate views refresh from this matter record.</div><p className="mt-2 text-xs text-slate-500">Email alerts are not enabled yet; they require a verified sending address and a server-side email provider configuration.</p></div>
                    </>
                  ) : <div className="rounded-xl bg-white/[0.035] p-6 text-sm text-slate-500">Select a matter to manage its updates and documents.</div>}
                </div>
              </div>

            </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-md py-8">
              <div className="mb-6 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c5a880]/10 text-[#c5a880]"><ShieldCheck size={25} /></div><h3 className="font-serif text-2xl">Administrator sign in</h3><p className="mt-2 text-sm text-slate-400">Access is limited to the approved firm administrator.</p></div>
              <form onSubmit={handleSignIn} className="space-y-4">
                <label className="block text-xs text-slate-400">Administrator email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></label>
                <label className="block text-xs text-slate-400">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} /></label>
                <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#c5a880] px-4 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#d7bd98] disabled:opacity-50">{submitting ? 'Verifying…' : 'Sign in to Admin Console'}</button>
              </form>
              <p className="mt-5 text-center text-xs text-slate-500">Approved account: servedupon@gmail.com</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
