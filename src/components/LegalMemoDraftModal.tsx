import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Sparkles,
  Save,
  Trash2,
  Copy,
  Check,
  Download,
  RefreshCw,
  AlertCircle,
  FolderOpen,
  Scale,
  Plus,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  recordDocumentRevision,
  VERSION_HISTORY_UPDATED_EVENT,
} from '../utils/draftVersionHistory';

export interface MemoOutlineSection {
  heading: string;
  legalAnalysis: string;
  statutoryAuthorities: string[];
  recommendedActions: string[];
}

export interface MemoRiskItem {
  riskFactor: string;
  mitigationStrategy: string;
}

export interface GeneratedMemoResponse {
  title: string;
  matterReference: string;
  executiveThesis: string;
  issueStatements: string[];
  sections: MemoOutlineSection[];
  riskMatrix: MemoRiskItem[];
  conclusion: string;
  topic: string;
  jurisdictionFocus: string;
  generatedAt: string;
  model: string;
}

export interface SavedLegalMemoDraft {
  id: string;
  title: string;
  topic: string;
  jurisdictionFocus: string;
  text: string;
  savedAt: string;
  updatedAt: string;
}

interface LegalMemoDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: string;
}

const STORAGE_KEY_MEMO_DRAFTS = 'paa_legal_memo_drafts_v1';

const JURISDICTION_OPTIONS = [
  {
    id: 'kenya-corporate',
    labelEn: 'Kenya Superior Courts & BRS (Companies Act 2015)',
    labelSw: 'Mahakama za Juu Kenya & BRS (Sheria ya Makampuni 2015)',
  },
  {
    id: 'capital-banking',
    labelEn: 'CBK, CMA & Competition Authority (M&A / Finance)',
    labelSw: 'CBK, CMA & Mamlaka ya Ushindani (M&A / Fedha)',
  },
  {
    id: 'insolvency-restructuring',
    labelEn: 'Insolvency Act 2015 & Creditor Restructuring',
    labelSw: 'Sheria ya Ufilisi 2015 & Urekebishaji wa Madeni',
  },
  {
    id: 'eac-cross-border',
    labelEn: 'East African Community Cross-Border & KDPA 2019',
    labelSw: 'Biashara ya Kikanda EAC & Sheria ya Data KDPA 2019',
  },
];

const TOPIC_PRESETS = [
  {
    en: 'Shareholder Deadlock, Oppression Remedies & Buyout Options (Companies Act § 780)',
    sw: 'Mkwamo wa Wanahisa na Suluhu ya Ukandamizaji (Sheria ya Makampuni § 780)',
  },
  {
    en: 'M&A Share Purchase Due Diligence, CAK Merger Thresholds & Stamp Duty Exemptions',
    sw: 'Ukaguzi wa Ununuzi wa Hisa (M&A), Vigezo vya CAK na Ushuru wa Stempu',
  },
  {
    en: 'BRS Ultimate Beneficial Ownership (UBO) Compliance & Director Fiduciary Exposure',
    sw: 'Utiifu wa Usajili wa Wamiliki Halisi (BRS) na Wajibu wa Wakurugenzi',
  },
  {
    en: 'Administration Moratoriums & Enforcing Debenture Security under Insolvency Act 2015',
    sw: 'Kusitishwa kwa Madai ya Ufilisi na Utekelezaji wa Dhamana za Kampuni',
  },
];

function loadSavedDrafts(): SavedLegalMemoDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_MEMO_DRAFTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedLegalMemoDraft =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.text === 'string'
    );
  } catch {
    return [];
  }
}

function persistSavedDrafts(drafts: SavedLegalMemoDraft[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_MEMO_DRAFTS, JSON.stringify(drafts));
  } catch {
    // Ignore storage quota errors
  }
}

function formatMemoToPlainText(memo: GeneratedMemoResponse): string {
  const lines: string[] = [
    '====================================================================',
    'PETERSONS ANGWENYI & ASSOCIATES ADVOCATES — LEGAL MEMORANDUM OUTLINE',
    '====================================================================',
    `MEMORANDUM TITLE: ${memo.title}`,
    `MATTER REF:       ${memo.matterReference}`,
    `TOPIC:            ${memo.topic}`,
    `JURISDICTION:     ${memo.jurisdictionFocus}`,
    `DATE GENERATED:   ${new Date(memo.generatedAt).toLocaleString()}`,
    '',
    'I. QUESTIONS PRESENTED (ISSUES)',
    ...memo.issueStatements.map((q, idx) => `  ${idx + 1}. ${q}`),
    '',
    'II. EXECUTIVE LEGAL THESIS',
    memo.executiveThesis,
    '',
    'III. STRUCTURED ANALYSIS OUTLINE',
  ];

  memo.sections.forEach((sec, idx) => {
    lines.push(`\n  ${idx + 1}. ${sec.heading.toUpperCase()}`);
    lines.push(`     Analysis: ${sec.legalAnalysis}`);
    if (sec.statutoryAuthorities.length > 0) {
      lines.push(`     Authorities:`);
      sec.statutoryAuthorities.forEach((auth) => lines.push(`       - ${auth}`));
    }
    if (sec.recommendedActions.length > 0) {
      lines.push(`     Action Items:`);
      sec.recommendedActions.forEach((act) => lines.push(`       * ${act}`));
    }
  });

  if (memo.riskMatrix.length > 0) {
    lines.push('', 'IV. COMMERCIAL & REGULATORY RISK MATRIX');
    memo.riskMatrix.forEach((risk, idx) => {
      lines.push(`  ${idx + 1}. Risk: ${risk.riskFactor}`);
      lines.push(`     Mitigation: ${risk.mitigationStrategy}`);
    });
  }

  lines.push('', 'V. CONCLUSION & CHAMBERS ADVISORY', memo.conclusion);
  lines.push('====================================================================');

  return lines.join('\n');
}

export const LegalMemoDraftModal: React.FC<LegalMemoDraftModalProps> = ({
  isOpen,
  onClose,
  initialTopic = '',
}) => {
  const { language } = useLanguage();
  const [topic, setTopic] = useState(initialTopic);
  const [jurisdictionFocus, setJurisdictionFocus] = useState(JURISDICTION_OPTIONS[0].labelEn);
  const [clientContext, setClientContext] = useState('');
  const [outlineDepth, setOutlineDepth] = useState<'concise' | 'standard' | 'comprehensive'>('standard');

  const [isGenerating, setIsGenerating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [structuredMemo, setStructuredMemo] = useState<GeneratedMemoResponse | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftText, setDraftText] = useState('');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  const [savedDrafts, setSavedDrafts] = useState<SavedLegalMemoDraft[]>(() => loadSavedDrafts());
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen && initialTopic) {
      setTopic(initialTopic);
    }
  }, [isOpen, initialTopic]);

  useEffect(() => {
    const handleVersionSync = () => {
      const refreshed = loadSavedDrafts();
      setSavedDrafts(refreshed);
      if (activeDraftId) {
        const match = refreshed.find((d) => d.id === activeDraftId);
        if (match) {
          setDraftTitle(match.title);
          setDraftText(match.text);
        }
      }
    };
    window.addEventListener(VERSION_HISTORY_UPDATED_EVENT, handleVersionSync);
    window.addEventListener('storage', handleVersionSync);
    return () => {
      window.removeEventListener(VERSION_HISTORY_UPDATED_EVENT, handleVersionSync);
      window.removeEventListener('storage', handleVersionSync);
    };
  }, [activeDraftId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const showTempNotice = (msg: string) => {
    setSaveNotice(msg);
    window.setTimeout(() => {
      setSaveNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleGenerateOutline = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (cleanTopic.length < 3) {
      setApiError(
        language === 'sw'
          ? 'Tafadhali weka mada ya sheria za mashirika (angalau herufi 3).'
          : 'Please enter a corporate law topic (at least 3 characters).'
      );
      return;
    }

    setApiError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/legal-memo-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: cleanTopic,
          jurisdictionFocus,
          clientContext,
          outlineDepth,
          language,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload?.error ||
            (language === 'sw'
              ? 'Imeshindwa kuandaa muhtasari wa kumbukumbu kupitia Gemini API.'
              : 'Failed to generate structured memo outline via Gemini API.')
        );
      }

      const generated = payload as GeneratedMemoResponse;
      setStructuredMemo(generated);
      setDraftTitle(generated.title || cleanTopic);
      setDraftText(formatMemoToPlainText(generated));
      setActiveDraftId(null);
    } catch (err: any) {
      setApiError(
        err?.message ||
          (language === 'sw'
            ? 'Hitilafu imetokea wakati wa kuwasiliana na huduma ya Gemini.'
            : 'An error occurred while communicating with the Gemini service.')
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToLocalStorage = () => {
    const cleanText = draftText.trim();
    if (!cleanText) return;

    const nowIso = new Date().toISOString();
    const resolvedTitle =
      draftTitle.trim() ||
      topic.trim() ||
      (language === 'sw' ? 'Rasimu ya Kumbukumbu ya Kisheria' : 'Corporate Legal Memo Draft');

    if (activeDraftId) {
      const updatedList = savedDrafts.map((item) =>
        item.id === activeDraftId
          ? {
              ...item,
              title: resolvedTitle,
              topic: topic.trim() || item.topic,
              jurisdictionFocus,
              text: cleanText,
              updatedAt: nowIso,
            }
          : item
      );
      setSavedDrafts(updatedList);
      persistSavedDrafts(updatedList);
      recordDocumentRevision({
        id: activeDraftId,
        title: resolvedTitle,
        content: cleanText,
        docType: 'gemini-memo',
        author: 'Chambers Counsel (Legal Memo Draft)',
        changeSummary: 'Updated memo outline in Legal Memo Draft tool.',
      });
      showTempNotice(
        language === 'sw'
          ? 'Rasimu imesasishwa kwenye hifadhi ya kivinjari.'
          : 'Draft updated in localStorage.'
      );
      return;
    }

    const newId = `memo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newEntry: SavedLegalMemoDraft = {
      id: newId,
      title: resolvedTitle,
      topic: topic.trim() || resolvedTitle,
      jurisdictionFocus,
      text: cleanText,
      savedAt: nowIso,
      updatedAt: nowIso,
    };

    const updatedList = [newEntry, ...savedDrafts].slice(0, 20);
    setSavedDrafts(updatedList);
    persistSavedDrafts(updatedList);
    recordDocumentRevision({
      id: newId,
      title: resolvedTitle,
      content: cleanText,
      docType: 'gemini-memo',
      author: 'Chambers Counsel (Legal Memo Draft)',
      changeSummary: 'Created initial outline in Legal Memo Draft tool.',
    });
    setActiveDraftId(newId);
    showTempNotice(
      language === 'sw'
        ? 'Kumbukumbu imehifadhiwa kwenye localStorage.'
        : 'Memo saved to localStorage.'
    );
  };

  const handleLoadDraft = (draft: SavedLegalMemoDraft) => {
    setActiveDraftId(draft.id);
    setDraftTitle(draft.title);
    setTopic(draft.topic);
    setJurisdictionFocus(draft.jurisdictionFocus);
    setDraftText(draft.text);
    setStructuredMemo(null);
    setApiError(null);
  };

  const handleDeleteDraft = (id: string) => {
    const updated = savedDrafts.filter((d) => d.id !== id);
    setSavedDrafts(updated);
    persistSavedDrafts(updated);
    if (activeDraftId === id) {
      setActiveDraftId(null);
    }
  };

  const handleNewBlankDraft = () => {
    setActiveDraftId(null);
    setStructuredMemo(null);
    setTopic('');
    setClientContext('');
    setDraftTitle('');
    setDraftText('');
    setApiError(null);
  };

  const handleCopyText = async () => {
    if (!draftText.trim()) return;
    try {
      await navigator.clipboard.writeText(draftText);
    } catch {
      // Fallback ignored if sandboxed
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleDownloadTxt = () => {
    if (!draftText.trim()) return;
    const safeName = (draftTitle || topic || 'legal_memo_draft')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 48);
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `PAA_${safeName}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-memo-draft-modal-title"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-[#FAF8F5] dark:bg-[#0B111C] border border-[#DFD4C1] dark:border-[#C5A880]/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-7 py-4 bg-[#F2ECE0] dark:bg-[#111927] border-b border-[#E4DCCF] dark:border-[#222E46] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#C5A880]/20 border border-[#C5A880]/50 flex items-center justify-center text-[#8C6B32] dark:text-[#C5A880] shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="legal-memo-draft-modal-title"
                  className="text-base sm:text-lg font-cinzel font-bold text-[#121A28] dark:text-white tracking-wide truncate"
                >
                  {language === 'sw' ? 'Zana ya Rasimu ya Kumbukumbu ya Kisheria' : 'Legal Memo Draft'}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C5A880]/15 border border-[#C5A880]/40 text-[10px] font-mono text-[#8C6B32] dark:text-[#DFBE82] uppercase">
                  <Sparkles className="w-2.5 h-2.5" />
                  Gemini AI
                </span>
              </div>
              <p className="text-[11px] text-[#5C6A80] dark:text-[#8C98AE] truncate">
                {language === 'sw'
                  ? 'Tengeneza muundo wa hoja za sheria za mashirika na uhifadhi rasimu kwenye kivinjari chako.'
                  : 'Generate structured corporate law outlines via Gemini and save editable drafts to local storage.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Legal Memo Draft tool"
            className="p-2 rounded-lg text-[#5C6A80] dark:text-[#8C98AE] hover:text-[#121A28] dark:hover:text-white hover:bg-[#E4DCCF] dark:hover:bg-[#1A2538] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Left Prompt + Right Workspace & Saved Drafts */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCCF] dark:divide-[#1E2A40]">
          {/* Left Column: Topic Input & Saved Memos List */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-5 bg-[#FAF8F5] dark:bg-[#090E17]">
            <form onSubmit={handleGenerateOutline} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="memo-topic-input"
                    className="text-xs font-semibold text-[#121A28] dark:text-white uppercase tracking-wider font-mono"
                  >
                    {language === 'sw' ? 'Mada ya Sheria ya Mashirika *' : 'Corporate Law Topic *'}
                  </label>
                  <button
                    type="button"
                    onClick={handleNewBlankDraft}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#8C6B32] dark:text-[#C5A880] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{language === 'sw' ? 'Mpya' : 'New Draft'}</span>
                  </button>
                </div>
                <input
                  id="memo-topic-input"
                  type="text"
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (apiError) setApiError(null);
                  }}
                  placeholder={
                    language === 'sw'
                      ? 'mf. Haki za wanahisa wachache, muungano wa kampuni...'
                      : 'e.g. Minority shareholder buyout rights under Companies Act § 780...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1624] border border-[#DFD4C1] dark:border-[#24324A] focus:border-[#C5A880] focus:ring-1 focus:ring-[#C5A880] text-xs sm:text-sm text-[#121A28] dark:text-white placeholder-[#7A869B] dark:placeholder-[#5D6B82] outline-none transition-all"
                />

                {/* Quick Corporate Law Topic Presets */}
                <div className="mt-2.5 space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6F7A8F] dark:text-[#78869E] block">
                    {language === 'sw' ? 'Mifano ya Haraka:' : 'Quick Corporate Topics:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TOPIC_PRESETS.map((preset, idx) => {
                      const label = language === 'sw' ? preset.sw : preset.en;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setTopic(label);
                            setApiError(null);
                          }}
                          className="text-left px-2.5 py-1 rounded-lg bg-[#F1ECE1] dark:bg-[#121B2B] hover:bg-[#E7DEC9] dark:hover:bg-[#1A263D] border border-[#E4DCCF] dark:border-[#233148] text-[11px] text-[#4A576D] dark:text-[#A8B6CE] hover:text-[#121A28] dark:hover:text-white transition-colors cursor-pointer line-clamp-1"
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="memo-jurisdiction-select"
                  className="text-xs font-semibold text-[#121A28] dark:text-white uppercase tracking-wider font-mono block mb-1.5"
                >
                  {language === 'sw' ? 'Wigo wa Mamlaka / Sheria' : 'Jurisdiction & Regulatory Lens'}
                </label>
                <select
                  id="memo-jurisdiction-select"
                  value={jurisdictionFocus}
                  onChange={(e) => setJurisdictionFocus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1624] border border-[#DFD4C1] dark:border-[#24324A] focus:border-[#C5A880] text-xs text-[#121A28] dark:text-white outline-none"
                >
                  {JURISDICTION_OPTIONS.map((opt) => {
                    const val = language === 'sw' ? opt.labelSw : opt.labelEn;
                    return (
                      <option key={opt.id} value={val}>
                        {val}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label
                  htmlFor="memo-context-textarea"
                  className="text-xs font-semibold text-[#121A28] dark:text-white uppercase tracking-wider font-mono block mb-1.5"
                >
                  {language === 'sw' ? 'Muktadha wa Mteja au Muamala (Hiari)' : 'Transaction / Client Context (Optional)'}
                </label>
                <textarea
                  id="memo-context-textarea"
                  rows={3}
                  value={clientContext}
                  onChange={(e) => setClientContext(e.target.value)}
                  placeholder={
                    language === 'sw'
                      ? 'Eleza muundo wa hisa, tarehe za ukomo, au wasiwasi wa bodi...'
                      : 'Describe shareholding split, regulatory filings, cross-border parties, or key board questions...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0E1624] border border-[#DFD4C1] dark:border-[#24324A] focus:border-[#C5A880] text-xs text-[#121A28] dark:text-white placeholder-[#7A869B] dark:placeholder-[#5D6B82] outline-none resize-none"
                />
              </div>

              <div>
                <span className="text-xs font-semibold text-[#121A28] dark:text-white uppercase tracking-wider font-mono block mb-1.5">
                  {language === 'sw' ? 'Kina cha Muhtasari' : 'Outline Depth'}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['concise', 'standard', 'comprehensive'] as const).map((depth) => (
                    <button
                      key={depth}
                      type="button"
                      onClick={() => setOutlineDepth(depth)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-mono uppercase tracking-wider border transition-all cursor-pointer ${
                        outlineDepth === depth
                          ? 'bg-[#C5A880] text-[#0A0E17] border-[#C5A880] font-bold shadow-sm'
                          : 'bg-white dark:bg-[#0E1624] text-[#5C6A80] dark:text-[#8C98AE] border-[#DFD4C1] dark:border-[#24324A] hover:border-[#C5A880]/50'
                      }`}
                    >
                      {depth}
                    </button>
                  ))}
                </div>
              </div>

              {apiError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{apiError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isGenerating}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#C5A880] to-[#DFBE82] hover:brightness-105 text-[#0A0E17] text-xs font-bold uppercase tracking-wider transition-all shadow-lg shadow-[#C5A880]/20 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>
                      {language === 'sw' ? 'Inaandaa Muhtasari wa Gemini...' : 'Generating Outline via Gemini...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {language === 'sw' ? 'Tengeneza Muhtasari wa Kumbukumbu' : 'Generate Structured Memo Outline'}
                    </span>
                  </>
                )}
              </button>
            </form>

            {/* Saved Drafts List (localStorage) */}
            <div className="pt-4 border-t border-[#E4DCCF] dark:border-[#1E2A40] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-[#8C6B32] dark:text-[#C5A880] font-semibold flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>
                    {language === 'sw' ? 'Rasimu Zilizohifadhiwa' : 'Saved Drafts'} ({savedDrafts.length})
                  </span>
                </span>
              </div>

              {savedDrafts.length === 0 ? (
                <p className="text-[11px] text-[#5C6A80] dark:text-[#78869E] italic">
                  {language === 'sw'
                    ? 'Bado hakuna rasimu zilizohifadhiwa. Tengeneza muhtasari kisha ubofye "Hifadhi".'
                    : 'No saved memo drafts in local storage yet. Generate an outline and click Save.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {savedDrafts.map((draft) => {
                    const isSelected = activeDraftId === draft.id;
                    return (
                      <div
                        key={draft.id}
                        className={`p-2.5 rounded-xl border transition-all flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#C5A880]/15 border-[#C5A880]'
                            : 'bg-white dark:bg-[#0E1624] border-[#E4DCCF] dark:border-[#1E2A40] hover:border-[#C5A880]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadDraft(draft)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-[#121A28] dark:text-white block truncate">
                            {draft.title}
                          </span>
                          <span className="text-[10px] font-mono text-[#5C6A80] dark:text-[#8C98AE] block mt-0.5">
                            {new Date(draft.updatedAt).toLocaleDateString(
                              language === 'sw' ? 'sw-KE' : 'en-GB',
                              { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(draft.id)}
                          aria-label={`Delete saved draft ${draft.title}`}
                          className="p-1 text-[#7A869B] hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Structured Outline Preview & Editable Text Area */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col gap-4 bg-white dark:bg-[#0B111C]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A880]" />
                <span className="text-xs font-mono uppercase tracking-wider text-[#8C6B32] dark:text-[#C5A880] font-semibold">
                  {language === 'sw' ? 'Muundo na Maandishi ya Kumbukumbu' : 'Memo Outline & Editable Draft'}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {saveNotice && (
                  <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{saveNotice}</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleSaveToLocalStorage}
                  disabled={!draftText.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C5A880] hover:brightness-105 text-[#0A0E17] text-xs font-bold transition-all disabled:opacity-40 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {activeDraftId
                      ? language === 'sw'
                        ? 'Sasisha Hifadhi'
                        : 'Update Saved'
                      : language === 'sw'
                        ? 'Hifadhi Rasimu'
                        : 'Save to Local Storage'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyText}
                  disabled={!draftText.trim()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] dark:bg-[#141E2F] hover:bg-[#EAE2D2] dark:hover:bg-[#1C2A42] border border-[#DFD4C1] dark:border-[#24324A] text-xs text-[#121A28] dark:text-white transition-all disabled:opacity-40 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-[#8C6B32] dark:text-[#C5A880]" />}
                  <span>{copied ? (language === 'sw' ? 'Imenakiliwa' : 'Copied') : (language === 'sw' ? 'Nakili' : 'Copy')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  disabled={!draftText.trim()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] dark:bg-[#141E2F] hover:bg-[#EAE2D2] dark:hover:bg-[#1C2A42] border border-[#DFD4C1] dark:border-[#24324A] text-xs text-[#121A28] dark:text-white transition-all disabled:opacity-40 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#8C6B32] dark:text-[#C5A880]" />
                  <span>.txt</span>
                </button>
              </div>
            </div>

            {/* Structured Section Highlights (when freshly generated by Gemini) */}
            {structuredMemo && (
              <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#0E1624] border border-[#E4DCCF] dark:border-[#1E2A40] space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C6B32] dark:text-[#C5A880] font-semibold">
                    {structuredMemo.matterReference}
                  </span>
                  <span className="font-mono text-[10px] text-[#5C6A80] dark:text-[#8C98AE]">
                    {structuredMemo.sections.length} {language === 'sw' ? 'Sehemu Kuu' : 'Sections'} ·{' '}
                    {structuredMemo.issueStatements.length} {language === 'sw' ? 'Hoja' : 'Issues'}
                  </span>
                </div>
                <p className="text-[#324056] dark:text-[#CBD5E1] leading-relaxed">
                  {structuredMemo.executiveThesis}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {structuredMemo.sections.map((sec, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-white dark:bg-[#141E2F] border border-[#DFD4C1] dark:border-[#24324A] text-[10px] font-mono text-[#121A28] dark:text-[#E4C999]"
                    >
                      {idx + 1}. {sec.heading}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Draft Title */}
            <div>
              <label
                htmlFor="memo-draft-title-input"
                className="text-[11px] font-mono uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] block mb-1"
              >
                {language === 'sw' ? 'Kichwa cha Hifadhi' : 'Saved Draft Title'}
              </label>
              <input
                id="memo-draft-title-input"
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={
                  language === 'sw'
                    ? 'Kichwa cha rasimu yako...'
                    : 'Memorandum draft title...'
                }
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#0E1624] border border-[#DFD4C1] dark:border-[#24324A] focus:border-[#C5A880] text-xs sm:text-sm font-cinzel text-[#121A28] dark:text-white outline-none"
              />
            </div>

            {/* Editable Outline Textarea */}
            <div className="flex-1 flex flex-col min-h-[300px]">
              <label
                htmlFor="memo-draft-editor"
                className="text-[11px] font-mono uppercase tracking-wider text-[#5C6A80] dark:text-[#8C98AE] block mb-1"
              >
                {language === 'sw'
                  ? 'Maandishi ya Kumbukumbu (Hariri kabla ya kuhifadhi)'
                  : 'Memorandum Outline Text (Editable before saving)'}
              </label>
              <textarea
                id="memo-draft-editor"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={
                  language === 'sw'
                    ? 'Weka mada ya sheria za mashirika upande wa kushoto na ubofye "Tengeneza Muhtasari" kupata muundo wa kina hapa...'
                    : 'Enter a corporate law topic on the left and click "Generate Structured Memo Outline" to populate a full, editable chambers memo outline here...'
                }
                className="flex-1 w-full min-h-[300px] p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#070B12] border border-[#DFD4C1] dark:border-[#1E2A40] focus:border-[#C5A880] font-mono text-xs text-[#1D283A] dark:text-[#D9E2EF] leading-relaxed outline-none resize-y"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
