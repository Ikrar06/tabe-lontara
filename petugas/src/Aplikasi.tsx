import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { LayarAduanMasuk } from './aduan-masuk/LayarAduanMasuk';
import { LayarBeranda } from './beranda/LayarBeranda';
import { LayarBukti } from './bukti/LayarBukti';
import { useBukti, useKasus } from './data/kait';
import { MenuSamping } from './kerangka/MenuSamping';
import { Kerangka, PitaGalat } from './komponen/dasar';
import { TAMPIL_PITA_UJI } from './lingkungan';
import { LayarMasuk } from './masuk/LayarMasuk';
import { useRute } from './navigasi';
import { LayarPeta } from './peta/LayarPeta';
import { PenyediaKonteksSesi, useSesi } from './sesi/KonteksSesi';
import type { Pengguna } from './sesi/tipe';
import { useDaring } from './utilitas/kait';

/** Di bawah lebar ini (tablet, laptop kecil) menu samping otomatis ciut supaya isi mendapat ruang. */
const LAYAR_SEMPIT = '(max-width: 1023px)';

/**
 * Buka-tutup menu samping lewat View Transitions: browser memotret keadaan lama dan baru lalu
 * menganimasikannya di compositor, jadi isi halaman tidak dihitung ulang tata letaknya tiap frame.
 * Browser tanpa dukungan atau pengguna yang memilih kurangi gerak langsung berganti tanpa animasi.
 */
function gantiDenganTransisi(ubah: () => void) {
  const kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (kurangiGerak || typeof document.startViewTransition !== 'function') {
    ubah();
    return;
  }
  document.startViewTransition(() => flushSync(ubah));
}

/** Data hanya dipantau di dalam komponen ini, yang baru dirender setelah login dan klaim petugas lolos. */
function Dasbor({ pengguna, padaKeluar }: { pengguna: Pengguna; padaKeluar(): void }) {
  const [ciut, setCiut] = useState(() => window.matchMedia(LAYAR_SEMPIT).matches);
  useEffect(() => {
    const media = window.matchMedia(LAYAR_SEMPIT);
    const ikuti = (kejadian: MediaQueryListEvent) => setCiut(kejadian.matches);
    media.addEventListener('change', ikuti);
    return () => media.removeEventListener('change', ikuti);
  }, []);
  const [ulang, setUlang] = useState(0);
  const { rute, buka } = useRute();
  const daring = useDaring();
  const kasus = useKasus(ulang);
  const bukti = useBukti(ulang);
  const cobaLagi = () => setUlang((n) => n + 1);

  const lencana = {
    aduan: kasus.keadaan === 'siap' ? kasus.data.filter((k) => k.status === 'diterima').length : 0,
    bukti: bukti.keadaan === 'siap' ? bukti.data.filter((b) => b.keputusan === 'menunggu').length : 0,
  };
  const bukaKasus = (id: string | null) => buka({ menu: 'aduan', id });

  return (
    <div className={ciut ? 'pt-dasbor pt-dasbor--ciut' : 'pt-dasbor'}>
      <MenuSamping aktif={rute.menu} ciut={ciut} padaCiut={() => gantiDenganTransisi(() => setCiut((lama) => !lama))} lencana={lencana} pengguna={pengguna} padaKeluar={padaKeluar} />
      <main className="pt-isi">
        {rute.menu === 'beranda' ? <LayarBeranda kasus={kasus} bukti={bukti} pengguna={pengguna} daring={daring} padaBukaKasus={bukaKasus} /> : null}
        {rute.menu === 'aduan' ? <LayarAduanMasuk kasus={kasus} idTerpilih={rute.id} daring={daring} padaPilih={bukaKasus} padaUlang={cobaLagi} /> : null}
        {rute.menu === 'peta' ? <LayarPeta kasus={kasus} daring={daring} padaPeriksa={bukaKasus} padaUlang={cobaLagi} /> : null}
        {rute.menu === 'bukti' ? <LayarBukti bukti={bukti} kasus={kasus} daring={daring} padaUlang={cobaLagi} /> : null}
      </main>
    </div>
  );
}

function Gerbang() {
  const { keadaan, keluar } = useSesi();
  const [gagalKeluar, setGagalKeluar] = useState(false);
  const cobaKeluar = () => {
    setGagalKeluar(false);
    keluar().catch(() => setGagalKeluar(true));
  };

  if (keadaan.tahap === 'memeriksa') {
    return (
      <div className="pt-memeriksa" role="status" aria-label="Memeriksa sesi">
        <Kerangka bentuk="judul" lebar="separuh" />
        <Kerangka bentuk="foto" />
      </div>
    );
  }
  if (keadaan.tahap === 'keluar') return <LayarMasuk pesan={keadaan.pesan} />;
  return (
    <>
      {gagalKeluar ? (
        <div className="pt-melayang">
          <PitaGalat judul="Belum berhasil keluar" isi="Coba lagi. Bila tetap gagal, tutup tab ini supaya sesi berakhir." />
        </div>
      ) : null}
      <Dasbor pengguna={keadaan.pengguna} padaKeluar={cobaKeluar} />
    </>
  );
}

export function Aplikasi() {
  return (
    <PenyediaKonteksSesi>
      {TAMPIL_PITA_UJI ? <p className="pt-pita-uji tl-teks-label-kapital">Uji coba</p> : null}
      <Gerbang />
    </PenyediaKonteksSesi>
  );
}
