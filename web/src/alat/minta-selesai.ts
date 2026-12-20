/**
 * Mengenali warga yang meminta aduannya langsung dikirim ("kirim saja", "lapor aja", "sudah, itu saja").
 * Dipakai layar Bicara dan Ketik untuk menutup percakapan seperti tombol Selesai. Warga tetap melihat
 * layar Periksa sebelum aduan benar-benar terkirim, jadi salah kenal tidak mengirim apa pun.
 */

/** Kata yang membatalkan permintaan: "jangan kirim dulu", "belum, nanti saja". */
const POLA_TOLAK = /\b(jangan|belum|tunggu|nanti|batal|batalkan|gak|nggak|enggak|tidak)\b/;

/** Permintaan yang jelas, boleh berada di ujung cerita yang panjang. */
const POLA_KUAT =
  /\b(kirim(kan|in)?|lapor(kan|in)?|ajukan|teruskan)\s+(saja|aja|sekarang|langsung)\b|\blangsung\s+(di)?(kirim|lapor)|\b(oke|ok|ya|yuk|ayo)\s+(kirim|lapor)(kan|in)?\b/;

/** Penutup pendek yang hanya berarti selesai bila kalimatnya memang singkat. */
const POLA_PENUTUP =
  /^((sudah|udah|ya|oke|ok)\s+)?((sudah|udah)\s+)?(itu\s+(saja|aja)|cukup|selesai)(\s+(ya|kak|pak|bu|tabe))?$/;
const KATA_PENUTUP_PALING_BANYAK = 6;

function normalkan(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mintaSelesai(teks: string): boolean {
  const bersih = normalkan(teks.slice(0, 600));
  if (!bersih || POLA_TOLAK.test(bersih)) return false;
  if (POLA_KUAT.test(bersih)) return true;
  return bersih.split(' ').length <= KATA_PENUTUP_PALING_BANYAK && POLA_PENUTUP.test(bersih);
}
