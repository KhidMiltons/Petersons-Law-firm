import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  UserCheck,
  Calendar,
  FileText,
  Activity,
  LogOut,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Edit3,
  Trash2,
  Scale,
  Briefcase,
  Search,
  Lock,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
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
  type Timestamp,
} from 'firebase/firestore';
import { ADVOCATES } from '../data/firmData';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogleAccount,
  signOutAccount,
  isBootstrapAdminUser,
  sanitizeDocumentId,
  generateRecordId,
  type AvailabilityStatus,
  type AdvocateRequestType,
  type AdvocateRequestStatus,
  type CourtHearingType,
  type CourtDateStatus,
  type AdvocateActivityCategory,
  type AdvocatePublicProfileDoc,
  type AdvocatePrivateProfileDoc,
  type AdvocateRequestDoc,
  type AdvocateCourtDateDoc,
  type AdvocateActivityDoc,
} from '../firebase';
import { useLanguage } from '../context/LanguageContext';

interface AdvocatePortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'advocate' | 'admin';
  preselectAdvocateId?: string;
}

type PortalViewMode = 'advocate' | 'admin';
type AdvocateTab = 'profile' | 'requests' | 'court-dates' | 'activities';
type AdminTab = 'requests' | 'court-dates' | 'activities' | 'directory';

const AVAILABILITY_OPTIONS: AvailabilityStatus[] = [
  'In Chambers',
  'In Court',
  'In Arbitration',
  'On Leave',
];

const REQUEST_TYPE_LABELS: Record<AdvocateRequestType, string> = {
  profile_update: 'Profile Update & Credentials',
  hearing_cover: 'Court Hearing Cover / Holding Brief',
  chambers_leave: 'Chambers Leave & Sabbatical',
  filing_disbursement: 'Court Filing & Disbursement Requisition',
  file_reassignment: 'Matter File Reassignment',
};

const HEARING_TYPE_OPTIONS: CourtHearingType[] = [
  'Hearing',
  'Mention',
  'Ruling',
  'Arbitration',
  'Case Management',
];

const COURT_STATUS_OPTIONS: CourtDateStatus[] = [
  'scheduled',
  'heard',
  'adjourned',
  'settled',
];

const ACTIVITY_CATEGORY_LABELS: Record<AdvocateActivityCategory, string> = {
  profile_edit: 'Profile Update',
  court_appearance: 'Court Date / Appearance',
  request_submitted: 'Chambers Request',
  pleading_filed: 'Pleading / Submission Filed',
  client_conference: 'Client Conference',
};

function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleString('en-KE', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recorded';
  }
}

function getAvailabilityBadgeClass(status: AvailabilityStatus): string {
  switch (status) {
    case 'In Chambers':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40';
    case 'In Court':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40';
    case 'In Arbitration':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
    case 'On Leave':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';
  }
}

export const AdvocatePortalModal: React.FC<AdvocatePortalModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'advocate',
  preselectAdvocateId,
}) => {
  const { language } = useLanguage();

  // Auth & Admin state
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState(false);
  const [authActionPending, setAuthActionPending] = useState(false);

  // Navigation & View state
  const [viewMode, setViewMode] = useState<PortalViewMode>(initialMode);
  const [advocateTab, setAdvocateTab] = useState<AdvocateTab>('profile');
  const [adminTab, setAdminTab] = useState<AdminTab>('requests');

  // Firestore Collections State
  const [publicProfiles, setPublicProfiles] = useState<AdvocatePublicProfileDoc[]>([]);
  const [privateProfiles, setPrivateProfiles] = useState<AdvocatePrivateProfileDoc[]>([]);
  const [requests, setRequests] = useState<AdvocateRequestDoc[]>([]);
  const [courtDates, setCourtDates] = useState<AdvocateCourtDateDoc[]>([]);
  const [activities, setActivities] = useState<AdvocateActivityDoc[]>([]);
  const [selectedAdvocateId, setSelectedAdvocateId] = useState<string>(
    preselectAdvocateId || ''
  );

  // Feedback & Error Boundaries
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Seat Onboarding State
  const [claimSeedId, setClaimSeedId] = useState<string>(preselectAdvocateId || '');
  const [customSeatName, setCustomSeatName] = useState('');
  const [customSeatRoll, setCustomSeatRoll] = useState('');
  const [customSeatTitle, setCustomSeatTitle] = useState('Associate Advocate');
  const [customSeatRole, setCustomSeatRole] = useState('Commercial Litigation & Advisory');
  const [customSeatCredentials, setCustomSeatCredentials] = useState('LL.B (Hons), Dip. KSL');
  const [customSeatBio, setCustomSeatBio] = useState(
    'Advocate of the High Court of Kenya advising corporate and institutional clients in chambers.'
  );
  const [customSeatPhone, setCustomSeatPhone] = useState('+254 (0) 20 271 8840');
  const [customSeatCert, setCustomSeatCert] = useState('LSK/2026/ADV');

  // Advocate Info Edit Form State
  const [editName, setEditName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editCredentials, setEditCredentials] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editSpecialtiesText, setEditSpecialtiesText] = useState('');
  const [editAvailability, setEditAvailability] = useState<AvailabilityStatus>('In Chambers');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLskCert, setEditLskCert] = useState('');
  const [notifyAdminOnProfileSave, setNotifyAdminOnProfileSave] = useState(true);

  // Request Form State
  const [reqType, setReqType] = useState<AdvocateRequestType>('hearing_cover');
  const [reqSubject, setReqSubject] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqSummary, setReqSummary] = useState('');

  // Court Date Form State
  const [cdMatterRef, setCdMatterRef] = useState('');
  const [cdCaseTitle, setCdCaseTitle] = useState('');
  const [cdForum, setCdForum] = useState('High Court of Kenya (Milimani Commercial Division)');
  const [cdRoom, setCdRoom] = useState('Courtroom 4');
  const [cdDate, setCdDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [cdTime, setCdTime] = useState('09:00 EAT');
  const [cdType, setCdType] = useState<CourtHearingType>('Hearing');
  const [cdNotes, setCdNotes] = useState('');

  // Manual Activity Form State
  const [actCategory, setActCategory] = useState<AdvocateActivityCategory>('pleading_filed');
  const [actTitle, setActTitle] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actMatterRef, setActMatterRef] = useState('');

  // Admin Filters & Review Notes
  const [adminStatusFilter, setAdminStatusFilter] = useState<'all' | AdvocateRequestStatus>('all');
  const [adminAdvocateFilter, setAdminAdvocateFilter] = useState<string>('all');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminReviewNotes, setAdminReviewNotes] = useState<Record<string, string>>({});

  if (fatalError) {
    throw fatalError;
  }

  const isAdmin = Boolean(isBootstrapAdminUser(user) || isDelegatedAdmin);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Listen to Firebase Auth state & check/bootstrap admin role
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsDelegatedAdmin(false);

      if (nextUser && nextUser.emailVerified) {
        try {
          const adminRef = doc(db, 'admins', nextUser.uid);
          const adminSnap = await getDoc(adminRef);
          if (adminSnap.exists()) {
            setIsDelegatedAdmin(true);
          } else if (isBootstrapAdminUser(nextUser)) {
            await setDoc(adminRef, {
              uid: nextUser.uid,
              email: nextUser.email || '',
              name: nextUser.displayName || 'Managing Partner',
              createdAt: serverTimestamp(),
            });
            setIsDelegatedAdmin(true);
          }
        } catch (err) {
          console.error('Admin verification check error:', err);
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Default Admin straight to Admin Console when opened unless explicit advocate preselection
  useEffect(() => {
    if (!isOpen) return;
    if (preselectAdvocateId) {
      setSelectedAdvocateId(preselectAdvocateId);
      setClaimSeedId(preselectAdvocateId);
      setViewMode('advocate');
    } else if (isAdmin && initialMode !== 'advocate') {
      setViewMode('admin');
    } else if (isAdmin) {
      setViewMode('admin');
    } else {
      setViewMode('advocate');
    }
  }, [isOpen, isAdmin, initialMode, preselectAdvocateId]);

  // Subscribe to Public Advocate Directory (non-PII)
  useEffect(() => {
    if (!isOpen) return;
    const q = query(
      collection(db, 'advocatePublicProfiles'),
      where('isPublicDirectory', '==', true)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as AdvocatePublicProfileDoc);
        setPublicProfiles(docs);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'advocatePublicProfiles');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );
    return () => unsub();
  }, [isOpen]);

  // Subscribe to Authenticated Advocate / Admin Collections
  useEffect(() => {
    if (!isOpen || !user || !user.emailVerified) {
      setPrivateProfiles([]);
      setRequests([]);
      setCourtDates([]);
      setActivities([]);
      return;
    }

    const canListAll = isBootstrapAdminUser(user);

    const privQ = canListAll
      ? collection(db, 'advocatePrivateProfiles')
      : query(collection(db, 'advocatePrivateProfiles'), where('ownerUid', '==', user.uid));

    const reqQ = canListAll
      ? collection(db, 'advocateRequests')
      : query(collection(db, 'advocateRequests'), where('ownerUid', '==', user.uid));

    const cdQ = canListAll
      ? collection(db, 'advocateCourtDates')
      : query(collection(db, 'advocateCourtDates'), where('ownerUid', '==', user.uid));

    const actQ = canListAll
      ? collection(db, 'advocateActivities')
      : query(collection(db, 'advocateActivities'), where('ownerUid', '==', user.uid));

    const unsubPriv = onSnapshot(
      privQ,
      (snap) => setPrivateProfiles(snap.docs.map((d) => d.data() as AdvocatePrivateProfileDoc)),
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'advocatePrivateProfiles');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubReq = onSnapshot(
      reqQ,
      (snap) => setRequests(snap.docs.map((d) => d.data() as AdvocateRequestDoc)),
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'advocateRequests');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubCd = onSnapshot(
      cdQ,
      (snap) => setCourtDates(snap.docs.map((d) => d.data() as AdvocateCourtDateDoc)),
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'advocateCourtDates');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubAct = onSnapshot(
      actQ,
      (snap) => setActivities(snap.docs.map((d) => d.data() as AdvocateActivityDoc)),
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'advocateActivities');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubPriv();
      unsubReq();
      unsubCd();
      unsubAct();
    };
  }, [isOpen, user]);

  // Derived advocate seats owned by current user
  const myPublicProfiles = useMemo(() => {
    if (!user) return [];
    return publicProfiles.filter((p) => p.ownerUid === user.uid);
  }, [publicProfiles, user]);

  // Keep selectedAdvocateId synced cleanly
  useEffect(() => {
    if (selectedAdvocateId) {
      const stillOwned = myPublicProfiles.some((p) => p.advocateId === selectedAdvocateId);
      if (stillOwned || isAdmin) return;
    }
    if (myPublicProfiles.length > 0) {
      setSelectedAdvocateId(myPublicProfiles[0].advocateId);
    } else if (isAdmin && publicProfiles.length > 0 && !selectedAdvocateId) {
      setSelectedAdvocateId(publicProfiles[0].advocateId);
    }
  }, [myPublicProfiles, publicProfiles, selectedAdvocateId, isAdmin]);

  const activePublicProfile = useMemo(() => {
    return (
      publicProfiles.find((p) => p.advocateId === selectedAdvocateId) ||
      myPublicProfiles[0] ||
      null
    );
  }, [publicProfiles, myPublicProfiles, selectedAdvocateId]);

  const activePrivateProfile = useMemo(() => {
    if (!activePublicProfile) return null;
    return privateProfiles.find((p) => p.advocateId === activePublicProfile.advocateId) || null;
  }, [privateProfiles, activePublicProfile]);

  // Populate profile edit fields whenever activePublicProfile changes
  useEffect(() => {
    if (!activePublicProfile) return;
    const firmFallback = ADVOCATES.find((a) => a.id === activePublicProfile.advocateId);
    setEditName(activePublicProfile.name);
    setEditTitle(activePublicProfile.title);
    setEditRole(activePublicProfile.role);
    setEditCredentials(activePublicProfile.credentials);
    setEditBio(activePublicProfile.bio);
    setEditSpecialtiesText(activePublicProfile.specialties.join(', '));
    setEditAvailability(activePublicProfile.availabilityStatus);

    setEditEmail(
      activePrivateProfile?.email || firmFallback?.email || user?.email || 'counsel@paalawkenya.com'
    );
    setEditPhone(activePrivateProfile?.phone || firmFallback?.phone || '+254 (0) 20 271 8840');
    setEditLskCert(
      activePrivateProfile?.lskPractisingCert || `LSK/2026/${activePublicProfile.rollNumber}`
    );
  }, [activePublicProfile, activePrivateProfile, user]);

  // Available firm seats not yet claimed
  const claimableFirmSeats = useMemo(() => {
    const existingMap = new Map(publicProfiles.map((p) => [p.advocateId, p]));
    return ADVOCATES.filter((adv) => {
      const existing = existingMap.get(adv.id);
      return !existing || existing.ownerUid === '';
    });
  }, [publicProfiles]);

  // Sorted data slices
  const sortedRequests = useMemo(() => {
    return [...requests].sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  }, [requests]);

  const sortedCourtDates = useMemo(() => {
    return [...courtDates].sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
  }, [courtDates]);

  const sortedActivities = useMemo(() => {
    return [...activities].sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  }, [activities]);

  // Advocate-scoped views
  const myRequests = useMemo(() => {
    if (!user) return [];
    return sortedRequests.filter((r) => r.ownerUid === user.uid);
  }, [sortedRequests, user]);

  const myCourtDates = useMemo(() => {
    if (!user) return [];
    return sortedCourtDates.filter((c) => c.ownerUid === user.uid);
  }, [sortedCourtDates, user]);

  const myActivities = useMemo(() => {
    if (!user) return [];
    return sortedActivities.filter((a) => a.ownerUid === user.uid);
  }, [sortedActivities, user]);

  // Admin-filtered views
  const advocateOptionsForFilter = useMemo(() => {
    const map = new Map<string, string>();
    ADVOCATES.forEach((a) => map.set(a.id, a.name));
    publicProfiles.forEach((p) => map.set(p.advocateId, p.name));
    requests.forEach((r) => map.set(r.advocateId, r.advocateName));
    courtDates.forEach((c) => map.set(c.advocateId, c.advocateName));
    activities.forEach((a) => map.set(a.advocateId, a.advocateName));
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [publicProfiles, requests, courtDates, activities]);

  const filteredAdminRequests = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return sortedRequests.filter((r) => {
      if (adminStatusFilter !== 'all' && r.status !== adminStatusFilter) return false;
      if (adminAdvocateFilter !== 'all' && r.advocateId !== adminAdvocateFilter) return false;
      if (
        q &&
        !`${r.advocateName} ${r.subject} ${r.details} ${r.requestType}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sortedRequests, adminStatusFilter, adminAdvocateFilter, adminSearch]);

  const filteredAdminCourtDates = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return sortedCourtDates.filter((c) => {
      if (adminAdvocateFilter !== 'all' && c.advocateId !== adminAdvocateFilter) return false;
      if (
        q &&
        !`${c.advocateName} ${c.matterReference} ${c.caseTitle} ${c.courtForum}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sortedCourtDates, adminAdvocateFilter, adminSearch]);

  const filteredAdminActivities = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return sortedActivities.filter((a) => {
      if (adminAdvocateFilter !== 'all' && a.advocateId !== adminAdvocateFilter) return false;
      if (
        q &&
        !`${a.advocateName} ${a.title} ${a.description} ${a.matterReference}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sortedActivities, adminAdvocateFilter, adminSearch]);

  const pendingRequestCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );

  // Actions
  const handleGoogleSignIn = async () => {
    setAuthActionPending(true);
    setNotice(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Google authentication was cancelled or failed.',
      });
    } finally {
      setAuthActionPending(false);
    }
  };

  const handleSignOut = async () => {
    setAuthActionPending(true);
    try {
      await signOutAccount();
      setSelectedAdvocateId('');
      setNotice({ type: 'success', text: 'Signed out of Chambers Portal.' });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to sign out cleanly.',
      });
    } finally {
      setAuthActionPending(false);
    }
  };

  const logAdvocateActivity = async (params: {
    advocateId: string;
    advocateName: string;
    ownerUid: string;
    category: AdvocateActivityCategory;
    title: string;
    description: string;
    matterReference?: string;
  }) => {
    const activityId = generateRecordId('act');
    const payload: Record<string, unknown> = {
      activityId,
      advocateId: params.advocateId,
      advocateName: params.advocateName.slice(0, 120),
      ownerUid: params.ownerUid,
      category: params.category,
      title: params.title.slice(0, 180),
      description: params.description.slice(0, 1500),
      matterReference: (params.matterReference || '').slice(0, 80),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'advocateActivities', activityId), payload);
  };

  // Seed firm roster (Admin action)
  const handleSeedFirmRoster = async () => {
    if (!user || !isAdmin) return;
    setBusyAction('seed-roster');
    try {
      const batch = writeBatch(db);
      let createdCount = 0;
      for (const adv of ADVOCATES) {
        const exists = publicProfiles.some((p) => p.advocateId === adv.id);
        if (!exists) {
          batch.set(doc(db, 'advocatePublicProfiles', adv.id), {
            advocateId: adv.id,
            ownerUid: '',
            name: adv.name.slice(0, 120),
            title: adv.title.slice(0, 120),
            role: adv.role.slice(0, 160),
            credentials: adv.credentials.slice(0, 300),
            bio: adv.bio.slice(0, 2000),
            specialties: adv.specialties.slice(0, 10).map((s) => s.slice(0, 100)),
            rollNumber: adv.rollNumber.slice(0, 40),
            availabilityStatus: 'In Chambers',
            isPublicDirectory: true,
            updatedAt: serverTimestamp(),
          });
          createdCount++;
        }
      }
      if (createdCount > 0) {
        await batch.commit();
        setNotice({
          type: 'success',
          text: `Initialized ${createdCount} chambers advocate seats for live portal editing.`,
        });
      } else {
        setNotice({
          type: 'success',
          text: 'All 6 Chambers Counsel seats are already synced in Firestore.',
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'advocatePublicProfiles');
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Claim seeded seat or register custom advocate seat
  const handleClaimSeededSeat = async () => {
    if (!user || !claimSeedId) return;
    const firmSeed = ADVOCATES.find((a) => a.id === claimSeedId);
    if (!firmSeed) return;

    setBusyAction('claim-seat');
    try {
      const pubRef = doc(db, 'advocatePublicProfiles', firmSeed.id);
      const existingSnap = await getDoc(pubRef);

      if (!existingSnap.exists()) {
        await setDoc(pubRef, {
          advocateId: firmSeed.id,
          ownerUid: user.uid,
          name: firmSeed.name.slice(0, 120),
          title: firmSeed.title.slice(0, 120),
          role: firmSeed.role.slice(0, 160),
          credentials: firmSeed.credentials.slice(0, 300),
          bio: firmSeed.bio.slice(0, 2000),
          specialties: firmSeed.specialties.slice(0, 10).map((s) => s.slice(0, 100)),
          rollNumber: firmSeed.rollNumber.slice(0, 40),
          availabilityStatus: 'In Chambers',
          isPublicDirectory: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(pubRef, {
          ownerUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      const privRef = doc(db, 'advocatePrivateProfiles', firmSeed.id);
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          advocateId: firmSeed.id,
          ownerUid: user.uid,
          email: (user.email || firmSeed.email).slice(0, 160),
          phone: firmSeed.phone.slice(0, 40),
          lskPractisingCert: `LSK/2026/${firmSeed.rollNumber}`.slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      }

      await logAdvocateActivity({
        advocateId: firmSeed.id,
        advocateName: firmSeed.name,
        ownerUid: user.uid,
        category: 'profile_edit',
        title: `Advocate seat linked: ${firmSeed.name}`,
        description: `Advocate portal seat claimed by ${user.email || user.uid}.`,
      });

      setSelectedAdvocateId(firmSeed.id);
      setNotice({
        type: 'success',
        text: `Portal seat activated for ${firmSeed.name}.`,
      });
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `advocatePublicProfiles/${firmSeed.id}`
        );
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCustomSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanName = customSeatName.trim();
    const cleanRoll = customSeatRoll.trim();
    if (cleanName.length < 2 || cleanRoll.length < 3 || customSeatBio.trim().length < 10) {
      setNotice({
        type: 'error',
        text: 'Please provide full advocate name, LSK roll number (min 3 chars), and a short bio (min 10 chars).',
      });
      return;
    }

    const advocateId = sanitizeDocumentId(cleanName, 'adv');
    setBusyAction('create-seat');

    try {
      await setDoc(doc(db, 'advocatePublicProfiles', advocateId), {
        advocateId,
        ownerUid: user.uid,
        name: cleanName.slice(0, 120),
        title: customSeatTitle.trim().slice(0, 120) || 'Advocate',
        role: customSeatRole.trim().slice(0, 160) || 'Legal Counsel',
        credentials: customSeatCredentials.trim().slice(0, 300) || 'LL.B (Hons), Dip. KSL',
        bio: customSeatBio.trim().slice(0, 2000),
        specialties: ['Commercial Litigation', 'Corporate Advisory'],
        rollNumber: cleanRoll.slice(0, 40),
        availabilityStatus: 'In Chambers',
        isPublicDirectory: true,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'advocatePrivateProfiles', advocateId), {
        advocateId,
        ownerUid: user.uid,
        email: (user.email || 'counsel@paalawkenya.com').slice(0, 160),
        phone: (customSeatPhone.trim() || '+254 (0) 20 271 8840').slice(0, 40),
        lskPractisingCert: (customSeatCert.trim() || `LSK/2026/${cleanRoll}`).slice(0, 60),
        updatedAt: serverTimestamp(),
      });

      await logAdvocateActivity({
        advocateId,
        advocateName: cleanName,
        ownerUid: user.uid,
        category: 'profile_edit',
        title: `New advocate portal created for ${cleanName}`,
        description: `Registered LSK Roll ${cleanRoll} in Chambers Portal.`,
      });

      setSelectedAdvocateId(advocateId);
      setNotice({
        type: 'success',
        text: `Created advocate portal profile for ${cleanName}.`,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `advocatePublicProfiles/${advocateId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Save Advocate Info (Public + Private + Activity + Optional Profile Update Request)
  const handleSaveAdvocateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePublicProfile) return;

    const cleanName = editName.trim();
    const cleanTitle = editTitle.trim();
    const cleanRole = editRole.trim();
    const cleanCredentials = editCredentials.trim();
    const cleanBio = editBio.trim();
    const specialties = editSpecialtiesText
      .split(',')
      .map((s) => s.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 10);

    const cleanEmail = editEmail.trim();
    const cleanPhone = editPhone.trim();
    const cleanCert = editLskCert.trim();

    if (
      cleanName.length < 2 ||
      cleanTitle.length < 2 ||
      cleanRole.length < 2 ||
      cleanCredentials.length < 2 ||
      cleanBio.length < 10 ||
      specialties.length === 0 ||
      cleanEmail.length < 3 ||
      cleanPhone.length < 5 ||
      cleanCert.length < 2
    ) {
      setNotice({
        type: 'error',
        text: 'Please ensure all profile fields meet minimum lengths (bio min 10 chars, at least 1 specialty, valid phone & LSK certificate).',
      });
      return;
    }

    setBusyAction('save-profile');
    const targetId = activePublicProfile.advocateId;
    const effectiveOwnerUid = activePublicProfile.ownerUid || user.uid;

    try {
      await updateDoc(doc(db, 'advocatePublicProfiles', targetId), {
        name: cleanName.slice(0, 120),
        title: cleanTitle.slice(0, 120),
        role: cleanRole.slice(0, 160),
        credentials: cleanCredentials.slice(0, 300),
        bio: cleanBio.slice(0, 2000),
        specialties,
        availabilityStatus: editAvailability,
        updatedAt: serverTimestamp(),
      });

      const privRef = doc(db, 'advocatePrivateProfiles', targetId);
      if (activePrivateProfile) {
        await updateDoc(privRef, {
          email: cleanEmail.slice(0, 160),
          phone: cleanPhone.slice(0, 40),
          lskPractisingCert: cleanCert.slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(privRef, {
          advocateId: targetId,
          ownerUid: effectiveOwnerUid,
          email: cleanEmail.slice(0, 160),
          phone: cleanPhone.slice(0, 40),
          lskPractisingCert: cleanCert.slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      }

      const summaryText = `Status: ${editAvailability} | Role: ${cleanRole} | Specialties: ${specialties.join(', ')}`;

      await logAdvocateActivity({
        advocateId: targetId,
        advocateName: cleanName,
        ownerUid: effectiveOwnerUid,
        category: 'profile_edit',
        title: `Updated advocate profile & status (${editAvailability})`,
        description: `Edited professional profile info and chambers contact records. ${summaryText}`,
      });

      if (notifyAdminOnProfileSave && effectiveOwnerUid === user.uid) {
        const requestId = generateRecordId('req');
        await setDoc(doc(db, 'advocateRequests', requestId), {
          requestId,
          advocateId: targetId,
          advocateName: cleanName.slice(0, 120),
          ownerUid: effectiveOwnerUid,
          requestType: 'profile_update',
          subject: `Profile Info Update — ${cleanName}`,
          details: `Advocate updated their chambers directory bio, role, credentials, and private contact details for administrative verification.`,
          proposedChangesSummary: summaryText.slice(0, 1000),
          status: 'pending',
          adminNote: '',
          reviewedByEmail: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setNotice({
        type: 'success',
        text: notifyAdminOnProfileSave
          ? 'Profile updated, synced to directory, logged in activities, and submitted to Admin for review.'
          : 'Profile updated, synced to directory, and recorded in activity log.',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `advocatePublicProfiles/${targetId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Submit Advocate Request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePublicProfile) return;

    const cleanSubject = reqSubject.trim();
    const cleanDetails = reqDetails.trim();
    if (cleanSubject.length < 3 || cleanDetails.length < 5) {
      setNotice({
        type: 'error',
        text: 'Please provide a clear request subject (min 3 chars) and details (min 5 chars).',
      });
      return;
    }

    setBusyAction('create-request');
    const requestId = generateRecordId('req');
    try {
      await setDoc(doc(db, 'advocateRequests', requestId), {
        requestId,
        advocateId: activePublicProfile.advocateId,
        advocateName: activePublicProfile.name.slice(0, 120),
        ownerUid: user.uid,
        requestType: reqType,
        subject: cleanSubject.slice(0, 180),
        details: cleanDetails.slice(0, 2000),
        proposedChangesSummary: reqSummary.trim().slice(0, 1000),
        status: 'pending',
        adminNote: '',
        reviewedByEmail: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await logAdvocateActivity({
        advocateId: activePublicProfile.advocateId,
        advocateName: activePublicProfile.name,
        ownerUid: user.uid,
        category: 'request_submitted',
        title: `Submitted request: ${cleanSubject}`,
        description: `${REQUEST_TYPE_LABELS[reqType]} — ${cleanDetails}`,
      });

      setReqSubject('');
      setReqDetails('');
      setReqSummary('');
      setNotice({
        type: 'success',
        text: 'Request submitted to Managing Partner Admin oversight queue.',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `advocateRequests/${requestId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeletePendingRequest = async (reqDoc: AdvocateRequestDoc) => {
    setBusyAction(`del-req-${reqDoc.requestId}`);
    try {
      await deleteDoc(doc(db, 'advocateRequests', reqDoc.requestId));
      setNotice({ type: 'success', text: 'Pending request withdrawn.' });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `advocateRequests/${reqDoc.requestId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Admin Approve / Reject Request
  const handleAdminReviewRequest = async (
    reqDoc: AdvocateRequestDoc,
    decision: 'approved' | 'rejected'
  ) => {
    if (!user || !isAdmin) return;
    setBusyAction(`review-${reqDoc.requestId}`);
    const note = (adminReviewNotes[reqDoc.requestId] ?? reqDoc.adminNote ?? '').trim();
    try {
      await updateDoc(doc(db, 'advocateRequests', reqDoc.requestId), {
        status: decision,
        adminNote: note.slice(0, 1000),
        reviewedByEmail: (user.email || '').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      setNotice({
        type: 'success',
        text: `Request "${reqDoc.subject}" marked as ${decision.toUpperCase()}.`,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `advocateRequests/${reqDoc.requestId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Add Court Date
  const handleCreateCourtDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePublicProfile) return;

    const cleanMatter = cdMatterRef.trim();
    const cleanCase = cdCaseTitle.trim();
    const cleanForum = cdForum.trim();
    const cleanDate = cdDate.trim();
    const cleanTime = cdTime.trim();

    if (
      cleanMatter.length < 2 ||
      cleanCase.length < 3 ||
      cleanForum.length < 2 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ||
      cleanTime.length < 4
    ) {
      setNotice({
        type: 'error',
        text: 'Please provide matter reference, case title, court forum, YYYY-MM-DD date, and hearing time.',
      });
      return;
    }

    setBusyAction('create-cd');
    const courtDateId = generateRecordId('cd');
    try {
      await setDoc(doc(db, 'advocateCourtDates', courtDateId), {
        courtDateId,
        advocateId: activePublicProfile.advocateId,
        advocateName: activePublicProfile.name.slice(0, 120),
        ownerUid: user.uid,
        matterReference: cleanMatter.slice(0, 80),
        caseTitle: cleanCase.slice(0, 220),
        courtForum: cleanForum.slice(0, 160),
        courtRoom: cdRoom.trim().slice(0, 120),
        hearingDate: cleanDate,
        hearingTime: cleanTime.slice(0, 20),
        hearingType: cdType,
        status: 'scheduled',
        notes: cdNotes.trim().slice(0, 1500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await logAdvocateActivity({
        advocateId: activePublicProfile.advocateId,
        advocateName: activePublicProfile.name,
        ownerUid: user.uid,
        category: 'court_appearance',
        title: `Scheduled ${cdType}: ${cleanDate} (${cleanMatter})`,
        description: `${cleanCase} before ${cleanForum}${cdRoom ? `, ${cdRoom}` : ''} at ${cleanTime}.`,
        matterReference: cleanMatter,
      });

      setCdMatterRef('');
      setCdCaseTitle('');
      setCdNotes('');
      setNotice({
        type: 'success',
        text: 'Court date added to cause list and synced with Admin oversight.',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `advocateCourtDates/${courtDateId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateCourtDateStatus = async (
    cd: AdvocateCourtDateDoc,
    nextStatus: CourtDateStatus
  ) => {
    setBusyAction(`cd-${cd.courtDateId}`);
    try {
      await updateDoc(doc(db, 'advocateCourtDates', cd.courtDateId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (user) {
        await logAdvocateActivity({
          advocateId: cd.advocateId,
          advocateName: cd.advocateName,
          ownerUid: user.uid,
          category: 'court_appearance',
          title: `Court date marked ${nextStatus.toUpperCase()}: ${cd.matterReference}`,
          description: `${cd.caseTitle} (${cd.hearingDate}) updated to status "${nextStatus}".`,
          matterReference: cd.matterReference,
        });
      }
      setNotice({ type: 'success', text: `Court date status updated to ${nextStatus}.` });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `advocateCourtDates/${cd.courtDateId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCourtDate = async (cd: AdvocateCourtDateDoc) => {
    setBusyAction(`del-cd-${cd.courtDateId}`);
    try {
      await deleteDoc(doc(db, 'advocateCourtDates', cd.courtDateId));
      setNotice({ type: 'success', text: 'Court date entry removed.' });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `advocateCourtDates/${cd.courtDateId}`);
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  // Manual Activity Log
  const handleCreateManualActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePublicProfile) return;

    const cleanTitle = actTitle.trim();
    const cleanDesc = actDesc.trim();
    if (cleanTitle.length < 2 || cleanDesc.length < 2) {
      setNotice({
        type: 'error',
        text: 'Please provide an activity title and brief chambers description.',
      });
      return;
    }

    setBusyAction('create-activity');
    try {
      await logAdvocateActivity({
        advocateId: activePublicProfile.advocateId,
        advocateName: activePublicProfile.name,
        ownerUid: user.uid,
        category: actCategory,
        title: cleanTitle,
        description: cleanDesc,
        matterReference: actMatterRef.trim(),
      });
      setActTitle('');
      setActDesc('');
      setActMatterRef('');
      setNotice({
        type: 'success',
        text: 'Activity entry recorded in Chambers oversight log.',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'advocateActivities');
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setBusyAction(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Chambers Advocate and Admin Portal"
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#C5A880]/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-[#121A28] dark:text-[#E8EDF5]">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#F4EFE4] dark:bg-[#111826] border-b border-[#E4DCCF] dark:border-[#212C42] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C5A880]/15 border border-[#C5A880]/50 flex items-center justify-center text-[#8C6D3B] dark:text-[#C5A880] shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-cinzel font-bold tracking-wide text-[#121A28] dark:text-white truncate">
                  {language === 'sw'
                    ? 'Tovuti ya Mawakili na Usimamizi'
                    : 'Chambers Advocate & Admin Portal'}
                </h2>
                {user && isAdmin && (
                  <span className="px-2 py-0.5 rounded bg-[#C5A880] text-[#0A0E17] text-[10px] font-bold uppercase tracking-wider">
                    Managing Partner Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE] truncate">
                {user
                  ? `Signed in as ${user.displayName || user.email} (${user.email})`
                  : 'Sign in with Google to edit advocate profiles, requests, and court cause list.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && isAdmin && (
              <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#0A0F1A] border border-[#DFD4C1] dark:border-[#243047]">
                <button
                  type="button"
                  onClick={() => setViewMode('admin')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'admin'
                      ? 'bg-[#C5A880] text-[#0A0E17] shadow-sm'
                      : 'text-[#5C6A80] dark:text-[#8C98AE] hover:text-[#121A28] dark:hover:text-white'
                  }`}
                >
                  Admin Oversight
                  {pendingRequestCount > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.2 rounded bg-rose-600 text-white text-[10px] font-mono">
                      {pendingRequestCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('advocate')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    viewMode === 'advocate'
                      ? 'bg-[#C5A880] text-[#0A0E17] shadow-sm'
                      : 'text-[#5C6A80] dark:text-[#8C98AE] hover:text-[#121A28] dark:hover:text-white'
                  }`}
                >
                  My Advocate Portal
                </button>
              </div>
            )}

            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authActionPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#161F31] hover:bg-rose-500/10 border border-[#DFD4C1] dark:border-[#25324B] text-xs font-medium text-[#5C6A80] dark:text-[#A6B2C4] hover:text-rose-500 transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close portal"
              className="p-2 rounded-lg text-[#5C6A80] dark:text-[#8C98AE] hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#121A28] dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline Status Notice Banner */}
        {notice && (
          <div
            role="status"
            className={`px-5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border-b ${
              notice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {authLoading ? (
            <div className="py-20 text-center text-sm text-[#5C6A80] dark:text-[#8C98AE]">
              Verifying Chambers session...
            </div>
          ) : !user ? (
            /* Unauthenticated Sign-In Gate */
            <div className="max-w-lg mx-auto my-8 p-8 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] text-center space-y-5 shadow-lg">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#C5A880]/15 border border-[#C5A880]/40 flex items-center justify-center text-[#8C6D3B] dark:text-[#C5A880]">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-cinzel font-bold text-[#121A28] dark:text-white">
                  Advocate &amp; Admin Chambers Sign-In
                </h3>
                <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] leading-relaxed">
                  Authenticate with your verified Google account to edit your Chambers Counsel
                  profile, submit leave or cover requests, manage court cause dates, or review
                  firm-wide oversight as Managing Partner Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authActionPending}
                className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-[#C5A880] to-[#DFBE82] hover:brightness-105 text-[#0A0E17] font-semibold text-xs uppercase tracking-wider shadow-lg shadow-[#C5A880]/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {authActionPending ? 'Opening Google Sign-In...' : 'Sign In with Google'}
                </span>
              </button>
              <p className="text-[11px] text-[#6F7A8F] dark:text-[#78869E]">
                Protected by Firebase Authentication &amp; Chambers Role Security Rules.
              </p>
            </div>
          ) : !user.emailVerified ? (
            <div className="max-w-lg mx-auto my-8 p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <h3 className="text-base font-cinzel font-bold">Verified Email Required</h3>
              <p className="text-xs text-[#4A576D] dark:text-[#BAC5D6]">
                Your account email must be verified before modifying Chambers records. Please sign
                in with a verified Google Workspace or Gmail account.
              </p>
            </div>
          ) : viewMode === 'admin' && isAdmin ? (
            /* ==================== ADMIN OVERSIGHT CONSOLE ==================== */
            <div className="space-y-6">
              {/* Top KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40]">
                  <span className="text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE]">
                    Pending Requests
                  </span>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-2xl font-cinzel font-bold text-[#121A28] dark:text-white">
                      {pendingRequestCount}
                    </span>
                    <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                      of {requests.length} total
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40]">
                  <span className="text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE]">
                    Scheduled Court Dates
                  </span>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-2xl font-cinzel font-bold text-[#121A28] dark:text-white">
                      {courtDates.filter((c) => c.status === 'scheduled').length}
                    </span>
                    <span className="text-[11px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                      {courtDates.length} cause list
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40]">
                  <span className="text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE]">
                    Chambers Activities
                  </span>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-2xl font-cinzel font-bold text-[#121A28] dark:text-white">
                      {activities.length}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      Live audit
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40]">
                  <span className="text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE]">
                    Active Portal Seats
                  </span>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-cinzel font-bold text-[#121A28] dark:text-white">
                      {publicProfiles.length}
                    </span>
                    {publicProfiles.length < ADVOCATES.length && (
                      <button
                        type="button"
                        onClick={handleSeedFirmRoster}
                        disabled={busyAction === 'seed-roster'}
                        className="text-[11px] font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:underline cursor-pointer"
                      >
                        {busyAction === 'seed-roster' ? 'Syncing...' : '+ Sync Roster'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Admin Navigation Tabs & Global Filters */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#E4DCCF] dark:border-[#202B40]">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'requests', label: `Advocate Requests (${requests.length})`, icon: FileText },
                      { id: 'court-dates', label: `All Court Dates (${courtDates.length})`, icon: Calendar },
                      { id: 'activities', label: `Activities Log (${activities.length})`, icon: Activity },
                      { id: 'directory', label: `Counsel Roster (${publicProfiles.length})`, icon: UserCheck },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = adminTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAdminTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#C5A880] text-[#0A0E17] shadow-sm'
                            : 'bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-[#4A576D] dark:text-[#9BA5B7] hover:border-[#C5A880]/60'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Filter bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C98AE] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="Filter counsel, matter, forum..."
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs focus:outline-none focus:border-[#C5A880] w-52"
                    />
                  </div>
                  <select
                    value={adminAdvocateFilter}
                    onChange={(e) => setAdminAdvocateFilter(e.target.value)}
                    aria-label="Filter by advocate"
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs focus:outline-none focus:border-[#C5A880]"
                  >
                    <option value="all">All Advocates</option>
                    {advocateOptionsForFilter.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ADMIN TAB 1: ADVOCATE REQUESTS */}
              {adminTab === 'requests' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setAdminStatusFilter(status)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer border ${
                          adminStatusFilter === status
                            ? 'bg-[#121A28] dark:bg-[#C5A880] text-white dark:text-[#0A0E17] border-transparent'
                            : 'bg-white dark:bg-[#111826] border-[#E4DCCF] dark:border-[#222E44] text-[#5C6A80] dark:text-[#9BA5B7]'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  {filteredAdminRequests.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                      No advocate requests match your current filter. Requests submitted from any
                      advocate portal appear here immediately.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredAdminRequests.map((reqDoc) => (
                        <div
                          key={reqDoc.requestId}
                          className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                                  {reqDoc.subject}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    reqDoc.status === 'approved'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : reqDoc.status === 'rejected'
                                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {reqDoc.status}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#F4EFE4] dark:bg-[#1A2438] text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                                  {REQUEST_TYPE_LABELS[reqDoc.requestType]}
                                </span>
                              </div>
                              <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE] mt-1">
                                Submitted by <strong className="text-[#121A28] dark:text-white">{reqDoc.advocateName}</strong> ·{' '}
                                {formatTimestamp(reqDoc.createdAt)}
                              </p>
                            </div>
                          </div>

                          <p className="text-xs text-[#324056] dark:text-[#BAC5D6] leading-relaxed">
                            {reqDoc.details}
                          </p>

                          {reqDoc.proposedChangesSummary && (
                            <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#E4DCCF] dark:border-[#1E283C] text-[11px] font-mono text-[#8C6D3B] dark:text-[#DFBE82]">
                              Summary: {reqDoc.proposedChangesSummary}
                            </div>
                          )}

                          <div className="pt-2 border-t border-[#EFE8DA] dark:border-[#1E283C] flex flex-col md:flex-row md:items-center gap-3">
                            <input
                              type="text"
                              value={adminReviewNotes[reqDoc.requestId] ?? reqDoc.adminNote ?? ''}
                              onChange={(e) =>
                                setAdminReviewNotes((prev) => ({
                                  ...prev,
                                  [reqDoc.requestId]: e.target.value,
                                }))
                              }
                              placeholder="Add Managing Partner review note / direction..."
                              className="flex-1 px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#243047] text-xs focus:outline-none focus:border-[#C5A880]"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleAdminReviewRequest(reqDoc, 'approved')}
                                disabled={busyAction === `review-${reqDoc.requestId}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdminReviewRequest(reqDoc, 'rejected')}
                                disabled={busyAction === `review-${reqDoc.requestId}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                            </div>
                          </div>

                          {reqDoc.reviewedByEmail && (
                            <p className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE]">
                              Last reviewed by {reqDoc.reviewedByEmail} · Updated {formatTimestamp(reqDoc.updatedAt)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ADMIN TAB 2: ALL ADVOCATES COURT DATES */}
              {adminTab === 'court-dates' && (
                <div className="space-y-3">
                  {filteredAdminCourtDates.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                      No court dates recorded yet across advocates. Advocates can schedule court
                      hearings, mentions, and arbitral sessions inside their portal.
                    </div>
                  ) : (
                    filteredAdminCourtDates.map((cd) => (
                      <div
                        key={cd.courtDateId}
                        className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded bg-[#C5A880]/20 text-[#8C6D3B] dark:text-[#DFBE82] font-mono text-xs font-bold">
                              {cd.hearingDate} · {cd.hearingTime}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F4EFE4] dark:bg-[#1A2438] text-[10px] font-semibold uppercase">
                              {cd.hearingType}
                            </span>
                            <span className="font-mono text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                              {cd.matterReference}
                            </span>
                          </div>
                          <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                            {cd.caseTitle}
                          </h4>
                          <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7]">
                            Counsel: <strong className="text-[#121A28] dark:text-white">{cd.advocateName}</strong> ·{' '}
                            {cd.courtForum}
                            {cd.courtRoom ? ` (${cd.courtRoom})` : ''}
                          </p>
                          {cd.notes && (
                            <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE] italic">
                              Notes: {cd.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={cd.status}
                            onChange={(e) =>
                              handleUpdateCourtDateStatus(cd, e.target.value as CourtDateStatus)
                            }
                            aria-label={`Court date status for ${cd.matterReference}`}
                            className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs font-semibold capitalize"
                          >
                            {COURT_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteCourtDate(cd)}
                            className="p-2 rounded-lg text-[#6F7A8F] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Delete court date"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ADMIN TAB 3: ALL ADVOCATES ACTIVITIES LOG */}
              {adminTab === 'activities' && (
                <div className="space-y-3">
                  {filteredAdminActivities.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                      No advocate activities recorded yet. Profile edits, court date filings, and
                      chambers work appear here chronologically.
                    </div>
                  ) : (
                    filteredAdminActivities.map((act) => (
                      <div
                        key={act.activityId}
                        className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#C5A880]/15 text-[#8C6D3B] dark:text-[#DFBE82] text-[10px] font-semibold uppercase">
                              {ACTIVITY_CATEGORY_LABELS[act.category]}
                            </span>
                            <span className="text-xs font-semibold text-[#121A28] dark:text-white">
                              {act.advocateName}
                            </span>
                            {act.matterReference && (
                              <span className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE]">
                                · {act.matterReference}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#324056] dark:text-[#E2E8F0]">
                            {act.title}
                          </p>
                          <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] leading-relaxed">
                            {act.description}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-[#6F7A8F] dark:text-[#78869E] whitespace-nowrap shrink-0">
                          {formatTimestamp(act.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ADMIN TAB 4: COUNSEL ROSTER */}
              {adminTab === 'directory' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7]">
                      Live directory profiles synced across Chambers Portal and public team cards.
                    </p>
                    <button
                      type="button"
                      onClick={handleSeedFirmRoster}
                      disabled={busyAction === 'seed-roster'}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C5A880] text-[#0A0E17] text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {busyAction === 'seed-roster'
                          ? 'Syncing Firm Roster...'
                          : 'Seed Missing Firm Advocates'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {publicProfiles.map((prof) => {
                      const priv = privateProfiles.find((p) => p.advocateId === prof.advocateId);
                      return (
                        <div
                          key={prof.advocateId}
                          className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                                {prof.rollNumber}
                              </span>
                              <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                                {prof.name}
                              </h4>
                              <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                                {prof.title} — {prof.role}
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getAvailabilityBadgeClass(
                                prof.availabilityStatus
                              )}`}
                            >
                              {prof.availabilityStatus}
                            </span>
                          </div>
                          {priv && (
                            <p className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE]">
                              {priv.email} · {priv.phone} · {priv.lskPractisingCert}
                            </p>
                          )}
                          <div className="flex items-center justify-between pt-2 border-t border-[#EFE8DA] dark:border-[#1E283C] text-[11px]">
                            <span className="text-[#5C6A80] dark:text-[#8C98AE]">
                              {prof.ownerUid ? 'Seat Claimed by Advocate' : 'Unclaimed Seat'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAdvocateId(prof.advocateId);
                                setViewMode('advocate');
                                setAdvocateTab('profile');
                              }}
                              className="text-[#8C6D3B] dark:text-[#C5A880] font-semibold hover:underline cursor-pointer"
                            >
                              Edit Info &rarr;
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : !activePublicProfile ? (
            /* ==================== ADVOCATE SEAT CLAIM / ONBOARDING ==================== */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                  <UserCheck className="w-4 h-4" />
                  <span>Claim Existing Chambers Seat</span>
                </div>
                <h3 className="text-lg font-cinzel font-bold">
                  Link Your Official PAA Advocates Seat
                </h3>
                <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] leading-relaxed">
                  Select your profile from the Petersons Angwenyi &amp; Associates roll below to
                  unlock editing of your biography, specialties, private contact details, court
                  dates, and administrative requests.
                </p>

                <div className="space-y-3">
                  <select
                    value={claimSeedId}
                    onChange={(e) => setClaimSeedId(e.target.value)}
                    aria-label="Select Advocate Seat"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  >
                    <option value="">-- Choose an unclaimed Chambers seat --</option>
                    {claimableFirmSeats.map((adv) => (
                      <option key={adv.id} value={adv.id}>
                        {adv.name} ({adv.rollNumber}) — {adv.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleClaimSeededSeat}
                    disabled={!claimSeedId || busyAction === 'claim-seat'}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] font-semibold text-xs uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {busyAction === 'claim-seat'
                      ? 'Activating Advocate Portal...'
                      : 'Claim & Open My Advocate Portal'}
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleCreateCustomSeat}
                className="p-6 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-3"
              >
                <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                  <Plus className="w-4 h-4" />
                  <span>Or Register New Counsel Seat</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={customSeatName}
                    onChange={(e) => setCustomSeatName(e.target.value)}
                    placeholder="Full Name (e.g. Grace Njoroge)"
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={customSeatRoll}
                    onChange={(e) => setCustomSeatRoll(e.target.value)}
                    placeholder="LSK Roll No. (e.g. P.105/19204/21)"
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                  <input
                    type="text"
                    value={customSeatTitle}
                    onChange={(e) => setCustomSeatTitle(e.target.value)}
                    placeholder="Title (e.g. Associate)"
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                  <input
                    type="text"
                    value={customSeatRole}
                    onChange={(e) => setCustomSeatRole(e.target.value)}
                    placeholder="Practice Portfolio"
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                  <input
                    type="text"
                    value={customSeatPhone}
                    onChange={(e) => setCustomSeatPhone(e.target.value)}
                    placeholder="Direct Chambers Phone"
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                  <input
                    type="text"
                    value={customSeatCert}
                    onChange={(e) => setCustomSeatCert(e.target.value)}
                    placeholder="2026 LSK Practising Cert No."
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={customSeatCredentials}
                  onChange={(e) => setCustomSeatCredentials(e.target.value)}
                  placeholder="Academic Credentials"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                />
                <textarea
                  rows={2}
                  value={customSeatBio}
                  onChange={(e) => setCustomSeatBio(e.target.value)}
                  placeholder="Short Chambers Practice Biography"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'create-seat'}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#121A28] dark:bg-[#1C273D] hover:bg-[#C5A880] hover:text-[#0A0E17] text-white font-semibold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  {busyAction === 'create-seat' ? 'Creating Seat...' : 'Create Advocate Portal'}
                </button>
              </form>
            </div>
          ) : (
            /* ==================== ADVOCATE PERSONAL PORTAL ==================== */
            <div className="space-y-6">
              {/* Active Counsel Header & Tabs */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                      {activePublicProfile.rollNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getAvailabilityBadgeClass(
                        activePublicProfile.availabilityStatus
                      )}`}
                    >
                      {activePublicProfile.availabilityStatus}
                    </span>
                  </div>
                  <h3 className="text-lg font-cinzel font-bold text-[#121A28] dark:text-white mt-0.5">
                    {activePublicProfile.name}
                  </h3>
                  <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                    {activePublicProfile.title} &mdash; {activePublicProfile.role}
                  </p>
                </div>

                {(myPublicProfiles.length > 1 || (isAdmin && publicProfiles.length > 1)) && (
                  <select
                    value={activePublicProfile.advocateId}
                    onChange={(e) => setSelectedAdvocateId(e.target.value)}
                    aria-label="Switch Advocate Seat"
                    className="px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs font-semibold"
                  >
                    {(isAdmin ? publicProfiles : myPublicProfiles).map((p) => (
                      <option key={p.advocateId} value={p.advocateId}>
                        {p.name} ({p.rollNumber})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Advocate Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#E4DCCF] dark:border-[#202B40] pb-3">
                {(
                  [
                    { id: 'profile', label: 'Edit My Info', icon: Edit3 },
                    { id: 'requests', label: `My Requests (${myRequests.length})`, icon: FileText },
                    {
                      id: 'court-dates',
                      label: `My Court Dates (${myCourtDates.length})`,
                      icon: Calendar,
                    },
                    {
                      id: 'activities',
                      label: `Activity Log (${myActivities.length})`,
                      icon: Activity,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = advocateTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAdvocateTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#C5A880] text-[#0A0E17] shadow-sm'
                          : 'bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-[#4A576D] dark:text-[#9BA5B7] hover:border-[#C5A880]/60'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* ADVOCATE TAB 1: EDIT MY INFO */}
              {advocateTab === 'profile' && (
                <form
                  onSubmit={handleSaveAdvocateProfile}
                  className="p-6 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Chambers Availability
                      </label>
                      <select
                        value={editAvailability}
                        onChange={(e) => setEditAvailability(e.target.value as AvailabilityStatus)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      >
                        {AVAILABILITY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Rank / Title
                      </label>
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Practice Role / Department
                      </label>
                      <input
                        type="text"
                        required
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                      Academic &amp; Bar Credentials
                    </label>
                    <input
                      type="text"
                      required
                      value={editCredentials}
                      onChange={(e) => setEditCredentials(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                      Specialties (comma-separated, up to 10)
                    </label>
                    <input
                      type="text"
                      required
                      value={editSpecialtiesText}
                      onChange={(e) => setEditSpecialtiesText(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                      Public Chambers Biography
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs leading-relaxed"
                    />
                  </div>

                  {/* PII-Isolated Private Contact & LSK Cert Section */}
                  <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#E4DCCF] dark:border-[#1E283C] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#8C6D3B] dark:text-[#C5A880]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Private Contact &amp; LSK Practising Info (Visible Only to You &amp; Admin)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Chambers Email
                        </label>
                        <input
                          type="email"
                          required
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Direct Telephone
                        </label>
                        <input
                          type="text"
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          LSK Practising Certificate
                        </label>
                        <input
                          type="text"
                          required
                          value={editLskCert}
                          onChange={(e) => setEditLskCert(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[#4A576D] dark:text-[#9BA5B7] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyAdminOnProfileSave}
                        onChange={(e) => setNotifyAdminOnProfileSave(e.target.checked)}
                        className="accent-[#C5A880]"
                      />
                      <span>Also send a Profile Update notification request to Admin</span>
                    </label>

                    <button
                      type="submit"
                      disabled={busyAction === 'save-profile'}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C5A880] to-[#DFBE82] hover:brightness-105 text-[#0A0E17] font-semibold text-xs uppercase tracking-wider shadow-md cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'save-profile' ? 'Saving Changes...' : 'Save Advocate Info'}
                    </button>
                  </div>
                </form>
              )}

              {/* ADVOCATE TAB 2: MY REQUESTS */}
              {advocateTab === 'requests' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleCreateRequest}
                    className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-3 h-fit"
                  >
                    <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#C5A880]" />
                      <span>Submit Request to Admin</span>
                    </h4>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Request Category
                      </label>
                      <select
                        value={reqType}
                        onChange={(e) => setReqType(e.target.value as AdvocateRequestType)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      >
                        {Object.entries(REQUEST_TYPE_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Subject
                      </label>
                      <input
                        type="text"
                        required
                        value={reqSubject}
                        onChange={(e) => setReqSubject(e.target.value)}
                        placeholder="e.g. Counsel Cover for Milimani Mention"
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Details &amp; Grounds
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={reqDetails}
                        onChange={(e) => setReqDetails(e.target.value)}
                        placeholder="Provide full chambers context, dates, or file references..."
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Proposed Action / Change Summary (Optional)
                      </label>
                      <input
                        type="text"
                        value={reqSummary}
                        onChange={(e) => setReqSummary(e.target.value)}
                        placeholder="e.g. Brief David Otieno for 09:00 mention"
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create-request'}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] font-semibold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'create-request' ? 'Submitting...' : 'Send Request'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    {myRequests.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                        You have not submitted any chambers requests yet.
                      </div>
                    ) : (
                      myRequests.map((reqDoc) => (
                        <div
                          key={reqDoc.requestId}
                          className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-sm text-[#121A28] dark:text-white">
                                  {reqDoc.subject}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    reqDoc.status === 'approved'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : reqDoc.status === 'rejected'
                                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {reqDoc.status}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                                {REQUEST_TYPE_LABELS[reqDoc.requestType]} · {formatTimestamp(reqDoc.createdAt)}
                              </span>
                            </div>
                            {reqDoc.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleDeletePendingRequest(reqDoc)}
                                className="p-1.5 rounded-lg text-[#6F7A8F] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                title="Withdraw pending request"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-[#4A576D] dark:text-[#BAC5D6]">{reqDoc.details}</p>
                          {reqDoc.adminNote && (
                            <div className="p-2.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#E4DCCF] dark:border-[#1E283C] text-xs">
                              <strong className="text-[#8C6D3B] dark:text-[#C5A880]">
                                Admin Direction:
                              </strong>{' '}
                              {reqDoc.adminNote}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ADVOCATE TAB 3: MY COURT DATES */}
              {advocateTab === 'court-dates' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleCreateCourtDate}
                    className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-3 h-fit"
                  >
                    <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#C5A880]" />
                      <span>Add Court / Tribunal Date</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Matter Ref
                        </label>
                        <input
                          type="text"
                          required
                          value={cdMatterRef}
                          onChange={(e) => setCdMatterRef(e.target.value)}
                          placeholder="HCOMM/E412/2026"
                          className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Type
                        </label>
                        <select
                          value={cdType}
                          onChange={(e) => setCdType(e.target.value as CourtHearingType)}
                          className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        >
                          {HEARING_TYPE_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Case Title
                      </label>
                      <input
                        type="text"
                        required
                        value={cdCaseTitle}
                        onChange={(e) => setCdCaseTitle(e.target.value)}
                        placeholder="Consolidated Holdings Ltd v. Grid Authority"
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Court / Tribunal Forum
                      </label>
                      <input
                        type="text"
                        required
                        value={cdForum}
                        onChange={(e) => setCdForum(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          required
                          value={cdDate}
                          onChange={(e) => setCdDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Time
                        </label>
                        <input
                          type="text"
                          required
                          value={cdTime}
                          onChange={(e) => setCdTime(e.target.value)}
                          placeholder="09:00 EAT"
                          className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                          Court Room
                        </label>
                        <input
                          type="text"
                          value={cdRoom}
                          onChange={(e) => setCdRoom(e.target.value)}
                          placeholder="Court 4"
                          className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Cause List / Bench Notes
                      </label>
                      <textarea
                        rows={2}
                        value={cdNotes}
                        onChange={(e) => setCdNotes(e.target.value)}
                        placeholder="Virtual link, judge directions, witness readiness..."
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create-cd'}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] font-semibold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'create-cd' ? 'Adding Date...' : 'Save Court Date'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    {myCourtDates.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                        No court dates scheduled on your Chambers diary yet.
                      </div>
                    ) : (
                      myCourtDates.map((cd) => {
                        const isLocked =
                          !isAdmin && (cd.status === 'heard' || cd.status === 'settled');
                        return (
                          <div
                            key={cd.courtDateId}
                            className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-[#C5A880]/20 text-[#8C6D3B] dark:text-[#DFBE82] font-mono text-xs font-bold">
                                  {cd.hearingDate} · {cd.hearingTime}
                                </span>
                                <span className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE]">
                                  {cd.matterReference} · {cd.hearingType}
                                </span>
                              </div>
                              <h5 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                                {cd.caseTitle}
                              </h5>
                              <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7]">
                                {cd.courtForum}
                                {cd.courtRoom ? ` (${cd.courtRoom})` : ''}
                              </p>
                              {cd.notes && (
                                <p className="text-[11px] text-[#5C6A80] dark:text-[#8C98AE] italic">
                                  {cd.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={cd.status}
                                disabled={isLocked || busyAction === `cd-${cd.courtDateId}`}
                                onChange={(e) =>
                                  handleUpdateCourtDateStatus(
                                    cd,
                                    e.target.value as CourtDateStatus
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs font-semibold capitalize disabled:opacity-60"
                              >
                                {COURT_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCourtDate(cd)}
                                  className="p-1.5 rounded-lg text-[#6F7A8F] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                  title="Delete court date"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ADVOCATE TAB 4: ACTIVITY LOG */}
              {advocateTab === 'activities' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleCreateManualActivity}
                    className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] space-y-3 h-fit"
                  >
                    <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[#C5A880]" />
                      <span>Log Chambers Work</span>
                    </h4>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Activity Category
                      </label>
                      <select
                        value={actCategory}
                        onChange={(e) => setActCategory(e.target.value as AdvocateActivityCategory)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      >
                        <option value="pleading_filed">Pleading / Submission Filed</option>
                        <option value="client_conference">Client Conference</option>
                        <option value="court_appearance">Court Attendance Note</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Matter Reference (Optional)
                      </label>
                      <input
                        type="text"
                        value={actMatterRef}
                        onChange={(e) => setActMatterRef(e.target.value)}
                        placeholder="PAA/2026/HC-8941"
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Activity Title
                      </label>
                      <input
                        type="text"
                        required
                        value={actTitle}
                        onChange={(e) => setActTitle(e.target.value)}
                        placeholder="e.g. Filed Supplementary Affidavit on CTS"
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                        Summary Note
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={actDesc}
                        onChange={(e) => setActDesc(e.target.value)}
                        placeholder="Brief summary visible in Managing Partner oversight..."
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create-activity'}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] font-semibold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'create-activity' ? 'Recording...' : 'Record Activity'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    {myActivities.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                        Your activity log will record profile edits, court date filings, and work
                        submitted here.
                      </div>
                    ) : (
                      myActivities.map((act) => (
                        <div
                          key={act.activityId}
                          className="p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#C5A880]/15 text-[#8C6D3B] dark:text-[#DFBE82] text-[10px] font-semibold uppercase">
                                {ACTIVITY_CATEGORY_LABELS[act.category]}
                              </span>
                              {act.matterReference && (
                                <span className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE]">
                                  {act.matterReference}
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-[#121A28] dark:text-white">
                              {act.title}
                            </p>
                            <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7]">
                              {act.description}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono text-[#6F7A8F] dark:text-[#78869E] whitespace-nowrap shrink-0 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{formatTimestamp(act.createdAt)}</span>
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
