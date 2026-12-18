import type { Kasus } from '@kontrak/tipe';
import maskot from '@maskot/maskot.svg';
import { ChipStatus, Keterangan, LABEL_TINGKAT, LabelAI } from '../komponen/dasar';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';

interface PropRingkas {
  kasus: Kasus;
  padaTutup(): void;
  padaPeriksa(id: string): void;
}

/** Panel samping di Peta kasus (acuan p03-peta-kasus.png): ringkasan satu kasus dan jalan ke rincian lengkap. */
export function RingkasKasus({ kasus, padaTutup, padaPeriksa }: PropRingkas) {
  return (
    <>
      <div className="pt-rincian__gulung">
        <div className="pt-rincian__kepala">
          <div className="pt-rincian__label">
            <span className="tl-teks-label-kapital pt-redup">Kasus {kasus.id_kasus}</span>
            <ChipStatus status={kasus.status} />
          </div>
          <button type="button" className="tl-tombol-ikon" aria-label="Tutup ringkasan kasus" onClick={padaTutup}>
            <Ikon nama="tutup" />
          </button>
        </div>
        <div className="pt-rincian__judul">
          <h2 className="tl-teks-judul-3 pt-rapat">{kasus.judul_usulan || 'Aduan tanpa judul'}</h2>
          <Keterangan ikon="lokasi">
            {kasus.nama_jalan}, Kel. {kasus.kelurahan}, Kec. {kasus.kecamatan}
          </Keterangan>
        </div>
        <Foto alamat={kasus.foto[0]} alt={`Foto kasus ${kasus.id_kasus}`} bentuk="utama" />
        {kasus.tingkat_mendesak ? (
          <div className="pt-cerita">
            <div className="pt-cerita__kepala">
              <span className="tl-teks-isi-tebal pt-judul-maskot">
                <img className="pt-maskot pt-maskot--kecil" src={maskot} alt="" />
                Mendesak: {LABEL_TINGKAT[kasus.tingkat_mendesak]}
              </span>
              <LabelAI lembut />
            </div>
            {kasus.alasan_mendesak ? <p className="tl-teks-isi pt-rapat">{kasus.alasan_mendesak}</p> : null}
          </div>
        ) : null}
        <Keterangan ikon="orang">{kasus.jumlah_pelapor} pelapor dalam kasus ini</Keterangan>
      </div>
      <div className="pt-rincian__kaki">
        <button type="button" className="tl-tombol tl-tombol--penuh" onClick={() => padaPeriksa(kasus.id_kasus)}>
          Periksa aduan
          <Ikon nama="kanan" />
        </button>
      </div>
    </>
  );
}
