import { useState } from 'react';
import { LABEL_STATUS } from '@kontrak/tipe';
import type { Kasus } from '@kontrak/tipe';
import { ubahStatus } from '../api';
import type { StatusManual } from '../api';
import { LabelSibuk, PitaGalat } from '../komponen/dasar';
import { Dialog } from '../komponen/Dialog';
import { useAksi } from '../utilitas/kait';
import { useToast } from '../komponen/Toast';

/** Status Diteruskan tidak ada di sini: itu hanya lewat tombol Teruskan ke Lontara+ (kontrak/api.md alamat 8). */
const PILIHAN: Array<{ status: StatusManual; uraian: string }> = [
  { status: 'diterima', uraian: 'Kembalikan ke awal, belum diperiksa.' },
  { status: 'diperiksa', uraian: 'Petugas sedang memeriksa aduan ini.' },
  { status: 'selesai', uraian: 'Masalah sudah ditangani. Semua pelapor dikabari.' },
];

const BATAS_PESAN = 300;

interface PropDialog {
  kasus: Kasus;
  daring: boolean;
  padaTutup(): void;
}

export function DialogUbahStatus({ kasus, daring, padaTutup }: PropDialog) {
  const [pilihan, setPilihan] = useState<StatusManual | null>(null);
  const [pesan, setPesan] = useState('');
  const aksi = useAksi();
  const toast = useToast();

  const simpan = async () => {
    if (!pilihan) return;
    const berhasil = await aksi.jalankan(async () => {
      await ubahStatus(kasus.id_kasus, pilihan, pilihan === 'selesai' && pesan.trim() !== '' ? pesan.trim() : undefined);
    });
    if (berhasil) {
      toast(`Kasus ${kasus.id_kasus} sekarang ${LABEL_STATUS[pilihan]}`);
      padaTutup();
    }
  };

  return (
    <Dialog judul="Ubah status" keterangan={`Kasus ${kasus.id_kasus}, sekarang ${LABEL_STATUS[kasus.status]}`} padaTutup={aksi.sibuk ? undefined : padaTutup}>
      <fieldset className="pt-pilihan" disabled={aksi.sibuk}>
        <legend className="pt-hanya-pembaca">Status baru</legend>
        {PILIHAN.filter((p) => p.status !== kasus.status).map((p) => (
          <label key={p.status} className="pt-pilihan__butir">
            <input type="radio" name="status-baru" value={p.status} checked={pilihan === p.status} onChange={() => setPilihan(p.status)} />
            <span>
              <span className="tl-teks-isi-tebal">{LABEL_STATUS[p.status]}</span>
              <span className="tl-teks-label-reguler pt-redup pt-blok">{p.uraian}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {pilihan === 'selesai' ? (
        <label className="pt-isian">
          <span className="tl-teks-label">Kabar untuk pelapor (boleh dikosongkan)</span>
          <textarea
            className="pt-isian__kotak pt-isian__kotak--tinggi tl-teks-isi-sedang"
            value={pesan}
            maxLength={BATAS_PESAN}
            placeholder="Misalnya: Lubang sudah ditambal petugas lapangan."
            disabled={aksi.sibuk}
            onChange={(kejadian) => setPesan(kejadian.target.value)}
          />
        </label>
      ) : null}

      {aksi.galat ? <PitaGalat judul="Status belum berubah" isi={aksi.galat} /> : null}
      {daring ? null : <p className="tl-teks-label pt-redup pt-rapat">Sambungan terputus. Status bisa diubah setelah tersambung lagi.</p>}

      <div className="pt-dialog__aksi">
        <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={aksi.sibuk} onClick={padaTutup}>
          Batal
        </button>
        <button type="button" className="tl-tombol tl-tombol--sedang" disabled={aksi.sibuk || !daring || !pilihan} onClick={() => void simpan()}>
          <LabelSibuk sibuk={aksi.sibuk} biasa="Simpan status" proses="Menyimpan..." />
        </button>
      </div>
    </Dialog>
  );
}
