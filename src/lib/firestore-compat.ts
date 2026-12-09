import type { AuthChangeEvent, Session, User as SupabaseUser } from '@supabase/supabase-js';
import { requireSupabase } from './supabase';

export interface PortalUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  role: 'client' | 'advocate' | 'admin';
}

export interface Timestamp {
  toMillis(): number;
  toDate(): Date;
}

type CollectionName =
  | 'admins'
  | 'advocatePublicProfiles'
  | 'advocatePrivateProfiles'
  | 'advocateRequests'
  | 'advocateCourtDates'
  | 'advocateActivities'
  | 'advocateDocuments';

interface CollectionConfig {
  table: string;
  primaryKey: string;
  idField: string;
  virtualAdmin?: boolean;
}

const COLLECTIONS: Record<CollectionName, CollectionConfig> = {
  admins: { table: 'profiles', primaryKey: 'id', idField: 'uid', virtualAdmin: true },
  advocatePublicProfiles: {
    table: 'advocate_public_profiles',
    primaryKey: 'id',
    idField: 'advocateId',
  },
  advocatePrivateProfiles: {
    table: 'advocate_private_profiles',
    primaryKey: 'advocate_id',
    idField: 'advocateId',
  },
  advocateRequests: {
    table: 'advocate_requests',
    primaryKey: 'id',
    idField: 'requestId',
  },
  advocateCourtDates: {
    table: 'advocate_court_dates',
    primaryKey: 'id',
    idField: 'courtDateId',
  },
  advocateActivities: {
    table: 'advocate_activities',
    primaryKey: 'id',
    idField: 'activityId',
  },
  advocateDocuments: {
    table: 'advocate_documents',
    primaryKey: 'id',
    idField: 'docId',
  },
};

const FIELD_MAP: Record<string, string> = {
  advocateId: 'advocate_id',
  ownerUid: 'owner_uid',
  advocateName: 'advocate_name',
  role: 'role_title',
  requestId: 'id',
  courtDateId: 'id',
  activityId: 'id',
  docId: 'id',
  requestType: 'request_type',
  proposedChangesSummary: 'proposed_changes_summary',
  adminNote: 'admin_note',
  reviewedByEmail: 'reviewed_by_email',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  availabilityStatus: 'availability_status',
  isPublicDirectory: 'is_public_directory',
  lskPractisingCert: 'lsk_practising_cert',
  matterReference: 'matter_reference',
  caseTitle: 'case_title',
  courtForum: 'court_forum',
  courtRoom: 'court_room',
  hearingDate: 'hearing_date',
  hearingTime: 'hearing_time',
  hearingType: 'hearing_type',
  progressPercent: 'progress_percent',
  docType: 'doc_type',
  dueDate: 'due_date',
  rollNumber: 'roll_number',
};

const reverseFieldMap = Object.fromEntries(
  Object.entries(FIELD_MAP).map(([camel, snake]) => [snake, camel])
) as Record<string, string>;

const snakeToCamel = (value: string) =>
  value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

function configFor(name: string): CollectionConfig {
  const config = COLLECTIONS[name as CollectionName];
  if (!config) throw new Error(`Unsupported legacy collection: ${name}`);
  return config;
}

function timestampLike(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return value;
  return {
    toMillis: () => milliseconds,
    toDate: () => new Date(milliseconds),
  } satisfies Timestamp;
}

function toDatabaseRow(collectionName: string, input: Record<string, unknown>) {
  const config = configFor(collectionName);
  const row: Record<string, unknown> = {};

  for (const [key, rawValue] of Object.entries(input)) {
    if (key === 'advocateId' && collectionName === 'advocatePublicProfiles') {
      row.id = rawValue;
      continue;
    }
    if (key === config.idField) {
      row[config.primaryKey] = rawValue;
      continue;
    }
    const column = FIELD_MAP[key] ?? key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    row[column] = key === 'ownerUid' && rawValue === '' ? null : rawValue;
  }

  return row;
}

function fromDatabaseRow(collectionName: string, row: Record<string, unknown>) {
  const config = configFor(collectionName);
  const result: Record<string, unknown> = {};

  for (const [column, value] of Object.entries(row)) {
    let key = reverseFieldMap[column] ?? snakeToCamel(column);
    if (column === config.primaryKey) key = config.idField;
    if (column === 'id' && collectionName === 'advocatePublicProfiles') key = 'advocateId';
    if (column === 'role_title' && collectionName === 'advocatePublicProfiles') key = 'role';
    if (column === 'advocate_id' && collectionName === 'advocatePrivateProfiles') key = 'advocateId';

    if (key === 'ownerUid') {
      result[key] = value ?? '';
    } else if (key === 'createdAt' || key === 'updatedAt') {
      result[key] = timestampLike(value);
    } else {
      result[key] = value;
    }
  }

  return result;
}

export const db = Object.freeze({ provider: 'supabase' as const });

let cachedUser: PortalUser | null = null;

export const auth = {
  get currentUser(): PortalUser | null {
    return cachedUser;
  },
};

export function collection(_database: typeof db, name: CollectionName) {
  return { collectionName: name, filters: [] as Array<{ field: string; value: unknown }> };
}

export function doc(_database: typeof db, name: CollectionName, id: string) {
  return { collectionName: name, id };
}

export function where(field: string, operator: '==', value: unknown) {
  if (operator !== '==') throw new Error('Only equality filters are supported by the portal adapter.');
  return { field, value };
}

export function query(
  reference: ReturnType<typeof collection>,
  ...constraints: Array<{ field: string; value: unknown }>
) {
  return { ...reference, filters: constraints };
}

export function serverTimestamp(): string {
  return new Date().toISOString();
}

function applyFilters(builder: any, collectionName: string, filters: Array<{ field: string; value: unknown }>) {
  let next = builder;
  const config = configFor(collectionName);
  for (const filter of filters) {
    let column = FIELD_MAP[filter.field] ?? filter.field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    if (filter.field === 'advocateId' && collectionName === 'advocatePublicProfiles') column = 'id';
    if (filter.field === config.idField) column = config.primaryKey;
    next = next.eq(column, filter.value === '' && filter.field === 'ownerUid' ? null : filter.value);
  }
  return next;
}

function snapshotForRows(collectionName: string, rows: Array<Record<string, unknown>>) {
  const docs = rows.map((row) => ({
    id: String(row[configFor(collectionName).primaryKey] ?? ''),
    data: () => fromDatabaseRow(collectionName, row),
  }));
  return { docs, empty: docs.length === 0, size: docs.length };
}

export async function getDoc(reference: ReturnType<typeof doc>) {
  const client: any = requireSupabase();
  if (reference.collectionName === 'admins') {
    const { data, error } = await client
      .from('profiles')
      .select('id,email,full_name,role')
      .eq('id', reference.id)
      .maybeSingle();
    if (error) throw error;
    const exists = data?.role === 'admin';
    return {
      exists: () => Boolean(exists),
      data: () => exists
        ? { uid: data!.id, email: data!.email ?? '', name: data!.full_name ?? '' }
        : undefined,
    };
  }

  const config = configFor(reference.collectionName);
  const { data, error } = await client
    .from(config.table)
    .select('*')
    .eq(config.primaryKey, reference.id)
    .maybeSingle();
  if (error) throw error;
  return {
    exists: () => Boolean(data),
    data: () => data ? fromDatabaseRow(reference.collectionName, data as Record<string, unknown>) : undefined,
  };
}

export async function setDoc(
  reference: ReturnType<typeof doc>,
  payload: Record<string, unknown>,
  _options?: { merge?: boolean }
): Promise<void> {
  if (reference.collectionName === 'admins') return;
  const client: any = requireSupabase();
  const config = configFor(reference.collectionName);
  const row = toDatabaseRow(reference.collectionName, payload);
  row[config.primaryKey] = reference.id;
  const { error } = await client
    .from(config.table)
    .upsert(row, { onConflict: config.primaryKey });
  if (error) throw error;
}

export async function updateDoc(
  reference: ReturnType<typeof doc>,
  payload: Record<string, unknown>
): Promise<void> {
  if (reference.collectionName === 'admins') {
    throw new Error('Admin roles are managed in the secure Supabase control plane.');
  }
  const client: any = requireSupabase();
  const config = configFor(reference.collectionName);
  const row = toDatabaseRow(reference.collectionName, payload);
  delete row[config.primaryKey];
  const { error } = await client
    .from(config.table)
    .update(row)
    .eq(config.primaryKey, reference.id);
  if (error) throw error;
}

export async function deleteDoc(reference: ReturnType<typeof doc>): Promise<void> {
  const client: any = requireSupabase();
  const config = configFor(reference.collectionName);
  if (config.virtualAdmin) throw new Error('Admin records cannot be deleted from the portal adapter.');
  const { error } = await client
    .from(config.table)
    .delete()
    .eq(config.primaryKey, reference.id);
  if (error) throw error;
}

export function onSnapshot(
  reference: ReturnType<typeof collection> | ReturnType<typeof query>,
  onNext: (snapshot: ReturnType<typeof snapshotForRows>) => void,
  onError?: (error: unknown) => void
) {
  const client: any = requireSupabase();
  const config = configFor(reference.collectionName);
  let disposed = false;
  let refreshQueued = false;

  const refresh = async () => {
    if (disposed || refreshQueued) return;
    refreshQueued = true;
    try {
      const builder = applyFilters(
        client.from(config.table).select('*'),
        reference.collectionName,
        reference.filters ?? []
      );
      const { data, error } = await builder;
      if (error) throw error;
      if (!disposed) onNext(snapshotForRows(reference.collectionName, (data ?? []) as Array<Record<string, unknown>>));
    } catch (error) {
      if (!disposed) onError?.(error);
    } finally {
      refreshQueued = false;
    }
  };

  if (config.virtualAdmin) {
    void refresh();
    return () => { disposed = true; };
  }

  void refresh();
  const channel = client
    .channel(`portal-${config.table}-${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: config.table },
      () => { void refresh(); }
    )
    .subscribe((status: string) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onError?.(new Error(`Realtime subscription failed for ${config.table}.`));
      }
    });

  return () => {
    disposed = true;
    void client.removeChannel(channel);
  };
}

export function writeBatch(_database: typeof db) {
  const operations: Array<{ reference: ReturnType<typeof doc>; payload: Record<string, unknown> }> = [];
  return {
    set(reference: ReturnType<typeof doc>, payload: Record<string, unknown>) {
      operations.push({ reference, payload });
    },
    async commit() {
      for (const operation of operations) {
        await setDoc(operation.reference, operation.payload);
      }
    },
  };
}

async function toPortalUser(user: SupabaseUser): Promise<PortalUser> {
  const { data } = await requireSupabase()
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  return {
    uid: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
    displayName: (user.user_metadata?.full_name as string | undefined) ?? null,
    role: (data?.role as PortalUser['role'] | undefined) ?? 'client',
  };
}

export function onAuthStateChanged(
  _auth: typeof auth,
  callback: (user: PortalUser | null) => void
) {
  const client = requireSupabase();
  const { data } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
    if (!session?.user) {
      cachedUser = null;
      callback(null);
      return;
    }
    void Promise.resolve()
      .then(() => toPortalUser(session.user))
      .then((user) => {
        cachedUser = user;
        callback(user);
      })
      .catch((error) => console.error('Unable to load portal profile:', error));
  });

  return () => data.subscription.unsubscribe();
}

export async function signInWithGoogleAccount(): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOutAccount(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
  cachedUser = null;
}

export function isBootstrapAdminUser(user: PortalUser | null): boolean {
  return Boolean(user?.emailVerified && user.role === 'admin');
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const detail = error instanceof Error ? error.message : String(error);
  const serialized = JSON.stringify({
    error: detail,
    operationType,
    path,
    authInfo: {
      userId: cachedUser?.uid,
      email: cachedUser?.email,
      emailVerified: cachedUser?.emailVerified,
      role: cachedUser?.role,
    },
  });
  console.error('Portal data error:', serialized);
  throw new Error(serialized);
}
