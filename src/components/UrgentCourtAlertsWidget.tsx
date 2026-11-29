import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarDays,
  Clock,
  Gavel,
  X,
} from 'lucide-react';
import type { AdvocateCourtDateDoc, CaseUrgency } from '../firebase';
import { inferCourtDateUrgency } from './AdminAnalyticsDashboard';

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
const PAST_GRACE_WINDOW_MS = 60 * 60 * 1000; // Include hearings starting within the past hour

export interface UrgentAlertItem {
  courtDate: AdvocateCourtDateDoc;
  hearingDateTime: Date;
  diffMs: number;
  urgency: CaseUrgency;
}

interface ToastNotification {
  id: string;
  alert: UrgentAlertItem;
}

interface UrgentCourtAlertsWidgetProps {
  courtDates: AdvocateCourtDateDoc[];
  advocateFilter: string;
  searchFilter: string;
  onInspectDateOnCalendar: (isoDate: string) => void;
}

const URGENCY_BADGE: Record<CaseUrgency, { label: string; className: string }> = {
  critical: {
    label: 'Critical',
    className:
      'bg-rose-600/12 text-rose-700 dark:text-rose-300 border-rose-500/45',
  },
  high: {
    label: 'High',
    className:
      'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/45',
  },
  medium: {
    label: 'Medium',
    className:
      'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/45',
  },
  low: {
    label: 'Low',
    className:
      'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/45',
  },
};

export function parseCourtDateTime(hearingDate: string, hearingTime: string): Date | null {
  const dateParts = hearingDate.split('-').map((n) => Number.parseInt(n, 10));
  if (dateParts.length !== 3 || dateParts.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [year, month, day] = dateParts;
  const timeMatch = hearingTime.match(/(\d{1,2}):(\d{2})/);
  let hours = timeMatch ? Number.parseInt(timeMatch[1], 10) : 9;
  const minutes = timeMatch ? Number.parseInt(timeMatch[2], 10) : 0;

  if (/pm/i.test(hearingTime) && hours < 12) {
    hours += 12;
  } else if (/am/i.test(hearingTime) && hours === 12) {
    hours = 0;
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

export function formatCountdownLabel(diffMs: number): string {
  if (diffMs <= 0) {
    return 'Starting now';
  }
  const totalMinutes = Math.round(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `In ${minutes}m`;
  }
  if (minutes === 0) {
    return `In ${hours}h`;
  }
  return `In ${hours}h ${minutes}m`;
}

function findScrollableParent(el: HTMLElement | null): HTMLElement | null {
  let current = el?.parentElement ?? null;
  while (current) {
    const style = window.getComputedStyle(current);
    if (/(auto|scroll)/.test(style.overflowY)) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

export const UrgentCourtAlertsWidget: React.FC<UrgentCourtAlertsWidgetProps> = ({
  courtDates,
  advocateFilter,
  searchFilter,
  onInspectDateOnCalendar,
}) => {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const itemNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const isWidgetVisibleRef = useRef<boolean>(false);

  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  // Refresh time baseline every minute so the 48-hour window stays current
  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  const urgent48hAlerts = useMemo<UrgentAlertItem[]>(() => {
    const q = searchFilter.trim().toLowerCase();
    const list: UrgentAlertItem[] = [];

    for (const cd of courtDates) {
      if (cd.status !== 'scheduled') continue;
      if (advocateFilter !== 'all' && cd.advocateId !== advocateFilter) continue;
      if (
        q &&
        !`${cd.advocateName} ${cd.matterReference} ${cd.caseTitle} ${cd.courtForum}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }

      const dt = parseCourtDateTime(cd.hearingDate, cd.hearingTime);
      if (!dt) continue;

      const diffMs = dt.getTime() - nowTick;
      if (diffMs >= -PAST_GRACE_WINDOW_MS && diffMs <= FORTY_EIGHT_HOURS_MS) {
        list.push({
          courtDate: cd,
          hearingDateTime: dt,
          diffMs,
          urgency: inferCourtDateUrgency(cd),
        });
      }
    }

    return list.sort((a, b) => a.diffMs - b.diffMs);
  }, [courtDates, advocateFilter, searchFilter, nowTick]);

  const urgentAlertMap = useMemo(() => {
    const map = new Map<string, UrgentAlertItem>();
    urgent48hAlerts.forEach((item) => map.set(item.courtDate.courtDateId, item));
    return map;
  }, [urgent48hAlerts]);

  const enqueueToastForAlerts = (items: UrgentAlertItem[]) => {
    const fresh: ToastNotification[] = [];
    for (const item of items) {
      const id = item.courtDate.courtDateId;
      if (seenAlertIdsRef.current.has(id)) continue;
      seenAlertIdsRef.current.add(id);
      fresh.push({ id, alert: item });
    }
    if (fresh.length === 0) return;

    setToasts((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const merged = [...prev, ...fresh.filter((f) => !existingIds.has(f.id))];
      return merged.slice(-4);
    });
  };

  // Observe both the widget container and individual 48h alert cards with IntersectionObserver
  useEffect(() => {
    const widgetEl = widgetRef.current;
    if (!widgetEl || typeof IntersectionObserver === 'undefined') return;

    const scrollRoot = findScrollableParent(widgetEl);
    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisibleAlerts: UrgentAlertItem[] = [];

        for (const entry of entries) {
          const targetEl = entry.target as HTMLElement;
          if (targetEl === widgetEl) {
            isWidgetVisibleRef.current = entry.isIntersecting;
            if (entry.isIntersecting) {
              newlyVisibleAlerts.push(...urgent48hAlerts);
            }
          } else {
            const alertId = targetEl.dataset.courtAlertId;
            if (entry.isIntersecting && alertId) {
              const matched = urgentAlertMap.get(alertId);
              if (matched) newlyVisibleAlerts.push(matched);
            }
          }
        }

        if (newlyVisibleAlerts.length > 0) {
          enqueueToastForAlerts(newlyVisibleAlerts);
        }
      },
      {
        root: scrollRoot,
        threshold: 0.15,
      }
    );

    observer.observe(widgetEl);
    itemNodeMapRef.current.forEach((node) => observer.observe(node));

    // Also emit if a brand-new 48h alert arrives while the widget is already intersecting
    if (isWidgetVisibleRef.current && urgent48hAlerts.length > 0) {
      enqueueToastForAlerts(urgent48hAlerts);
    }

    return () => observer.disconnect();
  }, [urgent48hAlerts, urgentAlertMap]);

  // Auto-dismiss each toast after 8 seconds
  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) =>
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== t.id));
      }, 8000)
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <>
      <section
        ref={widgetRef}
        aria-label="Urgent Court Alerts within next 48 hours"
        className={`p-5 rounded-2xl border transition-colors ${
          urgent48hAlerts.length > 0
            ? 'bg-rose-50/75 dark:bg-[#171219] border-rose-500/40'
            : 'bg-white dark:bg-[#111826] border-[#E4DCCF] dark:border-[#202B40]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFE8DA] dark:border-[#22293A]">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                urgent48hAlerts.length > 0
                  ? 'bg-rose-600/15 border-rose-500/45 text-rose-600 dark:text-rose-400'
                  : 'bg-[#C5A880]/15 border-[#C5A880]/40 text-[#8C6D3B] dark:text-[#C5A880]'
              }`}
            >
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-cinzel font-bold text-sm text-[#121A28] dark:text-white flex items-center gap-2">
                <span>Urgent Court Alerts (Next 48 Hours)</span>
                <span
                  className={`px-2 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold uppercase ${
                    urgent48hAlerts.length > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {urgent48hAlerts.length} Due
                </span>
              </h3>
              <p className="text-xs text-[#5C6A80] dark:text-[#8C98AE]">
                Immediate hearings, mentions, rulings, and statutory filing deadlines across counsel
                within a 48-hour window.
              </p>
            </div>
          </div>
        </div>

        {urgent48hAlerts.length === 0 ? (
          <div className="pt-3 flex items-center gap-2 text-xs text-[#5C6A80] dark:text-[#8C98AE]">
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Clear 48-hour horizon — no scheduled court appearances or filing deadlines fall within
              the next 48 hours.
            </span>
          </div>
        ) : (
          <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            {urgent48hAlerts.map((item) => {
              const { courtDate: cd, diffMs, urgency } = item;
              const uBadge = URGENCY_BADGE[urgency];
              return (
                <div
                  key={cd.courtDateId}
                  data-court-alert-id={cd.courtDateId}
                  ref={(el) => {
                    if (el) {
                      itemNodeMapRef.current.set(cd.courtDateId, el);
                    } else {
                      itemNodeMapRef.current.delete(cd.courtDateId);
                    }
                  }}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#111826] border border-[#E4DCCF] dark:border-[#293246] flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600/12 text-rose-700 dark:text-rose-300 border border-rose-500/35 font-mono tabular-nums text-[11px] font-bold">
                        <Clock className="w-3 h-3" />
                        <span>{formatCountdownLabel(diffMs)}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${uBadge.className}`}
                      >
                        {uBadge.label} Urgency
                      </span>
                    </div>

                    <h4 className="font-cinzel font-bold text-xs text-[#121A28] dark:text-white leading-snug pt-0.5">
                      {cd.caseTitle}
                    </h4>

                    <p className="text-[11px] text-[#4A576D] dark:text-[#9BA5B7]">
                      Counsel:{' '}
                      <strong className="text-[#121A28] dark:text-white">{cd.advocateName}</strong> ·{' '}
                      <span className="font-mono">{cd.matterReference}</span>
                    </p>
                    <p className="text-[11px] text-[#5C6A80] dark:text-[#8C98AE]">
                      {cd.hearingType} · {cd.courtForum} ({cd.hearingDate} {cd.hearingTime})
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE8DA] dark:border-[#1E283C]">
                    <span className="text-[11px] font-mono tabular-nums text-[#8C6D3B] dark:text-[#DFBE82]">
                      {cd.courtRoom || 'Court Registry'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectDateOnCalendar(cd.hearingDate)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C6D3B] dark:text-[#C5A880] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span>View on Calendar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Fixed Toast Notification Stack for Newly Observed 48h Court Dates */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="48-hour urgent court alert notifications"
          className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
        >
          {toasts.map(({ id, alert }) => {
            const { courtDate: cd, diffMs, urgency } = alert;
            const uBadge = URGENCY_BADGE[urgency];
            return (
              <div
                key={id}
                role="status"
                className="pointer-events-auto p-4 rounded-2xl bg-[#111826] dark:bg-[#0B101B] text-[#E8EDF5] border border-rose-500/55 shadow-2xl space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-rose-600/20 border border-rose-500/45 text-rose-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                        48h Court Alert · {formatCountdownLabel(diffMs)}
                      </p>
                      <p className="text-xs font-cinzel font-bold text-white truncate">
                        {cd.matterReference} · {cd.hearingType}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(id)}
                    aria-label="Dismiss alert notification"
                    className="p-1 rounded-lg text-[#8C98AE] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-[#D5DEE9] leading-snug line-clamp-2">{cd.caseTitle}</p>

                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#9BA5B7]">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Gavel className="w-3 h-3 text-[#C5A880] shrink-0" />
                    <span className="truncate">
                      {cd.advocateName} · {cd.hearingDate} {cd.hearingTime}
                    </span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase shrink-0 ${uBadge.className}`}
                  >
                    {uBadge.label}
                  </span>
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onInspectDateOnCalendar(cd.hearingDate);
                      dismissToast(id);
                    }}
                    className="text-[11px] font-semibold text-[#DFBE82] hover:underline cursor-pointer"
                  >
                    Open in Court Calendar &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};
