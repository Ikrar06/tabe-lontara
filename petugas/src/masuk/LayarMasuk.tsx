import { useState } from 'react';
import type { FormEvent } from 'react';
import maskot from '@maskot/maskot.svg';
import wordmark from '../aset/wordmark-gelap.svg';
import { LabelSibuk, PitaGalat } from '../komponen/dasar';
import { MODE_TIRUAN } from '../lingkungan';
import { useSesi } from '../sesi/KonteksSesi';
import { GalatMasuk } from '../sesi/tipe';
import { useDaring } from '../utilitas/kait';

const PESAN_GAGAL = 'Belum berhasil masuk. Coba lagi sebentar lagi.';

/** Layar masuk petugas. `pesan` berisi alasan dikeluarkan, misalnya akun tanpa hak petugas. */
export function LayarMasuk({ pesan }: { pesan?: string }) {
  const { masuk } = useSesi();
  const daring = useDaring();
  const [email, setEmail] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const kirim = async (kejadian: FormEvent<HTMLFormElement>) => {
    kejadian.preventDefault();
    setSibuk(true);
    setGalat(null);
    try {
      await masuk(email.trim(), kataSandi);
    } catch (g) {
      setGalat(g instanceof GalatMasuk ? g.message : PESAN_GAGAL);
    } finally {
      setKataSandi('');
      setSibuk(false);
    }
  };

  const tampilGalat = galat ?? pesan ?? null;

  return (
    <main className="pt-masuk">
      <section className="tl-hero tl-hero--dasbor pt-masuk__hero">
        <img className="pt-masuk__logo pt-maskot" src={maskot} alt="" />
        <h1 className="pt-rapat">
          <img className="pt-masuk__wordmark" src={wordmark} alt="Tabe' Lontara" width="296" height="79" />
        </h1>
        <p className="tl-teks-isi-besar pt-kepala__keterangan">
          Dasbor petugas untuk memeriksa aduan warga Makassar dan meneruskannya ke Lontara+.
        </p>
      </section>

      <form className="tl-kartu tl-kartu--besar pt-masuk__kartu" onSubmit={kirim} noValidate>
        <h2 className="tl-teks-judul-2 pt-rapat">Masuk sebagai petugas</h2>
        <p className="tl-teks-isi pt-redup pt-rapat">Pakai akun petugas yang diberikan pengelola Tabe'.</p>

        {tampilGalat ? <PitaGalat judul="Belum bisa masuk" isi={tampilGalat} /> : null}

        <label className="pt-isian">
          <span className="tl-teks-label">Email</span>
          <input
            className="pt-isian__kotak tl-teks-isi-sedang"
            type="email"
            name="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={(kejadian) => setEmail(kejadian.target.value)}
          />
        </label>
        <label className="pt-isian">
          <span className="tl-teks-label">Kata sandi</span>
          <input
            className="pt-isian__kotak tl-teks-isi-sedang"
            type="password"
            name="kata-sandi"
            autoComplete="current-password"
            required
            maxLength={128}
            value={kataSandi}
            onChange={(kejadian) => setKataSandi(kejadian.target.value)}
          />
        </label>

        <button type="submit" className="tl-tombol tl-tombol--penuh" disabled={sibuk || !daring || email.trim() === '' || kataSandi === ''}>
          <LabelSibuk sibuk={sibuk} biasa="Masuk" proses="Memeriksa..." />
        </button>
        {daring ? null : <p className="tl-teks-label pt-redup pt-rapat">Sambungan terputus. Sambungkan internet untuk masuk.</p>}
        {MODE_TIRUAN ? (
          <p className="tl-teks-label pt-redup pt-rapat">
            Mode contoh di laptop: yang tampil setelah masuk adalah data contoh, bukan aduan sungguhan. Email dan kata sandi apa pun diterima dan tidak disimpan.
          </p>
        ) : null}
      </form>
    </main>
  );
}
