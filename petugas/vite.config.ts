import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const jalur = (relatif: string): string => fileURLToPath(new URL(relatif, import.meta.url));

/** Mode yang dipasang ke alamat publik. Di sini mode tiruan tidak boleh ikut (docs/LINGKUNGAN.md aturan 5). */
const MODE_TERPASANG = ['staging', 'production'];
const SAKELAR_TIRUAN = ['VITE_API_TIRUAN', 'VITE_LIVE_TIRUAN'];

function tolakTiruan(mode: string, env: Record<string, string>): void {
  if (!MODE_TERPASANG.includes(mode)) return;
  const terisi = SAKELAR_TIRUAN.filter((nama) => (env[nama] ?? '').trim() !== '');
  if (terisi.length > 0) {
    throw new Error(
      `Build mode "${mode}" ditolak: ${terisi.join(', ')} terisi. ` +
        'Kosongkan variabel itu di berkas .env mode ini; mode tiruan hanya untuk laptop.',
    );
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, jalur('.'), 'VITE_');
  tolakTiruan(mode, env);
  // Tetapan saat build: di mode terpasang selalu false, sehingga cabang tiruan
  // menjadi kode mati dan modul tiruan tidak ikut dibundel.
  const modeTiruan = !MODE_TERPASANG.includes(mode) && env.VITE_API_TIRUAN === '1';

  return {
    base: '/petugas/',
    define: { __MODE_TIRUAN__: JSON.stringify(modeTiruan) },
    plugins: [react()],
    resolve: {
      alias: {
        '@kontrak': jalur('../kontrak'),
        '@gaya': jalur('../web/src/gaya'),
        '@data': jalur('../data'),
        '@maskot': jalur('../web/src/maskot'),
      },
    },
    server: {
      port: 5174,
      strictPort: true,
      proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
      fs: { allow: [jalur('.'), jalur('../kontrak'), jalur('../web/src/gaya'), jalur('../data'), jalur('../web/src/maskot')] },
    },
    build: { outDir: 'dist', sourcemap: false },
  };
});
