import React, { useState, useEffect } from 'react';
import { Check, ChevronRight, ChevronLeft, X, Sparkles, Plus, Copy, Download, FileText } from 'lucide-react';
import { CLAUSE_STAGES, ClauseStage } from '../data/legalDefaults';
import { cleanLegalMarkup } from '../utils/markdownActs';
import { downloadWordDocument } from '../utils/wordExport';

interface StepWizardModalProps {
  isOpen: boolean;
  onClose?: () => void;
  act?: { id: string; title: string; reference?: string; category?: string; client: string; content: string } | null;
  availableClauses: Array<{ id: string; title: string; stage?: ClauseStage; text: string }>;
  onSave: (newContent: string, options?: { downloadedWord?: boolean }) => void;
}

export function StepWizardModal({
  isOpen,
  onClose,
  act,
  availableClauses,
  onSave,
}: StepWizardModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [draftContent, setDraftContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExportingWord, setIsExportingWord] = useState(false);

  useEffect(() => {
    if (act) {
      setDraftContent(cleanLegalMarkup(act.content || ''));
    }
  }, [act, isOpen]);

  if (!isOpen) return null;

  const stages = CLAUSE_STAGES;
  const currentStage = stages[stepIdx] || stages[0];

  const stageClauses = availableClauses.filter(
    (c) => (c.stage || 'Clauses contractuelles') === currentStage
  );

  const handleApplyClause = (clauseText: string) => {
    const cleanClause = cleanLegalMarkup(clauseText);
    setDraftContent((prev) => {
      const base = prev.trimEnd();
      return base ? `${base}\n\n${cleanClause}` : cleanClause;
    });
  };

  const handleCopyClause = (clauseText: string, id: string) => {
    navigator.clipboard.writeText(clauseText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCloseModal = () => {
    if (onClose) {
      onClose();
    } else {
      const modal = document.getElementById('wizard-modal');
      if (modal) modal.style.display = 'none';
    }
  };

  const handleExportWord = async () => {
    setIsExportingWord(true);
    try {
      await downloadWordDocument({
        title: act?.title || 'Acte juridique',
        reference: act?.reference,
        category: act?.category,
        client: act?.client,
        content: draftContent,
        lineSpacing: 1.15,
      });
    } finally {
      setIsExportingWord(false);
    }
  };

  return (
    <div
      id="wizard-modal"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print overflow-y-auto"
      onClick={handleCloseModal}
    >
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#f8fafc]">
          <div>
            <div className="text-xs font-semibold text-[#1e3a8a] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Assistant de rédaction pas à pas · Étape {stepIdx + 1} sur {stages.length}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">{currentStage}</h3>
            {act && (
              <p className="text-xs text-slate-500 truncate max-w-md">
                Acte en cours : {act.title}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Fermer l'assistant"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="bg-slate-100 h-1.5 w-full">
          <div
            className="bg-[#1e3a8a] h-1.5 transition-all duration-300"
            style={{ width: `${((stepIdx + 1) / stages.length) * 100}%` }}
          />
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-[#1e3a8a] flex items-center justify-between">
            <span>
              Étape procédurale n°{stepIdx + 1} : <strong>{currentStage}</strong>. Insérez les clauses recommandées ou écrivez librement.
            </span>
            <span className="font-mono text-[11px] text-blue-800 bg-white px-2 py-0.5 rounded border border-blue-200">
              {stepIdx + 1} / {stages.length}
            </span>
          </div>

          {/* Recommended clauses for this stage */}
          {stageClauses.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Clauses-types certifiées pour cette étape ({stageClauses.length}) :
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {stageClauses.map((clause) => (
                  <div
                    key={clause.id}
                    className="border border-slate-200 bg-white hover:border-[#1e3a8a]/40 p-3 rounded-xl text-xs space-y-2 transition-colors flex flex-col justify-between shadow-2xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center justify-between">
                        <span className="truncate">{clause.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-3 mt-1 leading-relaxed">
                        {clause.text}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleCopyClause(clause.text, clause.id)}
                        className="text-[11px] text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 font-medium"
                      >
                        {copiedId === clause.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span className="text-emerald-700">Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyClause(clause.text)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-[#1e3a8a] text-[#1e3a8a] hover:text-white rounded-md text-[11px] font-semibold transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Insérer</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic p-3 bg-slate-50 rounded-lg border border-slate-200">
              Aucune clause spécifique enregistrée pour cette étape. Vous pouvez rédiger directement dans le canevas ci-dessous.
            </div>
          )}

          {/* Live Act Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Corps de l’acte en cours de rédaction :
              </label>
              <span className="text-[11px] text-slate-400">
                {draftContent.length} caractères · Modifiable à tout instant
              </span>
            </div>
            <textarea
              rows={9}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder="Rédigez ou collez vos écritures ici..."
              className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl p-3.5 text-sm font-sans leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a] focus:bg-white"
            />
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-[#f8fafc] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
            className="border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Précédent</span>
          </button>

          <div className="text-[11px] font-medium text-slate-500 hidden md:flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[#1e3a8a]" />
            <span>Sortie Word (.docx) · Justifié · Interligne 1,15</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stepIdx < stages.length - 1 ? (
              <>
                <button
                  type="button"
                  disabled={isExportingWord || !draftContent.trim()}
                  onClick={async () => {
                    await handleExportWord();
                  }}
                  className="border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-[#1e3a8a] px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  title="Télécharger dès maintenant en Word (.docx) justifié, interligne 1,15"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isExportingWord ? 'Export...' : 'Word (.docx)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStepIdx((prev) => Math.min(stages.length - 1, prev + 1))}
                  className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                >
                  <span>Étape suivante</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSave(draftContent, { downloadedWord: false });
                    handleCloseModal();
                  }}
                  className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Enregistrer</span>
                </button>
                <button
                  type="button"
                  disabled={isExportingWord}
                  onClick={async () => {
                    await handleExportWord();
                    onSave(draftContent, { downloadedWord: true });
                    handleCloseModal();
                  }}
                  className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  <span>{isExportingWord ? 'Génération...' : 'Finaliser & Word (.docx)'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
