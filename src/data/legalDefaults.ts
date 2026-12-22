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

export const CLAUSE_STAGES = [
  'En-tête & Juridiction',
  'Désignation des parties',
  'Visas & Faits',
  'En la forme',
  'Au fond & Discussion',
  'Dispositif',
  'Clôture & Réserves',
  'Bordereau de pièces',
  'Clauses contractuelles',
] as const;

export type ClauseStage = (typeof CLAUSE_STAGES)[number];

export interface ContractClause {
  id: string;
  title: string;
  stage?: ClauseStage;
  sourceFreq?: string;
  text: string;
}

export const DEFAULT_CLAUSES: ContractClause[] = [
  // 1. EN-TÊTE & JURIDICTION (476/487 actes)
  {
    id: 'clause-entete-cs',
    stage: 'En-tête & Juridiction',
    sourceFreq: '476/487 actes',
    title: 'En-tête Cour Suprême / Chambre Judiciaire',
    text: `\n\nRÉPUBLIQUE DU CAMEROUN\nPaix — Travail — Patrie\n\nCOUR SUPRÊME DU CAMEROUN\nCHAMBRE JUDICIAIRE — SECTION {{section_juridiction}}\n- YAOUNDÉ -\n\nPourvoi N° {{numero_pourvoi}} · Dossier N° {{numero_dossier}}\n\n{{intitule_acte}}`
  },
  {
    id: 'clause-entete-fond',
    stage: 'En-tête & Juridiction',
    sourceFreq: '476/487 actes',
    title: 'En-tête Cour d’Appel / Tribunal (TPI / TGI)',
    text: `\n\nRÉPUBLIQUE DU CAMEROUN\nPaix — Travail — Patrie\n\n{{juridiction}}\nAudience du {{date_audience}} · Dossier RG N° {{numero_dossier}}\n\nÀ Monsieur le Premier Président / Monsieur le Président de {{juridiction}}\n\n{{intitule_acte}}`
  },
  {
    id: 'clause-entete-admin',
    stage: 'En-tête & Juridiction',
    sourceFreq: '476/487 actes',
    title: 'En-tête Administratif / Recours gracieux',
    text: `\n\nÀ L’ATTENTION DE {{autorite_destinataire}}\n\nObjet : {{objet_recours}}\nRéf. Décision contestée : {{reference_decision_admin}}\n\n{{intitule_acte}}`
  },
  {
    id: 'clause-entete-cabinet',
    stage: 'En-tête & Juridiction',
    sourceFreq: '476/487 actes',
    title: 'Cartouche Cabinet d’Avocats & Correspondance',
    text: `\n\nCABINET D’AVOCATS {{nom_cabinet}}\nAvocat au Barreau du Cameroun\nSiège : {{adresse_cabinet}} · Tél. : {{telephone_cabinet}} · Email : {{email_cabinet}}`
  },

  // 2. DÉSIGNATION DES PARTIES (313/487 actes)
  {
    id: 'clause-parties-contentieux',
    stage: 'Désignation des parties',
    sourceFreq: '313/487 actes',
    title: 'Désignation Contentieuse (POUR / CONTRE + Conseils)',
    text: `\n\nPOUR : {{demandeur_nom}}, domicilié(e) / ayant son siège à {{demandeur_domicile}}, ayant pour Conseil Maître {{avocat_demandeur}}, Avocat au Barreau du Cameroun ;\n\nCONTRE : {{defendeur_nom}}, domicilié(e) / ayant son siège à {{defendeur_domicile}}, ayant pour Conseil Maître {{avocat_defendeur}}, Avocat au Barreau du Cameroun ;`
  },
  {
    id: 'clause-parties-societe',
    stage: 'Désignation des parties',
    sourceFreq: '313/487 actes',
    title: 'Désignation Personne Morale (SARL / SA — OHADA)',
    text: `\n\nÀ LA REQUÊTE DE : La société {{societe_denomination}}, {{forme_sociale}} au capital de {{capital_social}}, immatriculée au RCCM sous le numéro {{numero_rccm}}, dont le siège social est sis à {{siege_social}}, agissant poursuites et diligences de son représentant légal en exercice domicilié ès qualités audit siège ;`
  },
  {
    id: 'clause-parties-consorts',
    stage: 'Désignation des parties',
    sourceFreq: '313/487 actes',
    title: 'Désignation Consorts / Ayants droit représentés',
    text: `\n\nPOUR : Les Consorts {{famille_consorts}}, pris en la personne de {{representant_consorts}}, agissant tant en son nom personnel qu’ès qualités de mandataire des co-héritiers / co-indivisaires, élisant domicile en l’Étude de Maître {{avocat_demandeur}} ;`
  },
  {
    id: 'clause-parties-contrat',
    stage: 'Désignation des parties',
    sourceFreq: '313/487 actes',
    title: 'Comparution Contractuelle (Entre les soussignés)',
    text: `\n\nENTRE LES SOUSSIGNÉS :\n\n1. {{partie_a_nom}}, {{partie_a_qualite}}, domicilié(e) à {{partie_a_adresse}}, ci-après désigné(e) « la Première Partie », D’UNE PART ;\n\n2. {{partie_b_nom}}, {{partie_b_qualite}}, domicilié(e) à {{partie_b_adresse}}, ci-après désigné(e) « la Seconde Partie », D’AUTRE PART.`
  },

  // 3. VISAS, FAITS & PROCÉDURE (138/487 actes)
  {
    id: 'clause-visas-ouverture',
    stage: 'Visas & Faits',
    sourceFreq: '399/487 actes',
    title: 'Formule d’ouverture & Visas procéduraux (Plaise à la Cour)',
    text: `\n\nPLAISE À {{juridiction_appel}}\n\n- Vu la décision / l’arrêt N° {{numero_decision_attaquee}} rendu(e) le {{date_decision_attaquee}} par {{juridiction_origine}} ;\n- Vu la déclaration d’appel / de pourvoi N° {{numero_recours}} du {{date_recours}} ;\n- Vu l’exploit de signification du ministère de Maître {{huissier_nom}}, Huissier de Justice, en date du {{date_signification}} ;`
  },
  {
    id: 'clause-faits-rappel',
    stage: 'Visas & Faits',
    sourceFreq: '138/487 actes',
    title: 'Exposé des faits et rappel de la procédure',
    text: `\n\nI. RAPPEL DES FAITS ET DE LA PROCÉDURE\n\nAttendu que {{expose_faits}} ;\n\nAttendu qu’à la suite de ce différend, {{partie_demandante}} a saisi {{juridiction_origine}}, laquelle a rendu la décision N° {{numero_decision_attaquee}} du {{date_decision_attaquee}} dont le dispositif suit :\n\n« {{extrait_dispositif_precedent}} »\n\nQue c’est contre cette décision que le présent recours est formé pour les motifs ci-après exposés.`
  },

  // 4. EN LA FORME — RECEVABILITÉ (175/487 actes)
  {
    id: 'clause-forme-recevabilite',
    stage: 'En la forme',
    sourceFreq: '175/487 actes',
    title: 'Recevabilité du recours dans les formes et délais légaux',
    text: `\n\nII. EN LA FORME : SUR LA RECEVABILITÉ\n\nAttendu qu’aux termes des dispositions légales en vigueur, le recours formé par {{demandeur_nom}} a été introduit dans les formes prescrites et avant l’expiration du délai légal à compter de la notification intervenue le {{date_signification}} ;\n\nAttendu que la consignation prévue par la loi a été régulièrement acquittée suivant quittance N° {{numero_quittance}} ;\n\nQu’il échet en conséquence de recevoir {{demandeur_nom}} en son présent acte / mémoire comme régulier en la forme.`
  },
  {
    id: 'clause-forme-irrecevabilite',
    stage: 'En la forme',
    sourceFreq: '175/487 actes',
    title: 'Exception d’irrecevabilité (Forclusion / Défaut de consignation)',
    text: `\n\nII. EN LA FORME : SUR L’IRRECEVABILITÉ DU RECOURS\n\nAttendu qu’à peine d’irrecevabilité d’ordre public, l’article {{article_procedure}} impose au demandeur de {{obligation_procedurale}} dans le délai impératif de {{delai_legal}} ;\n\nQu’en l’espèce, {{demandeur_adverse}} n’a pas satisfait à cette exigence légale ;\n\nQu’il plaira dès lors à la Juridiction de déclarer son recours purement et simplement irrecevable.`
  },
  {
    id: 'clause-forme-competence',
    stage: 'En la forme',
    sourceFreq: '175/487 actes',
    title: 'Exception d’incompétence matérielle ou territoriale (OHADA)',
    text: `\n\nSur l’incompétence de la juridiction saisie\n\nAttendu qu’en application des dispositions de l’Acte Uniforme OHADA {{acte_uniforme_vise}}, le contentieux relatif à {{objet_litige}} relève de la compétence exclusive de {{juridiction_competente}} ;\n\nQu’il convient en conséquence de se déclarer incompétent et de renvoyer les parties à mieux se pourvoir.`
  },

  // 5. AU FOND & DISCUSSION (361/487 actes)
  {
    id: 'clause-fond-cassation',
    stage: 'Au fond & Discussion',
    sourceFreq: '361/487 actes',
    title: 'Moyen de cassation (Violation de la loi / Défaut de base légale)',
    text: `\n\nIII. AU FOND : DISCUSSION JURIDIQUE\n\nA. SUR LE PREMIER MOYEN PRIS DE LA VIOLATION DE {{texte_loi_viole}}\n\nEn ce que l’arrêt / le jugement attaqué a cru devoir {{grief_decision}} ;\n\nAlors que selon les dispositions impératives de {{texte_loi_viole}}, {{regle_droit_applicable}} ;\n\nAttendu qu’en statuant comme ils l’ont fait, sans caractériser ni motiver en droit {{element_manquant}}, les juges du fond ont entaché leur décision d’un défaut de base légale manifeste et encouru la cassation / l’infirmation.\n\nB. SUR LE SECOND MOYEN TIRÉ DU DÉFAUT DE MOTIFS ET DE BASE LÉGALE\n\nAttendu qu’il est de principe constant que toute décision de justice doit être motivée en fait et en droit ;\n\nQu’en s’abstenant de répondre aux chefs péremptoires de conclusions régulièrement déposés par {{demandeur_nom}}, la décision entreprise encourt censure et annulation.`
  },
  {
    id: 'clause-fond-ohada',
    stage: 'Au fond & Discussion',
    sourceFreq: '361/487 actes',
    title: 'Moyen OHADA — Créance certaine, liquide et exigible (AUPSRVE)',
    text: `\n\nSur le recouvrement de la créance (Articles 1 et suivants AUPSRVE)\n\nAttendu que la créance réclamée à hauteur de {{montant_principal}} résulte de {{titre_creance}} et revêt un caractère certain, liquide et exigible au sens de l’article 1er de l’Acte Uniforme portant organisation des procédures simplifiées de recouvrement et des voies d’exécution ;\n\nQu’en dépit des mises en demeure régulières adressées les {{dates_relances}}, le débiteur demeure défaillant sans cause légitime.`
  },
  {
    id: 'clause-fond-social',
    stage: 'Au fond & Discussion',
    sourceFreq: '361/487 actes',
    title: 'Moyen Social — Rupture abusive & Indemnités de licenciement',
    text: `\n\nSur le caractère abusif de la rupture et les droits acquis\n\nAttendu que la rupture du contrat de travail intervenue le {{date_licenciement}} sans motif réel et sérieux ni respect de la procédure disciplinaire prévue par le Code du travail est manifestement abusive ;\n\nQu’il y a lieu d’allouer au travailleur :\n1. Indemnité compensatrice de préavis : {{montant_preavis}}\n2. Indemnité de licenciement : {{montant_indemnite_licenciement}}\n3. Dommages-intérêts pour licenciement abusif : {{montant_dommages_interets}}.`
  },
  {
    id: 'clause-fond-sursis',
    stage: 'Au fond & Discussion',
    sourceFreq: '361/487 actes',
    title: 'Moyen — Défenses à exécution provisoire / Sursis à exécution',
    text: `\n\nSur l’urgence et les conséquences manifestement excessives de l’exécution\n\nAttendu que l’exécution immédiate de la décision entreprise entraînerait pour le concluant des conséquences manifestement excessives et irréversibles en ce que {{prejudice_execution}} ;\n\nQue les moyens d’appel / de pourvoi invoqués sont sérieux et de nature à entraîner la réformation de la décision querellée ; qu’il échet d’ordonner les défenses à exécution provisoire.`
  },

  // 6. DISPOSITIF — PAR CES MOTIFS (263/487 actes)
  {
    id: 'clause-dispositif-principal',
    stage: 'Dispositif',
    sourceFreq: '263/487 actes',
    title: 'Dispositif complet (Principal, Subsidiaire & Dépens)',
    text: `\n\nPAR CES MOTIFS\nEt tous autres à déduire ou suppléer même d’office :\n\nPlaise à {{juridiction_appel}} de :\n\nEn la forme :\n- Recevoir {{demandeur_nom}} en son présent acte / recours comme régulier en la forme et fait dans les délais légaux ;\n\nAu fond :\n- Au principal : {{demande_principale}} ;\n- Subsidiairement : {{demande_subsidiaire}} ;\n- Condamner {{defendeur_nom}} au paiement de la somme de {{montant_principal}} outre {{montant_dommages_interets}} à titre de dommages-intérêts ;\n- Condamner {{partie_succombante}} aux entiers dépens dont distraction au profit de Maître {{avocat_demandeur}}, Avocat aux offres de droit.`
  },
  {
    id: 'clause-dispositif-execution',
    stage: 'Dispositif',
    sourceFreq: '263/487 actes',
    title: 'Dispositif — Exécution provisoire & Astreinte comminatoire',
    text: `\n\n- Ordonner l’exécution provisoire de la décision à intervenir nonobstant opposition ou appel et sans caution, vu l’urgence et le péril en la demeure ;\n- Assortir ladite condamnation d’une astreinte comminatoire de {{montant_astreinte}} par jour de retard à compter de la signification de la décision.`
  },
  {
    id: 'clause-dispositif-rejet',
    stage: 'Dispositif',
    sourceFreq: '263/487 actes',
    title: 'Dispositif en défense (Irrecevabilité & Rejet / Débouté)',
    text: `\n\nPAR CES MOTIFS\n\n- À titre principal : Déclarer le recours / l’action irrecevable pour défaut de qualité / forclusion ;\n- Subsidiairement au fond : Dire le demandeur non fondé en tous ses moyens et l’en débouter purement et simplement ;\n- Confirmer la décision entreprise en toutes ses dispositions et condamner l’appelant / demandeur aux entiers dépens.`
  },

  // 7. CLÔTURE, RÉSERVES & SIGNATURES (399/487 actes)
  {
    id: 'clause-cloture-judiciaire',
    stage: 'Clôture & Réserves',
    sourceFreq: '399/487 actes',
    title: 'Clôture judiciaire (Sous toutes réserves & Profonds respects)',
    text: `\n\nSOUS TOUTES RÉSERVES.\n\nPROFONDS RESPECTS.\n\nFait à {{ville_redaction}}, le {{date_acte}}.\n\nPour le Conseil,\nMaître {{avocat_demandeur}}`
  },
  {
    id: 'clause-cloture-signatures',
    stage: 'Clôture & Réserves',
    sourceFreq: '399/487 actes',
    title: 'Mentions de clôture & Signatures des Parties',
    text: `\n\nFait à {{ville_redaction}}, le {{date_acte}}, en {{nombre_exemplaires}} exemplaires originaux dont un pour chaque Partie.\n\nPour {{partie_a_nom}} (Lu et approuvé)        Pour {{partie_b_nom}} (Lu et approuvé)`
  },

  // 8. BORDEREAU DE PIÈCES JOINTES (88/487 actes)
  {
    id: 'clause-bordereau-judiciaire',
    stage: 'Bordereau de pièces',
    sourceFreq: '88/487 actes',
    title: 'Bordereau des pièces jointes (Contentieux & Appel/Cassation)',
    text: `\n\nBORDEREAU DES PIÈCES PRODUITES\n\nAffaire : {{demandeur_nom}} c/ {{defendeur_nom}} (Dossier N° {{numero_dossier}})\n\n1. Copie certifiée conforme de la décision attaquée N° {{numero_decision_attaquee}} en date du {{date_decision_attaquee}} ;\n2. Original de l’exploit de signification du ministère de Maître {{huissier_nom}}, Huissier de Justice, en date du {{date_signification}} ;\n3. Copie de l’acte de déclaration de recours / pourvoi N° {{numero_recours}} et quittance de consignation N° {{numero_quittance}} ;\n4. Pièces justificatives de la créance / du contrat : {{pieces_fond}} ;\n5. Correspondances, sommations et mises en demeure préalables : {{pieces_correspondances}}.\n\nSoit {{nombre_pieces}} pièces communiquées sous toutes réserves.`
  },
  {
    id: 'clause-bordereau-inventaire',
    stage: 'Bordereau de pièces',
    sourceFreq: '88/487 actes',
    title: 'Inventaire des pièces de fond & justificatifs comptables',
    text: `\n\nINVENTAIRE DES PIÈCES ANNEXÉES\n\n- Pièce N° 1 : Extrait RCCM / Pièce d’identité et pouvoirs du représentant légal ;\n- Pièce N° 2 : Contrat / Convention initiale signée le {{date_contrat}} ;\n- Pièce N° 3 : Décompte détaillé des sommes dues arrêté au {{date_arrete}} pour un total de {{montant_principal}} ;\n- Pièce N° 4 : Procès-verbal de constat / Mise en demeure du {{date_mise_en_demeure}}.\n\nCertifié sincère et véritable, le {{date_acte}}.`
  },

  // 9. CLAUSES CONTRACTUELLES HISTORIQUES
  {
    id: 'clause-nda',
    stage: 'Clauses contractuelles',
    title: 'Clause de Confidentialité',
    text: '\n\nARTICLE — CONFIDENTIALITÉ\nChacune des Parties s’engage à garder strictement confidentielles toutes les informations juridiques, financières, techniques ou commerciales recueillies dans le cadre de l’exécution du présent contrat, pendant toute sa durée et pendant une période de cinq (5) ans suivant son expiration.'
  },
  {
    id: 'clause-termination',
    stage: 'Clauses contractuelles',
    title: 'Clause de Résiliation',
    text: '\n\nARTICLE — RÉSILIATION POUR MANQUEMENT\nEn cas de manquement grave par l’une des Parties à l’une quelconque de ses obligations, l’autre Partie pourra résilier le présent contrat de plein droit trente (30) jours après l’envoi d’une mise en demeure par lettre recommandée avec accusé de réception demeurée infructueuse.'
  },
  {
    id: 'clause-law',
    stage: 'Clauses contractuelles',
    title: 'Loi Applicable & Juridiction',
    text: '\n\nARTICLE — LOI APPLICABLE ET COMPÉTENCE JURIDICTIONNELLE\nLe présent contrat est régi par le droit applicable au siège du rédacteur. Tout différend relatif à sa validité, son interprétation ou son exécution sera soumis, à défaut d’accord amiable dans un délai de trente (30) jours, à la compétence exclusive des tribunaux compétents.'
  },
  {
    id: 'clause-payment',
    stage: 'Clauses contractuelles',
    title: 'Modalités de Règlement',
    text: '\n\nARTICLE — HONORAIRES ET RÈGLEMENT\nLes sommes dues en exécution des présentes sont payables à trente (30) jours date de facture par virement bancaire. Tout retard de paiement entraînera de plein droit l’application de pénalités de retard exigibles sans rappel préalable.'
  },
  {
    id: 'clause-force',
    stage: 'Clauses contractuelles',
    title: 'Force Majeure',
    text: '\n\nARTICLE — FORCE MAJEURE\nAucune des Parties ne pourra être tenue responsable d’un retard ou d’un défaut d’exécution résultant d’un événement de force majeure présentant les caractères d’imprévisibilité, d’irrésistibilité et d’extériorité reconnus par la jurisprudence.'
  } ,  // 10. ORGANISATION JUDICIAIRE DU CAMEROUN (Lois N°2006/015, N°2006/016, TCS, CJM 2017)
  {
    id: 'clause-org-competence-tpi-tgi',
    stage: 'En-tête & Juridiction',
    sourceFreq: 'Cours d’Organisation Judiciaire',
    title: 'Compétence Matérielle TPI / TGI (Seuil 10.000.000 FCFA)',
    text: '\n\nCompétence d’attribution (Loi N°2006/015 du 29 décembre 2006)\nAttendu qu’aux termes des dispositions légales régissant l’organisation judiciaire au Cameroun, la compétence matérielle entre le Tribunal de Première Instance (TPI) et le Tribunal de Grande Instance (TGI) est répartie en fonction du taux du litige fixé à dix millions (10 000 000) FCFA pour les demandes chiffrées en matière civile, commerciale et sociale, le TGI connaissant des actions excédant ce montant ainsi que des matières exclusives (état des personnes, successions, immobilier immatriculé, procédures collectives);'
  },
  {
    id: 'clause-org-tcs-militaire',
    stage: 'Au fond & Discussion',
    sourceFreq: 'Cours d’Organisation Judiciaire',
    title: 'Rappel de Compétence Spéciale (TCS & Tribunal Militaire)',
    text: '\n\nSur la qualification et la compétence d’attribution rigoureuse\nAttendu que selon les lois applicables au Cameroun, le Tribunal Criminel Spécial (Loi N°2011/028 modifiée) connaît des détournements de biens publics et infractions connexes pour un préjudice supérieur ou égal à 50 000 000 FCFA, tandis que le Tribunal Militaire (Code de Justice Militaire 2017) connaît exclusivement des infractions militaires, de terrorisme et de sûreté de l’Etat dans le respect du principe de légalité des délits et des peines.'
  },
  {
    id: 'clause-org-double-degre',
    stage: 'En la forme',
    sourceFreq: 'Cours d’Organisation Judiciaire',
    title: 'Principe du Double Degré de Juridiction & Voies de Recours',
    text: '\n\nSur le respect du principe fondamental du double degré de juridiction\nAttendu que la règle du double degré de juridiction, d’ordre public et garantie par les conventions internationales ratifiées par le Cameroun, interdit toute demande nouvelle en appel et garantit l’examen de l’affaire par une juridiction supérieure composée de magistrats plus gradés conformément au tableau de concordance et au statut de la magistrature.'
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
