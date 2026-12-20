// Pengait resolusi untuk `node --test`: alias Vite (@kontrak, @data) dan impor tanpa akhiran .ts.
// Hanya untuk uji; build tetap memakai alias di vite.config.ts.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const akar = new URL('../../', import.meta.url);
const ALIAS = { '@kontrak/': new URL('kontrak/', akar), '@data/': new URL('data/', akar) };

registerHooks({
  resolve(penentu, konteks, berikut) {
    for (const [awalan, folder] of Object.entries(ALIAS)) {
      if (penentu.startsWith(awalan)) penentu = new URL(penentu.slice(awalan.length), folder).href;
    }
    const relatif = penentu.startsWith('.') || penentu.startsWith('file:');
    if (relatif && !/\.[cm]?[jt]s$|\.json$/.test(penentu)) {
      const calon = new URL(`${penentu}.ts`, konteks.parentURL ?? pathToFileURL(process.cwd() + '/'));
      if (existsSync(fileURLToPath(calon))) penentu = calon.href;
    }
    return berikut(penentu, konteks);
  },
  load(alamat, konteks, berikut) {
    // Vite mengimpor JSON tanpa atribut `with { type: 'json' }`; di uji dijadikan modul biasa.
    if (alamat.endsWith('.json')) {
      return { format: 'module', source: `export default ${readFileSync(fileURLToPath(alamat), 'utf8')};`, shortCircuit: true };
    }
    return berikut(alamat, konteks);
  },
});
