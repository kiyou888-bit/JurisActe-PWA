import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Scale,
  FileText,
  FileSignature,
  FolderOpen,
  LayoutDashboard,
  Search,
  Plus,
  Printer,
  Download,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  WifiOff,
  Smartphone,
  Upload,
  SlidersHorizontal,
  Menu,
  X,
  PlusCircle,
  Cloud,
  LogIn,
  LogOut,
  RefreshCw,
  Save,
  Lock,
  Eye,
  ExternalLink,
  Layers,
  Sparkles,
  BookOpen,
  ArrowRight
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CaseFile,
  CLAUSE_STAGES,
  ClauseStage,
  DEFAULT_CLAUSES,
  DocumentStatus,
  INITIAL_ACTS,
  INITIAL_CASES,
  INITIAL_CONTRACTS,
  LegalAct,
  LegalContract
} from '../data/legalDefaults';
import {
  useOnlineStatus,
  usePWAInstall,
  forceUpdateOfflineCache,
  ensureOfflineCacheSynced,
  getOfflineCacheStatus,
  OFFLINE_CACHE_NAME,
  OFFLINE_CACHE_VERSION,
  OfflineCacheStatus
} from '../hooks/usePWA';
import { auth, googleProvider } from '../firebase';
import {
  createFirestoreAct,
  createFirestoreClause,
  createFirestoreTemplate,
  deleteFirestoreAct,
  deleteFirestoreTemplate,
  ensureUserProfile,
  FirestoreAct,
  FirestoreActStatus,
  FirestoreClause,
  FirestoreTemplate,
  JURIACT_CATEGORIES,
  OHADA_ACT_CATEGORIES,
  loadJuriActWorkspace,
  normalizeCategory,
  renderActText,
  updateFirestoreAct
} from '../services/juriactFirestore';
import {
  cleanLegalMarkup,
  extractMarkdownActsFromFiles,
  hasRawMarkup,
  MarkdownActPreview,
  parsedActToLocalAct
} from '../utils/markdownActs';
import TemplateBuilderSection, { StandardTemplate } from './TemplateBuilderSection';
import { StepWizardModal } from './StepWizardModal';
import UserGuideSection from './UserGuideSection';
import { downloadWordDocument } from '../utils/wordExport';

type Section = 'dashboard' | 'acts' | 'builder' | 'contracts' | 'cases' | 'settings' | 'guide';

interface CompiledLibraryAct extends LegalAct {
  compilation?: string;
  pageRange?: string;
}

const STORAGE_KEYS = {
  acts: 'jurisacte_acts_v1',
  contracts: 'jurisacte_contracts_v1',
  cases: 'jurisacte_cases_v1',
  compiledOverrides: 'jurisacte_compiled_overrides_v1',
  compiledDeleted: 'jurisacte_compiled_deleted_v1',
  standardTemplates: 'jurisacte_standard_templates_v1',
  templateOverrides: 'jurisacte_template_overrides_v1',
  templateDeleted: 'jurisacte_template_deleted_v1',
  customCategories: 'jurisacte_custom_categories_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function fetchJsonWithOfflineCache<T>(
  url: string,
  fallback: T,
  forceNetworkReload = false
): Promise<T> {
  try {
    const res = await fetch(url, forceNetworkReload ? { cache: 'reload' } : undefined);
    if (res.ok) {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const clone = res.clone();
        caches
          .open(OFFLINE_CACHE_NAME)
          .then((cache) => cache.put(url, clone))
          .catch(() => {});
      }
      return (await res.json()) as T;
    }
  } catch {
    // Fallback to Cache Storage when offline
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const versionedCache = await caches.open(OFFLINE_CACHE_NAME);
      const cached =
        (await versionedCache.match(url)) ||
        (await caches.match(url));
      if (cached && cached.ok) {
        return (await cached.json()) as T;
      }
    } catch {
      // Ignore cache read error
    }
  }
  return fallback;
}

function formatDateFr(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function mapCloudStatusToLabel(status: FirestoreActStatus): DocumentStatus {
  if (status === 'final') return 'Finalisé';
  if (status === 'review') return 'En révision';
  return 'Brouillon';
}

function mapLabelToCloudStatus(status: DocumentStatus): FirestoreActStatus {
  if (status === 'Finalisé' || status === 'Signé') return 'final';
  if (status === 'En révision') return 'review';
  return 'draft';
}

const STATUS_OPTIONS: DocumentStatus[] = ['Brouillon', 'En révision', 'Finalisé', 'Signé'];

function StatusIndicator({ status }: { status: string }) {
  const isDone = status === 'Signé' || status === 'Finalisé' || status === 'Clôturé';
  const isWarn = status === 'En révision' || status === 'En attente';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
        isDone ? 'text-emerald-700' : isWarn ? 'text-amber-700' : 'text-slate-600'
      }`}
    >
      {isDone ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      ) : isWarn ? (
        <Clock className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{status}</span>
    </span>
  );
}

export default function JurisActeApp({ onOpenStudio }: { onOpenStudio: () => void }) {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Firebase Auth & JuriAct Cloud Workspace state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudActs, setCloudActs] = useState<FirestoreAct[]>([]);
  const [cloudTemplates, setCloudTemplates] = useState<FirestoreTemplate[]>([]);
  const [cloudClauses, setCloudClauses] = useState<FirestoreClause[]>([]);
  const [dirtyCloudIds, setDirtyCloudIds] = useState<Record<string, boolean>>({});
  const [savingActId, setSavingActId] = useState<string | null>(null);

  const [section, setSection] = useState<Section>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('section');
      if (
        requested === 'guide' ||
        requested === 'acts' ||
        requested === 'builder' ||
        requested === 'contracts' ||
        requested === 'cases' ||
        requested === 'settings'
      ) {
        return requested as Section;
      }
      if (params.get('guide') === '1' || window.location.hash === '#guide') {
        return 'guide';
      }
    }
    return 'dashboard';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Tous' | DocumentStatus>('Tous');
  const [categoryFilter, setCategoryFilter] = useState<string>('Toutes');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [visibleActsLimit, setVisibleActsLimit] = useState<number>(60);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Compiled Markdown library + Local workspace fallback state
  const [compiledActs, setCompiledActs] = useState<CompiledLibraryAct[]>([]);
  const [isLoadingCompiled, setIsLoadingCompiled] = useState<boolean>(true);
  const [compiledOverrides, setCompiledOverrides] = useState<Record<string, Partial<LegalAct>>>(() =>
    loadStored(STORAGE_KEYS.compiledOverrides, {})
  );
  const [deletedCompiledIds, setDeletedCompiledIds] = useState<string[]>(() =>
    loadStored(STORAGE_KEYS.compiledDeleted, [])
  );
  const [localActs, setLocalActs] = useState<LegalAct[]>(() => {
    const stored = loadStored<LegalAct[]>(STORAGE_KEYS.acts, []);
    const defaultDemoTimestamps = new Map(INITIAL_ACTS.map((d) => [d.id, d.updatedAt]));
    return stored.filter((a) => defaultDemoTimestamps.get(a.id) !== a.updatedAt);
  });
  const [systemTemplates, setSystemTemplates] = useState<StandardTemplate[]>([]);
  const [customLocalTemplates, setCustomLocalTemplates] = useState<StandardTemplate[]>(() =>
    loadStored<StandardTemplate[]>(STORAGE_KEYS.standardTemplates, []).filter(
      (t) => t.ownerId !== 'system' && !t.id.startsWith('std_gen_') && !t.id.startsWith('ohada_soc_')
    )
  );
  const [templateOverrides, setTemplateOverrides] = useState<Record<string, Partial<StandardTemplate>>>(() =>
    loadStored(STORAGE_KEYS.templateOverrides, {})
  );
  const [deletedTemplateIds, setDeletedTemplateIds] = useState<string[]>(() =>
    loadStored(STORAGE_KEYS.templateDeleted, [])
  );
  const [contracts, setContracts] = useState<LegalContract[]>(() =>
    loadStored(STORAGE_KEYS.contracts, INITIAL_CONTRACTS)
  );
  const [cases, setCases] = useState<CaseFile[]>(() => loadStored(STORAGE_KEYS.cases, INITIAL_CASES));

  const [selectedActId, setSelectedActId] = useState<string>('');
  const [selectedContractId, setSelectedContractId] = useState<string>(contracts[0]?.id ?? '');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id ?? '');
  const [newChecklistLabel, setNewChecklistLabel] = useState('');
  const [actViewMode, setActViewMode] = useState<'edit' | 'preview'>('preview');
  const [actClauseStage, setActClauseStage] = useState<'Toutes' | ClauseStage>('Toutes');
  const [isImportingMd, setIsImportingMd] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isUpdatingOffline, setIsUpdatingOffline] = useState(false);
  const [offlineCacheStatus, setOfflineCacheStatus] = useState<OfflineCacheStatus | null>(null);
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    loadStored<string[]>(STORAGE_KEYS.customCategories, [])
  );
  const [newActCategoryName, setNewActCategoryName] = useState('');
  const [showActCategoriesPanel, setShowActCategoriesPanel] = useState(true);
  const [catFormSearch, setCatFormSearch] = useState('');
  const [builderPreselect, setBuilderPreselect] = useState<{
    category?: string | null;
    templateId?: string | null;
  }>({});
  const [isNewActModalOpen, setIsNewActModalOpen] = useState(false);
  const [newActModalCategory, setNewActModalCategory] = useState<string>('Toutes');
  const [newActModalSearch, setNewActModalSearch] = useState('');
  const [newActSelectedFormId, setNewActSelectedFormId] = useState<string>('');

  const loadOfflineDatasets = async (forceNetworkReload = false) => {
    setIsLoadingCompiled(true);
    try {
      const [compiledData, stdItems, ohadaItems] = await Promise.all([
        fetchJsonWithOfflineCache<CompiledLibraryAct[]>(
          './data/compiled-acts.json',
          [],
          forceNetworkReload
        ),
        fetchJsonWithOfflineCache<StandardTemplate[]>(
          './data/standard-templates-490.json',
          [],
          forceNetworkReload
        ),
        fetchJsonWithOfflineCache<StandardTemplate[]>(
          './data/ohada-societes-templates.json',
          [],
          forceNetworkReload
        ),
      ]);
      if (Array.isArray(compiledData)) {
        setCompiledActs(compiledData);
      }
      setSystemTemplates([
        ...(Array.isArray(stdItems) ? stdItems : []),
        ...(Array.isArray(ohadaItems) ? ohadaItems : []),
      ]);
    } finally {
      setIsLoadingCompiled(false);
      getOfflineCacheStatus().then(setOfflineCacheStatus).catch(() => {});
    }
  };

  const handleUpdateOfflineApp = async () => {
    setIsUpdatingOffline(true);
    try {
      const res = await forceUpdateOfflineCache();
      setOfflineCacheStatus(res.status);
      if (res.success) {
        await loadOfflineDatasets(true);
      }
      notify(res.message);
    } catch {
      notify('Erreur lors de la mise à jour hors-ligne.');
    } finally {
      setIsUpdatingOffline(false);
    }
  };

  const fileImportRef = useRef<HTMLInputElement>(null);
  const mdImportRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  // Subscribe to Firebase Auth state and load JuriAct Firestore workspace
  const syncFromFirestore = async (user: User) => {
    setIsSyncing(true);
    setAuthError(null);
    try {
      await ensureUserProfile(user);
      const data = await loadJuriActWorkspace(user.uid);
      setCloudActs(data.acts);
      setCloudTemplates(data.templates);
      setCloudClauses(data.clauses);
      if (data.acts.length > 0) {
        setSelectedActId((prev) => (data.acts.some((a) => a.id === prev) ? prev : data.acts[0].id));
      }
      notify(
        `${data.acts.length} acte(s) et ${data.templates.length} modèle(s) chargés depuis JuriAct.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(`Impossible de charger les données JuriAct : ${msg}`);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        await syncFromFirestore(user);
      } else {
        setCloudActs([]);
        setCloudTemplates([]);
        setCloudClauses([]);
      }
    });
    return () => unsub();
  }, []);

  // Load 487 compiled acts, 490 anonymized standard templates, and 460 OHADA corporate templates (with offline Cache Storage fallback)
  useEffect(() => {
    let cancelled = false;
    setIsLoadingCompiled(true);
    Promise.all([
      fetchJsonWithOfflineCache<CompiledLibraryAct[]>('./data/compiled-acts.json', []),
      fetchJsonWithOfflineCache<StandardTemplate[]>('./data/standard-templates-490.json', []),
      fetchJsonWithOfflineCache<StandardTemplate[]>('./data/ohada-societes-templates.json', []),
    ])
      .then(([compiledData, stdItems, ohadaItems]) => {
        if (cancelled) return;
        if (Array.isArray(compiledData)) {
          setCompiledActs(compiledData);
        }
        setSystemTemplates([
          ...(Array.isArray(stdItems) ? stdItems : []),
          ...(Array.isArray(ohadaItems) ? ohadaItems : []),
        ]);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setIsLoadingCompiled(false);
          getOfflineCacheStatus().then(setOfflineCacheStatus).catch(() => {});
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isOnline) {
      ensureOfflineCacheSynced()
        .then(({ status, updated }) => {
          setOfflineCacheStatus(status);
          if (updated) {
            loadOfflineDatasets(true).catch(() => {});
          }
        })
        .catch(() => {});
    } else {
      getOfflineCacheStatus().then(setOfflineCacheStatus).catch(() => {});
    }
  }, [isOnline]);

  const { standardTemplatesCount, ohadaTemplatesCount } = useMemo(() => {
    let std = 0;
    let ohada = 0;
    for (const t of systemTemplates) {
      if (t.id.startsWith('ohada_soc_')) {
        ohada += 1;
      } else {
        std += 1;
      }
    }
    return {
      standardTemplatesCount: std || 487,
      ohadaTemplatesCount: ohada || 460,
    };
  }, [systemTemplates]);

  const localTemplates = useMemo(() => {
    const deletedSet = new Set(deletedTemplateIds);
    const activeSystem = systemTemplates
      .filter((t) => !deletedSet.has(t.id))
      .map((t) => {
        const ov = templateOverrides[t.id];
        return ov ? { ...t, ...ov } : t;
      });
    return [...customLocalTemplates, ...activeSystem];
  }, [customLocalTemplates, systemTemplates, templateOverrides, deletedTemplateIds]);

  // Persist local workspace data & compiled overrides
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.acts, JSON.stringify(localActs));
    } catch {
      // Ignore quota errors
    }
  }, [localActs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.compiledOverrides, JSON.stringify(compiledOverrides));
    } catch {
      // Ignore quota errors
    }
  }, [compiledOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.compiledDeleted, JSON.stringify(deletedCompiledIds));
    } catch {
      // Ignore quota errors
    }
  }, [deletedCompiledIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.contracts, JSON.stringify(contracts));
    } catch {
      // Ignore quota errors
    }
  }, [contracts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customCategories, JSON.stringify(customCategories));
    } catch {
      // Ignore quota errors
    }
  }, [customCategories]);

  const allCategoryOptions = useMemo(
    () => Array.from(new Set<string>([...JURIACT_CATEGORIES, ...customCategories])),
    [customCategories]
  );

  const handleAddCustomCategory = (rawName: string) => {
    const clean = rawName.trim().slice(0, 80);
    if (!clean) return;
    if (allCategoryOptions.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      notify(`La catégorie « ${clean} » existe déjà.`);
      return;
    }
    setCustomCategories((prev) => [...prev, clean]);
    notify(`Catégorie d’actes « ${clean} » créée.`);
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cases, JSON.stringify(cases));
    } catch {
      // Ignore quota errors
    }
  }, [cases]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.standardTemplates, JSON.stringify(customLocalTemplates));
    } catch {
      // Ignore quota errors
    }
  }, [customLocalTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.templateOverrides, JSON.stringify(templateOverrides));
    } catch {
      // Ignore quota errors
    }
  }, [templateOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.templateDeleted, JSON.stringify(deletedTemplateIds));
    } catch {
      // Ignore quota errors
    }
  }, [deletedTemplateIds]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'kiyou888-bit.github.io';
        setAuthError(
          `Domaine non autorisé dans Firebase Auth (${host}). Ajoutez "${host}" dans Firebase Console > Authentication > Paramètres > Domaines autorisés.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('La fenêtre de connexion Google a été bloquée par votre navigateur. Autorisez les popups pour ce site.');
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthError(err instanceof Error ? err.message : 'Échec de connexion Google.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSelectedActId(localActs[0]?.id ?? compiledActs[0]?.id ?? '');
    notify('Déconnecté de JuriAct.');
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  // Unified Acts list: Cloud Acts (when signed in) + Local/Imported Acts + Compiled Markdown Acts
  const displayedActs: Array<{
    id: string;
    source: 'cloud' | 'local' | 'compiled';
    compilation?: string;
    reference: string;
    title: string;
    category: string;
    client: string;
    caseRef: string;
    status: DocumentStatus;
    isLockedFinal: boolean;
    updatedAt: string;
    content: string;
    rawCloud?: FirestoreAct;
  }> = useMemo(() => {
    const cloudMapped = firebaseUser
      ? cloudActs.map((a) => ({
          id: a.id,
          source: 'cloud' as const,
          reference: a.reference,
          title: a.title,
          category: a.category,
          client: a.partySummary || a.templateTitle,
          caseRef: a.templateTitle,
          status: mapCloudStatusToLabel(a.status),
          isLockedFinal: a.status === 'final',
          updatedAt: a.updatedAt,
          content: renderActText(a, cloudTemplates),
          rawCloud: a,
        }))
      : [];

    const localMapped = localActs.map((a) => ({
      id: a.id,
      source: 'local' as const,
      reference: a.reference,
      title: a.title,
      category: a.category,
      client: a.client,
      caseRef: a.caseRef,
      status: a.status,
      isLockedFinal: false,
      updatedAt: a.updatedAt,
      content: a.content,
    }));

    const deletedSet = new Set(deletedCompiledIds);
    const compiledMapped = compiledActs
      .filter((a) => !deletedSet.has(a.id))
      .map((a) => {
        const ov = compiledOverrides[a.id];
        return {
          id: a.id,
          source: 'compiled' as const,
          compilation: a.compilation,
          reference: ov?.reference ?? a.reference,
          title: ov?.title ?? a.title,
          category: ov?.category ?? a.category,
          client: ov?.client ?? a.client,
          caseRef: ov?.caseRef ?? a.caseRef,
          status: ov?.status ?? a.status,
          isLockedFinal: false,
          updatedAt: ov?.updatedAt ?? a.updatedAt,
          content: ov?.content ?? a.content,
        };
      });

    return [...cloudMapped, ...localMapped, ...compiledMapped];
  }, [firebaseUser, cloudActs, cloudTemplates, localActs, compiledActs, compiledOverrides, deletedCompiledIds]);

  const compilationOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of compiledActs) {
      if (a.compilation) set.add(a.compilation);
    }
    return Array.from(set);
  }, [compiledActs]);

  const selectedContract = useMemo(
    () => contracts.find((c) => c.id === selectedContractId) ?? contracts[0] ?? null,
    [contracts, selectedContractId]
  );

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? cases[0] ?? null,
    [cases, selectedCaseId]
  );

  const actCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let ohadaUmbrella = 0;
    for (const a of displayedActs) {
      const cat = customCategories.includes(a.category) ? a.category : normalizeCategory(a.category);
      counts.set(cat, (counts.get(cat) || 0) + 1);
      if (cat === 'Sociétés commerciales & GIE (OHADA)' || cat.startsWith('OHADA — ')) {
        ohadaUmbrella += 1;
      }
    }
    if (ohadaUmbrella > 0) {
      counts.set('Sociétés commerciales & GIE (OHADA)', ohadaUmbrella);
    }
    return counts;
  }, [displayedActs, customCategories]);

  const allAvailableTemplates = useMemo(
    () => [...localTemplates, ...cloudTemplates],
    [localTemplates, cloudTemplates]
  );

  const formCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let ohadaUmbrella = 0;
    for (const t of allAvailableTemplates) {
      const cat = customCategories.includes(t.category) ? t.category : normalizeCategory(t.category);
      counts.set(cat, (counts.get(cat) || 0) + 1);
      if (
        t.id.startsWith('ohada_soc_') ||
        cat === 'Sociétés commerciales & GIE (OHADA)' ||
        cat.startsWith('OHADA — ')
      ) {
        ohadaUmbrella += 1;
      }
    }
    if (ohadaUmbrella > 0) {
      counts.set('Sociétés commerciales & GIE (OHADA)', ohadaUmbrella);
    }
    return counts;
  }, [allAvailableTemplates, customCategories]);

  const formsForActiveCategory = useMemo(() => {
    if (categoryFilter === 'Toutes') return [] as FirestoreTemplate[];
    const q = catFormSearch.trim().toLowerCase();
    return allAvailableTemplates.filter((t) => {
      const cat = customCategories.includes(t.category) ? t.category : normalizeCategory(t.category);
      let matchesCat = false;
      if (categoryFilter === 'Sociétés commerciales & GIE (OHADA)') {
        matchesCat =
          t.id.startsWith('ohada_soc_') ||
          cat === 'Sociétés commerciales & GIE (OHADA)' ||
          cat.startsWith('OHADA — ');
      } else {
        matchesCat = cat === categoryFilter;
      }
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.referenceCode.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      );
    });
  }, [allAvailableTemplates, categoryFilter, catFormSearch, customCategories]);

  const newActModalForms = useMemo(() => {
    const q = newActModalSearch.trim().toLowerCase();
    return allAvailableTemplates.filter((t) => {
      const cat = customCategories.includes(t.category) ? t.category : normalizeCategory(t.category);
      let matchesCat = true;
      if (newActModalCategory !== 'Toutes') {
        if (newActModalCategory === 'Sociétés commerciales & GIE (OHADA)') {
          matchesCat =
            t.id.startsWith('ohada_soc_') ||
            cat === 'Sociétés commerciales & GIE (OHADA)' ||
            cat.startsWith('OHADA — ');
        } else {
          matchesCat = cat === newActModalCategory;
        }
      }
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.referenceCode.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [allAvailableTemplates, newActModalCategory, newActModalSearch, customCategories]);

  const selectedFormForNewAct = useMemo(
    () =>
      newActModalForms.find((t) => t.id === newActSelectedFormId) ||
      newActModalForms[0] ||
      allAvailableTemplates[0] ||
      null,
    [newActModalForms, newActSelectedFormId, allAvailableTemplates]
  );

  const openNewActModal = (initialCategory?: string) => {
    const targetCat =
      initialCategory && initialCategory !== 'Toutes'
        ? initialCategory
        : categoryFilter !== 'Toutes'
          ? categoryFilter
          : 'Toutes';
    setNewActModalCategory(targetCat);
    setNewActModalSearch('');
    const firstMatch =
      allAvailableTemplates.find((t) => {
        if (targetCat === 'Toutes') return true;
        const cat = customCategories.includes(t.category) ? t.category : normalizeCategory(t.category);
        if (targetCat === 'Sociétés commerciales & GIE (OHADA)') {
          return (
            t.id.startsWith('ohada_soc_') ||
            cat === 'Sociétés commerciales & GIE (OHADA)' ||
            cat.startsWith('OHADA — ')
          );
        }
        return cat === targetCat;
      }) || allAvailableTemplates[0];
    setNewActSelectedFormId(firstMatch?.id || '');
    setIsNewActModalOpen(true);
  };

  const filteredActs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayedActs.filter((a) => {
      const matchesStatus = statusFilter === 'Tous' || a.status === statusFilter;
      let matchesCategory = true;
      if (categoryFilter !== 'Toutes') {
        const resolved = customCategories.includes(a.category)
          ? a.category
          : normalizeCategory(a.category);
        if (categoryFilter === 'Sociétés commerciales & GIE (OHADA)') {
          matchesCategory =
            resolved === 'Sociétés commerciales & GIE (OHADA)' || resolved.startsWith('OHADA — ');
        } else {
          matchesCategory = resolved === categoryFilter;
        }
      }
      const matchesSource =
        sourceFilter === 'all' ||
        (sourceFilter === 'cloud' && a.source === 'cloud') ||
        (sourceFilter === 'local' && a.source === 'local') ||
        (sourceFilter === 'compiled' && a.source === 'compiled') ||
        (a.source === 'compiled' && a.compilation === sourceFilter);
      if (!matchesStatus || !matchesCategory || !matchesSource) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.reference.toLowerCase().includes(q) ||
        a.client.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.caseRef.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
      );
    });
  }, [displayedActs, searchQuery, statusFilter, categoryFilter, sourceFilter, customCategories]);

  const selectedAct = useMemo(
    () =>
      filteredActs.find((a) => a.id === selectedActId) ??
      filteredActs[0] ??
      displayedActs.find((a) => a.id === selectedActId) ??
      displayedActs[0] ??
      null,
    [displayedActs, filteredActs, selectedActId]
  );

  useEffect(() => {
    setVisibleActsLimit(60);
  }, [searchQuery, statusFilter, categoryFilter, sourceFilter]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contracts.filter((c) => {
      const matchesStatus = statusFilter === 'Tous' || c.status === statusFilter;
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.reference.toLowerCase().includes(q) ||
        c.parties.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [contracts, searchQuery, statusFilter]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.reference.toLowerCase().includes(q) ||
        c.client.toLowerCase().includes(q) ||
        c.jurisdiction.toLowerCase().includes(q)
    );
  }, [cases, searchQuery]);

  // Combined clauses (JuriAct Cloud clauses + built-in OHADA/procedural stage clauses)
  const availableClauses = useMemo(() => {
    const cloudMapped: Array<{
      id: string;
      title: string;
      stage?: ClauseStage;
      sourceFreq?: string;
      text: string;
      isCloud: boolean;
    }> = cloudClauses.map((c) => ({
      id: c.id,
      title: c.title,
      stage: undefined,
      sourceFreq: undefined,
      text: `\n\n${c.title.toUpperCase()}\n${c.body}`,
      isCloud: true,
    }));
    const localMapped = DEFAULT_CLAUSES.map((c) => ({ ...c, isCloud: false }));
    return [...cloudMapped, ...localMapped];
  }, [cloudClauses]);

  const handleCreateAct = async (fromTemplate?: FirestoreTemplate) => {
    const resolvedTemplate = fromTemplate || formsForActiveCategory[0] || allAvailableTemplates[0];
    const num = String((firebaseUser ? cloudActs.length : localActs.length) + 1).padStart(3, '0');
    const fallbackCategory = categoryFilter !== 'Toutes' ? categoryFilter : 'Contrats & Autre';
    const actTitle = resolvedTemplate ? resolvedTemplate.title : `Acte — ${fallbackCategory}`;
    const actCategory = resolvedTemplate?.category || fallbackCategory;
    const actReference = resolvedTemplate
      ? `${resolvedTemplate.referenceCode}-${num}`
      : `ACT-2026-${num}`;
    const actBody = resolvedTemplate
      ? cleanLegalMarkup(resolvedTemplate.body)
      : `${actTitle}\n\nRéférence : ${actReference}\nCatégorie : ${actCategory}\n\nEntre les soussignés / À l'attention de :\n\nEXPOSÉ DES FAITS :\n\nDISPOSITIF :\n\nFait le ${formatDateFr(todayIso)}.`;

    if (firebaseUser) {
      try {
        const created = await createFirestoreAct(firebaseUser.uid, {
          templateId: resolvedTemplate?.id || 'custom',
          templateTitle: resolvedTemplate?.title || actTitle,
          title: actTitle,
          reference: actReference,
          category: actCategory,
          partySummary: 'Parties à renseigner',
          status: 'draft',
          values: {},
          enabledClauses: (resolvedTemplate?.optionalClauses || [])
            .filter((c) => c.defaultEnabled)
            .map((c) => c.key),
          customContent: actBody,
          isCustomContent: !resolvedTemplate,
        });
        setCloudActs((prev) => [created, ...prev]);
        setSelectedActId(created.id);
        setSection('acts');
        setActViewMode('edit');
        notify(`Acte « ${actTitle} » créé et enregistré sur JuriAct.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur lors de la création.');
      }
      return;
    }

    const created: LegalAct = {
      id: `act-${Date.now()}`,
      reference: actReference,
      title: actTitle,
      category: actCategory,
      client: 'Client à renseigner',
      caseRef: resolvedTemplate
        ? `Formulaire ${resolvedTemplate.referenceCode}`
        : cases[0]?.reference || 'DOS-2026-001',
      status: 'Brouillon',
      updatedAt: todayIso,
      content: actBody,
    };
    setLocalActs((prev) => [created, ...prev]);
    setSelectedActId(created.id);
    setSection('acts');
    setActViewMode('edit');
    notify(`Acte « ${actTitle} » créé.`);
  };

  const handleEditActField = (
    actId: string,
    updates: Partial<{
      title: string;
      reference: string;
      client: string;
      category: string;
      status: DocumentStatus;
      content: string;
      caseRef: string;
    }>
  ) => {
    if (firebaseUser && cloudActs.some((a) => a.id === actId)) {
      setCloudActs((prev) =>
        prev.map((a) => {
          if (a.id !== actId || a.status === 'final') return a;
          const next: FirestoreAct = {
            ...a,
            title: updates.title ?? a.title,
            reference: updates.reference ?? a.reference,
            partySummary: updates.client ?? a.partySummary,
            category: updates.category ? normalizeCategory(updates.category) : a.category,
            status: updates.status ? mapLabelToCloudStatus(updates.status) : a.status,
            customContent: updates.content ?? a.customContent,
            isCustomContent: updates.content !== undefined ? true : a.isCustomContent,
            updatedAt: new Date().toISOString(),
          };
          return next;
        })
      );
      setDirtyCloudIds((prev) => ({ ...prev, [actId]: true }));
      return;
    }

    if (compiledActs.some((a) => a.id === actId)) {
      setCompiledOverrides((prev) => ({
        ...prev,
        [actId]: {
          ...prev[actId],
          ...updates,
          updatedAt: todayIso,
        },
      }));
      return;
    }

    setLocalActs((prev) =>
      prev.map((a) =>
        a.id === actId
          ? {
              ...a,
              ...updates,
              updatedAt: todayIso,
            }
          : a
      )
    );
  };

  const handleSaveCloudAct = async (act: FirestoreAct) => {
    if (!firebaseUser) return;
    setSavingActId(act.id);
    try {
      await updateFirestoreAct(firebaseUser.uid, act.id, {
        title: act.title,
        reference: act.reference,
        category: act.category,
        partySummary: act.partySummary,
        status: act.status,
        values: act.values,
        enabledClauses: act.enabledClauses,
        customContent: act.customContent,
        isCustomContent: act.isCustomContent,
      });
      setDirtyCloudIds((prev) => {
        const copy = { ...prev };
        delete copy[act.id];
        return copy;
      });
      notify('Acte sauvegardé dans JuriAct.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingActId(null);
    }
  };

  const handlePromoteActToCloud = async (act: (typeof displayedActs)[number]) => {
    if (!firebaseUser) return;
    setSavingActId(act.id);
    try {
      const created = await createFirestoreAct(firebaseUser.uid, {
        templateId: 'compiled-import',
        templateTitle: act.caseRef || 'Acte importé',
        title: act.title,
        reference: act.reference,
        category: act.category,
        partySummary: act.client,
        status: mapLabelToCloudStatus(act.status),
        values: {},
        enabledClauses: [],
        customContent: act.content,
        isCustomContent: true,
      });
      setCloudActs((prev) => [created, ...prev]);
      setSelectedActId(created.id);
      notify('Acte copié et synchronisé sur votre compte JuriAct.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la synchronisation.');
    } finally {
      setSavingActId(null);
    }
  };

  const handleDuplicateAct = async (act: (typeof displayedActs)[number]) => {
    if (firebaseUser && act.rawCloud) {
      try {
        const created = await createFirestoreAct(firebaseUser.uid, {
          templateId: act.rawCloud.templateId,
          templateTitle: act.rawCloud.templateTitle,
          title: `${act.title} (Copie)`,
          reference: `${act.reference}-COPIE`.slice(0, 60),
          category: act.category,
          partySummary: act.rawCloud.partySummary,
          status: 'draft',
          values: act.rawCloud.values,
          enabledClauses: act.rawCloud.enabledClauses,
          customContent: act.content,
          isCustomContent: true,
        });
        setCloudActs((prev) => [created, ...prev]);
        setSelectedActId(created.id);
        notify('Acte dupliqué en brouillon sur JuriAct.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur lors de la duplication.');
      }
      return;
    }

    const copy: LegalAct = {
      id: `act-${Date.now()}`,
      reference: `${act.reference}-COPIE`,
      title: `${act.title} (Copie)`,
      category: act.category,
      client: act.client,
      caseRef: act.caseRef,
      status: 'Brouillon',
      updatedAt: todayIso,
      content: act.content,
    };
    setLocalActs((prev) => [copy, ...prev]);
    setSelectedActId(copy.id);
    notify('Acte dupliqué.');
  };

  const handleDeleteAct = async (id: string) => {
    if (firebaseUser && cloudActs.some((a) => a.id === id)) {
      try {
        await deleteFirestoreAct(firebaseUser.uid, id);
        const remaining = cloudActs.filter((a) => a.id !== id);
        setCloudActs(remaining);
        if (selectedActId === id) {
          setSelectedActId(remaining[0]?.id ?? '');
        }
        notify('Acte supprimé de JuriAct.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
      }
      return;
    }

    if (compiledActs.some((a) => a.id === id)) {
      setDeletedCompiledIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (selectedActId === id) {
        const next = displayedActs.find((a) => a.id !== id);
        setSelectedActId(next?.id ?? '');
      }
      notify('Acte retiré de la vue locale.');
      return;
    }

    const remaining = localActs.filter((a) => a.id !== id);
    setLocalActs(remaining);
    if (selectedActId === id) {
      setSelectedActId(remaining[0]?.id ?? '');
    }
    notify('Acte supprimé.');
  };

  const handleCreateContract = () => {
    const num = String(contracts.length + 1).padStart(3, '0');
    const created: LegalContract = {
      id: `ctr-${Date.now()}`,
      reference: `CTR-2026-${num}`,
      title: 'Nouveau projet de contrat',
      parties: 'Partie A · Partie B',
      amount: 'À définir',
      duration: '12 mois',
      status: 'Brouillon',
      updatedAt: todayIso,
      content: `CONTRAT — RÉF. CTR-2026-${num}\n\nENTRE LES SOUSSIGNÉS :\n\nARTICLE 1 — OBJET DU CONTRAT\n\nARTICLE 2 — OBLIGATIONS DES PARTIES\n`,
    };
    setContracts((prev) => [created, ...prev]);
    setSelectedContractId(created.id);
    setSection('contracts');
    notify('Nouveau contrat créé.');
  };

  const handleDeleteContract = (id: string) => {
    const remaining = contracts.filter((c) => c.id !== id);
    setContracts(remaining);
    if (selectedContractId === id) {
      setSelectedContractId(remaining[0]?.id ?? '');
    }
    notify('Contrat supprimé.');
  };

  const handleInsertClause = (clauseText: string) => {
    if (!selectedContract) return;
    setContracts((prev) =>
      prev.map((c) =>
        c.id === selectedContract.id
          ? { ...c, content: `${c.content}${clauseText}`, updatedAt: todayIso }
          : c
      )
    );
    notify('Clause insérée dans le contrat.');
  };

  const handleSaveContractAsCloudClause = async () => {
    if (!firebaseUser || !selectedContract) return;
    try {
      const created = await createFirestoreClause(firebaseUser.uid, {
        title: selectedContract.title,
        category: 'Contrats & Autre',
        body: selectedContract.content,
      });
      setCloudClauses((prev) => [created, ...prev]);
      notify('Contrat enregistré comme clause réutilisable sur JuriAct.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur d’enregistrement.');
    }
  };

  const handleCreateCase = () => {
    const num = String(cases.length + 1).padStart(3, '0');
    const created: CaseFile = {
      id: `case-${Date.now()}`,
      reference: `DOS-2026-${num}`,
      title: 'Nouveau dossier client',
      client: 'Nom du client',
      jurisdiction: 'À préciser',
      nextHearing: todayIso,
      status: 'Actif',
      notes: '',
      checklist: [{ id: `chk-${Date.now()}`, label: 'Pièce d’identité / Extrait RCCM', done: false }],
      updatedAt: todayIso,
    };
    setCases((prev) => [created, ...prev]);
    setSelectedCaseId(created.id);
    setSection('cases');
    notify('Nouveau dossier créé.');
  };

  const handleToggleChecklist = (caseId: string, itemId: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              updatedAt: todayIso,
              checklist: c.checklist.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            }
          : c
      )
    );
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !newChecklistLabel.trim()) return;
    const label = newChecklistLabel.trim();
    setNewChecklistLabel('');
    setCases((prev) =>
      prev.map((c) =>
        c.id === selectedCase.id
          ? {
              ...c,
              updatedAt: todayIso,
              checklist: [...c.checklist, { id: `chk-${Date.now()}`, label, done: false }],
            }
          : c
      )
    );
  };

  const handleDeleteChecklistItem = (caseId: string, itemId: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? { ...c, checklist: c.checklist.filter((item) => item.id !== itemId) }
          : c
      )
    );
  };

  const handleDeleteCase = (id: string) => {
    const remaining = cases.filter((c) => c.id !== id);
    setCases(remaining);
    if (selectedCaseId === id) {
      setSelectedCaseId(remaining[0]?.id ?? '');
    }
    notify('Dossier supprimé.');
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'JurisActe Legal Suite',
      exportedAt: new Date().toISOString(),
      acts: displayedActs,
      contracts,
      cases,
      templates: cloudTemplates,
      clauses: cloudClauses,
    };
    downloadTextFile(
      `jurisacte-sauvegarde-${todayIso}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    notify('Sauvegarde JSON téléchargée.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.acts)) setLocalActs(parsed.acts);
        if (Array.isArray(parsed.contracts)) setContracts(parsed.contracts);
        if (Array.isArray(parsed.cases)) setCases(parsed.cases);
        notify('Sauvegarde importée dans l’espace local.');
      } catch {
        notify('Fichier JSON invalide.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const customLocalActs = useMemo(
    () => localActs.filter((a) => a.id.startsWith('md-') || a.id.startsWith('act-')),
    [localActs]
  );

  const handleImportMarkdownFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsImportingMd(true);
    try {
      const { parsed, skippedFiles } = await extractMarkdownActsFromFiles(files);
      if (parsed.length === 0) {
        notify(
          skippedFiles > 0
            ? 'Aucun fichier .md ou .txt exploitable trouvé.'
            : 'Aucun acte Markdown détecté dans la sélection.'
        );
        return;
      }

      if (firebaseUser) {
        const createdList: FirestoreAct[] = [];
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i];
          const created = await createFirestoreAct(firebaseUser.uid, {
            id: `md_${Date.now()}_${i}`,
            templateId: 'markdown-import',
            templateTitle: item.sourceFile,
            title: item.title,
            reference: item.reference,
            category: item.category,
            partySummary: item.client,
            status: 'draft',
            values: {},
            enabledClauses: [],
            customContent: item.content,
            isCustomContent: true,
          });
          createdList.push(created);
        }
        setCloudActs((prev) => [...createdList, ...prev]);
        setSelectedActId(createdList[0].id);
        setSection('acts');
        setActViewMode('preview');
        notify(`${createdList.length} acte(s) .md importé(s) et synchronisé(s) sur JuriAct.`);
      } else {
        const mapped = parsed.map((item, idx) => parsedActToLocalAct(item, idx, todayIso));
        setLocalActs((prev) => [...mapped, ...prev]);
        setSelectedActId(mapped[0].id);
        setSection('acts');
        setActViewMode('preview');
        notify(`${mapped.length} acte(s) .md chargé(s) dans votre espace hors-ligne.`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’import Markdown.');
    } finally {
      setIsImportingMd(false);
      e.target.value = '';
    }
  };

  const handleSyncLocalActsToCloud = async () => {
    if (!firebaseUser || customLocalActs.length === 0) return;
    setIsSyncing(true);
    try {
      const uploaded: FirestoreAct[] = [];
      for (let i = 0; i < customLocalActs.length; i++) {
        const act = customLocalActs[i];
        const created = await createFirestoreAct(firebaseUser.uid, {
          id: `sync_${Date.now()}_${i}`,
          templateId: 'local-sync',
          templateTitle: act.caseRef || 'Import local',
          title: act.title,
          reference: act.reference,
          category: act.category,
          partySummary: act.client,
          status: mapLabelToCloudStatus(act.status),
          values: {},
          enabledClauses: [],
          customContent: act.content,
          isCustomContent: true,
        });
        uploaded.push(created);
      }
      setCloudActs((prev) => [...uploaded, ...prev]);
      setLocalActs((prev) => prev.filter((a) => !customLocalActs.some((c) => c.id === a.id)));
      if (uploaded[0]) setSelectedActId(uploaded[0].id);
      notify(`${uploaded.length} acte(s) locaux transféré(s) vers JuriAct.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du transfert vers JuriAct.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const SHARED_APP_URL = 'https://ais-pre-gyhy5smbflrwdyrjhey7pe-1032154335570.europe-west2.run.app';
  const [customLiveUrl, setCustomLiveUrl] = useState('');

  const liveUrl = useMemo(() => {
    if (customLiveUrl.trim()) return customLiveUrl.trim();
    if (typeof window !== 'undefined' && window.location.origin) {
      if (window.location.origin.includes('github.io')) {
        return `${window.location.origin}${window.location.pathname}`;
      }
      if (window.location.origin.includes('run.app')) {
        return window.location.origin;
      }
    }
    return SHARED_APP_URL;
  }, [customLiveUrl]);

  const handleAddLocalTemplate = (tpl: StandardTemplate) => {
    setCustomLocalTemplates((prev) => [tpl, ...prev]);
  };

  const handleUpdateLocalTemplate = (id: string, patch: Partial<StandardTemplate>) => {
    const now = new Date().toISOString();
    if (systemTemplates.some((t) => t.id === id)) {
      setTemplateOverrides((prev) => ({
        ...prev,
        [id]: { ...prev[id], ...patch, updatedAt: now },
      }));
      return;
    }
    setCustomLocalTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now } : t))
    );
  };

  const handleDeleteLocalTemplate = (id: string) => {
    if (systemTemplates.some((t) => t.id === id)) {
      setDeletedTemplateIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    } else {
      setCustomLocalTemplates((prev) => prev.filter((t) => t.id !== id));
    }
    notify('Modèle standard supprimé de l’espace local.');
  };

  const handleSaveTemplateToCloud = async (tpl: StandardTemplate) => {
    if (!firebaseUser) return;
    try {
      const created = await createFirestoreTemplate(firebaseUser.uid, {
        title: tpl.title,
        category: tpl.category,
        referenceCode: tpl.referenceCode,
        description: tpl.description,
        body: tpl.body,
        fields: tpl.fields,
        optionalClauses: tpl.optionalClauses,
      });
      setCloudTemplates((prev) => [created, ...prev]);
      if (systemTemplates.some((t) => t.id === tpl.id)) {
        setDeletedTemplateIds((prev) => (prev.includes(tpl.id) ? prev : [...prev, tpl.id]));
      } else {
        setCustomLocalTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      }
      notify('Modèle standard enregistré sur JuriAct Cloud.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde sur JuriAct.');
    }
  };

  const handleDeleteCloudTemplate = async (id: string) => {
    if (!firebaseUser) return;
    try {
      await deleteFirestoreTemplate(firebaseUser.uid, id);
      setCloudTemplates((prev) => prev.filter((t) => t.id !== id));
      notify('Modèle supprimé de JuriAct Cloud.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    }
  };

  const handleInstantiateActFromBuilder = async (
    tpl: FirestoreTemplate,
    values: Record<string, string>,
    enabledClauses: string[],
    renderedContent: string
  ) => {
    const num = String((firebaseUser ? cloudActs.length : localActs.length) + 1).padStart(3, '0');
    const partyGuess =
      values.demandeur_nom && values.defendeur_nom
        ? `${values.demandeur_nom} c/ ${values.defendeur_nom}`
        : values.demandeur_nom ||
          values.client ||
          values.requerant ||
          values.denomination_sociale ||
          values.denomination ||
          values.future_denomination_sociale ||
          values.nom_et_prenoms ||
          values.nom_prenoms ||
          values.patronyme ||
          'Parties à renseigner';

    const cleanRendered = cleanLegalMarkup(renderedContent);
    if (firebaseUser) {
      try {
        const created = await createFirestoreAct(firebaseUser.uid, {
          templateId: tpl.id,
          templateTitle: tpl.title,
          title: tpl.title,
          reference: `${tpl.referenceCode}-${num}`,
          category: tpl.category,
          partySummary: partyGuess,
          status: 'draft',
          values,
          enabledClauses,
          customContent: cleanRendered,
          isCustomContent: true,
        });
        setCloudActs((prev) => [created, ...prev]);
        setSelectedActId(created.id);
        setSection('acts');
        setActViewMode('preview');
        notify('Acte généré depuis le modèle standard et enregistré sur JuriAct.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur lors de la création.');
      }
      return;
    }

    const created: LegalAct = {
      id: `act-${Date.now()}`,
      reference: `${tpl.referenceCode}-${num}`,
      title: tpl.title,
      category: tpl.category,
      client: partyGuess,
      caseRef: `Modèle ${tpl.referenceCode}`,
      status: 'Brouillon',
      updatedAt: todayIso,
      content: cleanRendered,
    };
    setLocalActs((prev) => [created, ...prev]);
    setSelectedActId(created.id);
    setSection('acts');
    setActViewMode('preview');
    notify('Acte généré depuis le modèle standard.');
  };

  const sectionLabels: Record<Section, string> = {
    dashboard: 'Tableau de bord',
    acts: 'Actes juridiques',
    builder: 'Construction de modèles',
    contracts: 'Rédaction de contrats',
    cases: 'Dossiers clients',
    guide: "Notice d'utilisation pas à pas",
    settings: 'Compte, Sauvegarde & App',
  };

  const navItems: Array<{ id: Section; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'guide', label: "Notice d'utilisation", icon: <BookOpen className="h-4 w-4 text-[#1e3a8a]" /> },
    { id: 'acts', label: 'Actes juridiques', icon: <FileText className="h-4 w-4" />, count: displayedActs.length },
    {
      id: 'builder',
      label: 'Construction',
      icon: <Layers className="h-4 w-4" />,
      count: localTemplates.length + cloudTemplates.length,
    },
    { id: 'contracts', label: 'Contrats', icon: <FileSignature className="h-4 w-4" />, count: contracts.length },
    { id: 'cases', label: 'Dossiers clients', icon: <FolderOpen className="h-4 w-4" />, count: cases.length },
    { id: 'settings', label: 'Compte & Sauvegarde', icon: <Smartphone className="h-4 w-4" /> },
  ];

  const primaryCreateAction = () => {
    if (section === 'contracts') return { label: 'Nouveau contrat', onClick: handleCreateContract };
    if (section === 'cases') return { label: 'Nouveau dossier', onClick: handleCreateCase };
    if (section === 'builder') return { label: 'Actes sources', onClick: () => setSection('acts') };
    if (section === 'guide') return { label: 'Lancer l’assistant', onClick: () => setIsWizardOpen(true) };
    return { label: 'Nouvel acte', onClick: () => openNewActModal() };
  };

  const primaryCta = primaryCreateAction();

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand */}
          <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setSection('dashboard');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
            >
              <span className="h-8 w-8 rounded-lg bg-[#1e3a8a] text-white flex items-center justify-center shrink-0">
                <Scale className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-900">JurisActe</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
              aria-label="Fermer le menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1e3a8a] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'guide' && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        active ? 'bg-white text-[#1e3a8a]' : 'bg-blue-100 text-[#1e3a8a]'
                      }`}
                    >
                      Guide
                    </span>
                  )}
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        active ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* JuriAct Cloud Account Box */}
          <div className="mx-3 mt-3 p-3 rounded-lg border border-slate-200 bg-[#f8fafc] space-y-2.5">
            {firebaseUser ? (
              <>
                <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">{firebaseUser.displayName || firebaseUser.email}</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{firebaseUser.email}</div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => syncFromFirestore(firebaseUser)}
                    disabled={isSyncing}
                    className="flex-1 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 py-1.5 px-2 rounded-md text-[11px] font-medium flex items-center justify-center gap-1"
                  >
                    <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Actualiser</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 py-1.5 px-2 rounded-md text-[11px]"
                    title="Déconnexion"
                  >
                    <LogOut className="h-3 w-3" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-slate-900">Vos actes JuriAct</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Connectez-vous pour recharger vos actes et modèles enregistrés sur Firebase.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={!authReady}
                  className="w-full bg-[#1e3a8a] hover:bg-[#172e6e] text-white py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Connexion Google</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Bottom Workspace Actions */}
        <div className="p-4 border-t border-slate-200 space-y-2">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="w-full flex items-center justify-center gap-2 bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Installer sur l’appareil</span>
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="w-full flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Installer sur iOS</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStudio}
            className="w-full flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-600 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Studio APK2PWA</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="no-print h-14 sm:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg shrink-0"
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">JurisActe</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate text-sm sm:text-base">{sectionLabels[section]}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative hidden md:block w-64">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher acte, contrat, dossier..."
                className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSection('guide')}
              className={`hidden sm:flex px-3 py-1.5 rounded-lg text-xs font-bold items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border shadow-xs ${
                section === 'guide'
                  ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                  : 'bg-blue-50 hover:bg-blue-100 border-blue-300 text-[#1e3a8a]'
              }`}
              title="Consulter la notice d'utilisation pas à pas"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>Notice pas à pas</span>
              <span className="bg-amber-400 text-slate-900 text-[10px] font-extrabold px-1.5 py-0.5 rounded shadow-2xs">
                Aide
              </span>
            </button>

            <button
              type="button"
              onClick={primaryCta.onClick}
              className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{primaryCta.label}</span>
              <span className="sm:hidden">Nouveau</span>
            </button>
          </div>
        </header>

        {/* Mobile Search Bar */}
        <div className="no-print md:hidden px-4 py-2.5 bg-white border-b border-slate-200">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un acte, contrat ou dossier..."
              className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
            />
          </div>
        </div>

        {/* Mobile Quick Notice Link */}
        <div className="no-print lg:hidden px-4 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1e3a8a] truncate">
            <BookOpen className="h-4 w-4 shrink-0 text-[#1e3a8a]" />
            <span className="truncate">Notice & Guide pas à pas</span>
          </div>
          <button
            type="button"
            onClick={() => setSection('guide')}
            className="px-3 py-1 rounded-md bg-[#1e3a8a] hover:bg-[#152a65] text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1"
          >
            <span>Ouvrir</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {/* Shared Multi-file .md / .zip Input */}
        <input
          ref={mdImportRef}
          type="file"
          multiple
          accept=".md,.markdown,.txt,.zip"
          className="hidden"
          onChange={handleImportMarkdownFiles}
        />

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Global Notice Callout Banner (visible whenever not on the guide page) */}
          {section !== 'guide' && (
            <div className="no-print bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#2563eb] text-white rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg border border-blue-400/30">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="h-11 w-11 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
                  <BookOpen className="h-6 w-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm sm:text-base font-bold tracking-tight">
                      Notice d’utilisation pas à pas & Guide Pratique
                    </span>
                    <span className="bg-amber-400 text-slate-900 font-extrabold text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full shadow-2xs">
                      Guide
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-blue-100 mt-1 leading-relaxed">
                    Consultez nos <strong>guides pratiques (juridictions, délais &amp; procédures — Cameroun &amp; OHADA)</strong>, recherchez parmi les <strong>{compiledActs.length || 487} actes sources</strong>, exploitez les <strong>{standardTemplatesCount} modèles standards</strong> et les <strong>{ohadaTemplatesCount} formulaires OHADA Sociétés &amp; GIE</strong>, ou rédigez avec l’assistant en 8 étapes.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSection('guide')}
                  className="w-full md:w-auto px-5 py-2.5 rounded-xl bg-white text-[#1e3a8a] hover:bg-blue-50 font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Consulter la Notice d'utilisation</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Auth Error Banner */}
          {authError && (
            <div className="no-print bg-red-50 border border-red-200 text-red-900 rounded-xl p-4 text-xs flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="font-semibold">Connexion Firebase requise ou domaine à autoriser</div>
                <p className="leading-relaxed">{authError}</p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {typeof window !== 'undefined' && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(window.location.hostname);
                        notify('Nom de domaine copié dans le presse-papier.');
                      }}
                      className="bg-white border border-red-200 hover:bg-red-100 text-red-900 px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copier le domaine ({window.location.hostname})</span>
                    </button>
                  )}
                  <a
                    href="https://console.firebase.google.com/project/restful-tracker-wv85f/authentication/settings"
                    target="_blank"
                    rel="noreferrer"
                    className="bg-red-900 hover:bg-red-950 text-white px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Ouvrir Firebase Console</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => mdImportRef.current?.click()}
                    disabled={isImportingMd}
                    className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Charger mes fichiers .md hors-ligne</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-red-700 hover:text-red-900 p-1 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Cloud Connect Callout when signed out */}
          {authReady && !firebaseUser && section === 'dashboard' && (
            <div className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Retrouvez vos actes JuriAct ou importez vos fichiers Markdown (.md)
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Connectez votre compte Google JuriAct pour synchroniser le cloud, ou chargez directement en lot vos actes <span className="font-mono">.md</span> / <span className="font-mono">.zip</span> depuis votre appareil (mode hors-ligne immédiat).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => mdImportRef.current?.click()}
                  disabled={isImportingMd}
                  className="border border-slate-200 bg-[#f8fafc] hover:bg-slate-100 text-slate-800 px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-4 w-4 text-[#1e3a8a]" />
                  <span>{isImportingMd ? 'Import en cours...' : 'Importer .md / .zip'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Charger mes actes (Google)</span>
                </button>
              </div>
            </div>
          )}

          {/* SECTION 1: TABLEAU DE BORD */}
          {section === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Espace de travail juridique
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {firebaseUser
                      ? 'Synchronisé avec votre base JuriAct (accès hors-ligne activé).'
                      : 'Rédigez vos actes, structurez vos contrats et suivez vos dossiers clients même sans connexion.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateContract}
                    className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    + Contrat
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCase}
                    className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    + Dossier
                  </button>
                </div>
              </div>

              {/* Notice d'utilisation Banner */}
              <div className="bg-gradient-to-r from-blue-50 via-slate-50 to-blue-50/60 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-xl bg-[#1e3a8a] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Vous vous sentez perdu ou découvrez l’application ?
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Consultez la <strong>Notice d’utilisation pas à pas</strong> : maîtrisez la recherche parmi les {compiledActs.length || 487} actes, les {standardTemplatesCount} modèles standards, les {ohadaTemplatesCount} formulaires OHADA Sociétés &amp; GIE avec mentions entre crochets, l’assistant interactif et l’impression judiciaire.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSection('guide')}
                    className="px-4 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#152a65] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors"
                  >
                    <span>Consulter le guide pas à pas</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">
                    {firebaseUser ? 'Total actes (Cloud + .md)' : 'Actes enregistrés'}
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {isLoadingCompiled && displayedActs.length === 0 ? '...' : displayedActs.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {compiledActs.length} extraits .md · {displayedActs.filter((a) => a.status === 'Finalisé' || a.status === 'Signé').length} finalisés
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">Modèles & Clauses</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {localTemplates.length + cloudTemplates.length + availableClauses.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {localTemplates.length + cloudTemplates.length} modèle(s) standards
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">Dossiers clients</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{cases.length}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {cases.filter((c) => c.status === 'Actif').length} en cours
                  </div>
                </div>
                <div className="p-5 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-500">Mode de stockage</div>
                    <div className="text-2xl font-bold text-emerald-700 mt-1">
                      {firebaseUser ? 'Sync Cloud' : 'Local'}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {offlineCacheStatus?.isComplete
                        ? `Cache hors-ligne ${OFFLINE_CACHE_VERSION} prêt (${compiledActs.length || 487} + ${standardTemplatesCount} + ${ohadaTemplatesCount})`
                        : `Cache hors-ligne ${OFFLINE_CACHE_VERSION} actif`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleUpdateOfflineApp}
                    disabled={isUpdatingOffline}
                    className="mt-2 text-[11px] font-semibold text-[#1e3a8a] hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className={`h-3 w-3 ${isUpdatingOffline ? 'animate-spin' : ''}`} />
                    <span>{isUpdatingOffline ? 'Mise à jour...' : `Mettre à jour (${OFFLINE_CACHE_VERSION})`}</span>
                  </button>
                </div>
              </div>

              {/* Templates from JuriAct when loaded */}
              {cloudTemplates.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Vos modèles JuriAct ({cloudTemplates.length})
                    </h3>
                    <span className="text-xs text-slate-500">Cliquez pour rédiger un nouvel acte</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                    {cloudTemplates.slice(0, 6).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleCreateAct(tpl)}
                        className="p-4 text-left hover:bg-slate-50 transition-colors space-y-1"
                      >
                        <div className="text-xs font-mono text-[#1e3a8a]">{tpl.referenceCode} · {tpl.category}</div>
                        <div className="text-sm font-semibold text-slate-900 line-clamp-1">{tpl.title}</div>
                        <div className="text-xs text-slate-500 line-clamp-2">{tpl.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Acts & Case Deadlines */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">Actes récents</h3>
                    <button
                      type="button"
                      onClick={() => setSection('acts')}
                      className="text-xs font-medium text-[#1e3a8a] hover:underline whitespace-nowrap shrink-0"
                    >
                      Tout afficher
                    </button>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {filteredActs.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        {isSyncing ? 'Chargement de vos actes depuis Firebase...' : 'Aucun acte trouvé.'}
                      </div>
                    ) : (
                      filteredActs.slice(0, 6).map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            setSelectedActId(act.id);
                            setSection('acts');
                          }}
                          className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">{act.title}</div>
                            <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono tabular-nums">{act.reference}</span>
                              <span aria-hidden="true">·</span>
                              <span>{act.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{act.client}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{formatDateFr(act.updatedAt)}</span>
                            </div>
                          </div>
                          <StatusIndicator status={act.status} />
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Case Deadlines */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">Échéances dossiers</h3>
                    <button
                      type="button"
                      onClick={() => setSection('cases')}
                      className="text-xs font-medium text-[#1e3a8a] hover:underline whitespace-nowrap shrink-0"
                    >
                      Gérer
                    </button>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {filteredCases.map((c) => {
                      const doneCount = c.checklist.filter((i) => i.done).length;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(c.id);
                            setSection('cases');
                          }}
                          className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-[#1e3a8a] tabular-nums">
                              {c.reference}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {formatDateFr(c.nextHearing)}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900 truncate">{c.title}</div>
                          <div className="text-xs text-slate-500">
                            {c.client} · {doneCount}/{c.checklist.length} pièces
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: ACTES JURIDIQUES */}
          {section === 'acts' && (
            <div className="space-y-4">
              {/* Filter Bar + Category/Source Selectors + Bulk Markdown Import */}
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full">
                    {(['Tous', ...STATUS_OPTIONS] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          statusFilter === st
                            ? 'bg-[#1e3a8a] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    aria-label="Filtrer par source"
                    className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="all">Toutes sources ({displayedActs.length})</option>
                    {compilationOptions.map((comp) => (
                      <option key={comp} value={comp}>
                        {comp} ({compiledActs.filter((a) => a.compilation === comp).length})
                      </option>
                    ))}
                    <option value="local">Locaux & importés ({localActs.length})</option>
                    {firebaseUser && (
                      <option value="cloud">Cloud JuriAct ({cloudActs.length})</option>
                    )}
                  </select>

                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setCatFormSearch('');
                    }}
                    aria-label="Filtrer par catégorie"
                    className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="Toutes">Toutes catégories ({displayedActs.length} actes · {allAvailableTemplates.length} form.)</option>
                    {allCategoryOptions.map((cat) => {
                      const actCount = actCategoryCounts.get(cat) || 0;
                      const formCount = formCategoryCounts.get(cat) || 0;
                      return (
                        <option key={cat} value={cat}>
                          {cat} ({actCount} acte{actCount > 1 ? 's' : ''} · {formCount} form.)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowActCategoriesPanel((prev) => !prev)}
                    className={`border px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      showActCategoriesPanel
                        ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Catégories &amp; Formulaires</span>
                  </button>
                  {firebaseUser && customLocalActs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSyncLocalActsToCloud}
                      disabled={isSyncing}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>Envoyer {customLocalActs.length} local(aux) vers JuriAct</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => mdImportRef.current?.click()}
                    disabled={isImportingMd}
                    className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#1e3a8a]" />
                    <span>{isImportingMd ? 'Importation...' : 'Importer .md / .zip'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('guide')}
                    className="border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-[#1e3a8a] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="Consulter la notice d'utilisation pas à pas"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#1e3a8a]" />
                    <span>Notice pas à pas</span>
                  </button>
                </div>
              </div>

              {/* Catégories d'actes créées avec les formulaires */}
              {showActCategoriesPanel && (
                <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                        Catégories d’actes &amp; Formulaires associés
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Cliquez sur une catégorie pour filtrer les actes ou utiliser directement ses formulaires OHADA et modèles standards.
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = newActCategoryName.trim();
                        if (!trimmed) return;
                        handleAddCustomCategory(trimmed);
                        setCategoryFilter(trimmed);
                        setNewActCategoryName('');
                      }}
                      className="flex items-center gap-1.5 shrink-0"
                    >
                      <input
                        type="text"
                        value={newActCategoryName}
                        onChange={(e) => setNewActCategoryName(e.target.value)}
                        placeholder="Créer une catégorie d'actes..."
                        className="bg-[#f8fafc] border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a] w-48"
                      />
                      <button
                        type="submit"
                        className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Créer</span>
                      </button>
                    </form>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('Toutes');
                        setCatFormSearch('');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        categoryFilter === 'Toutes'
                          ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                          : 'bg-[#f8fafc] border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Toutes ({displayedActs.length} actes · {allAvailableTemplates.length} form.)
                    </button>
                    {allCategoryOptions.map((cat) => {
                      const actCount = actCategoryCounts.get(cat) || 0;
                      const formCount = formCategoryCounts.get(cat) || 0;
                      if (actCount === 0 && formCount === 0 && !customCategories.includes(cat)) return null;
                      const active = categoryFilter === cat;
                      const isOhada =
                        cat === 'Sociétés commerciales & GIE (OHADA)' ||
                        (OHADA_ACT_CATEGORIES as readonly string[]).includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategoryFilter(cat);
                            setCatFormSearch('');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white'
                              : isOhada
                                ? 'bg-blue-50/70 border-blue-200 text-[#1e3a8a] hover:bg-blue-100'
                                : 'bg-[#f8fafc] border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {cat}{' '}
                          <span className="font-mono text-[11px] opacity-80">
                            ({actCount} · {formCount} form.)
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {categoryFilter !== 'Toutes' && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-800">
                          Formulaires de la catégorie « {categoryFilter} » ({formsForActiveCategory.length})
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="search"
                            value={catFormSearch}
                            onChange={(e) => setCatFormSearch(e.target.value)}
                            placeholder="Filtrer les formulaires..."
                            className="bg-[#f8fafc] border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a] w-48"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setBuilderPreselect({ category: categoryFilter, templateId: null });
                              setSection('builder');
                            }}
                            className="text-xs font-semibold text-[#1e3a8a] hover:underline whitespace-nowrap"
                          >
                            Tout ouvrir dans Construction →
                          </button>
                        </div>
                      </div>

                      {formsForActiveCategory.length === 0 ? (
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span>Aucun formulaire prédéfini dans cette catégorie.</span>
                          <button
                            type="button"
                            onClick={() => openNewActModal(categoryFilter)}
                            className="text-[#1e3a8a] font-semibold hover:underline"
                          >
                            + Choisir un intitulé de formulaire pour « {categoryFilter} »
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                          {formsForActiveCategory.slice(0, 24).map((tpl) => (
                            <div
                              key={tpl.id}
                              className="p-2.5 rounded-lg border border-slate-200 bg-[#f8fafc] flex flex-col justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-mono text-[#1e3a8a] truncate">
                                  {tpl.referenceCode}
                                </div>
                                <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                                  {tpl.title}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBuilderPreselect({
                                      category: categoryFilter,
                                      templateId: tpl.id,
                                    });
                                    setSection('builder');
                                  }}
                                  className="flex-1 bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap"
                                >
                                  Remplir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCreateAct(tpl)}
                                  className="border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                                >
                                  + Acte
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Master List */}
                <div className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden max-h-[78vh] overflow-y-auto">
                  <div className="px-4 py-2.5 bg-[#f8fafc] text-xs text-slate-500 flex items-center justify-between sticky top-0 z-10 border-b border-slate-200">
                    <span className="font-medium text-slate-700 tabular-nums">
                      {filteredActs.length} acte(s) affiché(s)
                    </span>
                    {isLoadingCompiled && <span>Chargement .md...</span>}
                  </div>
                  {filteredActs.length === 0 ? (
                    <div className="p-6 text-center space-y-3">
                      <p className="text-sm text-slate-500">
                        {isSyncing || isLoadingCompiled
                          ? 'Chargement des actes...'
                          : categoryFilter !== 'Toutes'
                            ? `Aucun acte créé dans « ${categoryFilter} » pour le moment.`
                            : 'Aucun acte ne correspond à ce filtre.'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {categoryFilter !== 'Toutes' && formsForActiveCategory.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBuilderPreselect({
                                category: categoryFilter,
                                templateId: formsForActiveCategory[0].id,
                              });
                              setSection('builder');
                            }}
                            className="border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1e3a8a] px-3.5 py-2 rounded-lg text-xs font-semibold"
                          >
                            Remplir un formulaire ({formsForActiveCategory.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => mdImportRef.current?.click()}
                          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 rounded-lg text-xs font-medium"
                        >
                          Importer .md / .zip
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewActModal()}
                          className="bg-[#1e3a8a] text-white px-4 py-2 rounded-lg text-xs font-medium"
                        >
                          Créer un acte
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {filteredActs.slice(0, visibleActsLimit).map((act) => {
                        const active = selectedAct?.id === act.id;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => setSelectedActId(act.id)}
                            className={`w-full text-left p-4 transition-colors ${
                              active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-mono text-xs text-[#1e3a8a] tabular-nums truncate">
                                {act.reference}
                              </span>
                              <StatusIndicator status={act.status} />
                            </div>
                            <div className="text-sm font-semibold text-slate-900 line-clamp-2">
                              {act.title}
                            </div>
                            <div className="text-xs text-slate-500 mt-1 truncate">
                              {act.category} · {act.caseRef} · {formatDateFr(act.updatedAt)}
                            </div>
                          </button>
                        );
                      })}
                      {filteredActs.length > visibleActsLimit && (
                        <div className="p-3 text-center bg-[#f8fafc]">
                          <button
                            type="button"
                            onClick={() => setVisibleActsLimit((prev) => prev + 60)}
                            className="w-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3 py-2 rounded-lg text-xs font-semibold tabular-nums"
                          >
                            Afficher 60 actes de plus ({filteredActs.length - visibleActsLimit} restants)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Detail Editor */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 print-only-area">
                  {selectedAct ? (
                    <div className="space-y-5">
                      <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                        <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2">
                          <span>{selectedAct.reference} · {formatDateFr(selectedAct.updatedAt)}</span>
                          {selectedAct.isLockedFinal && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-medium">
                              <Lock className="h-3.5 w-3.5" /> Verrouillé (final)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg p-0.5 bg-[#f8fafc]">
                            <button
                              type="button"
                              onClick={() => {
                                if (!selectedAct.isLockedFinal && hasRawMarkup(selectedAct.content)) {
                                  handleEditActField(selectedAct.id, {
                                    content: cleanLegalMarkup(selectedAct.content),
                                  });
                                }
                                setActViewMode('edit');
                              }}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                                actViewMode === 'edit'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>Éditer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setActViewMode('preview')}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                                actViewMode === 'preview'
                                  ? 'bg-white text-[#1e3a8a] shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Aperçu</span>
                            </button>
                          </div>
                          {selectedAct.source === 'cloud' && selectedAct.rawCloud && !selectedAct.isLockedFinal && (
                            <button
                              type="button"
                              onClick={() => handleSaveCloudAct(selectedAct.rawCloud!)}
                              disabled={savingActId === selectedAct.id}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                                dirtyCloudIds[selectedAct.id]
                                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                  : 'border border-slate-200 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <Save className="h-3.5 w-3.5" />
                              <span>{savingActId === selectedAct.id ? 'Sauvegarde...' : 'Enregistrer'}</span>
                            </button>
                          )}
                          {firebaseUser && selectedAct.source !== 'cloud' && (
                            <button
                              type="button"
                              onClick={() => handlePromoteActToCloud(selectedAct)}
                              disabled={savingActId === selectedAct.id}
                              className="border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Cloud className="h-3.5 w-3.5" />
                              <span>{savingActId === selectedAct.id ? 'Envoi...' : 'Sauver sur JuriAct'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyText(selectedAct.content, selectedAct.id)}
                            className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {copiedId === selectedAct.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedId === selectedAct.id ? 'Copié' : 'Copier'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateAct(selectedAct)}
                            className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
                          >
                            Dupliquer
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await downloadWordDocument({
                                title: selectedAct.title,
                                reference: selectedAct.reference,
                                category: selectedAct.category,
                                client: selectedAct.client,
                                content: selectedAct.content,
                                lineSpacing: 1.15,
                              });
                              notify('Acte téléchargé en Word (.docx) justifié, formules sacramentelles centrées.');
                            }}
                            className="border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1e3a8a] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                            title="Télécharger en Word (.docx) justifié, interligne 1,15, formules sacramentelles centrées"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Word (.docx)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile(
                                `${selectedAct.reference.toLowerCase()}.md`,
                                `---\ntitle: "${selectedAct.title.replace(/"/g, '\\"')}"\nreference: "${selectedAct.reference}"\ncategory: "${selectedAct.category}"\nclient: "${selectedAct.client.replace(/"/g, '\\"')}"\n---\n\n${selectedAct.content}`,
                                'text/markdown;charset=utf-8'
                              )
                            }
                            className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Exporter .md</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Imprimer / PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAct(selectedAct.id)}
                            className="border border-red-200 hover:bg-red-50 text-red-700 p-1.5 rounded-lg"
                            aria-label="Supprimer l'acte"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 space-y-2">
                          <label className="no-print block text-xs font-medium text-slate-600">
                            Intitulé de l’acte (conforme aux formulaires)
                          </label>
                          <input
                            type="text"
                            list="formulary-act-titles"
                            disabled={selectedAct.isLockedFinal}
                            value={selectedAct.title}
                            onChange={(e) => handleEditActField(selectedAct.id, { title: e.target.value })}
                            className="w-full bg-[#f8fafc] disabled:opacity-75 border border-slate-200 rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                          />
                          {!selectedAct.isLockedFinal && (
                            <div className="no-print flex flex-col sm:flex-row sm:items-center gap-2">
                              <select
                                value=""
                                onChange={(e) => {
                                  const pickedId = e.target.value;
                                  if (!pickedId) return;
                                  const tpl = allAvailableTemplates.find((t) => t.id === pickedId);
                                  if (tpl) {
                                    handleEditActField(selectedAct.id, {
                                      title: tpl.title,
                                      category: tpl.category,
                                    });
                                    notify(`Intitulé aligné sur le formulaire « ${tpl.title} ».`);
                                  }
                                }}
                                className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                              >
                                <option value="">
                                  Appliquer un intitulé officiel des formulaires ({selectedAct.category})...
                                </option>
                                {(() => {
                                  const actCat = customCategories.includes(selectedAct.category)
                                    ? selectedAct.category
                                    : normalizeCategory(selectedAct.category);
                                  const sameCat = allAvailableTemplates.filter((t) => {
                                    const tCat = customCategories.includes(t.category)
                                      ? t.category
                                      : normalizeCategory(t.category);
                                    return tCat === actCat;
                                  });
                                  const list = sameCat.length > 0 ? sameCat : allAvailableTemplates.slice(0, 120);
                                  return list.slice(0, 200).map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.referenceCode} — {t.title}
                                    </option>
                                  ));
                                })()}
                              </select>
                            </div>
                          )}
                          <datalist id="formulary-act-titles">
                            {allAvailableTemplates.slice(0, 500).map((t) => (
                              <option key={t.id} value={t.title} />
                            ))}
                          </datalist>
                        </div>
                        <div>
                          <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                            Client / Parties
                          </label>
                          <input
                            type="text"
                            disabled={selectedAct.isLockedFinal}
                            value={selectedAct.client}
                            onChange={(e) => handleEditActField(selectedAct.id, { client: e.target.value })}
                            className="w-full bg-[#f8fafc] disabled:opacity-75 border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                              Catégorie
                            </label>
                            <select
                              disabled={selectedAct.isLockedFinal}
                              value={
                                customCategories.includes(selectedAct.category)
                                  ? selectedAct.category
                                  : normalizeCategory(selectedAct.category)
                              }
                              onChange={(e) => handleEditActField(selectedAct.id, { category: e.target.value })}
                              className="w-full bg-[#f8fafc] disabled:opacity-75 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                            >
                              {allCategoryOptions.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                              Statut
                            </label>
                            <select
                              disabled={selectedAct.isLockedFinal}
                              value={selectedAct.status}
                              onChange={(e) =>
                                handleEditActField(selectedAct.id, {
                                  status: e.target.value as DocumentStatus,
                                })
                              }
                              className="w-full bg-[#f8fafc] disabled:opacity-75 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {actViewMode === 'edit' && !selectedAct.isLockedFinal && (
                        <div className="no-print space-y-3">
                          {/* Step-by-Step Wizard & Predictive Pre-fill Bar */}
                          <div className="border border-blue-200 rounded-lg p-3.5 bg-blue-50/50 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#1e3a8a] flex items-center gap-1.5">
                                <Sparkles className="h-4 w-4 shrink-0" />
                                <span>Assistant de saisie et remplissage pas à pas (Wizard)</span>
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setIsWizardOpen(true)}
                                  className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                                >
                                  <Layers className="h-3.5 w-3.5" />
                                  <span>Lancer l’assistant pas à pas</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const match = compiledActs.find((a) =>
                                      a.title.toLowerCase().includes(selectedAct.title.toLowerCase().slice(0, 10))
                                    ) || compiledActs[0];
                                    let merged = selectedAct.content;
                                    if (match && !merged.includes('PAR CES MOTIFS')) {
                                      const motifIdx = match.content.search(/PAR CES MOTIFS/i);
                                      if (motifIdx !== -1) {
                                        merged = `${merged.trimEnd()}\n\n---\n${match.content.slice(motifIdx)}`;
                                      }
                                    }
                                    handleEditActField(selectedAct.id, { content: merged });
                                    await downloadWordDocument({
                                      title: selectedAct.title,
                                      reference: selectedAct.reference,
                                      category: selectedAct.category,
                                      client: selectedAct.client,
                                      content: merged,
                                      lineSpacing: 1.15,
                                    });
                                    notify('Préremplissage prédictif appliqué et Word (.docx) justifié téléchargé (formules sacramentelles centrées).');
                                  }}
                                  className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Préremplir & Word (.docx)</span>
                                </button>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              Remplissez étape par étape (En-tête → Parties → Faits → Moyens → Dispositif → Bordereau) ou utilisez le préremplissage prédictif pour télécharger un document <strong>Word (.docx) justifié, interligne 1,15</strong>.
                            </p>
                          </div>

                          {/* Stage Clauses Inserter */}
                          <div className="border border-slate-200 rounded-lg p-3.5 bg-[#f8fafc] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-800">
                                Insérer une clause-type par étape (En-tête → Bordereau de pièces) :
                              </span>
                              <select
                                value={actClauseStage}
                                onChange={(e) => setActClauseStage(e.target.value as 'Toutes' | ClauseStage)}
                                aria-label="Filtrer les clauses par étape"
                                className="bg-white border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                              >
                                <option value="Toutes">Toutes étapes ({availableClauses.length})</option>
                                {CLAUSE_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                              {availableClauses
                                .filter(
                                  (c) =>
                                    actClauseStage === 'Toutes' ||
                                    (c.stage || 'Clauses contractuelles') === actClauseStage
                                )
                                .map((clause) => (
                                  <button
                                    key={clause.id}
                                    type="button"
                                    onClick={() => {
                                      const nextContent = `${selectedAct.content.trimEnd()}${clause.text}`;
                                      handleEditActField(selectedAct.id, { content: nextContent });
                                      notify(`Clause « ${clause.title} » insérée dans l’acte.`);
                                    }}
                                    className="inline-flex items-center gap-1 border border-slate-200 bg-white hover:bg-blue-50 hover:border-[#1e3a8a]/40 text-slate-700 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap"
                                  >
                                    <PlusCircle className="h-3 w-3 text-[#1e3a8a] shrink-0" />
                                    <span>{clause.title}</span>
                                  </button>
                                ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Step-by-Step Wizard Modal is mounted globally at bottom of JurisActeApp */}

                      <div>
                        <div className="no-print flex items-center justify-between gap-2 mb-1">
                          <label className="block text-xs font-medium text-slate-600">
                            {actViewMode === 'preview' ? 'Aperçu mis en forme' : 'Corps de l’acte'}
                          </label>
                          {actViewMode === 'edit' && !selectedAct.isLockedFinal && hasRawMarkup(selectedAct.content) && (
                            <button
                              type="button"
                              onClick={() => {
                                handleEditActField(selectedAct.id, {
                                  content: cleanLegalMarkup(selectedAct.content),
                                });
                                notify('Symboles de mise en forme (#, *, balises) nettoyés.');
                              }}
                              className="text-xs font-medium text-[#1e3a8a] hover:underline"
                            >
                              Nettoyer la mise en forme
                            </button>
                          )}
                        </div>
                        {actViewMode === 'preview' ? (
                          <div className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-5 min-h-[340px] print:bg-white print:border-0 print:p-0">
                            <MarkdownActPreview content={selectedAct.content} />
                          </div>
                        ) : (
                          <textarea
                            rows={15}
                            disabled={selectedAct.isLockedFinal}
                            value={
                              hasRawMarkup(selectedAct.content)
                                ? cleanLegalMarkup(selectedAct.content)
                                : selectedAct.content
                            }
                            onChange={(e) => handleEditActField(selectedAct.id, { content: e.target.value })}
                            className="w-full bg-[#f8fafc] disabled:opacity-75 border border-slate-200 rounded-lg p-4 text-sm font-sans leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                          />
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-16 text-center text-sm text-slate-500">
                      Sélectionnez ou créez un acte juridique pour commencer la rédaction.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: CONTRATS */}
          {section === 'contracts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                {filteredContracts.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-sm text-slate-500">Aucun contrat enregistré.</p>
                    <button
                      type="button"
                      onClick={handleCreateContract}
                      className="bg-[#1e3a8a] text-white px-4 py-2 rounded-lg text-xs font-medium"
                    >
                      Créer un contrat
                    </button>
                  </div>
                ) : (
                  filteredContracts.map((ctr) => {
                    const active = selectedContract?.id === ctr.id;
                    return (
                      <button
                        key={ctr.id}
                        type="button"
                        onClick={() => setSelectedContractId(ctr.id)}
                        className={`w-full text-left p-4 transition-colors ${
                          active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-xs text-[#1e3a8a] tabular-nums">
                            {ctr.reference}
                          </span>
                          <StatusIndicator status={ctr.status} />
                        </div>
                        <div className="text-sm font-semibold text-slate-900 line-clamp-2">
                          {ctr.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 truncate">
                          {ctr.parties} · {ctr.amount}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 print-only-area">
                {selectedContract ? (
                  <div className="space-y-5">
                    <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        {selectedContract.reference} · {formatDateFr(selectedContract.updatedAt)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {firebaseUser && (
                          <button
                            type="button"
                            onClick={handleSaveContractAsCloudClause}
                            className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
                          >
                            Enregistrer en clause JuriAct
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${selectedContract.reference.toLowerCase()}.txt`,
                              `${selectedContract.title}\nParties : ${selectedContract.parties}\nMontant : ${selectedContract.amount}\nDurée : ${selectedContract.duration}\n\n${selectedContract.content}`
                            )
                          }
                          className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Exporter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Imprimer / PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContract(selectedContract.id)}
                          className="border border-red-200 hover:bg-red-50 text-red-700 p-1.5 rounded-lg"
                          aria-label="Supprimer le contrat"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                          Titre du contrat
                        </label>
                        <input
                          type="text"
                          value={selectedContract.title}
                          onChange={(e) =>
                            setContracts((prev) =>
                              prev.map((c) =>
                                c.id === selectedContract.id
                                  ? { ...c, title: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                          Parties contractantes
                        </label>
                        <input
                          type="text"
                          value={selectedContract.parties}
                          onChange={(e) =>
                            setContracts((prev) =>
                              prev.map((c) =>
                                c.id === selectedContract.id
                                  ? { ...c, parties: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                          Montant / Valeur
                        </label>
                        <input
                          type="text"
                          value={selectedContract.amount}
                          onChange={(e) =>
                            setContracts((prev) =>
                              prev.map((c) =>
                                c.id === selectedContract.id
                                  ? { ...c, amount: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                          Statut
                        </label>
                        <select
                          value={selectedContract.status}
                          onChange={(e) =>
                            setContracts((prev) =>
                              prev.map((c) =>
                                c.id === selectedContract.id
                                  ? {
                                      ...c,
                                      status: e.target.value as DocumentStatus,
                                      updatedAt: todayIso,
                                    }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* One-click Clause Inserter */}
                    <div className="no-print pt-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-600">
                          Insérer une clause type ({availableClauses.length}) :
                        </span>
                        <select
                          value={actClauseStage}
                          onChange={(e) => setActClauseStage(e.target.value as 'Toutes' | ClauseStage)}
                          aria-label="Filtrer les clauses par étape"
                          className="bg-[#f8fafc] border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-[#1e3a8a]"
                        >
                          <option value="Toutes">Toutes étapes</option>
                          {CLAUSE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-[#f8fafc]">
                        {availableClauses
                          .filter(
                            (c) =>
                              actClauseStage === 'Toutes' ||
                              (c.stage || 'Clauses contractuelles') === actClauseStage
                          )
                          .map((clause) => (
                            <button
                              key={clause.id}
                              type="button"
                              onClick={() => handleInsertClause(clause.text)}
                              className="inline-flex items-center gap-1 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap"
                            >
                              <PlusCircle className="h-3.5 w-3.5 text-[#1e3a8a] shrink-0" />
                              <span>{clause.title}</span>
                            </button>
                          ))}
                      </div>
                    </div>

                    <div>
                      <label className="no-print block text-xs font-medium text-slate-600 mb-1">
                        Rédaction du contrat
                      </label>
                      <textarea
                        rows={13}
                        value={selectedContract.content}
                        onChange={(e) =>
                          setContracts((prev) =>
                            prev.map((c) =>
                              c.id === selectedContract.id
                                ? { ...c, content: e.target.value, updatedAt: todayIso }
                                : c
                            )
                          )
                        }
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-4 text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-500">
                    Sélectionnez ou créez un contrat.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: DOSSIERS CLIENTS */}
          {section === 'cases' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                {filteredCases.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-sm text-slate-500">Aucun dossier trouvé.</p>
                    <button
                      type="button"
                      onClick={handleCreateCase}
                      className="bg-[#1e3a8a] text-white px-4 py-2 rounded-lg text-xs font-medium"
                    >
                      Créer un dossier
                    </button>
                  </div>
                ) : (
                  filteredCases.map((c) => {
                    const active = selectedCase?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCaseId(c.id)}
                        className={`w-full text-left p-4 transition-colors ${
                          active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-xs text-[#1e3a8a] tabular-nums">
                            {c.reference}
                          </span>
                          <StatusIndicator status={c.status} />
                        </div>
                        <div className="text-sm font-semibold text-slate-900 line-clamp-2">
                          {c.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 truncate">
                          {c.client} · Échéance {formatDateFr(c.nextHearing)}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                {selectedCase ? (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {selectedCase.reference} · Mis à jour le {formatDateFr(selectedCase.updatedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCase(selectedCase.id)}
                        className="border border-red-200 hover:bg-red-50 text-red-700 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Supprimer</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Intitulé du dossier
                        </label>
                        <input
                          type="text"
                          value={selectedCase.title}
                          onChange={(e) =>
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === selectedCase.id
                                  ? { ...c, title: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Client
                        </label>
                        <input
                          type="text"
                          value={selectedCase.client}
                          onChange={(e) =>
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === selectedCase.id
                                  ? { ...c, client: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Juridiction / Autorité
                        </label>
                        <input
                          type="text"
                          value={selectedCase.jurisdiction}
                          onChange={(e) =>
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === selectedCase.id
                                  ? { ...c, jurisdiction: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Prochaine échéance / Audience
                        </label>
                        <input
                          type="date"
                          value={selectedCase.nextHearing}
                          onChange={(e) =>
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === selectedCase.id
                                  ? { ...c, nextHearing: e.target.value, updatedAt: todayIso }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          État du dossier
                        </label>
                        <select
                          value={selectedCase.status}
                          onChange={(e) =>
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === selectedCase.id
                                  ? {
                                      ...c,
                                      status: e.target.value as CaseFile['status'],
                                      updatedAt: todayIso,
                                    }
                                  : c
                              )
                            )
                          }
                          className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        >
                          <option value="Actif">Actif</option>
                          <option value="En attente">En attente</option>
                          <option value="Clôturé">Clôturé</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Notes confidentielles & stratégie
                      </label>
                      <textarea
                        rows={4}
                        value={selectedCase.notes}
                        onChange={(e) =>
                          setCases((prev) =>
                            prev.map((c) =>
                              c.id === selectedCase.id
                                ? { ...c, notes: e.target.value, updatedAt: todayIso }
                                : c
                            )
                          )
                        }
                        className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg p-3.5 text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                      />
                    </div>

                    {/* Checklist des pièces */}
                    <div className="pt-2 border-t border-slate-200 space-y-3">
                      <div className="text-xs font-semibold text-slate-800">
                        Pièces justificatives & diligences ({selectedCase.checklist.filter((i) => i.done).length}/
                        {selectedCase.checklist.length})
                      </div>
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {selectedCase.checklist.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                          >
                            <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer flex-1">
                              <input
                                type="checkbox"
                                checked={item.done}
                                onChange={() => handleToggleChecklist(selectedCase.id, item.id)}
                                className="h-4 w-4 rounded border-slate-300 text-[#1e3a8a]"
                              />
                              <span className={item.done ? 'line-through text-slate-400' : ''}>
                                {item.label}
                              </span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleDeleteChecklistItem(selectedCase.id, item.id)}
                              className="text-slate-400 hover:text-red-600 p-1"
                              aria-label="Retirer la pièce"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleAddChecklistItem} className="flex gap-2">
                        <input
                          type="text"
                          value={newChecklistLabel}
                          onChange={(e) => setNewChecklistLabel(e.target.value)}
                          placeholder="Ajouter une pièce justificative ou démarche..."
                          className="flex-1 bg-[#f8fafc] border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                        />
                        <button
                          type="submit"
                          className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap"
                        >
                          Ajouter
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-500">
                    Sélectionnez ou créez un dossier client.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2B: CONSTRUCTION DE MODÈLES STANDARDS */}
          {section === 'builder' && (
            <TemplateBuilderSection
              availableActs={displayedActs}
              availableClauses={availableClauses}
              localTemplates={localTemplates}
              cloudTemplates={cloudTemplates}
              isSignedIn={Boolean(firebaseUser)}
              onAddLocalTemplate={handleAddLocalTemplate}
              onUpdateLocalTemplate={handleUpdateLocalTemplate}
              onDeleteLocalTemplate={handleDeleteLocalTemplate}
              onSaveTemplateToCloud={handleSaveTemplateToCloud}
              onDeleteCloudTemplate={handleDeleteCloudTemplate}
              onInstantiateAct={handleInstantiateActFromBuilder}
              onNotify={notify}
              onOpenGuide={() => setSection('guide')}
              customCategories={customCategories}
              onAddCustomCategory={handleAddCustomCategory}
              preselectedCategory={builderPreselect.category}
              preselectedTemplateId={builderPreselect.templateId}
              onClearPreselection={() => setBuilderPreselect({})}
            />
          )}

          {/* SECTION 5: COMPTE, SAUVEGARDE & INSTALLATION */}
          {section === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Install & QR */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Installer JurisActe sur vos appareils</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Accédez à vos actes et dossiers directement depuis l’écran d’accueil de votre téléphone ou ordinateur, même hors-ligne.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {isInstalled ? (
                    <div className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Application déjà installée sur cet appareil.</span>
                    </div>
                  ) : isInstallable ? (
                    <button
                      type="button"
                      onClick={install}
                      className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      <span>Installer maintenant</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide(true)}
                      className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-lg text-xs font-medium"
                    >
                      Voir la procédure d’installation mobile
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleUpdateOfflineApp}
                    disabled={isUpdatingOffline}
                    className="border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1e3a8a] px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className={`h-4 w-4 ${isUpdatingOffline ? 'animate-spin' : ''}`} />
                    <span>
                      {isUpdatingOffline
                        ? 'Mise à jour en cours...'
                        : `Mettre à jour la version hors-ligne (${OFFLINE_CACHE_VERSION})`}
                    </span>
                  </button>
                </div>

                {offlineCacheStatus && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px]">
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                        offlineCacheStatus.hasCompiledActs
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{compiledActs.length || 487} actes</span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                        offlineCacheStatus.hasStandardTemplates
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{standardTemplatesCount} modèles</span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                        offlineCacheStatus.hasOhadaTemplates
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{ohadaTemplatesCount} OHADA</span>
                    </div>
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                        offlineCacheStatus.hasAppShell
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Notice & PWA {OFFLINE_CACHE_VERSION}</span>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center gap-5">
                  <div className="p-2 bg-white border border-slate-200 rounded-xl shrink-0 shadow-xs">
                    <QRCodeSVG
                      value={liveUrl}
                      size={148}
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                      level="M"
                      includeMargin={true}
                    />
                  </div>
                  <div className="space-y-2.5 text-xs text-slate-600 flex-1 w-full">
                    <div className="font-semibold text-slate-900 flex items-center justify-between">
                      <span>Lien officiel de l’application</span>
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1e3a8a] hover:underline text-[11px] font-medium"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Ouvrir l’application</span>
                      </a>
                    </div>
                    <p>Scannez ce QR Code avec l’appareil photo de votre smartphone pour ouvrir directement JurisActe.</p>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={liveUrl}
                        onChange={(e) => setCustomLiveUrl(e.target.value)}
                        placeholder={SHARED_APP_URL}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-[#1e3a8a] focus:outline-none focus:border-[#1e3a8a]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(liveUrl);
                          notify('Lien de l’application copié dans le presse-papier.');
                        }}
                        className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                        title="Copier le lien"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>Raccourcis :</span>
                      <button
                        type="button"
                        onClick={() => setCustomLiveUrl(SHARED_APP_URL)}
                        className="text-[#1e3a8a] hover:underline font-mono"
                      >
                        Lien partagé Cloud Run
                      </button>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => setCustomLiveUrl('https://kiyou888-bit.github.io/JurisActe-PWA/')}
                        className="text-[#1e3a8a] hover:underline font-mono"
                      >
                        GitHub Pages
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cloud Sync + Backup & Restore */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Synchronisation JuriAct & Sauvegarde</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Connectez votre compte Google pour synchroniser avec votre base Firebase JuriAct, ou exportez une sauvegarde JSON locale.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {firebaseUser ? (
                    <button
                      type="button"
                      onClick={() => syncFromFirestore(firebaseUser)}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2"
                    >
                      <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>Resynchroniser JuriAct</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Connexion Google (JuriAct)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => mdImportRef.current?.click()}
                    disabled={isImportingMd}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2"
                  >
                    <Upload className="h-4 w-4 text-[#1e3a8a]" />
                    <span>{isImportingMd ? 'Importation...' : 'Importer .md / .zip'}</span>
                  </button>

                  {firebaseUser && customLocalActs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSyncLocalActsToCloud}
                      disabled={isSyncing}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2"
                    >
                      <Cloud className="h-4 w-4" />
                      <span>Envoyer {customLocalActs.length} acte(s) locaux vers JuriAct</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    <span>Exporter JSON</span>
                  </button>

                  <input
                    ref={fileImportRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleImportBackup}
                  />
                  <button
                    type="button"
                    onClick={() => fileImportRef.current?.click()}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Importer JSON</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-500">
                    Accéder au générateur de manifeste / QR Code / Pack ZIP
                  </div>
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    Ouvrir Studio APK2PWA
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 6: NOTICE D'UTILISATION PAS À PAS */}
          {section === 'guide' && (
            <UserGuideSection
              onNavigate={(target) => setSection(target)}
              onOpenWizard={() => {
                if (!selectedAct && displayedActs.length > 0) {
                  setSelectedActId(displayedActs[0].id);
                }
                setIsWizardOpen(true);
              }}
              totalActs={displayedActs.length}
              totalTemplates={localTemplates.length + cloudTemplates.length}
              totalClauses={availableClauses.length}
            />
          )}
        </main>
      </div>

      {/* Real Offline Status Indicator */}
      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Mode hors-ligne actif ({OFFLINE_CACHE_VERSION}) — {compiledActs.length} actes et{' '}
            {localTemplates.length} modèles/formulaires disponibles localement
          </span>
        </div>
      )}

      {/* Action Toast */}
      {toastMsg && (
        <div className="no-print fixed bottom-4 right-4 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* iOS / Manual Install Modal */}
      {showIOSGuide && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Installer JurisActe sur votre appareil</h3>
            <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
              <li>
                <strong>iPhone / iPad (Safari)</strong> : Touchez le bouton <strong>Partager</strong> puis choisissez <strong>Sur l’écran d’accueil</strong>.
              </li>
              <li>
                <strong>Android (Chrome)</strong> : Ouvrez le menu <strong>⋮</strong> en haut à droite puis touchez <strong>Installer l’application</strong>.
              </li>
              <li>
                <strong>Ordinateur (Chrome / Edge)</strong> : Cliquez sur l’icône d’installation dans la barre d’adresse en haut à droite.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full bg-[#1e3a8a] hover:bg-[#172e6e] text-white py-2 rounded-lg text-xs font-semibold"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* New Act from Formulary Titles Modal */}
      {isNewActModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#f8fafc]">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Créer un nouvel acte d’après les formulaires
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Les nouveaux actes reprennent exactement les intitulés des actes des formulaires.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewActModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Catégorie d’actes
                  </label>
                  <select
                    value={newActModalCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setNewActModalCategory(nextCat);
                      const firstInCat = allAvailableTemplates.find((t) => {
                        if (nextCat === 'Toutes') return true;
                        const cat = customCategories.includes(t.category)
                          ? t.category
                          : normalizeCategory(t.category);
                        if (nextCat === 'Sociétés commerciales & GIE (OHADA)') {
                          return (
                            t.id.startsWith('ohada_soc_') ||
                            cat === 'Sociétés commerciales & GIE (OHADA)' ||
                            cat.startsWith('OHADA — ')
                          );
                        }
                        return cat === nextCat;
                      });
                      setNewActSelectedFormId(firstInCat?.id || '');
                    }}
                    className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#1e3a8a]"
                  >
                    <option value="Toutes">Toutes les catégories ({allAvailableTemplates.length})</option>
                    {allCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat} ({formCategoryCounts.get(cat) || 0} form.)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Rechercher un intitulé de formulaire
                  </label>
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={newActModalSearch}
                      onChange={(e) => setNewActModalSearch(e.target.value)}
                      placeholder="Ex. statuts, SARL, assemblée, requête..."
                      className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1e3a8a]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Intitulés disponibles ({newActModalForms.length} formulaire(s))</span>
                  {newActModalForms.length > 80 && (
                    <span>Affichage des 80 premiers — affinez via la recherche</span>
                  )}
                </div>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-64 overflow-y-auto">
                  {newActModalForms.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Aucun formulaire trouvé dans cette catégorie.
                    </div>
                  ) : (
                    newActModalForms.slice(0, 80).map((tpl) => {
                      const active = selectedFormForNewAct?.id === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setNewActSelectedFormId(tpl.id)}
                          className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 ${
                            active ? 'bg-blue-50/90 border-l-4 border-l-[#1e3a8a]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 leading-snug">
                              {tpl.title}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {tpl.referenceCode} · {tpl.category}
                            </div>
                          </div>
                          {active && (
                            <CheckCircle2 className="h-4 w-4 text-[#1e3a8a] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {selectedFormForNewAct && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#1e3a8a]">
                    Intitulé du nouvel acte
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {selectedFormForNewAct.title}
                  </div>
                  <div className="text-xs text-slate-600">
                    Catégorie : {selectedFormForNewAct.category} · Réf. {selectedFormForNewAct.referenceCode}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-[#f8fafc] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNewActModalOpen(false)}
                className="border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 px-3.5 py-2 rounded-lg text-xs font-medium"
              >
                Annuler
              </button>
              {selectedFormForNewAct && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewActModalOpen(false);
                      setBuilderPreselect({
                        category: selectedFormForNewAct.category,
                        templateId: selectedFormForNewAct.id,
                      });
                      setSection('builder');
                    }}
                    className="border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1e3a8a] px-3.5 py-2 rounded-lg text-xs font-semibold"
                  >
                    Remplir le formulaire
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewActModalOpen(false);
                      handleCreateAct(selectedFormForNewAct);
                    }}
                    className="bg-[#1e3a8a] hover:bg-[#172e6e] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Créer l’acte avec cet intitulé</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Step-by-Step Wizard Modal */}
      <StepWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        act={selectedAct || displayedActs[0] || null}
        availableClauses={availableClauses}
        onSave={(newContent, options) => {
          const targetAct = selectedAct || displayedActs[0];
          if (targetAct) {
            handleEditActField(targetAct.id, { content: newContent });
          }
          notify(
            options?.downloadedWord
              ? 'Acte enregistré et téléchargé en Word (.docx) justifié, interligne 1,15.'
              : 'Acte mis à jour via l’assistant pas à pas.'
          );
        }}
      />

      {/* Floating Notice Launcher (Omnipresent on all pages) */}
      {section !== 'guide' && (
        <button
          type="button"
          onClick={() => setSection('guide')}
          className="no-print fixed bottom-6 right-6 z-40 bg-[#1e3a8a] hover:bg-[#152a65] text-white px-4 py-3 rounded-full shadow-2xl flex items-center gap-2.5 border-2 border-white text-xs font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer"
          title="Ouvrir la Notice d’utilisation pas à pas"
        >
          <BookOpen className="h-4 w-4 text-blue-200" />
          <span>Notice d’utilisation</span>
          <span className="bg-amber-400 text-slate-900 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
            ?
          </span>
        </button>
      )}
    </div>
  );
}
