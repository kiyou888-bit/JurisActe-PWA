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
