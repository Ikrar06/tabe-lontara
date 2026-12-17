import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const akar = (jalur: string): string => fileURLToPath(new URL(jalur, import.meta.url));

/** Mode yang dipasang ke alamat publik. Mode tiruan dilarang di sini (docs/LINGKUNGAN.md aturan 5). */
const MODE_TERPASANG = ['staging', 'production'];
const SAKELAR_TIRUAN = ['VITE_API_TIRUAN', 'VITE_LIVE_TIRUAN'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, akar('.'), 'VITE_');
  if (MODE_TERPASANG.includes(mode)) {
    const terisi = SAKELAR_TIRUAN.filter((nama) => (env[nama] ?? '') !== '');
    if (terisi.length > 0) {
      throw new Error(`Build mode "${mode}" ditolak: ${terisi.join(', ')} harus kosong. Mode tiruan hanya untuk laptop.`);
    }
  }
  return {
    resolve: {
      alias: {
        '@kontrak': akar('../kontrak'),
        '@data': akar('../data'),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
      fs: { allow: [akar('..')] },
    },
    build: { target: 'es2022', sourcemap: false },
  };
});
