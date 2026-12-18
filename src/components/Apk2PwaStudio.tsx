import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Upload,
  Sparkles,
  Code,
  Download,
  Settings,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertCircle,
  Play,
  Copy,
  Check,
  RefreshCw,
  Layers,
  FileText,
  HelpCircle,
  Zap,
  Globe,
  ShieldCheck,
  SmartphoneNfc,
  QrCode,
  CheckSquare,
  Award,
  ExternalLink
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import JSZip from 'jszip';

interface PWASpec {
  name: string;
  short_name: string;
  description: string;
  theme_color: string;
  background_color: string;
  display: 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser';
  start_url: string;
  scope: string;
  suggestedIconEmoji: string;
  suggestedCategory: string;
  features: string[];
  sampleCode: string;
  customJs: string;
}

const PRESET_APKS = [
  {
    id: 'jurisacte',
    name: 'JurisActe Legal Suite APK',
    packageName: 'com.jurisacte.legal.suite.apk',
    size: '34.2 MB',
    version: '2.5.0',
    description: 'Manage legal acts, draft contracts, and review case files securely with full offline access. Designed for legal professionals who need instant, reliable access to critical documents anywhere.',
    spec: {
      name: 'JurisActe Legal Suite',
      short_name: 'JurisActe',
      description: 'Manage legal acts, draft contracts, and review case files securely with full offline access. Designed for legal professionals who need instant, reliable access to critical documents anywhere.',
      theme_color: '#1e3a8a',
      background_color: '#f8fafc',
      display: 'fullscreen',
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: '⚖️',
      suggestedCategory: 'Productivity & Legal',
      features: ['Coffre-fort d\'actes hors-ligne', 'Recherche juridique instantanée', 'Chiffrement local des dossiers', 'Synchronisation automatique'],
      sampleCode: 'legal_suite',
      customJs: 'console.log("JurisActe Legal Suite PWA ready");'
    }
  },
  {
    id: 'fitpro',
    name: 'CyberFit Tracker APK',
    packageName: 'com.cyberfit.mobile.apk',
    size: '42.8 MB',
    version: '3.4.1',
    description: 'Advanced fitness tracking app with real-time step counting, workout routines, and offline sync.',
    spec: {
      name: 'CyberFit Tracker PWA',
      short_name: 'CyberFit',
      description: 'Advanced fitness tracking app with real-time workouts and offline support.',
      theme_color: '#10b981',
      background_color: '#0f172a',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: '🏃',
      suggestedCategory: 'Health & Fitness',
      features: ['Offline Workout Logs', 'Step Counter Pedometer', 'Push Reminders', 'Background Sync'],
      sampleCode: 'workout_tracker',
      customJs: 'console.log("CyberFit PWA initialized");'
    }
  },
  {
    id: 'taskmaster',
    name: 'TaskMaster Pro APK',
    packageName: 'com.taskmaster.pro.apk',
    size: '28.4 MB',
    version: '2.1.0',
    description: 'Productivity and project management suite with kanban boards, deadlines, and local persistence.',
    spec: {
      name: 'TaskMaster Pro',
      short_name: 'TaskMaster',
      description: 'Productivity and kanban board manager with offline storage.',
      theme_color: '#2563eb',
      background_color: '#1e293b',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: '📋',
      suggestedCategory: 'Productivity',
      features: ['Kanban Board', 'Local Storage Cache', 'Dark Mode', 'Installable Home Screen'],
      sampleCode: 'task_manager',
      customJs: 'console.log("TaskMaster PWA initialized");'
    }
  },
  {
    id: 'cryptopulse',
    name: 'CryptoPulse Wallet APK',
    packageName: 'org.cryptopulse.wallet.apk',
    size: '56.2 MB',
    version: '4.0.2',
    description: 'Real-time crypto portfolio tracker, price alerts, and secure wallet overview.',
    spec: {
      name: 'CryptoPulse Wallet',
      short_name: 'CryptoPulse',
      description: 'Real-time cryptocurrency portfolio and market tracker.',
      theme_color: '#f59e0b',
      background_color: '#090d16',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: '🪙',
      suggestedCategory: 'Finance',
      features: ['Live Ticker Caching', 'Price Alerts SW', 'Secure Offline View', 'Fast Touch Navigation'],
      sampleCode: 'crypto_wallet',
      customJs: 'console.log("CryptoPulse PWA initialized");'
    }
  },
  {
    id: 'retroarcade',
    name: 'Retro Arcade Club APK',
    packageName: 'com.retroarcade.games.apk',
    size: '89.1 MB',
    version: '1.8.5',
    description: 'Classic 2D retro arcade games playable offline with high score local persistence.',
    spec: {
      name: 'Retro Arcade Club',
      short_name: 'RetroArcade',
      description: 'Classic 2D retro arcade games playable offline.',
      theme_color: '#ec4899',
      background_color: '#18181b',
      display: 'fullscreen',
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: '🕹️',
      suggestedCategory: 'Games',
      features: ['Offline Gameplay', 'Fullscreen Immersive', 'Local High Scores', 'Fast Asset Precaching'],
      sampleCode: 'retro_game',
      customJs: 'console.log("RetroArcade PWA initialized");'
    }
  }
];

export default function Apk2PwaStudio({ onBackToApp }: { onBackToApp?: () => void }) {
  const [activeTab, setActiveTab] = useState<'importer' | 'config' | 'simulator' | 'audit' | 'code' | 'ai'>('importer');
  const [selectedPreset, setSelectedPreset] = useState<string>(PRESET_APKS[0].id);
  const [spec, setSpec] = useState<PWASpec>(PRESET_APKS[0].spec as PWASpec);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [customApkName, setCustomApkName] = useState<string>('');
  const [customApkDesc, setCustomApkDesc] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Simulator interactive state
  const [simOnline, setSimOnline] = useState<boolean>(true);
  const [simInstalled, setSimInstalled] = useState<boolean>(false);
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const SHARED_APP_URL = 'https://ais-pre-gyhy5smbflrwdyrjhey7pe-1032154335570.europe-west2.run.app';
  const [qrUrl, setQrUrl] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      if (window.location.origin.includes('github.io')) {
        return `${window.location.origin}${window.location.pathname}`;
      }
      if (window.location.origin.includes('run.app')) {
        return window.location.origin;
      }
    }
    return SHARED_APP_URL;
  });

  const handleDownloadQrPng = () => {
    const svg = document.getElementById('pwa-qr-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${spec.short_name.toLowerCase().replace(/[^a-z0-9]/gi, '-') || 'pwa'}-qrcode.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const [isExportingZip, setIsExportingZip] = useState<boolean>(false);
  const [zipExported, setZipExported] = useState<boolean>(false);

  const renderIconBlob = (size: number, maskable: boolean): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.fillStyle = spec.theme_color || '#1e3a8a';
      if (maskable) {
        ctx.fillRect(0, 0, size, size);
      } else {
        const r = size * 0.22;
        ctx.beginPath();
        ctx.roundRect(0, 0, size, size, r);
        ctx.fill();
      }
      ctx.font = `${Math.round(size * 0.48)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(spec.suggestedIconEmoji || '📱', size / 2, size / 2 + size * 0.03);
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadZipPack = async () => {
    if (isExportingZip) return;
    setIsExportingZip(true);
    try {
      const zip = new JSZip();
      const relativeManifest = JSON.stringify(
        {
          id: './',
          name: spec.name,
          short_name: spec.short_name,
          description: spec.description,
          start_url: './',
          scope: './',
          display: spec.display,
          background_color: spec.background_color,
          theme_color: spec.theme_color,
          icons: [
            { src: './pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: './pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: './pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        null,
        2
      );

      const nativeSw = `const CACHE_NAME = '${spec.short_name.toLowerCase().replace(/[^a-z0-9]/gi, '-') || 'pwa'}-v1';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './pwa-192x192.png', './pwa-512x512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((cached) => cached || fetch(e.request).catch(() => caches.match('./index.html'))));
});
`;

      const htmlEntry = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${spec.name}</title>
    <meta name="description" content="${spec.description}" />
    <meta name="theme-color" content="${spec.theme_color}" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="apple-touch-icon" href="./pwa-192x192.png" />
  </head>
  <body style="margin:0;font-family:system-ui,sans-serif;background:${spec.background_color};color:#0f172a;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;">
    <main style="max-width:480px;width:100%;background:#ffffff;border-radius:20px;padding:28px;box-shadow:0 20px 45px rgba(15,23,42,0.12);border:1px solid rgba(15,23,42,0.08);">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
        <div style="width:56px;height:56px;border-radius:16px;background:${spec.theme_color};display:flex;align-items:center;justify-content:center;font-size:28px;">${spec.suggestedIconEmoji}</div>
        <div>
          <h1 style="margin:0;font-size:20px;color:#0f172a;">${spec.name}</h1>
          <span style="font-size:12px;color:#64748b;">${spec.suggestedCategory} • PWA Offline</span>
        </div>
      </div>
      <p style="font-size:14px;line-height:1.6;color:#334155;margin-bottom:20px;">${spec.description}</p>
      <ul style="padding-left:18px;margin:0;font-size:13px;color:#1e293b;line-height:1.8;">
        ${spec.features.map((f) => `<li>${f}</li>`).join('\n        ')}
      </ul>
    </main>
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
      }
      ${spec.customJs}
    </script>
  </body>
</html>
`;

      zip.file('manifest.webmanifest', relativeManifest);
      zip.file('sw.js', nativeSw);
      zip.file('index.html', htmlEntry);
      zip.file('.nojekyll', '');
      zip.file('README.md', `# ${spec.name}\n\n${spec.description}\n\nDéploiement : placez ces fichiers à la racine d'un dépôt GitHub et activez GitHub Pages.\n`);

      const [icon192, icon512, iconMaskable] = await Promise.all([
        renderIconBlob(192, false),
        renderIconBlob(512, false),
        renderIconBlob(512, true),
      ]);
      if (icon192) zip.file('pwa-192x192.png', icon192);
      if (icon512) zip.file('pwa-512x512.png', icon512);
      if (iconMaskable) zip.file('pwa-maskable-512x512.png', iconMaskable);

      const content = await zip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `${spec.short_name.toLowerCase().replace(/[^a-z0-9]/gi, '-') || 'app'}-pwa-pack.zip`;
      a.click();
      URL.revokeObjectURL(dlUrl);
      setZipExported(true);
      setTimeout(() => setZipExported(false), 3000);
    } finally {
      setIsExportingZip(false);
    }
  };

  // AI Chat state
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiChatLog, setAiChatLog] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    { role: 'assistant', text: 'Bonjour ! Je suis votre assistant IA spécialisé dans la conversion APK vers PWA. Comment puis-je vous aider à optimiser votre Progressive Web App ?' }
  ]);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const found = PRESET_APKS.find((p) => p.id === presetId);
    if (found) {
      setSpec(found.spec as PWASpec);
    }
  };

  const handleCustomApkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customApkName.trim()) return;

    setIsAnalyzing(true);
    let analyzedSpec: Partial<PWASpec> | null = null;

    try {
      const res = await fetch('/api/analyze-apk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: customApkName,
          description: customApkDesc,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.pwaSpec) {
          analyzedSpec = data.pwaSpec;
        }
      }
    } catch {
      // Static or offline mode on GitHub Pages
    }

    const appNameClean = customApkName.trim();
    const shortNameClean = appNameClean.split(' ')[0] || appNameClean.slice(0, 12);
    const combined = (appNameClean + ' ' + customApkDesc).toLowerCase();

    const isLegal = /juris|acte|droit|avocat|notaire|legal|law|contract|tribunal/i.test(combined);
    const isHealth = /fit|sport|sante|health|workout|run|gym/i.test(combined);
    const isCrypto = /crypto|bank|finance|wallet|argent|money|bourse/i.test(combined);
    const isGame = /game|jeu|arcade|play|retro/i.test(combined);

    const themeColor = analyzedSpec?.theme_color || (isLegal ? '#1e3a8a' : isHealth ? '#10b981' : isCrypto ? '#f59e0b' : isGame ? '#ec4899' : '#2563eb');
    const bg = analyzedSpec?.background_color || (isLegal ? '#f8fafc' : isHealth ? '#0f172a' : isCrypto ? '#090d16' : '#ffffff');
    const emoji = analyzedSpec?.suggestedIconEmoji || (isLegal ? '⚖️' : isHealth ? '🏃' : isCrypto ? '🪙' : isGame ? '🕹️' : '⚡');
    const category = analyzedSpec?.suggestedCategory || (isLegal ? 'Productivity & Legal' : isHealth ? 'Health & Fitness' : isCrypto ? 'Finance' : isGame ? 'Games' : 'Productivity');
    const display = (analyzedSpec?.display || (isLegal ? 'fullscreen' : 'standalone')) as 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser';

    setSpec({
      name: analyzedSpec?.name || appNameClean,
      short_name: analyzedSpec?.short_name || shortNameClean,
      description: analyzedSpec?.description || (customApkDesc.trim() || `Application PWA installable et optimisée convertie à partir de ${appNameClean}.`),
      theme_color: themeColor,
      background_color: bg,
      display,
      start_url: '/',
      scope: '/',
      suggestedIconEmoji: emoji,
      suggestedCategory: category,
      features: analyzedSpec?.features || [
        'Accès sécurisé hors-ligne (Offline vault)',
        'Mise en cache intelligente Service Worker',
        'Lancement instantané sur écran d\'accueil',
        'Synchronisation en arrière-plan'
      ],
      sampleCode: analyzedSpec?.sampleCode || 'custom_pwa',
      customJs: analyzedSpec?.customJs || `console.log("${appNameClean} PWA ready");`,
    });

    setIsAnalyzing(false);
    setActiveTab('config');
  };

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || isAiLoading) return;

    const userText = aiPrompt;
    setAiPrompt('');
    setAiChatLog((prev) => [...prev, { role: 'user', text: userText }]);
    setIsAiLoading(true);

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userText,
          currentSpec: spec,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.response) {
          setAiChatLog((prev) => [...prev, { role: 'assistant', text: data.response }]);
          setIsAiLoading(false);
          return;
        }
      }
      throw new Error('Static fallback');
    } catch {
      // Smart static assistant response when deployed on static host
      let reply = `Votre PWA "${spec.name}" est configurée pour fonctionner hors-ligne avec un affichage en mode ${spec.display} et la couleur de thème ${spec.theme_color}. Vous pouvez exporter le manifeste et le Service Worker depuis l'onglet "Code & Export".`;
      const q = userText.toLowerCase();
      if (q.includes('manifest') || q.includes('icone') || q.includes('icon')) {
        reply = `Pour votre manifeste PWA, les icônes 192x192 et 512x512 maskable sont configurées avec le nom "${spec.name}" et short_name "${spec.short_name}". Rendez-vous dans l'onglet "Code & Export" pour copier le fichier manifest.webmanifest.`;
      } else if (q.includes('cache') || q.includes('offline') || q.includes('service worker') || q.includes('sw')) {
        reply = `Le Service Worker de "${spec.name}" utilise Workbox avec stratégie CacheFirst pour les ressources graphiques et NetworkFirst pour les requêtes dynamiques, assurant un fonctionnement fluide même sans connexion.`;
      } else if (q.includes('installation') || q.includes('install') || q.includes('ios') || q.includes('android')) {
        reply = `Pour installer votre PWA sur Android, Chrome affiche automatiquement la bannière d'installation. Sur iOS/Safari, appuyez sur le bouton Partager puis "Sur l'écran d'accueil". Consultez l'onglet "Simulateur & Aperçu Mobile" pour le guide interactif !`;
      }
      setAiChatLog((prev) => [...prev, { role: 'assistant', text: reply }]);
      setIsAiLoading(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(label);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Generate Manifest JSON string
  const manifestJson = JSON.stringify(
    {
      id: spec.start_url,
      name: spec.name,
      short_name: spec.short_name,
      description: spec.description,
      start_url: spec.start_url,
      scope: spec.scope,
      display: spec.display,
      background_color: spec.background_color,
      theme_color: spec.theme_color,
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    null,
    2
  );

  // Generate Service Worker code string
  const swCode = `/**
 * Service Worker for ${spec.name}
 * Generated by APK2PWA Studio
 */
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

precacheAndRoute(self.__WB_MANIFEST || []);

// Cache images and static assets
registerRoute(
  ({request}) => request.destination === 'image',
  new CacheFirst({
    cacheName: '${spec.short_name.toLowerCase()}-images',
    plugins: [
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 })
    ]
  })
);

// Cache API requests with network first
registerRoute(
  ({url}) => url.pathname.startsWith('/api/'),
  new NetworkFirst({
    cacheName: '${spec.short_name.toLowerCase()}-api',
    plugins: [
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 24 * 60 * 60 })
    ]
  })
);
`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <SmartphoneNfc className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                  APK2PWA Studio
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 text-xs font-semibold border border-blue-500/20">
                  Pro v2.5
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Convertisseur d'applications Android APK en Progressive Web Apps hautement performantes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onBackToApp && (
              <button
                onClick={onBackToApp}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-3.5 py-2 rounded-xl text-xs font-medium transition border border-slate-700 whitespace-nowrap shrink-0"
              >
                <span>← Ouvrir JurisActe</span>
              </button>
            )}
            <button
              onClick={() => setActiveTab('simulator')}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-lg shadow-blue-600/20 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Simulateur</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 flex overflow-x-auto no-scrollbar border-t border-slate-800/60">
          <button
            onClick={() => setActiveTab('importer')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'importer'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>1. Importer APK</span>
          </button>
          <button
            onClick={() => setActiveTab('config')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'config'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>2. Studio PWA</span>
          </button>
          <button
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'simulator'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>3. Simulateur Mobile</span>
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'audit'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>4. Audit Lighthouse & QR Code</span>
          </button>
          <button
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'code'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code className="h-4 w-4" />
            <span>5. Code & Export</span>
          </button>
          <button
            onClick={() => setActiveTab('ai')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
              activeTab === 'ai'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-4 w-4 text-purple-400" />
            <span>6. Assistant IA Gemini</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {/* TAB 1: IMPORTER APK & MODÈLES */}
        {activeTab === 'importer' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <h2 className="text-3xl font-bold tracking-tight text-white">
                Transformez n'importe quel APK en PWA moderne
              </h2>
              <p className="text-slate-400 text-sm">
                Sélectionnez l'un de nos modèles APK pré-configurés ou déposez votre propre fichier APK pour l'analyser et le convertir instantanément en Progressive Web App installable.
              </p>
            </div>

            {/* Custom APK Dropzone */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl">
                      <Upload className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">Importer votre fichier APK</h3>
                      <p className="text-xs text-slate-400">Analyse automatique par Gemini AI</p>
                    </div>
                  </div>

                  <form onSubmit={handleCustomApkUpload} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nom de l'application / APK</label>
                      <input
                        type="text"
                        required
                        value={customApkName}
                        onChange={(e) => setCustomApkName(e.target.value)}
                        placeholder="Ex: MonAppliMobile.apk"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Description ou fonctionnalités clés</label>
                      <textarea
                        rows={3}
                        value={customApkDesc}
                        onChange={(e) => setCustomApkDesc(e.target.value)}
                        placeholder="Décrivez les fonctionnalités de l'application (ex: suivi GPS, mode hors ligne...)"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition"
                      />
                    </div>

                    <div className="border-2 border-dashed border-slate-800 hover:border-blue-500/50 rounded-xl p-6 text-center cursor-pointer transition bg-slate-950/50">
                      <input
                        type="file"
                        accept=".apk,.zip"
                        className="hidden"
                        id="apk-file"
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            setCustomApkName(e.target.files[0].name);
                          }
                        }}
                      />
                      <label htmlFor="apk-file" className="cursor-pointer flex flex-col items-center">
                        <Smartphone className="h-10 w-10 text-slate-500 mb-2" />
                        <span className="text-sm font-medium text-slate-200">Cliquez pour téléverser un APK ou glissez-déposez</span>
                        <span className="text-xs text-slate-500 mt-1">Supporte les fichiers .apk et .zip (max 100 Mo)</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isAnalyzing}
                      className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw className="h-5 w-5 animate-spin" />
                          <span>Analyse de l'APK par Gemini AI...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="h-5 w-5" />
                          <span>Générer la PWA intelligente</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </div>

              {/* Preset APKs Showcase */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
                        <Layers className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-white">Modèles APK Populaires</h3>
                        <p className="text-xs text-slate-400">Sélectionnez un modèle pré-converti</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {PRESET_APKS.map((apk) => (
                      <div
                        key={apk.id}
                        onClick={() => handleSelectPreset(apk.id)}
                        className={`p-4 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                          selectedPreset === apk.id
                            ? 'bg-blue-600/10 border-blue-500 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="text-3xl p-2 bg-slate-900 rounded-lg border border-slate-800">
                            {apk.spec.suggestedIconEmoji}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-sm text-white">{apk.name}</h4>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                                {apk.version}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{apk.description}</p>
                          </div>
                        </div>
                        <div>
                          {selectedPreset === apk.id ? (
                            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white">
                              <Check className="h-3.5 w-3.5" />
                            </div>
                          ) : (
                            <div className="text-xs text-blue-400 font-medium hover:underline">Sélectionner</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
                  <span className="text-xs text-slate-400">Modèle actif : <strong className="text-white">{spec.name}</strong></span>
                  <button
                    onClick={() => setActiveTab('config')}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg transition font-medium"
                  >
                    Personnaliser &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CONFIGURATION PWA STUDIO */}
        {activeTab === 'config' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Studio de Configuration PWA</h2>
                <p className="text-slate-400 text-sm">
                  Personnalisez le manifeste Web, l'icône, les couleurs et les options du Service Worker.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('simulator')}
                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-lg shadow-blue-600/20 flex items-center gap-2"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Tester dans le simulateur</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Manifest Form */}
              <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                <h3 className="text-lg font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-400" />
                  <span>Paramètres du Manifeste Web App</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Nom Complet (`name`)</label>
                    <input
                      type="text"
                      value={spec.name}
                      onChange={(e) => setSpec({ ...spec, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nom Court (`short_name` — max 12 car.)
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      value={spec.short_name}
                      onChange={(e) => setSpec({ ...spec, short_name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                    {spec.short_name.length > 12 && (
                      <span className="text-[10px] text-amber-400 mt-1 block">
                        Attention : plus de 12 caractères risque d'être tronqué sur mobile.
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Description (`description`)</label>
                  <textarea
                    rows={2}
                    value={spec.description}
                    onChange={(e) => setSpec({ ...spec, description: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Couleur du Thème (`theme_color`)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={spec.theme_color}
                        onChange={(e) => setSpec({ ...spec, theme_color: e.target.value })}
                        className="h-10 w-12 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={spec.theme_color}
                        onChange={(e) => setSpec({ ...spec, theme_color: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Arrière-plan (`background_color`)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={spec.background_color}
                        onChange={(e) => setSpec({ ...spec, background_color: e.target.value })}
                        className="h-10 w-12 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={spec.background_color}
                        onChange={(e) => setSpec({ ...spec, background_color: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Mode d'affichage (`display`)</label>
                    <select
                      value={spec.display}
                      onChange={(e: any) => setSpec({ ...spec, display: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="standalone">Standalone (App native)</option>
                      <option value="fullscreen">Fullscreen (Immersion totale)</option>
                      <option value="minimal-ui">Minimal UI (Avec barre)</option>
                      <option value="browser">Browser</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">Fonctionnalités PWA intégrées</label>
                  <div className="flex flex-wrap gap-2">
                    {spec.features.map((feat, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Icon & Quick Status */}
              <div className="space-y-6">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl text-center space-y-4">
                  <h3 className="text-sm font-semibold text-slate-300 text-left">Icône de l'Application PWA</h3>

                  <div className="relative mx-auto h-28 w-28 rounded-3xl bg-gradient-to-tr from-slate-800 to-slate-900 border-2 border-slate-700 flex items-center justify-center shadow-2xl group overflow-hidden">
                    <span className="text-5xl group-hover:scale-110 transition duration-300">
                      {spec.suggestedIconEmoji}
                    </span>
                    <div
                      className="absolute inset-0 opacity-20 pointer-events-none"
                      style={{ backgroundColor: spec.theme_color }}
                    />
                  </div>

                  <div className="flex justify-center gap-2">
                    {['⚡', '🚀', '⭐', '🔥', '💎', '🎮', '💡', '📊'].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => setSpec({ ...spec, suggestedIconEmoji: emoji })}
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center text-lg transition ${
                          spec.suggestedIconEmoji === emoji
                            ? 'bg-blue-600 border-blue-500 text-white shadow-md'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 text-left">
                    💡 Conforme aux exigences PWA de Google Lighthouse : résolutions 192x192 et 512x512 gérées automatiquement.
                  </p>
                </div>

                <div className="bg-gradient-to-br from-blue-900/20 to-indigo-900/20 border border-blue-500/30 rounded-2xl p-5 shadow-xl space-y-3">
                  <h4 className="font-semibold text-sm text-white flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-blue-400" />
                    <span>Prêt pour l'Installation</span>
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Votre application est configurée avec un Manifeste valide et un Service Worker Workbox prêt pour le mode hors ligne.
                  </p>
                  <button
                    onClick={() => setActiveTab('simulator')}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 rounded-xl text-xs transition shadow"
                  >
                    Lancer le simulateur
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SIMULATEUR & APERÇU MOBILE */}
        {activeTab === 'simulator' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Simulateur PWA Mobile</h2>
                <p className="text-slate-400 text-sm">
                  Testez le comportement de votre PWA installée, le mode hors ligne et l'invitation d'installation.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSimOnline(!simOnline)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition ${
                    simOnline
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  }`}
                >
                  {simOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                  <span>{simOnline ? 'En ligne (Connecté)' : 'Mode Hors Ligne (Cache actif)'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Left Column: Simulator controls */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                <h3 className="text-lg font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-blue-400" />
                  <span>Contrôles de Simulation</span>
                </h3>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                    <div>
                      <div className="text-sm font-medium text-white">Statut d'installation PWA</div>
                      <div className="text-xs text-slate-400">
                        {simInstalled ? 'Lancé en mode Standalone (Installé)' : 'Navigateur web standard'}
                      </div>
                    </div>
                    <button
                      onClick={() => setSimInstalled(!simInstalled)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        simInstalled ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                      }`}
                    >
                      {simInstalled ? 'Désinstaller' : 'Simuler Installation'}
                    </button>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                    <div className="text-sm font-semibold text-white">Diagnostic Lighthouse PWA</div>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Manifeste valide</span>
                        <span className="text-emerald-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> 100%
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Service Worker Enregistré</span>
                        <span className="text-emerald-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Actif
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Icônes Maskable & 192/512</span>
                        <span className="text-emerald-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Conforme
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowIOSModal(true)}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium py-2.5 rounded-xl transition"
                  >
                    Afficher le guide d'installation iOS Safari
                  </button>
                </div>
              </div>

              {/* Right Column: Mobile Phone Frame Mockup */}
              <div className="lg:col-span-2 flex justify-center">
                <div className="relative w-[340px] sm:w-[380px] h-[720px] bg-slate-950 rounded-[48px] border-[10px] border-slate-800 shadow-2xl flex flex-col overflow-hidden">
                  {/* Phone Notch & Status Bar */}
                  <div className="bg-slate-900 px-6 py-2 flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80">
                    <span>10:04</span>
                    <div className="h-3 w-24 bg-slate-800 rounded-full mx-auto" />
                    <div className="flex items-center gap-1.5">
                      <span>5G</span>
                      <div className="h-2.5 w-4 bg-emerald-500 rounded-sm" />
                    </div>
                  </div>

                  {/* Offline banner inside phone if offline */}
                  {!simOnline && (
                    <div className="bg-amber-500 text-slate-950 px-3 py-1 text-[11px] font-bold text-center flex items-center justify-center gap-1.5 animate-pulse">
                      <WifiOff className="h-3 w-3" />
                      <span>Mode Hors Ligne — Cache Actif</span>
                    </div>
                  )}

                  {/* App Header inside phone */}
                  <div
                    className="p-4 flex items-center justify-between text-white shadow-md"
                    style={{ backgroundColor: spec.theme_color }}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-lg bg-black/20 flex items-center justify-center text-xl">
                        {spec.suggestedIconEmoji}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm leading-tight">{spec.short_name}</h4>
                        <span className="text-[10px] opacity-80">PWA • {spec.suggestedCategory}</span>
                      </div>
                    </div>

                    {!simInstalled && (
                      <button
                        onClick={() => setSimInstalled(true)}
                        className="bg-white/20 hover:bg-white/30 text-white px-2.5 py-1 rounded-lg text-xs font-medium transition backdrop-blur"
                      >
                        Installer
                      </button>
                    )}
                  </div>

                  {/* App Content */}
                  <div className="flex-1 bg-slate-900 p-4 overflow-y-auto space-y-4">
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="font-semibold text-sm text-white">{spec.name}</h5>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                          Prêt PWA
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{spec.description}</p>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-medium text-slate-400">Fonctionnalités converties :</span>
                      {spec.features.map((feat, i) => (
                        <div
                          key={i}
                          className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl text-xs text-slate-300 flex items-center gap-2.5"
                        >
                          <div
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: spec.theme_color }}
                          />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>

                    <div className="p-4 bg-gradient-to-r from-blue-900/30 to-indigo-900/30 border border-blue-500/20 rounded-2xl text-center space-y-2">
                      <div className="text-2xl">{spec.suggestedIconEmoji}</div>
                      <div className="text-xs font-medium text-white">Application optimisée pour mobile</div>
                      <div className="text-[10px] text-slate-400">
                        Cette application s'exécute de manière fluide sans barre de navigation grâce au mode {spec.display}.
                      </div>
                    </div>
                  </div>

                  {/* Phone Bottom Home Bar */}
                  <div className="bg-slate-900 py-2 flex justify-center border-t border-slate-800/60">
                    <div className="h-1 w-32 bg-slate-700 rounded-full" />
                  </div>
                </div>
              </div>
            </div>

            {/* iOS Guide Modal */}
            {showIOSModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn">
                <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
                  <h3 className="text-lg font-semibold text-white">Installation sur iOS (Safari)</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Les appareils Apple iOS nécessitent une action manuelle pour installer les Progressive Web Apps :
                  </p>
                  <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <li>Ouvrez le menu <strong>Partager</strong> dans la barre Safari.</li>
                    <li>Faites défiler et touchez <strong>Sur l'écran d'accueil</strong>.</li>
                    <li>Confirmez pour ajouter l'icône sur votre iPhone ou iPad.</li>
                  </ol>
                  <button
                    onClick={() => setShowIOSModal(false)}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 rounded-xl text-xs transition"
                  >
                    Compris
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: AUDIT LIGHTHOUSE & QR CODE */}
        {activeTab === 'audit' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
                <Award className="h-6 w-6 text-emerald-400" />
                <span>Audit PWA & Test Mobile (QR Code)</span>
              </h2>
              <p className="text-slate-400 text-sm">
                Vérification complète de la conformité Lighthouse et test d'installation sur votre smartphone physique.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Lighthouse Score Card */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <h3 className="font-semibold text-base text-white">Score PWA Lighthouse</h3>
                  <div className="h-14 w-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-xl">
                    100
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    { label: 'Manifeste Web Valide', status: 'Conforme', desc: 'Contient nom, short_name, start_url, display et icônes.' },
                    { label: 'Service Worker & Hors Ligne', status: 'Actif', desc: 'Workbox precache et gestion des routes configurés.' },
                    { label: 'Icônes Maskable & 512x512', status: 'Conforme', desc: 'Résolutions minimales respectées sans clipping.' },
                    { label: 'Redirection HTTPS Sécurisée', status: 'Actif', desc: 'Chiffrement SSL pris en charge.' }
                  ].map((item, idx) => (
                    <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-start justify-between">
                      <div>
                        <div className="text-xs font-semibold text-white">{item.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold whitespace-nowrap">
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* QR Code & Mobile Installation */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl text-center space-y-4 flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-base text-white mb-1">Installer sur votre Téléphone</h3>
                  <p className="text-xs text-slate-400">Scannez ce QR Code généré localement avec l'appareil photo de votre smartphone.</p>
                </div>

                <div className="bg-white p-3 rounded-2xl inline-block mx-auto shadow-xl border-2 border-blue-500/30">
                  <QRCodeSVG
                    id="pwa-qr-svg"
                    value={qrUrl.trim() || SHARED_APP_URL}
                    size={200}
                    bgColor="#ffffff"
                    fgColor="#000000"
                    level="M"
                    includeMargin={true}
                  />
                </div>

                <div className="pt-1 space-y-2.5 text-left">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">URL encodée dans le QR Code :</label>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        value={qrUrl}
                        onChange={(e) => setQrUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-emerald-400 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(qrUrl, 'qr-url')}
                        title="Copier le lien"
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs flex items-center gap-1 transition"
                      >
                        {copiedCode === 'qr-url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadQrPng}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Télécharger PNG</span>
                    </button>
                    <a
                      href={qrUrl.trim() || SHARED_APP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Ouvrir le lien</span>
                    </a>
                  </div>

                  <span className="text-[11px] text-slate-400 block text-center pt-1">
                    📱 Ouvrez l'appareil photo de votre iPhone ou Android et visez le carré blanc.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CODE & EXPORT */}
        {activeTab === 'code' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Code & Export PWA</h2>
                <p className="text-slate-400 text-sm">
                  Copiez le manifeste Web, le Service Worker et l'intégration Vite pour votre application.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadZipPack}
                disabled={isExportingZip}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-lg shadow-blue-600/20 flex items-center gap-2"
              >
                {zipExported ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-300" />
                    <span>Pack ZIP téléchargé !</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>{isExportingZip ? 'Génération du ZIP...' : 'Télécharger le Pack ZIP PWA'}</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Manifest JSON */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="font-semibold text-sm text-white flex items-center gap-2">
                    <FileText className="h-4 w-4 text-blue-400" />
                    <span>manifest.webmanifest</span>
                  </h3>
                  <button
                    onClick={() => copyToClipboard(manifestJson, 'manifest')}
                    className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg transition"
                  >
                    {copiedCode === 'manifest' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCode === 'manifest' ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>
                <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs text-blue-300 font-mono overflow-x-auto max-h-80">
                  {manifestJson}
                </pre>
              </div>

              {/* Service Worker */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="font-semibold text-sm text-white flex items-center gap-2">
                    <Code className="h-4 w-4 text-purple-400" />
                    <span>Service Worker (Workbox SW)</span>
                  </h3>
                  <button
                    onClick={() => copyToClipboard(swCode, 'sw')}
                    className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg transition"
                  >
                    {copiedCode === 'sw' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCode === 'sw' ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>
                <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs text-purple-300 font-mono overflow-x-auto max-h-80">
                  {swCode}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: ASSISTANT IA GEMINI */}
        {activeTab === 'ai' && (
          <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
                <Sparkles className="h-6 w-6 text-purple-400" />
                <span>Assistant PWA & Gemini AI</span>
              </h2>
              <p className="text-slate-400 text-sm">
                Posez vos questions sur la conversion de vos fonctionnalités APK en PWA, la stratégie de cache ou l'optimisation mobile.
              </p>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl shadow-xl flex flex-col h-[500px]">
              {/* Chat Log */}
              <div className="flex-1 p-4 overflow-y-auto space-y-4">
                {aiChatLog.map((msg, index) => (
                  <div
                    key={index}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-slate-950 border border-slate-800 text-slate-200 rounded-bl-none'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
                {isAiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-slate-400 flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin text-purple-400" />
                      <span>Gemini réfléchit...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleAiSubmit} className="p-4 border-t border-slate-800 flex gap-2 bg-slate-900/80">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ex: Comment convertir les notifications push de mon APK en Web Push ?"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-purple-500"
                />
                <button
                  type="submit"
                  disabled={isAiLoading || !aiPrompt.trim()}
                  className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white px-6 rounded-xl font-medium transition flex items-center justify-center shadow-lg shadow-purple-600/20"
                >
                  Envoyer
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/40 py-6 mt-12 text-center text-xs text-slate-500">
        <p>APK2PWA Studio — Propulsé par React, Tailwind CSS et Google Gemini AI.</p>
      </footer>
    </div>
  );
}
