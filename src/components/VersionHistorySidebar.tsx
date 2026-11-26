import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  RotateCcw,
  Save,
  Eye,
  FileText,
  Scale,
  Sparkles,
  CheckCircle2,
  Plus,
  Edit3,
  Clock,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  TrackedDraftDocument,
  DocumentVersionSnapshot,
  VERSION_HISTORY_UPDATED_EVENT,
  loadTrackedDocumentsWithHistory,
  recordDocumentRevision,
  revertDocumentToVersion,
} from '../utils/draftVersionHistory';

interface VersionHistorySidebarProps {
  activeMatterReference?: string;
  onClose?: () => void;
  className?: string;
}

export const VersionHistorySidebar: React.FC<VersionHistorySidebarProps> = ({
  activeMatterReference,
  onClose,
  className = '',
}) => {
  const { language } = useLanguage();
  const [docs, setDocs] = useState<TrackedDraftDocument[]>(() =>
    loadTrackedDocumentsWithHistory()
  );
  const [selectedDocId, setSelectedDocId] = useState<string>(() => {
    const initial = loadTrackedDocumentsWithHistory();
    const matterMatch = activeMatterReference
      ? initial.find((d) => d.matterReference === activeMatterReference)
      : null;
    return matterMatch?.id || initial[0]?.id || '';
  });

  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);
  const [isEditingActive, setIsEditingActive] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Sync automatically with localStorage changes from LegalMemoDraftModal or other tabs
  useEffect(() => {
    const refreshFromStorage = () => {
      const latest = loadTrackedDocumentsWithHistory();
      setDocs(latest);
      if (latest.length > 0 && !latest.some((d) => d.id === selectedDocId)) {
        setSelectedDocId(latest[0].id);
      }
    };

    window.addEventListener(VERSION_HISTORY_UPDATED_EVENT, refreshFromStorage);
    window.addEventListener('storage', refreshFromStorage);
    return () => {
      window.removeEventListener(VERSION_HISTORY_UPDATED_EVENT, refreshFromStorage);
      window.removeEventListener('storage', refreshFromStorage);
    };
  }, [selectedDocId]);

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || docs[0] || null,
    [docs, selectedDocId]
  );

  const orderedVersions = useMemo(() => {
    if (!activeDoc) return [];
    return [...activeDoc.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  }, [activeDoc]);

  const previewVersion = useMemo(
    () =>
      previewVersionId && activeDoc
        ? activeDoc.versions.find((v) => v.versionId === previewVersionId) || null
        : null,
    [activeDoc, previewVersionId]
  );

  const showFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleSelectDoc = (doc: TrackedDraftDocument) => {
    setSelectedDocId(doc.id);
    setPreviewVersionId(null);
    setIsEditingActive(false);
    setIsCreatingNew(false);
  };

  const handleStartEdit = () => {
    if (!activeDoc) return;
    setIsCreatingNew(false);
    setEditTitle(activeDoc.currentTitle);
    setEditContent(activeDoc.currentContent);
    setChangeNote('');
    setIsEditingActive(true);
    setPreviewVersionId(null);
  };

  const handleStartNewDraft = () => {
    setIsCreatingNew(true);
    setIsEditingActive(true);
    setEditTitle(
      activeMatterReference
        ? `Legal Memo: ${activeMatterReference} Addendum`
        : 'New Chambers Legal Memo Draft'
    );
    setEditContent('');
    setChangeNote('Initial draft checkpoint');
    setPreviewVersionId(null);
  };

  const handleSaveRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContent.trim()) return;

    const targetId = isCreatingNew
      ? `vault-draft-${Date.now().toString(36)}`
      : activeDoc?.id || `vault-draft-${Date.now().toString(36)}`;

    const updatedDocs = recordDocumentRevision({
      id: targetId,
      title: editTitle.trim() || 'Legal Memo Draft',
      content: editContent,
      docType: isCreatingNew ? 'legal-memo' : activeDoc?.docType || 'draft',
      matterReference: activeMatterReference,
      changeSummary: changeNote.trim() || undefined,
    });

    setDocs(updatedDocs);
    setSelectedDocId(targetId);
    setIsEditingActive(false);
    setIsCreatingNew(false);
    setChangeNote('');

    const savedDoc = updatedDocs.find((d) => d.id === targetId);
    const latestNum = savedDoc?.versions[savedDoc.versions.length - 1]?.versionNumber ?? 1;
    showFeedback(
      language === 'sw'
        ? `Toleo v${latestNum} limehifadhiwa kwenye historia.`
        : `Saved iteration v${latestNum} to Version History.`
    );
  };

  const handleRevert = (version: DocumentVersionSnapshot) => {
    if (!activeDoc) return;
    const result = revertDocumentToVersion(activeDoc.id, version.versionId);
    setDocs(result.docs);
    setPreviewVersionId(null);
    setIsEditingActive(false);
    if (result.restoredFromNumber && result.newVersionNumber) {
      showFeedback(
        language === 'sw'
          ? `Imerejeshwa kwenye v${result.restoredFromNumber} kama toleo jipya v${result.newVersionNumber}.`
          : `Reverted to v${result.restoredFromNumber} (logged as v${result.newVersionNumber}).`
      );
    }
  };

  const getCharDeltaLabel = (
    version: DocumentVersionSnapshot,
    indexInDesc: number
  ): string | null => {
    const prevVersion = orderedVersions[indexInDesc + 1];
    if (!prevVersion) {
      return language === 'sw' ? 'Toleo la kwanza' : 'Baseline';
    }
    const delta = version.content.length - prevVersion.content.length;
    if (delta === 0) return language === 'sw' ? 'Kichwa kimebadilishwa' : 'Title updated';
    return delta > 0 ? `+${delta} chars` : `${delta} chars`;
  };

  const renderDocTypeBadge = (docType: TrackedDraftDocument['docType']) => {
    if (docType === 'gemini-memo') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#C5A880]/15 border border-[#C5A880]/40 text-[9px] font-mono text-[#E4C999] uppercase">
          <Sparkles className="w-2.5 h-2.5" />
          <span>Gemini Memo</span>
        </span>
      );
    }
    if (docType === 'legal-memo') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-[9px] font-mono text-emerald-300 uppercase">
          <Scale className="w-2.5 h-2.5" />
          <span>Legal Memo</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#162136] border border-[#283959] text-[9px] font-mono text-[#94A3B8] uppercase">
        <FileText className="w-2.5 h-2.5" />
        <span>Draft</span>
      </span>
    );
  };

  return (
    <aside
      aria-label="Draft and Legal Memo Version History"
      className={`w-full lg:w-[370px] xl:w-[400px] shrink-0 bg-[#080C14] border-t lg:border-t-0 lg:border-l border-[#1E293E] flex flex-col max-h-full ${className}`}
    >
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 bg-[#0E1523] border-b border-[#1E293E] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#C5A880]/15 border border-[#C5A880]/40 flex items-center justify-center text-[#C5A880] shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-cinzel font-bold text-white truncate">
              {language === 'sw' ? 'Historia ya Matoleo' : 'Version History'}
            </h4>
            <p className="text-[10px] font-mono text-[#8C98AE] truncate">
              {docs.length} {language === 'sw' ? 'Rasimu & Kumbukumbu' : 'Tracked Drafts & Memos'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleStartNewDraft}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162033] hover:bg-[#1E2C45] border border-[#C5A880]/40 text-[10px] font-mono text-[#E4C999] cursor-pointer transition-colors"
            title={language === 'sw' ? 'Unda rasimu mpya' : 'Create new tracked draft'}
          >
            <Plus className="w-3 h-3" />
            <span>{language === 'sw' ? 'Mpya' : 'New'}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Version History sidebar"
              className="p-1.5 rounded-lg text-[#8C98AE] hover:text-white hover:bg-[#1A2436] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusFeedback && (
        <div
          role="status"
          className="mx-4 mt-3 p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-[11px] text-emerald-300 flex items-center gap-2 animate-fadeIn"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {/* Scrollable Sidebar Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Tracked Draft / Legal Memo Selector */}
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C98AE] block">
            {language === 'sw' ? 'Chagua Kumbukumbu au Rasimu:' : 'Select Draft or Legal Memo:'}
          </span>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {docs.map((doc) => {
              const isSelected = activeDoc?.id === doc.id && !isCreatingNew;
              const latestNum =
                doc.versions[doc.versions.length - 1]?.versionNumber ?? doc.versions.length;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#151F33] border-[#C5A880] shadow-md'
                      : 'bg-[#0C121E] border-[#1B2538] hover:border-[#2C3C5A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    {renderDocTypeBadge(doc.docType)}
                    <span className="text-[10px] font-mono text-[#C5A880] font-semibold">
                      v{latestNum}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {doc.currentTitle}
                  </div>
                  {doc.matterReference && (
                    <div className="text-[10px] font-mono text-[#64748B] mt-0.5 truncate">
                      {doc.matterReference}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Draft Editor OR Selected Version Preview */}
        {isEditingActive ? (
          <form
            onSubmit={handleSaveRevision}
            className="p-3.5 rounded-xl bg-[#0D1422] border border-[#C5A880]/50 space-y-2.5 animate-fadeIn"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-[#E4C999]">
              <span>
                {isCreatingNew
                  ? language === 'sw'
                    ? 'Rasimu Mpya'
                    : 'New Tracked Draft'
                  : language === 'sw'
                    ? 'Hariri & Hifadhi Toleo Jipya'
                    : 'Edit & Record New Revision'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsEditingActive(false);
                  setIsCreatingNew(false);
                }}
                className="text-[#8C98AE] hover:text-white cursor-pointer"
              >
                {language === 'sw' ? 'Ghairi' : 'Cancel'}
              </button>
            </div>

            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Document or Memo Title"
              className="w-full px-3 py-1.5 rounded-lg bg-[#080C14] border border-[#233148] focus:border-[#C5A880] text-xs text-white outline-none"
            />

            <textarea
              rows={7}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              placeholder="Enter or revise memo / draft content..."
              className="w-full px-3 py-2 rounded-lg bg-[#080C14] border border-[#233148] focus:border-[#C5A880] text-[11px] font-mono text-[#CBD5E1] leading-relaxed outline-none resize-y"
            />

            <input
              type="text"
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Maelezo mafupi ya mabadiliko (hiari)...'
                  : 'Revision note (optional, e.g. Updated Section 7 citation)...'
              }
              className="w-full px-3 py-1.5 rounded-lg bg-[#080C14] border border-[#233148] focus:border-[#C5A880] text-[11px] text-[#E2E8F0] placeholder-[#5A677E] outline-none"
            />

            <button
              type="submit"
              disabled={!editContent.trim()}
              className="w-full py-2 px-3 rounded-lg bg-[#C5A880] hover:brightness-105 text-[#0A0E17] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {language === 'sw' ? 'Hifadhi Toleo Jipya' : 'Save New Revision'}
              </span>
            </button>
          </form>
        ) : (
          activeDoc && (
            <div className="p-3 rounded-xl bg-[#0D1422] border border-[#1E2A40] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#C5A880] font-semibold">
                  {previewVersion
                    ? `Snapshot Preview · v${previewVersion.versionNumber}`
                    : language === 'sw'
                      ? 'Maudhui ya Sasa'
                      : 'Active Content'}
                </span>

                <div className="flex items-center gap-1.5">
                  {previewVersion && (
                    <button
                      type="button"
                      onClick={() => setPreviewVersionId(null)}
                      className="text-[10px] font-mono text-[#8C98AE] hover:text-white underline cursor-pointer"
                    >
                      {language === 'sw' ? 'Rudi Sasa' : 'Show Current'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#162134] hover:bg-[#1E2D45] border border-[#2A3B57] text-[10px] font-mono text-[#E4C999] cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{language === 'sw' ? 'Hariri' : 'Edit'}</span>
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#070B12] border border-[#172133] max-h-40 overflow-y-auto text-[11px] font-mono text-[#CBD5E1] whitespace-pre-wrap leading-relaxed">
                {previewVersion ? previewVersion.content : activeDoc.currentContent}
              </div>

              {previewVersion &&
                previewVersion.versionNumber !== orderedVersions[0]?.versionNumber && (
                  <button
                    type="button"
                    onClick={() => handleRevert(previewVersion)}
                    className="w-full py-2 px-3 rounded-lg bg-[#C5A880] hover:brightness-105 text-[#0A0E17] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {language === 'sw'
                        ? `Rejesha kwenye Toleo v${previewVersion.versionNumber}`
                        : `Revert to Version v${previewVersion.versionNumber}`}
                    </span>
                  </button>
                )}
            </div>
          )
        )}

        {/* Version History Timeline */}
        {activeDoc && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C98AE]">
                {language === 'sw' ? 'Mfuatano wa Mabadiliko' : 'Revision Timeline'} (
                {orderedVersions.length})
              </span>
              <span className="text-[10px] font-mono text-[#64748B]">
                {language === 'sw' ? 'Hifadhi ya Ndani' : 'Local Audit Log'}
              </span>
            </div>

            <div className="space-y-2">
              {orderedVersions.map((ver, idx) => {
                const isLatest = idx === 0;
                const isPreviewing = previewVersionId === ver.versionId;
                const deltaLabel = getCharDeltaLabel(ver, idx);

                return (
                  <div
                    key={ver.versionId}
                    className={`p-3 rounded-xl border transition-all space-y-2 ${
                      isPreviewing
                        ? 'bg-[#162236] border-[#C5A880]'
                        : isLatest
                          ? 'bg-[#111A2B] border-[#C5A880]/45'
                          : 'bg-[#0C121D] border-[#1A2438] hover:border-[#2A3A58]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            isLatest
                              ? 'bg-[#C5A880] text-[#0A0E17]'
                              : 'bg-[#172133] text-[#E4C999] border border-[#283855]'
                          }`}
                        >
                          v{ver.versionNumber}
                        </span>
                        {isLatest && (
                          <span className="text-[10px] font-mono text-emerald-400 uppercase font-semibold">
                            {language === 'sw' ? 'Ya Sasa' : 'Current'}
                          </span>
                        )}
                        {ver.revertedFromVersion && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300">
                            {language === 'sw'
                              ? `Imerejeshwa v${ver.revertedFromVersion}`
                              : `Restored v${ver.revertedFromVersion}`}
                          </span>
                        )}
                      </div>

                      {deltaLabel && (
                        <span className="text-[10px] font-mono text-[#718096]">
                          {deltaLabel}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#CBD5E1] leading-snug">
                      {ver.changeSummary}
                    </p>

                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#64748B]">
                      <span className="truncate">{ver.author}</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="w-2.5 h-2.5" />
                        <span>
                          {new Date(ver.timestamp).toLocaleDateString(
                            language === 'sw' ? 'sw-KE' : 'en-GB',
                            { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
                          )}
                        </span>
                      </span>
                    </div>

                    {!isLatest && (
                      <div className="pt-1.5 border-t border-[#1A2538] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewVersionId((prev) =>
                              prev === ver.versionId ? null : ver.versionId
                            )
                          }
                          className="flex-1 py-1.5 px-2 rounded-lg bg-[#141E2F] hover:bg-[#1C2A42] border border-[#263652] text-[11px] text-[#CBD5E1] hover:text-white flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye className="w-3 h-3 text-[#C5A880]" />
                          <span>
                            {isPreviewing
                              ? language === 'sw'
                                ? 'Ficha'
                                : 'Hide'
                              : language === 'sw'
                                ? 'Hakiki'
                                : 'Preview'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRevert(ver)}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-[#C5A880]/15 hover:bg-[#C5A880] border border-[#C5A880]/50 text-[11px] font-semibold text-[#E4C999] hover:text-[#0A0E17] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>
                            {language === 'sw' ? 'Rejesha' : 'Revert'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
