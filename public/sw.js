// Minimal service worker: makes the app installable so it can appear in the phone's share menu.
// It does not cache anything, so the app always shows the latest version.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
