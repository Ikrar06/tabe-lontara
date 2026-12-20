import { FunctionResponseScheduling, GoogleGenAI, Modality } from '@google/genai';
import type { FunctionCall, FunctionResponse, LiveServerMessage, Session } from '@google/genai';
import type { HasilLokasi, KartuAduan, KeadaanSesi, KejadianSesi, SesiTabe } from '@kontrak/tipe';
import { cariLokasi, kasusSekitar, mintaTokenLive } from '../api';
import { MIME_MIK, PemutarSuara, alirkanMikrofon, buatKonteksAudio, mintaMikrofon } from './audio';
import { INGATAN_AWAL, jalankanFungsi } from './fungsi';
import type { AlatFungsi, IngatanFungsi } from './fungsi';
import { alirkanBingkai, buatKamera } from './kamera';

/**
 * Sesi Tabe' untuk jalur suara (A2). Dimuat web/src/sesi.ts bila VITE_LIVE_TIRUAN bukan 1;
 * percakapan contoh untuk mode tiruan ada di web/src/tiruan/sesi-tiruan.ts.
 *
 * Browser hanya memegang token sementara sekali pakai dari POST /api/token-live. Model, instruksi
 * sistem, deklarasi fungsi, suara, dan tingkat berpikir dikunci server di dalam token, jadi tidak
 * ada yang disetel di sini. Transkrip hanya dipancarkan ke layar: tidak disimpan dan tidak dicatat.
 *
 * Kegagalan sebelum tersambung (izin mikrofon, token, model) menolak mulai(); izin mikrofon yang
 * ditolak dilempar apa adanya sebagai DOMException. `keadaan: 'terputus'` hanya untuk sambungan
 * yang putus setelah tersambung.
 */

type Penangan<K extends keyof KejadianSesi> = (data: KejadianSesi[K]) => void;
type DaftarPenangan = { [K in keyof KejadianSesi]: Set<Penangan<K>> };

/** Token sementara hanya dilayani v1alpha di @google/genai 3.9 (sama dengan server/klien.py). */
const VERSI_API = 'v1alpha';
const DIAM_MS = 10_000;
const DENYUT_MULUT_MS = 100;
const PANGGILAN_PER_PESAN = 6;
const BATAS_NAMA_TEMPAT = 120;
const BATAS_JUDUL_KONTEKS = 80;
const PESAN_KAMERA_MENYALA = '[Pesan aplikasi, bukan ucapan warga] Kamera warga menyala. Gambar kamera ikut dikirim sekitar sekali per detik.';
const PESAN_KAMERA_MATI = '[Pesan aplikasi, bukan ucapan warga] Kamera warga dimatikan.';
const ALAT: AlatFungsi = { cariLokasi, kasusSekitar };

const salinKartu = (kartu: KartuAduan | undefined): KartuAduan => ({ ...(kartu ?? {}), foto: [...(kartu?.foto ?? [])] });

const satuBaris = (teks: string | undefined, batas: number): string => (teks ?? '').replace(/\s+/g, ' ').trim().slice(0, batas);

/** Judul dari warga dibuang kurung sikunya supaya tidak bisa meniru penanda "[Pesan aplikasi ...]". */
const tanpaKurungSiku = (teks: string): string => teks.replace(/[[\]]/g, '');

/**
 * Pesan pertama ke model: lokasi awal dari perangkat dan isi kartu yang sudah ada (dari layar Ketik).
 * Isinya dari server dan dari kartu yang sudah diperiksa, ditandai sebagai pesan aplikasi.
 */
function kalimatPembuka(lokasi: HasilLokasi | undefined, kartu: KartuAduan): string {
  const bagian = ['[Pesan aplikasi, bukan ucapan warga] Warga baru membuka percakapan suara.'];
  if (lokasi) {
    const tempat = [lokasi.nama_jalan, lokasi.kelurahan && `Kelurahan ${lokasi.kelurahan}`, lokasi.kecamatan && `Kecamatan ${lokasi.kecamatan}`]
      .map((t) => satuBaris(t, BATAS_NAMA_TEMPAT))
      .filter(Boolean)
      .join(', ');
    bagian.push(`Lokasi awal dari perangkat: ${tempat || 'nama jalan belum diketahui'} (lintang ${lokasi.lintang.toFixed(6)}, bujur ${lokasi.bujur.toFixed(6)}).`);
  } else {
    bagian.push('Tidak ada lokasi awal dari perangkat.');
  }
  const isiKartu = [kartu.kategori && `kategori ${kartu.kategori}`, kartu.judul && `judul "${satuBaris(tanpaKurungSiku(kartu.judul), BATAS_JUDUL_KONTEKS)}"`].filter(Boolean);
  if (isiKartu.length > 0) bagian.push(`Kartu aduan sudah berisi ${isiKartu.join(' dan ')}.`);
  return bagian.join(' ');
}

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
  let kartu: KartuAduan = { foto: [] };
  let lokasiAwal: HasilLokasi | undefined;
  let ingatan: IngatanFungsi = INGATAN_AWAL;
  const kamera = buatKamera();
  let hentiBingkai: (() => void) | undefined;

  /** Pesan aplikasi ke model; diabaikan bila sambungan belum ada atau sudah tertutup. */
  const kabariModel = (teks: string): void => {
    try {
      if (tersambung) sesiLive?.sendRealtimeInput({ text: teks });
    } catch {
      // Sambungan tertutup; penutupan ditangani onclose.
    }
  };

  const matikanKamera = (): void => {
    hentiBingkai?.();
    hentiBingkai = undefined;
    kamera.matikan();
  };

  let berjalan = false;
  let tersambung = false;
  /** Saat false, potongan suara mikrofon tidak dikirim; sambungan tetap terbuka. */
  let mikNyala = true;
  /** Naik setiap mulai() dan berhenti(), supaya langkah mulai() yang lama berhenti setelah menunggu. */
  let putaran = 0;
  let sesiLive: Session | undefined;
  let konteksAudio: AudioContext | undefined;
  let aliranMik: MediaStream | undefined;
  let lepasMik: (() => void) | undefined;
  let pemutar: PemutarSuara | undefined;
  let denyut: ReturnType<typeof setInterval> | undefined;
  let pewaktuDiam: ReturnType<typeof setTimeout> | undefined;

  let keadaanKini: KeadaanSesi | undefined;
  let teksTabe = '';
  let teksWarga = '';
  let giliranTabeSelesai = false;

  const pancar = <K extends keyof KejadianSesi>(kejadian: K, data: KejadianSesi[K]): void => {
    penangan[kejadian].forEach((p) => p(data));
  };

  const setelKeadaan = (baru: KeadaanSesi): void => {
    if (keadaanKini === baru) return;
    keadaanKini = baru;
    pancar('keadaan', baru);
  };

  const batalkanDiam = (): void => {
    if (pewaktuDiam !== undefined) clearTimeout(pewaktuDiam);
    pewaktuDiam = undefined;
  };

  /** Diam dihitung sejak suara Tabe' selesai diputar di akhir gilirannya. */
  const jadwalkanDiam = (): void => {
    batalkanDiam();
    pewaktuDiam = setTimeout(() => {
      pewaktuDiam = undefined;
      if (tersambung) pancar('diam', undefined);
    }, DIAM_MS);
  };

  const hentikanDenyut = (): void => {
    if (denyut !== undefined) clearInterval(denyut);
    denyut = undefined;
    pancar('tingkatSuara', 0);
  };

  const mulaiDenyut = (): void => {
    if (denyut !== undefined) return;
    denyut = setInterval(() => pancar('tingkatSuara', pemutar?.tingkat() ?? 0), DENYUT_MULUT_MS);
  };

  const akhiriTeksWarga = (): void => {
    if (teksWarga.trim() === '') return;
    pancar('teks', { peran: 'warga', teks: teksWarga.trim(), akhir: true });
    teksWarga = '';
  };

  const akhiriTeksTabe = (): void => {
    if (teksTabe.trim() !== '') pancar('teks', { peran: 'tabe', teks: teksTabe.trim(), akhir: true });
    teksTabe = '';
  };

  const suaraHabis = (): void => {
    hentikanDenyut();
    if (!tersambung) return;
    setelKeadaan('mendengar');
    if (giliranTabeSelesai) jadwalkanDiam();
  };

  /** Panggilan dijalankan berurutan, juga antarpesan, supaya setiap isi_aduan memakai kartu terbaru. */
  let antreanPanggilan: Promise<void> = Promise.resolve();

  const jalankanPanggilan = async (panggilan: readonly FunctionCall[], sesi: Session): Promise<void> => {
    const giliran = putaran;
    const jawaban: FunctionResponse[] = [];
    for (const [urutan, satu] of panggilan.entries()) {
      const hasil =
        urutan < PANGGILAN_PER_PESAN
          ? await jalankanFungsi(satu.name, satu.args, {
              kartu,
              ingatan,
              alat: ALAT,
              ambilGambar: async () => kamera.ambilGambar(),
              ...(lokasiAwal ? { lokasi_awal: lokasiAwal } : {}),
            }).catch(
              () => ({ jawaban: { error: 'Fungsi gagal dijalankan.' } }),
            )
          : { jawaban: { error: 'Terlalu banyak panggilan sekaligus.' } };
      // Sesi dihentikan saat menunggu: kartu dan layar tidak disentuh lagi.
      if (giliran !== putaran || sesiLive !== sesi) return;
      if ('kartu' in hasil && hasil.kartu) {
        kartu = hasil.kartu;
        pancar('kartuBerubah', salinKartu(kartu));
      }
      if ('ingatan' in hasil && hasil.ingatan) ingatan = hasil.ingatan;
      if ('gambar' in hasil && hasil.gambar) pancar('gambarDiambil', hasil.gambar);
      jawaban.push({
        ...(satu.id ? { id: satu.id } : {}),
        ...(satu.name ? { name: satu.name } : {}),
        response: hasil.jawaban,
        // SILENT: hasil hanya masuk konteks, model tidak diminta bicara karena isian yang tercatat tak perlu
        // diumumkan. WHEN_IDLE: model diminta menanggapi galat setelah ucapannya yang sedang berjalan selesai,
        // tanpa memotongnya.
        scheduling: 'error' in hasil.jawaban ? FunctionResponseScheduling.WHEN_IDLE : FunctionResponseScheduling.SILENT,
      });
    }
    if (jawaban.length === 0 || giliran !== putaran || sesiLive !== sesi) return;
    try {
      sesi.sendToolResponse({ functionResponses: jawaban });
    } catch {
      // Sambungan tertutup di antara pemeriksaan dan pengiriman; penutupan ditangani onclose.
    }
  };

  const terima = (pesan: LiveServerMessage): void => {
    if (!tersambung) return;
    const panggilan = pesan.toolCall?.functionCalls;
    const sesi = sesiLive;
    if (panggilan && panggilan.length > 0 && sesi) {
      antreanPanggilan = antreanPanggilan.then(() => jalankanPanggilan(panggilan, sesi)).catch(() => undefined);
    }

    const isi = pesan.serverContent;
    if (!isi) return;

    if (isi.interrupted) {
      // Warga menyela: suara berhenti saat itu juga dan antrean dikosongkan.
      pemutar?.hentikan();
      hentikanDenyut();
      akhiriTeksTabe();
      giliranTabeSelesai = false;
      setelKeadaan('mendengar');
    }

    const masuk = isi.inputTranscription?.text;
    if (masuk) {
      batalkanDiam();
      teksWarga += masuk;
      pancar('teks', { peran: 'warga', teks: teksWarga.trim(), akhir: false });
    }
    if (isi.inputTranscription?.finished) akhiriTeksWarga();

    for (const bagian of isi.modelTurn?.parts ?? []) {
      const suara = bagian.inlineData;
      if (!suara?.data || !(suara.mimeType ?? '').startsWith('audio/pcm')) continue;
      batalkanDiam();
      giliranTabeSelesai = false;
      pemutar?.putar(suara.data, suara.mimeType);
      setelKeadaan('bicara');
      mulaiDenyut();
    }

    const keluar = isi.outputTranscription?.text;
    if (keluar) {
      // Tabe' mulai menjawab: ucapan warga sebelumnya sudah lengkap.
      akhiriTeksWarga();
      teksTabe += keluar;
      pancar('teks', { peran: 'tabe', teks: teksTabe.trim(), akhir: false });
    }

    if (isi.turnComplete) {
      akhiriTeksWarga();
      akhiriTeksTabe();
      giliranTabeSelesai = true;
      if (!pemutar?.sedangBicara) {
        hentikanDenyut();
        setelKeadaan('mendengar');
        jadwalkanDiam();
      }
    }
  };

  /** Melepas mikrofon, suara, sambungan, dan pewaktu. Aman dipanggil berkali-kali. */
  const bersihkan = (): void => {
    tersambung = false;
    berjalan = false;
    matikanKamera();
    batalkanDiam();
    hentikanDenyut();
    lepasMik?.();
    lepasMik = undefined;
    aliranMik?.getTracks().forEach((jalur) => jalur.stop());
    aliranMik = undefined;
    pemutar?.lepas();
    pemutar = undefined;
    const sesi = sesiLive;
    sesiLive = undefined;
    try {
      sesi?.close();
    } catch {
      // Sambungan sudah tertutup.
    }
    void konteksAudio?.close().catch(() => undefined);
    konteksAudio = undefined;
    teksTabe = '';
    teksWarga = '';
    giliranTabeSelesai = false;
    // Panggilan yang masih menunggu (misalnya kamera) tidak menahan sesi berikutnya.
    antreanPanggilan = Promise.resolve();
  };

  const tertutup = (): void => {
    if (!tersambung) return;
    bersihkan();
    setelKeadaan('terputus');
  };

  return {
    async mulai(opsi) {
      if (berjalan) throw new Error('Percakapan suara sudah berjalan.');
      berjalan = true;
      const giliran = ++putaran;
      const masihBerlaku = (): boolean => giliran === putaran;
      kartu = salinKartu(opsi?.kartu);
      lokasiAwal = opsi?.lokasi_awal;
      ingatan = INGATAN_AWAL;
      mikNyala = true;
      keadaanKini = undefined;
      setelKeadaan('menyambung');

      // AudioContext dibuat sedini mungkin, sedekat mungkin dengan ketukan warga.
      const konteks = buatKonteksAudio();
      void konteks.resume().catch(() => undefined);
      let mik: MediaStream | undefined;
      /** Untuk mulai() yang dihentikan saat menunggu: lepas yang sudah didapat percobaan ini saja. */
      const buang = (): void => {
        mik?.getTracks().forEach((jalur) => jalur.stop());
        void konteks.close().catch(() => undefined);
      };

      try {
        mik = await mintaMikrofon();
        if (!masihBerlaku()) return buang();
        const token = await mintaTokenLive();
        if (!masihBerlaku()) return buang();
        konteksAudio = konteks;
        aliranMik = mik;

        pemutar = new PemutarSuara(konteks, suaraHabis);
        const ai = new GoogleGenAI({ apiKey: token.token, httpOptions: { apiVersion: VERSI_API } });
        const sesi = await ai.live.connect({
          model: token.model,
          config: { responseModalities: [Modality.AUDIO] },
          callbacks: {
            onmessage: terima,
            onclose: tertutup,
            // Penutupan setelah galat sampai lewat onclose.
            onerror: () => undefined,
          },
        });
        if (!masihBerlaku()) {
          sesi.close();
          return;
        }
        sesiLive = sesi;
        tersambung = true;

        lepasMik = await alirkanMikrofon(konteks, mik, (data) => {
          if (mikNyala) sesiLive?.sendRealtimeInput({ audio: { data, mimeType: MIME_MIK } });
        });
        if (!masihBerlaku()) return;
        void konteks.resume().catch(() => undefined);
        sesi.sendRealtimeInput({ text: kalimatPembuka(lokasiAwal, kartu) });
        setelKeadaan('mendengar');
      } catch (sebab) {
        buang();
        if (masihBerlaku()) bersihkan();
        throw sebab;
      }
    },
    berhenti() {
      putaran += 1;
      bersihkan();
    },
    setelMikrofon(nyala) {
      if (mikNyala === nyala) return;
      mikNyala = nyala;
      if (nyala || !tersambung) return;
      try {
        // Deteksi suara otomatis Gemini menutup giliran warga; potongan suara berikutnya membuka aliran lagi.
        sesiLive?.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        // Sambungan tertutup; penutupan ditangani onclose.
      }
    },
    async nyalakanKamera(elemenVideo) {
      // Galat izin dilempar sebagai GalatKamera; layar menampilkan lapisan kamera ditolak (w21).
      await kamera.nyalakan(elemenVideo);
      hentiBingkai?.();
      hentiBingkai = alirkanBingkai(kamera, (bingkai) => {
        if (tersambung) sesiLive?.sendRealtimeInput({ video: bingkai });
      });
      kabariModel(PESAN_KAMERA_MENYALA);
    },
    matikanKamera() {
      const tadiMenyala = kamera.menyala();
      matikanKamera();
      if (tadiMenyala) kabariModel(PESAN_KAMERA_MATI);
    },
    pada(kejadian, p) {
      penangan[kejadian].add(p);
      return () => {
        penangan[kejadian].delete(p);
      };
    },
    kartu() {
      return salinKartu(kartu);
    },
  };
}
