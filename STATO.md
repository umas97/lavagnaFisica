# Stato dello sviluppo

Diario della Lavagna di Fisica: fasi, decisioni, test, misure. La specifica è
[docs/SPEC.md](docs/SPEC.md); i numeri dei test (es. «test 41») sono quelli del §18.

## Fasi

| Fase                      | Stato                   | Note                              |
| ------------------------- | ----------------------- | --------------------------------- |
| 0 — Impalcatura           | **chiusa** (2026-12-01) | collaudo dell'insegnante superato |
| 1 — Lavagna infinita      | **in corso**            |                                   |
| 2 — Solutore esatto       | da fare                 |                                   |
| 3 — Simulazione nel tempo | da fare                 |                                   |
| 4 — Corpo rigido          | da fare                 |                                   |
| 5 — Esercizi              | da fare                 |                                   |
| 6 — Campi                 | da fare                 |                                   |
| 7 — Sito                  | da fare                 |                                   |

### Fase 0 — cosa c'è

- Vite 8 + React 19 + TypeScript 6 in modalità strict (`noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`).
- ESLint (typescript-eslint, regole di React Hooks) e Prettier.
- Vitest per i test unitari (in Node) e Playwright per i test end-to-end (Chromium, Firefox, WebKit).
- PWA con `vite-plugin-pwa`: manifest (icone 192/512/maskable, `file_handlers` per `.lavagna`),
  service worker con la precache di tutto il bundle, banner «È disponibile una nuova versione —
  Aggiorna» che non ricarica mai da solo e, prima di aggiornare, esegue i salvataggi registrati
  (`registraPrimaDiAggiornare`, la Fase 1 ci aggancia il salvataggio della lavagna).
- Percorso base configurabile con `BASE` (verificato con `/laboratorio/lavagna/`: manifest, scope
  e fallback del service worker lo seguono; nessun percorso assoluto nel codice).
- Stringhe in `src/i18n/it.ts` con `t('chiave')`.
- Temi chiaro/scuro/automatico con i token CSS (`src/ui/stili/token.css`), scelti in
  Impostazioni, che mostrano anche versione e data della build.
- Confine di `src/fisica/` (test 30).
- Avviso per i browser non supportati (`public/compat.js`), mai una pagina bianca.
- Errore fatale di React: messaggio, «Ricarica», «Copia i dettagli».
- `wrangler.jsonc` e `public/_headers` per il Worker di prova (noindex, CSP stretta,
  `Referrer-Policy: no-referrer`), `robots.txt` con `Disallow: /`.

- Font del sito (Instrument Sans, IBM Plex Mono) dal bundle.

### Fase 0 — collaudo con l'insegnante (SPEC §23)

2026-12-01: PWA installata dal PC, aperta offline, funzionante. `npm run e2e` verde anche su
WebKit dopo l'installazione delle librerie di sistema.

## Decisioni prese durante lo sviluppo

Numerate; quelle della specifica (§4, «Decisioni prese») non si ripetono qui.

1. **TypeScript 6.0, non 7.** typescript-eslint supporta TypeScript fino alla 6.0 (come nel sito).
2. **Confine di `src/fisica/` controllato due volte**: dalle regole ESLint (globali del browser,
   `Math.random`, `globalThis`, import di React/Zustand/Immer/KaTeX/uPlot e delle altre cartelle di
   `src/`) e da un `tsconfig` a parte senza la libreria DOM, così anche un uso indiretto di
   `window` non passa il controllo dei tipi.
3. **`vite preview` applica gli header di `public/_headers`** (`build/headers.ts`): i test e2e
   girano sotto la stessa CSP della produzione.
4. **CSP**: `style-src` permette gli stili in linea, che servono a KaTeX (attributi `style`) e ai
   pannelli; `script-src 'self'` senza eccezioni (niente `unsafe-eval`, niente script in linea).
5. **Controllo dei browser in `public/compat.js`**, script classico ES5 caricato prima del bundle:
   verifica ES2022, Pointer Events, Service Worker e `CompressionStream("deflate-raw")` (che fissa
   le versioni minime del §3.2). Il testo dell'avviso sta in `index.html` e non in `i18n/`, perché
   deve comparire anche quando il bundle non si può eseguire.
6. **Preferenza del tema in `localStorage`**: è una comodità del singolo dispositivo; se lo storage
   non c'è, l'app funziona lo stesso col tema automatico.
7. **Worker**: `not_found_handling: "single-page-application"`, perché l'app ha una sola pagina.
8. **Playwright con i browser scaricati** (non il Chrome di sistema come nel sito), perché la
   specifica chiede anche Firefox e WebKit.
9. **Font del sito** (approvati dall'insegnante il 2026-12-01): `@fontsource/instrument-sans`
   (400, 600) e `@fontsource/ibm-plex-mono` (400), solo il sottoinsieme latino. I glifi mancanti
   (apici ⁴–⁹, ⁻) ricadono sul font successivo dell'elenco: da verificare quando la Fase 1 scrive
   le etichette sul canvas.
10. **Branch principale `master`**, come il sito: Workers Builds pubblica da lì.

11. **Cifre significative con gli zeri finali** (insegnante, 2026-12-01): 2,00 kg · 3,20 mN ·
    10,0 m/s, coerente con il §8.4.
12. **Unità e prefissi automatici** (insegnante, 2026-12-01), oltre i quali si passa a ·10ⁿ:
    lunghezza mm, cm, m, km · massa mg, g, kg · forza µN, mN, N, kN, MN · energia mJ, J, kJ, MJ ·
    potenza mW, W, kW, MW · tempo µs, ms, s, min, h, giorni · carica pC, nC, µC, mC, C ·
    campo B µT, mT, T · campo E N/C, kN/C, MN/C · velocità e accelerazione senza prefissi ·
    angoli in gradi. Le grandezze non elencate restano nell'unità SI. In inserimento si accettano
    tutti i prefissi SI (anche «u» per µ), km/h, t, %, virgola o punto decimale (un solo punto è
    decimale: «1.5» = 1,5; più punti sono migliaia: «1.500.000»).
13. **Valibot** per la validazione dei file e dei link (insegnante, 2026-12-01). I tipi della scena
    stanno in `src/fisica/modello/` (TypeScript puro); lo schema Valibot in `src/documento/` è
    verificato dal compilatore contro quei tipi, così i due non possono divergere.
14. **Stile del sito come riferimento** (insegnante, 2026-12-01): stessi nomi dei token
    (`--color-bg`, `--color-ink`, `--radius-md`, `--spacing`…), stesso attributo del tema
    (`data-theme="light" | "dark"`), valori del tema scuro del sito, componenti ricalcati su
    `.btn`, `.etichetta`, `.pannello` (`src/ui/comuni.module.css`), valori in mono con cifre
    tabellari. I colori provvisori delle forze partono dalle serie delle simulazioni del sito
    (piano inclinato: peso arancio, normale blu, attrito magenta, accelerazione verde).
15. **Id brevi e progressivi** («o1», «o2»…, contatore nella scena) invece degli UUID: tengono
    piccoli i link (§12.4); incollando da un'altra lavagna gli id si rinumerano.

## Test

| Test                                             | Dove                                                                                                                        | Stato |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----- |
| 34 — formattazione                               | `tests/unit/formatta.test.ts`                                                                                               | ✅    |
| 35 — lettura dei valori digitati                 | `tests/unit/leggi.test.ts`                                                                                                  | ✅    |
| 30 — confine di `src/fisica/`                    | `tests/unit/confine-fisica.test.ts`                                                                                         | ✅    |
| 41 — offline dopo la prima visita (pagina vuota) | `tests/e2e/pwa.spec.ts`                                                                                                     | ✅    |
| altri della Fase 0                               | token dei temi, header, i18n, esattezza; avvio senza errori sotto la CSP, tema, avviso per i vecchi browser, manifest, font | ✅    |

## Misure

Macchina: PC di sviluppo del §3.1.

| Data       | Misura                        | Valore                                                               |
| ---------- | ----------------------------- | -------------------------------------------------------------------- |
| 2026-12-01 | Bundle iniziale JS+CSS (gzip) | 75,6 KB (JS 71,3 + CSS 2,1 + workbox-window 2,2) su 350 KB di budget |
| 2026-12-01 | Precache del service worker   | 16 file, 263 KiB                                                     |
| 2026-12-01 | Con i font                    | JS+CSS 76 KB gzip (+0,2 KB); woff2 49 KB; precache 19 file, 312 KiB  |

## Domande aperte per l'insegnante

- **Colori delle forze**: quelli in `token.css` sono provvisori (palette Okabe–Ito); si provano
  e si approvano alla fine della Fase 2 (§8.2).
