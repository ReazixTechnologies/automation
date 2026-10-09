/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL for deployed builds (with or without "/api"); unset = same-origin "/api". */
  readonly VITE_API_URL?: string;
  /** Password the demo account panel on /login fills in. */
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
