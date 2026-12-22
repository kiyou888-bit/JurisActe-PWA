import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const OHADA_ACT_CATEGORIES = [
  'OHADA — Statuts & Modifications',
  'OHADA — Formalités RCCM & Immatriculation',
  'OHADA — Capital, Apports & Financement',
  'OHADA — Assemblées générales & Décisions',
  'OHADA — Direction, Gérance & Commissariat',
  'OHADA — Cessions, Agréments & Nantissements',
  'OHADA — Transformations & Dissolution',
  'OHADA — Mandats, Fiches & Actes préparatoires',
] as const;

export const JURIACT_CATEGORIES = [
  'Actes préalables',
  'OHADA & Recouvrement',
  'Civil & Statut personnel',
  'Pénal',
  'Administratif & Foncier',
  'Social & Travail',
  'Cassation & Mémoires',
  'Sociétés commerciales & GIE (OHADA)',
  ...OHADA_ACT_CATEGORIES,
  'Contrats & Autre',
] as const;

export type JuriActCategory = (typeof JURIACT_CATEGORIES)[number];
export type FirestoreActStatus = 'draft' | 'review' | 'final';

export interface FirestoreUserProfile {
  uid: string;
  displayName: string;
  firmName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreTemplateField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'number' | 'select';
  section?: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
}

export interface FirestoreTemplateClause {
  key: string;
  title: string;
  body: string;
  defaultEnabled: boolean;
}

export interface FirestoreTemplate {
  id: string;
  ownerId: string;
  title: string;
  category: JuriActCategory;
  referenceCode: string;
  description: string;
  body: string;
  fields: FirestoreTemplateField[];
  optionalClauses: FirestoreTemplateClause[];
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreAct {
  id: string;
  ownerId: string;
  templateId: string;
  templateTitle: string;
  title: string;
  reference: string;
  category: string;
  partySummary: string;
  status: FirestoreActStatus;
  values: Record<string, string>;
  enabledClauses: string[];
  customContent: string;
  isCustomContent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreClause {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function normalizeCategory(cat: string): JuriActCategory {
  if ((JURIACT_CATEGORIES as readonly string[]).includes(cat)) {
    return cat as JuriActCategory;
  }
  return 'Contrats & Autre';
}

export function replacePlaceholderNth(
  source: string,
  placeholder: string,
  replacement: string,
  occurrenceIndex: number | null
): string {
  if (!placeholder || !source.includes(placeholder)) return source;
  if (occurrenceIndex === null) {
    return source.split(placeholder).join(replacement);
  }
  let count = 0;
  let searchFrom = 0;
  while (true) {
    const idx = source.indexOf(placeholder, searchFrom);
    if (idx === -1) return source;
    if (count === occurrenceIndex) {
      return source.slice(0, idx) + replacement + source.slice(idx + placeholder.length);
    }
    count++;
    searchFrom = idx + placeholder.length;
  }
}

export function renderActText(act: FirestoreAct, templates: FirestoreTemplate[]): string {
  if (act.isCustomContent && act.customContent) {
    return act.customContent;
  }
  const tpl = templates.find((t) => t.id === act.templateId);
  if (!tpl) {
    if (act.customContent) return act.customContent;
    const entries = Object.entries(act.values || {});
    if (entries.length === 0) return '';
    return entries.map(([k, v]) => `${k} : ${v}`).join('\n');
  }

  let output = tpl.body;
  const placeholderCounts = new Map<string, number>();
  for (const field of tpl.fields || []) {
    if (field.placeholder && field.placeholder.startsWith('[') && field.placeholder.endsWith(']')) {
      placeholderCounts.set(field.placeholder, (placeholderCounts.get(field.placeholder) || 0) + 1);
    }
  }
  const seenPlaceholderIdx = new Map<string, number>();

  for (const field of tpl.fields || []) {
    const val = (act.values?.[field.key] || '').trim();
    output = output.split(`{{${field.key}}}`).join(val || `[${field.label}]`);
    if (field.placeholder && field.placeholder.startsWith('[') && field.placeholder.endsWith(']')) {
      const idx = seenPlaceholderIdx.get(field.placeholder) || 0;
      seenPlaceholderIdx.set(field.placeholder, idx + 1);
      if (val) {
        const totalForPlaceholder = placeholderCounts.get(field.placeholder) || 1;
        output = replacePlaceholderNth(
          output,
          field.placeholder,
          val,
          totalForPlaceholder > 1 ? idx : null
        );
      }
    }
  }

  for (const [k, v] of Object.entries(act.values || {})) {
    const safeVal = (v || '').trim() || `[${k}]`;
    output = output.split(`{{${k}}}`).join(safeVal);
  }
  output = output.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '[$1]');

  const activeClauses = (tpl.optionalClauses || []).filter((c) =>
    (act.enabledClauses || []).includes(c.key)
  );
  if (activeClauses.length > 0) {
    output +=
      '\n\n' +
      activeClauses
        .map((c) => {
          let clauseBody = c.body;
          for (const [k, v] of Object.entries(act.values || {})) {
            clauseBody = clauseBody.split(`{{${k}}}`).join((v || '').trim() || `[${k}]`);
          }
          return `${c.title}\n${clauseBody}`;
        })
        .join('\n\n');
  }
  return output;
}

export async function ensureUserProfile(user: User): Promise<FirestoreUserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName || user.displayName || '',
        firmName: data.firmName || '',
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }
    const payload = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Praticien').slice(0, 120),
      firmName: 'Cabinet Juridique',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName: payload.displayName,
      firmName: payload.firmName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadJuriActWorkspace(uid: string): Promise<{
  acts: FirestoreAct[];
  templates: FirestoreTemplate[];
  clauses: FirestoreClause[];
}> {
  const actsPath = `users/${uid}/acts`;
  const templatesPath = `users/${uid}/templates`;
  const clausesPath = `users/${uid}/clauses`;

  let acts: FirestoreAct[] = [];
  let templates: FirestoreTemplate[] = [];
  let clauses: FirestoreClause[] = [];

  try {
    const qActs = query(collection(db, 'users', uid, 'acts'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(qActs);
    acts = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          templateId: data.templateId || 'custom',
          templateTitle: data.templateTitle || 'Acte personnalisé',
          title: data.title || 'Sans titre',
          reference: data.reference || d.id,
          category: data.category || 'Contrats & Autre',
          partySummary: data.partySummary || '',
          status: (['draft', 'review', 'final'].includes(data.status) ? data.status : 'draft') as FirestoreActStatus,
          values: (data.values as Record<string, string>) || {},
          enabledClauses: Array.isArray(data.enabledClauses) ? data.enabledClauses : [],
          customContent: data.customContent || '',
          isCustomContent: Boolean(data.isCustomContent),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, actsPath);
  }

  try {
    const qTemplates = query(collection(db, 'users', uid, 'templates'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(qTemplates);
    templates = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title || 'Modèle',
        category: normalizeCategory(data.category),
        referenceCode: data.referenceCode || 'MOD',
        description: data.description || '',
        body: data.body || '',
        fields: Array.isArray(data.fields) ? data.fields : [],
        optionalClauses: Array.isArray(data.optionalClauses) ? data.optionalClauses : [],
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, templatesPath);
  }

  try {
    const qClauses = query(collection(db, 'users', uid, 'clauses'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(qClauses);
    clauses = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title || 'Clause',
        category: data.category || 'Contrats & Autre',
        body: data.body || '',
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, clausesPath);
  }

  return { acts, templates, clauses };
}

export async function createFirestoreAct(
  uid: string,
  input: {
    id?: string;
    templateId?: string;
    templateTitle?: string;
    title: string;
    reference: string;
    category: string;
    partySummary: string;
    status: FirestoreActStatus;
    values?: Record<string, string>;
    enabledClauses?: string[];
    customContent: string;
    isCustomContent?: boolean;
  }
): Promise<FirestoreAct> {
  const actId = input.id || `act_${Date.now()}`;
  const path = `users/${uid}/acts/${actId}`;
  const safeCategory = normalizeCategory(input.category);
  const payload = {
    ownerId: uid,
    templateId: (input.templateId || 'custom').slice(0, 128),
    templateTitle: (input.templateTitle || 'Acte personnalisé').slice(0, 160),
    title: (input.title || 'Nouvel acte').slice(0, 200),
    reference: (input.reference || actId).slice(0, 60),
    category: safeCategory,
    partySummary: (input.partySummary || '').slice(0, 300),
    status: input.status,
    values: input.values || {},
    enabledClauses: (input.enabledClauses || []).slice(0, 20),
    customContent: (input.customContent || '').slice(0, 100000),
    isCustomContent: input.isCustomContent ?? true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'acts', actId), payload);
    const now = new Date().toISOString();
    return {
      ...payload,
      id: actId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreAct(
  uid: string,
  actId: string,
  patch: {
    title: string;
    reference: string;
    category: string;
    partySummary: string;
    status: FirestoreActStatus;
    values: Record<string, string>;
    enabledClauses: string[];
    customContent: string;
    isCustomContent: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/acts/${actId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'acts', actId), {
      title: patch.title.slice(0, 200),
      reference: patch.reference.slice(0, 60),
      category: normalizeCategory(patch.category),
      partySummary: patch.partySummary.slice(0, 300),
      status: patch.status,
      values: patch.values,
      enabledClauses: patch.enabledClauses.slice(0, 20),
      customContent: patch.customContent.slice(0, 100000),
      isCustomContent: patch.isCustomContent,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreAct(uid: string, actId: string): Promise<void> {
  const path = `users/${uid}/acts/${actId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'acts', actId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFirestoreClause(
  uid: string,
  input: { title: string; category: string; body: string }
): Promise<FirestoreClause> {
  const clauseId = `clause_${Date.now()}`;
  const path = `users/${uid}/clauses/${clauseId}`;
  const payload = {
    ownerId: uid,
    title: input.title.slice(0, 160),
    category: normalizeCategory(input.category),
    body: input.body.slice(0, 20000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'clauses', clauseId), payload);
    const now = new Date().toISOString();
    return {
      ...payload,
      id: clauseId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFirestoreClause(uid: string, clauseId: string): Promise<void> {
  const path = `users/${uid}/clauses/${clauseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'clauses', clauseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFirestoreTemplate(
  uid: string,
  input: {
    id?: string;
    title: string;
    category: string;
    referenceCode: string;
    description: string;
    body: string;
    fields: FirestoreTemplateField[];
    optionalClauses: FirestoreTemplateClause[];
  }
): Promise<FirestoreTemplate> {
  const templateId = input.id || `tpl_${Date.now()}`;
  const path = `users/${uid}/templates/${templateId}`;
  const safeCategory = normalizeCategory(input.category);
  const safeFields: FirestoreTemplateField[] = (input.fields || []).slice(0, 60).map((f) => ({
    key: String(f.key || '').slice(0, 64),
    label: String(f.label || f.key || '').slice(0, 120),
    type: f.type || 'text',
    section: f.section ? String(f.section).slice(0, 80) : undefined,
    placeholder: f.placeholder ? String(f.placeholder).slice(0, 160) : undefined,
    required: Boolean(f.required),
    ...(Array.isArray(f.options) && f.options.length > 0 ? { options: f.options.slice(0, 20) } : {}),
  }));
  const safeClauses: FirestoreTemplateClause[] = (input.optionalClauses || []).slice(0, 20).map((c) => ({
    key: String(c.key || '').slice(0, 64),
    title: String(c.title || '').slice(0, 160),
    body: String(c.body || '').slice(0, 10000),
    defaultEnabled: Boolean(c.defaultEnabled),
  }));

  const payload = {
    ownerId: uid,
    title: (input.title || 'Modèle standard').slice(0, 200),
    category: safeCategory,
    referenceCode: (input.referenceCode || 'MOD-STD').slice(0, 32),
    description: (input.description || '').slice(0, 500),
    body: (input.body || '').slice(0, 100000),
    fields: safeFields,
    optionalClauses: safeClauses,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'templates', templateId), payload);
    const now = new Date().toISOString();
    return {
      ...payload,
      id: templateId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFirestoreTemplate(uid: string, templateId: string): Promise<void> {
  const path = `users/${uid}/templates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'templates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
