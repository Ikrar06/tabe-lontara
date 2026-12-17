import { useState } from 'react';
import type { HasilTeruskan } from '@kontrak/tipe';
import { Ikon } from '../komponen/Ikon';
import { salinTeks } from '../utilitas/salin';
import { susunPerintah } from './perintah-adaptor';

type Tanda = 'selesai' | 'sekarang' | 'menunggu';

function Langkah({ tanda, judul, isi }: { tanda: Tanda; judul: string; isi: string }) {
  return (
    <li className={`pt-langkah pt-langkah--${tanda}`}>
      <span className="pt-langkah__tanda">{tanda === 'selesai' ? <Ikon nama="centang" ukuran={16} /> : null}</span>
      <span className="tl-teks-isi-tebal">{judul}</span>
      <span className="tl-teks-label-reguler pt-langkah__isi">{isi}</span>
    </li>
  );
}

interface PropLangkah {
  hasil: HasilTeruskan;
  padaTersalin(): void;
  tersalin: boolean;
}

/**
 * Daftar langkah meneruskan (acuan p02-dialog-meneruskan.png). Dasbor tidak
 * bisa melihat tab Lontara+, jadi yang dicentang otomatis hanya langkah di
 * sisi dasbor; sisanya dinyatakan petugas.
 */
export function LangkahAdaptor({ hasil, padaTersalin, tersalin }: PropLangkah) {
  const [gagalSalin, setGagalSalin] = useState(false);
  const { paket } = hasil;

  const salin = async () => {
    const berhasil = await salinTeks(susunPerintah(paket));
    setGagalSalin(!berhasil);
    if (berhasil) padaTersalin();
  };

  return (
    <>
      <ol className="pt-langkah-daftar">
        <Langkah tanda="selesai" judul="Paket disusun" isi={`${paket.foto.length} foto, kategori ${paket.kategori}`} />
        <Langkah tanda={tersalin ? 'selesai' : 'sekarang'} judul="Salin perintah" isi={tersalin ? 'Sudah di papan klip' : 'Tekan tombol di bawah'} />
        <Langkah tanda={tersalin ? 'sekarang' : 'menunggu'} judul="Tempel di tab Lontara+" isi="Form Buat Aduan, konsol browser" />
        <Langkah tanda="menunggu" judul="Draf tersimpan" isi={'Muncul "Draft aduan tersimpan."'} />
      </ol>

      <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua tl-tombol--penuh" onClick={() => void salin()}>
        <Ikon nama={tersalin ? 'centang' : 'salin'} />
        {tersalin ? 'Salin perintah lagi' : 'Salin perintah'}
      </button>
      {gagalSalin ? (
        <p className="tl-teks-label pt-redup pt-rapat" role="status">
          Browser menolak menyalin. Pakai Salin paket untuk menyalin tiap isian.
        </p>
      ) : null}
      <p className="tl-teks-label-reguler pt-redup pt-rapat">
        Buka tab Lontara+ yang sudah login di form Buat Aduan, buka konsol browser, tempel perintah, lalu tekan Enter. Pengisian berhenti di Simpan Draft; tombol Kirim Aduan tidak ditekan.
      </p>
    </>
  );
}
