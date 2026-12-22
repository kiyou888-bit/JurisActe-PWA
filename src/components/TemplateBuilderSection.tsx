import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  FolderArchive,
  Layers,
  Loader2,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
  BookOpen,
} from 'lucide-react';
import { CLAUSE_STAGES, ClauseStage } from '../data/legalDefaults';
import {
  FirestoreTemplate,
  FirestoreTemplateClause,
  FirestoreTemplateField,
  JURIACT_CATEGORIES,
  JuriActCategory,
  OHADA_ACT_CATEGORIES,
  normalizeCategory,
  replacePlaceholderNth,
} from '../services/juriactFirestore';
import { cleanLegalMarkup, hasRawMarkup, MarkdownActPreview } from '../utils/markdownActs';
import { downloadWordDocument } from '../utils/wordExport';

export interface SourceActItem {
  id: string;
  source: 'cloud' | 'local' | 'compiled';
  compilation?: string;
  reference: string;
  title: string;
  category: string;
  client: string;
  content: string;
}

export interface StandardTemplate extends FirestoreTemplate {
  sourceSynthesisNote?: string;
  sourceActRefs?: Array<{ id: string; title: string; reference: string }>;
  storageOrigin?: 'local' | 'cloud';
  corporateForm?: string;
  phase?: string;
  pdfPage?: number;
  sourceDoc?: string;
}

interface ClauseOption {
  id: string;
  title: string;
  stage?: ClauseStage;
  sourceFreq?: string;
  text: string;
  isCloud: boolean;
}

interface TemplateBuilderSectionProps {
  availableActs: SourceActItem[];
  availableClauses: ClauseOption[];
  localTemplates: StandardTemplate[];
  cloudTemplates: FirestoreTemplate[];
  isSignedIn: boolean;
  onAddLocalTemplate: (tpl: StandardTemplate) => void;
  onUpdateLocalTemplate: (id: string, patch: Partial<StandardTemplate>) => void;
  onDeleteLocalTemplate: (id: string) => void;
  onSaveTemplateToCloud: (tpl: StandardTemplate) => Promise<void>;
  onDeleteCloudTemplate: (id: string) => Promise<void>;
  onInstantiateAct: (
    tpl: FirestoreTemplate,
    values: Record<string, string>,
    enabledClauses: string[],
    renderedContent: string
  ) => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenGuide?: () => void;
  customCategories?: string[];
  onAddCustomCategory?: (name: string) => void;
  preselectedCategory?: string | null;
  preselectedTemplateId?: string | null;
  onClearPreselection?: () => void;
}

interface SmartPreset {
  id: string;
  label: string;
  suggestedTitle: string;
  category: JuriActCategory;
  regex: RegExp;
}

const SMART_PRESETS: SmartPreset[] = [
  {
    id: 'memoire-ampliatif',
    label: 'Mémoire ampliatif',
    suggestedTitle: 'Modèle standard — Mémoire ampliatif devant la Cour Suprême',
    category: 'Cassation & Mémoires',
    regex: /m[ée]moire\s+ampliatif/i,
  },
  {
    id: 'memoire-reponse',
    label: 'Mémoire en réponse',
    suggestedTitle: 'Modèle standard — Mémoire en réponse / réplique',
    category: 'Cassation & Mémoires',
    regex: /m[ée]moire\s+(?:en\s+r[ée]ponse|en\s+r[ée]plique|en\s+duplique)/i,
  },
  {
    id: 'requete-appel',
    label: 'Requête d’appel / Défenses à exécution',
    suggestedTitle: 'Modèle standard — Requête aux fins de défenses à exécution provisoire',
    category: 'OHADA & Recouvrement',
    regex: /(?:d[ée]fenses\s+[àa]\s+ex[ée]cution|sursis\s+[àa]\s+ex[ée]cution|requ[eê]te\s+d['’]appel)/i,
  },
  {
    id: 'assignation',
    label: 'Assignation / Référé',
    suggestedTitle: 'Modèle standard — Assignation devant le Tribunal',
    category: 'Civil & Statut personnel',
    regex: /\b(?:assignation|r[ée]assignation|r[ée]f[ée]r[ée])\b/i,
  },
  {
    id: 'opposition-injonction',
    label: 'Opposition / Injonction de payer',
    suggestedTitle: 'Modèle standard — Opposition à ordonnance d’injonction de payer (OHADA)',
    category: 'OHADA & Recouvrement',
    regex: /(?:injonction\s+de\s+payer|opposition\s+[àa]|saisie[-\s]attribution|contentieux\s+de\s+l['’]ex[ée]cution)/i,
  },
  {
    id: 'recours-admin',
    label: 'Recours gracieux / Administratif',
    suggestedTitle: 'Modèle standard — Recours gracieux / contentieux administratif',
    category: 'Administratif & Foncier',
    regex: /(?:recours\s+gracieux|recours\s+contentieux|tribunal\s+administratif|chambre\s+administrative)/i,
  },
  {
    id: 'social-conciliation',
    label: 'Social / Tentative de conciliation',
    suggestedTitle: 'Modèle standard — Requête en tentative de conciliation (Droit du travail)',
    category: 'Social & Travail',
    regex: /(?:tentative\s+de\s+conciliation|inspecteur\s+du\s+travail|d[ée]l[ée]gu[ée].*travail|licenciement)/i,
  },
  {
    id: 'plainte-penal',
    label: 'Plainte / Citation directe',
    suggestedTitle: 'Modèle standard — Plainte avec constitution de partie civile / Citation directe',
    category: 'Pénal',
    regex: /(?:plainte|citation\s+directe|procureur\s+de\s+la\s+r[ée]publique)/i,
  },
];

function downloadBlob(filename: string, content: BlobPart, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugifyFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'modele-standard'
  );
}

function serializeTemplateToMarkdown(tpl: StandardTemplate): string {
  const escapeYaml = (s: string) => s.replace(/"/g, '\\"').replace(/\n/g, ' ');
  const frontmatter = [
    '---',
    `title: "${escapeYaml(tpl.title)}"`,
    `reference: "${escapeYaml(tpl.referenceCode)}"`,
    `category: "${escapeYaml(tpl.category)}"`,
    `description: "${escapeYaml(tpl.description)}"`,
    `variables: [${tpl.fields.map((f) => `"${f.key}"`).join(', ')}]`,
    '---',
  ].join('\n');

  const clausesBlock =
    tpl.optionalClauses && tpl.optionalClauses.length > 0
      ? '\n\n## Clauses optionnelles recommandées\n\n' +
        tpl.optionalClauses
          .map((c) => `### ${c.title}\n${c.body}`)
          .join('\n\n')
      : '';

  return `${frontmatter}\n\n${tpl.body}${clausesBlock}\n`;
}

function renderFilledDocument(
  tpl: StandardTemplate,
  values: Record<string, string>,
  enabledClauses: string[]
): string {
  let out = tpl.body;
  const placeholderCounts = new Map<string, number>();
  for (const field of tpl.fields) {
    if (field.placeholder && field.placeholder.startsWith('[') && field.placeholder.endsWith(']')) {
      placeholderCounts.set(field.placeholder, (placeholderCounts.get(field.placeholder) || 0) + 1);
    }
  }
  const seenPlaceholderIdx = new Map<string, number>();

  for (const field of tpl.fields) {
    const val = (values[field.key] || '').trim();
    out = out.split(`{{${field.key}}}`).join(val || `[${field.label}]`);
    if (field.placeholder && field.placeholder.startsWith('[') && field.placeholder.endsWith(']')) {
      const idx = seenPlaceholderIdx.get(field.placeholder) || 0;
      seenPlaceholderIdx.set(field.placeholder, idx + 1);
      if (val) {
        const totalForPlaceholder = placeholderCounts.get(field.placeholder) || 1;
        out = replacePlaceholderNth(
          out,
          field.placeholder,
          val,
          totalForPlaceholder > 1 ? idx : null
        );
      }
    }
  }
  out = out.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => {
    const val = (values[k] || '').trim();
    return val || `[${k}]`;
  });

  const activeClauses = (tpl.optionalClauses || []).filter((c) => enabledClauses.includes(c.key));
  if (activeClauses.length > 0) {
    out +=
      '\n\n' +
      activeClauses
        .map((c) => {
          let clauseBody = c.body;
          for (const [k, v] of Object.entries(values)) {
            clauseBody = clauseBody.split(`{{${k}}}`).join((v || '').trim() || `[${k}]`);
          }
          clauseBody = clauseBody.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '[$1]');
          return `### ${c.title}\n\n${clauseBody}`;
        })
        .join('\n\n');
  }
  return out;
}

export default function TemplateBuilderSection({
  availableActs,
  availableClauses,
  localTemplates,
  cloudTemplates,
  isSignedIn,
  onAddLocalTemplate,
  onUpdateLocalTemplate,
  onDeleteLocalTemplate,
  onSaveTemplateToCloud,
  onDeleteCloudTemplate,
  onInstantiateAct,
  onNotify,
  onOpenGuide,
  customCategories = [],
  onAddCustomCategory,
  preselectedCategory,
  preselectedTemplateId,
  onClearPreselection,
}: TemplateBuilderSectionProps) {
  const [sourceSearch, setSourceSearch] = useState('');
  const [sourceCategory, setSourceCategory] = useState<string>('Toutes');
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [previewSourceId, setPreviewSourceId] = useState<string | null>(null);

  const [targetTitle, setTargetTitle] = useState('');
  const [targetCategory, setTargetCategory] = useState<JuriActCategory>('Cassation & Mémoires');
  const [instructions, setInstructions] = useState('');
  const [includeClauses, setIncludeClauses] = useState(true);
  const [clauseStageFilter, setClauseStageFilter] = useState<'Toutes' | ClauseStage>('Toutes');
  const [editStageFilter, setEditStageFilter] = useState<'Toutes' | ClauseStage>('Toutes');
  const [selectedClauseIds, setSelectedClauseIds] = useState<string[]>([
    'clause-entete-cs',
    'clause-parties-contentieux',
    'clause-visas-ouverture',
    'clause-faits-rappel',
    'clause-forme-recevabilite',
    'clause-fond-cassation',
    'clause-dispositif-principal',
    'clause-cloture-judiciaire',
    'clause-bordereau-judiciaire',
  ]);

  const [isBuilding, setIsBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [templateTab, setTemplateTab] = useState<'structure' | 'fill' | 'edit'>('structure');
  const [fillValues, setFillValues] = useState<Record<string, string>>({});
  const [enabledClauses, setEnabledClauses] = useState<string[]>([]);
  const [copiedTplId, setCopiedTplId] = useState<string | null>(null);
  const [savingCloudId, setSavingCloudId] = useState<string | null>(null);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState<string>('Toutes');
  const [templateFormFilter, setTemplateFormFilter] = useState<string>('Toutes');
  const [templatePhaseFilter, setTemplatePhaseFilter] = useState<string>('Toutes');
  const [visibleTemplatesLimit, setVisibleTemplatesLimit] = useState<number>(60);
  const [newCategoryName, setNewCategoryName] = useState('');

  const importTplRef = useRef<HTMLInputElement>(null);

  const allCategoryOptions = useMemo(
    () => Array.from(new Set<string>([...JURIACT_CATEGORIES, ...customCategories])),
    [customCategories]
  );

  // Merge cloud + local templates (local first so newly constructed appear immediately at top)
  const allTemplates: StandardTemplate[] = useMemo(() => {
    const locals = localTemplates.map((t) => ({ ...t, storageOrigin: 'local' as const }));
    const clouds = cloudTemplates.map((t) => ({ ...t, storageOrigin: 'cloud' as const }));
    return [...locals, ...clouds];
  }, [localTemplates, cloudTemplates]);

  useEffect(() => {
    if (preselectedCategory) {
      setTemplateCategory(preselectedCategory);
      setTemplateFormFilter('Toutes');
      setTemplatePhaseFilter('Toutes');
    }
    if (preselectedTemplateId) {
      const target = allTemplates.find((t) => t.id === preselectedTemplateId);
      if (target) {
        setActiveTemplateId(target.id);
        setFillValues({});
        setEnabledClauses(
          (target.optionalClauses || []).filter((c) => c.defaultEnabled).map((c) => c.key)
        );
        setTemplateTab('fill');
      }
    }
    if (preselectedCategory || preselectedTemplateId) {
      onClearPreselection?.();
    }
  }, [preselectedCategory, preselectedTemplateId, allTemplates, onClearPreselection]);

  const resolveTplCategory = (t: StandardTemplate): string => {
    if (customCategories.includes(t.category)) return t.category;
    return normalizeCategory(t.category);
  };

  const templateCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let ohadaUmbrellaCount = 0;
    for (const t of allTemplates) {
      const cat = customCategories.includes(t.category) ? t.category : normalizeCategory(t.category);
      counts.set(cat, (counts.get(cat) || 0) + 1);
      if (
        t.id.startsWith('ohada_soc_') ||
        cat === 'Sociétés commerciales & GIE (OHADA)' ||
        cat.startsWith('OHADA — ')
      ) {
        ohadaUmbrellaCount += 1;
      }
    }
    if (ohadaUmbrellaCount > 0) {
      counts.set('Sociétés commerciales & GIE (OHADA)', ohadaUmbrellaCount);
    }
    return counts;
  }, [allTemplates, customCategories]);

  const availableCorporateForms = useMemo(() => {
    const forms = new Set<string>();
    for (const t of allTemplates) {
      if (t.corporateForm) forms.add(t.corporateForm);
    }
    return Array.from(forms);
  }, [allTemplates]);

  const availablePhases = useMemo(() => {
    const phases = new Set<string>();
    for (const t of allTemplates) {
      if (t.phase) phases.add(t.phase);
    }
    return Array.from(phases);
  }, [allTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (templateCategory !== 'Toutes') {
        const resolved = resolveTplCategory(t);
        if (templateCategory === 'Sociétés commerciales & GIE (OHADA)') {
          const isOhadaSoc =
            t.id.startsWith('ohada_soc_') ||
            resolved === 'Sociétés commerciales & GIE (OHADA)' ||
            resolved.startsWith('OHADA — ');
          if (!isOhadaSoc) return false;
        } else if (resolved !== templateCategory) {
          return false;
        }
      }
      if (templateFormFilter !== 'Toutes' && (t.corporateForm || '') !== templateFormFilter) {
        return false;
      }
      if (templatePhaseFilter !== 'Toutes' && (t.phase || '') !== templatePhaseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.referenceCode.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.corporateForm || '').toLowerCase().includes(q) ||
        (t.phase || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        t.body.slice(0, 1200).toLowerCase().includes(q)
      );
    });
  }, [allTemplates, templateSearch, templateCategory, templateFormFilter, templatePhaseFilter, customCategories]);

  useEffect(() => {
    setVisibleTemplatesLimit(60);
  }, [templateSearch, templateCategory, templateFormFilter, templatePhaseFilter]);

  const activeTemplate = useMemo(
    () =>
      allTemplates.find((t) => t.id === activeTemplateId) ??
      filteredTemplates[0] ??
      allTemplates[0] ??
      null,
    [allTemplates, filteredTemplates, activeTemplateId]
  );

  // Sync default enabled clauses when switching template
  const handleSelectTemplate = (tpl: StandardTemplate) => {
    setActiveTemplateId(tpl.id);
    setFillValues({});
    setEnabledClauses((tpl.optionalClauses || []).filter((c) => c.defaultEnabled).map((c) => c.key));
  };

  // Preset matching stats across the 487+ acts
  const presetStats = useMemo(() => {
    return SMART_PRESETS.map((preset) => {
      const matches = availableActs.filter(
        (a) => preset.regex.test(a.title) || preset.regex.test(a.content.slice(0, 1000))
      );
      return { preset, matches };
    });
  }, [availableActs]);

  const filteredSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    return availableActs.filter((a) => {
      const catOk = sourceCategory === 'Toutes' || normalizeCategory(a.category) === sourceCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.reference.toLowerCase().includes(q) ||
        a.client.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
      );
    });
  }, [availableActs, sourceSearch, sourceCategory]);

  const selectedSources = useMemo(() => {
    const byId = new Map(availableActs.map((a) => [a.id, a]));
    return selectedSourceIds.map((id) => byId.get(id)).filter((a): a is SourceActItem => Boolean(a));
  }, [availableActs, selectedSourceIds]);

  const previewSource = useMemo(
    () => (previewSourceId ? availableActs.find((a) => a.id === previewSourceId) ?? null : null),
    [availableActs, previewSourceId]
  );

  const toggleSourceSelection = (id: string) => {
    setSelectedSourceIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 6) {
        onNotify('Maximum 6 modèles sources simultanés pour préserver la précision de synthèse.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleApplySmartPreset = (preset: SmartPreset, matches: SourceActItem[]) => {
    if (matches.length === 0) {
      onNotify(`Aucun acte existant trouvé pour « ${preset.label} ».`);
      return;
    }
    // Score matches prioritizing exact title hit & substantive length, then pick up to 3 diverse acts
    const scored = [...matches]
      .sort((a, b) => {
        const aTitle = preset.regex.test(a.title) ? 2 : 0;
        const bTitle = preset.regex.test(b.title) ? 2 : 0;
        if (aTitle !== bTitle) return bTitle - aTitle;
        return Math.min(b.content.length, 15000) - Math.min(a.content.length, 15000);
      })
      .slice(0, 3);

    setSelectedSourceIds(scored.map((m) => m.id));
    setTargetTitle(preset.suggestedTitle);
    setTargetCategory(preset.category);
    setSourceCategory('Toutes');
    setSourceSearch('');
    onNotify(
      `${scored.length} acte(s) sélectionnés intelligemment pour « ${preset.label} ».`
    );
  };

  const selectedClauses = useMemo(() => {
    const idSet = new Set(selectedClauseIds);
    const stageOrder = new Map<string, number>(CLAUSE_STAGES.map((s, idx) => [s, idx]));
    return availableClauses
      .filter((c) => idSet.has(c.id))
      .sort((a, b) => {
        const oa = a.stage ? (stageOrder.get(a.stage) ?? 99) : 99;
        const ob = b.stage ? (stageOrder.get(b.stage) ?? 99) : 99;
        return oa - ob;
      });
  }, [availableClauses, selectedClauseIds]);

  const filteredStageClauses = useMemo(() => {
    if (clauseStageFilter === 'Toutes') return availableClauses;
    return availableClauses.filter((c) => (c.stage || 'Clauses contractuelles') === clauseStageFilter);
  }, [availableClauses, clauseStageFilter]);

  const filteredEditStageClauses = useMemo(() => {
    if (editStageFilter === 'Toutes') return availableClauses;
    return availableClauses.filter((c) => (c.stage || 'Clauses contractuelles') === editStageFilter);
  }, [availableClauses, editStageFilter]);

  const toggleClauseSelection = (id: string) => {
    setSelectedClauseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectFullPipelineClauses = () => {
    setSelectedClauseIds([
      'clause-entete-cs',
      'clause-parties-contentieux',
      'clause-visas-ouverture',
      'clause-faits-rappel',
      'clause-forme-recevabilite',
      'clause-fond-cassation',
      'clause-dispositif-principal',
      'clause-cloture-judiciaire',
      'clause-bordereau-judiciaire',
    ]);
    setIncludeClauses(true);
    onNotify('Parcours complet sélectionné : de l’En-tête au Bordereau de pièces.');
  };

  const handleBuildStandardTemplate = async () => {
    if (selectedSources.length === 0 && (!includeClauses || selectedClauses.length === 0)) {
      setBuildError('Sélectionnez au moins un acte source ou des clauses-types ci-dessus.');
      return;
    }
    setIsBuilding(true);
    setBuildError(null);

    try {
      const clausesContext = includeClauses
        ? selectedClauses.slice(0, 18).map((c) => ({
            stage: c.stage,
            title: c.title,
            body: c.text,
          }))
        : [];

      const response = await fetch('/api/build-standard-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetTitle: targetTitle.trim() || undefined,
          category: targetCategory,
          instructions: instructions.trim() || undefined,
          clausesContext,
          sourceActs: selectedSources.map((s) => ({
            id: s.id,
            title: s.title,
            reference: s.reference,
            category: s.category,
            client: s.client,
            content: s.content,
          })),
        }),
      });

      if (response.status === 404 || response.status === 405) {
        throw new Error(
          'Service de synthèse serveur indisponible sur cet hébergement statique. Utilisez « Assembler hors-ligne » ci-dessous.'
        );
      }

      const data = await response.json();
      if (!response.ok || !data.success || !data.template) {
        throw new Error(data.error || `Erreur serveur (${response.status})`);
      }

      const now = new Date().toISOString();
      const built: StandardTemplate = {
        id: `std_${Date.now()}`,
        ownerId: 'local',
        title: data.template.title,
        category: normalizeCategory(data.template.category),
        referenceCode: data.template.referenceCode || 'MOD-STD',
        description: data.template.description || '',
        body: data.template.body || '',
        fields: Array.isArray(data.template.fields) ? data.template.fields : [],
        optionalClauses: Array.isArray(data.template.optionalClauses) ? data.template.optionalClauses : [],
        sourceSynthesisNote: data.template.sourceSynthesisNote || '',
        sourceActRefs: selectedSources.map((s) => ({
          id: s.id,
          title: s.title,
          reference: s.reference,
        })),
        storageOrigin: 'local',
        createdAt: now,
        updatedAt: now,
      };

      onAddLocalTemplate(built);
      setActiveTemplateId(built.id);
      setFillValues({});
      setEnabledClauses(
        built.optionalClauses.filter((c) => c.defaultEnabled).map((c) => c.key)
      );
      setTemplateTab('structure');
      onNotify(`Modèle standard « ${built.title} » construit et prêt à être téléchargé.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la construction du modèle.';
      setBuildError(message);
    } finally {
      setIsBuilding(false);
    }
  };

  const handleBuildLocalStandardTemplate = () => {
    const activeClauses = includeClauses ? selectedClauses : [];
    if (selectedSources.length === 0 && activeClauses.length === 0) {
      setBuildError('Sélectionnez au moins un acte source ou cochez des clauses-types par étape.');
      return;
    }
    setBuildError(null);

    let body = '';
    const primary = selectedSources[0];

    if (selectedSources.length > 0) {
      body = primary.content.trim()
        .replace(/^--\s*page\s+\d+\s*--$/gim, '')
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '{{email_cabinet}}')
        .replace(/(?:\(\+?237\)|\+?237|\b(?:T[ée]l(?:[ée]phone)?|Fax)\s*[:.]?)\s*[\d.\-\s/()]{6,35}/gi, '{{telephone_cabinet}}')
        .replace(/\bB\.?\s*P\.?\s*[:.;]?\s*[0-9][0-9\s]{1,7}(?:\s+[A-Za-zÀ-ÿ\-]+)?/gi, '{{boite_postale}}')
        .replace(/\b(?:CABINET(?:\s+D['’]AVOCATS?)?|ETUDE|ÉTUDE)\s+(?:DE\s+)?(?:MA[ÎI]TRE|ME)\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'’\-\s]{2,50}/gi, '{{nom_cabinet}}')
        .replace(/\b(?:Me|Ma[îi]tre)\s+(?!d['’]|de\s|des\s|du\s|en\s|pour\s|d’ouvrage|d’oeuvre|d’œuvre|des\s+requêtes|de\s+céans|\[)([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'’\-]+(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'’\-]+){0,3})/g, '{{avocat_conseil}}')
        .replace(/(^|\n)(POUR\s*[:.]\s*)([^\n]+)/gi, '$1$2{{demandeur_nom}}')
        .replace(/(^|\n)(CONTRE\s*[:.]\s*)([^\n]+)/gi, '$1$2{{defendeur_nom}}')
        .replace(/(^|\n)(AFF(?:AIRE)?\s*[:.]\s*)([^\n]+)/gi, '$1$2{{demandeur_nom}} c/ {{defendeur_nom}}')
        .replace(
          /(POURVOI|DOSSIER|RECOURS|ORDONNANCE|ARR[ÊE]T|JUGEMENT)([ \t]*N°[ \t]*)([A-Z0-9][A-Z0-9./-]{1,28})/gi,
          '$1$2{{numero_dossier}}'
        )
        .replace(/\b(\d{1,2}\s+(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)\s+\d{4}|\d{2}\/\d{2}\/\d{4})\b/gi, '{{date_acte}}')
        .replace(/\b(\d{1,3}(?:[\s.]\d{3})+\s*(?:F\.?\s*CFA|FCFA|EUR|euros?))\b/gi, '{{montant_principal}}');

      if (selectedSources.length > 1) {
        const extraSections = selectedSources
          .slice(1)
          .map((src, idx) => {
            const excerpt = src.content
              .replace(/^--\s*page\s+\d+\s*--$/gim, '')
              .trim()
              .slice(0, 1200);
            return `\n\nVariante structurée (Source ${idx + 2} · ${src.reference})\n\n${excerpt}`;
          })
          .join('');
        body += extraSections;
      }

      if (activeClauses.length > 0) {
        const endClauses = activeClauses.filter(
          (c) =>
            c.stage === 'Dispositif' ||
            c.stage === 'Clôture & Réserves' ||
            c.stage === 'Bordereau de pièces'
        );
        if (endClauses.length > 0) {
          body +=
            '\n\n' +
            endClauses.map((c) => c.text.trim()).join('\n\n');
        }
      }
    } else {
      // Pure stage-by-stage construction from En-tête to Bordereau de pièces
      body = activeClauses.map((c) => c.text.trim()).join('\n\n');
    }
    body = cleanLegalMarkup(body);

    const knownFieldCatalog: Record<string, Omit<FirestoreTemplateField, 'key'>> = {
      section_juridiction: { label: 'Section / Chambre', type: 'text', section: 'En-tête & Juridiction', placeholder: 'Ex. SOCIALE / CIVILE', required: true },
      numero_pourvoi: { label: 'Numéro de pourvoi', type: 'text', section: 'En-tête & Juridiction', placeholder: 'Ex. 124/REP/2026', required: false },
      numero_dossier: { label: 'Numéro de dossier / RG', type: 'text', section: 'En-tête & Juridiction', placeholder: 'Ex. 098/S/2026', required: false },
      intitule_acte: { label: 'Intitulé de l’acte', type: 'text', section: 'En-tête & Juridiction', placeholder: 'Ex. MÉMOIRE AMPLIATIF', required: true },
      juridiction: { label: 'Juridiction saisie', type: 'text', section: 'En-tête & Juridiction', placeholder: 'Ex. Tribunal de Grande Instance du Wouri', required: true },
      juridiction_appel: { label: 'Haute Cour / Juridiction', type: 'text', section: 'Visas & Procédure', placeholder: 'Ex. LA COUR SUPRÊME', required: true },
      juridiction_origine: { label: 'Juridiction d’origine', type: 'text', section: 'Visas & Procédure', placeholder: 'Ex. Cour d’Appel du Littoral', required: false },
      demandeur_nom: { label: 'Demandeur / Requérant', type: 'text', section: 'Parties', placeholder: 'Nom ou dénomination sociale', required: true },
      demandeur_domicile: { label: 'Domicile / Siège du demandeur', type: 'text', section: 'Parties', placeholder: 'Ville, quartier, BP', required: false },
      avocat_demandeur: { label: 'Conseil du demandeur', type: 'text', section: 'Parties', placeholder: 'Nom de l’Avocat', required: false },
      defendeur_nom: { label: 'Défendeur / Intimé', type: 'text', section: 'Parties', placeholder: 'Nom ou dénomination sociale', required: true },
      defendeur_domicile: { label: 'Domicile / Siège du défendeur', type: 'text', section: 'Parties', placeholder: 'Ville, quartier, BP', required: false },
      avocat_defendeur: { label: 'Conseil du défendeur', type: 'text', section: 'Parties', placeholder: 'Nom de l’Avocat', required: false },
      expose_faits: { label: 'Exposé détaillé des faits', type: 'textarea', section: 'Faits & Procédure', placeholder: 'Chronologie factuelle du litige...', required: true },
      texte_loi_viole: { label: 'Texte de loi ou Acte Uniforme visé', type: 'text', section: 'Au fond & Moyens', placeholder: 'Ex. Art. 258 CPCC / Art. 10 AUPSRVE', required: false },
      grief_decision: { label: 'Grief formulé contre la décision', type: 'textarea', section: 'Au fond & Moyens', placeholder: 'En ce que la décision attaquée a...', required: false },
      regle_droit_applicable: { label: 'Règle de droit applicable', type: 'textarea', section: 'Au fond & Moyens', placeholder: 'Alors que selon la loi...', required: false },
      demande_principale: { label: 'Demande principale (Dispositif)', type: 'textarea', section: 'Dispositif', placeholder: 'Annuler / Casser / Condamner...', required: true },
      demande_subsidiaire: { label: 'Demande subsidiaire', type: 'textarea', section: 'Dispositif', placeholder: 'Ordonner une expertise / Réduire...', required: false },
      montant_principal: { label: 'Montant principal', type: 'text', section: 'Dispositif', placeholder: 'Ex. 5 000 000 FCFA', required: false },
      montant_dommages_interets: { label: 'Dommages-intérêts', type: 'text', section: 'Dispositif', placeholder: 'Ex. 1 000 000 FCFA', required: false },
      ville_redaction: { label: 'Ville de rédaction', type: 'text', section: 'Clôture & Réserves', placeholder: 'Ex. Douala / Yaoundé', required: true },
      date_acte: { label: 'Date de l’acte', type: 'date', section: 'Clôture & Réserves', placeholder: '', required: true },
      pieces_fond: { label: 'Pièces justificatives de fond', type: 'textarea', section: 'Bordereau de pièces', placeholder: 'Contrats, factures, relevés...', required: false },
      nombre_pieces: { label: 'Nombre total de pièces', type: 'number', section: 'Bordereau de pièces', placeholder: 'Ex. 5', required: false },
    };

    const usedKeys = Array.from(new Set(Array.from(body.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)).map((m) => m[1])));
    const fields: FirestoreTemplateField[] = usedKeys.map((key) => {
      const known = knownFieldCatalog[key];
      if (known) return { key, ...known };
      return {
        key,
        label: key
          .split('_')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        type: key.includes('date') ? 'date' : key.includes('faits') || key.includes('pieces') || key.includes('grief') ? 'textarea' : 'text',
        section: 'Champs complémentaires',
        placeholder: '',
        required: false,
      };
    });

    const optionalClauses: FirestoreTemplateClause[] = activeClauses.map((c, idx) => ({
      key: `clause_${idx + 1}`,
      title: c.stage ? `[${c.stage}] ${c.title}` : c.title,
      body: c.text.trim(),
      defaultEnabled: false,
    }));

    const now = new Date().toISOString();
    const built: StandardTemplate = {
      id: `std_${Date.now()}`,
      ownerId: 'local',
      title:
        targetTitle.trim() ||
        (primary
          ? primary.title
          : `Modèle multi-étapes (${activeClauses.length} clauses)`),
      category: targetCategory || (primary ? normalizeCategory(primary.category) : 'Cassation & Mémoires'),
      referenceCode: `MOD-${String(localTemplates.length + 1).padStart(3, '0')}`,
      description:
        selectedSources.length > 0
          ? `Modèle standard assemblé localement depuis ${selectedSources.length} acte(s) et ${activeClauses.length} clause(s)-type.`
          : `Modèle standard structuré étape par étape (${activeClauses.length} clauses de l’En-tête au Bordereau).`,
      sourceSynthesisNote:
        selectedSources.length > 0
          ? `Assemblage local déterministe depuis ${selectedSources.map((s) => s.reference).join(', ')} avec ${activeClauses.length} clause(s)-type.`
          : `Assemblage par étapes (${activeClauses.map((c) => c.stage || c.title).join(' → ')}).`,
      sourceActRefs: selectedSources.map((s) => ({ id: s.id, title: s.title, reference: s.reference })),
      body,
      fields,
      optionalClauses,
      storageOrigin: 'local',
      createdAt: now,
      updatedAt: now,
    };

    onAddLocalTemplate(built);
    setActiveTemplateId(built.id);
    setFillValues({});
    setEnabledClauses([]);
    setTemplateTab('structure');
    onNotify(`Modèle standard « ${built.title} » assemblé (${fields.length} variables).`);
  };

  const handleImportTemplateFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const now = new Date().toISOString();
      if (file.name.toLowerCase().endsWith('.json')) {
        const raw = JSON.parse(text);
        const list = Array.isArray(raw) ? raw : Array.isArray(raw.templates) ? raw.templates : [raw];
        let importedCount = 0;
        let lastId = '';
        for (const item of list) {
          if (!item || !item.body) continue;
          const id = `std_${Date.now()}_${importedCount}`;
          lastId = id;
          onAddLocalTemplate({
            id,
            ownerId: 'local',
            title: String(item.title || file.name.replace(/\.json$/i, '')),
            category: normalizeCategory(String(item.category || 'Contrats & Autre')),
            referenceCode: String(item.referenceCode || 'MOD-IMP'),
            description: String(item.description || ''),
            body: String(item.body),
            fields: Array.isArray(item.fields) ? item.fields : [],
            optionalClauses: Array.isArray(item.optionalClauses) ? item.optionalClauses : [],
            sourceSynthesisNote: item.sourceSynthesisNote || 'Modèle importé depuis fichier JSON.',
            storageOrigin: 'local',
            createdAt: now,
            updatedAt: now,
          });
          importedCount++;
        }
        if (lastId) setActiveTemplateId(lastId);
        onNotify(`${importedCount} modèle(s) standard(s) importé(s).`);
      } else {
        // Parse Markdown template & auto-detect {{variables}}
        const normalized = text.replace(/\r\n/g, '\n');
        let body = normalized;
        let title = file.name.replace(/\.(md|markdown|txt)$/i, '');
        let category: JuriActCategory = 'Contrats & Autre';
        let referenceCode = 'MOD-MD';
        let description = '';

        if (normalized.startsWith('---\n')) {
          const endIdx = normalized.indexOf('\n---\n', 4);
          if (endIdx !== -1) {
            const yaml = normalized.slice(4, endIdx);
            body = normalized.slice(endIdx + 5).trim();
            for (const line of yaml.split('\n')) {
              const idx = line.indexOf(':');
              if (idx === -1) continue;
              const k = line.slice(0, idx).trim().toLowerCase();
              const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
              if (k === 'title' && v) title = v;
              if ((k === 'reference' || k === 'referencecode') && v) referenceCode = v;
              if (k === 'category' && v) category = normalizeCategory(v);
              if (k === 'description' && v) description = v;
            }
          }
        }

        const keys = Array.from(new Set(Array.from(body.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)).map((m) => m[1])));
        const fields: FirestoreTemplateField[] = keys.map((key) => ({
          key,
          label: key
            .split('_')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' '),
          type: key.includes('date') ? 'date' : 'text',
          section: 'Variables détectées',
          placeholder: '',
          required: false,
        }));

        const id = `std_${Date.now()}`;
        onAddLocalTemplate({
          id,
          ownerId: 'local',
          title,
          category,
          referenceCode,
          description,
          body,
          fields,
          optionalClauses: [],
          sourceSynthesisNote: `Modèle importé depuis ${file.name}.`,
          storageOrigin: 'local',
          createdAt: now,
          updatedAt: now,
        });
        setActiveTemplateId(id);
        onNotify(`Modèle « ${title} » importé (${fields.length} variable(s) détectée(s)).`);
      }
    } catch {
      onNotify('Fichier modèle invalide.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadAllZip = async () => {
    const exportTargets = filteredTemplates.length > 0 ? filteredTemplates : allTemplates;
    if (exportTargets.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const tpl of exportTargets) {
        const fname = `${slugifyFilename(tpl.referenceCode + '-' + tpl.title)}.md`;
        zip.file(`modeles-markdown/${fname}`, serializeTemplateToMarkdown(tpl));
      }
      zip.file('catalogue-modeles-standards.json', JSON.stringify(exportTargets, null, 2));
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(
        `jurisacte-modeles-standards-${new Date().toISOString().slice(0, 10)}.zip`,
        blob,
        'application/zip'
      );
      onNotify(`${exportTargets.length} modèle(s) téléchargé(s) dans l’archive ZIP.`);
    } catch {
      onNotify('Erreur lors de la création de l’archive ZIP.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleCopyBody = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTplId(id);
    setTimeout(() => setCopiedTplId(null), 1800);
  };

  const handleAddFieldToActiveTemplate = () => {
    if (!activeTemplate || activeTemplate.storageOrigin === 'cloud') return;
    const rawKey = `variable_${activeTemplate.fields.length + 1}`;
    const nextField: FirestoreTemplateField = {
      key: rawKey,
      label: `Nouvelle variable ${activeTemplate.fields.length + 1}`,
      type: 'text',
      section: 'Champs complémentaires',
      placeholder: '',
      required: false,
    };
    onUpdateLocalTemplate(activeTemplate.id, {
      fields: [...activeTemplate.fields, nextField],
      body: `${activeTemplate.body}\n\n{{${rawKey}}}`,
    });
  };

  const renderedPreview = useMemo(() => {
    if (!activeTemplate) return '';
    return renderFilledDocument(activeTemplate, fillValues, enabledClauses);
  }, [activeTemplate, fillValues, enabledClauses]);

  const fieldsBySection = useMemo(() => {
    if (!activeTemplate) return [] as Array<[string, FirestoreTemplateField[]]>;
    const groups = new Map<string, FirestoreTemplateField[]>();
    for (const f of activeTemplate.fields) {
      const sec = f.section || 'Informations générales';
      if (!groups.has(sec)) groups.set(sec, []);
      groups.get(sec)!.push(f);
    }
    return Array.from(groups.entries());
  }, [activeTemplate]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Construction de modèles standards
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Sélectionnez des actes existants pour extraire leur structure, paramétrer les variables{' '}
            <span className="font-mono text-xs text-[#1e3a8a]">{'{{champ}}'}</span> et télécharger vos modèles standards réutilisables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={importTplRef}
            type="file"
            accept=".md,.markdown,.txt,.json"
            className="hidden"
            onChange={handleImportTemplateFile}
          />
          <button
            type="button"
            onClick={() => importTplRef.current?.click()}
            className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[#1e3a8a]" />
            <span>Importer un modèle (.md / .json)</span>
          </button>
          {allTemplates.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAllZip}
              disabled={isZipping}
              className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FolderArchive className="h-3.5 w-3.5 text-[#1e3a8a]" />
              <span>
                {isZipping
                  ? 'Préparation...'
                  : `Télécharger (.zip · ${filteredTemplates.length < allTemplates.length ? filteredTemplates.length : allTemplates.length})`}
              </span>
            </button>
          )}
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-[#1e3a8a] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Consulter la notice d'utilisation pas à pas"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#1e3a8a]" />
              <span>Notice pas à pas</span>
            </button>
          )}
        </div>
      </div>

      {/* PANEL 1: INTELLIGENT SOURCE SELECTION + SYNTHESIS BUILDER */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-[#1e3a8a] shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">
              1. Sélection intelligente des modèles sources ({availableActs.length} actes disponibles)
            </h3>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {selectedSources.length}/6 acte(s) sélectionné(s)
          </span>
        </div>

        {/* One-click typology presets computed from existing acts */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600">
            Pré-sélection rapide par famille d’acte (analyse les actes déjà présents) :
          </div>
          <div className="flex flex-wrap gap-2">
            {presetStats.map(({ preset, matches }) => (
              <button
                key={preset.id}
                type="button"
                disabled={matches.length === 0}
                onClick={() => handleApplySmartPreset(preset, matches)}
                className="border border-slate-200 bg-[#f8fafc] hover:bg-blue-50 hover:border-[#1e3a8a]/40 disabled:opacity-45 text-slate-800 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#1e3a8a] shrink-0" />
                <span>{preset.label}</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  ({matches.length})
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 2-column Builder Grid: Source Picker (Left) + Synthesis Controls (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Source Picker */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={sourceSearch}
                  onChange={(e) => setSourceSearch(e.target.value)}
                  placeholder="Filtrer les actes existants (titre, réf., contenu)..."
                  className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a]"
                />
              </div>
              <select
                value={sourceCategory}
                onChange={(e) => setSourceCategory(e.target.value)}
                aria-label="Catégorie source"
                className="bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
              >
                <option value="Toutes">Toutes catégories</option>
                {JURIACT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Selected sources summary strip */}
            {selectedSources.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 bg-blue-50/70 border border-blue-200/80 rounded-lg p-2.5">
                <span className="text-[11px] font-semibold text-[#1e3a8a] mr-1">Sources retenues :</span>
                {selectedSources.map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => toggleSourceSelection(src.id)}
                    className="inline-flex items-center gap-1 bg-white border border-blue-200 text-slate-800 px-2 py-1 rounded text-[11px] font-medium hover:bg-red-50 hover:border-red-200 hover:text-red-800 max-w-[220px]"
                    title="Retirer cette source"
                  >
                    <span className="font-mono text-[#1e3a8a] shrink-0">{src.reference}</span>
                    <span className="truncate">{src.title}</span>
                    <X className="h-3 w-3 shrink-0" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedSourceIds([])}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline ml-auto px-1"
                >
                  Tout vider
                </button>
              </div>
            )}

            {/* Scrollable act list */}
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-72 overflow-y-auto bg-[#f8fafc]">
              {filteredSources.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Aucun acte existant ne correspond à votre recherche.
                </div>
              ) : (
                filteredSources.slice(0, 80).map((act) => {
                  const checked = selectedSourceIds.includes(act.id);
                  return (
                    <div
                      key={act.id}
                      className={`px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors ${
                        checked ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSourceSelection(act.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1e3a8a] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {act.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            <span className="font-mono text-[#1e3a8a]">{act.reference}</span> · {act.category} ·{' '}
                            {act.content.length.toLocaleString('fr-FR')} car.
                          </div>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSourceId((prev) => (prev === act.id ? null : act.id))
                        }
                        className="text-[11px] font-medium text-slate-600 hover:text-[#1e3a8a] px-2 py-1 rounded border border-slate-200 bg-white whitespace-nowrap shrink-0"
                      >
                        {previewSourceId === act.id ? 'Masquer' : 'Extrait'}
                      </button>
                    </div>
                  );
                })
              )}
              {filteredSources.length > 80 && (
                <div className="p-2.5 text-center text-[11px] text-slate-500 bg-white">
                  Affichage limité aux 80 premiers résultats — affinez votre recherche pour cibler un acte précis.
                </div>
              )}
            </div>

            {previewSource && (
              <div className="border border-slate-200 rounded-lg bg-[#f8fafc] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 truncate">
                    Extrait : {previewSource.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSourceId(null)}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans max-h-40 overflow-y-auto leading-relaxed">
                  {previewSource.content.slice(0, 1800)}
                  {previewSource.content.length > 1800 ? '\n…' : ''}
                </pre>
              </div>
            )}
          </div>

          {/* Synthesis Parameters */}
          <div className="lg:col-span-5 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Intitulé du modèle standard cible
              </label>
              <input
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="Ex. Mémoire ampliatif standard — Cour Suprême"
                className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catégorie juridique
              </label>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as JuriActCategory)}
                className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
              >
                {JURIACT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Directives de construction (optionnel)
              </label>
              <textarea
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Ex. Conserver la structure En la forme / Au fond, paramétrer les références OHADA, ajouter une section sur la recevabilité et des clauses de dépens."
                className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-3 text-xs leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <div className="space-y-2.5 border border-slate-200 rounded-lg p-3 bg-[#f8fafc]">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeClauses}
                    onChange={(e) => setIncludeClauses(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a]"
                  />
                  <span>
                    Clauses-types par étape ({selectedClauses.length}/{availableClauses.length})
                  </span>
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectFullPipelineClauses}
                    className="text-[#1e3a8a] font-medium hover:underline"
                  >
                    En-tête → Bordereau
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedClauseIds([])}
                    className="text-slate-500 hover:text-slate-800"
                  >
                    Aucune
                  </button>
                </div>
              </div>

              {includeClauses && (
                <>
                  <select
                    value={clauseStageFilter}
                    onChange={(e) => setClauseStageFilter(e.target.value as 'Toutes' | ClauseStage)}
                    aria-label="Filtrer les clauses-types par étape"
                    className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="Toutes">Toutes les étapes (En-tête → Bordereau de pièces)</option>
                    {CLAUSE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
                    {filteredStageClauses.map((clause) => {
                      const checked = selectedClauseIds.includes(clause.id);
                      return (
                        <label
                          key={clause.id}
                          className={`flex items-start gap-2 px-2.5 py-2 cursor-pointer text-[11px] ${
                            checked ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleClauseSelection(clause.id)}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#1e3a8a] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-800 truncate">
                              {clause.title}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {clause.stage || 'Clause'}
                              {clause.sourceFreq ? ` · ${clause.sourceFreq}` : ''}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {buildError && (
              <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs leading-relaxed">
                {buildError}
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleBuildStandardTemplate}
                disabled={isBuilding || (selectedSources.length === 0 && (!includeClauses || selectedClauses.length === 0))}
                className="w-full bg-[#1e3a8a] hover:bg-[#172e6e] disabled:opacity-50 text-white py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {isBuilding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Synthèse intelligente en cours...</span>
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4" />
                    <span>Construire le modèle standard (IA)</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleBuildLocalStandardTemplate}
                disabled={isBuilding || (selectedSources.length === 0 && (!includeClauses || selectedClauses.length === 0))}
                className="w-full border border-slate-200 bg-[#f8fafc] hover:bg-slate-100 disabled:opacity-50 text-slate-800 py-2 px-4 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1e3a8a]" />
                <span>Assembler hors-ligne (actes + clauses-types)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* PANEL 2: CATÉGORIES D'ACTES ISSUES DES FORMULAIRES & MODÈLES */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Catégories d’actes créées avec les formulaires ({allTemplates.length} modèles & formulaires)
            </h3>
            <p className="text-xs text-slate-500">
              Sélectionnez une catégorie d’actes OHADA ou procédurale pour filtrer les formulaires correspondants et créer des actes.
            </p>
          </div>
          {onAddCustomCategory && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newCategoryName.trim();
                if (!trimmed) return;
                onAddCustomCategory(trimmed);
                setTemplateCategory(trimmed);
                setNewCategoryName('');
              }}
              className="flex items-center gap-1.5 shrink-0"
            >
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nouvelle catégorie..."
                className="bg-[#f8fafc] border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a] w-44"
              />
              <button
                type="submit"
                className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer</span>
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTemplateCategory('Toutes');
              setTemplateFormFilter('Toutes');
              setTemplatePhaseFilter('Toutes');
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              templateCategory === 'Toutes'
                ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                : 'bg-[#f8fafc] border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Toutes ({allTemplates.length})
          </button>
          {allCategoryOptions.map((cat) => {
            const count = templateCategoryCounts.get(cat) || 0;
            if (count === 0 && !customCategories.includes(cat)) return null;
            const active = templateCategory === cat;
            const isOhadaGroup =
              cat === 'Sociétés commerciales & GIE (OHADA)' ||
              (OHADA_ACT_CATEGORIES as readonly string[]).includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setTemplateCategory(cat);
                  if (!isOhadaGroup) {
                    setTemplateFormFilter('Toutes');
                    setTemplatePhaseFilter('Toutes');
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                    : isOhadaGroup
                      ? 'bg-blue-50/70 border-blue-200 text-[#1e3a8a] hover:bg-blue-100'
                      : 'bg-[#f8fafc] border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat} <span className="font-mono opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PANEL 3: CONSTRUCTED STANDARD TEMPLATES LIBRARY & DOWNLOADABLE WORKBENCH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog List */}
        <div className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden max-h-[75vh] overflow-y-auto">
          <div className="px-4 py-3 bg-[#f8fafc] border-b border-slate-200 space-y-2.5 sticky top-0 z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 tabular-nums">
                Modèles ({filteredTemplates.length}/{allTemplates.length})
              </span>
              {(templateSearch ||
                templateCategory !== 'Toutes' ||
                templateFormFilter !== 'Toutes' ||
                templatePhaseFilter !== 'Toutes') && (
                <button
                  type="button"
                  onClick={() => {
                    setTemplateSearch('');
                    setTemplateCategory('Toutes');
                    setTemplateFormFilter('Toutes');
                    setTemplatePhaseFilter('Toutes');
                  }}
                  className="text-[11px] font-medium text-[#1e3a8a] hover:underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Rechercher un modèle ou formulaire OHADA..."
                className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <select
              value={templateCategory}
              onChange={(e) => {
                const next = e.target.value;
                setTemplateCategory(next);
                if (
                  next !== 'Sociétés commerciales & GIE (OHADA)' &&
                  next !== 'Toutes' &&
                  !next.startsWith('OHADA — ')
                ) {
                  setTemplateFormFilter('Toutes');
                  setTemplatePhaseFilter('Toutes');
                }
              }}
              aria-label="Filtrer les modèles par catégorie"
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
            >
              <option value="Toutes">Toutes catégories ({allTemplates.length})</option>
              {allCategoryOptions.map((cat) => {
                const count = templateCategoryCounts.get(cat) || 0;
                return (
                  <option key={cat} value={cat}>
                    {cat} ({count})
                  </option>
                );
              })}
            </select>

            {availableCorporateForms.length > 0 &&
              (templateCategory === 'Toutes' ||
                templateCategory === 'Sociétés commerciales & GIE (OHADA)' ||
                templateCategory.startsWith('OHADA — ')) && (
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={templateFormFilter}
                    onChange={(e) => setTemplateFormFilter(e.target.value)}
                    aria-label="Filtrer par forme sociale OHADA"
                    className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="Toutes">Toutes formes ({availableCorporateForms.length})</option>
                    {availableCorporateForms.map((form) => (
                      <option key={form} value={form}>
                        {form}
                      </option>
                    ))}
                  </select>
                  <select
                    value={templatePhaseFilter}
                    onChange={(e) => setTemplatePhaseFilter(e.target.value)}
                    aria-label="Filtrer par phase de vie sociale"
                    className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="Toutes">Toutes phases</option>
                    {availablePhases.map((ph) => (
                      <option key={ph} value={ph}>
                        {ph}
                      </option>
                    ))}
                  </select>
                </div>
              )}
          </div>

          {filteredTemplates.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                {allTemplates.length === 0
                  ? 'Aucun modèle standard construit'
                  : 'Aucun modèle ne correspond aux filtres'}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {allTemplates.length === 0
                  ? 'Choisissez un type d’acte ou cochez 1 à 6 actes ci-dessus, puis cliquez sur « Construire le modèle standard ».'
                  : 'Modifiez votre recherche ou réinitialisez les filtres ci-dessus.'}
              </p>
            </div>
          ) : (
            <>
              {filteredTemplates.slice(0, visibleTemplatesLimit).map((tpl) => {
                const active = activeTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`w-full text-left p-4 transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-xs text-[#1e3a8a] tabular-nums truncate">
                        {tpl.referenceCode}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                        {tpl.storageOrigin === 'cloud'
                          ? 'JuriAct Cloud'
                          : tpl.corporateForm
                            ? tpl.corporateForm
                            : 'Local'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 line-clamp-2">
                      {tpl.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-1 truncate">
                      {tpl.phase || tpl.category} · {tpl.fields.length} var.
                      {tpl.optionalClauses.length > 0
                        ? ` · ${tpl.optionalClauses.length} clause(s)`
                        : ''}
                    </div>
                  </button>
                );
              })}
              {filteredTemplates.length > visibleTemplatesLimit && (
                <div className="p-3 text-center bg-[#f8fafc]">
                  <button
                    type="button"
                    onClick={() => setVisibleTemplatesLimit((prev) => prev + 60)}
                    className="w-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3 py-2 rounded-lg text-xs font-semibold tabular-nums"
                  >
                    Afficher 60 modèles de plus ({filteredTemplates.length - visibleTemplatesLimit} restants)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Active Template Workspace */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 print-only-area">
          {activeTemplate ? (
            <div className="space-y-5">
              {/* Top Action Bar */}
              <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div className="inline-flex items-center border border-slate-200 rounded-lg p-0.5 bg-[#f8fafc]">
                  <button
                    type="button"
                    onClick={() => setTemplateTab('structure')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                      templateTab === 'structure'
                        ? 'bg-white text-[#1e3a8a] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Structure</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateTab('fill')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                      templateTab === 'fill'
                        ? 'bg-white text-[#1e3a8a] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>Remplir & Générer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateTab('edit')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                      templateTab === 'edit'
                        ? 'bg-white text-[#1e3a8a] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>Éditer</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        `${slugifyFilename(activeTemplate.referenceCode + '-' + activeTemplate.title)}.md`,
                        serializeTemplateToMarkdown(activeTemplate),
                        'text/markdown;charset=utf-8'
                      )
                    }
                    className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#1e3a8a]" />
                    <span>Modèle .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        `${slugifyFilename(activeTemplate.referenceCode + '-' + activeTemplate.title)}.json`,
                        JSON.stringify(activeTemplate, null, 2),
                        'application/json;charset=utf-8'
                      )
                    }
                    className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileJson className="h-3.5 w-3.5 text-[#1e3a8a]" />
                    <span>Pack .json</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopyBody(
                        templateTab === 'fill' ? renderedPreview : activeTemplate.body,
                        activeTemplate.id
                      )
                    }
                    className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {copiedTplId === activeTemplate.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedTplId === activeTemplate.id ? 'Copié' : 'Copier'}</span>
                  </button>

                  {isSignedIn && activeTemplate.storageOrigin !== 'cloud' && (
                    <button
                      type="button"
                      disabled={savingCloudId === activeTemplate.id}
                      onClick={async () => {
                        setSavingCloudId(activeTemplate.id);
                        try {
                          await onSaveTemplateToCloud(activeTemplate);
                        } finally {
                          setSavingCloudId(null);
                        }
                      }}
                      className="border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>
                        {savingCloudId === activeTemplate.id ? 'Envoi...' : 'Sauver sur JuriAct'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onInstantiateAct(
                        activeTemplate,
                        fillValues,
                        enabledClauses,
                        renderedPreview
                      )
                    }
                    className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Créer un acte</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-700 p-1.5 rounded-lg"
                    title="Imprimer / PDF"
                    aria-label="Imprimer ou PDF"
                  >
                    <Printer className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (activeTemplate.storageOrigin === 'cloud') {
                        onDeleteCloudTemplate(activeTemplate.id);
                      } else {
                        onDeleteLocalTemplate(activeTemplate.id);
                      }
                    }}
                    className="border border-red-200 hover:bg-red-50 text-red-700 p-1.5 rounded-lg"
                    aria-label="Supprimer le modèle"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Template Identity Summary */}
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[#1e3a8a] flex flex-wrap items-center gap-2">
                  <span>{activeTemplate.referenceCode}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-slate-600">{activeTemplate.category}</span>
                  {activeTemplate.corporateForm && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans font-medium text-slate-700">
                        {activeTemplate.corporateForm}
                        {activeTemplate.phase ? ` — ${activeTemplate.phase}` : ''}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-slate-500">
                    {activeTemplate.fields.length} variable(s)
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{activeTemplate.title}</h3>
                {activeTemplate.description && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeTemplate.description}
                  </p>
                )}
              </div>

              {/* TAB 1: STRUCTURE & SYNTHESIS TRACEABILITY */}
              {templateTab === 'structure' && (
                <div className="space-y-5">
                  {activeTemplate.sourceSynthesisNote && (
                    <div className="no-print bg-[#f8fafc] border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                      <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        <span>Synthèse réalisée à partir des modèles sources</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeTemplate.sourceSynthesisNote}
                      </p>
                      {activeTemplate.sourceActRefs && activeTemplate.sourceActRefs.length > 0 && (
                        <div className="text-[11px] text-slate-500 pt-1">
                          Sources :{' '}
                          {activeTemplate.sourceActRefs
                            .map((s) => `${s.reference} (${s.title.slice(0, 48)})`)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Variables Overview */}
                  {activeTemplate.fields.length > 0 && (
                    <div className="no-print space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Variables paramétrables détectées ({activeTemplate.fields.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeTemplate.fields.map((f) => (
                          <div
                            key={f.key}
                            className="bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-slate-800 font-medium truncate">{f.label}</span>
                            <code className="font-mono text-[11px] text-[#1e3a8a] shrink-0">
                              {`{{${f.key}}}`}
                            </code>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Template Body Preview */}
                  <div>
                    <div className="no-print text-xs font-semibold text-slate-700 mb-2">
                      Trame du modèle standard (les variables en bleu sont prêtes à être remplies)
                    </div>
                    <div className="bg-[#f8fafc] border border-slate-200 rounded-lg p-5 print:bg-white print:border-0 print:p-0">
                      <MarkdownActPreview content={activeTemplate.body} />
                    </div>
                  </div>

                  {/* Optional Clauses Preview */}
                  {activeTemplate.optionalClauses.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Clauses optionnelles incluses ({activeTemplate.optionalClauses.length})
                      </div>
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {activeTemplate.optionalClauses.map((clause) => (
                          <div key={clause.key} className="p-3.5 space-y-1">
                            <div className="text-xs font-semibold text-slate-900">
                              {clause.title}
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                              {clause.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: FILL VARIABLES & DOWNLOAD INSTANTIATED ACT */}
              {templateTab === 'fill' && (
                <div className="space-y-5">
                  <div className="no-print space-y-4">
                    {fieldsBySection.map(([secName, secFields]) => (
                      <div
                        key={secName}
                        className="border border-slate-200 rounded-lg p-4 space-y-3 bg-[#f8fafc]"
                      >
                        <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                          {secName}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {secFields.map((f) => (
                            <div
                              key={f.key}
                              className={f.type === 'textarea' ? 'sm:col-span-2' : ''}
                            >
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                {f.label}
                                {f.required && <span className="text-red-600 ml-0.5">*</span>}
                              </label>
                              {f.type === 'textarea' ? (
                                <textarea
                                  rows={3}
                                  value={fillValues[f.key] || ''}
                                  onChange={(e) =>
                                    setFillValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                                  }
                                  placeholder={f.placeholder || `Saisir ${f.label.toLowerCase()}...`}
                                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                                />
                              ) : (
                                <input
                                  type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'}
                                  value={fillValues[f.key] || ''}
                                  onChange={(e) =>
                                    setFillValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                                  }
                                  placeholder={f.placeholder || `Saisir ${f.label.toLowerCase()}...`}
                                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {activeTemplate.optionalClauses.length > 0 && (
                      <div className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#f8fafc]">
                        <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                          Clauses optionnelles à inclure
                        </div>
                        {activeTemplate.optionalClauses.map((c) => {
                          const checked = enabledClauses.includes(c.key);
                          return (
                            <label
                              key={c.key}
                              className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setEnabledClauses((prev) =>
                                    prev.includes(c.key)
                                      ? prev.filter((k) => k !== c.key)
                                      : [...prev, c.key]
                                  )
                                }
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1e3a8a]"
                              />
                              <div>
                                <div className="font-semibold">{c.title}</div>
                                <div className="text-slate-600 mt-0.5 line-clamp-2">{c.body}</div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Live Rendered Document */}
                  <div className="space-y-2">
                    <div className="no-print flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Document généré en direct
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onInstantiateAct(
                              activeTemplate,
                              fillValues,
                              enabledClauses,
                              renderedPreview
                            )
                          }
                          className="bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Créer l’acte</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await downloadWordDocument({
                              title: activeTemplate.title,
                              reference: activeTemplate.referenceCode,
                              category: activeTemplate.category,
                              content: renderedPreview,
                              filename: `${slugifyFilename(activeTemplate.title)}-genere`,
                              lineSpacing: 1.15,
                            });
                            onNotify('Document téléchargé en Word (.docx) justifié, formules sacramentelles centrées.');
                          }}
                          className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          title="Télécharger au format Microsoft Word (.docx) justifié, interligne 1,15, formules sacramentelles centrées"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Word (.docx · Justifié 1,15)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              `${slugifyFilename(activeTemplate.title)}-genere.md`,
                              renderedPreview,
                              'text/markdown;charset=utf-8'
                            )
                          }
                          className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Télécharger acte (.md)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              `${slugifyFilename(activeTemplate.title)}-genere.txt`,
                              renderedPreview,
                              'text/plain;charset=utf-8'
                            )
                          }
                          className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Télécharger (.txt)</span>
                        </button>
                      </div>
                    </div>
                    <div className="bg-[#f8fafc] border border-slate-200 rounded-lg p-5 print:bg-white print:border-0 print:p-0">
                      <MarkdownActPreview content={renderedPreview} />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: EDIT TEMPLATE */}
              {templateTab === 'edit' && (
                <div className="space-y-4">
                  {activeTemplate.storageOrigin === 'cloud' && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-xs">
                      Ce modèle est archivé sur JuriAct Cloud. Pour le modifier localement, cliquez sur « Créer un acte » ou téléchargez puis réimportez son fichier .md.
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Intitulé du modèle
                      </label>
                      <input
                        type="text"
                        disabled={activeTemplate.storageOrigin === 'cloud'}
                        value={activeTemplate.title}
                        onChange={(e) =>
                          onUpdateLocalTemplate(activeTemplate.id, { title: e.target.value })
                        }
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Code référence
                      </label>
                      <input
                        type="text"
                        disabled={activeTemplate.storageOrigin === 'cloud'}
                        value={activeTemplate.referenceCode}
                        onChange={(e) =>
                          onUpdateLocalTemplate(activeTemplate.id, {
                            referenceCode: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Catégorie
                      </label>
                      <select
                        disabled={activeTemplate.storageOrigin === 'cloud'}
                        value={activeTemplate.category}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateLocalTemplate(activeTemplate.id, {
                            category: (customCategories.includes(val)
                              ? val
                              : normalizeCategory(val)) as JuriActCategory,
                          });
                        }}
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                      >
                        {allCategoryOptions.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {activeTemplate.storageOrigin !== 'cloud' && (
                    <div className="border border-slate-200 rounded-lg p-3.5 bg-[#f8fafc] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          Insérer une clause-type par étape (de l’En-tête au Bordereau de pièces) :
                        </span>
                        <select
                          value={editStageFilter}
                          onChange={(e) => setEditStageFilter(e.target.value as 'Toutes' | ClauseStage)}
                          className="bg-white border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                        >
                          <option value="Toutes">Toutes étapes</option>
                          {CLAUSE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                        {filteredEditStageClauses.map((clause) => (
                          <button
                            key={clause.id}
                            type="button"
                            onClick={() => {
                              const nextBody = `${activeTemplate.body.trimEnd()}${clause.text}`;
                              const existingKeys = new Set(activeTemplate.fields.map((f) => f.key));
                              const newKeys = Array.from(
                                new Set(Array.from(clause.text.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)).map((m) => m[1]))
                              ).filter((k) => !existingKeys.has(k));
                              const addedFields: FirestoreTemplateField[] = newKeys.map((key) => ({
                                key,
                                label: key
                                  .split('_')
                                  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                                  .join(' '),
                                type: key.includes('date') ? 'date' : 'text',
                                section: clause.stage || 'Champs complémentaires',
                                placeholder: '',
                                required: false,
                              }));
                              onUpdateLocalTemplate(activeTemplate.id, {
                                body: nextBody,
                                fields: [...activeTemplate.fields, ...addedFields],
                              });
                              onNotify(`Clause « ${clause.title} » ajoutée au modèle.`);
                            }}
                            className="border border-slate-200 bg-white hover:bg-blue-50 hover:border-[#1e3a8a]/40 text-slate-800 px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                          >
                            + {clause.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-600">
                        Corps du modèle ({'{{variables}}'} prises en charge)
                      </label>
                      <div className="flex items-center gap-3">
                        {activeTemplate.storageOrigin !== 'cloud' && hasRawMarkup(activeTemplate.body) && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateLocalTemplate(activeTemplate.id, {
                                body: cleanLegalMarkup(activeTemplate.body),
                              });
                              onNotify('Symboles de mise en forme (#, *, balises) nettoyés.');
                            }}
                            className="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Nettoyer les symboles (#, *, balises)
                          </button>
                        )}
                        {activeTemplate.storageOrigin !== 'cloud' && (
                          <button
                            type="button"
                            onClick={handleAddFieldToActiveTemplate}
                            className="text-xs font-medium text-[#1e3a8a] hover:underline"
                          >
                            + Ajouter une variable
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      rows={16}
                      disabled={activeTemplate.storageOrigin === 'cloud'}
                      value={hasRawMarkup(activeTemplate.body) ? cleanLegalMarkup(activeTemplate.body) : activeTemplate.body}
                      onChange={(e) =>
                        onUpdateLocalTemplate(activeTemplate.id, { body: e.target.value })
                      }
                      className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-4 text-sm font-sans leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center space-y-2">
              <Layers className="h-8 w-8 text-slate-300 mx-auto" />
              <div className="text-sm font-medium text-slate-700">
                Aucun modèle standard sélectionné
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Utilisez l’atelier ci-dessus pour sélectionner des actes existants et construire automatiquement votre premier modèle standard téléchargeable.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
