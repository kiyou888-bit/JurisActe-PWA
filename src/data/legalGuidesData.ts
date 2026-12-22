export type LegalMatter =
  | 'Toutes'
  | 'Civil & Commercial'
  | 'OHADA & Exécution'
  | 'Pénal'
  | 'Administratif'
  | 'Social'
  | 'Cour Suprême & CCJA'
  | 'Juridictions spéciales';

export interface JurisdictionGuide {
  id: string;
  name: string;
  shortName: string;
  level: string;
  legalBasis: string;
  amendment?: string;
  jurisdictionScope: string;
  competencies: string[];
  monetaryThreshold?: string;
  keyRules: string;
}

export interface DeadlineRule {
  id: string;
  matter: Exclude<LegalMatter, 'Toutes'>;
  procedure: string;
  delayLabel: string;
  amount: number;
  unit: 'hours' | 'days' | 'months' | 'years';
  isFranc?: boolean;
  startPoint: string;
  legalRef: string;
  sanction: string;
  note?: string;
  isAmended?: boolean;
}

export interface ProcedureChecklist {
  id: string;
  matter: Exclude<LegalMatter, 'Toutes'>;
  title: string;
  legalBasis: string;
  summary: string;
  steps: Array<{
    phase: string;
    detail: string;
    deadline?: string;
  }>;
  pitfalls: string[];
}

export interface FundamentalText {
  ref: string;
  title: string;
  amendment?: string;
  scope: string;
  keyArticles: string;
}

export const JURISDICTION_GUIDES: JurisdictionGuide[] = [
  {
    id: 'tpi',
    name: 'Tribunal de Première Instance',
    shortName: 'TPI',
    level: '1er degré · Arrondissement',
    legalBasis: 'Loi n° 2006/015 du 29 déc. 2006 (Art. 15)',
    amendment: 'Modifiée et complétée par la Loi n° 2011/027 du 14 déc. 2011',
    jurisdictionScope: 'Matière civile, commerciale, sociale, pénale (délits/contraventions) et mineurs',
    monetaryThreshold: '≤ 10 000 000 FCFA',
    competencies: [
      'Litiges civils, commerciaux et sociaux dont le montant de la demande est inférieur ou égal à 10 000 000 FCFA.',
      'Recouvrement par procédure simplifiée des créances certaines, liquides et exigibles ≤ 10 000 000 FCFA.',
      'Contraventions, délits de droit commun et crimes commis par les mineurs sans coauteur ni complice majeur.',
      'Demandes de mise en liberté des personnes détenues relevant de sa compétence.',
      'En matière sociale (avec assesseurs), litiges individuels du travail après échec de la conciliation devant l’Inspecteur du travail.'
    ],
    keyRules:
      'Vérifier systématiquement le taux de compétence en principal au jour de la demande (seuil de 10 M FCFA) pour éviter une exception d’incompétence.'
  },
  {
    id: 'tgi',
    name: 'Tribunal de Grande Instance',
    shortName: 'TGI',
    level: '1er degré · Département',
    legalBasis: 'Loi n° 2006/015 du 29 déc. 2006 (Art. 18)',
    amendment: 'Modifiée et complétée par la Loi n° 2011/027 du 14 déc. 2011',
    jurisdictionScope: 'Matière civile, commerciale (> 10 M), état des personnes, immobilier et criminelle',
    monetaryThreshold: '> 10 000 000 FCFA',
    competencies: [
      'Litiges civils, commerciaux et sociaux dont le montant de la demande excède 10 000 000 FCFA.',
      'État des personnes, mariage, divorce, filiation, succession et actions relatives au statut personnel (hors compétences coutumières/spéciales).',
      'Crimes et délits connexes, ainsi que les demandes de mise en liberté afférentes aux affaires renvoyées devant lui.',
      'Actions immobilières, requêtes en rectification d’actes d’état civil et procédures de type habeas corpus / order of mandamus.'
    ],
    keyRules:
      'Le TGI bénéficie d’une compétence d’attribution élargie pour tout contentieux non expressément attribué au TPI ou à une juridiction d’exception.'
  },
  {
    id: 'jce',
    name: 'Juge du Contentieux de l’Exécution',
    shortName: 'JCE / JEX',
    level: 'Urgence · Exécution forcée',
    legalBasis: 'Loi n° 2007/001 du 19 avr. 2007 & AUPSRVE (Art. 49)',
    amendment: 'Articulé avec l’AUPSRVE révisé (adopté oct. 2023 / entré en vigueur 2024)',
    jurisdictionScope: 'Difficultés d’exécution, contestations de saisies et délais de grâce',
    competencies: [
      'Toutes contestations relatives à l’exécution des titres exécutoires et aux mesures conservatoires ou forcées (saisie-attribution, saisie-vente, saisie immobilière).',
      'Demandes en mainlevée, nullité ou caducité des actes d’exécution forcée.',
      'Le Président de la juridiction (ou magistrat délégué) statue dans un délai impératif de 30 jours à compter de sa saisine (Art. 3 Loi 2007/001).',
      'L’appel est ouvert dans les 15 jours du prononcé, sans effet suspensif de plein droit sauf décision motivée du Président de la Cour d’Appel.'
    ],
    keyRules:
      'Distinction essentielle entre le JCE (compétent pour l’exécution forcée) et le Président de la Cour d’Appel statuant sur les défenses à exécution provisoire (Lois 92/008 et 97/018).'
  },
  {
    id: 'ca',
    name: 'Cour d’Appel',
    shortName: 'CA',
    level: '2nd degré · Région',
    legalBasis: 'Loi n° 2006/015 du 29 déc. 2006 (Art. 22)',
    amendment: 'Modifiée par la Loi n° 2011/027 du 14 déc. 2011',
    jurisdictionScope: 'Appels des jugements TPI/TGI, Chambre de contrôle de l’instruction, défenses à exécution',
    competencies: [
      'Appels formés contre les jugements et ordonnances des TPI et TGI de son ressort.',
      'Appels contre les ordonnances des juges d’instruction via la Chambre de contrôle de l’instruction.',
      'Contentieux de l’exécution de ses propres arrêts.',
      'Requêtes en défenses à exécution provisoire devant le Président de la Cour d’Appel (Loi n° 92/008 mod. par la Loi n° 97/018).'
    ],
    keyRules:
      'Le simple dépôt d’une requête en défenses à exécution provisoire produit un effet suspensif selon l’art. 4 al. 8 de la loi n° 92/008 modifiée.'
  },
  {
    id: 'cs',
    name: 'Cour Suprême du Cameroun',
    shortName: 'CS',
    level: 'Haute juridiction · Nationale',
    legalBasis: 'Loi n° 2006/016 du 29 déc. 2006 (Art. 35 et s.)',
    amendment: 'Modifiée et complétée par la Loi n° 2017/014 du 12 juill. 2017',
    jurisdictionScope: 'Pourvois en cassation (Chambre judiciaire, Chambre administrative, Chambre des comptes)',
    competencies: [
      'Chambre judiciaire : sections civile, commerciale, pénale, sociale, de droit traditionnel et Section de Common Law (créée par la Loi n° 2017/014).',
      'Cas d’ouverture à pourvoi (Art. 35) : incompétence, dénaturation des faits, défaut/insuffisance/contradiction de motifs, vice de forme, violation de la loi, non-réponse aux conclusions.',
      'Chambre administrative : appel des jugements des Tribunaux Administratifs et pourvois contre les décisions avant-dire-droit sur l’incompétence (Art. 51 Loi 2006/022).',
      'Chambre des comptes : contrôle des comptes publics et appels/pourvois en matière financière.'
    ],
    keyRules:
      'Représentation obligatoire par un avocat au Barreau du Cameroun. Le délai de 30 jours pour déposer le mémoire ampliatif est prescrit à peine de déchéance.'
  },
  {
    id: 'ta',
    name: 'Tribunal Administratif',
    shortName: 'TA',
    level: '1er degré · Ordre administratif',
    legalBasis: 'Loi n° 2006/022 du 29 déc. 2006 (Art. 14, 17, 51)',
    jurisdictionScope: 'Recours en annulation (excès de pouvoir), plein contentieux, contrats et responsabilité publique',
    competencies: [
      'Recours en annulation pour excès de pouvoir dirigés contre les actes administratifs des autorités publiques.',
      'Actions en indemnisation de préjudices imputables à l’État, aux collectivités territoriales décentralisées ou aux établissements publics.',
      'Contentieux des contrats administratifs, concessions et marchés publics (selon les règles spéciales).',
      'Demandes de sursis à exécution des actes administratifs.'
    ],
    keyRules:
      'Le recours gracieux préalable (Art. 17) est obligatoire avant toute saisine contentieuse : saisir le juge avant les 3 mois de silence rend le recours prématuré ; après 60 jours de rejet, il est forclos.'
  },
  {
    id: 'tcs',
    name: 'Tribunal Criminel Spécial',
    shortName: 'TCS',
    level: 'Juridiction d’exception · Nationale',
    legalBasis: 'Loi n° 2011/028 du 14 déc. 2011',
    amendment: 'Modifiée et complétée par la Loi n° 2012/011 du 16 juill. 2012',
    jurisdictionScope: 'Détournement de biens publics et infractions connexes',
    monetaryThreshold: '≥ 50 000 000 FCFA',
    competencies: [
      'Compétence exclusive pour les détournements de biens publics et infractions connexes dont le préjudice atteint au moins 50 000 000 FCFA.',
      'Information judiciaire enfermée dans un délai maximal de 180 jours (6 mois) à compter du réquisitoire introductif.',
      'Décisions rendues sur le fond sans possibilité d’appel (pourvoi en cassation ouvert devant la Cour Suprême).'
    ],
    keyRules:
      'Les délais de recours contre certaines ordonnances d’instruction (ex. non-lieu partiel) sont extrêmement brefs (72 heures devant la Chambre de contrôle de l’instruction de la Cour Suprême).'
  },
  {
    id: 'tm',
    name: 'Tribunal Militaire',
    shortName: 'TM',
    level: 'Juridiction d’exception · Régionale',
    legalBasis: 'Loi n° 2017/012 du 12 juill. 2017',
    jurisdictionScope: 'Infractions militaires, armes de guerre, atteintes à la sûreté et terrorisme',
    competencies: [
      'Infractions purement militaires et infractions de droit commun commises par des militaires en service ou dans des établissements militaires.',
      'Crimes et délits impliquant des armes à feu de guerre, actes de terrorisme et infractions connexes désignées par la loi.',
      'Régime procédural spécifique articulé avec le Code de procédure pénale à titre supplétif.'
    ],
    keyRules:
      'Toujours vérifier la compétence personnelle et matérielle stricte issue du Code de justice militaire de 2017 avant de conclure sur le fond.'
  },
  {
    id: 'ccja',
    name: 'Cour Commune de Justice et d’Arbitrage (OHADA)',
    shortName: 'CCJA',
    level: 'Supranationale · Cassation OHADA (Abidjan)',
    legalBasis: 'Traité OHADA & Règlement de procédure CCJA (Art. 28)',
    jurisdictionScope: 'Interprétation et application des Actes Uniformes OHADA (AUPSRVE, AUDCG, AUSCGIE…)',
    competencies: [
      'Connaît par voie de recours en cassation des décisions rendues en dernier ressort par les juridictions nationales dans toutes les affaires soulevant une question relative à l’application des Actes Uniformes.',
      'Bénéficie d’une compétence exclusive de cassation qui évince la Cour Suprême nationale lorsque le litige porte sur le droit OHADA.',
      'Statut également en qualité d’évocation au fond après cassation.'
    ],
    keyRules:
      'Un pourvoi formé par erreur devant la Cour Suprême nationale alors que le litige relève du droit OHADA s’expose à l’incompétence ; vérifier l’épuisement préalable de la voie d’appel.'
  }
];

export const DEADLINE_RULES: DeadlineRule[] = [
  // OHADA & Exécution (avec réforme AUPSRVE 2023/2024)
  {
    id: 'ohada-oppos-ip',
    matter: 'OHADA & Exécution',
    procedure: 'Opposition à ordonnance d’injonction de payer (AUPSRVE révisé)',
    delayLabel: '10 jours',
    amount: 10,
    unit: 'days',
    isFranc: false,
    startPoint: 'À compter de la signification de l’ordonnance (délai ancien texte 1998 : 15 jours)',
    legalRef: 'AUPSRVE révisé (2023/2024), Art. 10 & Art. 337 (droit transitoire)',
    sanction: 'Déchéance / Titre exécutoire définitif',
    note: 'Les procédures engagées avant l’entrée en vigueur du texte révisé restent soumises à l’ancien délai de 15 jours.',
    isAmended: true
  },
  {
    id: 'ohada-assign-oppos-ip',
    matter: 'OHADA & Exécution',
    procedure: 'Assignation à date fixe après opposition à injonction de payer',
    delayLabel: '30 jours max.',
    amount: 30,
    unit: 'days',
    startPoint: 'À compter de l’acte d’opposition',
    legalRef: 'AUPSRVE révisé, Art. 11',
    sanction: 'Déchéance de l’opposition',
    isAmended: true
  },
  {
    id: 'ohada-appel-ip',
    matter: 'OHADA & Exécution',
    procedure: 'Appel de la décision rendue sur opposition (Injonction de payer)',
    delayLabel: '15 jours',
    amount: 15,
    unit: 'days',
    startPoint: 'À compter de la date de la décision (ancien texte 1998 : 30 jours)',
    legalRef: 'AUPSRVE révisé (2023/2024), Art. 15',
    sanction: 'Irrecevabilité / Forclusion',
    note: 'Réduction majeure de moitié (de 30 à 15 jours) pour les procédures ouvertes après l’entrée en vigueur de la réforme.',
    isAmended: true
  },
  {
    id: 'ohada-denom-saisie',
    matter: 'OHADA & Exécution',
    procedure: 'Dénonciation de la saisie-attribution au débiteur',
    delayLabel: '8 jours',
    amount: 8,
    unit: 'days',
    startPoint: 'À compter de la signification de la saisie au tiers saisi (banque)',
    legalRef: 'AUPSRVE, Art. 160',
    sanction: 'Caducité automatique de la saisie'
  },
  {
    id: 'ohada-contest-saisie',
    matter: 'OHADA & Exécution',
    procedure: 'Contestation de la saisie-attribution (par voie d’assignation)',
    delayLabel: '1 mois (délai franc)',
    amount: 1,
    unit: 'months',
    isFranc: true,
    startPoint: 'À compter de la signification de l’acte de dénonciation',
    legalRef: 'AUPSRVE, Art. 170',
    sanction: 'Irrecevabilité (action en répétition de l’indu reste ouverte au fond)',
    note: 'Doit impérativement être portée par assignation devant le JCE avec dénonciation au greffe et appel du tiers saisi.'
  },
  {
    id: 'jce-statuer',
    matter: 'OHADA & Exécution',
    procedure: 'Délai imparti au JCE pour statuer',
    delayLabel: '30 jours',
    amount: 30,
    unit: 'days',
    startPoint: 'À compter de la saisine du Juge du Contentieux de l’Exécution',
    legalRef: 'Loi n° 2007/001 du 19 avr. 2007, Art. 3',
    sanction: 'Délai légal de procédure'
  },
  {
    id: 'jce-appel',
    matter: 'OHADA & Exécution',
    procedure: 'Appel de l’ordonnance du Juge du Contentieux de l’Exécution (JCE)',
    delayLabel: '15 jours',
    amount: 15,
    unit: 'days',
    startPoint: 'À compter du prononcé de la décision',
    legalRef: 'Loi n° 2007/001 du 19 avr. 2007, Art. 3',
    sanction: 'Forclusion / Irrecevabilité',
    note: 'Appel non suspensif de plein droit, sauf décision motivée du Président de la Cour d’Appel.'
  },

  // Civil & Commercial (CPCC)
  {
    id: 'cpcc-appel',
    matter: 'Civil & Commercial',
    procedure: 'Appel principal civil et commercial (droit commun)',
    delayLabel: '3 mois',
    amount: 3,
    unit: 'months',
    startPoint: 'À compter du prononcé contradictoire ou de l’expiration du délai d’opposition (+ délais de distance)',
    legalRef: 'CPCC, Art. 192 (délais de distance Art. 14–15)',
    sanction: 'Irrecevabilité / Forclusion',
    note: 'Sauf textes spéciaux prévoyant un délai plus court (ex. 2 mois en matière de divorce ou 15 jours en matière sociale / JCE).'
  },
  {
    id: 'cpcc-opposition',
    matter: 'Civil & Commercial',
    procedure: 'Opposition à jugement civil rendu par défaut',
    delayLabel: '15 jours',
    amount: 15,
    unit: 'days',
    startPoint: 'À compter de la signification du jugement à personne (+ délais de distance)',
    legalRef: 'CPCC (voies de rétractation)',
    sanction: 'Irrecevabilité',
    note: 'Les ordonnances de référé ne sont en principe pas susceptibles d’opposition.'
  },

  // Pénal (CPP - Loi n° 2005/007)
  {
    id: 'cpp-gav',
    matter: 'Pénal',
    procedure: 'Garde à vue (durée initiale)',
    delayLabel: '48 heures',
    amount: 48,
    unit: 'hours',
    startPoint: 'À compter de la rétention effective du suspect',
    legalRef: 'CPP (Loi n° 2005/007), Art. 119',
    sanction: 'Nullité des procès-verbaux / Détention arbitraire',
    note: 'Renouvelable 1 fois (48h) + exceptionnellement 2 fois sur autorisation écrite et motivée du Procureur de la République (+ 24h par tranche de 50 km, Art. 120).'
  },
  {
    id: 'cpp-opposition',
    matter: 'Pénal',
    procedure: 'Opposition à jugement pénal par défaut',
    delayLabel: '10 jours',
    amount: 10,
    unit: 'days',
    startPoint: 'Lendemain de la signification à personne au Cameroun (3 mois si à l’étranger)',
    legalRef: 'CPP (Loi n° 2005/007), Art. 430 & Art. 7',
    sanction: 'Irrecevabilité'
  },
  {
    id: 'cpp-appel',
    matter: 'Pénal',
    procedure: 'Appel correctionnel (droit commun)',
    delayLabel: '10 jours',
    amount: 10,
    unit: 'days',
    startPoint: 'Lendemain du prononcé contradictoire ou de la signification',
    legalRef: 'CPP (Loi n° 2005/007), Art. 440 & Art. 7',
    sanction: 'Irrecevabilité / Forclusion',
    note: 'Si le dernier jour tombe un samedi, dimanche ou jour férié, report au jour ouvrable suivant (Art. 7 CPP).'
  },
  {
    id: 'cpp-pourvoi-instruction',
    matter: 'Pénal',
    procedure: 'Pourvoi contre arrêt de la Chambre de contrôle de l’instruction',
    delayLabel: '5 jours',
    amount: 5,
    unit: 'days',
    startPoint: 'À compter de la notification / prononcé de l’arrêt',
    legalRef: 'CPP (Loi n° 2005/007) & Loi n° 2006/016',
    sanction: 'Irrecevabilité'
  },
  {
    id: 'cpp-pourvoi',
    matter: 'Pénal',
    procedure: 'Pourvoi en cassation pénal',
    delayLabel: '10 jours',
    amount: 10,
    unit: 'days',
    startPoint: 'À compter du prononcé de la décision contradictoire ou de sa signification',
    legalRef: 'CPP (Loi n° 2005/007), Art. 477 et s.',
    sanction: 'Irrecevabilité / Forclusion'
  },

  // Administratif (Loi n° 2006/022)
  {
    id: 'admin-rgp',
    matter: 'Administratif',
    procedure: 'Recours gracieux préalable (excès de pouvoir)',
    delayLabel: '3 mois',
    amount: 3,
    unit: 'months',
    startPoint: 'À compter de la publication ou de la notification de la décision administrative',
    legalRef: 'Loi n° 2006/022 du 29 déc. 2006, Art. 17 al. 3',
    sanction: 'Forclusion / Irrecevabilité du recours contentieux'
  },
  {
    id: 'admin-silence',
    matter: 'Administratif',
    procedure: 'Silence de l’administration valant rejet implicite',
    delayLabel: '3 mois',
    amount: 3,
    unit: 'months',
    startPoint: 'À compter de la date de notification du recours gracieux à l’autorité compétente',
    legalRef: 'Loi n° 2006/022, Art. 17 al. 2',
    sanction: 'Saisir avant l’expiration des 3 mois rend la requête prématurée'
  },
  {
    id: 'admin-contentieux',
    matter: 'Administratif',
    procedure: 'Introduction du recours contentieux devant le Tribunal Administratif',
    delayLabel: '60 jours',
    amount: 60,
    unit: 'days',
    startPoint: 'À compter du rejet explicite ou de l’expiration du délai de 3 mois de silence',
    legalRef: 'Loi n° 2006/022, Art. 17',
    sanction: 'Forclusion définitive'
  },
  {
    id: 'admin-appel',
    matter: 'Administratif',
    procedure: 'Appel devant la Chambre administrative de la Cour Suprême',
    delayLabel: '15 jours',
    amount: 15,
    unit: 'days',
    startPoint: 'À compter de la notification du jugement du Tribunal Administratif',
    legalRef: 'Loi n° 2006/022 & Loi n° 2006/016',
    sanction: 'Forclusion'
  },
  {
    id: 'admin-pourvoi-incomp',
    matter: 'Administratif',
    procedure: 'Pourvoi sur exception d’incompétence (avant-dire-droit)',
    delayLabel: '10 jours',
    amount: 10,
    unit: 'days',
    startPoint: 'À compter de la notification de la décision avant-dire-droit',
    legalRef: 'Loi n° 2006/022, Art. 51',
    sanction: 'Irrecevabilité'
  },

  // Social (Code du travail - Loi n° 92/007)
  {
    id: 'soc-appel',
    matter: 'Social',
    procedure: 'Appel d’un jugement rendu en matière sociale',
    delayLabel: '15 jours',
    amount: 15,
    unit: 'days',
    startPoint: 'Lendemain du prononcé contradictoire ou de la notification',
    legalRef: 'Code du travail (Loi n° 92/007) & règles de procédure sociale',
    sanction: 'Forclusion'
  },
  {
    id: 'soc-prescription',
    matter: 'Social',
    procedure: 'Prescription des créances salariales et indemnités',
    delayLabel: '3 ans',
    amount: 3,
    unit: 'years',
    startPoint: 'À compter de la cessation du travail / exigibilité de la créance',
    legalRef: 'Code du travail (Loi n° 92/007)',
    sanction: 'Prescription extinctive de l’action'
  },

  // Cour Suprême & CCJA
  {
    id: 'cs-memoire-ampliatif',
    matter: 'Cour Suprême & CCJA',
    procedure: 'Dépôt du mémoire ampliatif devant la Cour Suprême',
    delayLabel: '30 jours',
    amount: 30,
    unit: 'days',
    startPoint: 'À compter de la notification d’avis adressée par le Greffier en chef à l’avocat',
    legalRef: 'Loi n° 2006/016 du 29 déc. 2006 (mod. Loi n° 2017/014)',
    sanction: 'Déchéance du pourvoi prononcée par ordonnance du Président',
    note: 'À produire timbré en autant d’exemplaires que de parties plus les copies requises pour la Cour.'
  },
  {
    id: 'ccja-pourvoi',
    matter: 'Cour Suprême & CCJA',
    procedure: 'Pourvoi en cassation devant la CCJA (OHADA)',
    delayLabel: '2 mois',
    amount: 2,
    unit: 'months',
    startPoint: 'À compter de la signification ou de la notification de la décision en dernier ressort',
    legalRef: 'Règlement de procédure de la CCJA, Art. 28 §1',
    sanction: 'Irrecevabilité d’ordre public (+ délais de distance)',
    note: 'Mentionner obligatoirement la date de signification et joindre copie de la décision attaquée.',
    isAmended: false
  },

  // Juridictions spéciales
  {
    id: 'tcs-instruction',
    matter: 'Juridictions spéciales',
    procedure: 'Clôture de l’information judiciaire devant le TCS',
    delayLabel: '180 jours (6 mois)',
    amount: 180,
    unit: 'days',
    startPoint: 'À compter du réquisitoire introductif d’instance',
    legalRef: 'Loi n° 2011/028 mod. par la Loi n° 2012/011',
    sanction: 'Délai légal de clôture d’instruction'
  },
  {
    id: 'tcs-non-lieu',
    matter: 'Juridictions spéciales',
    procedure: 'Recours contre ordonnance de non-lieu partiel (TCS)',
    delayLabel: '72 heures',
    amount: 72,
    unit: 'hours',
    startPoint: 'À compter de la notification de l’ordonnance du juge d’instruction',
    legalRef: 'Loi n° 2011/028 mod. par la Loi n° 2012/011',
    sanction: 'Irrecevabilité (délai extrêmement strict)'
  }
];

export const PROCEDURE_CHECKLISTS: ProcedureChecklist[] = [
  {
    id: 'proc-ip',
    matter: 'OHADA & Exécution',
    title: 'Injonction de payer & Opposition (AUPSRVE révisé 2023/2024)',
    legalBasis: 'AUPSRVE révisé, Art. 1 à 18 & Art. 337',
    summary:
      'Parcours accéléré de recouvrement d’une créance certaine, liquide et exigible d’origine contractuelle ou résultant d’un effet de commerce.',
    steps: [
      {
        phase: '1. Vérification de la créance & compétence',
        detail: 'S’assurer du caractère certain, liquide et exigible. Identifier le tribunal compétent : TPI (≤ 10 M FCFA) ou TGI (> 10 M FCFA) selon la Loi 2006/015 mod. 2011/027.'
      },
      {
        phase: '2. Requête & Ordonnance d’injonction de payer',
        detail: 'Déposer la requête avec pièces justificatives au greffe. En cas de rejet, aucun recours n’est possible (voie ordinaire au fond).'
      },
      {
        phase: '3. Signification de l’ordonnance au débiteur',
        detail: 'Faire signifier par huissier avec les mentions obligatoires à peine de nullité (délai d’opposition et juridiction compétente).',
        deadline: '3 mois (caducité)'
      },
      {
        phase: '4. Opposition du débiteur (Nouveau délai)',
        detail: 'Sous l’AUPSRVE révisé, l’opposition est formée dans les 10 jours de la signification (vs 15 jours sous l’ancien texte de 1998).',
        deadline: '10 jours'
      },
      {
        phase: '5. Assignation à date fixe & Appel',
        detail: 'L’opposant assigne à comparaître dans les 30 jours à peine de déchéance. Le délai d’appel du jugement sur opposition est désormais réduit à 15 jours.',
        deadline: '30 j (assignation) / 15 j (appel)'
      }
    ],
    pitfalls: [
      'Confondre ancien texte (15 j opposition / 30 j appel) et texte révisé (10 j / 15 j) : vérifier la date d’introduction de la procédure (Art. 337).',
      'Omettre de signifier l’acte d’opposition à toutes les parties et au greffe.'
    ]
  },
  {
    id: 'proc-saisie-attr',
    matter: 'OHADA & Exécution',
    title: 'Saisie-attribution de créances & Contestation',
    legalBasis: 'AUPSRVE, Art. 153 à 172 & Loi n° 2007/001 (JCE)',
    summary:
      'Voie d’exécution permettant au créancier muni d’un titre exécutoire d’appréhender immédiatement les sommes détenues par un tiers (banque).',
    steps: [
      {
        phase: '1. Signification de l’acte de saisie au tiers saisi',
        detail: 'Vérifier la validité du titre exécutoire, le décompte distinct (principal, intérêts, frais) et recueillir la déclaration sur-le-champ du tiers saisi.'
      },
      {
        phase: '2. Dénonciation obligatoire au débiteur',
        detail: 'Dénoncer par huissier avec copie de l’acte de saisie et indication en caractères très apparents de la date exacte d’expiration du délai de contestation.',
        deadline: '8 jours (à peine de caducité)'
      },
      {
        phase: '3. Contestation par voie d’assignation',
        detail: 'Le débiteur saisit le JCE par assignation dans le délai franc d’1 mois, dénoncée le jour même au greffe et avec appel du tiers saisi.',
        deadline: '1 mois franc'
      },
      {
        phase: '4. Décision du JCE & Appel',
        detail: 'Le JCE statue dans les 30 jours. Appel possible sous 15 jours du prononcé (non suspensif sauf décision du Président de la CA).',
        deadline: '30 j (statuer) / 15 j (appel)'
      }
    ],
    pitfalls: [
      'Dépasser le délai de 8 jours pour dénoncer : caducité immédiate.',
      'Omettre l’appel du tiers saisi ou la date exacte d’expiration du délai d’1 mois dans la dénonciation.'
    ]
  },
  {
    id: 'proc-cs',
    matter: 'Cour Suprême & CCJA',
    title: 'Pourvoi en cassation devant la Cour Suprême du Cameroun',
    legalBasis: 'Loi n° 2006/016 modifiée par la Loi n° 2017/014',
    summary:
      'Recours extraordinaire tendant à censurer la violation de la loi ou les vices affectant un arrêt rendu en dernier ressort.',
    steps: [
      {
        phase: '1. Déclaration de pourvoi au greffe',
        detail: 'Former la déclaration au greffe de la juridiction qui a rendu la décision attaquée (vérifier d’abord que le litige ne relève pas exclusivement de la CCJA).',
        deadline: '10 j (pénal) / 30 j (civil)'
      },
      {
        phase: '2. Consignation & Constitution d’avocat',
        detail: 'Acquitter la consignation légale et constituer un avocat inscrit au Barreau du Cameroun (représentation obligatoire).'
      },
      {
        phase: '3. Rédaction & dépôt du mémoire ampliatif',
        detail: 'Développer des moyens de droit rigoureux rattachés à l’article 35 (incompétence, violation de la loi, défaut de motifs, dénaturation). Déposer timbré avec le nombre requis de copies.',
        deadline: '30 jours à compter de l’avis du greffe'
      },
      {
        phase: '4. Réplique & Orientation de la Chambre',
        detail: 'Suivre la communication du mémoire en défense et vérifier la section compétente (civile, commerciale, pénale, sociale, traditionnelle ou Section de Common Law créée en 2017).'
      }
    ],
    pitfalls: [
      'Laisser expirer le délai de 30 jours du mémoire ampliatif : déchéance automatique.',
      'Soulever de purs moyens de fait au lieu de moyens de droit (cas d’ouverture Art. 35).'
    ]
  },
  {
    id: 'proc-admin',
    matter: 'Administratif',
    title: 'Contentieux administratif : Recours gracieux & Saisine du TA',
    legalBasis: 'Loi n° 2006/022 du 29 déc. 2006 (Art. 17 & 51)',
    summary:
      'Étape obligatoire précontentieuse puis saisine juridictionnelle du Tribunal Administratif en annulation ou indemnisation.',
    steps: [
      {
        phase: '1. Recours gracieux préalable (RGP)',
        detail: 'Notifier un recours gracieux motivé à l’autorité auteur de l’acte ou à l’autorité habilitée à représenter la collectivité/établissement public.',
        deadline: '3 mois (excès de pouvoir)'
      },
      {
        phase: '2. Attente de la réponse de l’administration',
        detail: 'Conserver précieusement l’accusé de réception/notification. Le silence gardé pendant 3 mois vaut décision implicite de rejet.',
        deadline: '3 mois (silence = rejet)'
      },
      {
        phase: '3. Requête contentieuse devant le Tribunal Administratif',
        detail: 'Déposer la requête timbrée avec copies de l’acte attaqué, du RGP et de la preuve de notification/rejet.',
        deadline: '60 jours après rejet'
      },
      {
        phase: '4. Voies de recours devant la Chambre administrative (CS)',
        detail: 'Appel du jugement dans les 15 jours de sa notification ; pourvoi sous 10 jours sur une décision avant-dire-droit portant sur la compétence (Art. 51).'
      }
    ],
    pitfalls: [
      'Saisir le Tribunal Administratif avant l’expiration des 3 mois de silence (requête prématurée irrecevable).',
      'Saisir après l’expiration du délai de 60 jours suivant le rejet (forclusion).'
    ]
  },
  {
    id: 'proc-social',
    matter: 'Social',
    title: 'Litige individuel du travail (Conciliation & TPI social)',
    legalBasis: 'Code du travail (Loi n° 92/007 du 14 août 1992, Art. 139–140)',
    summary:
      'La phase amiable devant l’Inspecteur du travail est un préalable obligatoire avant toute action devant le Tribunal compétent en matière sociale.',
    steps: [
      {
        phase: '1. Vérifier la prescription',
        detail: 'Contrôler que les créances salariales et indemnités ne sont pas atteintes par la prescription triennale (3 ans).',
        deadline: '3 ans'
      },
      {
        phase: '2. Saisine de l’Inspecteur du travail du ressort',
        detail: 'Soumettre la réclamation écrite aux fins de tentative obligatoire de conciliation (Art. 139).',
      },
      {
        phase: '3. Procès-verbal de conciliation ou de non-conciliation',
        detail: 'En cas d’accord, PV exécutoire. En cas d’échec total ou partiel, obtenir le PV de non-conciliation ouvrant l’accès au tribunal (Art. 140).'
      },
      {
        phase: '4. Saisine du TPI (matière sociale) & Appel',
        detail: 'Le tribunal siège avec des assesseurs employeur/travailleur. Délai d’appel : 15 jours à compter du prononcé/notification.',
        deadline: '15 jours (appel)'
      }
    ],
    pitfalls: [
      'Saisir directement le tribunal sans procès-verbal de non-conciliation préalable de l’Inspecteur du travail.'
    ]
  },
  {
    id: 'proc-ccja',
    matter: 'Cour Suprême & CCJA',
    title: 'Pourvoi en cassation devant la CCJA (OHADA)',
    legalBasis: 'Traité OHADA & Règlement de procédure CCJA, Art. 28',
    summary:
      'Recours supranational obligatoire pour toute affaire tranchée en dernier ressort mettant en jeu un Acte Uniforme OHADA.',
    steps: [
      {
        phase: '1. Vérifier l’épuisement de l’appel',
        detail: 'La CCJA déclare irrecevable tout pourvoi direct contre un jugement de premier ressort susceptible d’appel.'
      },
      {
        phase: '2. Contrôler le délai de 2 mois',
        detail: 'Calculer rigoureusement le délai à compter de la signification ou de la notification de l’arrêt attaqué (+ délais de distance).',
        deadline: '2 mois'
      },
      {
        phase: '3. Constitution du dossier de pourvoi',
        detail: 'Mentionner la date de signification, joindre la décision attaquée, le mandat spécial de l’avocat, les statuts (si personne morale) et les pièces justificatives.'
      },
      {
        phase: '4. Transmission & suivi au greffe à Abidjan',
        detail: 'Vérifier les frais et l’élection de domicile conformément au Règlement de procédure de la CCJA.'
      }
    ],
    pitfalls: [
      'Omettre la mention expresse de la date de signification de la décision attaquée (irrecevabilité Art. 28).',
      'Se pourvoir par erreur devant la Cour Suprême nationale sur un moyen exclusivement OHADA.'
    ]
  }
];

export const FUNDAMENTAL_TEXTS: FundamentalText[] = [
  {
    ref: 'Loi n° 2006/015 du 29 déc. 2006',
    title: 'Organisation judiciaire au Cameroun',
    amendment: 'Modifiée et complétée par la Loi n° 2011/027 du 14 déc. 2011',
    scope: 'Compétences TPI (≤ 10 M), TGI (> 10 M) et Cours d’Appel',
    keyArticles: 'Art. 15 (TPI), Art. 18 (TGI), Art. 22 (Cour d’Appel)'
  },
  {
    ref: 'Loi n° 2006/016 du 29 déc. 2006',
    title: 'Organisation et fonctionnement de la Cour Suprême',
    amendment: 'Modifiée et complétée par la Loi n° 2017/014 du 12 juill. 2017',
    scope: 'Pourvois en cassation, Chambre judiciaire (Section Common Law), administrative et des comptes',
    keyArticles: 'Art. 35 (cas d’ouverture à cassation), délai mémoire ampliatif (30 j)'
  },
  {
    ref: 'Loi n° 2006/022 du 29 déc. 2006',
    title: 'Organisation et fonctionnement des Tribunaux Administratifs',
    scope: 'Contentieux administratif, recours gracieux préalable et délais',
    keyArticles: 'Art. 17 (RGP 3 mois + silence 3 mois + 60 j), Art. 51 (incompétence 10 j)'
  },
  {
    ref: 'Loi n° 2007/001 du 19 avr. 2007',
    title: 'Juge du contentieux de l’exécution (JCE)',
    scope: 'Compétence et délais en matière de difficultés d’exécution forcée',
    keyArticles: 'Art. 3 (statuer sous 30 j, appel sous 15 j non suspensif)'
  },
  {
    ref: 'Loi n° 92/008 du 14 août 1992',
    title: 'Exécution des décisions de justice',
    amendment: 'Modifiée par la Loi n° 97/018 du 7 août 1997',
    scope: 'Défenses à exécution provisoire et sursis à exécution',
    keyArticles: 'Art. 4 al. 8 (effet suspensif de la requête en défenses à exécution)'
  },
  {
    ref: 'AUPSRVE révisé (17 oct. 2023)',
    title: 'Acte uniforme OHADA portant procédures simplifiées de recouvrement et voies d’exécution',
    amendment: 'Remplace le texte de 1998 pour les procédures nouvelles (Art. 337)',
    scope: 'Injonction de payer, saisies-attributions, saisies-ventes, saisie immobilière',
    keyArticles: 'Art. 10 (10 j opposition), Art. 11 (30 j), Art. 15 (15 j appel), Art. 49, Art. 160 (8 j), Art. 170 (1 mois)'
  },
  {
    ref: 'Loi n° 2005/007 du 27 juill. 2005',
    title: 'Code de procédure pénale (CPP)',
    scope: 'Garde à vue, instruction, jugement, opposition, appel et pourvoi pénal',
    keyArticles: 'Art. 7 (computation), Art. 119–120 (GAV 48h), Art. 430 (opp. 10 j), Art. 440 (appel 10 j), Art. 477 (pourvoi)'
  },
  {
    ref: 'CPCC',
    title: 'Code de procédure civile et commerciale',
    scope: 'Règles de droit commun en matière civile et commerciale',
    keyArticles: 'Art. 14–15 (délais de distance), Art. 192 (appel 3 mois)'
  },
  {
    ref: 'Loi n° 92/007 du 14 août 1992',
    title: 'Code du travail',
    scope: 'Litiges individuels du travail, conciliation obligatoire et prescriptions',
    keyArticles: 'Art. 139–140 (tentative de conciliation préalable), prescription 3 ans'
  },
  {
    ref: 'Loi n° 2011/028 du 14 déc. 2011',
    title: 'Tribunal Criminel Spécial (TCS)',
    amendment: 'Modifiée par la Loi n° 2012/011 du 16 juill. 2012',
    scope: 'Détournement de biens publics ≥ 50 000 000 FCFA',
    keyArticles: 'Instruction max. 180 j, recours non-lieu partiel 72 h, sans appel au fond'
  },
  {
    ref: 'Loi n° 2017/012 du 12 juill. 2017',
    title: 'Code de justice militaire',
    scope: 'Organisation, compétence et procédure des Tribunaux Militaires',
    keyArticles: 'Infractions militaires, armes de guerre, terrorisme'
  },
  {
    ref: 'Loi n° 90/059 du 19 déc. 1990',
    title: 'Organisation de la profession d’Avocat',
    scope: 'Représentation, mandat, déontologie et discipline du Barreau du Cameroun',
    keyArticles: 'Constitution et exercice professionnel'
  },
  {
    ref: 'Règlement de procédure CCJA',
    title: 'Cour Commune de Justice et d’Arbitrage (OHADA)',
    scope: 'Pourvois en cassation relatifs aux Actes Uniformes OHADA',
    keyArticles: 'Art. 28 §1 (délai de 2 mois à compter de la signification)'
  }
];

/**
 * Generates clean Markdown summary of all practical guides so the lawyer
 * can download it as a justified 1.15 Word (.docx) courtroom reference!
 */
export function buildGuidesMarkdownExport(): string {
  const sections: string[] = [];

  sections.push('# MÉMENTO PRATIQUE : JURIDICTIONS, DÉLAIS & PROCÉDURES');
  sections.push(
    '> Référentiel synthétique (Droit camerounais & OHADA — Lois n° 2006/015 mod. 2011/027, n° 2006/016 mod. 2017/014, n° 2006/022, n° 2007/001, n° 92/008 mod. 97/018, AUPSRVE révisé 2023/2024). À vérifier systématiquement avec le texte officiel en vigueur, les jours fériés et les délais de distance.'
  );

  sections.push('## I. ARCHITECTURE ET COMPÉTENCE DES JURIDICTIONS');
  for (const j of JURISDICTION_GUIDES) {
    sections.push(`### ${j.name} (${j.shortName}) — ${j.level}`);
    sections.push(`**Base légale :** ${j.legalBasis}${j.amendment ? ` (${j.amendment})` : ''}`);
    if (j.monetaryThreshold) {
      sections.push(`**Seuil de compétence :** ${j.monetaryThreshold}`);
    }
    for (const c of j.competencies) {
      sections.push(`- ${c}`);
    }
    sections.push(`*Règle pratique : ${j.keyRules}*`);
  }

  sections.push('## II. TABLEAU DES DÉLAIS DE PROCÉDURE ET RECOURS');
  for (const d of DEADLINE_RULES) {
    sections.push(
      `- **${d.procedure}** (${d.matter}) : **${d.delayLabel}** — Point de départ : ${d.startPoint}. Réf. : ${d.legalRef}. Sanction : ${d.sanction}.${d.note ? ` Note : ${d.note}` : ''}`
    );
  }

  sections.push('## III. FICHES PROCÉDURES PAS À PAS');
  for (const p of PROCEDURE_CHECKLISTS) {
    sections.push(`### ${p.title} (${p.legalBasis})`);
    sections.push(p.summary);
    for (const s of p.steps) {
      sections.push(`- **${s.phase}**${s.deadline ? ` [${s.deadline}]` : ''} : ${s.detail}`);
    }
    if (p.pitfalls.length > 0) {
      sections.push('**Points de vigilance :**');
      for (const pit of p.pitfalls) {
        sections.push(`- ${pit}`);
      }
    }
  }

  sections.push('## IV. TEXTES FONDAMENTAUX DE RÉFÉRENCE');
  for (const t of FUNDAMENTAL_TEXTS) {
    sections.push(
      `- **${t.ref}** — ${t.title}${t.amendment ? ` (${t.amendment})` : ''} : ${t.scope}. Articles clés : ${t.keyArticles}.`
    );
  }

  return sections.join('\n\n');
}
