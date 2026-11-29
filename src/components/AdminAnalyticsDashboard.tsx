import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import {
  FileText,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Scale,
  BarChart3,
} from 'lucide-react';
import { ADVOCATES } from '../data/firmData';
import {
  DOCUMENT_STAGES,
  DOCUMENT_STAGE_PROGRESS,
  type AdvocateActivityDoc,
  type AdvocateCourtDateDoc,
  type AdvocateDocumentDoc,
  type AdvocatePublicProfileDoc,
  type AdvocateRequestDoc,
  type CaseUrgency,
  type CourtDateStatus,
  type CourtHearingType,
  type DocumentCategory,
  type DocumentLifecycleStage,
} from '../firebase';
import { UrgentCourtAlertsWidget } from './UrgentCourtAlertsWidget';

export type AdminDashboardSection = 'analytics' | 'documents' | 'calendar';

interface AdminAnalyticsDashboardProps {
  section: AdminDashboardSection;
  documents: AdvocateDocumentDoc[];
  courtDates: AdvocateCourtDateDoc[];
  activities: AdvocateActivityDoc[];
  requests: AdvocateRequestDoc[];
  publicProfiles: AdvocatePublicProfileDoc[];
  advocateOptions: Array<{ id: string; name: string }>;
  advocateFilter: string;
  searchFilter: string;
  busyAction: string | null;
  onCreateDocument: (payload: {
    advocateId: string;
    advocateName: string;
    matterReference: string;
    title: string;
    docType: DocumentCategory;
    stage: DocumentLifecycleStage;
    urgency: CaseUrgency;
    dueDate: string;
    notes: string;
  }) => Promise<void>;
  onUpdateDocumentStage: (
    docItem: AdvocateDocumentDoc,
    nextStage: DocumentLifecycleStage
  ) => Promise<void>;
  onDeleteDocument: (docItem: AdvocateDocumentDoc) => Promise<void>;
  onCreateCourtDate: (payload: {
    advocateId: string;
    advocateName: string;
    matterReference: string;
    caseTitle: string;
    courtForum: string;
    courtRoom: string;
    hearingDate: string;
    hearingTime: string;
    hearingType: CourtHearingType;
    urgency: CaseUrgency;
    notes: string;
  }) => Promise<void>;
  onUpdateCourtDateStatus: (
    cd: AdvocateCourtDateDoc,
    nextStatus: CourtDateStatus
  ) => Promise<void>;
  onUpdateCourtDateUrgency: (
    cd: AdvocateCourtDateDoc,
    nextUrgency: CaseUrgency
  ) => Promise<void>;
  onSeedSampleChambersData: () => Promise<void>;
  onNavigateSection?: (section: AdminDashboardSection) => void;
}

const URGENCY_LABELS: Record<CaseUrgency, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const URGENCY_COLORS: Record<CaseUrgency, string> = {
  critical: '#DC2626',
  high: '#D97706',
  medium: '#0284C7',
  low: '#16A34A',
};

const URGENCY_STYLES: Record<CaseUrgency, string> = {
  critical:
    'bg-rose-600/12 text-rose-700 dark:text-rose-300 border-rose-500/45',
  high: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/45',
  medium: 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/45',
  low: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/45',
};

const DOC_CATEGORIES: DocumentCategory[] = [
  'Legal Brief',
  'Contract',
  'Court Filing',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function shortAdvocateName(name: string): string {
  const clean = name.replace(/,.*$/, '').replace(/^Dr\.\s*/i, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return clean;
  return `${parts[0]} ${parts[1][0]}.`;
}

export function inferCourtDateUrgency(cd: AdvocateCourtDateDoc): CaseUrgency {
  if (cd.urgency) return cd.urgency;
  if (cd.status === 'heard' || cd.status === 'settled') return 'low';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${cd.hearingDate}T00:00:00`);
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 2) return 'critical';
  if (diffDays <= 7 || cd.hearingType === 'Hearing' || cd.hearingType === 'Ruling') {
    return 'high';
  }
  if (diffDays <= 21) return 'medium';
  return 'low';
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface LifecycleProgressBarProps {
  stage: DocumentLifecycleStage;
  progressPercent: number;
  urgency: CaseUrgency;
}

const LifecycleProgressBar: React.FC<LifecycleProgressBarProps> = ({
  stage,
  progressPercent,
  urgency,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const barColor =
    clamped === 100
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : urgency === 'critical'
        ? 'bg-rose-600 dark:bg-rose-500'
        : urgency === 'high'
          ? 'bg-amber-600 dark:bg-amber-500'
          : 'bg-[#C5A880]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[#121A28] dark:text-[#E8EDF5]">
          {stage}
        </span>
        <span className="font-mono tabular-nums font-semibold text-[#8C6D3B] dark:text-[#DFBE82]">
          {clamped}%
        </span>
      </div>
      <div
        className="w-full h-2 rounded-full bg-[#EAE2D2] dark:bg-[#1A2438] overflow-hidden"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Document lifecycle progress: ${stage} (${clamped}%)`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-1 text-[10px] text-[#5C6A80] dark:text-[#7F8CA3]">
        {DOCUMENT_STAGES.map((step) => {
          const stepThreshold = DOCUMENT_STAGE_PROGRESS[step];
          const reached = clamped >= stepThreshold;
          return (
            <span
              key={step}
              className={`truncate ${
                reached ? 'font-semibold text-[#121A28] dark:text-[#E8EDF5]' : ''
              }`}
              title={step}
            >
              {step === 'Client Sign-Off'
                ? 'Sign-Off'
                : step === 'Partner Review'
                  ? 'Review'
                  : step === 'Filed & Served'
                    ? 'Served'
                    : step}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const AdminAnalyticsDashboard: React.FC<AdminAnalyticsDashboardProps> = ({
  section,
  documents,
  courtDates,
  activities,
  requests,
  advocateOptions,
  advocateFilter,
  searchFilter,
  busyAction,
  onCreateDocument,
  onUpdateDocumentStage,
  onDeleteDocument,
  onCreateCourtDate,
  onUpdateCourtDateStatus,
  onUpdateCourtDateUrgency,
  onSeedSampleChambersData,
  onNavigateSection,
}) => {
  // Document Tracker filters & new document form
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | DocumentCategory>('all');
  const [docStageFilter, setDocStageFilter] = useState<'all' | DocumentLifecycleStage>('all');
  const [showAddDocForm, setShowAddDocForm] = useState(false);

  const [newDocAdvocateId, setNewDocAdvocateId] = useState(
    advocateOptions[0]?.id || ADVOCATES[0].id
  );
  const [newDocMatterRef, setNewDocMatterRef] = useState('');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState<DocumentCategory>('Legal Brief');
  const [newDocStage, setNewDocStage] = useState<DocumentLifecycleStage>('Drafting');
  const [newDocUrgency, setNewDocUrgency] = useState<CaseUrgency>('high');
  const [newDocDueDate, setNewDocDueDate] = useState(() => {
    const d = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    return toIsoDate(d);
  });
  const [newDocNotes, setNewDocNotes] = useState('');

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayIso, setSelectedDayIso] = useState<string>(() => toIsoDate(new Date()));
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | CaseUrgency>('all');
  const [showAddCourtForm, setShowAddCourtForm] = useState(false);

  const [newCdAdvocateId, setNewCdAdvocateId] = useState(
    advocateOptions[0]?.id || ADVOCATES[0].id
  );
  const [newCdMatterRef, setNewCdMatterRef] = useState('');
  const [newCdCaseTitle, setNewCdCaseTitle] = useState('');
  const [newCdForum, setNewCdForum] = useState(
    'High Court of Kenya (Milimani Commercial Division)'
  );
  const [newCdRoom, setNewCdRoom] = useState('Courtroom 4');
  const [newCdDate, setNewCdDate] = useState(() => toIsoDate(new Date(Date.now() + 4 * 86400000)));
  const [newCdTime, setNewCdTime] = useState('09:00 EAT');
  const [newCdType, setNewCdType] = useState<CourtHearingType>('Hearing');
  const [newCdUrgency, setNewCdUrgency] = useState<CaseUrgency>('high');
  const [newCdNotes, setNewCdNotes] = useState('');

  const normalizedQuery = searchFilter.trim().toLowerCase();

  // Scoped datasets
  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (advocateFilter !== 'all' && d.advocateId !== advocateFilter) return false;
      if (docTypeFilter !== 'all' && d.docType !== docTypeFilter) return false;
      if (docStageFilter !== 'all' && d.stage !== docStageFilter) return false;
      if (
        normalizedQuery &&
        !`${d.advocateName} ${d.matterReference} ${d.title} ${d.docType} ${d.stage}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [documents, advocateFilter, docTypeFilter, docStageFilter, normalizedQuery]);

  const filteredCourtDates = useMemo(() => {
    return courtDates.filter((c) => {
      if (advocateFilter !== 'all' && c.advocateId !== advocateFilter) return false;
      const u = inferCourtDateUrgency(c);
      if (urgencyFilter !== 'all' && u !== urgencyFilter) return false;
      if (
        normalizedQuery &&
        !`${c.advocateName} ${c.matterReference} ${c.caseTitle} ${c.courtForum}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [courtDates, advocateFilter, urgencyFilter, normalizedQuery]);

  // ==================== RECHARTS DATA AGGREGATIONS ====================
  const advocateChartData = useMemo(() => {
    const roster =
      advocateFilter !== 'all'
        ? advocateOptions.filter((a) => a.id === advocateFilter)
        : advocateOptions;

    return roster.map((adv) => {
      const pendingCourtDates = courtDates.filter(
        (c) => c.advocateId === adv.id && c.status === 'scheduled'
      ).length;

      const docUpdatesCount =
        documents.filter((d) => d.advocateId === adv.id).length +
        activities.filter(
          (a) =>
            a.advocateId === adv.id &&
            (a.category === 'document_update' || a.category === 'pleading_filed')
        ).length;

      const openRequests = requests.filter(
        (r) => r.advocateId === adv.id && r.status === 'pending'
      ).length;

      const totalActivities = activities.filter((a) => a.advocateId === adv.id).length;

      return {
        advocateId: adv.id,
        name: shortAdvocateName(adv.name),
        fullName: adv.name,
        pendingCourtDates,
        docUpdatesCount,
        openRequests,
        totalActivities,
      };
    });
  }, [advocateOptions, advocateFilter, courtDates, documents, activities, requests]);

  const lifecycleStageData = useMemo(() => {
    const stageColors: Record<DocumentLifecycleStage, string> = {
      Drafting: '#64748B',
      'Partner Review': '#D97706',
      'Client Sign-Off': '#0284C7',
      'CTS Filing': '#C5A880',
      'Filed & Served': '#16A34A',
    };
    return DOCUMENT_STAGES.map((stage) => ({
      name: stage,
      value: documents.filter(
        (d) =>
          (advocateFilter === 'all' || d.advocateId === advocateFilter) &&
          d.stage === stage
      ).length,
      color: stageColors[stage],
    }));
  }, [documents, advocateFilter]);

  const urgencyChartData = useMemo(() => {
    const buckets: Record<CaseUrgency, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    courtDates
      .filter(
        (c) =>
          (advocateFilter === 'all' || c.advocateId === advocateFilter) &&
          c.status === 'scheduled'
      )
      .forEach((c) => {
        buckets[inferCourtDateUrgency(c)] += 1;
      });

    return (['critical', 'high', 'medium', 'low'] as CaseUrgency[]).map((u) => ({
      urgency: URGENCY_LABELS[u],
      count: buckets[u],
      fill: URGENCY_COLORS[u],
    }));
  }, [courtDates, advocateFilter]);

  // Weekly / chronological activity & court volume curve for AreaChart
  const activityMixTimeline = useMemo(() => {
    const map = new Map<
      string,
      { label: string; activities: number; courtHearings: number }
    >();

    // Build next/recent 6 hearing dates + recent activity dates merged cleanly
    activities
      .filter((a) => advocateFilter === 'all' || a.advocateId === advocateFilter)
      .forEach((a) => {
        const dt =
          a.createdAt && typeof a.createdAt.toDate === 'function'
            ? a.createdAt.toDate()
            : new Date();
        const key = toIsoDate(dt);
        const existing = map.get(key) || {
          label: key.slice(5),
          activities: 0,
          courtHearings: 0,
        };
        existing.activities += 1;
        map.set(key, existing);
      });

    courtDates
      .filter((c) => advocateFilter === 'all' || c.advocateId === advocateFilter)
      .forEach((c) => {
        const key = c.hearingDate;
        const existing = map.get(key) || {
          label: key.slice(5),
          activities: 0,
          courtHearings: 0,
        };
        existing.courtHearings += 1;
        map.set(key, existing);
      });

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 10)
      .map(([, val]) => val);
  }, [activities, courtDates, advocateFilter]);

  // Per-advocate Document Lifecycle Summary
  const perAdvocateDocSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        advocateId: string;
        advocateName: string;
        docs: AdvocateDocumentDoc[];
        avgProgress: number;
      }
    >();

    filteredDocuments.forEach((docItem) => {
      const current = map.get(docItem.advocateId) || {
        advocateId: docItem.advocateId,
        advocateName: docItem.advocateName,
        docs: [],
        avgProgress: 0,
      };
      current.docs.push(docItem);
      map.set(docItem.advocateId, current);
    });

    return Array.from(map.values()).map((entry) => {
      const total = entry.docs.reduce((sum, d) => sum + d.progressPercent, 0);
      return {
        ...entry,
        avgProgress: entry.docs.length > 0 ? Math.round(total / entry.docs.length) : 0,
      };
    });
  }, [filteredDocuments]);

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Monday-first grid offset (0 = Mon .. 6 = Sun)
    const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(year, month, 1 - startWeekday + i);
      cells.push({
        iso: toIsoDate(cellDate),
        dayNum: cellDate.getDate(),
        inMonth: cellDate.getMonth() === month,
      });
    }
    return cells;
  }, [calendarMonth]);

  const courtDatesByDay = useMemo(() => {
    const map = new Map<string, AdvocateCourtDateDoc[]>();
    filteredCourtDates.forEach((cd) => {
      const list = map.get(cd.hearingDate) || [];
      list.push(cd);
      map.set(cd.hearingDate, list);
    });
    return map;
  }, [filteredCourtDates]);

  const selectedDayEvents = useMemo(() => {
    return courtDatesByDay.get(selectedDayIso) || [];
  }, [courtDatesByDay, selectedDayIso]);

  const upcomingSortedDates = useMemo(() => {
    const todayIso = toIsoDate(new Date());
    return [...filteredCourtDates]
      .filter((c) => c.status === 'scheduled' && c.hearingDate >= todayIso)
      .sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
  }, [filteredCourtDates]);

  const hasMinimalData =
    documents.length === 0 && courtDates.length === 0 && activities.length === 0;

  const handleSubmitNewDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const adv = advocateOptions.find((a) => a.id === newDocAdvocateId);
    if (!adv || newDocMatterRef.trim().length < 2 || newDocTitle.trim().length < 3) {
      return;
    }
    await onCreateDocument({
      advocateId: adv.id,
      advocateName: adv.name,
      matterReference: newDocMatterRef.trim(),
      title: newDocTitle.trim(),
      docType: newDocType,
      stage: newDocStage,
      urgency: newDocUrgency,
      dueDate: newDocDueDate,
      notes: newDocNotes.trim(),
    });
    setNewDocMatterRef('');
    setNewDocTitle('');
    setNewDocNotes('');
    setShowAddDocForm(false);
  };

  const handleSubmitNewCourtDate = async (e: React.FormEvent) => {
    e.preventDefault();
    const adv = advocateOptions.find((a) => a.id === newCdAdvocateId);
    if (
      !adv ||
      newCdMatterRef.trim().length < 2 ||
      newCdCaseTitle.trim().length < 3 ||
      newCdForum.trim().length < 2
    ) {
      return;
    }
    await onCreateCourtDate({
      advocateId: adv.id,
      advocateName: adv.name,
      matterReference: newCdMatterRef.trim(),
      caseTitle: newCdCaseTitle.trim(),
      courtForum: newCdForum.trim(),
      courtRoom: newCdRoom.trim(),
      hearingDate: newCdDate,
      hearingTime: newCdTime.trim(),
      hearingType: newCdType,
      urgency: newCdUrgency,
      notes: newCdNotes.trim(),
    });
    setNewCdMatterRef('');
    setNewCdCaseTitle('');
    setNewCdNotes('');
    setShowAddCourtForm(false);
  };

  const jumpToEarliestScheduled = () => {
    const first = upcomingSortedDates[0] || filteredCourtDates[0];
    if (!first) return;
    const d = new Date(`${first.hearingDate}T00:00:00`);
    setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedDayIso(first.hearingDate);
  };

  const avgLifecycleCompletion = useMemo(() => {
    if (filteredDocuments.length === 0) return 0;
    const sum = filteredDocuments.reduce((acc, d) => acc + d.progressPercent, 0);
    return Math.round(sum / filteredDocuments.length);
  }, [filteredDocuments]);

  const handleInspectDateOnCalendar = (isoDate: string) => {
    const d = new Date(`${isoDate}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
    setSelectedDayIso(isoDate);
    onNavigateSection?.('calendar');
  };

  const monthLabel = calendarMonth.toLocaleDateString('en-KE', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <UrgentCourtAlertsWidget
        courtDates={courtDates}
        advocateFilter={advocateFilter}
        searchFilter={searchFilter}
        onInspectDateOnCalendar={handleInspectDateOnCalendar}
      />

      {/* ==================== VIEW 1: RECHARTS GRAPHICAL ANALYTICS OVERVIEW ==================== */}
      {section === 'analytics' && (
        <div className="space-y-6">
        {hasMinimalData && (
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#C5A880]/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                Initialize Sample Chambers Cause List, Legal Briefs &amp; Activity Logs
              </h3>
              <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] max-w-2xl">
                Populate live sample records across counsel (court hearings, filing deadlines, legal
                briefs, contracts, and activity logs) to inspect graphical Recharts analytics,
                document lifecycle progress bars, and the urgency-coded court calendar immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={onSeedSampleChambersData}
              disabled={busyAction === 'seed-dashboard'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {busyAction === 'seed-dashboard'
                  ? 'Seeding Chambers Data...'
                  : 'Populate Sample Chambers Data'}
              </span>
            </button>
          </div>
        )}

        {/* Executive Recharts Charts Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Primary Chart: Advocate Activity, Document Updates & Pending Court Dates */}
          <div className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#C5A880]" />
                  <span>Advocate Workload: Document Updates &amp; Pending Court Dates</span>
                </h3>
                <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE] mt-0.5">
                  Comparison across Chambers Counsel of scheduled court appearances, active document
                  updates, and open admin requests.
                </p>
              </div>
              {!hasMinimalData && documents.length < 3 && (
                <button
                  type="button"
                  onClick={onSeedSampleChambersData}
                  disabled={busyAction === 'seed-dashboard'}
                  className="text-[11px] font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  + Add Sample Chambers Data
                </button>
              )}
            </div>

            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={advocateChartData}
                  margin={{ top: 10, right: 12, left: -16, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148,163,184,0.2)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#8C98AE', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#8C98AE', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(197, 168, 128, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0D131F',
                      borderColor: 'rgba(197,168,128,0.4)',
                      borderRadius: '12px',
                      color: '#E8EDF5',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="docUpdatesCount"
                    name="Document Updates"
                    fill="#C5A880"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="pendingCourtDates"
                    name="Pending Court Dates"
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="openRequests"
                    name="Open Requests"
                    fill="#0284C7"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Secondary Charts Column: Document Lifecycle Mix + Urgency Distribution */}
          <div className="xl:col-span-5 grid grid-cols-1 gap-6">
            {/* Document Lifecycle Stage Breakdown */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                    Document Lifecycle Stages
                  </h3>
                  <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                    Average completion across {filteredDocuments.length} tracked briefs, contracts
                    &amp; filings:{' '}
                    <span className="font-mono tabular-nums font-bold text-[#8C6D3B] dark:text-[#DFBE82]">
                      {avgLifecycleCompletion}%
                    </span>
                  </p>
                </div>
                {onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('documents')}
                    className="text-xs font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Tracker &rarr;
                  </button>
                )}
              </div>

              {filteredDocuments.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                  No legal briefs, contracts, or filings tracked yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                  <div className="w-full h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={lifecycleStageData.filter((d) => d.value > 0)}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={36}
                          outerRadius={62}
                          paddingAngle={3}
                        >
                          {lifecycleStageData
                            .filter((d) => d.value > 0)
                            .map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0D131F',
                            borderColor: 'rgba(197,168,128,0.4)',
                            borderRadius: '10px',
                            color: '#E8EDF5',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {lifecycleStageData.map((s) => (
                      <div key={s.name} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 truncate text-[#4A576D] dark:text-[#BAC5D6]">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#121A28] dark:text-white">
                          {s.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Upcoming Court Dates by Case Urgency */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                    Pending Court Urgency Profile
                  </h3>
                  <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                    Scheduled appearances &amp; filing deadlines grouped by urgency
                  </p>
                </div>
                {onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('calendar')}
                    className="text-xs font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Calendar &rarr;
                  </button>
                )}
              </div>

              <div className="w-full h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={urgencyChartData}
                    layout="vertical"
                    margin={{ top: 2, right: 16, left: 6, bottom: 2 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.15)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#8C98AE', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="urgency"
                      width={60}
                      tick={{ fill: '#8C98AE', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D131F',
                        borderColor: 'rgba(197,168,128,0.4)',
                        borderRadius: '10px',
                        color: '#E8EDF5',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Court Dates" radius={[0, 4, 4, 0]}>
                      {urgencyChartData.map((entry) => (
                        <Cell key={entry.urgency} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Chronological Activity & Hearing Velocity AreaChart */}
        {activityMixTimeline.length > 0 && (
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-3">
            <div>
              <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
                Chambers Activity &amp; Hearing Cadence
              </h3>
              <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                Timeline of recorded chambers activities and scheduled court dates across dates.
              </p>
            </div>
            <div className="w-full h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={activityMixTimeline}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#8C98AE', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#8C98AE', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D131F',
                      borderColor: 'rgba(197,168,128,0.4)',
                      borderRadius: '10px',
                      color: '#E8EDF5',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area
                    type="monotone"
                    dataKey="activities"
                    name="Chambers Activities"
                    stroke="#0284C7"
                    fill="rgba(2, 132, 199, 0.18)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="courtHearings"
                    name="Scheduled Court Dates"
                    stroke="#C5A880"
                    fill="rgba(197, 168, 128, 0.22)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        </div>
      )}

      {/* ==================== VIEW 2: DOCUMENT LIFECYCLE TRACKER ==================== */}
      {section === 'documents' && (
        <div className="space-y-6">
          {/* Controls & Filters Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', ...DOC_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setDocTypeFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  docTypeFilter === cat
                    ? 'bg-[#121A28] dark:bg-[#C5A880] text-white dark:text-[#0A0E17] border-transparent'
                    : 'bg-white dark:bg-[#111826] border-[#E4DCCF] dark:border-[#222E44] text-[#4A576D] dark:text-[#9BA5B7]'
                }`}
              >
                {cat === 'all' ? 'All Document Types' : `${cat}s`}
              </button>
            ))}

            <select
              value={docStageFilter}
              onChange={(e) =>
                setDocStageFilter(e.target.value as 'all' | DocumentLifecycleStage)
              }
              aria-label="Filter documents by lifecycle stage"
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            >
              <option value="all">All Lifecycle Stages</option>
              {DOCUMENT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st} ({DOCUMENT_STAGE_PROGRESS[st]}%)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {documents.length === 0 && (
              <button
                type="button"
                onClick={onSeedSampleChambersData}
                disabled={busyAction === 'seed-dashboard'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#111826] border border-[#C5A880]/50 text-xs font-semibold text-[#8C6D3B] dark:text-[#C5A880] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Seed Sample Briefs</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddDocForm((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddDocForm ? 'Close Form' : 'Track Document'}</span>
            </button>
          </div>
        </div>

        {/* Inline Add Document Lifecycle Form */}
        {showAddDocForm && (
          <form
            onSubmit={handleSubmitNewDocument}
            className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#C5A880]/45 space-y-4"
          >
            <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
              Register Legal Brief, Contract, or Court Filing
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Assigned Advocate
                </label>
                <select
                  value={newDocAdvocateId}
                  onChange={(e) => setNewDocAdvocateId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                >
                  {advocateOptions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Matter Reference
                </label>
                <input
                  type="text"
                  required
                  value={newDocMatterRef}
                  onChange={(e) => setNewDocMatterRef(e.target.value)}
                  placeholder="PAA/2026/HC-8941"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Document Type
                </label>
                <select
                  value={newDocType}
                  onChange={(e) => setNewDocType(e.target.value as DocumentCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                >
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Initial Stage
                </label>
                <select
                  value={newDocStage}
                  onChange={(e) => setNewDocStage(e.target.value as DocumentLifecycleStage)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                >
                  {DOCUMENT_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st} ({DOCUMENT_STAGE_PROGRESS[st]}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  required
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="e.g. Written Submissions on Preliminary Objection"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Case Urgency
                </label>
                <select
                  value={newDocUrgency}
                  onChange={(e) => setNewDocUrgency(e.target.value as CaseUrgency)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] uppercase text-[#5C6A80] dark:text-[#8C98AE] mb-1">
                  Filing / Review Due Date
                </label>
                <input
                  type="date"
                  required
                  value={newDocDueDate}
                  onChange={(e) => setNewDocDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                value={newDocNotes}
                onChange={(e) => setNewDocNotes(e.target.value)}
                placeholder="Instructions or partner review notes..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
              />
              <button
                type="submit"
                disabled={busyAction === 'create-doc'}
                className="px-5 py-2 rounded-xl bg-[#121A28] dark:bg-[#C5A880] text-white dark:text-[#0A0E17] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'create-doc' ? 'Saving...' : 'Create Tracked Document'}
              </button>
            </div>
          </form>
        )}

        {/* Per-Advocate Lifecycle Tracker Cards */}
        {perAdvocateDocSummary.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] text-center space-y-3">
            <FileText className="w-8 h-8 text-[#C5A880] mx-auto" />
            <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
              No legal briefs, contracts, or filings match the selected filters.
            </p>
            <button
              type="button"
              onClick={() => setShowAddDocForm(true)}
              className="px-4 py-2 rounded-xl bg-[#C5A880] text-[#0A0E17] text-xs font-semibold cursor-pointer"
            >
              Track First Document
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {perAdvocateDocSummary.map((group) => (
              <div
                key={group.advocateId}
                className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-4"
              >
                {/* Advocate Header + Overall Progress Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-[#EFE8DA] dark:border-[#1E283C]">
                  <div>
                    <h4 className="font-cinzel font-bold text-base text-[#121A28] dark:text-white">
                      {group.advocateName}
                    </h4>
                    <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                      {group.docs.length} tracked deliverable
                      {group.docs.length === 1 ? '' : 's'} ·{' '}
                      <span className="font-mono tabular-nums">
                        {group.docs.filter((d) => d.stage === 'Filed & Served').length} completed
                      </span>
                    </p>
                  </div>

                  <div className="w-full md:w-72 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#5C6A80] dark:text-[#8C98AE]">
                        Portfolio Completion
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#8C6D3B] dark:text-[#DFBE82]">
                        {group.avgProgress}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#EAE2D2] dark:bg-[#1A2438] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C5A880] transition-all duration-300"
                        style={{ width: `${group.avgProgress}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Documents Table / Lifecycle Rows */}
                <div className="divide-y divide-[#EFE8DA] dark:divide-[#1E283C]">
                  {group.docs.map((docItem) => (
                    <div
                      key={docItem.docId}
                      className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                    >
                      <div className="lg:col-span-5 space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C6A80] dark:text-[#8C98AE]">
                          <span className="font-semibold text-[#8C6D3B] dark:text-[#C5A880]">
                            {docItem.docType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{docItem.matterReference}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Due {docItem.dueDate}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#121A28] dark:text-white truncate">
                          {docItem.title}
                        </p>
                        {docItem.notes && (
                          <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] line-clamp-1">
                            {docItem.notes}
                          </p>
                        )}
                      </div>

                      <div className="lg:col-span-4">
                        <LifecycleProgressBar
                          stage={docItem.stage}
                          progressPercent={docItem.progressPercent}
                          urgency={docItem.urgency}
                        />
                      </div>

                      <div className="lg:col-span-3 flex items-center justify-end gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap ${URGENCY_STYLES[docItem.urgency]}`}
                        >
                          {URGENCY_LABELS[docItem.urgency]}
                        </span>
                        <select
                          value={docItem.stage}
                          disabled={busyAction === `doc-${docItem.docId}`}
                          onChange={(e) =>
                            onUpdateDocumentStage(
                              docItem,
                              e.target.value as DocumentLifecycleStage
                            )
                          }
                          aria-label={`Lifecycle stage for ${docItem.title}`}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs font-medium"
                        >
                          {DOCUMENT_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onDeleteDocument(docItem)}
                          disabled={busyAction === `del-doc-${docItem.docId}`}
                          className="p-1.5 rounded-lg text-[#6F7A8F] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Remove document record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        </div>
      )}

      {/* ==================== VIEW 3: URGENCY-CODED COURT CALENDAR ==================== */}
      {section === 'calendar' && (
        <div className="space-y-6">
          {/* Top Calendar Controls & Urgency Legend */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] p-1">
            <button
              type="button"
              onClick={() =>
                setCalendarMonth(
                  (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                )
              }
              aria-label="Previous month"
              className="p-1.5 rounded-lg hover:bg-[#FAF8F5] dark:hover:bg-[#1A2438] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-cinzel font-bold min-w-[150px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                setCalendarMonth(
                  (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                )
              }
              aria-label="Next month"
              className="p-1.5 rounded-lg hover:bg-[#FAF8F5] dark:hover:bg-[#1A2438] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDayIso(toIsoDate(now));
            }}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] text-xs font-semibold hover:border-[#C5A880] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Today
          </button>

          {filteredCourtDates.length > 0 && (
            <button
              type="button"
              onClick={jumpToEarliestScheduled}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#222D43] text-xs font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:border-[#C5A880] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Next Hearing
            </button>
          )}
        </div>

        {/* Interactive Case Urgency Filter & Add Court Date */}
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'critical', 'high', 'medium', 'low'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUrgencyFilter(u)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                urgencyFilter === u
                  ? 'bg-[#121A28] dark:bg-[#C5A880] text-white dark:text-[#0A0E17] border-transparent'
                  : 'bg-white dark:bg-[#111826] border-[#E4DCCF] dark:border-[#222D43] text-[#4A576D] dark:text-[#9BA5B7]'
              }`}
            >
              {u !== 'all' && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: URGENCY_COLORS[u] }}
                />
              )}
              <span>{u === 'all' ? 'All Urgencies' : URGENCY_LABELS[u]}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowAddCourtForm((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddCourtForm ? 'Close' : 'Add Hearing / Deadline'}</span>
          </button>
        </div>
      </div>

      {/* Inline Add Court Date / Deadline Form */}
      {showAddCourtForm && (
        <form
          onSubmit={handleSubmitNewCourtDate}
          className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#C5A880]/45 space-y-3"
        >
          <h4 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white">
            Schedule Advocate Court Date or Filing Deadline
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={newCdAdvocateId}
              onChange={(e) => setNewCdAdvocateId(e.target.value)}
              aria-label="Select advocate"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            >
              {advocateOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newCdMatterRef}
              onChange={(e) => setNewCdMatterRef(e.target.value)}
              placeholder="Matter Ref (e.g. HCOMM/E412/2026)"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <select
              value={newCdType}
              onChange={(e) => setNewCdType(e.target.value as CourtHearingType)}
              aria-label="Hearing type"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            >
              <option value="Hearing">Hearing</option>
              <option value="Mention">Mention</option>
              <option value="Ruling">Ruling</option>
              <option value="Arbitration">Arbitration</option>
              <option value="Case Management">Case Management</option>
              <option value="Filing Deadline">Filing Deadline</option>
            </select>
            <select
              value={newCdUrgency}
              onChange={(e) => setNewCdUrgency(e.target.value as CaseUrgency)}
              aria-label="Case urgency"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            >
              <option value="critical">Urgency: Critical</option>
              <option value="high">Urgency: High</option>
              <option value="medium">Urgency: Medium</option>
              <option value="low">Urgency: Low</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              value={newCdCaseTitle}
              onChange={(e) => setNewCdCaseTitle(e.target.value)}
              placeholder="Case Title / Parties"
              className="lg:col-span-2 px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <input
              type="text"
              required
              value={newCdForum}
              onChange={(e) => setNewCdForum(e.target.value)}
              placeholder="Court Forum"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <input
              type="date"
              required
              value={newCdDate}
              onChange={(e) => setNewCdDate(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <input
              type="text"
              required
              value={newCdTime}
              onChange={(e) => setNewCdTime(e.target.value)}
              placeholder="09:00 EAT"
              className="px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newCdRoom}
              onChange={(e) => setNewCdRoom(e.target.value)}
              placeholder="Courtroom / Tribunal"
              className="sm:w-48 px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <input
              type="text"
              value={newCdNotes}
              onChange={(e) => setNewCdNotes(e.target.value)}
              placeholder="Hearing directions or deadline notes..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#DFD4C1] dark:border-[#25324B] text-xs"
            />
            <button
              type="submit"
              disabled={busyAction === 'create-cd-admin'}
              className="px-5 py-2 rounded-xl bg-[#121A28] dark:bg-[#C5A880] text-white dark:text-[#0A0E17] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'create-cd-admin' ? 'Scheduling...' : 'Save to Calendar'}
            </button>
          </div>
        </form>
      )}

      {/* Calendar + Selected Day / Upcoming Deadlines Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Month Grid */}
        <div className="xl:col-span-8 p-4 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40]">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[11px] font-mono uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell) => {
              const events = courtDatesByDay.get(cell.iso) || [];
              const isSelected = cell.iso === selectedDayIso;
              const isToday = cell.iso === toIsoDate(new Date());

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDayIso(cell.iso)}
                  className={`min-h-[84px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#C5A880] bg-[#C5A880]/10 ring-1 ring-[#C5A880]'
                      : cell.inMonth
                        ? 'border-[#EFE8DA] dark:border-[#1E283C] bg-[#FAF8F5]/60 dark:bg-[#0D131F]/60 hover:border-[#C5A880]/50'
                        : 'border-transparent bg-transparent opacity-45 hover:opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-mono tabular-nums font-semibold ${
                        isToday
                          ? 'px-1.5 py-0.2 rounded bg-[#C5A880] text-[#0A0E17]'
                          : 'text-[#121A28] dark:text-[#E8EDF5]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {events.length > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-[#5C6A80] dark:text-[#8C98AE]">
                        {events.length}
                      </span>
                    )}
                  </div>

                  <div className="w-full space-y-1 mt-1">
                    {events.slice(0, 2).map((ev) => {
                      const urgency = inferCourtDateUrgency(ev);
                      return (
                        <div
                          key={ev.courtDateId}
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-medium truncate ${URGENCY_STYLES[urgency]}`}
                          title={`${ev.advocateName}: ${ev.matterReference} (${URGENCY_LABELS[urgency]})`}
                        >
                          {ev.hearingType === 'Filing Deadline' ? 'DL: ' : ''}
                          {shortAdvocateName(ev.advocateName)}
                        </div>
                      );
                    })}
                    {events.length > 2 && (
                      <div className="text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880] pl-1">
                        +{events.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side Panel: Selected Date Cause List & Deadlines */}
        <div className="xl:col-span-4 space-y-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE8DA] dark:border-[#1E283C]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                  Selected Date Docket
                </span>
                <h4 className="font-cinzel font-bold text-base text-[#121A28] dark:text-white font-mono tabular-nums">
                  {selectedDayIso}
                </h4>
              </div>
              <Scale className="w-5 h-5 text-[#C5A880]" />
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <CalendarIcon className="w-6 h-6 text-[#8C98AE] mx-auto" />
                <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                  No hearings or deadlines scheduled on {selectedDayIso}.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayEvents.map((ev) => {
                  const urgency = inferCourtDateUrgency(ev);
                  return (
                    <div
                      key={ev.courtDateId}
                      className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-[#E4DCCF] dark:border-[#1E283C] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${URGENCY_STYLES[urgency]}`}
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>{URGENCY_LABELS[urgency]} Urgency</span>
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[#5C6A80] dark:text-[#8C98AE]">
                          {ev.hearingTime} · {ev.hearingType}
                        </span>
                      </div>

                      <h5 className="font-cinzel font-bold text-xs text-[#121A28] dark:text-white leading-snug">
                        {ev.caseTitle}
                      </h5>

                      <div className="text-[11px] text-[#4A576D] dark:text-[#9BA5B7] space-y-0.5">
                        <p>
                          Counsel:{' '}
                          <strong className="text-[#121A28] dark:text-white">
                            {ev.advocateName}
                          </strong>
                        </p>
                        <p className="font-mono">
                          {ev.matterReference} · {ev.courtForum}
                        </p>
                      </div>

                      {ev.notes && (
                        <p className="text-[11px] italic text-[#5C6A80] dark:text-[#8C98AE]">
                          {ev.notes}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <select
                          value={urgency}
                          onChange={(e) =>
                            onUpdateCourtDateUrgency(ev, e.target.value as CaseUrgency)
                          }
                          aria-label={`Urgency for ${ev.matterReference}`}
                          className="px-2 py-1 rounded bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-[11px]"
                        >
                          <option value="critical">Urgency: Critical</option>
                          <option value="high">Urgency: High</option>
                          <option value="medium">Urgency: Medium</option>
                          <option value="low">Urgency: Low</option>
                        </select>
                        <select
                          value={ev.status}
                          onChange={(e) =>
                            onUpdateCourtDateStatus(ev, e.target.value as CourtDateStatus)
                          }
                          aria-label={`Status for ${ev.matterReference}`}
                          className="px-2 py-1 rounded bg-white dark:bg-[#111826] border border-[#DFD4C1] dark:border-[#25324B] text-[11px] capitalize"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="heard">Heard</option>
                          <option value="adjourned">Adjourned</option>
                          <option value="settled">Settled</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Chronological Deadlines Summary */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#202B40] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-cinzel font-bold text-xs uppercase tracking-wider text-[#121A28] dark:text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C5A880]" />
                <span>Next Upcoming Deadlines</span>
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-[#5C6A80] dark:text-[#8C98AE]">
                {upcomingSortedDates.length} upcoming
              </span>
            </div>

            {upcomingSortedDates.length === 0 ? (
              <div className="text-xs text-[#5C6A80] dark:text-[#8C98AE] py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>No upcoming scheduled deadlines.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE8DA] dark:divide-[#1E283C]">
                {upcomingSortedDates.slice(0, 5).map((cd) => {
                  const u = inferCourtDateUrgency(cd);
                  return (
                    <button
                      key={cd.courtDateId}
                      type="button"
                      onClick={() => {
                        const d = new Date(`${cd.hearingDate}T00:00:00`);
                        setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                        setSelectedDayIso(cd.hearingDate);
                      }}
                      className="w-full py-2.5 text-left hover:bg-[#FAF8F5] dark:hover:bg-[#161F31] rounded px-1.5 transition-colors cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[#121A28] dark:text-white">
                          {cd.hearingDate} · {cd.hearingTime}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded border text-[10px] font-bold uppercase ${URGENCY_STYLES[u]}`}
                        >
                          {URGENCY_LABELS[u]}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#324056] dark:text-[#E2E8F0] truncate">
                        {cd.advocateName} — {cd.matterReference}
                      </p>
                      <p className="text-[11px] text-[#5C6A80] dark:text-[#8C98AE] truncate">
                        {cd.hearingType} · {cd.courtForum}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
        </div>
      )}
    </div>
  );
};
