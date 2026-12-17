import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const jalur = (relatif: string): string => fileURLToPath(new URL(relatif, import.meta.url));

/** Satu-satunya mode yang boleh memakai mode tiruan, dan hanya di server dev (docs/LINGKUNGAN.md aturan 5). */
const MODE_LAPTOP = 'development';
const SAKELAR_TIRUAN = ['VITE_API_TIRUAN', 'VITE_LIVE_TIRUAN'];

/** Daftar izin, bukan daftar larangan: build apa pun dan mode selain development menolak sakelar tiruan. */
function tolakTiruan(perintah: string, mode: string, env: Record<string, string>): void {
  if (perintah === 'serve' && mode === MODE_LAPTOP) return;
  const terisi = SAKELAR_TIRUAN.filter((nama) => (env[nama] ?? '').trim() !== '');
  if (terisi.length > 0) {
    throw new Error(
      `Perintah "${perintah}" mode "${mode}" ditolak: ${terisi.join(', ')} terisi. ` +
        'Kosongkan variabel itu di berkas .env mode ini; mode tiruan hanya untuk server dev di laptop.',
    );
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, jalur('.'), 'VITE_');
  tolakTiruan(command, mode, env);
  // Tetapan saat build: selalu false di luar server dev, sehingga cabang tiruan
  // menjadi kode mati dan modul tiruan tidak ikut dibundel.
  const modeTiruan = command === 'serve' && mode === MODE_LAPTOP && env.VITE_API_TIRUAN === '1';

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
