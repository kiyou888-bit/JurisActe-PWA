export type DocumentStatus = 'Brouillon' | 'En révision' | 'Finalisé' | 'Signé';

export interface LegalAct {
  id: string;
  reference: string;
  title: string;
  category: string;
  client: string;
  caseRef: string;
  status: DocumentStatus;
  updatedAt: string;
  content: string;
}

export interface LegalContract {
  id: string;
  reference: string;
  title: string;
  parties: string;
  amount: string;
  duration: string;
  status: DocumentStatus;
  updatedAt: string;
  content: string;
}

export interface CaseChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface CaseFile {
  id: string;
  reference: string;
  title: string;
  client: string;
  jurisdiction: string;
  nextHearing: string;
  status: 'Actif' | 'En attente' | 'Clôturé';
  notes: string;
  checklist: CaseChecklistItem[];
  updatedAt: string;
}

export interface ContractClause {
  id: string;
  title: string;
  text: string;
}

export const DEFAULT_CLAUSES: ContractClause[] = [
  {
    id: 'clause-nda',
    title: 'Clause de Confidentialité',
    text: '\n\nARTICLE — CONFIDENTIALITÉ\nChacune des Parties s’engage à garder strictement confidentielles toutes les informations juridiques, financières, techniques ou commerciales recueillies dans le cadre de l’exécution du présent contrat, pendant toute sa durée et pendant une période de cinq (5) ans suivant son expiration.'
  },
  {
    id: 'clause-termination',
    title: 'Clause de Résiliation',
    text: '\n\nARTICLE — RÉSILIATION POUR MANQUEMENT\nEn cas de manquement grave par l’une des Parties à l’une quelconque de ses obligations, l’autre Partie pourra résilier le présent contrat de plein droit trente (30) jours après l’envoi d’une mise en demeure par lettre recommandée avec accusé de réception demeurée infructueuse.'
  },
  {
    id: 'clause-law',
    title: 'Loi Applicable & Juridiction',
    text: '\n\nARTICLE — LOI APPLICABLE ET COMPÉTENCE JURIDICTIONNELLE\nLe présent contrat est régi par le droit applicable au siège du rédacteur. Tout différend relatif à sa validité, son interprétation ou son exécution sera soumis, à défaut d’accord amiable dans un délai de trente (30) jours, à la compétence exclusive des tribunaux compétents.'
  },
  {
    id: 'clause-payment',
    title: 'Modalités de Règlement',
    text: '\n\nARTICLE — HONORAIRES ET RÈGLEMENT\nLes sommes dues en exécution des présentes sont payables à trente (30) jours date de facture par virement bancaire. Tout retard de paiement entraînera de plein droit l’application de pénalités de retard exigibles sans rappel préalable.'
  },
  {
    id: 'clause-force',
    title: 'Force Majeure',
    text: '\n\nARTICLE — FORCE MAJEURE\nAucune des Parties ne pourra être tenue responsable d’un retard ou d’un défaut d’exécution résultant d’un événement de force majeure présentant les caractères d’imprévisibilité, d’irrésistibilité et d’extériorité reconnus par la jurisprudence.'
  }
];

export const INITIAL_ACTS: LegalAct[] = [
  {
    id: 'act-1',
    reference: 'ACT-2026-014',
    title: 'Mise en demeure pour inexécution contractuelle',
    category: 'Contentieux commercial',
    client: 'Société Atlantique Distribution SARL',
    caseRef: 'DOS-2026-041',
    status: 'Finalisé',
    updatedAt: '2026-12-17',
    content: `OBJET : MISE EN DEMEURE — INEXÉCUTION CONTRACTUELLE
Lettre recommandée avec accusé de réception

Madame, Monsieur,

En notre qualité de conseil de la société Atlantique Distribution SARL, nous vous rappelons que par contrat en date du 12 septembre 2026, votre société s'est engagée à livrer l'ensemble des équipements convenus au plus tard le 15 novembre 2026.

À ce jour, malgré nos relances écrites des 20 novembre et 2 décembre 2026, aucune livraison conforme n'a été effectuée.

En conséquence, nous vous mettons formellement en demeure de procéder à l'exécution intégrale de vos obligations dans un délai impératif de huit (8) jours à compter de la réception des présentes.

À défaut de régularisation dans ce délai, notre cliente se réserve le droit de solliciter la résolution judiciaire du contrat ainsi que l'indemnisation de l'entier préjudice subi.

Fait pour valoir ce que de droit.`
  },
  {
    id: 'act-2',
    reference: 'ACT-2026-019',
    title: 'Procès-verbal d’Assemblée Générale Extraordinaire',
    category: 'Droit des sociétés',
    client: 'Cabinet Horizon Conseil SAS',
    caseRef: 'DOS-2026-052',
    status: 'En révision',
    updatedAt: '2026-12-18',
    content: `PROCÈS-VERBAL D'ASSEMBLÉE GÉNÉRALE EXTRAORDINAIRE
Horizon Conseil SAS — Capital social : 50 000 EUR

L'an deux mille vingt-six, le dix-huit décembre, à dix heures, les associés de la société Horizon Conseil SAS se sont réunis au siège social sur convocation régulière de la présidence.

ORDRE DU JOUR :
1. Transfert du siège social dans le même ressort territorial.
2. Modification corrélative de l'article 4 des statuts.
3. Pouvoirs pour l'accomplissement des formalités légales.

PREMIÈRE RÉSOLUTION :
L'Assemblée Générale décide de transférer le siège social à compter du 1er janvier 2027 et approuve la mise à jour statutaire correspondante.
Cette résolution est adoptée à l'unanimité.

De tout ce qui précède, il a été dressé le présent procès-verbal signé par le Président et les associés présents.`
  }
];

export const INITIAL_CONTRACTS: LegalContract[] = [
  {
    id: 'ctr-1',
    reference: 'CTR-2026-008',
    title: 'Contrat de Prestation de Services & Maintenance',
    parties: 'Atlantique Distribution SARL · NovaTech Solutions SAS',
    amount: '18 500 EUR HT',
    duration: '12 mois renouvelables',
    status: 'En révision',
    updatedAt: '2026-12-18',
    content: `CONTRAT DE PRESTATION DE SERVICES

ENTRE LES SOUSSIGNÉS :
La société Atlantique Distribution SARL, ci-après dénommée « le Client »,
D'UNE PART,

ET :
La société NovaTech Solutions SAS, ci-après dénommée « le Prestataire »,
D'AUTRE PART.

IL A ÉTÉ CONVENU CE QUI SUIT :

ARTICLE 1 — OBJET
Le Prestataire s'engage à réaliser les prestations de déploiement logiciel, de maintenance corrective et de support technique décrites en annexe au profit du Client.

ARTICLE 2 — DURÉE
Le présent contrat prend effet à compter de sa signature pour une durée initiale de douze (12) mois.

ARTICLE 3 — CONDITIONS FINANCIÈRES
En contrepartie des prestations fournies, le Client versera au Prestataire la somme forfaitaire de 18 500 EUR HT.`
  },
  {
    id: 'ctr-2',
    reference: 'CTR-2026-011',
    title: 'Accord de Confidentialité Mutuelle (NDA)',
    parties: 'Horizon Conseil SAS · Groupe Valmont SA',
    amount: 'Sans objet',
    duration: '5 ans',
    status: 'Signé',
    updatedAt: '2026-12-15',
    content: `ACCORD DE CONFIDENTIALITÉ MUTUELLE

Entre les Parties soussignées, dans le cadre de leurs échanges précontractuels relatifs à une opération de rapprochement stratégique, il est expressément convenu que toute information échangée oralement, par écrit ou sur support numérique revêt un caractère strictement confidentiel.`
  }
];

export const INITIAL_CASES: CaseFile[] = [
  {
    id: 'case-1',
    reference: 'DOS-2026-041',
    title: 'Litige fournisseur — Livraison non conforme',
    client: 'Société Atlantique Distribution SARL',
    jurisdiction: 'Tribunal de Commerce de Paris',
    nextHearing: '2027-01-22',
    status: 'Actif',
    updatedAt: '2026-12-17',
    notes: 'Mise en demeure adressée le 17/12/2026. Délai de réponse expire le 26/12/2026. Préparer assignation en référé provision si absence de règlement ou livraison.',
    checklist: [
      { id: 'c1', label: 'Bon de commande initial signé', done: true },
      { id: 'c2', label: 'Constat de non-conformité à réception', done: true },
      { id: 'c3', label: 'Accusé de réception de la mise en demeure', done: false },
      { id: 'c4', label: 'Chiffrage du préjudice d’exploitation', done: false }
    ]
  },
  {
    id: 'case-2',
    reference: 'DOS-2026-052',
    title: 'Secrétariat juridique annuel & transfert de siège',
    client: 'Cabinet Horizon Conseil SAS',
    jurisdiction: 'Greffe du Tribunal de Commerce',
    nextHearing: '2027-01-08',
    status: 'Actif',
    updatedAt: '2026-12-18',
    notes: 'Formalités guichet unique à déposer dès signature du PV d’AGE et de l’attestation de jouissance des locaux.',
    checklist: [
      { id: 'c5', label: 'Projet de PV d’AGE validé', done: true },
      { id: 'c6', label: 'Justificatif de domiciliation du nouveau siège', done: true },
      { id: 'c7', label: 'Publication dans un journal d’annonces légales', done: false }
    ]
  }
];
