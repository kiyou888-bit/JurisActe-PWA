/**
 * Détection et normalisation des formules sacramentelles juridiques
 * (droit judiciaire, OHADA, droit des sociétés et pratique du Barreau).
 * Utilisé pour garantir leur centrage obligatoire dans les exports Word (.docx)
 * ainsi que dans l'aperçu et l'impression PDF.
 */

function foldForFormulaMatch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/**
 * Découpe proprement les lignes lorsque des formules sacramentelles de clôture
 * ou d'ouverture se trouvent collées en fin de paragraphe (ex. OCR) ou scindées sur 2 lignes.
 */
export function expandSacramentalLines(rawLines: string[]): string[] {
  // 1. Corriger les césures OCR évidentes sur deux lignes
  const merged: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const cur = rawLines[i];
    const next = i + 1 < rawLines.length ? rawLines[i + 1] : '';
    const fCur = foldForFormulaMatch(cur);
    const fNext = foldForFormulaMatch(next);

    if (
      (fCur === 'SOUS TOUTES' && /^RESERVES?[:.,;]*$/.test(fNext)) ||
      (fCur === 'PAR CES' && /^MOTIFS[:.,;]*$/.test(fNext)) ||
      (fCur === 'EN LA' && /^FORME[:.,;]*$/.test(fNext)) ||
      (fCur === 'AU' && /^FOND[:.,;]*$/.test(fNext)) ||
      (fCur === 'EN' && /^CONSEQUENCE[:.,;]*$/.test(fNext)) ||
      (fCur === 'DONT' && /^ACTE[:.,;]*$/.test(fNext)) ||
      (fCur === 'PROFONDS?' && /^RESPECTS?[:.,;]*$/.test(fNext))
    ) {
      merged.push(`${cur.trim()} ${next.trim()}`);
      i++;
      continue;
    }

    // Corriger la troncature OCR "AISE MONSIEUR LE PRESIDENT" -> "PLAISE MONSIEUR LE PRESIDENT"
    if (/^AISE\s+(?:MONSIEUR|MADAME|LA\s+COUR|AU\s+TRIBUNAL)\b/i.test(cur.trim())) {
      merged.push(cur.replace(/^(\s*)AISE\b/i, '$1PLAISE'));
      continue;
    }

    merged.push(cur);
  }

  // 2. Détacher les formules sacramentelles collées en fin de paragraphe
  const result: string[] = [];
  const trailingFormulaRe =
    /\s+(SOUS\s+(?:TOUTES\s+(?:AUTRES\s+)?|LES\s+PLUS\s+EXPRESSES\s+)R[ÉE]SERVES(?:\s+PROFONDS?\s+RESPECTS?)?[:.,;]*|PROFONDS?\s+RESPECTS?[:.,;]*|DONT\s+ACTE[:.,;]*|PAR\s+CES\s+MOTIFS\s*[:;]?)$/i;

  for (const line of merged) {
    const trimmed = line.trim();
    if (!trimmed) {
      result.push(line);
      continue;
    }

    // Ne pas scinder si toute la ligne est déjà une formule sacramentelle
    if (isSacramentalFormulaLine(trimmed)) {
      result.push(line);
      continue;
    }

    const trailingMatch = trimmed.match(trailingFormulaRe);
    if (trailingMatch && trailingMatch.index && trailingMatch.index > 3) {
      const before = trimmed.slice(0, trailingMatch.index).trim();
      const formula = trailingMatch[1].trim();
      // Si "SOUS TOUTES RESERVES PROFONDS RESPECTS", séparer aussi en deux formules si besoin
      const doubleEnd = formula.match(
        /^(SOUS\s+TOUTES\s+R[ÉE]SERVES[:.,;]*)\s+(PROFONDS?\s+RESPECTS?[:.,;]*)$/i
      );
      if (before) result.push(before);
      if (doubleEnd) {
        result.push(doubleEnd[1]);
        result.push(doubleEnd[2]);
      } else {
        result.push(formula);
      }
      continue;
    }

    result.push(line);
  }

  return result;
}

/**
 * Détermine si une ligne constitue une formule sacramentelle ou un intitulé solennel
 * devant obligatoirement être centré dans l'acte juridique.
 */
export function isSacramentalFormulaLine(rawLine: string): boolean {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.length > 135) return false;

  const folded = foldForFormulaMatch(trimmed);
  const core = folded
    .replace(/^[«"—–\-\s]+/, '')
    .replace(/[»"—–\-\s:;,.\u2026]+$/, '')
    .trim();

  if (!core) return false;

  // 1. Formules introductives / suppliques devant la juridiction
  if (
    /^(?:PLAISE(?:\s+(?:A|AU|AUX))?\s+(?:LA\s+(?:COUR|HAUTE\s+COUR|CHAMBRE)|LE\s+(?:TRIBUNAL|JUGE|PRESIDENT)|AU\s+(?:TRIBUNAL|JUGE)|MONSIEUR\s+LE|MADAME\s+L[AE]|M\.?\s+LE|VOUS)(?:\s+[^\n]{0,60})?|PLAISE|QU'IL\s+(?:VOUS\s+)?PLAISE(?:\s+(?:A\s+LA\s+COUR|AU\s+TRIBUNAL|MONSIEUR\s+LE\s+PRESIDENT|MADAME\s+L[AE]\s+PRESIDENTE?))?(?:\s+[^\n]{0,45})?)$/.test(
      core
    )
  ) {
    return true;
  }

  if (
    /^(?:(?:A|ONT)\s+L'HONNEUR\s+(?:DE\s+VOUS\s+EXPOSER(?:\s+TRES\s+RESPECTUEUSEMENT)?|RESPECTUEUX\s+DE\s+VOUS\s+EXPOSER)|A\s+LE\s+RESPECTUEUX\s+HONNEUR\s+DE\s+VOUS\s+EXPOSER|VIENN?ENT?\s+(?:TRES\s+)?RESPECTUEUSEMENT\s+VOUS\s+EXPOSER)$/.test(
      core
    )
  ) {
    return true;
  }

  // 2. Formules du dispositif, des demandes et de structuration judiciaire
  if (
    /^(?:PAR\s+CES\s+MOTIFS(?:\s+ET\s+TOUS\s+AUTRES(?:\s+A\s+SUPPLEER(?:\s+MEME\s+D'OFFICE)?)?)?|DISPOSITIF|EN\s+CONSEQUENCE|A\s+CES\s+CAUSES|C'EST\s+POURQUOI|SUR\s+CE|EN\s+LA\s+FORME|SUR\s+LA\s+FORME|AU\s+FOND|SUR\s+LE\s+FOND|A\s+TITRE\s+PRINCIPAL|AU\s+PRINCIPAL|SUBSIDIAIREMENT|TRES\s+SUBSIDIAIREMENT|INFINIMENT\s+SUBSIDIAIREMENT|A\s+TITRE\s+(?:TRES\s+|INFINIMENT\s+)?SUBSIDIAIRE|AVANT\s+DIRE\s+DROIT|STATUANT\s+(?:AVANT\s+DIRE\s+DROIT|PUBLIQUEMENT|CONTRADICTOIREMENT|EN\s+MATIERE\s+\S+)|EVOQUANT\s+ET\s+STATUANT\s+A\s+NOUVEAU|SUR\s+L'EVOCATION)$/.test(
      core
    )
  ) {
    return true;
  }

  // 3. Formules sacramentelles d'huissier / assignation / sommation
  if (
    /^(?:DONNE\s+ASSIGNATION\s+(?:A|AUX)|DIT\s+ET\s+DECLARE\s+(?:A|AUX)|FAIT\s+(?:SOMMATION|COMMANDEMENT|INJONCTION)\s+(?:A|AUX)|NOTIFIE\s+ET\s+SIGNIFIE\s+(?:A|AUX)|SIGNIFIE\s+ET\s+DECLARE\s+(?:A|AUX)|LUI\s+DECLARE\s+QUE)$/.test(
      core
    )
  ) {
    return true;
  }

  // 4. Formules de clôture, réserves, respect, foi et mentions OHADA
  if (
    /^(?:SOUS\s+(?:TOUTES\s+(?:AUTRES\s+)?|LES\s+PLUS\s+EXPRESSES\s+)RESERVES(?:\s+PROFONDS?\s+RESPECTS?)?|AVEC\s+TOUTES\s+RESERVES|PROFONDS?\s+RESPECTS?|DONT\s+ACTE|EN\s+FOI\s+DE\s+QUOI|BON\s+POUR\s+(?:POUVOIR|MANDAT|ACCORD|CAUTION|AVAL|QUITTANCE)|LU\s+ET\s+APPROUVE|CERTIFIE\s+CONFORME|POUR\s+(?:EXTRAIT|COPIE)\s+CERTIFIEE?\s+CONFORME)$/.test(
      core
    )
  ) {
    return true;
  }

  // 5. En-têtes solennels de juridiction, de république et intitulés d'actes
  if (
    /^(?:REPUBLIQUE\s+DU\s+CAMEROUN|AU\s+NOM\s+DU\s+PEUPLE\s+CAMEROUNAIS|PAIX\s*[-–]\s*TRAVAIL\s*[-–]\s*PATRIE|COUR\s+SUPREME(?:\s+DU\s+CAMEROUN)?|COUR\s+D'APPEL(?:\s+D[EU]\s+[A-Z'\-\s]{2,35})?|CHAMBRE\s+(?:JUDICIAIRE|ADMINISTRATIVE|DES\s+COMPTES)|SECTION\s+(?:SOCIALE|CIVILE|COMMERCIALE|PENALE|CORRECTIONNELLE|TRADITIONNELLE)|YAOUNDE|DOUALA|BONANJO(?:\s*[-–]\s*DOUALA)?)$/.test(
      core
    )
  ) {
    return true;
  }

  if (
    /^(?:MEMOIRE\s+(?:EN\s+REPONSE|EN\s+REPLIQUE|AMPLIATIF|D'APPEL|EN\s+DUPLIQUE|ADDITIF|COMPLEMENTAIRE)|REQUETE\s+(?:D'APPEL|AUX\s+FINS\b[^\n]{0,80}|CORRECTIVE|ADDITIVE)|ASSIGNATION\s+(?:EN\b|PAR\s+DEVANT\b|DEVANT\b)[^\n]{0,80}|OPPOSITION\s+A\b[^\n]{0,80}|BORDEREAU\s+DES?\s+PIECES[^\n]{0,60}|NOMENCLATURE|STATUTS|PREMIERE\s+RESOLUTION|DEUXIEME\s+RESOLUTION|TROISIEME\s+RESOLUTION|QUATRIEME\s+RESOLUTION|CINQUIEME\s+RESOLUTION|PREMIERE\s+DECISION|DEUXIEME\s+DECISION|RESOLUTION\s+N°[^\n]{0,30})$/.test(
      core
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Détecte les grandes divisions et subdivisions de rigueur d'un acte juridique :
 * - Chiffres romains majuscules : I - ..., II - ..., III. ..., IV) ...
 * - Lettres majuscules : A - ..., B - ..., C - ..., A) ..., B/ ...
 * Exclut strictement le « C/ <Partie> » (abréviation camerounaise de « Contre »)
 * ainsi que les sigles (A.D.R., B.P., etc.) et les sous-points minuscules (i), a)).
 */
export function isLegalOutlineHeadingLine(rawLine: string): 'roman' | 'letter' | null {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.length > 155) return null;

  // 1. Grandes divisions en chiffres romains majuscules (I, II, III, IV, V, VI, VII, VIII, IX, X)
  const romanMatch = trimmed.match(
    /^(I|II|III|IV|V|VI|VII|VIII|IX|X)\s*(?:[-–—:/)]+|\.(?=\s))\s*(.+)$/
  );
  if (romanMatch) {
    const num = romanMatch[1];
    const sep = trimmed.slice(num.length).trim();
    const rest = romanMatch[2].trim();
    // Exclure V/Réf ou X c/ ou X/Y sans vrai titre
    if (
      rest.length >= 3 &&
      !/^R[ée]f\b/i.test(rest) &&
      !(num === 'V' && sep.startsWith('/')) &&
      !(num === 'X' && /^(?:c\/|\[)/i.test(rest)) &&
      /[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/.test(rest)
    ) {
      return 'roman';
    }
  }

  // 2. Subdivisions en lettres majuscules de rigueur (A, B, C, D, E, F, G, H)
  const letterMatch = trimmed.match(
    /^([A-H])(?:\s*(?:\)-|[-–—:/)]+|\.(?=\s)))\s*(.+)$/
  );
  if (letterMatch) {
    const letter = letterMatch[1];
    const afterLetter = trimmed.slice(1).trim();
    const rest = letterMatch[2].trim();

    if (rest.length < 3 || !/[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/.test(rest)) {
      return null;
    }

    // Cas particulier de « C/ » : au Cameroun, « C/ <Partie> » signifie « Contre <Partie> ».
    // On ne centre « C/ » comme subdivision que s'il introduit un moyen ou un intitulé de fond.
    if (letter === 'C' && afterLetter.startsWith('/')) {
      const foldedRest = foldForFormulaMatch(rest);
      const looksLikeSubheading =
        /^(?:\d*\s*\/?\s*)?(?:SUR\b|DE\s+LA\b|DU\b|DES\b|LA\s+VIOLATION|VIOLATION|MOYEN|PREMIER|DEUXIEME|SECOND|TROISIEME|3E?ME|EN\s+LA\s+FORME|AU\s+FOND|IRRECEVABILIT|RECEVABILIT|COMPETENCE|NULLITE|QUANT\b)/.test(
          foldedRest
        );
      if (!looksLikeSubheading) {
        return null;
      }
    }

    // Exclure « A/S » ou « A/ » suivi d'un nom de partie isolé
    if (afterLetter.startsWith('/') && /^(?:S\b|C\b|M\.|Mme|Sieur|Dame|\[)/i.test(rest)) {
      return null;
    }

    return 'letter';
  }

  return null;
}

/**
 * Indique si une formule sacramentelle doit garder le paragraphe suivant sur la même page
 * (les formules d'ouverture et de dispositif oui, les formules de clôture non).
 */
export function isOpeningOrTransitionSacramentalFormula(rawLine: string): boolean {
  const core = foldForFormulaMatch(rawLine)
    .replace(/^[«"—–\-\s]+/, '')
    .replace(/[»"—–\-\s:;,.\u2026]+$/, '')
    .trim();
  return !/^(?:SOUS\s+|AVEC\s+TOUTES\s+RESERVES|PROFONDS?\s+RESPECTS?|DONT\s+ACTE|BON\s+POUR|LU\s+ET\s+APPROUVE|CERTIFIE\s+CONFORME|POUR\s+(?:EXTRAIT|COPIE))/.test(
    core
  );
}
