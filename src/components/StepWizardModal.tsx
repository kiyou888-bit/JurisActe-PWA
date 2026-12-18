import React, { useState } from 'react';
import { Check, ChevronRight, ChevronLeft, X, Sparkles, Layers } from 'lucide-react';
import { CLAUSE_STAGES, ClauseStage } from '../data/legalDefaults';

interface StepWizardModalProps {
  isOpen: boolean;
  act: { id: string; title: string; client: string; content: string };
  availableClauses: Array<{ id: string; title: string; stage?: ClauseStage; text: string }>;
  onSave: (newContent: string) => void;
}

export function StepWizardModal({ isOpen, act, availableClauses, onSave }: StepWizardModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [draftContent, setDraftContent] = useState(act.content);

  const stages = CLAUSE_STAGES;
  const currentStage = stages[stepIdx] || stages[0];

  const stageClauses = availableClauses.filter(
    (c) => (c.stage || 'Clauses contractuelles') === currentStage
  );

  const handleApplyClause = (clauseText: string) => {
    setDraftContent((prev) => `${prev.trimEnd()}${clauseText}`);
  };

  if (!isOpen) {
    return (
      <div
        id="wizard-modal"
        style={{ display: 'none' }}
        className="fixed inset-0 z-50 bg-slate-900/50 items-center justify-center p-4 no-print"
      >
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#f8fafc]">
            <div>
              <div className="text-xs font-mono text-[#1e3a8a] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Assistant de saisie pas à pas · Étape {stepIdx + 1} sur {stages.length}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{currentStage}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                const modal = document.getElementById('wizard-modal');
                if (modal) modal.style.display = 'none';
              }}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            <div className="text-xs text-slate-600 leading-relaxed">
              Sélectionnez ci-dessous les clauses-types de l’étape <strong>{currentStage}</strong> ou rédigez librement. L’avocat peut effacer, copier-coller ou conserver en l’état.
            </div>

            {stageClauses.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-800">
                  Clauses-types disponibles pour cette étape ({stageClauses.length}) :
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {stageClauses.map((clause) => (
                    <button
                      key={clause.id}
                      type="button"
                      onClick={() => handleApplyClause(clause.text)}
                      className="text-left border border-slate-200 bg-white hover:bg-blue-50 hover:border-[#1e3a8a]/40 p-3 rounded-lg text-xs space-y-1 transition-colors"
                    >
                      <div className="font-semibold text-slate-900 flex items-center justify-between">
                        <span>{clause.title}</span>
                        <span className="text-[10px] text-[#1e3a8a] font-mono">+ Insérer</span>
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">{clause.text}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contenu actuel de l’acte (modifiable en direct) :
              </label>
              <textarea
                rows={10}
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-3.5 text-xs font-mono leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-[#f8fafc] flex items-center justify-between">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
              className="border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-4テナ text-slate-700 px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Étape précédente</span>
            </button>

            <div className="text-xs font-medium text-slate-500 tabular-nums">
              {stepIdx + 1} / {stages.length}
            </div>

            <div className="flex items-center gap-2">
              {stepIdx < stages.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((prev) => Math.min(stages.length - 1, prev + 1))}
                  className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Étape suivante</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onSave(draftContent);
                    const modal = document.getElementById('wizard-modal');
                    if (modal) modal.style.display = 'none';
                  }}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Check className="h-4 w-4" />
                  <span>Enregistrer l’acte</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
