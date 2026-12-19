import { useState } from 'react';
import type { Kasus } from '@kontrak/tipe';
import type { UbahanTeruskan } from '../api';
import { useAduan, useJejak } from '../data/kait';
import { ChipStatus, Keterangan } from '../komponen/dasar';
import { Ikon } from '../komponen/Ikon';
import { DialogTeruskan } from '../teruskan/DialogTeruskan';
import type { ModeTeruskan } from '../teruskan/DialogTeruskan';
import { tanggalJamWita } from '../utilitas/waktu';
import { HasilPemeriksaan, IsianLontara, TanpaSaran, ubahanSah } from './BagianSaran';
import { BuktiPelapor } from './BuktiPelapor';
import { DialogUbahStatus } from './DialogUbahStatus';
import { JejakAgen } from './JejakAgen';

interface PropPanel {
  kasus: Kasus;
  ubahan: UbahanTeruskan;
  daring: boolean;
  padaUbahan(ubahan: UbahanTeruskan): void;
  sebelum?: () => void;
  berikut?: () => void;
  padaBuka(id: string): void;
}

type DialogBuka = { jenis: 'status' } | { jenis: 'teruskan'; mode: ModeTeruskan } | null;

export function PanelRincian({ kasus, ubahan, daring, padaUbahan, sebelum, berikut, padaBuka }: PropPanel) {
  const [dialog, setDialog] = useState<DialogBuka>(null);
  const aduan = useAduan(kasus.id_kasus);
  const jejak = useJejak(kasus.tanpa_saran_agen ? null : kasus.id_kasus);

  const sudahLewat = kasus.status === 'diteruskan' || kasus.status === 'selesai';
  const bisaTeruskan = daring && !sudahLewat && ubahanSah(kasus, ubahan);

  return (
    <>
      <div className="pt-rincian__gulung">
        <div className="pt-rincian__kepala">
          <div className="pt-rincian__judul">
            <div className="pt-rincian__label">
              <span className="tl-teks-label-kapital pt-redup">Kasus {kasus.id_kasus}</span>
              <ChipStatus status={kasus.status} />
            </div>
            <h2 className="tl-teks-judul-2 pt-rapat">{(ubahan.judul ?? kasus.judul_usulan) || 'Aduan tanpa judul'}</h2>
            <div className="pt-rincian__meta">
              <Keterangan ikon="lokasi">
                {kasus.nama_jalan}, Kel. {kasus.kelurahan}, Kec. {kasus.kecamatan}
              </Keterangan>
              <Keterangan ikon="jam">Masuk {tanggalJamWita(kasus.waktu_dibuat)}</Keterangan>
              <Keterangan ikon="orang">{kasus.jumlah_pelapor} pelapor</Keterangan>
              {kasus.di_luar_makassar ? (
                <span className="tl-chip tl-chip--berikut">
                  <Ikon nama="lokasi" ukuran={16} />
                  Di luar Makassar
                </span>
              ) : null}
            </div>
          </div>
          <div className="pt-rincian__pindah">
            <button type="button" className="tl-tombol-ikon" aria-label="Kasus sebelumnya" disabled={!sebelum} onClick={sebelum}>
              <Ikon nama="kiri" />
            </button>
            <button type="button" className="tl-tombol-ikon" aria-label="Kasus berikutnya" disabled={!berikut} onClick={berikut}>
              <Ikon nama="kanan" />
            </button>
          </div>
        </div>

        <div className="pt-rincian__kolom">
          <BuktiPelapor kasus={kasus} aduan={aduan} daring={daring} padaBuka={padaBuka} />
          <div className="pt-kolom">
            {kasus.tanpa_saran_agen ? <TanpaSaran /> : <HasilPemeriksaan kasus={kasus} />}
            <IsianLontara kasus={kasus} ubahan={ubahan} terkunci={sudahLewat} padaUbahan={padaUbahan} />
          </div>
        </div>

        {kasus.tanpa_saran_agen ? null : <JejakAgen jejak={jejak} />}
      </div>

      <div className="pt-rincian__kaki">
        <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={!daring} onClick={() => setDialog({ jenis: 'status' })}>
          <Ikon nama="pensil" />
          Ubah status
        </button>
        <span className="pt-rincian__renggang" />
        <button
          type="button"
          className="tl-tombol tl-tombol--sedang tl-tombol--kedua"
          disabled={!bisaTeruskan}
          onClick={() => setDialog({ jenis: 'teruskan', mode: 'salin' })}
        >
          <Ikon nama="salin" />
          Salin paket
        </button>
        <button type="button" className="tl-tombol" disabled={!bisaTeruskan} onClick={() => setDialog({ jenis: 'teruskan', mode: 'adaptor' })}>
          <Ikon nama="kirim" />
          Teruskan ke Lontara+
        </button>
      </div>

      {dialog?.jenis === 'status' ? <DialogUbahStatus kasus={kasus} daring={daring} padaTutup={() => setDialog(null)} /> : null}
      {dialog?.jenis === 'teruskan' ? (
        <DialogTeruskan kasus={kasus} ubahan={ubahan} modeAwal={dialog.mode} daring={daring} padaTutup={() => setDialog(null)} />
      ) : null}
    </>
  );
}
