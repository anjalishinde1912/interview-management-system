/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OFFICE_TIMEZONE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
