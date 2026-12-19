/**
 * Mendaftarkan service worker cangkang offline (web/public/sw.js, Lapis C6).
 * Hanya di build produksi: di dev server, cache akan menahan modul Vite yang sedang disunting.
 * Gagal mendaftar tidak menghentikan aplikasi; halaman tetap berjalan seperti biasa tanpa offline.
 */
export function daftarkanCangkang(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Sengaja diam: tanpa service worker aplikasi tetap berfungsi, hanya tidak terbuka saat offline.
      });
    },
    { once: true },
  );
}
