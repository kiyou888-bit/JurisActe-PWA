import React from 'react';
import JSZip from 'jszip';
import { JURIACT_CATEGORIES, JuriActCategory } from '../services/juriactFirestore';
import { LegalAct } from '../data/legalDefaults';
import {
  expandSacramentalLines,
  isLegalOutlineHeadingLine,
  isSacramentalFormulaLine,
} from './sacramentalFormulas';

export interface ParsedMarkdownAct {
  title: string;
  reference: string;
  category: JuriActCategory;
  client: string;
  content: string;
  sourceFile: string;
  pageRange?: string;
}

const SKIP_ZIP_SEGMENTS = ['meta-inf/', '__macosx/', 'node_modules/', '.git/', 'dist/', 'build/'];
const SKIP_GENERIC_MD = new Set(['readme.md', 'license.md', 'changelog.md', 'contributing.md']);

export function inferCategoryFromText(filenameOrPath: string, content: string): JuriActCategory {
  const hay = `${filenameOrPath}\n${content.slice(0, 1600)}`.toLowerCase();

  if (/(ohada|auscgie|aupsrve|injonction|saisie|recouvrement|sarl|sas|rccm|mise en demeure|commandement|contentieux de l['’]exécution|defenses a execution|défenses à exécution|sursis à exécution)/i.test(hay)) {
    return 'OHADA & Recouvrement';
  }
  if (/(pénal|penal|plainte|procureur|citation directe|garde à vue|libération|correctionnel|instruction|section penale|section pénale)/i.test(hay)) {
    return 'Pénal';
  }
  if (/(administratif|foncier|titre foncier|expropriation|urbanisme|recours gracieux|recours contentieux|domaine|commune|préfet|prefet|chambre administrative|tribunal administratif|excès de pouvoir)/i.test(hay)) {
    return 'Administratif & Foncier';
  }
  if (/(travail|licenciement|social|contrat de travail|cnps|inspecteur du travail|grève|employeur|salarié|section sociale|chambre sociale|délégué régional du travail|delegue regional du travail|tentative de conciliation)/i.test(hay)) {
    return 'Social & Travail';
  }
  if (/(cassation|mémoire|memoire|pourvoi|cour suprême|cour supreme|ccja|requête d['’]appel|requete d['’]appel|appel|conclusions d['’]appel|bordereau)/i.test(hay)) {
    return 'Cassation & Mémoires';
  }
  if (/(préalable|prealable|procuration|attestation|certificat|sommation|constat|notification|requête préalable)/i.test(hay)) {
    return 'Actes préalables';
  }
  if (/(civil|divorce|succession|état civil|etat civil|pension|filiation|mariage|tutelle|héritier|expulsion|bail)/i.test(hay)) {
    return 'Civil & Statut personnel';
  }
  return 'Contrats & Autre';
}

function cleanFileTitle(pathOrName: string): string {
  const base = pathOrName.split('/').pop() || pathOrName;
  return base
    .replace(/\.(md|markdown|txt)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasRawMarkup(raw: string): boolean {
  if (!raw) return false;
  return /(^|\n)\s*#{1,6}\s|(^|\n)\s*>\s|\*\*|<\/?(?:u|sup|sub|b|i|strong|em|br)\b|`[^`\n]+`/im.test(
    raw
  );
}

export function cleanLegalMarkup(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^---\n[\s\S]*?\n---\n*/m, '')
    .replace(/^--\s*page\s+\d+\s*--$/gim, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:u|sup|sub|b|i|strong|em|span|p|div|font)(?:\s+[^>]*)?>/gi, '')
    .split('\n')
    .map((line) => {
      let l = line.replace(/\s+$/, '');
      if (/^\s*[-*_]{3,}\s*$/.test(l)) return '';
      l = l.replace(/^\s*#{1,6}\s*/, '');
      l = l.replace(/^\s*>\s?/, '');
      l = l.replace(/^\s*\*\s+/, '- ');
      l = l.replace(/\*\*([^*]+)\*\*/g, '$1');
      l = l.replace(/__([^_]+)__/g, '$1');
      l = l.replace(/\*([^*\n]+)\*/g, '$1');
      l = l.replace(/`([^`\n]+)`/g, '$1');
      l = l.replace(/\*\*/g, '');
      l = l.replace(/`/g, '');
      return l;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripInlineFormatting(s: string): string {
  return s
    .replace(/^#{1,6}\s*/g, '')
    .replace(/<\/?(?:u|sup|sub|b|i|strong|em)>/gi, '')
    .replace(/\*{1,3}|_{1,2}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { meta: {}, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { meta: {}, body: normalized };
  }
  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trimStart();
  const meta: Record<string, string> = {};
  for (const line of yamlBlock.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && val) meta[key] = val;
  }
  return { meta, body };
}

const STRONG_ACT_TITLE_RE =
  /^(?:M[ÉE]MOIRE\s+(?:AMPLIATIF|EN\s+R[EÉ]PONSE|EN\s+R[EÉ]PLIQUE|EN\s+DUPLIQUE|COMPL[ÉE]MENTAIRE|ADDITIF|D[’']APPELLANT)?|MEMOIRE\b|REQU[EÊ]TE\b|REQUETE\b|ASSIGNATION\b|REASSIGNATION\b|R[EÉ]ASSIGNATION\b|CITATION\s+DIRECTE\b|CONCLUSIONS\b|PLAINTE\b|SOMMATION\b|BORDEREAU\b|BORDERAU\b|RECOURS\s+(?:GRACIEUX|CONTENTIEUX|EN\s+ANNULATION|HI[EÉ]RARCHIQUE)?|PROC[EÈ]S[\s–—-]+VERBAL\b|PROCES[\s–—-]+VERBAL\b|ATTESTATION\b|PROTOCOLE\b|MISE\s+EN\s+DEMEURE\b|COMMANDEMENT\b|EXPLOIT\b|NOTIFICATION\b|SIGNIFICATION\b|D[EÉ]CLARATION\s+D[’']|OPPOSITION\s+[AÀ]\b|CONTRAT\b|CONVENTION\b|STATUTS\b|PROCURATION\b|NOTE\s+(?:DE\s+PLAIDOIRIE|EXPLICATIVE|JURIDIQUE)|OBSERVATIONS\b|D[EÉ]SISTEMENT\b|TRAIT[EÉ]\b|CAHIER\s+DES\s+CHARGES|AVENIR\s+D[’']AUDIENCE|ACTE\s+D[’'])/i;

const COURT_ADDRESSEE_RE =
  /^(?:COUR\s+SUPR[EÊ]ME|COUR\s+D[’']APPEL|TRIBUNAL\s+(?:DE|ADMINISTRATIF)|R[EÉ]PUBLIQUE\s+DU\s+CAMEROUN|REPUBLIQUE\s+DU\s+CAMEROUN|AU\s+NOM\s+DU\s+PEUPLE|[AÀ]\s*MONSIEUR\s+LE|[AÀ]\s*MADAME\s+LA|MONSIEUR\s+LE\s+(?:PREMIER\s+)?PR[EÉ]SIDENT|MONSIEUR\s+LE\s+PROCUREUR|MONSIEUR\s+LE\s+GREFFIER|MONSIEUR\s+LE\s+MINISTRE|MONSIEUR\s+LE\s+PR[EÉ]FET|MONSIEUR\s+LE\s+MAIRE|MONSIEUR\s+LE\s+DIRECTEUR|MONSIEUR\s+L[’']INSPECTEUR|MADAME\s+LE\s+(?:D[EÉ]L[EÉ]GU[EÉ]|PR[EÉ]SIDENT|PROCUREUR)|MADAME\s+LA\s+PR[EÉ]SIDENTE|CHAMBRE\s+(?:JUDICIAIRE|ADMINISTRATIVE|DE\s+CONTROLE)|A\s+L[’']ATTENTION|DESTINATAIRE\s*:)/i;

const DATE_TOP_RE = /^(?:Fait\s+[àa]\s+|Douala,?\s*le\s+|Yaound[eé],?\s*le\s+|Bafoussam,?\s*le\s+)/i;

function isContinuationStart(cleanTop: string[]): boolean {
  if (cleanTop.length === 0) return true;
  const first = cleanTop[0];
  if (!first) return true;
  if (/^[a-zàâäéèêëïîôöùûüç,;:\)\]]/.test(first)) return true;
  if (
    /^(?:Que\b|Qu[’']|Attendu\b|Consid[ée]rant\b|Mais\b|Or\b|Et\b|En ce que\b|Alors\b|D[’']o[ùu]\b|Par ces motifs\b|Sous toutes r[eé]serves\b|Profonds? respects?\b|En cons[eé]quence\b|Au fond\b|En la forme\b|Subsidiairement\b|Sur le\b|Sur la\b|Sur les\b|Sur l[’']|Discussion\b|Faits et proc[eé]dure\b|Rappel des faits\b|Donne assignation\b|[IVX]+\s*[-–.)]\s|[A-Z]\s*[-–.)]\s|\d+\s*[-–.)]\s|[a-z]\)\s|-\s)/i.test(
      first
    )
  ) {
    return true;
  }
  return false;
}

function looksLikeNewActStart(pageLines: string[]): boolean {
  const cleanTop = pageLines.slice(0, 14).map(stripInlineFormatting).filter(Boolean);
  if (isContinuationStart(cleanTop)) return false;

  const firstLine = cleanTop[0] || '';
  const isDateTop = DATE_TOP_RE.test(firstLine);

  const hasCabinetTop = cleanTop
    .slice(0, 3)
    .some((l) => /^(?:CABINET\s+(?:D[’']AVOCATS|MA[IÎ]TRE|ME\s)|ETUDE\s+DE\s+MA[IÎ]TRE|SCP\s)/i.test(l));
  if (hasCabinetTop) return true;

  const hasCourtTop = cleanTop.slice(0, 8).some((l) => COURT_ADDRESSEE_RE.test(l));
  const hasActTitleTop = cleanTop
    .slice(0, 12)
    .some(
      (l) =>
        STRONG_ACT_TITLE_RE.test(l) ||
        /^Objet\s*:\s*(?:Requête|Recours|Plainte|Mise en demeure|Demande|Assignation|Sommation)/i.test(l) ||
        /^INVENTAIRE DES PIECES/i.test(l)
    );
  const hasAffaireHeader = /^AFF(?:AIRE)?\s*[:.]/i.test(firstLine);
  const hasLegalOpener = cleanTop
    .slice(1, 10)
    .some((l) =>
      /^(?:L[’']AN\s+(?:DEUX\s+MIL|20\d\d)|A\s+LA\s+REQU[EÊ]TE\s+DE\b|ET\s+LE\b|PAR\s+DEVANT\b|ENTRE\s+LES\s+SOUSSIGN[EÉ]S|PLAISE\s+[ÀA]|AFF(?:AIRE)?\s*[:.]|POUR\s*[:.]|CONTRE\s*[:.]|C\/|A\s+L[’']HONNEUR|VIENT\s+RESPECTUEUSEMENT|INVENTAIRE\s+DES\s+PIECES)/i.test(
        l
      )
    );

  if (isDateTop) {
    return cleanTop.slice(1, 6).some((l) => COURT_ADDRESSEE_RE.test(l) || STRONG_ACT_TITLE_RE.test(l));
  }

  if (STRONG_ACT_TITLE_RE.test(firstLine) && (hasCourtTop || hasLegalOpener || cleanTop.length <= 8)) {
    return true;
  }

  if (hasAffaireHeader && (hasCourtTop || hasActTitleTop)) {
    return true;
  }

  if (COURT_ADDRESSEE_RE.test(firstLine) && (hasCourtTop || hasActTitleTop || hasLegalOpener)) {
    return true;
  }

  return false;
}

function cleanPartyName(raw: string): string {
  return raw
    .replace(/[\.…\u2026_]{2,}.*$/, '')
    .replace(/\bMe\s+[A-ZÀ-Ÿ].*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPartiesAndRef(cleanLines: string[], fallbackPrefix: string, idx: number): {
  actHeading: string;
  parties: string;
  reference: string;
} {
  const headerLines = cleanLines.slice(0, 32);

  // 1. Act heading (joining up to 2 continuation lines if wrapped)
  let actHeading = '';
  for (let i = 0; i < Math.min(headerLines.length, 24); i++) {
    const l = headerLines[i];
    if (STRONG_ACT_TITLE_RE.test(l)) {
      const parts = [l];
      if (
        i + 1 < headerLines.length &&
        headerLines[i + 1].length > 2 &&
        headerLines[i + 1].length < 80 &&
        !/^(?:POUR|CONTRE|AFF|L[’']AN|A\s+MONSIEUR|AMONSIEUR|A\s+MADAME|MONSIEUR|MADAME|PLAISE|EN\s+LA\s+FORME|C\/)/i.test(
          headerLines[i + 1]
        ) &&
        /^[A-ZÀ-Ÿ0-9(«"]/.test(headerLines[i + 1]) &&
        !/^N°\s*\d/i.test(headerLines[i + 1])
      ) {
        if (
          /(?:AUX\s+FINS\s+DE|D[’']UNE|CONTRE|EN|AVEC|SUR|DU|DE|DES|A)\s*$/i.test(l) ||
          /^(?:PROVISOIRE|PREALABLE|PRÉALABLE|D[’']EXECUTION|D['’]EXÉCUTION|AVEC\s+ASSIGNATION|ASSIGNATION|L[’']EXECUTION|L['’]EXÉCUTION|PAYER|MAINLEVEE|SURSIS)/i.test(
            headerLines[i + 1]
          )
        ) {
          parts.push(headerLines[i + 1]);
        }
      }
      actHeading = parts.join(' ').replace(/\s+/g, ' ').trim();
      break;
    }
    const objMatch = l.match(/^Objet\s*:\s*(.+)$/i);
    if (objMatch && objMatch[1]) {
      actHeading = objMatch[1].trim();
      break;
    }
  }

  if (!actHeading) {
    const destLine = headerLines.find((l) => /^DESTINATAIRE\s*:/i.test(l));
    if (destLine) {
      actHeading = 'Bordereau de transmission';
    } else {
      const courtLine = headerLines.find((l) => COURT_ADDRESSEE_RE.test(l));
      actHeading = courtLine || headerLines[0] || 'Acte juridique';
    }
  }

  // 2. Parties
  let pour = '';
  let contre = '';
  let affaire = '';
  for (let i = 0; i < headerLines.length; i++) {
    const l = headerLines[i];
    const pourM = l.match(/^POUR\s*[:.]\s*(.+)$/i);
    if (pourM && !pour) {
      pour = cleanPartyName(pourM[1]);
    }
    const contreM = l.match(/^CONTRE\s*[:.]\s*(.+)$/i);
    if (contreM && !contre) {
      contre = cleanPartyName(contreM[1]);
    }
    const affM = l.match(/^AFF(?:AIRE)?\s*[:.]\s*(.+)$/i);
    if (affM && !affaire) {
      affaire = cleanPartyName(affM[1]);
      if (!/c\//i.test(affaire) && i + 1 < headerLines.length && /^C\/\s*/i.test(headerLines[i + 1])) {
        affaire = `${affaire} c/ ${cleanPartyName(headerLines[i + 1].replace(/^C\/\s*/i, ''))}`;
      }
    }
    if (!pour) {
      const reqM = l.match(/^A\s+la\s+requ[eê]te\s+de\s*[:.]?\s*(.+)$/i);
      if (reqM) pour = cleanPartyName(reqM[1]).slice(0, 90);
    }
  }

  let parties = '';
  if (pour && contre) {
    parties = `${pour} c/ ${contre}`;
  } else if (affaire) {
    parties = affaire;
  } else if (pour) {
    parties = pour;
  } else {
    parties = 'Parties à renseigner';
  }
  parties = parties.slice(0, 220);

  // 3. Reference
  let reference = '';
  const joinedHeader = headerLines.slice(0, 20).join('\n');
  const refMatch = joinedHeader.match(
    /(?:POURVOI|DOSSIER|RECOURS|ORDONNANCE|ARRET|ARRÊT|JUGEMENT)[ \t]*N°[ \t]*([A-Z0-9][A-Z0-9./-]{1,28})/i
  );
  if (refMatch && refMatch[1] && /\d/.test(refMatch[1])) {
    reference = refMatch[1].replace(/[.,;]+$/, '');
  } else {
    reference = `${fallbackPrefix}-${String(idx + 1).padStart(3, '0')}`;
  }

  return {
    actHeading: actHeading.slice(0, 140),
    parties,
    reference: reference.slice(0, 60),
  };
}

export function parseMarkdownToAct(filename: string, rawText: string, indexOffset = 0): ParsedMarkdownAct {
  const { meta, body } = parseFrontmatter(rawText);
  const trimmedBody = body.trim();

  const headingMatch = trimmedBody.match(/^#{1,2}\s+(.+)$/m);
  const title = (
    meta.title ||
    meta.titre ||
    (headingMatch ? headingMatch[1].replace(/\*\*|__/g, '').trim() : '') ||
    cleanFileTitle(filename) ||
    'Acte importé'
  ).slice(0, 200);

  const explicitCategory = meta.category || meta.categorie || meta.catégorie;
  const matchedExplicit = explicitCategory
    ? (JURIACT_CATEGORIES as readonly string[]).find(
        (c) => c.toLowerCase() === explicitCategory.toLowerCase()
      )
    : undefined;

  const category: JuriActCategory =
    (matchedExplicit as JuriActCategory | undefined) || inferCategoryFromText(filename, trimmedBody);

  const client = (meta.client || meta.parties || meta.partysummary || 'Parties à renseigner').slice(0, 300);

  const rawRef = meta.reference || meta.ref || `MD-${String(indexOffset + 1).padStart(3, '0')}`;
  const reference = rawRef.slice(0, 60);

  return {
    title,
    reference,
    category,
    client,
    content: trimmedBody || rawText.trim(),
    sourceFile: filename,
  };
}

export function splitCompiledMarkdownIntoActs(
  filename: string,
  rawText: string,
  indexOffset = 0
): ParsedMarkdownAct[] {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const hasPageMarkers = /^--\s*page\s+\d+\s*--$/im.test(normalized);
  if (!hasPageMarkers) {
    return [parseMarkdownToAct(filename, normalized, indexOffset)];
  }

  const pages = normalized
    .split(/\n?^--\s*page\s+\d+\s*--$\n?/im)
    .map((s) => s.trim())
    .filter(Boolean);

  if (pages.length <= 1) {
    return [parseMarkdownToAct(filename, normalized, indexOffset)];
  }

  const groups: Array<{ startPage: number; endPage: number; pages: string[] }> = [];
  let current: { startPage: number; endPage: number; pages: string[] } | null = null;

  for (let i = 0; i < pages.length; i++) {
    const pageLines = pages[i]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (i === 0 || looksLikeNewActStart(pageLines)) {
      if (current) groups.push(current);
      current = { startPage: i + 1, endPage: i + 1, pages: [pages[i]] };
    } else if (current) {
      current.endPage = i + 1;
      current.pages.push(pages[i]);
    }
  }
  if (current) groups.push(current);

  if (groups.length <= 1) {
    return [parseMarkdownToAct(filename, normalized.replace(/\n+--\s*page\s+\d+\s*--\n+/gi, '\n\n'), indexOffset)];
  }

  const compMatch = filename.match(/compil[^0-9]*(\d+)/i);
  const fallbackPrefix = compMatch ? `C${compMatch[1]}` : 'MD';

  return groups.map((grp, idx) => {
    const content = grp.pages.join('\n\n').trim();
    const cleanLines = content
      .split('\n')
      .map(stripInlineFormatting)
      .filter(Boolean);

    const { actHeading, parties, reference } = extractPartiesAndRef(
      cleanLines,
      fallbackPrefix,
      indexOffset + idx
    );

    const partySuffix =
      parties && parties !== 'Parties à renseigner'
        ? ` — ${parties.slice(0, 75)}`
        : '';
    const title = `${actHeading}${partySuffix}`.slice(0, 200);
    const pageRange = grp.startPage === grp.endPage ? `p. ${grp.startPage}` : `p. ${grp.startPage}–${grp.endPage}`;

    return {
      title,
      reference,
      category: inferCategoryFromText(`${filename} ${actHeading}`, content),
      client: parties,
      content,
      sourceFile: filename,
      pageRange,
    };
  });
}

export async function extractMarkdownActsFromFiles(fileList: FileList | File[]): Promise<{
  parsed: ParsedMarkdownAct[];
  skippedFiles: number;
}> {
  const files = Array.from(fileList);
  const parsed: ParsedMarkdownAct[] = [];
  let skippedFiles = 0;

  for (const file of files) {
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.zip') || lowerName.endsWith('.apk')) {
      try {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        const entries = Object.values(zip.files).filter((entry) => !entry.dir);

        for (const entry of entries) {
          const entryLower = entry.name.toLowerCase();
          const baseName = entryLower.split('/').pop() || '';
          const isSkippedPath = SKIP_ZIP_SEGMENTS.some((seg) => entryLower.includes(seg));
          const isTextDoc =
            entryLower.endsWith('.md') ||
            entryLower.endsWith('.markdown') ||
            entryLower.endsWith('.txt');

          if (isSkippedPath || !isTextDoc || SKIP_GENERIC_MD.has(baseName)) {
            continue;
          }

          const text = await entry.async('string');
          if (!text.trim()) continue;
          parsed.push(...splitCompiledMarkdownIntoActs(entry.name, text, parsed.length));
        }
      } catch {
        skippedFiles += 1;
      }
      continue;
    }

    if (
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.markdown') ||
      lowerName.endsWith('.txt')
    ) {
      try {
        const text = await file.text();
        if (text.trim()) {
          parsed.push(...splitCompiledMarkdownIntoActs(file.name, text, parsed.length));
        } else {
          skippedFiles += 1;
        }
      } catch {
        skippedFiles += 1;
      }
      continue;
    }

    skippedFiles += 1;
  }

  return { parsed, skippedFiles };
}

export function parsedActToLocalAct(item: ParsedMarkdownAct, index: number, todayIso: string): LegalAct {
  return {
    id: `md-${Date.now()}-${index}`,
    reference: item.reference,
    title: item.title,
    category: item.category,
    client: item.client,
    caseRef: item.pageRange ? `${cleanFileTitle(item.sourceFile)} · ${item.pageRange}` : 'Import Markdown',
    status: 'Brouillon',
    updatedAt: todayIso,
    content: cleanLegalMarkup(item.content),
  };
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const cleanedHtml = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:sup|sub|b|i|strong|em|span|p|div|font)(?:\s+[^>]*)?>/gi, '');

  const tokens = cleanedHtml.split(
    /(<u>[^<]+<\/u>|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\{\{[^}]+\}\}|\[[A-Za-zÀ-ÿ][^\]\n]{0,110}\](?!\())/gi
  );
  return tokens.map((token, i) => {
    if (/^<u>/i.test(token) && /<\/u>$/i.test(token)) {
      return (
        <span key={i} className="underline">
          {token.slice(3, -4)}
        </span>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={i} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code key={i} className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
          {token.slice(1, -1)}
        </code>
      );
    }
    if (
      (token.startsWith('{{') && token.endsWith('}}')) ||
      (token.startsWith('[') && token.endsWith(']'))
    ) {
      return (
        <span key={i} className="font-mono text-xs bg-blue-50 text-[#1e3a8a] px-1 py-0.5 rounded">
          {token}
        </span>
      );
    }
    const cleanText = token.replace(/<\/?u>/gi, '').replace(/\*\*/g, '');
    return <React.Fragment key={i}>{cleanText}</React.Fragment>;
  });
}

export function MarkdownActPreview({ content }: { content: string }) {
  const lines = expandSacramentalLines(content.replace(/\r\n/g, '\n').split('\n'));
  const elements: React.ReactNode[] = [];
  let listBuffer: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listBuffer) return;
    if (listBuffer.ordered) {
      elements.push(
        <ol key={`${keyPrefix}-ol`} className="list-decimal list-inside space-y-1 text-sm text-slate-800 pl-2">
          {listBuffer.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={`${keyPrefix}-ul`} className="list-disc list-inside space-y-1 text-sm text-slate-800 pl-2">
          {listBuffer.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
    }
    listBuffer = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(`line-${idx}`);
      return;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushList(`line-${idx}`);
      elements.push(<hr key={`hr-${idx}`} className="border-slate-200 my-3" />);
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushList(`line-${idx}`);
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const outlineLevel = isLegalOutlineHeadingLine(text);
      const isCentered = isSacramentalFormulaLine(text) || outlineLevel !== null;
      const centeredCls = isCentered
        ? ` text-center${outlineLevel ? ' underline underline-offset-4' : ''}`
        : '';
      if (level === 1) {
        elements.push(
          <h1 key={`h1-${idx}`} className={`text-lg font-bold text-slate-900 pt-1 pb-2${centeredCls}`}>
            {renderInlineMarkdown(text)}
          </h1>
        );
      } else if (level === 2) {
        elements.push(
          <h2 key={`h2-${idx}`} className={`text-base font-bold text-[#1e3a8a] pt-3 pb-1 border-b border-slate-100${centeredCls}`}>
            {renderInlineMarkdown(text)}
          </h2>
        );
      } else {
        elements.push(
          <h3 key={`h3-${idx}`} className={`text-sm font-bold text-slate-900 pt-2${centeredCls}`}>
            {renderInlineMarkdown(text)}
          </h3>
        );
      }
      return;
    }

    if (trimmed.startsWith('> ')) {
      flushList(`line-${idx}`);
      elements.push(
        <blockquote
          key={`bq-${idx}`}
          className="pl-3.5 py-1 text-sm italic text-slate-700 bg-slate-50 rounded-r-lg"
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </blockquote>
      );
      return;
    }

    // Clean plain-text legal structural headings & metadata lines
    if (
      idx === 0 &&
      /^\d+\.\s+\S/.test(trimmed) &&
      trimmed.length <= 220
    ) {
      flushList(`line-${idx}`);
      elements.push(
        <h1 key={`clean-h1-${idx}`} className="text-lg font-bold text-slate-900 pt-1 pb-2">
          {renderInlineMarkdown(trimmed)}
        </h1>
      );
      return;
    }

    if (/^(Forme sociale|Phase|Référence)\s*:/i.test(trimmed)) {
      flushList(`line-${idx}`);
      elements.push(
        <div
          key={`meta-${idx}`}
          className="pl-3.5 py-1 text-xs font-medium text-slate-600 bg-slate-100/70 border-l-2 border-[#1e3a8a]/50 rounded-r"
        >
          {renderInlineMarkdown(trimmed)}
        </div>
      );
      return;
    }

    if (isSacramentalFormulaLine(trimmed)) {
      flushList(`line-${idx}`);
      elements.push(
        <p
          key={`sacramental-${idx}`}
          className="text-sm sm:text-base font-bold text-slate-900 text-center tracking-wide py-1.5"
        >
          {renderInlineMarkdown(trimmed)}
        </p>
      );
      return;
    }

    const outlineLevel = isLegalOutlineHeadingLine(trimmed);
    if (outlineLevel) {
      flushList(`line-${idx}`);
      elements.push(
        <p
          key={`outline-${idx}`}
          className={`${outlineLevel === 'roman' ? 'text-base pt-3' : 'text-sm pt-2'} font-bold text-slate-900 text-center underline underline-offset-4 pb-1`}
        >
          {renderInlineMarkdown(trimmed)}
        </p>
      );
      return;
    }

    if (
      /^(ATTENDU QUE|CONSID[ÉE]RANT QUE)\b/i.test(trimmed) &&
      trimmed.length <= 100
    ) {
      flushList(`line-${idx}`);
      elements.push(
        <h2 key={`legal-h2-${idx}`} className="text-base font-bold text-[#1e3a8a] pt-3 pb-1 border-b border-slate-100">
          {renderInlineMarkdown(trimmed)}
        </h2>
      );
      return;
    }

    const ulMatch = trimmed.match(/^[-*+•]\s+(.+)$/);
    if (ulMatch) {
      if (!listBuffer || listBuffer.ordered) {
        flushList(`line-${idx}`);
        listBuffer = { ordered: false, items: [] };
      }
      listBuffer.items.push(ulMatch[1]);
      return;
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (!listBuffer || !listBuffer.ordered) {
        flushList(`line-${idx}`);
        listBuffer = { ordered: true, items: [] };
      }
      listBuffer.items.push(olMatch[1]);
      return;
    }

    flushList(`line-${idx}`);
    elements.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  flushList('end');

  return <div className="space-y-2.5">{elements}</div>;
}
