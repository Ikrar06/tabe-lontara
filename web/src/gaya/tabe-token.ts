// Tabe' Lontara: token desain untuk TypeScript (PWA Vite dan dasbor React).
// Dibangkitkan dari tabe-token.json; ubah di Figma lalu bangkitkan ulang.
export const token = {
  "warna": {
    "primitif": {
      "oranye-900": "#7A1606",
      "oranye-700": "#B83A0E",
      "oranye-500": "#E8541C",
      "oranye-300": "#F5A25D",
      "oranye-50": "#FFF1E8",
      "hitam-hangat": "#17110E",
      "putih": "#FFFFFF",
      "latar-hangat": "#F7F5F3",
      "abu-600": "#6B5E57",
      "abu-300": "#D9CFC8",
      "abu-100": "#EFE9E4",
      "krem-kepala": "#FFF4EA",
      "passapu": "#D93A12",
      "hijau-600": "#1E7A50",
      "hijau-50": "#E7F4EC",
      "merah-600": "#D7261E",
      "merah-50": "#FDECEA",
      "kuning-500": "#E0A100"
    },
    "peran": {
      "latar": {
        "nilai": "#F7F5F3",
        "rujukan": "latar-hangat"
      },
      "kartu": {
        "nilai": "#FFFFFF",
        "rujukan": "putih"
      },
      "teks-utama": {
        "nilai": "#17110E",
        "rujukan": "hitam-hangat"
      },
      "teks-sekunder": {
        "nilai": "#6B5E57",
        "rujukan": "abu-600"
      },
      "teks-di-oranye": {
        "nilai": "#FFFFFF",
        "rujukan": "putih"
      },
      "garis": {
        "nilai": "#EFE9E4",
        "rujukan": "abu-100"
      },
      "tombol-utama": {
        "nilai": "#17110E",
        "rujukan": "hitam-hangat"
      },
      "tombol-teks": {
        "nilai": "#FFFFFF",
        "rujukan": "putih"
      },
      "navigasi": {
        "nilai": "#17110E",
        "rujukan": "hitam-hangat"
      },
      "aksen": {
        "nilai": "#E8541C",
        "rujukan": "oranye-500"
      },
      "aksen-teks-kecil": {
        "nilai": "#B83A0E",
        "rujukan": "oranye-700"
      },
      "aksen-lembut": {
        "nilai": "#FFF1E8",
        "rujukan": "oranye-50"
      },
      "status-selesai": {
        "nilai": "#1E7A50",
        "rujukan": "hijau-600"
      },
      "status-selesai-lembut": {
        "nilai": "#E7F4EC",
        "rujukan": "hijau-50"
      },
      "status-perlu-dijawab": {
        "nilai": "#E0A100",
        "rujukan": "kuning-500"
      },
      "darurat": {
        "nilai": "#D7261E",
        "rujukan": "merah-600"
      },
      "darurat-lembut": {
        "nilai": "#FDECEA",
        "rujukan": "merah-50"
      }
    },
    "kaca": {
      "isi": "rgba(255,255,255,.15)",
      "garis": "rgba(255,255,255,.50)",
      "pembatas": "rgba(255,255,255,.30)",
      "terang": "rgba(255,255,255,.82)",
      "teks-redup": "rgba(255,255,255,.80)"
    }
  },
  "gradasi": {
    "hero": "linear-gradient(135deg, #8A1A07 0%, #D9461A 50%, #F08A42 100%)",
    "hero-vertikal": "linear-gradient(180deg, #4A0904 0%, #9A1E09 30%, #E04B18 62%, #F07F35 84%, #F5A060 100%)",
    "ikon": "linear-gradient(180deg, #E8561E 0%, #F28C45 100%)",
    "darurat": "linear-gradient(180deg, #5A0A06 0%, #B3160F 50%, #E2321F 100%)",
    "kabut-bawah": "linear-gradient(180deg, rgba(247,245,243,0) 0%, rgba(247,245,243,.92) 55%, #F7F5F3 100%)"
  },
  "spasi": {
    "0": 0,
    "4": 4,
    "8": 8,
    "12": 12,
    "16": 16,
    "20": 20,
    "24": 24,
    "32": 32,
    "40": 40,
    "48": 48,
    "64": 64
  },
  "radius": {
    "kecil": 8,
    "sedang": 12,
    "kartu": 20,
    "besar": 28,
    "layar": 35,
    "pil": 999
  },
  "bayangan": {
    "kartu": "0 1px 3px rgba(60,24,12,.05), 0 8px 24px -8px rgba(60,24,12,.06)",
    "melayang": "0 2px 6px rgba(60,24,12,.06), 0 16px 32px -12px rgba(60,24,12,.12)",
    "dok": "0 12px 32px rgba(23,18,13,.08), 0 2px 6px rgba(23,18,13,.05)",
    "pendar-oranye": "0 4px 10px -3px rgba(232,84,28,.24)"
  },
  "tataLetak": {
    "layar-warga-lebar": 402,
    "layar-warga-tinggi": 874,
    "aman-atas": 62,
    "aman-bawah": 34,
    "tepi-layar": 16,
    "tepi-hero": 24,
    "sentuh-min": 44,
    "tombol-besar": 56,
    "tombol-sedang": 44,
    "dok-tinggi": 72,
    "dasbor-lebar": 1440,
    "dasbor-menu": 248,
    "dasbor-menu-ringkas": 88,
    "dasbor-isi": 1144,
    "dasbor-tepi": 16,
    "blur-dok": 24
  },
  "huruf": {
    "keluarga": "Inter",
    "cadangan": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
  },
  "teks": {
    "angka-besar": {
      "namaFigma": "Inter/Angka besar",
      "ukuran": 48,
      "tinggiBaris": 52,
      "tebal": 700,
      "jarakHuruf": -1.5,
      "kapital": false
    },
    "display": {
      "namaFigma": "Inter/Display",
      "ukuran": 36,
      "tinggiBaris": 44,
      "tebal": 700,
      "jarakHuruf": -1,
      "kapital": false
    },
    "angka-sedang": {
      "namaFigma": "Inter/Angka sedang",
      "ukuran": 32,
      "tinggiBaris": 36,
      "tebal": 700,
      "jarakHuruf": -0.8,
      "kapital": false
    },
    "judul-1": {
      "namaFigma": "Inter/Judul 1",
      "ukuran": 28,
      "tinggiBaris": 36,
      "tebal": 700,
      "jarakHuruf": -0.5,
      "kapital": false
    },
    "judul-2": {
      "namaFigma": "Inter/Judul 2",
      "ukuran": 22,
      "tinggiBaris": 30,
      "tebal": 600,
      "jarakHuruf": -0.3,
      "kapital": false
    },
    "judul-3": {
      "namaFigma": "Inter/Judul 3",
      "ukuran": 20,
      "tinggiBaris": 28,
      "tebal": 600,
      "jarakHuruf": -0.2,
      "kapital": false
    },
    "judul-4": {
      "namaFigma": "Inter/Judul 4",
      "ukuran": 18,
      "tinggiBaris": 26,
      "tebal": 600,
      "jarakHuruf": 0,
      "kapital": false
    },
    "tabe-bicara": {
      "namaFigma": "Inter/Tabe bicara (TTS)",
      "ukuran": 19,
      "tinggiBaris": 27,
      "tebal": 700,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-besar": {
      "namaFigma": "Inter/Isi besar",
      "ukuran": 17,
      "tinggiBaris": 26,
      "tebal": 400,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-besar-tebal": {
      "namaFigma": "Inter/Isi besar tebal",
      "ukuran": 17,
      "tinggiBaris": 26,
      "tebal": 600,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-sedang": {
      "namaFigma": "Inter/Isi sedang",
      "ukuran": 16,
      "tinggiBaris": 24,
      "tebal": 400,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-sedang-tebal": {
      "namaFigma": "Inter/Isi sedang tebal",
      "ukuran": 16,
      "tinggiBaris": 24,
      "tebal": 600,
      "jarakHuruf": 0,
      "kapital": false
    },
    "tombol": {
      "namaFigma": "Inter/Tombol",
      "ukuran": 16,
      "tinggiBaris": 20,
      "tebal": 600,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi": {
      "namaFigma": "Inter/Isi",
      "ukuran": 15,
      "tinggiBaris": 22,
      "tebal": 400,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-medium": {
      "namaFigma": "Inter/Isi medium",
      "ukuran": 15,
      "tinggiBaris": 22,
      "tebal": 500,
      "jarakHuruf": 0,
      "kapital": false
    },
    "isi-tebal": {
      "namaFigma": "Inter/Isi tebal",
      "ukuran": 15,
      "tinggiBaris": 22,
      "tebal": 600,
      "jarakHuruf": 0,
      "kapital": false
    },
    "label-reguler": {
      "namaFigma": "Inter/Label reguler",
      "ukuran": 13,
      "tinggiBaris": 18,
      "tebal": 400,
      "jarakHuruf": 0,
      "kapital": false
    },
    "label": {
      "namaFigma": "Inter/Label",
      "ukuran": 13,
      "tinggiBaris": 18,
      "tebal": 500,
      "jarakHuruf": 0,
      "kapital": false
    },
    "label-tebal": {
      "namaFigma": "Inter/Label tebal",
      "ukuran": 13,
      "tinggiBaris": 18,
      "tebal": 700,
      "jarakHuruf": 0,
      "kapital": false
    },
    "keterangan-reguler": {
      "namaFigma": "Inter/Keterangan reguler",
      "ukuran": 12,
      "tinggiBaris": 16,
      "tebal": 400,
      "jarakHuruf": 0.1,
      "kapital": false
    },
    "keterangan": {
      "namaFigma": "Inter/Keterangan",
      "ukuran": 12,
      "tinggiBaris": 16,
      "tebal": 500,
      "jarakHuruf": 0.1,
      "kapital": false
    },
    "keterangan-tebal": {
      "namaFigma": "Inter/Keterangan tebal",
      "ukuran": 12,
      "tinggiBaris": 16,
      "tebal": 600,
      "jarakHuruf": 0.1,
      "kapital": false
    },
    "label-kapital": {
      "namaFigma": "Inter/Label kapital",
      "ukuran": 11,
      "tinggiBaris": 14,
      "tebal": 700,
      "jarakHuruf": 0.8,
      "kapital": true
    }
  }
} as const;

export type WarnaPeran = keyof typeof token.warna.peran;
export type GayaTeks = keyof typeof token.teks;
