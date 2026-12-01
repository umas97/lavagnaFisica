// Theme preference (SPEC §10.1): automatic, light or dark. Applied as data-theme="light" |
// "dark" on <html>, the same attribute the site uses, which the tokens in stili/token.css read. Remembered in localStorage: a per-device convenience,
// and the app works the same if storage is unavailable.
export const TEMI = ['automatico', 'chiaro', 'scuro'] as const;
export type Tema = (typeof TEMI)[number];

const CHIAVE = 'lavagna-fisica.tema';

export function leggiTema(): Tema {
  try {
    const salvato = localStorage.getItem(CHIAVE);
    if ((TEMI as readonly string[]).includes(salvato ?? '')) return salvato as Tema;
  } catch {
    // storage unavailable (private mode, blocked site data): use the default
  }
  return 'automatico';
}

export function applicaTema(tema: Tema): void {
  const root = document.documentElement;
  if (tema === 'automatico') delete root.dataset.theme;
  else root.dataset.theme = tema === 'scuro' ? 'dark' : 'light';
  try {
    localStorage.setItem(CHIAVE, tema);
  } catch {
    // not remembered, but still applied
  }
}
