// Reads the global block ("/*") of public/_headers, the file Cloudflare applies in production.
// `vite preview` serves the same headers, so the CSP is tested locally by the e2e tests.
import { readFileSync } from 'node:fs';

export function readGlobalHeaders(path: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let inGlobalBlock = false;
  for (const raw of readFileSync(path, 'utf8').split('\n')) {
    const line = raw.trimEnd();
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      inGlobalBlock = line.trim() === '/*';
      continue;
    }
    if (!inGlobalBlock) continue;
    const colon = line.indexOf(':');
    if (colon > 0) headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return headers;
}
