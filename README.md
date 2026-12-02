# Lavagna di Fisica

Lavagna infinita su cui si costruiscono situazioni fisiche (corpi, piani, funi, carrucole, molle,
cariche, campi) e si leggono tutte le grandezze in gioco, da ferme o nel tempo. È una PWA pura,
senza server: funziona nel browser, installata e offline.

La specifica è in [docs/SPEC.md](docs/SPEC.md), lo stato dello sviluppo in [STATO.md](STATO.md).

## Comandi

| Comando           | Cosa fa                                                                          |
| ----------------- | -------------------------------------------------------------------------------- |
| `npm run dev`     | server di sviluppo (senza service worker)                                        |
| `npm run check`   | controllo dei tipi: app, motore fisico (senza DOM) e file di configurazione/test |
| `npm run lint`    | ESLint, compreso il confine di `src/fisica/`                                     |
| `npm test`        | test unitari (Vitest, in Node)                                                   |
| `npm run build`   | `check` + `lint` + build in `dist/`; fallisce se falliscono tipi o lint          |
| `npm run preview` | serve `dist/` con gli header di `public/_headers` (CSP compresa)                 |
| `npm run e2e`     | build e test end-to-end (Playwright: Chromium, Firefox, WebKit)                  |
| `npm run misure`  | misure del §17: solutore (Vitest) e pan con 200 oggetti (Chromium), da sole      |
| `npm run format`  | Prettier su tutto il progetto                                                    |

Percorso base alla build: `BASE=/laboratorio/lavagna/ npm run build` (default `/`).

Per provare la PWA su un telefono in rete locale: `npm run build && npm run preview -- --host`.
Su `http://` (non localhost) il service worker non parte: l'installazione vera si prova da
`localhost` o dal Worker di prova.

### Browser per i test end-to-end

`npx playwright install chromium firefox webkit` scarica i browser. Su Ubuntu WebKit ha bisogno di
alcune librerie di sistema: `sudo npx playwright install-deps webkit` (oppure `sudo apt-get install
libevent-2.1-7t64 libavif16 libmanette-0.2-0`).

## Pubblicazione

Worker Cloudflare di prova `lavagna`, solo file statici ([wrangler.jsonc](wrangler.jsonc)),
non indicizzato. È collegato al repository con Workers Builds: **ogni push sul branch principale
(`master`) pubblica**, i push sugli altri branch producono anteprime.

## Dipendenze di runtime

Ogni dipendenza di runtime va motivata qui (SPEC §4). Pesi misurati sul bundle di produzione.

| Pacchetto                                                  | Scopo                                                                                       | Peso (gzip)                  | Licenza |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------- | ------- |
| `react`, `react-dom`                                       | pannelli dell'interfaccia (la lavagna è un canvas nostro)                                   | ~69 KB                       | MIT     |
| `workbox-window`                                           | registrazione del service worker e banner di aggiornamento                                  | 2,2 KB                       | MIT     |
| `@fontsource/instrument-sans`, `@fontsource/ibm-plex-mono` | i font del sito, serviti dal bundle (solo latino: Instrument Sans 400 e 600, Plex Mono 400) | 49 KB di woff2, fuori dal JS | OFL-1.1 |
| `zustand`                                                  | stato dell'interfaccia e del documento aperto                                               | 0,4 KB                       | MIT     |
| `immer`                                                    | modifiche al documento e patch per annulla/ripeti                                           | 5,6 KB                       | MIT     |
| `valibot`                                                  | validazione dei file e dei link (schema compreso)                                           | 3,3 KB                       | MIT     |
| `katex`                                                    | equazioni con i numeri nei pannelli, caricato alla prima formula (non nel bundle iniziale)  | 78 KB + CSS 8 KB, a parte    | MIT     |
| `uplot`                                                    | grafici nel tempo della simulazione, caricato alla prima apertura del grafico               | 22 KB + CSS 0,7 KB, a parte  | MIT     |

I font sono file a parte (woff2) che la licenza OFL permette di distribuire insieme a software GPL;
il browser li scarica una volta e il service worker li tiene in cache.

## Licenza

GPL-3.0-or-later, vedi [LICENSE](LICENSE).
