import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Gavel,
  Scale,
  Search
} from 'lucide-react';
import {
  buildGuidesMarkdownExport,
  DEADLINE_RULES,
  DeadlineRule,
  FUNDAMENTAL_TEXTS,
  JURISDICTION_GUIDES,
  LegalMatter,
  PROCEDURE_CHECKLISTS
} from '../data/legalGuidesData';
import { downloadWordDocument } from '../utils/wordExport';

const MATTERS: LegalMatter[] = [
  'Toutes',
  'OHADA & Exécution',
  'Civil & Commercial',
  'Pénal',
  'Administratif',
  'Social',
  'Cour Suprême & CCJA',
  'Juridictions spéciales'
];

function computeDeadlineDate(startDateIso: string, rule: DeadlineRule): {
  rawDate: Date;
  adjustedDate: Date;
  rolledOver: boolean;
} | null {
  if (!startDateIso) return null;
  const parts = startDateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);

  if (rule.unit === 'hours') {
    d.setHours(d.getHours() + rule.amount);
  } else if (rule.unit === 'days') {
    d.setDate(d.getDate() + rule.amount);
  } else if (rule.unit === 'months') {
    const targetMonth = d.getMonth() + rule.amount;
    const origDay = d.getDate();
    d.setMonth(targetMonth);
    // Clamp overflow (e.g. Jan 31 + 1 month -> Feb 28)
    if (d.getDate() !== origDay) {
      d.setDate(0);
    }
    if (rule.isFranc) {
      d.setDate(d.getDate() + 1);
    }
  } else if (rule.unit === 'years') {
    d.setFullYear(d.getFullYear() + rule.amount);
  }

  const rawDate = new Date(d.getTime());
  const adjustedDate = new Date(d.getTime());
  let rolledOver = false;

  // Report au jour ouvrable suivant si samedi (6) ou dimanche (0)
  if (rule.unit !== 'hours') {
    const day = adjustedDate.getDay();
    if (day === 6) {
      adjustedDate.setDate(adjustedDate.getDate() + 2);
      rolledOver = true;
    } else if (day === 0) {
      adjustedDate.setDate(adjustedDate.getDate() + 1);
      rolledOver = true;
    }
  }

  return { rawDate, adjustedDate, rolledOver };
}

function formatFrLong(d: Date): string {
  return d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

export default function LegalGuidesPanel() {
  const [subTab, setSubTab] = useState<'juridictions' | 'delais' | 'procedures' | 'textes'>('juridictions');
  const [matterFilter, setMatterFilter] = useState<LegalMatter>('Toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Interactive deadline calculator state
  const [calcRuleId, setCalcRuleId] = useState<string>('ohada-oppos-ip');
  const [calcStartDate, setCalcStartDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredJurisdictions = useMemo(() => {
    return JURISDICTION_GUIDES.filter((j) => {
      if (!normalizedSearch) return true;
      return (
        j.name.toLowerCase().includes(normalizedSearch) ||
        j.shortName.toLowerCase().includes(normalizedSearch) ||
        j.legalBasis.toLowerCase().includes(normalizedSearch) ||
        (j.amendment || '').toLowerCase().includes(normalizedSearch) ||
        j.jurisdictionScope.toLowerCase().includes(normalizedSearch) ||
        j.competencies.some((c) => c.toLowerCase().includes(normalizedSearch))
      );
    });
  }, [normalizedSearch]);

  const filteredDeadlines = useMemo(() => {
    return DEADLINE_RULES.filter((d) => {
      if (matterFilter !== 'Toutes' && d.matter !== matterFilter) return false;
      if (!normalizedSearch) return true;
      return (
        d.procedure.toLowerCase().includes(normalizedSearch) ||
        d.delayLabel.toLowerCase().includes(normalizedSearch) ||
        d.legalRef.toLowerCase().includes(normalizedSearch) ||
        d.sanction.toLowerCase().includes(normalizedSearch) ||
        d.startPoint.toLowerCase().includes(normalizedSearch) ||
        (d.note || '').toLowerCase().includes(normalizedSearch)
      );
    });
  }, [matterFilter, normalizedSearch]);

  const filteredProcedures = useMemo(() => {
    return PROCEDURE_CHECKLISTS.filter((p) => {
      if (matterFilter !== 'Toutes' && p.matter !== matterFilter) return false;
      if (!normalizedSearch) return true;
      return (
        p.title.toLowerCase().includes(normalizedSearch) ||
        p.legalBasis.toLowerCase().includes(normalizedSearch) ||
        p.summary.toLowerCase().includes(normalizedSearch) ||
        p.steps.some(
          (s) =>
            s.phase.toLowerCase().includes(normalizedSearch) ||
            s.detail.toLowerCase().includes(normalizedSearch)
        )
      );
    });
  }, [matterFilter, normalizedSearch]);

  const filteredTexts = useMemo(() => {
    return FUNDAMENTAL_TEXTS.filter((t) => {
      if (!normalizedSearch) return true;
      return (
        t.ref.toLowerCase().includes(normalizedSearch) ||
        t.title.toLowerCase().includes(normalizedSearch) ||
        (t.amendment || '').toLowerCase().includes(normalizedSearch) ||
        t.scope.toLowerCase().includes(normalizedSearch) ||
        t.keyArticles.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [normalizedSearch]);

  const selectedCalcRule = useMemo(
    () => DEADLINE_RULES.find((r) => r.id === calcRuleId) || DEADLINE_RULES[0],
    [calcRuleId]
  );

  const calcResult = useMemo(
    () => computeDeadlineDate(calcStartDate, selectedCalcRule),
    [calcStartDate, selectedCalcRule]
  );

  const handleExportMementoWord = async () => {
    setIsExporting(true);
    try {
      await downloadWordDocument({
        title: 'Mémento pratique — Juridictions, Délais & Procédures',
        reference: 'REF-JUDICIAIRE-CM-OHADA',
        category: 'Organisation judiciaire & Procédure',
        content: buildGuidesMarkdownExport(),
        filename: 'memento-juridictions-delais-procedures-cameroun-ohada',
        lineSpacing: 1.15
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1e3a8a] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md mb-2">
              <Scale className="h-3.5 w-3.5" />
              <span>Référentiel Droit Camerounais & OHADA</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              Guides pratiques : Juridictions, Délais & Procédures
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
              Synthèse approfondie fondée sur la <strong>Loi n° 2006/015 modifiée par la Loi n° 2011/027</strong> (organisation judiciaire), la <strong>Loi n° 2006/016 modifiée par la Loi n° 2017/014</strong> (Cour Suprême), la <strong>Loi n° 2006/022</strong> (Tribunaux Administratifs), la <strong>Loi n° 2007/001</strong> (JCE), le <strong>CPP</strong>, le <strong>CPCC</strong>, le <strong>Code du travail</strong> et l’<strong>AUPSRVE révisé (2023/2024)</strong>.
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportMementoWord}
            className="w-full lg:w-auto bg-[#1e3a8a] hover:bg-[#152a65] disabled:opacity-60 text-white px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 shadow-xs"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{isExporting ? 'Génération...' : 'Télécharger le Mémento (Word 1,15)'}</span>
          </button>
        </div>

        {/* Legal verification warning */}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Rappel déontologique :</strong> Ce guide est un aide-mémoire opérationnel. Vérifiez systématiquement les délais de distance (Art. 14–15 CPCC), les jours fériés légaux, la date d’introduction de la procédure (droit transitoire AUPSRVE Art. 337) ainsi que toute réforme législative postérieure.
          </p>
        </div>

        {/* Sub-navigation + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('juridictions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'juridictions'
                  ? 'bg-[#1e3a8a] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Gavel className="h-3.5 w-3.5" />
              <span>Juridictions ({JURISDICTION_GUIDES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('delais')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'delais'
                  ? 'bg-[#1e3a8a] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Délais & Calculateur ({DEADLINE_RULES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('procedures')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'procedures'
                  ? 'bg-[#1e3a8a] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Procédures ({PROCEDURE_CHECKLISTS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('textes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'textes'
                  ? 'bg-[#1e3a8a] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>Textes clés ({FUNDAMENTAL_TEXTS.length})</span>
            </button>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher loi, article, délai..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a] focus:bg-white"
            />
          </div>
        </div>

        {(subTab === 'delais' || subTab === 'procedures') && (
          <div className="flex flex-wrap items-center gap-1.5">
            {MATTERS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMatterFilter(m)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  matterFilter === m
                    ? 'bg-blue-50 border-blue-300 text-[#1e3a8a]'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: JURIDICTIONS */}
      {subTab === 'juridictions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredJurisdictions.map((j) => (
            <div
              key={j.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-2xs hover:border-slate-300 transition-colors flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">{j.level}</div>
                    <h4 className="text-base font-bold text-slate-900 mt-0.5">
                      {j.name}{' '}
                      <span className="font-mono text-xs text-[#1e3a8a]">({j.shortName})</span>
                    </h4>
                  </div>
                  {j.monetaryThreshold && (
                    <span className="font-mono text-xs font-bold text-[#1e3a8a] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
                      {j.monetaryThreshold}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 space-y-0.5">
                  <div className="font-semibold text-slate-900">{j.legalBasis}</div>
                  {j.amendment && <div className="text-[#1e3a8a] text-[11px]">{j.amendment}</div>}
                </div>

                <ul className="space-y-1.5 pt-1">
                  {j.competencies.map((comp, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{comp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-[#1e3a8a] font-medium leading-relaxed">
                Point pratique : {j.keyRules}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: DÉLAIS & CALCULATEUR */}
      {subTab === 'delais' && (
        <div className="space-y-5">
          {/* Interactive Deadline Calculator */}
          <div className="bg-blue-50/60 border border-blue-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1e3a8a]">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>Calculateur rapide d’échéance procédurale</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-6">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Procédure / Voie de recours
                </label>
                <select
                  value={calcRuleId}
                  onChange={(e) => setCalcRuleId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                >
                  {DEADLINE_RULES.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.matter}] {r.procedure} ({r.delayLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date de l’acte / signification
                </label>
                <input
                  type="date"
                  value={calcStartDate}
                  onChange={(e) => setCalcStartDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                />
              </div>
              <div className="md:col-span-3">
                <div className="bg-white border border-blue-300 rounded-lg px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Échéance estimée
                  </div>
                  <div className="text-xs font-bold text-[#1e3a8a] capitalize mt-0.5">
                    {calcResult ? formatFrLong(calcResult.adjustedDate) : '—'}
                  </div>
                </div>
              </div>
            </div>
            {calcResult && (
              <div className="text-[11px] text-slate-700 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <strong>Référence :</strong> {selectedCalcRule.legalRef}
                </span>
                <span>
                  <strong>Sanction :</strong> {selectedCalcRule.sanction}
                </span>
                {calcResult.rolledOver && (
                  <span className="text-amber-800 font-semibold">
                    Échéance tombant un week-end : reportée au lundi ouvrable suivant (vérifier les jours fériés).
                  </span>
                )}
                {selectedCalcRule.isFranc && (
                  <span className="text-emerald-800 font-semibold">
                    Délai franc pris en compte (+1 jour).
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Deadlines Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3 px-4">Procédure / Recours</th>
                    <th className="py-3 px-4 whitespace-nowrap">Délai légal</th>
                    <th className="py-3 px-4">Point de départ</th>
                    <th className="py-3 px-4">Texte & Article</th>
                    <th className="py-3 px-4">Sanction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredDeadlines.map((rule) => (
                    <tr
                      key={rule.id}
                      onClick={() => setCalcRuleId(rule.id)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      title="Cliquer pour charger dans le calculateur ci-dessus"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">{rule.procedure}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                          <span>{rule.matter}</span>
                          {rule.isAmended && (
                            <span className="text-emerald-700 font-semibold">
                              · Réforme 2023/2024
                            </span>
                          )}
                        </div>
                        {rule.note && (
                          <div className="text-[11px] text-[#1e3a8a] mt-1 leading-relaxed">
                            {rule.note}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap font-mono font-bold text-[#1e3a8a]">
                        {rule.delayLabel}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700 leading-relaxed">
                        {rule.startPoint}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700 font-medium">
                        {rule.legalRef}
                      </td>
                      <td className="py-3 px-4 align-top text-red-800 font-medium">
                        {rule.sanction}
                      </td>
                    </tr>
                  ))}
                  {filteredDeadlines.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                        Aucun délai ne correspond à votre recherche.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROCÉDURES PAS À PAS */}
      {subTab === 'procedures' && (
        <div className="space-y-4">
          {filteredProcedures.map((proc) => (
            <div
              key={proc.id}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-2xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-semibold text-[#1e3a8a]">{proc.matter}</div>
                  <h4 className="text-base font-bold text-slate-900 mt-0.5">{proc.title}</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{proc.summary}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
                  {proc.legalBasis}
                </span>
              </div>

              <div className="space-y-2.5">
                {proc.steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-slate-900">{s.phase}</div>
                      <div className="text-xs text-slate-700 leading-relaxed">{s.detail}</div>
                    </div>
                    {s.deadline && (
                      <span className="font-mono text-[11px] font-bold text-[#1e3a8a] bg-white border border-blue-200 px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                        {s.deadline}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {proc.pitfalls.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50/70 border border-red-200 space-y-1">
                  <div className="text-[11px] font-bold text-red-900 uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    <span>Points de vigilance</span>
                  </div>
                  <ul className="space-y-1 text-xs text-red-900">
                    {proc.pitfalls.map((pit, idx) => (
                      <li key={idx}>• {pit}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: TEXTES FONDAMENTAUX */}
      {subTab === 'textes' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="divide-y divide-slate-200">
            {filteredTexts.map((t) => (
              <div
                key={t.ref}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1e3a8a]">{t.ref}</span>
                    {t.amendment && (
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        · {t.amendment}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{t.title}</div>
                  <div className="text-xs text-slate-600">{t.scope}</div>
                </div>
                <div className="lg:text-right shrink-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Articles / repères clés
                  </div>
                  <div className="text-xs font-medium text-slate-800 mt-0.5 max-w-xs">
                    {t.keyArticles}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
