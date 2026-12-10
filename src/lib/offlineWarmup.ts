/**
 * Parts of the app load on demand (the Script Doctor, stage generation,
 * images…). Offline, a part never loaded before could not load at all. Once
 * the app is idle and online, this loads them all once so the service worker
 * keeps a copy (it caches every /_next/static file it serves).
 */
const ON_DEMAND_MODULES = [
  () => import('@/services/script-doctor'),
  () => import('@/services/script-doctor/agent'),
  () => import('@/services/context'),
  () => import('@/services/geminiService'),
  () => import('@/services/orchestration'),
  () => import('@/services/firebaseService'),
  () => import('@/services/migrationService'),
  () => import('@/services/cloudinaryService'),
  () => import('@/lib/errorClassifier'),
  () => import('@/utils/primitiveUtils'),
  () => import('@/config/stageRegistry'),
];

export function warmUpOnDemandModules(): void {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  const run = () => void Promise.allSettled(ON_DEMAND_MODULES.map((load) => load()));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 10_000 });
  else setTimeout(run, 3000);
}
