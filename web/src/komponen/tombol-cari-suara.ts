import { el, isi } from '../alat/elemen';
import { dikteTersedia, mulaiDikte } from '../alat/dikte';
import type { GalatDikte } from '../alat/dikte';
import { kodeDariUcapan } from '../alat/kode-ucapan';
import { ikon } from './ikon';

/**
 * Tombol di ujung kotak cari nomor aduan (acuan w08): mikrofon saat kotak kosong,
 * panah kirim setelah ada ketikan, dan tombol berhenti selama mendengar.
 * Mikrofon baru diminta saat tombol ditekan.
 */

const CONTOH = 'misalnya TL nol empat satu delapan';

const PESAN_GALAT: Readonly<Record<GalatDikte, string>> = {
  izin: 'Mikrofon belum diizinkan. Ketuk ikon gembok di samping alamat situs, pilih Izin, lalu nyalakan Mikrofon. Anda juga bisa mengetik nomornya.',
  sunyi: `Tidak terdengar suara. Tekan mikrofon lalu sebut nomor aduan, ${CONTOH}.`,
  internet: 'Pengenal suara butuh internet. Ketik nomornya, atau coba lagi saat sinyal ada.',
  lain: 'Suara belum bisa dikenali di HP ini. Ketik nomornya saja.',
};

interface PropCariSuara {
  isian: HTMLInputElement;
  pesan: HTMLElement;
  /** Dipanggil dengan nomor yang sudah rapi, misalnya TL-0418. */
  padaKode(kode: string): void;
}

export function buatTombolCariSuara({ isian, pesan, padaKode }: PropCariSuara): { tombol: HTMLButtonElement; henti: () => void } {
  const tombol = el('button', { type: 'submit', class: 'tl-tombol-ikon tl-cari__aksi' });
  const bisaDikte = dikteTersedia();
  let henti: (() => void) | null = null;
  let mendengar = false;
  /** Benar bila warga sendiri menekan berhenti: tidak perlu pesan "belum tertangkap". */
  let dibatalkan = false;

  const atur = (): void => {
    const pakaiMik = bisaDikte && isian.value.trim() === '';
    tombol.type = mendengar || pakaiMik ? 'button' : 'submit';
    tombol.classList.toggle('tl-cari__aksi--dengar', mendengar);
    tombol.setAttribute('aria-label', mendengar ? 'Berhenti mendengarkan' : pakaiMik ? 'Sebut nomor aduan' : 'Cari nomor aduan');
    isi(tombol, ikon(mendengar ? 'tutup' : pakaiMik ? 'mikrofon' : 'kanan', 20));
  };

  const mulai = (): void => {
    let kode: string | undefined;
    let galat = false;
    dibatalkan = false;
    mendengar = true;
    isian.value = '';
    pesan.textContent = `Mendengarkan. Sebut nomor aduan, ${CONTOH}.`;
    atur();
    const berhenti = mulaiDikte({
      padaTeks(teks, akhir) {
        // Ucapan sementara hanya ditampilkan; kotak cari baru diisi bila ucapan akhir berisi nomor.
        if (!akhir) {
          pesan.textContent = `Terdengar: ${teks}`;
          return;
        }
        kode = kodeDariUcapan(teks);
        if (kode) isian.value = kode;
      },
      padaGalat(jenis) {
        galat = true;
        pesan.textContent = PESAN_GALAT[jenis];
      },
      padaSelesai() {
        mendengar = false;
        henti = null;
        atur();
        if (dibatalkan) {
          pesan.textContent = '';
        } else if (kode) {
          pesan.textContent = '';
          padaKode(kode);
        } else if (!galat) {
          pesan.textContent = `Nomor aduan belum tertangkap. Tekan mikrofon dan sebut pelan, ${CONTOH}.`;
        }
      },
    });
    if (mendengar) henti = berhenti;
  };

  tombol.addEventListener('click', (kejadian) => {
    if (tombol.type === 'submit') return;
    kejadian.preventDefault();
    if (henti) {
      dibatalkan = true;
      henti();
      return;
    }
    mulai();
  });
  isian.addEventListener('input', atur);
  atur();

  return {
    tombol,
    henti: () => {
      dibatalkan = true;
      henti?.();
      isian.removeEventListener('input', atur);
    },
  };
}
