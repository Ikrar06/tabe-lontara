import type { Bukti, HasilCek, Kasus } from '@kontrak/tipe';
import maskot from '@maskot/maskot.svg';
import { putuskanBukti, ubahStatus } from '../api';
import { Keterangan, LabelAI, LabelSibuk, PitaGalat } from '../komponen/dasar';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';
import type { NamaIkon } from '../komponen/Ikon';
import { useAksi } from '../utilitas/kait';
import { tanggalJamWita } from '../utilitas/waktu';
import { useToast } from '../komponen/Toast';

const LABEL_KEPUTUSAN: Record<Bukti['keputusan'], string> = { menunggu: 'Menunggu dicek', disetujui: 'Disetujui', ditolak: 'Ditolak' };

function BarisCek({ ikon, judul, cek }: { ikon: NamaIkon; judul: string; cek: HasilCek | null }) {
  return (
    <li className="pt-cek__baris">
      <span className="pt-cek__ikon">
        <Ikon nama={ikon} />
      </span>
      <span className="pt-cek__teks">
        <span className="tl-teks-isi-tebal">{judul}</span>
        <span className="tl-teks-label-reguler pt-redup">{cek ? cek.keterangan : 'Cek ini belum tersedia. Bandingkan kedua foto dengan mata.'}</span>
      </span>
      {cek ? (
        <span className={cek.lulus ? 'tl-chip pt-chip--cocok' : 'tl-chip tl-chip--darurat'}>
          <Ikon nama={cek.lulus ? 'centang' : 'peringatan'} ukuran={16} />
          {cek.lulus ? 'Cocok' : 'Tidak cocok'}
        </span>
      ) : (
        <span className="tl-chip tl-chip--diproses">Belum diperiksa</span>
      )}
    </li>
  );
}

interface PropRincian {
  bukti: Bukti;
  kasus: Kasus | undefined;
  daring: boolean;
}

export function RincianBukti({ bukti, kasus, daring }: PropRincian) {
  const aksi = useAksi();
  const terkunci = aksi.sibuk || !daring;
  const kasusSelesai = kasus?.status === 'selesai';

  const toast = useToast();
  const jalankan = async (kerja: () => Promise<void>, kabar: string) => {
    if (await aksi.jalankan(kerja)) toast(kabar);
  };
  const tandaiSelesai = () => ubahStatus(bukti.id_kasus, 'selesai').then(() => undefined);
  const setujui = () =>
    void jalankan(async () => {
      await putuskanBukti(bukti.id_bukti, 'disetujui');
      // Kasus yang sudah Selesai tidak diubah lagi, supaya persetujuan tidak tampak gagal.
      if (!kasusSelesai) await tandaiSelesai();
    }, `Bukti disetujui, kasus ${bukti.id_kasus} Selesai`);
  const tolak = () => void jalankan(() => putuskanBukti(bukti.id_bukti, 'ditolak'), 'Bukti ditolak');
  const selesaikan = () => void jalankan(tandaiSelesai, `Kasus ${bukti.id_kasus} ditandai Selesai`);

  return (
    <>
      <div className="pt-rincian__gulung">
        <div className="pt-rincian__judul">
          <div className="pt-rincian__label">
            <span className="tl-teks-label-kapital pt-redup">Bukti kasus {bukti.id_kasus}</span>
            <span className={bukti.keputusan === 'disetujui' ? 'tl-chip tl-chip--selesai' : 'tl-chip'}>{LABEL_KEPUTUSAN[bukti.keputusan]}</span>
          </div>
          <h2 className="tl-teks-judul-2 pt-rapat">{kasus?.judul_usulan || `Kasus ${bukti.id_kasus}`}</h2>
          {kasus ? (
            <div className="pt-rincian__meta">
              <Keterangan ikon="lokasi">
                {kasus.nama_jalan}, Kel. {kasus.kelurahan}
              </Keterangan>
              <Keterangan ikon="orang">{kasus.jumlah_pelapor} pelapor</Keterangan>
            </div>
          ) : null}
        </div>

        <div className="pt-banding">
          <figure className="pt-banding__sisi">
            <div className="pt-banding__bingkai">
              <Foto alamat={kasus?.foto[0]} alt="Foto dari warga sebelum ditangani" bentuk="utama" />
              <span className="tl-teks-label-kapital pt-banding__tanda">Sebelum</span>
            </div>
            <figcaption className="pt-redup">
              <Keterangan ikon="jam">Foto warga{kasus ? `, ${tanggalJamWita(kasus.waktu_dibuat)}` : ''}</Keterangan>
            </figcaption>
          </figure>
          <figure className="pt-banding__sisi">
            <div className="pt-banding__bingkai">
              <Foto alamat={bukti.foto} alt="Foto dari petugas lapangan sesudah ditangani" bentuk="utama" />
              <span className="tl-teks-label-kapital pt-banding__tanda pt-banding__tanda--sesudah">Sesudah</span>
            </div>
            <figcaption className="pt-redup">
              <Keterangan ikon="jam">Foto petugas lapangan, {tanggalJamWita(bukti.waktu)}</Keterangan>
            </figcaption>
          </figure>
        </div>

        <section className="pt-saran" aria-label="Pemeriksaan Tabe'">
          <div className="pt-bagian__kepala pt-cek__kepala">
            <h3 className="tl-teks-isi-sedang-tebal pt-rapat pt-judul-maskot">
              <img className="pt-maskot pt-maskot--kecil" src={maskot} alt="" />
              Pemeriksaan Tabe'
            </h3>
            <LabelAI />
          </div>
          <ul className="pt-cek">
            <BarisCek ikon="lokasi" judul="Lokasi" cek={bukti.cek.lokasi} />
            <BarisCek ikon="jam" judul="Waktu" cek={bukti.cek.waktu} />
            <BarisCek ikon="mata" judul="Kemiripan tempat" cek={bukti.cek.kemiripan} />
          </ul>
        </section>

        {aksi.galat ? <PitaGalat judul="Belum tersimpan" isi={aksi.galat} /> : null}
        {bukti.keputusan === 'disetujui' && kasus && !kasusSelesai ? (
          <PitaGalat judul="Bukti sudah disetujui, kasus belum Selesai" isi="Tekan Tandai Selesai supaya pelapor dikabari." />
        ) : null}
      </div>

      <div className="pt-rincian__kaki">
        {bukti.keputusan === 'menunggu' ? (
          <>
            <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={terkunci} onClick={tolak}>
              <Ikon nama="kamera" />
              Tolak, minta foto ulang
            </button>
            <span className="pt-rincian__renggang" />
            <button type="button" className="tl-tombol" disabled={terkunci} onClick={setujui}>
              <Ikon nama="centangBulat" />
              <LabelSibuk sibuk={aksi.sibuk} biasa="Setujui, tandai Selesai" proses="Menyimpan..." />
            </button>
          </>
        ) : null}
        {bukti.keputusan === 'disetujui' && kasus && !kasusSelesai ? (
          <>
            <span className="pt-rincian__renggang" />
            <button type="button" className="tl-tombol" disabled={terkunci} onClick={selesaikan}>
              <LabelSibuk sibuk={aksi.sibuk} biasa="Tandai Selesai" proses="Menyimpan..." />
            </button>
          </>
        ) : null}
        {bukti.keputusan === 'ditolak' || (bukti.keputusan === 'disetujui' && (kasusSelesai || !kasus)) ? (
          <p className="tl-teks-isi pt-redup pt-rapat">
            {bukti.keputusan === 'ditolak' ? 'Bukti ini ditolak. Petugas lapangan perlu memotret ulang.' : 'Bukti disetujui dan kasus sudah Selesai.'}
          </p>
        ) : null}
      </div>
    </>
  );
}
