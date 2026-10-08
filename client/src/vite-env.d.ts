/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Password the demo account panel on /login fills in. */
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
