/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL for deployed builds (with or without "/api"); unset = same-origin "/api". */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
