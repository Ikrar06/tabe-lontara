import { el, isi } from '../alat/elemen';
import { BISA_MEMBACA, buatPembaca } from '../alat/pembaca';
import { ikon } from './ikon';

export interface TombolBacakan {
  tombol: HTMLButtonElement;
  henti: () => void;
}

/**
 * Satu tombol Bacakan/Berhenti yang bertahan antar gambar ulang layar.
 * Bentuk 'pil' berlabel (Periksa), bentuk 'ikon' bulat kaca untuk kepala di atas oranye (Detail).
 * Mengembalikan undefined bila browser tidak bisa membaca, supaya layar cukup tidak menampilkannya.
 */
export function buatTombolBacakan(ambilNaskah: () => string[], bentuk: 'pil' | 'ikon' = 'pil'): TombolBacakan | undefined {
  if (!BISA_MEMBACA) return undefined;
  const kelas = bentuk === 'ikon' ? 'tl-tombol-ikon tl-tombol-ikon--kaca' : 'tl-tombol tl-tombol--sedang tl-tombol--kedua';
  const tombol = el('button', { type: 'button', class: kelas });
  let membaca = false;
  const pembaca = buatPembaca((sedang) => {
    membaca = sedang;
    const label = sedang ? 'Berhenti' : 'Bacakan';
    if (bentuk === 'ikon') {
      tombol.setAttribute('aria-label', sedang ? 'Berhenti membacakan' : 'Bacakan aduan');
      tombol.setAttribute('aria-pressed', String(sedang));
      isi(tombol, ikon(sedang ? 'tutup' : 'pengeras', 20));
    } else {
      isi(tombol, ikon(sedang ? 'tutup' : 'pengeras', 20), el('span', { class: 'tl-tombol__label' }, label));
    }
  });
  tombol.addEventListener('click', () => (membaca ? pembaca.henti() : pembaca.mulai(ambilNaskah())));
  pembaca.henti();
  return { tombol, henti: pembaca.henti };
}
