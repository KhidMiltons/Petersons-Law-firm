import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAP_ADMIN_EMAIL = 'miltonangwenyi@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error:', serialized);
  throw new Error(serialized);
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export async function signInWithGoogleAccount(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function isBootstrapAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );
}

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
