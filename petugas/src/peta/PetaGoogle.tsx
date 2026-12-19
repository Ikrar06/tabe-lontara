/**
 * Peta dengan Advanced Markers lewat @vis.gl/react-google-maps 1.10.
 * Tidak memakai google.maps.Marker maupun HeatmapLayer. Dimuat malas, hanya
 * bila kunci dan Map ID tersedia. Sudah dicoba di Chrome dengan kunci staging
 * dan DEMO_MAP_ID (19 Des 2026); Map ID sungguhan belum dibuat.
 *
 * Kontrol bawaan dimatikan kecuali tombol perbesar di kanan atas, mengikuti
 * docs/layar/p03: pilihan Peta/Satelit bawaan duduk di kiri atas dan
 * tertimpa legenda.
 */
import { useState } from 'react';
import { APIProvider, AdvancedMarker, ControlPosition, Map } from '@vis.gl/react-google-maps';
import type { Kasus } from '@kontrak/tipe';
import { ID_PETA, KUNCI_PETA } from '../lingkungan';

/** Sekitar pusat Kota Makassar. */
const PUSAT = { lat: -5.1477, lng: 119.4327 };
const PERBESARAN = 13;
const TINGKAT_TERBESAR = 5;
/** Dibuat sekali di luar komponen supaya Map tidak menyetel ulang kontrol tiap render. */
const KONTROL_PERBESAR = { position: ControlPosition.RIGHT_TOP };

interface PropPeta {
  kasus: Kasus[];
  idTerpilih: string | null;
  padaPilih(id: string): void;
  /** Dipanggil bila skrip Maps gagal dimuat, supaya layar pindah ke daftar per kecamatan. */
  padaGagal(): void;
}

function kelasTitik(kasus: Kasus, terpilih: boolean): string {
  const tingkat = Math.min(TINGKAT_TERBESAR, Math.max(1, kasus.jumlah_pelapor));
  const warna = kasus.status === 'selesai' ? ' pt-titik--selesai' : terpilih ? ' pt-titik--dipilih' : '';
  return `pt-titik pt-titik--${tingkat}${warna} tl-teks-label-tebal`;
}

export default function PetaGoogle({ kasus, idTerpilih, padaPilih, padaGagal }: PropPeta) {
  const [siap, setSiap] = useState(false);

  return (
    <APIProvider apiKey={KUNCI_PETA} language="id" region="ID" onLoad={() => setSiap(true)} onError={padaGagal}>
      {siap ? null : <div className="tl-kerangka pt-peta__kerangka" role="status" aria-label="Memuat peta" />}
      <Map className="pt-peta__kanvas" mapId={ID_PETA} defaultCenter={PUSAT} defaultZoom={PERBESARAN} gestureHandling="greedy" disableDefaultUI zoomControl zoomControlOptions={KONTROL_PERBESAR} clickableIcons={false}>
        {kasus.map((k) => (
          <AdvancedMarker
            key={k.id_kasus}
            position={{ lat: k.titik.lintang, lng: k.titik.bujur }}
            title={`Kasus ${k.id_kasus}, ${k.jumlah_pelapor} pelapor`}
            zIndex={k.id_kasus === idTerpilih ? 2 : 1}
            onClick={() => padaPilih(k.id_kasus)}
          >
            <span className={kelasTitik(k, k.id_kasus === idTerpilih)}>{k.jumlah_pelapor}</span>
          </AdvancedMarker>
        ))}
      </Map>
    </APIProvider>
  );
}
