import type { ReactNode } from 'react';
import { LABEL_STATUS } from '@kontrak/tipe';
import type { Status, Tingkat } from '@kontrak/tipe';
import { Ikon } from './Ikon';
import type { NamaIkon } from './Ikon';

/** Wajib di samping setiap taksiran AI (DESIGN.md, Components). */
/** Label wajib untuk taksiran agen. Pekat di kepala bagian (acuan p01, p02); lembut di dalam baris yang sudah ramai. */
export function LabelAI({ lembut = false }: { lembut?: boolean }) {
  return <span className={lembut ? 'pt-label-ai pt-label-ai--lembut tl-teks-label-kapital' : 'pt-label-ai tl-teks-label-kapital'}>perkiraan AI</span>;
}

const KELAS_STATUS: Record<Status, string> = {
  diterima: 'tl-chip',
  diperiksa: 'tl-chip tl-chip--diproses',
  diteruskan: 'tl-chip tl-chip--diproses',
  selesai: 'tl-chip tl-chip--selesai',
};

export function ChipStatus({ status }: { status: Status }) {
  return <span className={KELAS_STATUS[status]}>{LABEL_STATUS[status]}</span>;
}

export const LABEL_TINGKAT: Record<Tingkat, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };
const ISI_BATANG: Record<Tingkat, number> = { rendah: 1, sedang: 2, tinggi: 3 };

/** Tiga batang seperti acuan p02, selalu disertai teks tingkatnya. */
export function BatangTingkat({ tingkat }: { tingkat: Tingkat }) {
  return (
    <span className="pt-batang" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= ISI_BATANG[tingkat] ? 'pt-batang__isi pt-batang__isi--nyala' : 'pt-batang__isi'} />
      ))}
    </span>
  );
}

interface PropKeadaan {
  ikon: NamaIkon;
  judul: string;
  isi: string;
  nada?: 'biasa' | 'baik';
  children?: ReactNode;
}

/** Keadaan kosong atau galat di tengah panel: ikon bulat, judul, kalimat, satu aksi. */
export function Keadaan({ ikon, judul, isi, nada = 'biasa', children }: PropKeadaan) {
  return (
    <div className="tl-keadaan pt-keadaan">
      <span className={nada === 'baik' ? 'tl-keadaan__ikon pt-keadaan__ikon--baik' : 'tl-keadaan__ikon'}>
        <Ikon nama={ikon} ukuran={24} />
      </span>
      <p className="tl-keadaan__judul">{judul}</p>
      <p className="tl-keadaan__isi tl-teks-isi">{isi}</p>
      {children}
    </div>
  );
}

interface PropPitaGalat {
  judul: string;
  isi?: string;
  children?: ReactNode;
}

/** Galat yang tidak menghentikan layar: merah lembut, bukan merah penuh. */
export function PitaGalat({ judul, isi, children }: PropPitaGalat) {
  return (
    <div className="tl-pita pt-pita" role="alert">
      <span className="pt-pita__ikon">
        <Ikon nama="peringatan" />
      </span>
      <div className="pt-pita__teks">
        <span className="tl-pita__judul">{judul}</span>
        {isi ? <span>{isi}</span> : null}
      </div>
      {children}
    </div>
  );
}

/** Baris kerangka muat. `tinggi` memilih salah satu ukuran yang ada di gaya. */
export function Kerangka({ bentuk = 'baris', lebar = 'penuh' }: { bentuk?: 'baris' | 'judul' | 'kotak' | 'foto' | 'tombol'; lebar?: 'penuh' | 'separuh' | 'pendek' }) {
  return <span className={`tl-kerangka pt-kerangka pt-kerangka--${bentuk} pt-kerangka--${lebar}`} aria-hidden="true" />;
}

/** Baris "ikon lalu teks" kecil di bawah judul. */
export function Keterangan({ ikon, children }: { ikon: NamaIkon; children: ReactNode }) {
  return (
    <span className="pt-keterangan tl-teks-label-reguler">
      <Ikon nama={ikon} ukuran={16} />
      {children}
    </span>
  );
}

interface PropLabelSibuk {
  sibuk: boolean;
  biasa: string;
  proses: string;
}

/**
 * Label tombol yang berganti saat permintaan berjalan tanpa mengubah lebar tombol:
 * kedua teks ditumpuk di satu sel grid, yang tidak aktif disembunyikan, jadi tombol
 * selalu selebar teks terpanjang dan tata letak di sekitarnya tidak bergeser.
 */
export function LabelSibuk({ sibuk, biasa, proses }: PropLabelSibuk) {
  return (
    <span className="pt-label-sibuk">
      <span className={sibuk ? 'pt-label-sibuk__mati' : undefined} aria-hidden={sibuk}>
        {biasa}
      </span>
      <span className={sibuk ? undefined : 'pt-label-sibuk__mati'} aria-hidden={!sibuk}>
        {proses}
      </span>
    </span>
  );
}
