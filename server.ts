import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

// Initialize Gemini API client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.post('/api/analyze-apk', async (req, res) => {
    try {
      const { appName, description, fileContent, fileName } = req.body;

      const prompt = `You are an expert Android APK and Progressive Web App (PWA) architect.
Analyze the provided Android APK metadata or app description and design a complete, optimized PWA specification.

App Name Input: ${appName || fileName || 'Unknown APK'}
Description / Details: ${description || 'No description provided'}
File attached: ${fileContent ? 'Yes (binary/base64 simulation)' : 'No'}

Return a valid JSON object with the following fields:
{
  "name": "Full App Name (e.g. FitPulse Pro)",
  "short_name": "ShortName (max 12 chars)",
  "description": "Engaging 1-2 sentence description for PWA metadata",
  "theme_color": "#2563eb",
  "background_color": "#ffffff",
  "display": "standalone",
  "start_url": "/",
  "scope": "/",
  "suggestedIconEmoji": "⚡",
  "suggestedCategory": "Productivity | Health | Games | Finance | Utilities",
  "features": ["Offline mode", "Push notifications", "Fast caching", "Background sync"],
  "sampleCode": "// Sample web app component logic generated from APK concept",
  "customJs": "console.log('App initialized from APK metadata');"
}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
      });

      let jsonText = interaction.output_text?.trim() || '{}';
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      const pwaSpec = JSON.parse(jsonText);
      res.json({ success: true, pwaSpec });
    } catch (error: any) {
      console.error('Error analyzing APK:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to analyze APK metadata.',
      });
    }
  });

  app.post('/api/ai-chat', async (req, res) => {
    try {
      const { prompt, currentSpec } = req.body;

      const systemInstruction = `You are APK2PWA AI Assistant, helping developers convert Android APK applications into high-performance Progressive Web Apps. Provide helpful, precise guidance and JSON updates when requested.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Current PWA Spec: ${JSON.stringify(currentSpec)}\n\nUser Request: ${prompt}`,
        system_instruction: systemInstruction,
        store: false,
      });

      res.json({ success: true, response: interaction.output_text });
    } catch (error: any) {
      console.error('AI Chat error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/build-standard-template', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
      if (!apiKey) {
        return res.status(500).json({
          success: false,
          error: 'Clé API Gemini serveur manquante (GEMINI_API_KEY).',
        });
      }

      const {
        targetTitle,
        category,
        instructions,
        sourceActs,
        clausesContext,
      } = req.body as {
        targetTitle?: string;
        category?: string;
        instructions?: string;
        sourceActs?: Array<{
          id?: string;
          title?: string;
          reference?: string;
          category?: string;
          client?: string;
          content?: string;
        }>;
        clausesContext?: Array<{ stage?: string; title?: string; body?: string }>;
      };

      if (
        (!Array.isArray(sourceActs) || sourceActs.length === 0) &&
        (!Array.isArray(clausesContext) || clausesContext.length === 0)
      ) {
        return res.status(400).json({
          success: false,
          error: 'Sélectionnez au moins un acte source ou une clause-type pour construire le modèle standard.',
        });
      }

      const allowedCategories = [
        'Actes préalables',
        'OHADA & Recouvrement',
        'Civil & Statut personnel',
        'Pénal',
        'Administratif & Foncier',
        'Social & Travail',
        'Cassation & Mémoires',
        'Contrats & Autre',
      ];

      const selectedSources = (sourceActs || []).slice(0, 6);
      const maxCharsPerSource = Math.max(3500, Math.floor(32000 / Math.max(1, selectedSources.length)));

      const sourcesBlock = selectedSources
        .map((src, idx) => {
          const snippet = String(src.content || '').trim().slice(0, maxCharsPerSource);
          return [
            `=== SOURCE ${idx + 1} ===`,
            `Titre: ${src.title || 'Sans titre'}`,
            `Référence: ${src.reference || 'N/A'}`,
            `Catégorie: ${src.category || 'Non classée'}`,
            `Parties/Client: ${src.client || 'N/A'}`,
            `Contenu:`,
            snippet,
          ].join('\n');
        })
        .join('\n\n');

      const clausesBlock =
        Array.isArray(clausesContext) && clausesContext.length > 0
          ? '\n\nCLAUSES-TYPES RETENUES PAR ÉTAPE (DE L’EN-TÊTE AU BORDEREAU DE PIÈCES) :\n' +
            clausesContext
              .slice(0, 18)
              .map(
                (c, idx) =>
                  `- [${idx + 1}${c.stage ? ` · ${c.stage}` : ''}] ${c.title || 'Clause'}: ${String(c.body || '').slice(0, 1200)}`
              )
              .join('\n')
          : '';

      const systemInstruction = `Tu es un juriste rédacteur principal spécialisé en droit OHADA, droit camerounais et procédure francophone (civil, commercial, recouvrement, social, administratif, pénal et cassation).

Ta mission est d'analyser intelligemment les actes juridiques existants et les clauses-types retenues afin de CONSTRUIRE UN MODÈLE STANDARD RÉUTILISABLE, structuré en Markdown propre et prêt à être rempli ou téléchargé.

Règles impératives :
1. Respecte strictement la progression procédurale complète d'un acte de bout en bout selon sa nature :
   - 1) En-tête & Juridiction (République, Cour/Tribunal, Pourvoi/Dossier N°, Intitulé de l'acte)
   - 2) Désignation des parties (POUR / CONTRE ou Comparution avec Conseils / RCCM)
   - 3) Visas procéduraux & Rappel des faits et de la procédure
   - 4) En la forme (recevabilité, délais, consignation ou exceptions)
   - 5) Au fond (moyens de droit et discussion juridique)
   - 6) Dispositif (« PAR CES MOTIFS », demandes principales, subsidiaires, dépens)
   - 7) Clôture & Réserves (« SOUS TOUTES RÉSERVES », « PROFONDS RESPECTS », lieu, date, signature)
   - 8) Bordereau de pièces jointes (inventaire numéroté des pièces produites)
2. Remplace TOUTES les données nominatives et spécifiques aux dossiers d'origine (noms des parties, avocats, dates précises, montants, numéros de dossier/RCCM/pourvoi, adresses, juridictions spécifiques si variables, faits propres) par des variables explicites entre doubles accolades en snake_case ASCII : ex. {{demandeur_nom}}, {{demandeur_domicile}}, {{defendeur_nom}}, {{juridiction}}, {{date_acte}}, {{montant_principal}}, {{expose_faits}}.
3. Déclare CHAQUE variable utilisée dans le champ "fields" avec un libellé clair en français, un type adapté ("text", "textarea", "date", "number", "select"), une section logique ("En-tête & Juridiction", "Parties", "Faits & Procédure", "Moyens & Dispositif", "Bordereau de pièces"), un placeholder réaliste et required (boolean).
4. Propose 3 à 6 clauses ou paragraphes optionnels pertinents dans "optionalClauses" couvrant différentes étapes (ex. recevabilité/exception en la forme, exécution provisoire/astreinte, dommages-intérêts/dépens, bordereau détaillé des pièces), pouvant eux-mêmes contenir des {{variables}}.
5. Rédige "body" en Markdown structuré (#, ##, **gras**, listes numérotées) sans artefacts de numérisation (-- page N --, numéros de page isolés, fautes manifestes de césure).
6. Le champ "category" doit être STRICTEMENT l'une des valeurs suivantes : ${allowedCategories.join(' | ')}.`;

      const userPrompt = [
        targetTitle ? `Intitulé souhaité pour le modèle standard : ${targetTitle}` : 'Propose un intitulé standard clair et professionnel.',
        category && allowedCategories.includes(category)
          ? `Catégorie cible souhaitée : ${category}`
          : 'Déduis la catégorie juridique la plus exacte.',
        instructions ? `Directives de construction du praticien : ${instructions}` : '',
        '',
        'ACTES SOURCES À ANALYSER ET FUSIONNER :',
        sourcesBlock,
        clausesBlock,
      ]
        .filter(Boolean)
        .join('\n');

      const responseSchema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: { type: 'string' },
          referenceCode: { type: 'string' },
          description: { type: 'string' },
          sourceSynthesisNote: { type: 'string' },
          body: { type: 'string' },
          fields: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                label: { type: 'string' },
                type: { type: 'string' },
                section: { type: 'string' },
                placeholder: { type: 'string' },
                required: { type: 'boolean' },
              },
              required: ['key', 'label', 'type', 'section', 'placeholder', 'required'],
            },
          },
          optionalClauses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                title: { type: 'string' },
                body: { type: 'string' },
                defaultEnabled: { type: 'boolean' },
              },
              required: ['key', 'title', 'body', 'defaultEnabled'],
            },
          },
        },
        required: [
          'title',
          'category',
          'referenceCode',
          'description',
          'sourceSynthesisNote',
          'body',
          'fields',
          'optionalClauses',
        ],
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: userPrompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: responseSchema,
        },
      });

      let jsonText = interaction.output_text?.trim() || '';
      if (!jsonText) {
        return res.status(502).json({
          success: false,
          error: 'Le modèle n’a renvoyé aucun contenu.',
        });
      }
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsed = JSON.parse(jsonText);

      // Normalize fields & ensure every {{placeholder}} in body/clauses is represented in fields
      const rawFields = Array.isArray(parsed.fields) ? parsed.fields : [];
      const allowedFieldTypes = new Set(['text', 'textarea', 'date', 'number', 'select']);
      const normalizedFields = rawFields
        .filter((f: any) => f && typeof f.key === 'string' && f.key.trim())
        .map((f: any) => ({
          key: String(f.key).trim().replace(/[^a-zA-Z0-9_]/g, '_'),
          label: String(f.label || f.key).trim(),
          type: allowedFieldTypes.has(f.type) ? f.type : 'text',
          section: String(f.section || 'Informations générales').trim(),
          placeholder: String(f.placeholder || '').trim(),
          required: Boolean(f.required),
        }));

      const knownKeys = new Set(normalizedFields.map((f: any) => f.key));
      const bodyStr = String(parsed.body || '');
      const optionalClauses = (Array.isArray(parsed.optionalClauses) ? parsed.optionalClauses : [])
        .filter((c: any) => c && typeof c.title === 'string' && typeof c.body === 'string')
        .map((c: any, idx: number) => ({
          key: String(c.key || `clause_${idx + 1}`).trim().replace(/[^a-zA-Z0-9_]/g, '_'),
          title: String(c.title).trim(),
          body: String(c.body).trim(),
          defaultEnabled: Boolean(c.defaultEnabled),
        }));

      const allTextToScan = [bodyStr, ...optionalClauses.map((c: any) => c.body)].join('\n');
      const placeholderMatches = allTextToScan.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g);
      for (const m of placeholderMatches) {
        const key = m[1];
        if (!knownKeys.has(key)) {
          knownKeys.add(key);
          normalizedFields.push({
            key,
            label: key
              .split('_')
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' '),
            type: key.includes('date') ? 'date' : key.includes('faits') || key.includes('moyens') || key.includes('objet') ? 'textarea' : 'text',
            section: 'Champs complémentaires',
            placeholder: '',
            required: false,
          });
        }
      }

      const finalCategory = allowedCategories.includes(parsed.category)
        ? parsed.category
        : category && allowedCategories.includes(category)
          ? category
          : 'Contrats & Autre';

      res.json({
        success: true,
        template: {
          title: String(parsed.title || targetTitle || 'Modèle standard juridique').slice(0, 180),
          category: finalCategory,
          referenceCode: String(parsed.referenceCode || 'MOD-STD').toUpperCase().slice(0, 24),
          description: String(parsed.description || '').slice(0, 400),
          sourceSynthesisNote: String(parsed.sourceSynthesisNote || '').slice(0, 800),
          body: bodyStr,
          fields: normalizedFields,
          optionalClauses,
        },
      });
    } catch (error: any) {
      console.error('Error building standard template:', error);
      res.status(500).json({
        success: false,
        error: error?.message || 'Échec lors de la construction du modèle standard.',
      });
    }
  });

  // Vite middleware setup
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
