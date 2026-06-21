export async function registerPWA() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { type: 'classic' });
    if ('sync' in registration && navigator.onLine) {
      try {
        await registration.sync.register('napraw-sync');
      } catch {
        // background sync not supported in every browser build
      }
    }
  } catch {
    // PWA features are optional in browsers that block SW registration
  }
}
