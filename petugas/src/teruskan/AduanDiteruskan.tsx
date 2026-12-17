import { useState } from 'react';
import type { HasilTeruskan, Kasus } from '@kontrak/tipe';
import type { CaraTeruskan } from '../api';
import { Dialog } from '../komponen/Dialog';
import { Ikon } from '../komponen/Ikon';
import { salinTeks } from '../utilitas/salin';

interface PropSelesai {
  kasus: Kasus;
  hasil: HasilTeruskan;
  cara: CaraTeruskan;
  padaTutup(): void;
}

/** Hanya alamat https atau http yang boleh dibuka dari tautan buatan server. */
function alamatAman(tautan: string): string | null {
  try {
    const alamat = new URL(tautan);
    return alamat.protocol === 'https:' || alamat.protocol === 'http:' ? alamat.href : null;
  } catch {
    return null;
  }
}

/** Dialog penutup (acuan p02-dialog-aduan-diteruskan.png). Tidak ada klaim tiket terkirim: yang tersimpan adalah draf. */
export function AduanDiteruskan({ kasus, hasil, cara, padaTutup }: PropSelesai) {
  const [keadaanSalin, setKeadaanSalin] = useState<'diam' | 'tersalin' | 'gagal'>('diam');
  const { paket, tautan_bukti: tautan } = hasil;
  const alamat = alamatAman(tautan);

  const salin = async () => setKeadaanSalin((await salinTeks(tautan)) ? 'tersalin' : 'gagal');

  return (
    <Dialog
      judul="Aduan diteruskan"
      keterangan={`Kasus ${kasus.id_kasus} tersimpan sebagai draf di Lontara+`}
      lambang={
        <span className="pt-dialog__lambang pt-dialog__lambang--baik">
          <Ikon nama="centang" ukuran={24} />
        </span>
      }
      padaTutup={padaTutup}
    >
      <p className="tl-teks-isi pt-rapat">
        Kasus {kasus.id_kasus} diteruskan dengan {paket.foto.length} foto dan kategori {paket.kategori}
        {cara === 'salin' ? ', disalin dengan tangan' : ''}. Status menjadi Diteruskan dan {kasus.jumlah_pelapor} pelapor melihatnya di HP mereka.
      </p>
      <div className="pt-tautan-bukti">
        <span className="tl-teks-isi-sedang-tebal">Tautan kirim bukti</span>
        <span className="tl-teks-label-reguler pt-redup">
          Sudah ikut di detail aduan. Petugas lapangan membuka tautannya, lalu memotret hasil langsung dari kamera.
        </span>
        <span className="tl-teks-label pt-tautan-bukti__alamat">{tautan}</span>
        <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" onClick={() => void salin()}>
          <Ikon nama={keadaanSalin === 'tersalin' ? 'centang' : 'salin'} />
          {keadaanSalin === 'tersalin' ? 'Tautan tersalin' : 'Salin tautan'}
        </button>
        {keadaanSalin === 'gagal' ? (
          <span className="tl-teks-label pt-redup" role="status">
            Browser menolak menyalin. Blok tautannya, lalu salin dengan tangan.
          </span>
        ) : null}
      </div>
      <div className="pt-dialog__aksi">
        {alamat ? (
          <a className="tl-tombol tl-tombol--sedang tl-tombol--kedua" href={alamat} target="_blank" rel="noopener noreferrer">
            Buka halaman bukti
            <Ikon nama="bukaTab" />
          </a>
        ) : null}
        <button type="button" className="tl-tombol tl-tombol--sedang" onClick={padaTutup}>
          Selesai
        </button>
      </div>
    </Dialog>
  );
}
