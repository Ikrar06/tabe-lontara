import type { HasilLokasi, KartuAduan, KejadianSesi, SesiTabe } from '@kontrak/tipe';

/**
 * Sesi tiruan untuk layar Bicara: memutar satu percakapan contoh lewat antarmuka SesiTabe
 * yang sama, tanpa mikrofon dan tanpa jaringan. Hanya termuat bila VITE_LIVE_TIRUAN=1.
 *
 * Sementara: butir K0 menaruh mode tiruan di web/src/live/sesi.ts (jalur J3). Berkas ini
 * milik J4 supaya layar bisa dibangun lebih dulu, dan dihapus begitu sesi J3 punya tiruannya.
 */

type Penangan<K extends keyof KejadianSesi> = (data: KejadianSesi[K]) => void;
type DaftarPenangan = { [K in keyof KejadianSesi]: Set<Penangan<K>> };

interface Langkah {
  tunggu: number;
  jalankan: () => void;
}

const JEDA_KATA_MS = 70;
const LOKASI_CONTOH: HasilLokasi = {
  lintang: -5.1552,
  bujur: 119.4188,
  nama_jalan: 'Jl. Veteran Selatan',
  kelurahan: 'Maricaya Selatan',
  kecamatan: 'Mamajang',
  di_makassar: true,
};

export function buatSesi(): SesiTabe {
  const penangan: DaftarPenangan = {
    teks: new Set(),
    tingkatSuara: new Set(),
    kartuBerubah: new Set(),
    gambarDiambil: new Set(),
    keadaan: new Set(),
    diam: new Set(),
    galat: new Set(),
  };
  const pewaktu = new Set<ReturnType<typeof setTimeout>>();
  let denyut: ReturnType<typeof setInterval> | undefined;
  let kartu: KartuAduan = { foto: [] };
  let aliranKamera: MediaStream | undefined;
  let dihentikan = false;

  const pancar = <K extends keyof KejadianSesi>(kejadian: K, data: KejadianSesi[K]): void => {
    penangan[kejadian].forEach((p) => p(data));
  };

  const nanti = (ms: number, kerja: () => void): void => {
    const id = setTimeout(() => {
      pewaktu.delete(id);
      kerja();
    }, ms);
    pewaktu.add(id);
  };

  const hentikanDenyut = (): void => {
    if (denyut !== undefined) clearInterval(denyut);
    denyut = undefined;
    pancar('tingkatSuara', 0);
  };

  const isi = (ubahan: Partial<KartuAduan>): void => {
    kartu = { ...kartu, ...ubahan };
    pancar('kartuBerubah', kartu);
  };

  /** Tabe' bicara: teks muncul kata demi kata, mulut bergerak, lalu kembali mendengar. */
  const tabeBicara = (kalimat: string): number => {
    const kata = kalimat.split(' ');
    pancar('keadaan', 'bicara');
    denyut = setInterval(() => pancar('tingkatSuara', 1 + Math.floor(Math.random() * 4)), 110);
    kata.forEach((_, i) => {
      nanti(i * JEDA_KATA_MS, () => pancar('teks', { peran: 'tabe', teks: kata.slice(0, i + 1).join(' '), akhir: i === kata.length - 1 }));
    });
    const lama = kata.length * JEDA_KATA_MS + 900;
    nanti(lama, () => {
      hentikanDenyut();
      pancar('keadaan', 'mendengar');
    });
    return lama;
  };

  const wargaBicara = (kalimat: string): void => pancar('teks', { peran: 'warga', teks: kalimat, akhir: true });

  const jalankanNaskah = (lokasi: HasilLokasi | undefined, kartuAwal: KartuAduan | undefined): void => {
    const tempat = lokasi ?? LOKASI_CONTOH;
    const pembuka = lokasi
      ? `Tabe'. Saya catat lokasinya di ${tempat.nama_jalan}, ${tempat.kecamatan}. Benar di sini, atau mau melapor untuk tempat lain?`
      : "Tabe'. Di jalan apa lokasi masalahnya?";
    const jawabLokasi = lokasi ? 'Iya, benar di sini.' : `Di ${tempat.nama_jalan}, dekat pasar.`;
    const naskah: Langkah[] = [
      { tunggu: 700, jalankan: () => tabeBicara(pembuka) },
      { tunggu: 5200, jalankan: () => wargaBicara(jawabLokasi) },
      {
        tunggu: 500,
        jalankan: () =>
          isi({
            lokasi: {
              lintang: tempat.lintang,
              bujur: tempat.bujur,
              sumber: lokasi ? 'gps' : 'disebut_warga',
              nama_jalan: tempat.nama_jalan,
              kelurahan: tempat.kelurahan,
              kecamatan: tempat.kecamatan,
            },
          }),
      },
      { tunggu: 500, jalankan: () => tabeBicara('Baik. Ceritakan saja, apa masalahnya?') },
      { tunggu: 3200, jalankan: () => wargaBicara('Lampu jalan depan rumah mati sudah seminggu. Kalau malam gelap sekali.') },
      { tunggu: 700, jalankan: () => isi({ kategori: 'Lampu Jalan', detail: 'Lampu jalan depan rumah mati sudah seminggu. Kalau malam gelap sekali.' }) },
      { tunggu: 500, jalankan: () => tabeBicara('Lampu jalan mati sudah seminggu, ya. Ada patokan di dekatnya?') },
      { tunggu: 3600, jalankan: () => wargaBicara('Depan warung, sebelum pertigaan.') },
      { tunggu: 700, jalankan: () => isi({ judul: 'Lampu jalan mati seminggu', detail_alamat: 'Depan warung, sebelum pertigaan' }) },
      { tunggu: 500, jalankan: () => tabeBicara(`Saya ringkas: lampu jalan mati sepekan di ${tempat.nama_jalan}. Kalau sudah benar, tekan Selesai.`) },
    ];
    if (kartuAwal) kartu = { ...kartuAwal };
    let kapan = 0;
    naskah.forEach((langkah) => {
      kapan += langkah.tunggu;
      nanti(kapan, langkah.jalankan);
    });
  };

  return {
    async mulai(opsi) {
      dihentikan = false;
      pancar('keadaan', 'menyambung');
      jalankanNaskah(opsi?.lokasi_awal, opsi?.kartu);
    },
    berhenti() {
      dihentikan = true;
      pewaktu.forEach((id) => clearTimeout(id));
      pewaktu.clear();
      hentikanDenyut();
      this.matikanKamera();
    },
    async nyalakanKamera(elemenVideo) {
      aliranKamera?.getTracks().forEach((jalur) => jalur.stop());
      const baru = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (dihentikan) {
        baru.getTracks().forEach((jalur) => jalur.stop());
        return;
      }
      aliranKamera = baru;
      elemenVideo.srcObject = aliranKamera;
      await elemenVideo.play();
    },
    setelMikrofon() {
      // Mode tiruan tidak mendengar mikrofon.
    },
    matikanKamera() {
      aliranKamera?.getTracks().forEach((jalur) => jalur.stop());
      aliranKamera = undefined;
    },
    pada(kejadian, p) {
      penangan[kejadian].add(p);
      return () => {
        penangan[kejadian].delete(p);
      };
    },
    kartu() {
      return kartu;
    },
  };
}
