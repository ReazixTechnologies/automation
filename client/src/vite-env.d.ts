/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Development-only convenience: pre-fills the demo account panel on /login. */
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
