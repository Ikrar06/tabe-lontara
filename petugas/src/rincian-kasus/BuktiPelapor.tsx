import { useState } from 'react';
import type { Aduan, Kasus } from '@kontrak/tipe';
import { pisahAduan } from '../api';
import type { Pantauan } from '../data/kait';
import { Kerangka, LabelSibuk, PitaGalat } from '../komponen/dasar';
import { Dialog } from '../komponen/Dialog';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';
import { useAksi } from '../utilitas/kait';
import { samarkanNomor } from '../utilitas/nomor';
import { tanggalJamWita } from '../utilitas/waktu';
import { useToast } from '../komponen/Toast';

const LABEL_KANAL = { suara: 'Lewat suara', ketik: 'Lewat ketik' } as const;

/**
 * Lokasi yang tidak berasal dari GPS (disebut warga lewat tanya jawab, atau dari foto) belum terverifikasi,
 * jadi petugas diberi tanda. Tanda ini hanya untuk petugas dan tidak disebutkan kepada warga (keputusan 19 Des 2026).
 * Tanda "Di luar Makassar" dari server (`di_luar_makassar`) diperlakukan sama: aduan tetap diterima (K-27).
 */
const lokasiDariWarga = (aduan: Aduan): boolean => aduan.lokasi.sumber !== 'gps';

/**
 * Nomor pelapor. Untuk kategori sensitif (kontak_rahasia, K-28) nomor disamarkan sampai petugas
 * menekan "Tampilkan". Ini hanya penyamaran tampilan; dokumen aduan tetap terbaca petugas.
 */
function KontakPelapor({ aduan }: { aduan: Aduan }) {
  const [terbuka, setTerbuka] = useState(false);
  const nomor = aduan.kontak_pelapor ?? '';
  if (!aduan.kontak_rahasia) {
    return <dd>{nomor} (pelapor setuju dihubungi; tidak ikut ke paket Lontara+)</dd>;
  }
  return (
    <dd className="pt-kontak-rahasia">
      <span className="tl-chip tl-chip--berikut">Rahasia</span>
      <span>{terbuka ? nomor : samarkanNomor(nomor)}</span>
      <button
        type="button"
        className="tl-tombol tl-tombol--sedang tl-tombol--kedua"
        aria-pressed={terbuka}
        onClick={() => setTerbuka((t) => !t)}
      >
        {terbuka ? 'Sembunyikan' : 'Tampilkan'}
      </button>
    </dd>
  );
}

function CeritaAduan({ aduan, bolehPisah, padaPisah }: { aduan: Aduan; bolehPisah: boolean; padaPisah(): void }) {
  return (
    <div className="pt-cerita">
      <div className="pt-cerita__kepala">
        <span className="tl-teks-isi-tebal">Cerita {aduan.kode_lacak}</span>
        <span className="tl-chip tl-chip--diproses">
          <Ikon nama={aduan.kanal === 'suara' ? 'suara' : 'pensil'} ukuran={16} />
          {LABEL_KANAL[aduan.kanal]}
        </span>
      </div>
      {lokasiDariWarga(aduan) ? (
        <span className="tl-chip tl-chip--berikut pt-cerita__tanda">
          <Ikon nama="lokasi" ukuran={16} />
          Lokasi dari warga
        </span>
      ) : null}
      {aduan.di_luar_makassar ? (
        <span className="tl-chip tl-chip--berikut pt-cerita__tanda">
          <Ikon nama="lokasi" ukuran={16} />
          Di luar Makassar
        </span>
      ) : null}
      {aduan.judul ? <p className="tl-teks-isi-tebal pt-rapat">{aduan.judul}</p> : null}
      <p className="tl-teks-isi-sedang pt-rapat pt-cerita__teks">{aduan.detail}</p>
      <dl className="pt-cerita__data tl-teks-label-reguler">
        <dt className="pt-redup">Masuk</dt>
        <dd>{tanggalJamWita(aduan.waktu)}</dd>
        {aduan.detail_alamat ? (
          <>
            <dt className="pt-redup">Patokan</dt>
            <dd>{aduan.detail_alamat}</dd>
          </>
        ) : null}
        {aduan.kontak_pelapor ? (
          <>
            <dt className="pt-redup">Kontak pelapor</dt>
            <KontakPelapor key={aduan.id_aduan} aduan={aduan} />
          </>
        ) : null}
        {aduan.disamarkan && aduan.disamarkan.length > 0 ? (
          <>
            <dt className="pt-redup">Disamarkan</dt>
            <dd>{aduan.disamarkan.join(', ')}</dd>
          </>
        ) : null}
      </dl>
      {bolehPisah ? (
        <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua pt-cerita__pisah" onClick={padaPisah}>
          <Ikon nama="pisah" />
          Pisahkan dari kasus ini
        </button>
      ) : null}
    </div>
  );
}

interface PropBukti {
  kasus: Kasus;
  aduan: Pantauan<Aduan[]>;
  daring: boolean;
  /** Dipanggil dengan id kasus baru setelah satu aduan dipisahkan. */
  padaBuka(id: string): void;
}

/** Foto, daftar semua pelapor, dan cerita pelapor yang dipilih (acuan p02-panel-semua-pelapor.png). */
export function BuktiPelapor({ kasus, aduan, daring, padaBuka }: PropBukti) {
  const [idDipilih, setIdDipilih] = useState<string | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Aduan | null>(null);
  const aksi = useAksi();

  const daftar = aduan.keadaan === 'siap' ? aduan.data : [];
  const dipilih = daftar.find((a) => a.id_aduan === idDipilih) ?? daftar[0] ?? null;
  const fotoUtama = dipilih?.foto[0] ?? kasus.foto[0];
  const jumlahFoto = daftar.reduce((n, a) => n + a.foto.length, 0);

  const toast = useToast();
  const pisahkan = async (sasaran: Aduan) => {
    const berhasil = await aksi.jalankan(async () => {
      const hasil = await pisahAduan(kasus.id_kasus, sasaran.id_aduan);
      padaBuka(hasil.id_kasus_baru);
    });
    if (berhasil) {
      setKonfirmasi(null);
      toast(`Laporan ${sasaran.kode_lacak} dipisah menjadi kasus sendiri`);
    }
  };

  return (
    <div className="pt-kolom">
      <Foto alamat={fotoUtama} alt={`Foto aduan ${dipilih?.kode_lacak ?? kasus.id_kasus}`} bentuk="utama" />

      <div className="pt-bagian__kepala">
        <h3 className="tl-teks-label-tebal pt-rapat">Semua pelapor ({kasus.jumlah_pelapor})</h3>
        {aduan.keadaan === 'siap' ? <span className="tl-teks-label-reguler pt-redup">{jumlahFoto} foto</span> : null}
      </div>

      {aduan.keadaan === 'memuat' ? <Kerangka bentuk="kotak" /> : null}
      {aduan.keadaan === 'galat' ? <PitaGalat judul="Cerita pelapor belum bisa dimuat" isi="Periksa sambungan, lalu buka lagi kasus ini." /> : null}
      {aduan.keadaan === 'siap' && daftar.length === 0 ? <p className="tl-teks-isi pt-redup pt-rapat">Belum ada aduan yang tercatat di kasus ini.</p> : null}

      {daftar.length > 0 ? (
        <ul className="pt-pelapor">
          {daftar.map((isi) => (
            <li key={isi.id_aduan}>
              <button type="button" className="pt-pelapor__butir" aria-pressed={isi.id_aduan === dipilih?.id_aduan} onClick={() => setIdDipilih(isi.id_aduan)}>
                <Foto alamat={isi.foto[0]} alt={`Foto ${isi.kode_lacak}`} bentuk="sedang" />
                <span className="tl-teks-label-tebal">{isi.kode_lacak}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {dipilih ? (
        <CeritaAduan aduan={dipilih} bolehPisah={kasus.jumlah_pelapor > 1 && kasus.status !== 'selesai'} padaPisah={() => setKonfirmasi(dipilih)} />
      ) : null}

      {konfirmasi ? (
        <Dialog judul="Pisahkan aduan ini?" keterangan={`${konfirmasi.kode_lacak} dari kasus ${kasus.id_kasus}`} padaTutup={aksi.sibuk ? undefined : () => setKonfirmasi(null)}>
          <p className="tl-teks-isi pt-rapat">
            Aduan {konfirmasi.kode_lacak} akan menjadi kasus sendiri. Kasus {kasus.id_kasus} tetap berisi pelapor lainnya.
          </p>
          {aksi.galat ? <PitaGalat judul="Belum berhasil dipisahkan" isi={aksi.galat} /> : null}
          <div className="pt-dialog__aksi">
            <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={aksi.sibuk} onClick={() => setKonfirmasi(null)}>
              Batal
            </button>
            <button type="button" className="tl-tombol tl-tombol--sedang" disabled={aksi.sibuk || !daring} onClick={() => void pisahkan(konfirmasi)}>
              <LabelSibuk sibuk={aksi.sibuk} biasa="Pisahkan" proses="Memisahkan..." />
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
