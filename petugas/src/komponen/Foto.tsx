import { useAlamatFoto } from '../data/kait';
import { Ikon } from './Ikon';

interface PropFoto {
  /** Alamat berkas di Cloud Storage atau alamat siap muat. Kosong berarti tidak ada foto. */
  alamat: string | undefined;
  alt: string;
  bentuk: 'kecil' | 'sedang' | 'utama';
}

/** Foto aduan atau bukti. Tanpa foto atau gagal dimuat: kotak netral berikon, bukan gambar rusak. */
export function Foto({ alamat, alt, bentuk }: PropFoto) {
  const { url, gagal } = useAlamatFoto(alamat);
  const kelas = `pt-foto pt-foto--${bentuk}`;

  if (!alamat || gagal) {
    return (
      <span className={`${kelas} pt-foto--kosong`} role="img" aria-label={gagal ? 'Foto tidak bisa dimuat' : 'Tanpa foto'}>
        <Ikon nama={gagal ? 'peringatan' : 'suara'} ukuran={24} />
      </span>
    );
  }
  if (!url) return <span className={`${kelas} tl-kerangka`} aria-hidden="true" />;
  return <img className={kelas} src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />;
}
