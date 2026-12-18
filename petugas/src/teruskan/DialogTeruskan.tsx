import { useCallback, useEffect, useRef, useState } from 'react';
import maskot from '@maskot/maskot.svg';
import type { HasilTeruskan, Kasus } from '@kontrak/tipe';
import { tandaiDiteruskan, teruskan } from '../api';
import type { CaraTeruskan, UbahanTeruskan } from '../api';
import { Kerangka, LabelSibuk, PitaGalat } from '../komponen/dasar';
import { Dialog } from '../komponen/Dialog';
import { Ikon } from '../komponen/Ikon';
import { pesanGalat } from '../utilitas/galat';
import { useAksi } from '../utilitas/kait';
import { AduanDiteruskan } from './AduanDiteruskan';
import { Langkah, LangkahAdaptor } from './LangkahAdaptor';
import { SalinPaket } from './SalinPaket';

export type ModeTeruskan = 'adaptor' | 'salin';

type Tahap =
  | { nama: 'menyusun' }
  | { nama: 'adaptor'; hasil: HasilTeruskan }
  | { nama: 'salin'; hasil: HasilTeruskan }
  | { nama: 'gagal'; hasil: HasilTeruskan | null; pesan: string }
  | { nama: 'selesai'; hasil: HasilTeruskan; cara: CaraTeruskan };

const PESAN_DRAF_GAGAL =
  'Draf belum tersimpan di Lontara+. Periksa isian di form sebelum mengulang.';

interface PropDialog {
  kasus: Kasus;
  ubahan: UbahanTeruskan;
  modeAwal: ModeTeruskan;
  daring: boolean;
  padaTutup(): void;
}

const Maskot = () => <img className="pt-dialog__lambang pt-maskot" src={maskot} alt="" />;

export function DialogTeruskan({ kasus, ubahan, modeAwal, daring, padaTutup }: PropDialog) {
  const [tahap, setTahap] = useState<Tahap>({ nama: 'menyusun' });
  const [tersalin, setTersalin] = useState(false);
  const sudahMulai = useRef(false);
  const aksi = useAksi();
  const perihal = `Kasus ${kasus.id_kasus}, ${kasus.jumlah_pelapor} pelapor`;

  const susun = useCallback(async () => {
    setTahap({ nama: 'menyusun' });
    try {
      const hasil = await teruskan(kasus.id_kasus, {
        judul: (ubahan.judul ?? kasus.judul_usulan).trim(),
        kategori: ubahan.kategori ?? kasus.kategori_usulan,
      });
      setTahap({ nama: modeAwal, hasil });
    } catch (galat) {
      setTahap({ nama: 'gagal', hasil: null, pesan: pesanGalat(galat) });
    }
  }, [kasus.id_kasus, kasus.judul_usulan, kasus.kategori_usulan, modeAwal, ubahan.judul, ubahan.kategori]);

  // Paket hanya diminta sekali per dialog: tiap permintaan membuat tautan bukti baru di server.
  useEffect(() => {
    if (sudahMulai.current) return;
    sudahMulai.current = true;
    void susun();
  }, [susun]);

  const tandai = async (hasil: HasilTeruskan, cara: CaraTeruskan) => {
    const berhasil = await aksi.jalankan(async () => {
      await tandaiDiteruskan(kasus.id_kasus, cara);
    });
    if (berhasil) setTahap({ nama: 'selesai', hasil, cara });
  };

  const galatTandai = aksi.galat ? <PitaGalat judul="Status belum berubah" isi={aksi.galat} /> : null;
  const tutupBilaBoleh = aksi.sibuk ? undefined : padaTutup;

  if (tahap.nama === 'menyusun') {
    return (
      <Dialog judul="Menyusun paket untuk Lontara+" keterangan={perihal} lambang={<Maskot />}>
        <div className="pt-langkah-daftar" role="status" aria-label="Menyusun paket">
          <Kerangka />
          <Kerangka lebar="separuh" />
          <Kerangka />
        </div>
      </Dialog>
    );
  }

  if (tahap.nama === 'selesai') {
    return <AduanDiteruskan kasus={kasus} hasil={tahap.hasil} cara={tahap.cara} padaTutup={padaTutup} />;
  }

  if (tahap.nama === 'gagal') {
    const { hasil } = tahap;
    return (
      <Dialog judul="Belum berhasil diteruskan" keterangan={perihal} lambang={<Maskot />} padaTutup={padaTutup}>
        <p className="tl-teks-isi pt-rapat">{tahap.pesan}</p>
        {hasil ? (
          <ol className="pt-langkah-daftar">
            <Langkah tanda="selesai" judul="Foto aduan" isi={`${hasil.paket.foto.length} foto`} />
            <Langkah tanda="selesai" judul="Lokasi dan alamat" isi={hasil.paket.pilih_saran} />
            <Langkah tanda="selesai" judul="Detail aduan" isi="Cerita pelapor dan tautan bukti" />
            <Langkah tanda="selesai" judul="Judul dan kategori" isi={hasil.paket.kategori} />
            <Langkah tanda="sekarang" judul="Draf Lontara+" isi="Belum tersimpan" />
          </ol>
        ) : null}
        <div className="pt-dialog__aksi">
          <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={!hasil} onClick={() => hasil && setTahap({ nama: 'salin', hasil })}>
            Salin paket
          </button>
          <button type="button" className="tl-tombol tl-tombol--sedang" disabled={!daring} onClick={() => (hasil ? setTahap({ nama: 'adaptor', hasil }) : void susun())}>
            <Ikon nama="muatUlang" />
            Coba lagi
          </button>
        </div>
        <button type="button" className="pt-tautan tl-teks-label" onClick={padaTutup}>
          Tutup, kasus tetap belum diteruskan
        </button>
      </Dialog>
    );
  }

  if (tahap.nama === 'salin') {
    const { hasil } = tahap;
    return (
      <Dialog judul="Salin paket ke Lontara+" keterangan={perihal} lambang={<Maskot />} padaTutup={tutupBilaBoleh}>
        <p className="tl-teks-isi pt-rapat">Salin tiap isian ke form Lontara+, simpan sebagai draf, lalu tekan tombol di bawah.</p>
        <SalinPaket hasil={hasil} />
        {galatTandai}
        <div className="pt-dialog__aksi">
          <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={aksi.sibuk} onClick={padaTutup}>
            Batalkan
          </button>
          <button type="button" className="tl-tombol tl-tombol--sedang" disabled={aksi.sibuk || !daring} onClick={() => void tandai(hasil, 'salin')}>
            <LabelSibuk sibuk={aksi.sibuk} biasa="Sudah saya teruskan" proses="Menyimpan..." />
          </button>
        </div>
      </Dialog>
    );
  }

  const { hasil } = tahap;
  return (
    <Dialog judul="Teruskan ke form Lontara+" keterangan={perihal} lambang={<Maskot />} padaTutup={tutupBilaBoleh}>
      <p className="tl-teks-isi pt-rapat">Tabe' mengisi form Lontara+ untuk kasus ini. Biasanya kurang dari satu menit.</p>
      <LangkahAdaptor hasil={hasil} tersalin={tersalin} padaTersalin={() => setTersalin(true)} />
      {galatTandai}
      <div className="pt-dialog__aksi">
        <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={aksi.sibuk} onClick={() => setTahap({ nama: 'gagal', hasil, pesan: PESAN_DRAF_GAGAL })}>
          Belum berhasil
        </button>
        <button type="button" className="tl-tombol tl-tombol--sedang" disabled={aksi.sibuk || !daring || !tersalin} onClick={() => void tandai(hasil, 'adaptor')}>
          <LabelSibuk sibuk={aksi.sibuk} biasa="Draf sudah tersimpan" proses="Menyimpan..." />
        </button>
      </div>
      <div className="pt-dialog__bawah">
        <button type="button" className="pt-tautan tl-teks-label" disabled={aksi.sibuk} onClick={() => setTahap({ nama: 'salin', hasil })}>
          Salin paket per isian
        </button>
        <button type="button" className="pt-tautan tl-teks-label" disabled={aksi.sibuk} onClick={padaTutup}>
          Batalkan
        </button>
      </div>
    </Dialog>
  );
}
