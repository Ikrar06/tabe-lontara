import '../gaya/tabe-maskot.css';
import svgMentah from './maskot.svg?raw';
import { BOBOT, dekati, dekatiBobot, GERAK, langkahPegas, poseLompat, skalaDenyut, skalaKedip, skalaNapas, sudutAyun, TINGGI_VIEWBOX } from './gerak';
import type { Bobot, KeadaanMaskot, Pegas } from './gerak';
import { haluskanSuara, SUARA_AWAL } from './penghalus-suara';
import type { KeadaanSuara } from './penghalus-suara';

/**
 * Maskot Tabe' yang bergerak. SVG disisipkan inline dari aset kita sendiri (bukan data),
 * lalu digerakkan oleh satu putaran requestAnimationFrame untuk semua maskot di halaman.
 *
 * - Gerak besar (napas, miring, angguk, lompat) dipasang pada elemen <svg> supaya ditangani kompositor.
 * - Di dalam SVG hanya passapu, mata, dan mulut yang berubah, dan hanya ditulis bila nilainya berubah.
 * - Putaran berhenti saat tab tersembunyi atau maskot di luar layar.
 * - Dengan gerak dikurangi: tanpa napas, lompat, dan ayunan; hanya mulut dan mata yang berganti.
 */

export type { KeadaanMaskot } from './gerak';

export interface Maskot {
  setelKeadaan(keadaan: KeadaanMaskot): void;
  /** 0 sampai 4. Saat bicara menggerakkan mulut; saat mendengar menguatkan denyut. */
  setelTingkatSuara(tingkat: number): void;
  hancurkan(): void;
}

export interface OpsiMaskot {
  /** Memaksa gerak dikurangi atau penuh. Bawaan mengikuti setelan perangkat. */
  gerakDikurangi?: boolean;
}

const MULUT = ['mulut-0-tutup', 'mulut-1-kecil', 'mulut-2-sedang', 'mulut-3-lebar', 'mulut-4-bulat'] as const;
const MULUT_SENYUM = 'mulut-senyum';
const PASSAPU_IKUT = 0.5;
const PASSAPU_GESER_PALING_JAUH = 20;
const TETAPAN_ANGGUK_MS = 45;

interface Peserta {
  bingkai(kini: number, selang: number): void;
}

// ---------------------------------------------------------------------------
// Satu putaran untuk semua maskot
// ---------------------------------------------------------------------------

const peserta = new Set<Peserta>();
let idBingkai = 0;
let bingkaiLalu = 0;
let pendengarTab = false;

function putar(kini: number): void {
  idBingkai = 0;
  const selang = Math.min(50, Math.max(0, kini - bingkaiLalu));
  bingkaiLalu = kini;
  [...peserta].forEach((satu) => satu.bingkai(kini, selang));
  jadwalkan();
}

function jadwalkan(): void {
  if (idBingkai !== 0 || peserta.size === 0 || document.hidden) return;
  if (bingkaiLalu === 0) bingkaiLalu = performance.now();
  idBingkai = requestAnimationFrame(putar);
}

function ikut(satu: Peserta): void {
  peserta.add(satu);
  if (!pendengarTab) {
    pendengarTab = true;
    document.addEventListener('visibilitychange', () => {
      bingkaiLalu = 0;
      jadwalkan();
    });
  }
  jadwalkan();
}

function keluar(satu: Peserta): void {
  peserta.delete(satu);
  if (peserta.size === 0 && idBingkai !== 0) {
    cancelAnimationFrame(idBingkai);
    idBingkai = 0;
    bingkaiLalu = 0;
  }
}

// ---------------------------------------------------------------------------
// SVG
// ---------------------------------------------------------------------------

let cetakan: SVGSVGElement | undefined;
let urutan = 0;

function salinSvg(): SVGSVGElement {
  if (!cetakan) {
    const akar = new DOMParser().parseFromString(svgMentah, 'image/svg+xml').documentElement;
    if (akar.nodeName !== 'svg') throw new Error('maskot.svg tidak terbaca');
    cetakan = akar as unknown as SVGSVGElement;
    cetakan.querySelector('metadata')?.remove();
  }
  const svg = document.importNode(cetakan, true);
  urutan += 1;
  // Tiap salinan punya id gradasi sendiri supaya tidak saling menunjuk saat ada beberapa maskot.
  svg.querySelectorAll('linearGradient[id]').forEach((gradasi) => {
    const lama = gradasi.id;
    const baru = `${lama}-${urutan}`;
    gradasi.id = baru;
    svg.querySelectorAll(`[fill="url(#${lama})"]`).forEach((pemakai) => pemakai.setAttribute('fill', `url(#${baru})`));
  });
  svg.querySelectorAll('[display="none"]').forEach((lapisan) => lapisan.removeAttribute('display'));
  svg.classList.add('tl-maskot__gambar');
  return svg;
}

const acak = (bawah: number, atas: number): number => bawah + Math.random() * (atas - bawah);
const angka = (nilai: number, digit = 2): string => String(Number(nilai.toFixed(digit)));

// ---------------------------------------------------------------------------
// Komponen
// ---------------------------------------------------------------------------

export function buatMaskot(wadah: HTMLElement, opsi: OpsiMaskot = {}): Maskot {
  const svg = salinSvg();
  const passapu = svg.querySelector<SVGGElement>('#passapu');
  const mata = svg.querySelector<SVGGElement>('#mata');
  const grupMulut = new Map<string, SVGGElement>();
  [...MULUT, MULUT_SENYUM].forEach((id) => {
    const grup = svg.querySelector<SVGGElement>(`#${id}`);
    if (grup) grupMulut.set(id, grup);
  });

  const mediaGerak = window.matchMedia('(prefers-reduced-motion: reduce)');
  let dikurangi = opsi.gerakDikurangi ?? mediaGerak.matches;
  let keadaan: KeadaanMaskot = 'diam';
  let tingkat = 0;
  let suara: KeadaanSuara = SUARA_AWAL;
  let bobot: Bobot = BOBOT.diam;
  let angguk = 0;
  let tingkatHalus = 0;
  let pegas: Pegas = { posisi: 0, laju: 0 };
  let mulutTampil = '';
  let lompatMulai = -1;
  let kedipMulai = -1;
  let kedipGanda = false;
  let kedipBerikut = performance.now() + acak(1200, 3000);
  let ayunMulai = -1;
  let ayunBerikut = performance.now() + acak(2500, 5000);
  let terlihat = false;
  let pernahTersambung = false;
  let hancur = false;
  const tulisan = new Map<Element, string>();
  let pop: Animation | undefined;

  const tulis = (elemen: SVGElement | null, nilai: string): void => {
    if (!elemen || tulisan.get(elemen) === nilai) return;
    tulisan.set(elemen, nilai);
    elemen.style.transform = nilai;
  };

  const tampilkanMulut = (id: string): void => {
    if (id === mulutTampil) return;
    const baru = grupMulut.get(id);
    if (!baru) return;
    grupMulut.get(mulutTampil)?.removeAttribute('data-tampil');
    baru.setAttribute('data-tampil', '');
    const pertama = mulutTampil === '';
    mulutTampil = id;
    pop?.cancel();
    if (pertama || dikurangi || typeof baru.animate !== 'function') return;
    pop = baru.animate([{ transform: 'scale(0.96)' }, { transform: 'scale(1)' }], { duration: GERAK.popMulutMs, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  };

  const mulutSekarang = (): string => {
    if (keadaan === 'senang') return MULUT_SENYUM;
    if (keadaan === 'bicara') return MULUT[suara.bentuk] ?? MULUT[0];
    return MULUT[0];
  };

  const aturKedip = (kini: number): number => {
    if (keadaan === 'senang') {
      kedipMulai = -1;
      return 1;
    }
    const lama = keadaan === 'berpikir' ? GERAK.kedipLambatMs : GERAK.kedipMs;
    if (kedipMulai < 0 && kini >= kedipBerikut) {
      kedipMulai = kini;
      kedipGanda = !kedipGanda && keadaan !== 'berpikir' && Math.random() < 0.18;
    }
    if (kedipMulai < 0) return 1;
    const u = (kini - kedipMulai) / lama;
    if (u < 1) return skalaKedip(u);
    kedipMulai = -1;
    kedipBerikut = kini + (kedipGanda ? 110 : keadaan === 'berpikir' ? acak(2400, 4200) : acak(3000, 6000));
    return 1;
  };

  const aturAyun = (kini: number): number => {
    if (bobot.ayun < 0.05) {
      ayunMulai = -1;
      return 0;
    }
    if (ayunMulai < 0 && kini >= ayunBerikut) ayunMulai = kini;
    if (ayunMulai < 0) return 0;
    const u = (kini - ayunMulai) / GERAK.ayunMs;
    if (u < 1) return sudutAyun(u) * bobot.ayun;
    ayunMulai = -1;
    ayunBerikut = kini + acak(4000, 8000);
    return 0;
  };

  const bingkaiPenuh = (kini: number, selang: number): void => {
    const detik = kini / 1000;
    bobot = dekatiBobot(bobot, BOBOT[keadaan], selang);
    tingkatHalus = dekati(tingkatHalus, tingkat, selang, 90);
    angguk = dekati(angguk, keadaan === 'bicara' ? (suara.nilai / 4) * GERAK.anggukSatuan : 0, selang, TETAPAN_ANGGUK_MS);

    const uLompat = lompatMulai < 0 ? 1 : (kini - lompatMulai) / GERAK.lompatMs;
    if (uLompat >= 1) lompatMulai = -1;
    const lompat = poseLompat(uLompat);

    const napas = 1 + (skalaNapas(detik) - 1) * bobot.napas;
    const denyut = 1 + (skalaDenyut(detik, tingkatHalus) - 1) * bobot.denyut;
    const geserY = angguk + lompat.y;
    const skalaX = napas * denyut * lompat.skalaX;
    const skalaY = napas * denyut * lompat.skalaY;
    svg.style.transform = `translate3d(0, ${angka((geserY / TINGGI_VIEWBOX) * 100, 3)}%, 0) rotate(${angka(bobot.miring, 3)}deg) scale(${angka(skalaX, 4)}, ${angka(skalaY, 4)})`;

    pegas = langkahPegas(pegas, geserY, selang);
    const susul = Math.max(-PASSAPU_GESER_PALING_JAUH, Math.min(PASSAPU_GESER_PALING_JAUH, (pegas.posisi - geserY) * PASSAPU_IKUT));
    const putarPassapu = aturAyun(kini) + susul * 0.06;
    tulis(passapu, Math.abs(susul) < 0.05 && Math.abs(putarPassapu) < 0.005 ? '' : `translateY(${angka(susul, 1)}px) rotate(${angka(putarPassapu)}deg)`);

    const kedip = aturKedip(kini);
    const mataDiam = Math.abs(bobot.lirikX) < 0.05 && Math.abs(bobot.lirikY) < 0.05 && Math.abs(bobot.mata - 1) < 0.001 && kedip === 1;
    tulis(mata, mataDiam ? '' : `translate(${angka(bobot.lirikX, 1)}px, ${angka(bobot.lirikY, 1)}px) scale(${angka(bobot.mata, 3)}, ${angka(bobot.mata * kedip, 3)})`);
  };

  const poseDiam = (): void => {
    svg.style.transform = '';
    tulis(passapu, '');
    tulis(mata, keadaan === 'berpikir' ? `translate(${GERAK.lirikX}px, ${GERAK.lirikY}px)` : '');
  };

  const perluPutaran = (): boolean => !hancur && terlihat && (!dikurangi || keadaan === 'bicara');

  const diri: Peserta = {
    bingkai(kini, selang) {
      if (svg.isConnected) pernahTersambung = true;
      else if (pernahTersambung) {
        hancurkan();
        return;
      }
      suara = haluskanSuara(suara, keadaan === 'bicara' ? tingkat : 0, kini);
      tampilkanMulut(mulutSekarang());
      if (dikurangi) poseDiam();
      else bingkaiPenuh(kini, selang);
      if (!perluPutaran()) keluar(diri);
    },
  };

  const segarkan = (): void => {
    if (hancur) return;
    svg.dataset.mata = keadaan === 'senang' ? 'senang' : 'biasa';
    tampilkanMulut(mulutSekarang());
    if (dikurangi) poseDiam();
    if (perluPutaran()) ikut(diri);
    else keluar(diri);
  };

  const pengamat = new IntersectionObserver((catatan) => {
    const terakhir = catatan[catatan.length - 1];
    if (!terakhir) return;
    terlihat = terakhir.isIntersecting;
    if (!terlihat && pernahTersambung && !svg.isConnected) {
      hancurkan();
      return;
    }
    segarkan();
  });

  const gerakBerubah = (): void => {
    if (opsi.gerakDikurangi !== undefined) return;
    dikurangi = mediaGerak.matches;
    segarkan();
  };

  function hancurkan(): void {
    if (hancur) return;
    hancur = true;
    keluar(diri);
    pengamat.disconnect();
    mediaGerak.removeEventListener('change', gerakBerubah);
    pop?.cancel();
    svg.remove();
  }

  mediaGerak.addEventListener('change', gerakBerubah);
  wadah.append(svg);
  pengamat.observe(svg);
  segarkan();

  return {
    setelKeadaan(baru) {
      if (hancur || baru === keadaan) return;
      keadaan = baru;
      if (baru === 'senang' && !dikurangi) lompatMulai = performance.now();
      if (baru === 'berpikir') kedipBerikut = performance.now() + 700;
      segarkan();
    },
    setelTingkatSuara(baru) {
      tingkat = Number.isFinite(baru) ? Math.min(4, Math.max(0, baru)) : 0;
    },
    hancurkan,
  };
}
