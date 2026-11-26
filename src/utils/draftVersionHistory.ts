export type TrackedDocumentType = 'legal-memo' | 'draft' | 'gemini-memo';

export interface DocumentVersionSnapshot {
  versionId: string;
  versionNumber: number;
  title: string;
  content: string;
  author: string;
  changeSummary: string;
  timestamp: string;
  revertedFromVersion?: number;
}

export interface TrackedDraftDocument {
  id: string;
  matterReference?: string;
  docType: TrackedDocumentType;
  currentTitle: string;
  currentContent: string;
  updatedAt: string;
  versions: DocumentVersionSnapshot[];
}

export const VERSION_HISTORY_STORAGE_KEY = 'paa_vault_version_history_v1';
export const MEMO_DRAFTS_STORAGE_KEY = 'paa_legal_memo_drafts_v1';
export const VERSION_HISTORY_UPDATED_EVENT = 'paa:version-history-updated';

interface ExternalSavedMemoDraft {
  id: string;
  title: string;
  topic?: string;
  jurisdictionFocus?: string;
  text: string;
  savedAt: string;
  updatedAt: string;
}

const DEFAULT_SEEDED_DOCUMENTS: TrackedDraftDocument[] = [
  {
    id: 'vault-memo-hc8941',
    matterReference: 'PAA/2026/HC-8941',
    docType: 'legal-memo',
    currentTitle: 'Legal Memo: Section 7 Conservatory Injunction & Escrow Protection',
    updatedAt: '2026-11-17T14:20:00.000Z',
    currentContent: `MEMORANDUM OF ADVICE — MILESTONE TRANSMISSION INFRASTRUCTURE DISPUTE
MATTER REF: PAA/2026/HC-8941 | FORUM: High Court (Commercial & Tax Division)
AUTHOR: Milton Angwenyi, SC & Litigation Desk

1. ISSUE PRESENTED
Whether Consolidated Energy Holdings Ltd may sustain interim conservatory orders under Section 7 of the Arbitration Act (Cap 49) to restrain bond liquidation pending NCIA tribunal constitution.

2. STATUTORY ANALYSIS
Under Nyutu Agrovet v Airtel Networks [2019] eKLR and Safaricom v Ocean View Beach Hotel, Section 7 relief preserves the res where dissipation threatens irreversible commercial prejudice.

3. CHAMBERS RECOMMENDATION
Maintain KES 120M in the designated ARO ring-fenced trust account and file the Supplementary Affidavit exhibiting the Engineer's Sub-Clause 20.1 determination.`,
    versions: [
      {
        versionId: 'v1-hc8941',
        versionNumber: 1,
        title: 'Legal Memo: Section 7 Conservatory Injunction Strategy',
        author: 'Brian Ombati, Associate Counsel',
        changeSummary: 'Initial chambers research outline on Section 7 jurisdiction.',
        timestamp: '2026-11-14T09:15:00.000Z',
        content: `MEMORANDUM OF ADVICE — MILESTONE TRANSMISSION DISPUTE
MATTER REF: PAA/2026/HC-8941

1. ISSUE PRESENTED
Can the High Court grant interim conservatory relief pending arbitration?

2. PRELIMINARY ANALYSIS
Under Section 7 of the Arbitration Act, interim measures of protection remain available prior to tribunal constitution.

3. NEXT STEPS
Prepare draft Notice of Motion under Certificate of Urgency.`,
      },
      {
        versionId: 'v2-hc8941',
        versionNumber: 2,
        title: 'Legal Memo: Section 7 Conservatory Injunction & Case Precedents',
        author: 'Milton Angwenyi, SC',
        changeSummary: 'Added Nyutu Agrovet & Safaricom v Ocean View precedent citations.',
        timestamp: '2026-11-16T11:45:00.000Z',
        content: `MEMORANDUM OF ADVICE — MILESTONE TRANSMISSION INFRASTRUCTURE DISPUTE
MATTER REF: PAA/2026/HC-8941 | FORUM: High Court (Commercial & Tax Division)
AUTHOR: Milton Angwenyi, SC

1. ISSUE PRESENTED
Whether Consolidated Energy Holdings Ltd may sustain interim conservatory orders under Section 7 of the Arbitration Act (Cap 49) to restrain bond liquidation.

2. STATUTORY ANALYSIS
Under Nyutu Agrovet v Airtel Networks [2019] eKLR and Safaricom v Ocean View Beach Hotel, Section 7 relief preserves the subject matter where commercial dissipation is imminent.

3. RECOMMENDATION
Prepare Notice of Motion and annex FIDIC Sub-Clause 20.1 notice exhibits.`,
      },
      {
        versionId: 'v3-hc8941',
        versionNumber: 3,
        title: 'Legal Memo: Section 7 Conservatory Injunction & Escrow Protection',
        author: 'Milton Angwenyi, SC',
        changeSummary: 'Incorporated KES 120M ARO ring-fenced escrow directive and Supplementary Affidavit.',
        timestamp: '2026-11-17T14:20:00.000Z',
        content: `MEMORANDUM OF ADVICE — MILESTONE TRANSMISSION INFRASTRUCTURE DISPUTE
MATTER REF: PAA/2026/HC-8941 | FORUM: High Court (Commercial & Tax Division)
AUTHOR: Milton Angwenyi, SC & Litigation Desk

1. ISSUE PRESENTED
Whether Consolidated Energy Holdings Ltd may sustain interim conservatory orders under Section 7 of the Arbitration Act (Cap 49) to restrain bond liquidation pending NCIA tribunal constitution.

2. STATUTORY ANALYSIS
Under Nyutu Agrovet v Airtel Networks [2019] eKLR and Safaricom v Ocean View Beach Hotel, Section 7 relief preserves the res where dissipation threatens irreversible commercial prejudice.

3. CHAMBERS RECOMMENDATION
Maintain KES 120M in the designated ARO ring-fenced trust account and file the Supplementary Affidavit exhibiting the Engineer's Sub-Clause 20.1 determination.`,
      },
    ],
  },
  {
    id: 'vault-draft-pleading-arb302',
    matterReference: 'PAA/2026/ARB-302',
    docType: 'draft',
    currentTitle: 'Draft Written Submissions: NCIA Emergency Arbitrator Enforceability',
    updatedAt: '2026-11-17T16:40:00.000Z',
    currentContent: `DRAFT WRITTEN SUBMISSIONS — APEX REAL ESTATE PLC ARBITRATION
DOCKET: PAA/2026/ARB-302 | SEAT: Nairobi Centre for International Arbitration (NCIA)

I. JURISDICTIONAL COMPETENCE OF THE EMERGENCY ARBITRATOR
The Claimant submits that Rule 10 of the NCIA Arbitration Rules empowers urgent conservatory orders prior to full tribunal appointment, enforceable under Section 36 of the Arbitration Act.

II. VALUATION & SECTIONAL TITLES STATUS
Independent QS verification confirms compliance with Sectional Properties Act 2020 conversion filings on ArdhiSasa.

III. RELIEF SOUGHT
Confirmation of interim stay of termination notices pending final arbitral award.`,
    versions: [
      {
        versionId: 'v1-arb302',
        versionNumber: 1,
        title: 'Draft Written Submissions: Emergency Arbitrator Overview',
        author: 'Chambers Arbitration Desk',
        changeSummary: 'Initial bulleted draft of NCIA jurisdictional submissions.',
        timestamp: '2026-11-15T10:10:00.000Z',
        content: `DRAFT WRITTEN SUBMISSIONS — APEX REAL ESTATE PLC
DOCKET: PAA/2026/ARB-302

I. JURISDICTION
Rule 10 of the NCIA Arbitration Rules permits emergency interim relief.

II. RELIEF SOUGHT
Stay termination notices pending tribunal constitution.`,
      },
      {
        versionId: 'v2-arb302',
        versionNumber: 2,
        title: 'Draft Written Submissions: NCIA Emergency Arbitrator Enforceability',
        author: 'Wanjiku Kamau, Partner',
        changeSummary: 'Added Section 36 Arbitration Act enforcement ground and ArdhiSasa compliance paragraph.',
        timestamp: '2026-11-17T16:40:00.000Z',
        content: `DRAFT WRITTEN SUBMISSIONS — APEX REAL ESTATE PLC ARBITRATION
DOCKET: PAA/2026/ARB-302 | SEAT: Nairobi Centre for International Arbitration (NCIA)

I. JURISDICTIONAL COMPETENCE OF THE EMERGENCY ARBITRATOR
The Claimant submits that Rule 10 of the NCIA Arbitration Rules empowers urgent conservatory orders prior to full tribunal appointment, enforceable under Section 36 of the Arbitration Act.

II. VALUATION & SECTIONAL TITLES STATUS
Independent QS verification confirms compliance with Sectional Properties Act 2020 conversion filings on ArdhiSasa.

III. RELIEF SOUGHT
Confirmation of interim stay of termination notices pending final arbitral award.`,
      },
    ],
  },
];

function readJsonFromStorage<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonToStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function notifyHistoryUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(VERSION_HISTORY_UPDATED_EVENT));
}

function loadExternalGeminiDrafts(): ExternalSavedMemoDraft[] {
  const parsed = readJsonFromStorage<unknown>(MEMO_DRAFTS_STORAGE_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is ExternalSavedMemoDraft =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as ExternalSavedMemoDraft).id === 'string' &&
      typeof (item as ExternalSavedMemoDraft).title === 'string' &&
      typeof (item as ExternalSavedMemoDraft).text === 'string'
  );
}

/**
 * Loads all tracked drafts & legal memos with their chronological Version History.
 * Automatically seeds baseline Chambers memos on first run and merges any drafts saved
 * via LegalMemoDraftModal (`paa_legal_memo_drafts_v1`).
 */
export function loadTrackedDocumentsWithHistory(): TrackedDraftDocument[] {
  const stored = readJsonFromStorage<TrackedDraftDocument[]>(VERSION_HISTORY_STORAGE_KEY);
  let docs: TrackedDraftDocument[];

  if (Array.isArray(stored) && stored.length > 0) {
    docs = stored;
  } else {
    docs = DEFAULT_SEEDED_DOCUMENTS.map((d) => ({
      ...d,
      versions: d.versions.map((v) => ({ ...v })),
    }));
    writeJsonToStorage(VERSION_HISTORY_STORAGE_KEY, docs);
  }

  // Merge any Gemini Memo Drafts stored in `paa_legal_memo_drafts_v1` that aren't yet tracked
  const externalDrafts = loadExternalGeminiDrafts();
  let mutated = false;

  externalDrafts.forEach((ext) => {
    const existing = docs.find((d) => d.id === ext.id);
    if (!existing) {
      mutated = true;
      docs.unshift({
        id: ext.id,
        docType: 'gemini-memo',
        currentTitle: ext.title,
        currentContent: ext.text,
        updatedAt: ext.updatedAt || ext.savedAt,
        versions: [
          {
            versionId: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            versionNumber: 1,
            title: ext.title,
            content: ext.text,
            author: 'Chambers Counsel (Memo Draft Tool)',
            changeSummary: 'Saved from Legal Memo Draft workspace.',
            timestamp: ext.updatedAt || ext.savedAt || new Date().toISOString(),
          },
        ],
      });
    } else if (
      existing.currentContent !== ext.text ||
      existing.currentTitle !== ext.title
    ) {
      mutated = true;
      const nextNum =
        (existing.versions[existing.versions.length - 1]?.versionNumber ?? 0) + 1;
      const ts = ext.updatedAt || new Date().toISOString();
      existing.currentTitle = ext.title;
      existing.currentContent = ext.text;
      existing.updatedAt = ts;
      existing.versions.push({
        versionId: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        versionNumber: nextNum,
        title: ext.title,
        content: ext.text,
        author: 'Chambers Counsel (Memo Draft Tool)',
        changeSummary: 'Updated draft in Legal Memo Draft tool.',
        timestamp: ts,
      });
    }
  });

  if (mutated) {
    writeJsonToStorage(VERSION_HISTORY_STORAGE_KEY, docs);
  }

  return docs;
}

/**
 * Records a new revision for an existing or brand-new draft / legal memo.
 */
export function recordDocumentRevision(params: {
  id: string;
  title: string;
  content: string;
  docType?: TrackedDocumentType;
  matterReference?: string;
  author?: string;
  changeSummary?: string;
}): TrackedDraftDocument[] {
  const docs = loadTrackedDocumentsWithHistory();
  const nowIso = new Date().toISOString();
  const cleanTitle = params.title.trim() || 'Untitled Legal Draft';
  const cleanContent = params.content;
  const existingIdx = docs.findIndex((d) => d.id === params.id);

  if (existingIdx !== -1) {
    const existing = docs[existingIdx];
    const hasChanged =
      existing.currentContent !== cleanContent || existing.currentTitle !== cleanTitle;
    if (!hasChanged) return docs;

    const nextNumber =
      (existing.versions[existing.versions.length - 1]?.versionNumber ?? 0) + 1;
    const updatedDoc: TrackedDraftDocument = {
      ...existing,
      currentTitle: cleanTitle,
      currentContent: cleanContent,
      updatedAt: nowIso,
      versions: [
        ...existing.versions,
        {
          versionId: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          versionNumber: nextNumber,
          title: cleanTitle,
          content: cleanContent,
          author: params.author || 'Instructing Counsel (Vault)',
          changeSummary: params.changeSummary || `Saved iteration v${nextNumber}.`,
          timestamp: nowIso,
        },
      ],
    };

    const nextDocs = [...docs];
    nextDocs[existingIdx] = updatedDoc;
    writeJsonToStorage(VERSION_HISTORY_STORAGE_KEY, nextDocs);
    syncBackToMemoDraftsStorage(updatedDoc);
    notifyHistoryUpdated();
    return nextDocs;
  }

  const newDoc: TrackedDraftDocument = {
    id: params.id,
    matterReference: params.matterReference,
    docType: params.docType || 'draft',
    currentTitle: cleanTitle,
    currentContent: cleanContent,
    updatedAt: nowIso,
    versions: [
      {
        versionId: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        versionNumber: 1,
        title: cleanTitle,
        content: cleanContent,
        author: params.author || 'Instructing Counsel (Vault)',
        changeSummary: params.changeSummary || 'Initial draft created.',
        timestamp: nowIso,
      },
    ],
  };

  const nextDocs = [newDoc, ...docs];
  writeJsonToStorage(VERSION_HISTORY_STORAGE_KEY, nextDocs);
  notifyHistoryUpdated();
  return nextDocs;
}

/**
 * Reverts a tracked draft/memo to a specific previous version snapshot by appending a new
 * restoration version so the full audit trail remains preserved.
 */
export function revertDocumentToVersion(
  docId: string,
  versionId: string,
  author = 'Instructing Counsel (Vault)'
): { docs: TrackedDraftDocument[]; restoredFromNumber: number | null; newVersionNumber: number | null } {
  const docs = loadTrackedDocumentsWithHistory();
  const docIdx = docs.findIndex((d) => d.id === docId);
  if (docIdx === -1) {
    return { docs, restoredFromNumber: null, newVersionNumber: null };
  }

  const doc = docs[docIdx];
  const targetVersion = doc.versions.find((v) => v.versionId === versionId);
  if (!targetVersion) {
    return { docs, restoredFromNumber: null, newVersionNumber: null };
  }

  const nowIso = new Date().toISOString();
  const nextNumber =
    (doc.versions[doc.versions.length - 1]?.versionNumber ?? 0) + 1;

  const restoredSnapshot: DocumentVersionSnapshot = {
    versionId: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    versionNumber: nextNumber,
    title: targetVersion.title,
    content: targetVersion.content,
    author,
    changeSummary: `Reverted content to iteration v${targetVersion.versionNumber}.`,
    timestamp: nowIso,
    revertedFromVersion: targetVersion.versionNumber,
  };

  const updatedDoc: TrackedDraftDocument = {
    ...doc,
    currentTitle: targetVersion.title,
    currentContent: targetVersion.content,
    updatedAt: nowIso,
    versions: [...doc.versions, restoredSnapshot],
  };

  const nextDocs = [...docs];
  nextDocs[docIdx] = updatedDoc;
  writeJsonToStorage(VERSION_HISTORY_STORAGE_KEY, nextDocs);
  syncBackToMemoDraftsStorage(updatedDoc);
  notifyHistoryUpdated();

  return {
    docs: nextDocs,
    restoredFromNumber: targetVersion.versionNumber,
    newVersionNumber: nextNumber,
  };
}

function syncBackToMemoDraftsStorage(doc: TrackedDraftDocument): void {
  const externalDrafts = loadExternalGeminiDrafts();
  const idx = externalDrafts.findIndex((d) => d.id === doc.id);
  if (idx === -1) return;

  externalDrafts[idx] = {
    ...externalDrafts[idx],
    title: doc.currentTitle,
    text: doc.currentContent,
    updatedAt: doc.updatedAt,
  };
  writeJsonToStorage(MEMO_DRAFTS_STORAGE_KEY, externalDrafts);
}
