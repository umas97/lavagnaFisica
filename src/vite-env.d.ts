/// <reference types="vite/client" />

/** Version from package.json, injected at build time. */
declare const __APP_VERSION__: string;
/** Build date (YYYY-MM-DD), injected at build time. */
declare const __BUILD_DATE__: string;

interface Window {
  /** Set by public/compat.js when the browser lacks something essential (SPEC §3.2). */
  __lavagnaNonSupportata?: boolean;
}
