import React from 'react';
import JSZip from 'jszip';
import { JURIACT_CATEGORIES, JuriActCategory } from '../services/juriactFirestore';
import { LegalAct } from '../data/legalDefaults';

export interface ParsedMarkdownAct {
  title: string;
  reference: string;
  category: JuriActCategory;
  client: string;
  content: string;
  sourceFile: string;
}

const SKIP_ZIP_SEGMENTS = ['meta-inf/', '__macosx/', 'node_modules/', '.git/', 'dist/', 'build/'];
const SKIP_GENERIC_MD = new Set(['readme.md', 'license.md', 'changelog.md', 'contributing.md']);

export function inferCategoryFromText(filenameOrPath: string, content: string): JuriActCategory {
  const hay = `${filenameOrPath}\n${content.slice(0, 1200)}`.toLowerCase();

  if (/(ohada|auscgie|aupsrve|injonction|saisie|recouvrement|sarl|sas|rccm|mise en demeure)/i.test(hay)) {
    return 'OHADA & Recouvrement';
  }
  if (/(pénal|penal|plainte|procureur|citation directe|garde à vue|libération|correctionnel|instruction)/i.test(hay)) {
    return 'Pénal';
  }
  if (/(administratif|foncier|titre foncier|expropriation|urbanisme|recours gracieux|domaine|commune|préfet)/i.test(hay)) {
    return 'Administratif & Foncier';
  }
  if (/(travail|licenciement|social|contrat de travail|cnps|inspecteur du travail|grève|employeur|salarié)/i.test(hay)) {
    return 'Social & Travail';
  }
  if (/(cassation|mémoire|memoire|pourvoi|cour suprême|cour supreme|ccja|appel|conclusions d'appel)/i.test(hay)) {
    return 'Cassation & Mémoires';
  }
  if (/(préalable|prealable|procuration|attestation|certificat|sommmation|constat|notification|requête préalable)/i.test(hay)) {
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

export function parseMarkdownToAct(filename: string, rawText: string, indexOffset = 0): ParsedMarkdownAct {
  const { meta, body } = parseFrontmatter(rawText);
  const trimmedBody = body.trim();

  // Find first Markdown H1 or H2 as fallback title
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
          parsed.push(parseMarkdownToAct(entry.name, text, parsed.length));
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
          parsed.push(parseMarkdownToAct(file.name, text, parsed.length));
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
    caseRef: 'Import Markdown',
    status: 'Brouillon',
    updatedAt: todayIso,
    content: item.content,
  };
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\{\{[^}]+\}\})/g);
  return tokens.map((token, i) => {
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
    if (token.startsWith('{{') && token.endsWith('}}')) {
      return (
        <span key={i} className="font-mono text-xs bg-blue-50 text-[#1e3a8a] px-1 py-0.5 rounded">
          {token}
        </span>
      );
    }
    return <React.Fragment key={i}>{token}</React.Fragment>;
  });
}

export function MarkdownActPreview({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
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

    if (trimmed.startsWith('### ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h3 key={`h3-${idx}`} className="text-sm font-bold text-slate-900 pt-2">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h2 key={`h2-${idx}`} className="text-base font-bold text-[#1e3a8a] pt-3 pb-1 border-b border-slate-100">
          {renderInlineMarkdown(trimmed.slice(3))}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h1 key={`h1-${idx}`} className="text-lg font-bold text-slate-900 pt-1 pb-2">
          {renderInlineMarkdown(trimmed.slice(2))}
        </h1>
      );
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

    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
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
