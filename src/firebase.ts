import type { Timestamp } from './lib/firestore-compat';

export {
  auth,
  db,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  onAuthStateChanged,
  OperationType,
  handleFirestoreError,
  signInWithGoogleAccount,
  signOutAccount,
  isBootstrapAdminUser,
} from './lib/firestore-compat';
export type { PortalUser, Timestamp } from './lib/firestore-compat';

export type AvailabilityStatus =
  | 'In Chambers'
  | 'In Court'
  | 'In Arbitration'
  | 'On Leave';

export type AdvocateRequestType =
  | 'profile_update'
  | 'hearing_cover'
  | 'chambers_leave'
  | 'filing_disbursement'
  | 'file_reassignment';

export type AdvocateRequestStatus = 'pending' | 'approved' | 'rejected';

export type CaseUrgency = 'low' | 'medium' | 'high' | 'critical';

export type CourtHearingType =
  | 'Hearing'
  | 'Mention'
  | 'Ruling'
  | 'Arbitration'
  | 'Case Management'
  | 'Filing Deadline';

export type CourtDateStatus = 'scheduled' | 'heard' | 'adjourned' | 'settled';

export type AdvocateActivityCategory =
  | 'profile_edit'
  | 'court_appearance'
  | 'request_submitted'
  | 'pleading_filed'
  | 'client_conference'
  | 'document_update';

export type DocumentCategory = 'Legal Brief' | 'Contract' | 'Court Filing';

export type DocumentLifecycleStage =
  | 'Drafting'
  | 'Partner Review'
  | 'Client Sign-Off'
  | 'CTS Filing'
  | 'Filed & Served';

export const DOCUMENT_STAGES: DocumentLifecycleStage[] = [
  'Drafting',
  'Partner Review',
  'Client Sign-Off',
  'CTS Filing',
  'Filed & Served',
];

export const DOCUMENT_STAGE_PROGRESS: Record<DocumentLifecycleStage, number> = {
  Drafting: 20,
  'Partner Review': 40,
  'Client Sign-Off': 60,
  'CTS Filing': 80,
  'Filed & Served': 100,
};

export interface AdvocatePublicProfileDoc {
  advocateId: string;
  ownerUid: string;
  name: string;
  title: string;
  role: string;
  credentials: string;
  bio: string;
  specialties: string[];
  rollNumber: string;
  availabilityStatus: AvailabilityStatus;
  isPublicDirectory: boolean;
  updatedAt?: Timestamp;
}

export interface AdvocatePrivateProfileDoc {
  advocateId: string;
  ownerUid: string;
  email: string;
  phone: string;
  lskPractisingCert: string;
  updatedAt?: Timestamp;
}

export interface AdvocateRequestDoc {
  requestId: string;
  advocateId: string;
  advocateName: string;
  ownerUid: string;
  requestType: AdvocateRequestType;
  subject: string;
  details: string;
  proposedChangesSummary: string;
  status: AdvocateRequestStatus;
  adminNote: string;
  reviewedByEmail: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdvocateCourtDateDoc {
  courtDateId: string;
  advocateId: string;
  advocateName: string;
  ownerUid: string;
  matterReference: string;
  caseTitle: string;
  courtForum: string;
  courtRoom: string;
  hearingDate: string;
  hearingTime: string;
  hearingType: CourtHearingType;
  status: CourtDateStatus;
  urgency?: CaseUrgency;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdvocateActivityDoc {
  activityId: string;
  advocateId: string;
  advocateName: string;
  ownerUid: string;
  category: AdvocateActivityCategory;
  title: string;
  description: string;
  matterReference: string;
  createdAt?: Timestamp;
}

export interface AdvocateDocumentDoc {
  docId: string;
  advocateId: string;
  advocateName: string;
  ownerUid: string;
  matterReference: string;
  title: string;
  docType: DocumentCategory;
  stage: DocumentLifecycleStage;
  progressPercent: number;
  urgency: CaseUrgency;
  dueDate: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function sanitizeDocumentId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  if (cleaned.length >= 2) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function generateRecordId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeDocumentId(`${prefix}-${ts}-${rand}`, prefix);
}
