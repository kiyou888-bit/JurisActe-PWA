import { useEffect, useState } from 'react';

export const OFFLINE_CACHE_VERSION = 'v19';
export const OFFLINE_CACHE_NAME = `jurisacte-pwa-${OFFLINE_CACHE_VERSION}`;

export interface OfflineCacheStatus {
  cacheName: string;
  version: string;
  swRegistered: boolean;
  swControlling: boolean;
  cachedCount: number;
  hasCompiledActs: boolean;
  hasStandardTemplates: boolean;
  hasOhadaTemplates: boolean;
  hasAppShell: boolean;
  isComplete: boolean;
}

const CORE_OFFLINE_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.ico',
  './data/compiled-acts.json',
  './data/standard-templates-490.json',
  './data/ohada-societes-templates.json',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
];

function collectDocumentRuntimeAssets(): string[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') return [];
  const origin = window.location.origin;
  const urls = new Set<string>();

  document.querySelectorAll('script[src]').forEach((el) => {
    const src = (el as HTMLScriptElement).src;
    if (src && src.startsWith(origin)) urls.add(src);
  });

  document.querySelectorAll('link[rel="stylesheet"][href], link[rel="modulepreload"][href]').forEach((el) => {
    const href = (el as HTMLLinkElement).href;
    if (href && href.startsWith(origin)) urls.add(href);
  });

  return Array.from(urls);
}

export async function getOfflineCacheStatus(): Promise<OfflineCacheStatus> {
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  let swRegistered = false;
  const swControlling = swSupported ? Boolean(navigator.serviceWorker.controller) : false;

  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      swRegistered = Boolean(reg?.active || reg?.waiting || reg?.installing);
    } catch {
      swRegistered = false;
    }
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return {
      cacheName: OFFLINE_CACHE_NAME,
      version: OFFLINE_CACHE_VERSION,
      swRegistered,
      swControlling,
      cachedCount: 0,
      hasCompiledActs: false,
      hasStandardTemplates: false,
      hasOhadaTemplates: false,
      hasAppShell: false,
      isComplete: false,
    };
  }

  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const keys = await cache.keys();
    const urls = keys.map((req) => req.url);

    const hasCompiledActs = urls.some((u) => u.endsWith('/data/compiled-acts.json'));
    const hasStandardTemplates = urls.some((u) => u.endsWith('/data/standard-templates-490.json'));
    const hasOhadaTemplates = urls.some((u) => u.endsWith('/data/ohada-societes-templates.json'));
    const hasAppShell =
      urls.some((u) => u.endsWith('/index.html') || u.endsWith('/')) &&
      urls.some((u) => u.endsWith('/manifest.webmanifest'));

    return {
      cacheName: OFFLINE_CACHE_NAME,
      version: OFFLINE_CACHE_VERSION,
      swRegistered,
      swControlling,
      cachedCount: keys.length,
      hasCompiledActs,
      hasStandardTemplates,
      hasOhadaTemplates,
      hasAppShell,
      isComplete: hasCompiledActs && hasStandardTemplates && hasOhadaTemplates && hasAppShell,
    };
  } catch {
    return {
      cacheName: OFFLINE_CACHE_NAME,
      version: OFFLINE_CACHE_VERSION,
      swRegistered,
      swControlling,
      cachedCount: 0,
      hasCompiledActs: false,
      hasStandardTemplates: false,
      hasOhadaTemplates: false,
      hasAppShell: false,
      isComplete: false,
    };
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export async function forceUpdateOfflineCache(): Promise<{
  success: boolean;
  message: string;
  cacheName: string;
  status: OfflineCacheStatus;
}> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const currentStatus = await getOfflineCacheStatus();
      return {
        success: currentStatus.isComplete,
        message: currentStatus.isComplete
          ? `Appareil hors-ligne : le cache ${OFFLINE_CACHE_VERSION} est déjà prêt (487 actes, 487 modèles, 460 formulaires OHADA Sociétés).`
          : `Appareil hors-ligne : impossible de télécharger la mise à jour sans réseau (${currentStatus.cachedCount} fichier(s) déjà en cache).`,
        cacheName: OFFLINE_CACHE_NAME,
        status: currentStatus,
      };
    }

    const runtimeAssets = collectDocumentRuntimeAssets();
    const allAssets = Array.from(new Set([...CORE_OFFLINE_FILES, ...runtimeAssets]));

    if ('serviceWorker' in navigator) {
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration()) ||
          (await navigator.serviceWorker.register('./sw.js'));
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          if (reg.active) {
            reg.active.postMessage({ type: 'UPDATE_CACHE', urls: runtimeAssets });
          }
        }
      } catch {
        // Service worker update failure should not block direct Cache Storage refresh
      }
    }

    let okCount = 0;
    if ('caches' in window) {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const results = await Promise.allSettled(
        allAssets.map(async (file) => {
          const res = await fetch(file, { cache: 'reload' });
          if (res.ok) {
            await cache.put(file, res);
            return true;
          }
          return false;
        })
      );
      okCount = results.filter((r) => r.status === 'fulfilled' && r.value).length;

      if (okCount > 0) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k !== OFFLINE_CACHE_NAME).map((k) => caches.delete(k)));
      }
    }

    const status = await getOfflineCacheStatus();
    const allDatasetsReady =
      status.hasCompiledActs && status.hasStandardTemplates && status.hasOhadaTemplates;

    return {
      success: allDatasetsReady,
      message: allDatasetsReady
        ? `Cache hors-ligne ${OFFLINE_CACHE_VERSION} mis à jour : 487 actes, 487 modèles, 460 formulaires OHADA Sociétés et l’application complète (${status.cachedCount} fichiers) sont prêts sans réseau.`
        : `Mise à jour partielle (${okCount}/${allAssets.length} fichiers) : vérifiez votre connexion pour finaliser les bases hors-ligne.`,
      cacheName: OFFLINE_CACHE_NAME,
      status,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    const status = await getOfflineCacheStatus();
    return {
      success: false,
      message: `Erreur lors de la mise à jour hors-ligne : ${errorMsg}`,
      cacheName: OFFLINE_CACHE_NAME,
      status,
    };
  }
}

export async function ensureOfflineCacheSynced(): Promise<{ status: OfflineCacheStatus; updated: boolean }> {
  const status = await getOfflineCacheStatus();
  if (typeof navigator !== 'undefined' && navigator.onLine && !status.isComplete) {
    const res = await forceUpdateOfflineCache();
    return { status: res.status, updated: res.success };
  }
  return { status, updated: false };
}
