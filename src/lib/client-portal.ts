import type {
  ClientMatter,
  MatterChronologyStep,
  MatterDirectMessage,
  MatterDocument,
} from '../data/firmData';
import { requireSupabase } from './supabase';

const formatDate = (value: string | null | undefined) => {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const formatBytes = (value: number | null | undefined) => {
  if (!value || value <= 0) return 'Size unavailable';
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
};

function mapDocument(row: any): MatterDocument {
  const category: MatterDocument['category'] = (['Pleadings', 'Judicial Order', 'Submissions', 'Evidence'] as const).includes(row.category)
    ? row.category as MatterDocument['category']
    : 'Pleadings';
  return {
    id: row.id,
    storagePath: row.storage_path,
    name: row.file_name,
    date: formatDate(row.created_at),
    size: formatBytes(row.size_bytes),
    category,
    ctsHash: '',
    signatory: 'Petersons Advocates',
    summary: row.file_name,
    isSigned: false,
  };
}

export async function loadClientPortalMatters(userId: string): Promise<ClientMatter[]> {
  const client: any = requireSupabase();
  const [{ data: profile, error: profileError }, { data: matters, error: matterError }] = await Promise.all([
    client.from('profiles').select('full_name,email,organization_name').eq('id', userId).single(),
    client.from('matters').select('*').eq('client_id', userId).order('updated_at', { ascending: false }),
  ]);

  if (profileError) throw profileError;
  if (matterError) throw matterError;
  if (!matters?.length) return [];

  const matterIds = matters.map((matter: any) => matter.id);
  const advocateIds = [...new Set(
    matters.map((matter: any) => matter.assigned_advocate_id).filter(Boolean)
  )];

  const [documentsResult, updatesResult, messagesResult, advocatesResult] = await Promise.all([
    client.from('matter_documents').select('*').eq('client_visible', true).in('matter_id', matterIds).order('created_at', { ascending: false }),
    client.from('matter_updates').select('*').eq('visibility', 'client').in('matter_id', matterIds).order('created_at', { ascending: true }),
    client.from('matter_messages').select('*').in('matter_id', matterIds).order('created_at', { ascending: true }),
    advocateIds.length
      ? client.from('advocate_public_profiles').select('owner_uid,name,title,role_title').in('owner_uid', advocateIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  for (const result of [documentsResult, updatesResult, messagesResult, advocatesResult]) {
    if (result.error) throw result.error;
  }

  const docsByMatter = new Map<string, any[]>();
  const updatesByMatter = new Map<string, any[]>();
  const messagesByMatter = new Map<string, any[]>();
  for (const row of documentsResult.data ?? []) {
    docsByMatter.set(row.matter_id, [...(docsByMatter.get(row.matter_id) ?? []), row]);
  }
  for (const row of updatesResult.data ?? []) {
    updatesByMatter.set(row.matter_id, [...(updatesByMatter.get(row.matter_id) ?? []), row]);
  }
  for (const row of messagesResult.data ?? []) {
    messagesByMatter.set(row.matter_id, [...(messagesByMatter.get(row.matter_id) ?? []), row]);
  }

  const advocateByUserId = new Map<string, any>(
    (advocatesResult.data ?? []).map((advocate: any) => [advocate.owner_uid, advocate])
  );

  return matters.map((matter: any): ClientMatter => {
    const matterDocs = (docsByMatter.get(matter.id) ?? []).map(mapDocument);
    const updates = updatesByMatter.get(matter.id) ?? [];
    const messages = messagesByMatter.get(matter.id) ?? [];
    const advocate = matter.assigned_advocate_id
      ? advocateByUserId.get(matter.assigned_advocate_id)
      : null;

    const chronology: MatterChronologyStep[] = updates.map((update: any, index: number) => ({
      stage: update.title,
      date: formatDate(update.created_at),
      status: index === updates.length - 1 ? 'current' : 'completed',
      notes: update.body,
    }));

    const directMessages: MatterDirectMessage[] = messages.map((message: any) => ({
      id: message.id,
      sender: message.sender_id === userId ? (profile.full_name || 'You') : (advocate?.name || 'Petersons Advocates'),
      role: message.sender_id === userId ? 'Client' : 'Chambers',
      timestamp: formatDate(message.created_at),
      content: message.body,
      isOfficial: true,
    }));

    return {
      reference: matter.reference,
      clientEntity: profile.organization_name || profile.full_name || profile.email || 'Client',
      caseTitle: matter.title,
      forum: matter.forum || 'Not recorded',
      ctsNumber: matter.cts_number || '',
      bench: matter.bench || 'Not assigned',
      leadAdvocate: advocate?.name || 'To be assigned',
      currentStage: matter.status.replaceAll('_', ' '),
      nextHearingDate: formatDate(matter.next_hearing_at),
      causeListNo: matter.cause_list_no || '',
      status: matter.status,
      virtualCourtRoom: matter.virtual_court_room || '',
      escrowDeposit: 'Not recorded',
      trustAccount: 'Not recorded',
      aroScale: 'Not recorded',
      financialSummary: {
        totalRetainer: 'Not recorded',
        settledToDate: 'Not recorded',
        heldInEscrow: 'Not recorded',
        statutoryDisbursements: 'Not recorded',
      },
      chronology,
      documents: matterDocs,
      invoices: [],
      directMessages,
      caseCompletionPercentage: undefined,
    };
  });
}

export async function sendClientMatterMessage(matterId: string, senderId: string, body: string) {
  const cleanBody = body.trim();
  if (!cleanBody) throw new Error('Enter a message before sending.');
  const { error } = await requireSupabase()
    .from('matter_messages')
    .insert({ matter_id: matterId, sender_id: senderId, body: cleanBody });
  if (error) throw error;
}

export async function uploadClientMatterDocument(
  matterId: string,
  uploaderId: string,
  file: File
) {
  const client = requireSupabase();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
  const storagePath = `${matterId}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from('legal-documents')
    .upload(storagePath, file, { contentType: file.type || undefined, upsert: false });

  if (uploadError) throw uploadError;

  const { error: recordError } = await client.from('matter_documents').insert({
    matter_id: matterId,
    uploaded_by: uploaderId,
    storage_path: storagePath,
    file_name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    category: 'Pleadings',
    lifecycle_stage: 'Drafting',
    progress_percent: 0,
    urgency: 'medium',
    client_visible: true,
  });

  if (recordError) {
    await client.storage.from('legal-documents').remove([storagePath]);
    throw recordError;
  }
}

export async function getClientMatterDocumentUrl(storagePath: string) {
  const { data, error } = await requireSupabase()
    .storage.from('legal-documents')
    .createSignedUrl(storagePath, 60);
  if (error) throw error;
  return data.signedUrl;
}
