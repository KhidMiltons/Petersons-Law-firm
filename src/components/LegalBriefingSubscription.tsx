import React, { useState, useEffect } from 'react';
import {
  Mail,
  Building2,
  CheckCircle2,
  Printer,
  Download,
  ArrowRight,
  BookOpen,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { FIRM_DETAILS } from '../data/firmData';

export interface CorporateDigestDevelopment {
  topicArea: string;
  headline: string;
  statutoryReference: string;
  summary: string;
  practicalTakeaway: string;
}

export interface CorporateDigestResponse {
  editionLabel: string;
  executiveSummary: string;
  developments: CorporateDigestDevelopment[];
  topics: string[];
  generatedAt: string;
  model: string;
}

export interface BriefingTopic {
  id: string;
  label: string;
  labelSw: string;
  badge: string;
  badgeSw: string;
}

export const BRIEFING_TOPICS: BriefingTopic[] = [
  {
    id: 'corporate',
    label: 'Corporate Law & Governance',
    labelSw: 'Sheria za Mashirika na Utawala',
    badge: 'Companies Act 2015',
    badgeSw: 'Sheria ya Makampuni 2015',
  },
  {
    id: 'precedents',
    label: 'Landmark Judicial Precedents',
    labelSw: 'Maamuzi ya Kihistoria',
    badge: 'Superior Courts',
    badgeSw: 'Mahakama za Juu',
  },
  {
    id: 'arbitration',
    label: 'Commercial Arbitration',
    labelSw: 'Usuluhishi wa Kibiashara',
    badge: 'NCIA & LCIA',
    badgeSw: 'NCIA & LCIA',
  },
  {
    id: 'finance',
    label: 'Banking & Securities',
    labelSw: 'Benki na Dhamana',
    badge: 'ARO Escrows',
    badgeSw: 'Amana za ARO',
  },
];

const STORAGE_KEY_EMAIL = 'paa_briefing_sub_email';
const STORAGE_KEY_NAME = 'paa_briefing_sub_name';
const STORAGE_KEY_REF = 'paa_briefing_sub_ref';
const STORAGE_KEY_TOPICS = 'paa_briefing_sub_topics';
const STORAGE_KEY_SUBSCRIBERS = 'newsletter_subscribers';

function loadNewsletterSubscribers(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SUBSCRIBERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.includes('@'));
  } catch {
    return [];
  }
}

function addNewsletterSubscriber(email: string): string[] {
  const existing = loadNewsletterSubscribers();
  const normalized = email.trim();
  const alreadyPresent = existing.some(
    (item) => item.toLowerCase() === normalized.toLowerCase()
  );
  const updated = alreadyPresent ? existing : [normalized, ...existing];
  try {
    window.localStorage.setItem(STORAGE_KEY_SUBSCRIBERS, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export const LegalBriefingSubscription: React.FC = () => {
  const { language, t } = useLanguage();
  const [subscriberName, setSubscriberName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([
    'corporate',
    'precedents',
    'arbitration',
    'finance'
  ]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscribedName, setSubscribedName] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState('');
  const [subscriptionRef, setSubscriptionRef] = useState('');
  const [subscribersList, setSubscribersList] = useState<string[]>(() =>
    loadNewsletterSubscribers()
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [geminiDigest, setGeminiDigest] = useState<CorporateDigestResponse | null>(null);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [isDigestOpen, setIsDigestOpen] = useState(false);

  // Restore persisted newsletter subscription & ensure newsletter_subscribers stays synced
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(STORAGE_KEY_EMAIL) || localStorage.getItem('paa_newsletter_email');
      const savedName = localStorage.getItem(STORAGE_KEY_NAME) || '';
      const savedRef = localStorage.getItem(STORAGE_KEY_REF) || localStorage.getItem('paa_newsletter_ref');
      const savedTopics = localStorage.getItem(STORAGE_KEY_TOPICS) || localStorage.getItem('paa_newsletter_topics');
      if (savedEmail && savedRef) {
        setIsSubscribed(true);
        setSubscribedEmail(savedEmail);
        setSubscribedName(savedName);
        setSubscriptionRef(savedRef);
        const synced = addNewsletterSubscriber(savedEmail);
        setSubscribersList(synced);
        if (savedTopics) {
          const parsed = JSON.parse(savedTopics);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSelectedTopics(parsed);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTopic = (id: string) => {
    if (isSubscribed || isSubmitting) return;
    setSelectedTopics((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const validateEmail = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) {
      return language === 'sw'
        ? 'Tafadhali weka anwani ya barua pepe ili kujiunga.'
        : 'Please enter your email address to subscribe.';
    }
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) {
      return language === 'sw'
        ? 'Tafadhali weka anwani sahihi ya barua pepe (mfano: mshauri@kampuni.co.ke).'
        : 'Please enter a valid email address (e.g. counsel@enterprise.com).';
    }
    return null;
  };

  const fetchCorporateDigest = async (targetEmail?: string) => {
    setIsDigestOpen(true);
    setDigestError(null);
    setIsGeneratingDigest(true);

    try {
      const response = await fetch('/api/newsletter/corporate-digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topics: selectedTopics,
          subscriberEmail: targetEmail || subscribedEmail || '',
          language,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload?.error ||
            (language === 'sw'
              ? 'Imeshindwa kutayarisha muhtasari wa sheria za mashirika kupitia Gemini.'
              : 'Failed to summarize corporate legal developments via Gemini API.')
        );
      }
      setGeminiDigest(payload as CorporateDigestResponse);
    } catch (err: any) {
      setDigestError(
        err?.message ||
          (language === 'sw'
            ? 'Hitilafu ya mawasiliano na Gemini API.'
            : 'Unable to reach Gemini corporate digest service.')
      );
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateEmail(email);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    const cleanEmail = email.trim();
    const cleanName = subscriberName.trim();

    setTimeout(() => {
      const generatedRef = `PAA-BRF-2026-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      setIsSubmitting(false);
      setIsSubscribed(true);
      setSubscribedEmail(cleanEmail);
      setSubscribedName(cleanName);
      setSubscriptionRef(generatedRef);
      setEmail('');
      setSubscriberName('');

      try {
        localStorage.setItem(STORAGE_KEY_EMAIL, cleanEmail);
        if (cleanName) {
          localStorage.setItem(STORAGE_KEY_NAME, cleanName);
        } else {
          localStorage.removeItem(STORAGE_KEY_NAME);
        }
        localStorage.setItem(STORAGE_KEY_REF, generatedRef);
        localStorage.setItem(STORAGE_KEY_TOPICS, JSON.stringify(selectedTopics));
        const updatedSubscribers = addNewsletterSubscriber(cleanEmail);
        setSubscribersList(updatedSubscribers);
      } catch {
        // Ignore storage errors
      }

      // Immediately generate a fresh Gemini Corporate Law Digest for the new subscriber
      void fetchCorporateDigest(cleanEmail);
    }, 400);
  };

  const handleResetSubscription = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_EMAIL);
      localStorage.removeItem(STORAGE_KEY_NAME);
      localStorage.removeItem(STORAGE_KEY_REF);
      localStorage.removeItem(STORAGE_KEY_TOPICS);
      localStorage.removeItem('paa_newsletter_email');
      localStorage.removeItem('paa_newsletter_ref');
      localStorage.removeItem('paa_newsletter_topics');
    } catch {
      // Ignore storage errors
    }
    setIsSubscribed(false);
    setSubscribedEmail('');
    setSubscribedName('');
    setSubscriptionRef('');
    setErrorMessage(null);
  };

  const handlePrintBriefing = () => {
    window.print();
  };

  const handleDownloadOfflineBriefing = () => {
    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });

    const topicLabels = BRIEFING_TOPICS
      .filter((topic) => selectedTopics.includes(topic.id))
      .map((topic) => topic.label)
      .join(', ');

    const dynamicDevelopmentsBlock = geminiDigest
      ? `\n--------------------------------------------------------------------------------\nGEMINI AI CORPORATE LEGAL DEVELOPMENTS DIGEST\nEDITION: ${geminiDigest.editionLabel}\nOVERVIEW: ${geminiDigest.executiveSummary}\n--------------------------------------------------------------------------------\n${geminiDigest.developments
          .map(
            (dev, idx) =>
              `${idx + 1}. [${dev.topicArea}] ${dev.headline}\n   Citation: ${dev.statutoryReference}\n   Summary:  ${dev.summary}\n   Takeaway: ${dev.practicalTakeaway}`
          )
          .join('\n\n')}\n`
      : '';

    const content = `================================================================================
PETERSONS ANGWENYI & ASSOCIATES ADVOCATES
UPPER HILL CHAMBERS, 8TH FLOOR, MARA ROAD, NAIROBI
LEGAL BRIEFING NEWSLETTER · MONTHLY CORPORATE LAW UPDATES
================================================================================

SUBSCRIPTION REF:    ${subscriptionRef || 'PAA-BRF-2026-ED11'}
EDITION:             VOL. XXVII · NOVEMBER 2026
SUBSCRIBED TOPICS:   ${topicLabels || 'Corporate Law & Landmark Judicial Precedents'}
DISPATCH DATE:       ${today}
ADVOCATE ROLL:       ${FIRM_DETAILS.lskRoll}
PRIVILEGE STATUS:    Section 134 Evidence Act (Cap 80) Privilege Enforced
${dynamicDevelopmentsBlock}
--------------------------------------------------------------------------------
MONTHLY CORPORATE LAW UPDATES SUMMARY (NOVEMBER 2026)
--------------------------------------------------------------------------------

1. COMPANIES ACT 2015: BENEFICIAL OWNERSHIP REGISTRATION (BRS)
   The Business Registration Service has escalated enforcement on Ultimate
   Beneficial Ownership (UBO) filings under Section 93A of the Companies Act.

2. SECTIONAL PROPERTIES ACT 2020: CONVERSION OF LONG-TERM LEASES
   The High Court (Environment & Land Division) has upheld the mandatory
   conversion of long-term architectural sub-leases to sectional titles under
   ArdhiSasa.

3. COMMERCIAL ARBITRATION: EMERGENCY ARBITRATOR AWARDS (NCIA RULES)
   Conservatory orders granted by emergency arbitrators seated under NCIA Rules
   2015 are enforceable by the High Court under Section 36 of the Arbitration Act.

4. ESCROW COMPLIANCE UNDER ADVOCATES (REMUNERATION) ORDER (ARO)
   Institutional client accounts and designated bank escrow facilities remain
   strictly segregated under the Advocates (Accounts) Rules.

--------------------------------------------------------------------------------
SUBSCRIBER RECORD:   ${subscribedName ? `${subscribedName} <${subscribedEmail}>` : subscribedEmail || 'Institutional Counsel'}
STATUS:              ACTIVE · MONTHLY DISPATCH CONFIRMED
CONTACT:             ${FIRM_DETAILS.email} | Tel: ${FIRM_DETAILS.phone}
================================================================================`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'PAA_Legal_Briefing_Subscription_Nov_2026.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <section
        aria-labelledby="legal-briefing-subscription-heading"
        className="h-full p-6 sm:p-8 rounded-2xl bg-[#FBF9F4] dark:bg-[#090E17] border border-[#DFD4C1] dark:border-[#C5A880]/30 shadow-2xl relative overflow-hidden flex flex-col justify-between"
      >
        {/* Subtle Decorative Gold Ambient Glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-[#C5A880]/10 dark:bg-[#C5A880]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 xl:grid-cols-1 gap-6 items-start">
          {/* Top / Left Block: Title, Editorial Context & Briefing Focus Areas */}
          <div className="md:col-span-6 xl:col-span-1 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#C5A880]/15 border border-[#C5A880]/40 flex items-center justify-center text-[#8C6D3B] dark:text-[#C5A880] shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                {language === 'sw'
                  ? 'Taarifa za Sheria za Mashirika za Kila Mwezi · Dawati la Utafiti'
                  : 'Monthly Corporate Law Updates · Chambers Research Desk'}
              </span>
            </div>

            <div>
              <h3
                id="legal-briefing-subscription-heading"
                className="text-xl sm:text-2xl font-cinzel text-[#121A28] dark:text-white font-bold tracking-wide"
              >
                {language === 'sw'
                  ? 'Jarida la Taarifa za Kisheria'
                  : 'Legal Briefing Newsletter'}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A576D] dark:text-[#93A1B8] leading-relaxed max-w-xl font-sans mt-1.5">
                {t('briefings.subtitle')}
              </p>
            </div>

            {/* Topic Focus Preferences */}
            <div className="space-y-2 pt-1">
              <span className="text-[11px] font-mono uppercase text-[#5C6A80] dark:text-[#718096] block tracking-wider">
                {language === 'sw' ? 'Chagua Mada za Taarifa:' : 'Briefing Focus Areas:'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BRIEFING_TOPICS.map((topic) => {
                  const isChecked = selectedTopics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => toggleTopic(topic.id)}
                      disabled={isSubscribed || isSubmitting}
                      aria-pressed={isChecked}
                      className={`p-2.5 rounded-xl text-left border transition-all flex items-center justify-between text-xs ${
                        isSubscribed ? 'opacity-80 cursor-default' : 'cursor-pointer'
                      } ${
                        isChecked
                          ? 'bg-white dark:bg-[#141C2B] border-[#C5A880]/60 text-[#121A28] dark:text-white shadow-sm'
                          : 'bg-[#F4EFE4] dark:bg-[#0B1019] border-[#E4DCCF] dark:border-[#1C273B] text-[#5C6A80] dark:text-[#718096] hover:border-[#C5A880]/40'
                      }`}
                    >
                      <div className="truncate pr-2">
                        <span className="font-semibold block truncate text-[11px] sm:text-xs">
                          {language === 'sw' ? topic.labelSw : topic.label}
                        </span>
                        <span className="text-[9px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                          {language === 'sw' ? topic.badgeSw : topic.badge}
                        </span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border text-[10px] ${
                          isChecked
                            ? 'bg-[#C5A880] border-[#C5A880] text-[#0A0E17] font-bold'
                            : 'border-[#B8B0A0] dark:border-[#2D3E5B] bg-transparent'
                        }`}
                      >
                        {isChecked && '✓'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Metadata Strip, Subscribers Counter & Preview / Gemini Digest Toggles */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DCCF] dark:border-[#1C263A]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C6A80] dark:text-[#718096] font-mono">
                <span className="text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                  {language === 'sw' ? 'Toleo la Kila Mwezi' : 'Monthly Dispatch'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1" title="Saved in localStorage newsletter_subscribers">
                  <Users className="w-3 h-3 text-[#8C6D3B] dark:text-[#C5A880]" />
                  <span>
                    {subscribersList.length}{' '}
                    {language === 'sw'
                      ? 'Wasajili'
                      : subscribersList.length === 1
                        ? 'Subscriber'
                        : 'Subscribers'}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => fetchCorporateDigest()}
                  disabled={isGeneratingDigest}
                  className="inline-flex items-center gap-1 text-xs text-[#8C6D3B] dark:text-[#C5A880] hover:underline font-mono font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isGeneratingDigest ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>
                    {language === 'sw'
                      ? 'Muhtasari wa Gemini AI'
                      : 'Gemini Corporate Digest'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPreviewOpen((prev) => !prev)}
                  aria-expanded={isPreviewOpen}
                  className="text-xs text-[#5C6A80] dark:text-[#94A3B8] hover:text-[#8C6D3B] dark:hover:text-[#C5A880] hover:underline font-mono flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>
                    {isPreviewOpen
                      ? language === 'sw'
                        ? 'Ficha Muhtasari'
                        : 'Hide Preview'
                      : language === 'sw'
                        ? 'Hakiki Toleo'
                        : 'Issue Preview'}
                  </span>
                  <span className="text-[10px]">{isPreviewOpen ? '▲' : '▼'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom / Right Block: Newsletter Registration Form OR Confirmation Card */}
          <div className="md:col-span-6 xl:col-span-1">
            {!isSubscribed ? (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-3.5 bg-white dark:bg-[#0C121E] p-5 sm:p-6 rounded-xl border border-[#E4DCCF] dark:border-[#1E2B40] shadow-lg"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="briefing-subscription-email"
                    className="text-xs sm:text-sm font-semibold text-[#121A28] dark:text-white block"
                  >
                    {language === 'sw'
                      ? 'Jiunge Kupokea Taarifa za Kila Mwezi za Sheria za Mashirika'
                      : 'Register for Monthly Corporate Law Updates'}
                  </label>
                  <p className="text-[11px] text-[#5C6A80] dark:text-[#8C98AE]">
                    {language === 'sw'
                      ? 'Hutumwa Jumanne ya kwanza ya kila mwezi kwa washauri wa sheria, timu za kisheria na wakurugenzi.'
                      : 'Dispatched on the first Tuesday of every month to general counsels, legal teams, and executives.'}
                  </p>
                </div>

                {/* Optional Subscriber Name / Corporate Entity */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Building2 className="w-4 h-4 text-[#8C6D3B] dark:text-[#C5A880]" />
                  </div>
                  <input
                    id="briefing-subscription-entity"
                    type="text"
                    autoComplete="organization"
                    value={subscriberName}
                    onChange={(e) => setSubscriberName(e.target.value)}
                    disabled={isSubmitting}
                    aria-label={
                      language === 'sw'
                        ? 'Jina au Shirika (Si lazima)'
                        : 'Full Name or Corporate Entity (Optional)'
                    }
                    placeholder={
                      language === 'sw'
                        ? 'Jina au Shirika (si lazima)'
                        : 'Full name or corporate entity (optional)'
                    }
                    className="w-full pl-10 pr-4 py-2.5 bg-[#FAF8F5] dark:bg-[#080D16] border border-[#D9CEBC] dark:border-[#223048] focus:border-[#C5A880] focus:ring-1 focus:ring-[#C5A880] rounded-xl text-xs sm:text-sm text-[#121A28] dark:text-white placeholder-[#7A8699] dark:placeholder-[#5A677E] outline-none transition-all shadow-inner disabled:opacity-50"
                  />
                </div>

                {/* Required Corporate Email */}
                <div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className={`w-4 h-4 ${errorMessage ? 'text-rose-500' : 'text-[#8C6D3B] dark:text-[#C5A880]'}`} />
                    </div>
                    <input
                      id="briefing-subscription-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      disabled={isSubmitting}
                      aria-invalid={!!errorMessage}
                      aria-describedby={errorMessage ? 'briefing-email-error' : undefined}
                      placeholder={t('briefings.placeholder')}
                      className={`w-full pl-10 pr-4 py-3 bg-[#FAF8F5] dark:bg-[#080D16] border rounded-xl text-xs sm:text-sm text-[#121A28] dark:text-white placeholder-[#7A8699] dark:placeholder-[#5A677E] outline-none transition-all shadow-inner disabled:opacity-50 ${
                        errorMessage
                          ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/30'
                          : 'border-[#D9CEBC] dark:border-[#223048] focus:border-[#C5A880] focus:ring-1 focus:ring-[#C5A880]'
                      }`}
                    />
                  </div>

                  {/* Validation Feedback */}
                  {errorMessage && (
                    <div
                      id="briefing-email-error"
                      role="alert"
                      className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium animate-fadeIn"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                </div>

                {/* Submit & Quick Print Row */}
                <div className="flex flex-col sm:flex-row items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-[#C5A880] to-[#DFBE82] hover:brightness-105 text-[#0A0E17] text-xs font-bold uppercase tracking-wider transition-all shadow-lg shadow-[#C5A880]/20 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-[#0A0E17]" />
                        <span>{t('briefings.subscribing')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('briefings.subscribe')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintBriefing}
                    className="w-full sm:w-auto py-3 px-4 rounded-xl bg-[#F4EFE4] dark:bg-[#121B2B] hover:bg-[#EAE2D2] dark:hover:bg-[#1A263C] text-[#8C6D3B] dark:text-[#C5A880] border border-[#DFD4C1] dark:border-[#C5A880]/30 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                    title={
                      language === 'sw'
                        ? 'Chapa toleo la sasa la Legal Briefing kwa muundo safi wa A4'
                        : 'Print current Legal Briefing using clean A4 print styles'
                    }
                  >
                    <Printer className="w-4 h-4" />
                    <span>{language === 'sw' ? 'Chapa Taarifa' : 'Print Legal Briefing'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-[10px] text-[#5C6A80] dark:text-[#5D6B80]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8C6D3B] dark:text-[#C5A880] shrink-0" />
                  <span>{t('briefings.frequency')}</span>
                </div>
              </form>
            ) : (
              /* Confirmation Card */
              <div
                role="status"
                aria-live="polite"
                className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#0C1522] border border-emerald-500/50 space-y-4 animate-fadeIn text-xs shadow-xl"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/90 border border-emerald-500/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </span>
                    <div>
                      <h4 className="text-[#121A28] dark:text-white font-semibold text-sm">
                        {t('briefings.successTitle')}
                      </h4>
                      <p className="text-[#5C6A80] dark:text-[#8C98AE] text-[11px] font-mono">
                        {subscriptionRef} · {language === 'sw' ? 'Orodha ya Usambazaji' : 'Chambers Distribution List'}
                      </p>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-500/40 text-[10px] font-mono text-emerald-700 dark:text-emerald-400 uppercase font-bold">
                    {language === 'sw' ? 'Umesajiliwa' : 'Subscribed'}
                  </span>
                </div>

                <p className="text-xs text-[#4A576D] dark:text-[#BAC5D6] leading-relaxed">
                  {t('briefings.successDesc')}
                </p>

                <div className="p-3.5 rounded-lg bg-[#FAF8F5] dark:bg-[#070B12] border border-[#E4DCCF] dark:border-[#1C283C] text-[11px] font-mono text-[#4A576D] dark:text-[#BAC5D6] space-y-1.5">
                  {subscribedName && (
                    <div className="truncate">
                      <span className="text-[#718096]">
                        {language === 'sw' ? 'Mpokeaji / Shirika: ' : 'Subscriber / Entity: '}
                      </span>
                      <strong className="text-[#121A28] dark:text-white">{subscribedName}</strong>
                    </div>
                  )}
                  <div className="truncate">
                    <span className="text-[#718096]">
                      {language === 'sw' ? 'Barua Pepe: ' : 'Subscriber Email: '}
                    </span>
                    <strong className="text-[#8C6D3B] dark:text-[#E4C999]">{subscribedEmail}</strong>
                  </div>
                  <div>
                    <span className="text-[#718096]">
                      {language === 'sw' ? 'Mada Zilizochaguliwa: ' : 'Selected Portfolios: '}
                    </span>
                    <span className="text-[#121A28] dark:text-white font-semibold">
                      {selectedTopics.length}{' '}
                      {language === 'sw' ? 'Vitengo vya Kisheria' : 'Legal Practice Desks'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#718096]">
                      {language === 'sw' ? 'Toleo Lijalo: ' : 'Next Issue: '}
                    </span>
                    <span className="text-[#121A28] dark:text-white">
                      {language === 'sw'
                        ? 'Toleo XXVIII — Desemba 2026 (Taratibu za Kodi na eTIMS)'
                        : 'Vol. XXVIII — December 2026 (Tax Procedures & eTIMS Compliance)'}
                    </span>
                  </div>
                </div>

                {/* Post-Subscription Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fetchCorporateDigest(subscribedEmail)}
                    disabled={isGeneratingDigest}
                    className="py-2.5 px-3 bg-[#C5A880]/15 hover:bg-[#C5A880] text-[#8C6D3B] dark:text-[#DFBE82] hover:text-[#0A0E17] font-semibold rounded-lg border border-[#C5A880]/50 transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {isGeneratingDigest ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {geminiDigest
                        ? language === 'sw'
                          ? 'Sasisha Muhtasari'
                          : 'Refresh AI Digest'
                        : language === 'sw'
                          ? 'Pata Muhtasari wa Gemini'
                          : 'Generate AI Digest'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintBriefing}
                    className="flex-1 py-2.5 px-3 bg-[#F4EFE4] dark:bg-[#162235] hover:bg-[#C5A880] text-[#8C6D3B] dark:text-[#C5A880] hover:text-[#0A0E17] font-semibold rounded-lg border border-[#C5A880]/40 transition-all flex items-center justify-center gap-1.5 text-xs shadow-sm cursor-pointer whitespace-nowrap"
                    title={
                      language === 'sw'
                        ? 'Chapa kumbukumbu ya usajili na taarifa kwa karatasi ya A4'
                        : 'Print subscription materials & briefing on clean A4 paper'
                    }
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{language === 'sw' ? 'Chapa Taarifa' : 'Print Legal Briefing'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadOfflineBriefing}
                    className="py-2.5 px-3 bg-[#FAF8F5] dark:bg-[#111A28] hover:bg-[#EAE2D2] dark:hover:bg-[#18253A] text-[#4A576D] dark:text-[#8C98AE] hover:text-[#121A28] dark:hover:text-white rounded-lg border border-[#E4DCCF] dark:border-[#202E44] transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#8C6D3B] dark:text-[#C5A880]" />
                    <span className="hidden sm:inline">
                      {language === 'sw' ? 'Nakala ya Nje (.txt)' : 'Offline Copy (.txt)'}
                    </span>
                  </button>
                </div>

                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={handleResetSubscription}
                    className="text-[11px] text-[#5C6A80] dark:text-[#718096] hover:text-[#8C6D3B] dark:hover:text-[#C5A880] underline transition-colors cursor-pointer"
                  >
                    {t('briefings.subAnother')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Gemini AI Periodic Corporate Legal Developments Digest Panel */}
        {(isDigestOpen || isGeneratingDigest || geminiDigest || digestError) && (
          <div className="relative z-10 mt-6 pt-5 border-t border-[#E4DCCF] dark:border-[#1C263A] space-y-3 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A880]" />
                <span className="text-xs font-mono uppercase tracking-wider text-[#8C6B32] dark:text-[#C5A880] font-semibold">
                  {geminiDigest?.editionLabel ||
                    (language === 'sw'
                      ? 'Muhtasari wa Sheria za Mashirika (Gemini AI)'
                      : 'Gemini Corporate Legal Developments Digest')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchCorporateDigest()}
                  disabled={isGeneratingDigest}
                  className="text-[11px] font-mono text-[#8C6B32] dark:text-[#C5A880] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isGeneratingDigest ? 'animate-spin' : ''}`} />
                  <span>{language === 'sw' ? 'Tengeneza Upya' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDigestOpen(false)}
                  className="text-[11px] font-mono text-[#5C6A80] dark:text-[#8C98AE] hover:text-[#121A28] dark:hover:text-white cursor-pointer"
                >
                  {language === 'sw' ? 'Ficha' : 'Hide'}
                </button>
              </div>
            </div>

            {isGeneratingDigest && (
              <div className="p-4 rounded-xl bg-white dark:bg-[#070B12] border border-[#E4DCCF] dark:border-[#1E2A40] flex items-center gap-3 text-xs text-[#4A576D] dark:text-[#93A1B8]">
                <RefreshCw className="w-4 h-4 animate-spin text-[#8C6B32] dark:text-[#C5A880] shrink-0" />
                <span>
                  {language === 'sw'
                    ? 'Gemini inachambua maendeleo ya hivi karibuni ya sheria za mashirika nchini Kenya na EAC...'
                    : 'Gemini is summarizing relevant corporate legal developments across Kenya & EAC statutes...'}
                </span>
              </div>
            )}

            {digestError && !isGeneratingDigest && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{digestError}</span>
              </div>
            )}

            {geminiDigest && !isGeneratingDigest && isDigestOpen && (
              <div className="space-y-3">
                <p className="text-xs text-[#324056] dark:text-[#BAC5D6] leading-relaxed p-3 rounded-xl bg-white/80 dark:bg-[#070B12] border border-[#E4DCCF] dark:border-[#1A2538]">
                  {geminiDigest.executiveSummary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {geminiDigest.developments.map((dev, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#070B12] border border-[#E4DCCF] dark:border-[#1A2538] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="text-[#8C6B32] dark:text-[#C5A880] font-semibold uppercase truncate">
                          {dev.topicArea}
                        </span>
                        <span className="text-[#5C6A80] dark:text-[#78869E] truncate">
                          {dev.statutoryReference}
                        </span>
                      </div>
                      <h5 className="text-xs font-semibold text-[#121A28] dark:text-white leading-snug">
                        {dev.headline}
                      </h5>
                      <p className="text-[11px] text-[#4A576D] dark:text-[#93A1B8] leading-relaxed">
                        {dev.summary}
                      </p>
                      <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 pt-1 border-t border-[#EFE8DA] dark:border-[#182234]">
                        {language === 'sw' ? 'Hatua: ' : 'Action: '}
                        {dev.practicalTakeaway}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible Current Issue Synopsis */}
        {isPreviewOpen && (
          <div className="mt-6 pt-6 border-t border-[#E4DCCF] dark:border-[#1C263A] space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase text-[#8C6D3B] dark:text-[#C5A880] font-semibold">
                {language === 'sw'
                  ? 'Toleo XXVII (Novemba 2026) · Muhtasari wa Taarifa za Kisheria'
                  : 'Vol. XXVII (November 2026) · Executive Intelligence Synopsis'}
              </span>
              <span className="text-[10px] font-mono text-[#5C6A80] dark:text-[#718096]">
                {language === 'sw' ? 'Taarifa 4 za Kina' : '4 In-Depth Briefings'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 bg-white dark:bg-[#070B12] rounded-xl border border-[#E4DCCF] dark:border-[#1A2538] space-y-1">
                <span className="text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880] block font-semibold">
                  1. COMPANIES ACT 2015
                </span>
                <h5 className="text-xs font-semibold text-[#121A28] dark:text-white">
                  {language === 'sw' ? 'Usajili wa Wamiliki Halisi (BRS)' : 'BRS Beneficial Ownership'}
                </h5>
                <p className="text-[11px] text-[#4A576D] dark:text-[#8C98AE] leading-relaxed">
                  {language === 'sw'
                    ? 'Utekelezaji mkali chini ya Kifungu 93A; faini kwa kutowasilisha taarifa za amana.'
                    : 'Strict enforcement under Section 93A; statutory penalties for undisclosed nominee trusts.'}
                </p>
              </div>

              <div className="p-3 bg-white dark:bg-[#070B12] rounded-xl border border-[#E4DCCF] dark:border-[#1A2538] space-y-1">
                <span className="text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880] block font-semibold">
                  2. SECTIONAL PROPERTIES
                </span>
                <h5 className="text-xs font-semibold text-[#121A28] dark:text-white">
                  {language === 'sw' ? 'Ubadilishaji wa Hati ArdhiSasa' : 'ArdhiSasa Lease Conversions'}
                </h5>
                <p className="text-[11px] text-[#4A576D] dark:text-[#8C98AE] leading-relaxed">
                  {language === 'sw'
                    ? 'Mahakama Kuu imesisitiza kubadilishwa kwa mikataba ya muda mrefu kuwa hati miliki za sehemu.'
                    : 'High Court upholds mandatory conversion of long-term commercial sub-leases to sectional titles.'}
                </p>
              </div>

              <div className="p-3 bg-white dark:bg-[#070B12] rounded-xl border border-[#E4DCCF] dark:border-[#1A2538] space-y-1">
                <span className="text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880] block font-semibold">
                  3. COMMERCIAL ARBITRATION
                </span>
                <h5 className="text-xs font-semibold text-[#121A28] dark:text-white">
                  {language === 'sw' ? 'Amri za Msuluhishi wa Dharura' : 'Emergency Arbitrator Relief'}
                </h5>
                <p className="text-[11px] text-[#4A576D] dark:text-[#8C98AE] leading-relaxed">
                  {language === 'sw'
                    ? 'Utekelezaji wa moja kwa moja wa amri za NCIA chini ya Kifungu 36 cha Sheria ya Usuluhishi.'
                    : 'Direct judicial enforcement of NCIA conservatory awards under Section 36 of Arbitration Act.'}
                </p>
              </div>

              <div className="p-3 bg-white dark:bg-[#070B12] rounded-xl border border-[#E4DCCF] dark:border-[#1A2538] space-y-1">
                <span className="text-[10px] font-mono text-[#8C6D3B] dark:text-[#C5A880] block font-semibold">
                  4. STATUTORY REMUNERATION
                </span>
                <h5 className="text-xs font-semibold text-[#121A28] dark:text-white">
                  {language === 'sw' ? 'Ulinzi wa Akaunti za Amana (ARO)' : 'ARO Escrow Protection'}
                </h5>
                <p className="text-[11px] text-[#4A576D] dark:text-[#8C98AE] leading-relaxed">
                  {language === 'sw'
                    ? 'Utenganishaji wa fedha za miradi katika akaunti rasmi za amana Upper Hill.'
                    : 'Segregation of advance project deposits at institutional trust facilities in Upper Hill.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Print-ready A4 briefing document */}
      <div id="printable-briefing" className="hidden font-serif text-black p-4 text-xs leading-relaxed">
        <div className="border-b-2 border-black pb-4 mb-4 text-center space-y-1 font-sans">
          <div className="text-[10px] uppercase tracking-widest font-mono text-slate-800 font-bold">
            REPUBLIC OF KENYA · THE SENIOR COUNSEL &amp; APPELLATE BAR
          </div>
          <h1 className="text-xl font-bold uppercase tracking-wider text-black">
            PETERSONS ANGWENYI &amp; ASSOCIATES ADVOCATES
          </h1>
          <p className="text-xs text-slate-700 font-serif">
            Upper Hill Chambers, 8th Floor, Mara Road, Nairobi · P.O. Box 48920-00100 GPO, Nairobi
          </p>
          <div className="text-[10px] font-mono text-slate-600 pt-1">
            TEL: {FIRM_DETAILS.phone} · EMAIL: {FIRM_DETAILS.email} · {FIRM_DETAILS.lskRoll}
          </div>
        </div>

        <div className="border border-black p-3 mb-4 bg-slate-50 flex items-center justify-between font-sans text-xs">
          <div>
            <span className="font-bold uppercase tracking-wider block text-black">
              MONTHLY CORPORATE LEGAL BRIEFING · VOL. XXVII
            </span>
            <span className="text-[10px] text-slate-700">
              Official Law Review Series &amp; Subscription Materials for General Counsels &amp; Executive Boards
            </span>
          </div>
          <div className="text-right text-[10px] font-mono">
            <span>ISSUE DATE: NOVEMBER 2026</span>
            <br />
            <span>REF: {subscriptionRef || 'PAA/BRF/2026/ED-11'}</span>
          </div>
        </div>

        <div className="border border-dashed border-slate-600 p-2.5 mb-4 text-[10px] font-mono bg-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span>
            SUBSCRIBER RECORD:{' '}
            <strong>
              {subscribedName
                ? `${subscribedName} (${subscribedEmail})`
                : subscribedEmail || 'Institutional Counsel / Corporate Board Subscriber'}
            </strong>
          </span>
          <span>
            PORTFOLIOS: <strong>{BRIEFING_TOPICS.filter((topic) => selectedTopics.includes(topic.id)).map((topic) => topic.label).join(', ')}</strong>
          </span>
          <span>CAP 80 S. 134 PRIVILEGE ENFORCED</span>
        </div>

        <div className="mb-4 text-justify italic text-[11px] text-slate-800 border-l-2 border-slate-800 pl-3">
          "This monthly digest is formulated by the Chambers Research &amp; Knowledge Management Desk under the direction of Senior Counsel Milton Angwenyi, summarizing key legislative enactments, superior court holdings, and regulatory guidelines impacting enterprise risk across Eastern Africa."
        </div>

        <div className="space-y-4 pt-1">
          <div className="border-t border-slate-300 pt-2">
            <h3 className="font-bold text-sm uppercase text-black font-sans mb-1">
              1. COMPANIES ACT 2015: BENEFICIAL OWNERSHIP DISCLOSURE &amp; BRS ENFORCEMENT
            </h3>
            <p className="text-[11px] text-justify">
              The Business Registration Service (BRS) has initiated strict enforcement proceedings under Section 93A of the Companies Act 2015. Companies failing to maintain an updated Register of Ultimate Beneficial Owners (UBO) face statutory compliance penalties. Nominee arrangements, offshore parent holdings, and trust structures exceeding the 10% threshold must be logged via the BRS registry portal.
            </p>
          </div>
          <div className="border-t border-slate-300 pt-2">
            <h3 className="font-bold text-sm uppercase text-black font-sans mb-1">
              2. SECTIONAL PROPERTIES ACT 2020: CONVERSION OF SUB-LEASES UNDER ARDHISASA
            </h3>
            <p className="text-[11px] text-justify">
              Developers and management corporations are mandated under Section 13(2) of the Sectional Properties Act 2020 to surrender long-term architectural sub-leases and register geo-referenced sectional title plans on ArdhiSasa to preserve chargeability and title transferability.
            </p>
          </div>
          <div className="border-t border-slate-300 pt-2">
            <h3 className="font-bold text-sm uppercase text-black font-sans mb-1">
              3. COMMERCIAL ARBITRATION: EMERGENCY ARBITRATOR INTERIM RELIEF (NCIA)
            </h3>
            <p className="text-[11px] text-justify">
              The High Court (Commercial Division) in Nairobi has reaffirmed that conservatory orders granted by emergency arbitrators under the Nairobi Centre for International Arbitration (NCIA) Rules 2015 are enforceable under Section 36 of the Arbitration Act 1995.
            </p>
          </div>
          <div className="border-t border-slate-300 pt-2">
            <h3 className="font-bold text-sm uppercase text-black font-sans mb-1">
              4. ADVOCATES (REMUNERATION) ORDER: CLIENT ESCROW SEGREGATION
            </h3>
            <p className="text-[11px] text-justify">
              All stakeholder deposits and advance retainers tendered under Cap 16 Schedule VI remain segregated in designated institutional trust facilities under the Advocates (Accounts) Rules.
            </p>
          </div>
        </div>

        <div className="border-t-2 border-black pt-4 mt-6 flex items-end justify-between text-[10px] font-mono">
          <div>
            <span className="font-bold block uppercase">CERTIFIED BY CHAMBERS REGISTRAR:</span>
            <span>Milton Angwenyi, SC &amp; Lead Advocates</span>
            <br />
            <span>Petersons Angwenyi &amp; Associates Advocates · Nairobi</span>
          </div>
          <div className="text-right">
            <div className="border border-black p-2 inline-block text-center min-w-[160px]">
              <span className="font-bold block uppercase text-[9px]">HIGH COURT ADVOCATES SEAL</span>
              <span className="italic font-serif block my-0.5">M. Angwenyi, SC</span>
              <span className="text-[8px] block">LSK Practising Certificate 2026</span>
            </div>
          </div>
        </div>

        <div className="pt-3 text-center text-[9px] text-slate-600 font-mono">
          Section 134 Evidence Act (Cap 80) Privilege Enforced · A4 Printer-Ready Edition · Official Chambers Publication
        </div>
      </div>
    </>
  );
};
