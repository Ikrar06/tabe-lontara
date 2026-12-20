/// <reference types="vite/client" />

/** Diisi vite.config.ts saat build. Selalu false di mode staging dan production. */
declare const __MODE_TIRUAN__: boolean;

interface ImportMetaEnv {
  readonly VITE_LINGKUNGAN?: string;
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_MAPS_API_KEY_BROWSER?: string;
  readonly VITE_MAPS_MAP_ID?: string;
  readonly VITE_ALAMAT_API?: string;
  readonly VITE_API_TIRUAN?: string;
  readonly VITE_RECAPTCHA_KUNCI_SITUS?: string;
  /** Token debug App Check per laptop, hanya di .env.development.local dan hanya dipakai saat npm run dev. */
  readonly VITE_APPCHECK_TOKEN_DEBUG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
