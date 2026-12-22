import React, { useRef, useState } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  BookOpen,
  Search,
  Layers,
  Wand2,
  Sparkles,
  FileText,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  Play,
  RotateCcw,
  Smartphone,
  Cloud,
  ExternalLink,
  ChevronRight,
  FileSignature,
  Scale
} from 'lucide-react';
import LegalGuidesPanel from './LegalGuidesPanel';

interface UserGuideProps {
  onNavigate: (section: 'dashboard' | 'acts' | 'builder' | 'contracts' | 'cases' | 'settings') => void;
  onOpenWizard: () => void;
  totalActs: number;
  totalTemplates: number;
  totalClauses: number;
}

interface StepItem {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  keyPoints: string[];
  tips: string;
  ctaText: string;
  action: () => void;
  secondaryCta?: {
    text: string;
    action: () => void;
  };
}

export default function UserGuideSection({
  onNavigate,
  onOpenWizard,
  totalActs,
  totalTemplates,
  totalClauses
}: UserGuideProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'droit' | 'search' | 'templates' | 'wizard' | 'predictive' | 'clauses' | 'export' | 'variables'>('all');
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const legalGuidesRef = useRef<HTMLDivElement | null>(null);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const guideContainerRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadPdfNotice = async () => {
    if (!guideContainerRef.current) return;
    setIsExportingPdf(true);
    try {
      const canvas = await html2canvas(guideContainerRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: 1200
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      let heightLeft = pdfHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pdf.internal.pageSize.getHeight();

      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();
      }

      pdf.save('Notice_Utilisation_JurisActe_OHADA.pdf');
    } catch (err) {
      console.error(err);
      window.print();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const openLegalGuides = () => {
    setActiveTab('droit');
    setTimeout(() => {
      legalGuidesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  // Interactive Bracket Replacer Playground state
  const [testNomDemandeur, setTestNomDemandeur] = useState('Société ALPHA SARL');
  const [testNomDefendeur, setTestNomDefendeur] = useState('Monsieur Jean DUPONT');
  const [testVille, setTestVille] = useState('Abidjan');
  const [testDate, setTestDate] = useState('18 décembre 2026');
  const [testMontant, setTestMontant] = useState('15 000 000 FCFA');

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const steps: StepItem[] = [
    {
      id: 'search',
      number: 1,
      title: 'Explorer & Rechercher parmi les 487 Actes',
      subtitle: 'Trouvez immédiatement le précédent judiciaire ou l’acte correspondant à votre dossier.',
      badge: 'Recherche plein texte',
      description:
        'La base de données contient 487 actes complets (assignations, requêtes, conclusions, mémoires, ordonnances). Vous pouvez filtrer en un clic par matière, tribunal ou statut procédural.',
      keyPoints: [
        'Saisissez un mot-clé (ex: "expulsion", "référé", "caution", "licenciement", "hypothèque") dans la barre de recherche.',
        'Filtrez par statut ("Brouillon", "En révision", "Finalisé") ou par juridiction.',
        'Cliquez sur l’onglet "Aperçu & Impression" pour prévisualiser la mise en page judiciaire standard.',
        'Utilisez le bouton "Dupliquer" pour partir d’un acte existant sans écraser l’original.'
      ],
      tips: 'Conseil pratique : Tous les actes sont stockés localement sur votre ordinateur ou synchronisés dans votre Cloud JuriAct sécurisé.',
      ctaText: 'Accéder aux 487 actes juridiques',
      action: () => onNavigate('acts')
    },
    {
      id: 'templates',
      number: 2,
      title: 'Utiliser les 487 Modèles Standards & 460 Formulaires OHADA Sociétés',
      subtitle: 'Tous les noms propres, villes et champs sociétaires sont standardisés entre crochets.',
      badge: '947 modèles & formulaires',
      description:
        'Chaque modèle ou formulaire OHADA (SNC, SCS, SARL, SARLU, SA, SAU, SAS, SASU, SEP, GIE) comporte des variables explicites entre crochets comme [Nom du Demandeur], [dénomination sociale], [Ville] ou [date]. Les trames juridiques et dispositions OHADA sont scrupuleusement conservées.',
      keyPoints: [
        'Rendez-vous dans la section "Construction" pour parcourir et filtrer les 487 modèles et 460 formulaires OHADA.',
        'Filtrez par catégorie ("Sociétés commerciales & GIE (OHADA)"), forme sociale (SARL, SA, SAS, GIE…) ou phase de vie.',
        'Remplissez le formulaire interactif ou cliquez sur "Créer un acte" pour l’ouvrir dans l’éditeur.',
        'Exportez un modèle (.md/.json/.docx) ou téléchargez le catalogue filtré en archive ZIP.'
      ],
      tips: 'Règle des crochets : Il vous suffit de remplacer le texte situé entre crochets via l’onglet "Remplir & Générer".',
      ctaText: 'Ouvrir les modèles & formulaires OHADA',
      action: () => onNavigate('builder')
    },
    {
      id: 'wizard',
      number: 3,
      title: 'Rédiger pas à pas avec l’Assistant Judiciaire',
      subtitle: 'Ne sautez aucune mention obligatoire grâce au parcours guidé en 8 étapes procédurales.',
      badge: 'Assistant interactif',
      description:
        'L’Assistant pas à pas (Wizard) vous prend par la main du début à la fin de la rédaction. Il découpe l’acte selon les 8 étapes canoniques de la pratique judiciaire pour garantir un acte irréprochable.',
      keyPoints: [
        'Étape 1 : En-tête & Juridiction (Tribunal compétent, date, mentions de l’enrôlement).',
        'Étape 2 : Désignation des parties (Demandeur, Défendeur, constitution d’avocat).',
        'Étape 3 : Visas & Exposé des Faits (Chronologie factuelle et pièces de fondation).',
        'Étape 4 : En la forme (Recevabilité, compétence, forclusion, délais).',
        'Étape 5 : Au fond & Discussion (Moyens de droit, textes applicables, jurisprudence).',
        'Étape 6 : Dispositif (Par ces motifs : prétentions précises et chiffrées).',
        'Étape 7 : Clôture & Réserves (Sous toutes réserves, dépens, formule finale).',
        'Étape 8 : Bordereau de pièces (Numérotation rigoureuse des pièces communiquées).'
      ],
      tips: 'À chaque étape, cliquez sur une clause recommandée pour l’insérer instantanément dans votre brouillon.',
      ctaText: 'Lancer l’Assistant pas à pas',
      action: () => onOpenWizard()
    },
    {
      id: 'predictive',
      number: 4,
      title: 'Exploiter le Préremplissage Prédictif',
      subtitle: 'L’avocat efface, modifie, copie-colle ou conserve en l’état au gré de ses besoins.',
      badge: 'Flexibilité totale',
      description:
        'Lorsque vous rédigez ou modifiez un acte, un panneau d’assistance prédictive apparaît au sommet de l’éditeur. Il vous suggère automatiquement des canevas de dispositifs et de motifs en fonction du type d’acte (Référé, Fond, Recours).',
      keyPoints: [
        'Bouton "Appliquer la suggestion" : Préremplit le dispositif avec la structure type recommandée.',
        'Bouton "Copier la clause" : Copie la suggestion dans votre presse-papier pour la coller exactement là où vous le désirez.',
        'Conserver ou effacer : Vous êtes libre de tout effacer d’une seule touche ou de ne conserver que la formule liminaire.',
        'Historique de sauvegarde : Vos modifications manuelles sont automatiquement enregistrées pour éviter toute perte de travail.'
      ],
      tips: 'Le préremplissage est purement indicatif : il ne remplace jamais le pouvoir de décision et la signature de l’avocat.',
      ctaText: 'Voir un acte avec préremplissage',
      action: () => onNavigate('acts')
    },
    {
      id: 'clauses',
      number: 5,
      title: 'Piocher dans la Bibliothèque des 29 Clauses-Types',
      subtitle: 'Des clauses rédigées par des praticiens et classées selon les 8 étapes procédurales.',
      badge: '29 clauses certifiées',
      description:
        'Ne réinventez pas les formules juridiques usuelles. La bibliothèque contient 29 clauses procédurales éprouvées, prêtes à être injectées dans vos écritures.',
      keyPoints: [
        'En-tête : Mentions du Tribunal de Première Instance, assignation à jour fixe, référé d’heure à heure.',
        'Désignation : Sociétés commerciales avec immatriculation RCCM, personnes physiques, élection de domicile.',
        'En la forme : Exception d’incompétence, recevabilité de l’action, nullité d’exploit d’huissier.',
        'Au fond : Responsabilité contractuelle, inexécution manifeste, trouble manifestement illicite, urgence.',
        'Dispositif : Débouter de toutes fins et conclusions, exécution provisoire sur minute, condamnation aux dépens (article 700).'
      ],
      tips: 'Dans l’éditeur d’acte, cliquez sur l’onglet "Clauses" pour filtrer par étape et ajouter une clause en un seul clic.',
      ctaText: 'Consulter la bibliothèque de clauses',
      action: () => onNavigate('acts')
    },
    {
      id: 'export',
      number: 6,
      title: 'Exporter, Imprimer et Travailler Hors-ligne (PWA)',
      subtitle: 'Imprimez pour le tribunal, exportez en Markdown/Word et travaillez même sans réseau.',
      badge: 'Impression & Mode Hors-ligne',
      description:
        'L’application fonctionne à 100% sans connexion internet grâce au Service Worker PWA. Vos actes peuvent être exportés dans tous les formats du cabinet.',
      keyPoints: [
        'Impression directe (Ctrl+P / Cmd+P) : Feuille de style dédiée épurée sans barre de menu ni boutons pour un tirage papier parfait.',
        'Export Markdown (.md) : Idéal pour vos archives pérennes ou pour réinjecter dans un traitement de texte.',
        'Export Fiche texte (.txt) : Format brut universel pour copie immédiate.',
        'Mode Hors-ligne : Rédigez dans l’avion ou dans la salle des pas perdus du tribunal ; la synchronisation s’opère dès le retour du réseau.'
      ],
      tips: 'Pensez à cliquer sur "Installer l’application" dans votre navigateur pour disposer d’un raccourci sur votre bureau ou mobile.',
      ctaText: 'Vérifier la sauvegarde & synchronisation',
      action: () => onNavigate('settings')
    }
  ];

  const filteredSteps = activeTab === 'all' ? steps : steps.filter((s) => s.id === activeTab);

  const sampleTemplateRaw = `TRIBUNAL DE PREMIERE INSTANCE DE [Ville]
AUDIENCE DES REFERES DU [Date]

L'AN DEUX MILLE VINGT-SIX ET LE [Date]

A LA REQUETE DE :
La [Nom du Demandeur], ayant son siège social à [Ville],
représentée par son Conseil Maître [Nom de l'Avocat] ;

CONTRE :
La [Nom du Défendeur], demeurant à [Ville] ;

PLAISE AU TRIBUNAL :
Attendu qu'il y a urgence caractérisée...
PAR CES MOTIFS :
Condamner la partie défenderesse au paiement de la somme provisionnelle de [Montant]...`;

  const sampleReplaced = sampleTemplateRaw
    .replace(/\[Nom du Demandeur\]/g, testNomDemandeur || '[Nom du Demandeur]')
    .replace(/\[Nom du Défendeur\]/g, testNomDefendeur || '[Nom du Défendeur]')
    .replace(/\[Ville\]/g, testVille || '[Ville]')
    .replace(/\[Date\]/g, testDate || '[Date]')
    .replace(/\[Montant\]/g, testMontant || '[Montant]')
    .replace(/\[Nom de l'Avocat\]/g, 'Maître Koffi & Associés');

  return (
    <div className="space-y-8 pb-16">
      {/* Hero Notice */}
      <div className="bg-gradient-to-br from-[#1e3a8a] to-[#0f245c] text-white rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-blue-100 text-xs font-semibold uppercase tracking-wider mb-3">
            <BookOpen className="h-3.5 w-3.5" />
            Guide Pratique du Praticien
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Notice d’utilisation pas à pas
          </h2>
          <p className="mt-2 text-blue-100 text-sm sm:text-base leading-relaxed">
            Bienvenue dans JurisActe. Ce guide vous détaille le fonctionnement complet de l'application
            pour que vous ne vous perdiez plus jamais. De la sélection parmi les <strong>{totalActs || 487} actes sources</strong>,
            les <strong>487 modèles standards</strong> et les <strong>460 formulaires OHADA Sociétés &amp; GIE</strong>, jusqu'à la rédaction assistée et l'impression pour l'audience.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenWizard}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-xs sm:text-sm shadow-sm transition-colors"
            >
              <Wand2 className="h-4 w-4 shrink-0" />
              <span>Lancer l’Assistant pas à pas</span>
            </button>
            <button
              type="button"
              onClick={openLegalGuides}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 font-semibold text-xs sm:text-sm shadow-sm transition-colors"
            >
              <Scale className="h-4 w-4 shrink-0" />
              <span>Délais, Juridictions & Procédures</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm transition-colors"
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>Voir les modèles & formulaires OHADA</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Banner */}
        <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums">{totalActs || 487}</div>
            <div className="text-xs text-blue-200 mt-0.5">Actes juridiques indexés</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums">{totalTemplates || 947}</div>
            <div className="text-xs text-blue-200 mt-0.5">Modèles & formulaires OHADA</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums">{totalClauses || 29}</div>
            <div className="text-xs text-blue-200 mt-0.5">Clauses-types procédurales</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums">8</div>
            <div className="text-xs text-blue-200 mt-0.5">Étapes du parcours guidé</div>
          </div>
        </div>
      </div>

      {/* Navigation Filter Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center gap-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'all'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Vue d’ensemble (Tout afficher)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('droit')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 text-left ${
            activeTab === 'droit'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'bg-blue-50 text-[#1e3a8a] border border-blue-200 hover:bg-blue-100'
          }`}
        >
          <Scale className="h-3.5 w-3.5 shrink-0" />
          <span>Guides Délais, Juridictions & Procédures</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'search'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          1. Rechercher un acte
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'templates'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          2. Modèles & Formulaires OHADA
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wizard')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'wizard'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          3. Assistant pas à pas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('predictive')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'predictive'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          4. Préremplissage prédictif
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('clauses')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'clauses'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          5. 29 Clauses procédurales
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('export')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'export'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          6. Export & Impression
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('variables')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'variables'
              ? 'bg-[#1e3a8a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Simulateur de Crochets [Variables]
        </button>
      </div>

      {/* Practical Legal Guides: Jurisdictions, Deadlines & Procedures (Cameroon & OHADA) */}
      {(activeTab === 'all' || activeTab === 'droit') && (
        <div ref={legalGuidesRef} className="scroll-mt-4">
          <LegalGuidesPanel />
        </div>
      )}

      {/* Main Steps Grid */}
      {activeTab !== 'variables' && activeTab !== 'droit' && (
        <div className="space-y-6">
          {filteredSteps.map((step) => (
            <div
              key={step.id}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs transition-all hover:border-slate-300"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#1e3a8a] border border-blue-200 flex items-center justify-center font-bold text-base shrink-0">
                    {step.number}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
                      <span className="text-xs px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium border border-slate-200">
                        {step.badge}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{step.subtitle}</p>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed">{step.description}</p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={step.action}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#152a65] text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-xs"
                  >
                    <span>{step.ctaText}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Step Checklist points */}
              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {step.keyPoints.map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>

              {/* Tip Box */}
              <div className="mt-4 p-3 rounded-lg bg-blue-50/70 border border-blue-100 text-xs text-[#1e3a8a] flex items-center gap-2">
                <HelpCircle className="h-4 w-4 shrink-0 text-[#1e3a8a]" />
                <span className="font-medium">{step.tips}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Bracket Replacer Playground */}
      {(activeTab === 'all' || activeTab === 'variables') && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 mb-1">
                <Sparkles className="h-3 w-3" />
                Atelier interactif pour l'avocat
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Simulateur de remplacement des mentions entre crochets [ ... ]
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Testez en direct comment vos fiches de modèles standards s'adaptent instantanément à votre dossier client.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setTestNomDemandeur('Société ALPHA SARL');
                setTestNomDefendeur('Monsieur Jean DUPONT');
                setTestVille('Abidjan');
                setTestDate('18 décembre 2026');
                setTestMontant('15 000 000 FCFA');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser l'exemple
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Input variables */}
            <div className="space-y-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                1. Renseignez les coordonnées de l'affaire
              </h4>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Demandeur (<code className="text-xs bg-slate-200 px-1 py-0.5 rounded text-blue-900">[Nom du Demandeur]</code>)
                </label>
                <input
                  type="text"
                  value={testNomDemandeur}
                  onChange={(e) => setTestNomDemandeur(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                  placeholder="Ex: Société ALPHA SARL"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Défendeur (<code className="text-xs bg-slate-200 px-1 py-0.5 rounded text-blue-900">[Nom du Défendeur]</code>)
                </label>
                <input
                  type="text"
                  value={testNomDefendeur}
                  onChange={(e) => setTestNomDefendeur(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                  placeholder="Ex: Monsieur Jean DUPONT"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ville (<code className="text-xs bg-slate-200 px-1 py-0.5 rounded text-blue-900">[Ville]</code>)
                  </label>
                  <input
                    type="text"
                    value={testVille}
                    onChange={(e) => setTestVille(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                    placeholder="Ex: Abidjan"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date d'audience (<code className="text-xs bg-slate-200 px-1 py-0.5 rounded text-blue-900">[Date]</code>)
                  </label>
                  <input
                    type="text"
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                    placeholder="Ex: 18 décembre 2026"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Montant réclamé (<code className="text-xs bg-slate-200 px-1 py-0.5 rounded text-blue-900">[Montant]</code>)
                </label>
                <input
                  type="text"
                  value={testMontant}
                  onChange={(e) => setTestMontant(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                  placeholder="Ex: 15 000 000 FCFA"
                />
              </div>
            </div>

            {/* Live rendered text */}
            <div className="space-y-3 bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    2. Rendu instantané prêt pour signature
                  </h4>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(sampleReplaced, 'sim')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                  >
                    {copiedSnippet === 'sim' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier l'extrait</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                  {sampleReplaced}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Variables remplacées sans altérer le style juridique</span>
                <button
                  type="button"
                  onClick={() => onNavigate('builder')}
                  className="text-xs font-semibold text-[#1e3a8a] hover:underline inline-flex items-center gap-1"
                >
                  Accéder aux modèles &amp; formulaires OHADA
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Frequently Asked Questions / Dépannage */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-[#1e3a8a]" />
          <h3 className="text-base font-bold text-slate-900">
            Foire Aux Questions & Conseils Pratiques pour l'Avocat
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-slate-900">
              Pourquoi l'acte affiche-t-il "5 clauses modifiées" lors de l'enregistrement ?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Tout acte juridique régulier repose sur au moins 5 étapes canoniques obligatoires : l'En-tête, la Désignation des parties, l'Exposé des faits, la Discussion au fond et le Dispositif. Lorsque vous enregistrez un acte, ces 5 sections fondamentales sont enregistrées de concert pour garantir qu'aucune mention obligatoire ne soit omise.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-slate-900">
              Puis-je utiliser l'application au tribunal sans internet ?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Oui, à 100%. Grâce au Service Worker PWA, l'intégralité des {totalActs || 487} actes, des 487 modèles, des 460 formulaires OHADA Sociétés &amp; GIE et de l'assistant de rédaction fonctionne hors-ligne. Vos modifications sont stockées dans le cache sécurisé de votre navigateur et se synchroniseront automatiquement si vous vous connectez à votre compte JuriAct.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-slate-900">
              Comment imprimer sans afficher les boutons et menus de l'application ?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Il vous suffit de cliquer sur le bouton "Imprimer / PDF" dans l'onglet Aperçu d'un acte ou d'utiliser le raccourci clavier <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono">Ctrl+P</kbd> (<kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono">Cmd+P</kbd> sur Mac). La feuille de style masque automatiquement tous les panneaux, boutons et bandeaux pour ne restituer que le texte juridique officiel.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-slate-900">
              Comment exporter les modèles standards et formulaires OHADA d'un coup ?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Dans la section "Construction", filtrez si besoin par catégorie ou forme sociale puis cliquez sur le bouton "Télécharger (.zip)". Vous recevrez une archive complète contenant chaque modèle au format Markdown (.md) et JSON, prêts pour vos classeurs numériques de cabinet ou vos partages confraternels.
            </p>
          </div>
        </div>
      </div>

      {/* Contact & Support reminder */}
      <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-[#1e3a8a] shrink-0" />
          <div>
            <div className="text-xs font-bold text-slate-900">Sécurité & Confidentialité Déontologique</div>
            <div className="text-xs text-slate-600 mt-0.5">
              Aucune donnée de vos clients n'est partagée. Le préremplissage et l'anonymisation s'exécutent en local sur votre poste.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="px-3.5 py-2 rounded-lg bg-[#1e3a8a] hover:bg-[#152a65] text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs"
        >
          Retour au Tableau de bord
        </button>
      </div>
    </div>
  );
}
