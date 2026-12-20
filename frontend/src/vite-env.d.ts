/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend API base URL, e.g. http://localhost:8080/api */
  readonly VITE_API_BASE_URL?: string;
  /** "true" builds the public demo, which runs in the browser without a server (src/demo). */
  readonly VITE_DEMO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
