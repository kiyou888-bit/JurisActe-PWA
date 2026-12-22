import JSZip from 'jszip';
import {
  expandSacramentalLines,
  isLegalOutlineHeadingLine,
  isOpeningOrTransitionSacramentalFormula,
  isSacramentalFormulaLine,
} from './sacramentalFormulas';

export interface WordExportOptions {
  title: string;
  content: string;
  reference?: string;
  category?: string;
  client?: string;
  filename?: string;
  /** Line spacing multiplier (default: 1.15 -> OOXML 276 twips auto) */
  lineSpacing?: number;
}

const DEFAULT_FONT = 'Times New Roman';
const BODY_FONT_SIZE_HALF_PT = 24; // 12pt
const H1_FONT_SIZE_HALF_PT = 28; // 14pt
const H2_FONT_SIZE_HALF_PT = 26; // 13pt
const H3_FONT_SIZE_HALF_PT = 24; // 12pt

/** Strip XML 1.0 illegal control characters and escape XML entities */
function escapeXml(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugifyWordFilename(value: string): string {
  const clean = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return clean || 'acte-juridique';
}

interface TextRunOptions {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  sizeHalfPt?: number;
  colorHex?: string;
  font?: string;
}

function buildTextRun(text: string, opts: TextRunOptions = {}): string {
  if (!text) return '';
  const size = opts.sizeHalfPt ?? BODY_FONT_SIZE_HALF_PT;
  const font = opts.font ?? DEFAULT_FONT;
  const rPrParts: string[] = [
    `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>`,
    `<w:sz w:val="${size}"/>`,
    `<w:szCs w:val="${size}"/>`,
  ];
  if (opts.bold) {
    rPrParts.push('<w:b/>', '<w:bCs/>');
  }
  if (opts.italic) {
    rPrParts.push('<w:i/>', '<w:iCs/>');
  }
  if (opts.underline) {
    rPrParts.push('<w:u w:val="single"/>');
  }
  if (opts.colorHex) {
    rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
  }

  const preserve = /^\s|\s$|\s{2,}/.test(text);
  const spaceAttr = preserve ? ' xml:space="preserve"' : '';
  return `<w:r><w:rPr>${rPrParts.join('')}</w:rPr><w:t${spaceAttr}>${escapeXml(text)}</w:t></w:r>`;
}

/**
 * Splits a plain text segment so bracketed placeholders like [Nom du Demandeur]
 * are subtly tinted in navy blue for easy verification before court filing.
 */
function buildBracketAwareRuns(text: string, baseOpts: TextRunOptions): string {
  const parts = text.split(/(\[[^\]\n]{1,120}\])/g);
  return parts
    .map((part) => {
      if (!part) return '';
      const isPlaceholder = /^\[[^\]\n]{1,120}\]$/.test(part);
      if (isPlaceholder) {
        return buildTextRun(part, {
          ...baseOpts,
          colorHex: baseOpts.colorHex ?? '1E3A8A',
          bold: baseOpts.bold ?? true,
        });
      }
      return buildTextRun(part, baseOpts);
    })
    .join('');
}

/**
 * Parses simple inline Markdown (**bold**, __bold__, *italic*, _italic_, `code`)
 * into OOXML <w:r> elements.
 */
function parseInlineMarkdown(rawLine: string, baseOpts: TextRunOptions = {}): string {
  const line = rawLine
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:sup|sub|b|i|strong|em|span|p|div|font)(?:\s+[^>]*)?>/gi, '');
  const pattern = /(<u>[^<]+<\/u>|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|`[^`\n]+`)/gi;
  const segments: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push(
        buildBracketAwareRuns(
          line.slice(lastIndex, match.index).replace(/<\/?u>/gi, '').replace(/\*\*/g, ''),
          baseOpts
        )
      );
    }
    const token = match[0];
    if (/^<u>/i.test(token) && /<\/u>$/i.test(token)) {
      segments.push(
        buildBracketAwareRuns(token.slice(3, -4), {
          ...baseOpts,
          underline: true,
        })
      );
    } else if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      segments.push(
        buildBracketAwareRuns(token.slice(2, -2), {
          ...baseOpts,
          bold: true,
        })
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push(
        buildBracketAwareRuns(token.slice(1, -1), {
          ...baseOpts,
          italic: true,
        })
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push(
        buildTextRun(token.slice(1, -1), {
          ...baseOpts,
          font: 'Courier New',
          sizeHalfPt: Math.max(18, (baseOpts.sizeHalfPt ?? BODY_FONT_SIZE_HALF_PT) - 2),
          colorHex: '1E3A8A',
        })
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push(
      buildBracketAwareRuns(
        line.slice(lastIndex).replace(/<\/?u>/gi, '').replace(/\*\*/g, ''),
        baseOpts
      )
    );
  }

  return segments.join('');
}

interface ParagraphOptions {
  lineTwips: number;
  alignment?: 'both' | 'center';
  spaceBefore?: number;
  spaceAfter?: number;
  leftIndent?: number;
  hangingIndent?: number;
  keepNext?: boolean;
  bottomBorder?: boolean;
  leftBorder?: boolean;
}

/**
 * Generates an OOXML paragraph (justified by default, or centered for sacramental formulas/titles)
 * with exact line spacing (default 1.15 = 276 twips auto).
 */
function buildParagraph(runsXml: string, opts: ParagraphOptions): string {
  const jc = opts.alignment === 'center' ? 'center' : 'both';
  const pPrParts: string[] = [
    `<w:jc w:val="${jc}"/>`,
    `<w:spacing w:before="${opts.spaceBefore ?? 0}" w:after="${opts.spaceAfter ?? 120}" w:line="${opts.lineTwips}" w:lineRule="auto"/>`,
  ];

  if (opts.leftIndent || opts.hangingIndent) {
    const leftAttr = opts.leftIndent ? ` w:left="${opts.leftIndent}"` : '';
    const hangingAttr = opts.hangingIndent ? ` w:hanging="${opts.hangingIndent}"` : '';
    pPrParts.push(`<w:ind${leftAttr}${hangingAttr}/>`);
  }

  if (opts.keepNext) {
    pPrParts.push('<w:keepNext/>');
  }

  if (opts.bottomBorder || opts.leftBorder) {
    const borders: string[] = [];
    if (opts.bottomBorder) {
      borders.push('<w:bottom w:val="single" w:sz="6" w:space="6" w:color="CBD5E1"/>');
    }
    if (opts.leftBorder) {
      borders.push('<w:left w:val="single" w:sz="12" w:space="8" w:color="1E3A8A"/>');
    }
    pPrParts.push(`<w:pBdr>${borders.join('')}</w:pBdr>`);
  }

  return `<w:p><w:pPr>${pPrParts.join('')}</w:pPr>${runsXml}</w:p>`;
}

/** Strip YAML frontmatter (--- ... ---) if present at start of markdown content */
function stripFrontmatter(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (normalized.startsWith('---\n')) {
    const endIdx = normalized.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      return normalized.slice(endIdx + 5).trim();
    }
  }
  return normalized;
}

function buildDocumentBodyXml(content: string, lineTwips: number): string {
  const clean = stripFrontmatter(content);
  const lines = expandSacramentalLines(clean.split('\n'));
  const paragraphs: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      // Skip consecutive empty lines to avoid bloated whitespace while preserving section rhythm
      if (i > 0 && lines[i - 1].trim() !== '') {
        paragraphs.push(
          buildParagraph('', {
            lineTwips,
            spaceBefore: 0,
            spaceAfter: 60,
          })
        );
      }
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      paragraphs.push(
        buildParagraph('', {
          lineTwips,
          spaceBefore: 80,
          spaceAfter: 120,
          bottomBorder: true,
        })
      );
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const size =
        level === 1
          ? H1_FONT_SIZE_HALF_PT
          : level === 2
            ? H2_FONT_SIZE_HALF_PT
            : H3_FONT_SIZE_HALF_PT;
      const isSacramental = isSacramentalFormulaLine(headingText);
      const outlineLevel = isLegalOutlineHeadingLine(headingText);
      const shouldCenter = isSacramental || outlineLevel !== null;
      const runs = parseInlineMarkdown(headingText, {
        bold: true,
        underline: outlineLevel !== null,
        sizeHalfPt: size,
        colorHex: level === 1 || shouldCenter ? '0F172A' : '1E3A8A',
      });
      paragraphs.push(
        buildParagraph(runs, {
          lineTwips,
          alignment: shouldCenter ? 'center' : 'both',
          spaceBefore: level === 1 ? 240 : 180,
          spaceAfter: 100,
          keepNext: isSacramental ? isOpeningOrTransitionSacramentalFormula(headingText) : true,
        })
      );
      continue;
    }

    // Blockquote
    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      const runs = parseInlineMarkdown(quoteMatch[1], {
        italic: true,
        colorHex: '334155',
      });
      paragraphs.push(
        buildParagraph(runs, {
          lineTwips,
          leftIndent: 567, // ~1 cm
          spaceBefore: 40,
          spaceAfter: 80,
          leftBorder: true,
        })
      );
      continue;
    }

    // Unordered list item
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      const bulletRun = `${buildTextRun('•', { bold: true })}<w:r><w:tab/></w:r>`;
      const textRuns = parseInlineMarkdown(bulletMatch[1]);
      paragraphs.push(
        buildParagraph(bulletRun + textRuns, {
          lineTwips,
          leftIndent: 567,
          hangingIndent: 283,
          spaceBefore: 20,
          spaceAfter: 60,
        })
      );
      continue;
    }

    // Ordered list item
    const numMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
    if (numMatch) {
      const numRun = buildTextRun(`${numMatch[1]} `, { bold: true });
      const textRuns = parseInlineMarkdown(numMatch[2]);
      paragraphs.push(
        buildParagraph(numRun + textRuns, {
          lineTwips,
          leftIndent: 567,
          hangingIndent: 283,
          spaceBefore: 20,
          spaceAfter: 60,
        })
      );
      continue;
    }

    // Formules sacramentelles et intitulés solennels : centrage obligatoire
    if (isSacramentalFormulaLine(trimmed)) {
      const runs = parseInlineMarkdown(trimmed, {
        bold: true,
        colorHex: '0F172A',
      });
      paragraphs.push(
        buildParagraph(runs, {
          lineTwips,
          alignment: 'center',
          spaceBefore: 160,
          spaceAfter: 100,
          keepNext: isOpeningOrTransitionSacramentalFormula(trimmed),
        })
      );
      continue;
    }

    // Grandes divisions (I, II, III...) et subdivisions (A, B, C...) de rigueur : centrées, gras, soulignées
    const outlineLevel = isLegalOutlineHeadingLine(trimmed);
    if (outlineLevel) {
      const runs = parseInlineMarkdown(trimmed, {
        bold: true,
        underline: true,
        sizeHalfPt: outlineLevel === 'roman' ? H2_FONT_SIZE_HALF_PT : BODY_FONT_SIZE_HALF_PT,
        colorHex: '0F172A',
      });
      paragraphs.push(
        buildParagraph(runs, {
          lineTwips,
          alignment: 'center',
          spaceBefore: outlineLevel === 'roman' ? 200 : 140,
          spaceAfter: 90,
          keepNext: true,
        })
      );
      continue;
    }

    // Autres mots-clés structurels (ATTENDU QUE, SUR LA DISCUSSION, etc.)
    const isStructuralKeyword =
      /^(ATTENDU QUE|CONSID[ÉE]RANT QUE)\s*[:;.]?$/i.test(trimmed);
    if (isStructuralKeyword) {
      const runs = parseInlineMarkdown(trimmed, {
        bold: true,
        colorHex: '0F172A',
      });
      paragraphs.push(
        buildParagraph(runs, {
          lineTwips,
          spaceBefore: 140,
          spaceAfter: 80,
          keepNext: true,
        })
      );
      continue;
    }

    // Regular justified body paragraph
    const runs = parseInlineMarkdown(trimmed);
    paragraphs.push(
      buildParagraph(runs, {
        lineTwips,
        spaceBefore: 0,
        spaceAfter: 100,
      })
    );
  }

  return paragraphs.join('\n');
}

function buildContentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;
}

function buildRootRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`;
}

function buildDocumentRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function buildStylesXml(lineTwips: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${DEFAULT_FONT}" w:hAnsi="${DEFAULT_FONT}" w:cs="${DEFAULT_FONT}" w:eastAsia="${DEFAULT_FONT}"/>
        <w:sz w:val="${BODY_FONT_SIZE_HALF_PT}"/>
        <w:szCs w:val="${BODY_FONT_SIZE_HALF_PT}"/>
        <w:lang w:val="fr-FR"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:jc w:val="both"/>
        <w:spacing w:line="${lineTwips}" w:lineRule="auto" w:after="100"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr>
      <w:jc w:val="both"/>
      <w:spacing w:line="${lineTwips}" w:lineRule="auto" w:after="100"/>
    </w:pPr>
  </w:style>
</w:styles>`;
}

function buildCorePropsXml(title: string): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>JurisActe</dc:creator>
  <dc:language>fr-FR</dc:language>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
}

/**
 * Generates a real Microsoft Word (.docx) Blob formatted with:
 * - Justified alignment (<w:jc w:val="both"/>)
 * - 1.15 line spacing (<w:spacing w:line="276" w:lineRule="auto"/>)
 * - A4 paper size and 2.5 cm margins
 * - Times New Roman 12pt typography
 */
export async function generateWordBlob(options: WordExportOptions): Promise<Blob> {
  const lineSpacingMultiplier = options.lineSpacing ?? 1.15;
  const lineTwips = Math.round(240 * lineSpacingMultiplier); // 1.15 -> 276

  const headerParts: string[] = [];
  if (options.title) {
    headerParts.push(
      buildParagraph(
        buildTextRun(options.title.toUpperCase(), {
          bold: true,
          sizeHalfPt: H1_FONT_SIZE_HALF_PT,
          colorHex: '0F172A',
        }),
        {
          lineTwips,
          alignment: 'center',
          spaceBefore: 0,
          spaceAfter: 60,
          keepNext: true,
        }
      )
    );
  }

  const metaBits: string[] = [];
  if (options.reference) metaBits.push(`Réf. : ${options.reference}`);
  if (options.category) metaBits.push(`Matière : ${options.category}`);
  if (options.client) metaBits.push(`Client / Parties : ${options.client}`);

  if (metaBits.length > 0) {
    headerParts.push(
      buildParagraph(
        buildTextRun(metaBits.join('   |   '), {
          italic: true,
          sizeHalfPt: 20, // 10pt
          colorHex: '475569',
        }),
        {
          lineTwips,
          alignment: 'center',
          spaceBefore: 0,
          spaceAfter: 160,
          bottomBorder: true,
        }
      )
    );
  }

  const bodyXml = buildDocumentBodyXml(options.content, lineTwips);

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${headerParts.join('\n    ')}
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', buildContentTypesXml());
  zip.file('_rels/.rels', buildRootRelsXml());
  zip.file('word/_rels/document.xml.rels', buildDocumentRelsXml());
  zip.file('word/styles.xml', buildStylesXml(lineTwips));
  zip.file('word/document.xml', documentXml);
  zip.file('docProps/core.xml', buildCorePropsXml(options.title || 'Acte juridique'));

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export async function downloadWordDocument(options: WordExportOptions): Promise<string> {
  const blob = await generateWordBlob(options);
  const rawName = options.filename
    ? options.filename.replace(/\.(docx|doc|md|txt)$/i, '')
    : slugifyWordFilename(options.reference ? `${options.reference}-${options.title}` : options.title);
  const finalName = `${rawName}.docx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = finalName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return finalName;
}
