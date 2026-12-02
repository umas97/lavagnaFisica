# Stato dello sviluppo

Diario della Lavagna di Fisica: fasi, decisioni, test, misure. La specifica è
[docs/SPEC.md](docs/SPEC.md); i numeri dei test (es. «test 41») sono quelli del §18.

## Fasi

| Fase                      | Stato                   | Note                              |
| ------------------------- | ----------------------- | --------------------------------- |
| 0 — Impalcatura           | **chiusa** (2026-12-01) | collaudo dell'insegnante superato |
| 1 — Lavagna infinita      | **da collaudare**       | controlli e test verdi, misure ok |
| 2 — Solutore esatto       | **da collaudare**       | test verdi; colori approvati      |
| 3 — Simulazione nel tempo | **da collaudare**       | test verdi, misure §17 ok         |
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

### Fase 1 — cosa c'è

- **Documento** (`src/documento/`): schema Valibot di tutta la scena verificato dal compilatore
  contro i tipi, file `.lavagna`, migrazioni (catena pronta, oggi nessuna versione precedente),
  link `#s=` compressi, errori strutturati tradotti dall'interfaccia. Mai un'eccezione su input
  sbagliati.
- **Cronologia** (`src/stato/cronologia.ts`): annulla/ripeti con le patch di Immer, 500 passi, un
  gesto (trascinamento, rotazione, maniglia) è un passo solo; Esc durante il gesto lo annulla.
- **Lavagna** (`src/lavagna/`): camera in doppia precisione (da 0,1 mm a 10¹³ m di larghezza),
  griglia adattiva 1-2-5 con barra di scala, disegno solo quando qualcosa cambia, nitida con
  qualunque `devicePixelRatio`, colori dai token (segue il tema). Oggetti disegnati: punto, blocco,
  disco, asta, suolo, piano inclinato, parete, superficie libera, guida circolare, freccia, testo,
  tratto a mano.
- **Strumenti**: selezione (clic, Maiusc, rettangolo, «seleziona più» per il touch), mano, penna
  (5 colori dai token), testo (scritto sulla lavagna, si corregge toccandolo di nuovo), tavolozza
  degli oggetti. Maniglie: rotazione dei corpi; angolo del blocco, raggio, estremo dell'asta, cima
  del piano (lunghezza, angolo e verso insieme), cima della parete, estremi di superfici e frecce.
  Aggancio alla griglia (e scatti di 5°/15° ruotando), Alt lo sospende.
- **Gesti** (Pointer Events): rotellina = zoom sul cursore, tasto centrale o Spazio = pan; un dito
  sullo sfondo = pan, tenuto fermo = rettangolo; due dita = pan + zoom; un dito su un oggetto =
  sposta, tenuto fermo = menu contestuale; con la penna attiva le dita fanno pan.
- **Menu contestuale** (clic destro o pressione lunga), ispettore con i parametri modificabili e
  le azioni (duplica, elimina, davanti/dietro), scorciatoie da tastiera del §9.4 con l'elenco «?».
- **Salvataggio automatico** in IndexedDB entro 0,5 s, anche alla chiusura della pagina e prima
  dell'aggiornamento della PWA; all'avvio si riapre l'ultima lavagna; `navigator.storage.persist()`.
- **Le mie lavagne**: anteprima, data, cerca, apri, duplica, elimina con conferma, importa.
- **File**: apri, salva, salva con nome (File System Access API dove c'è, altrimenti scaricamento
  e `<input type=file>`), `file_handlers` collegato alla `launchQueue`, esportazione PNG della vista.
- **Link**: «Condividi con un link» (avviso oltre 8000 caratteri); aprire un link crea sempre una
  lavagna nuova e toglie la scena dall'indirizzo.
- **Modalità presentazione**: interfaccia al 150 %, linee ed etichette ×1,5, barra superiore e
  ispettore nascosti, barra degli strumenti visibile, uscita sempre visibile (o Esc).
- **Errore fatale**: ora anche «Scarica la lavagna corrente» (dall'ultimo salvataggio).
- **Accessibilità**: descrizione testuale della scena per i lettori di schermo, `<h1>` della pagina,
  etichette su tutti i pulsanti a icona, bersagli ≥ 44 px.

### Fase 1 — non fatto (proposto per dopo)

- **Aggancio alle superfici** (§9.3: il blocco lasciato vicino al piano vi si appoggia allineato):
  ha senso insieme al contatto della Fase 2, che sa già dov'è la superficie e com'è orientata.
- **KaTeX nei testi** (`$…$`): il testo si salva già com'è; il rendering arriva con KaTeX,
  caricato solo quando serve.
- **Esportazione SVG** (§12.3) e **allinea** nella selezione multipla (§9.3).
- Poligono convesso nella tavolozza (il modello e il file lo supportano già).

### Fase 2 — cosa c'è

- **Modello**: funi ideali (unilaterali, con percorso sulle carrucole), carrucole fisse o portate
  da un corpo, molle, aste rigide senza massa, forze applicate, coefficienti d'attrito per coppia;
  il piano inclinato può essere un cuneo mobile. Lo schema del file li valida, riferimenti compresi.
- **Motore** (`src/fisica/`, puro): geometria di funi e agganci (`geometria/`), contatti
  (`collisioni/contatti.ts`, provvisorio: vedi decisione 25), assemblaggio delle equazioni
  (`sistema/assembla.ts`), solutore istantaneo (`solutore/`): complementarità per contatti e funi,
  attrito di Coulomb aderente/scivolante, soluzione di norma minima con rilevamento delle reazioni
  indeterminate (SVD), verifica finale di ogni condizione. `risolvi()` dà la `Soluzione` con
  l'esattezza di ogni forza.
- **Lavagna**: frecce delle forze in scala con simboli e pedici (P, N, T, f_s, f_d, F_el, F),
  attrito tratteggiato, risultante doppia (a richiesta), accelerazioni, legenda «1 quadretto = …»;
  funi, carrucole, molle e aste disegnate; strumenti per collegare (si trascina da un corpo
  all'altro, la fune prende le carrucole che tocca); **aggancio alle superfici** (un corpo lasciato
  vicino, o dentro, una superficie vi si appoggia e un blocco si allinea al piano), con la guida
  evidenziata durante il trascinamento.
- **Pannelli**: nell'ispettore le grandezze calcolate (forze con valore, direzione ed esattezza,
  ΣF = m·a, accelerazione), il diagramma di corpo libero, le equazioni per componenti con i numeri
  (KaTeX, caricato solo quando serve), assi orizzontali o lungo il piano; la tensione di funi e
  aste; l'attrito tra due oggetti selezionati. Sulla lavagna lo stato del sistema e gli avvisi
  (iperstatico, fune allentata o troppo corta, compenetrazione, scena non risolvibile).
- **Esempi**: 12 scene in `esempi/` generate dagli stessi costruttori dei test (`SCRIVI_ESEMPI=1`),
  nel menu «Esempi».

### Fase 2 — non fatto

- Assi come oggetto sulla lavagna (§6.6): ora gli assi inclinati si scelgono nel diagramma.
- Punti di contatto veri nelle frecce: fino alla Fase 4 tutte le forze partono dal baricentro, e
  sulla trave a tre appoggi le tre normali si sovrappongono (hanno «?» perché indeterminate).
- Colori delle forze nel tema scuro e sul proiettore: da provare con l'insegnante (§8.2, §22).

### Fase 3 — cosa c'è

- **Motore nel tempo** (`src/fisica/simulazione/`, puro): Velocity Verlet a passo fisso di 1 ms con
  le accelerazioni del solutore esatto; eventi (cambi dell'insieme dei vincoli) localizzati per
  bisezione, gli urti direttamente sulla geometria della parabola del passo (`impatto.ts`);
  proiezione dei vincoli pesata sulle masse; urti con restituzione per scena e per coppia, anche
  simultanei (culla di Newton); strattone anelastico della fune; forze a gradini; resistenza del
  mezzo lineare o quadratica; bilancio d'energia con dissipata e lavoro delle forze.
- **Comandi**: avvia/pausa (Spazio), ricomincia (R), cursore del tempo sulla cronologia di 7200
  fotogrammi, velocità ×0,1–×4; una modifica durante la simulazione chiede se ripartire da qui.
- **Lavagna e pannelli**: scia (con stroboscopia) disegnata in cache; velocità iniziale
  nell'ispettore; pannello sotto la lavagna con barre dell'energia e grafici nel tempo (uPlot, CSV);
  finestra «Parametri della scena» (g con i preset, quota zero, restituzione, mezzo).
- **Esempi**: 16 scene, con molla, pendolo, proiettile e urto tra dischi (18.1.10–13).

### Fase 3 — non fatto

- Grafico della traiettoria y(x) e frecce della velocità sulla lavagna (proposti, non nel §19).
- Simbolo e colore della resistenza del mezzo: provvisori (domanda aperta).
- Le misure con la CPU rallentata ×4 valgono con la GPU: Chromium senza GPU rasterizza la lavagna
  in software e scende a 21 fps (vedi Misure).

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

16. **Contenuto del link**: tutto il documento tranne le date di creazione e modifica (all'apertura
    valgono «adesso»); la `vista` resta, così l'esercizio si apre inquadrato come l'ha lasciato
    l'autore. I numeri non si arrotondano mai. La decompressione è limitata a 8 MB.
17. **File di una versione futura**: si valida con lo schema attuale scartando le chiavi sconosciute;
    se passa si apre in sola lettura (con avviso) e conserva il suo numero di versione.
18. **Regole dello schema** oltre ai tipi: id unici e minori di `prossimoId`, estremi di un segmento
    distinti, poligono con almeno 3 vertici, `g` ≥ 0, masse e dimensioni > 0, 0 < θ < 90° per il
    piano inclinato; la massa c'è solo per il cuneo mobile (decisione 38).
19. **Archivio**: IndexedDB scritto a mano (nessuna dipendenza). Ogni lavagna è salvata come il
    testo di un file `.lavagna`, quindi riaprirla passa dalla stessa validazione e dalle stesse
    migrazioni dei file. L'anteprima PNG è salvata come byte e non come `Blob`: WebKit rifiuta i
    `Blob` in IndexedDB in certi contesti (navigazione privata), e se anche i byte non passano la
    lavagna si salva senza anteprima. Una lavagna nuova mai toccata non finisce nell'elenco.
20. **Vista** salvata come centro + larghezza visibile in metri (non dipende dallo schermo). Quando
    la lavagna cambia dimensione (finestra, ispettore che si apre) restano ferme la scala e
    l'angolo in alto a sinistra: niente si sposta né cambia grandezza.
21. **Selezione, strumento, aggancio** sono stato dell'interfaccia: non si annullano e non vanno nel
    file.
22. **Impostazioni nel menu** della barra superiore, con le altre voci (lavagne, file, link,
    presentazione, scorciatoie).
23. **Ispettore sul telefono**: una striscia tra lavagna e barra degli strumenti, alta
    max(160 px, 25 % dello schermo) all'inizio e scorrevole, così la lavagna resta intorno al 60 %;
    l'altezza si cambia trascinando il bordo (decisione 39).
24. **Misure separate dai test**: `npm run misure` (Chromium, un solo worker); in parallelo con
    gli altri test la macchina è carica e i numeri non valgono. Il canvas espone `data-scala`,
    `data-centro` e `data-frame-ms` per i test.

25. **Collisioni: codice nostro** (SAT), come raccomanda lo studio `docs/collisioni.md`
    (nessuna libreria soddisfa i criteri del §7.7; Planck.js, l'unica completa, pesa 46 KB e mette
    una «pelle» di 1 cm attorno ai poligoni). **Confermato** (decisione 35); sta tutto dietro
    `src/fisica/collisioni/`.
26. **Solutore**: ricerca dell'insieme attivo (prima tutte le correzioni insieme, poi una alla
    volta, poi tutte le combinazioni fino a 16 384), sui gruppi di corpi indipendenti separati.
    Una risposta si accetta solo se rispetta ogni condizione (λ ≥ 0, |f| ≤ μs N, accelerazioni
    compatibili, residuo < 1e-9); altrimenti tutto è `non_valida` con l'avviso.
27. **Fase 2 solo traslazioni**: i corpi hanno (x, y); collegamenti e forze agiscono nel
    baricentro. Un contatto per coppia di oggetti (con più punti la trave su due appoggi
    risulterebbe iperstatica a torto).
28. **Tolleranze**: contatto se la distanza è ≤ 1e-7 volte la dimensione dei corpi; zero sotto
    1e-12 della scala; residuo 1e-9. Il punto materiale tocca con il suo raggio disegnato.
29. **Funi e aste rigide tese mentre si costruisce** (`src/stato/tendi.ts`): la loro lunghezza
    segue la geometria; la simulazione (Fase 3) partirà da quella.
30. **Attrito tra due corpi**: liscio, se non è impostato per la coppia (ispettore con due oggetti
    selezionati). Corpo–superficie: il materiale della superficie, sovrascrivibile.
31. **Arrotondamento senza rumore binario**: prima a 15 cifre, poi a quelle richieste:
    9,81·sin 30° si legge 4,91 m/s² come sulla carta (4,905), non 4,90.
32. **Assi lungo il piano**: x′ verso il basso lungo il piano (l'autore può girarlo, decisione 40),
    y′ lungo la normale uscente.
    Termini delle equazioni con l'angolo acuto rispetto all'asse (cos fino a 45°, poi sin del
    complementare): «P sin 30°».
33. **KaTeX 0.19.1** in un blocco a parte, caricato alla prima formula (78 KB gzip + CSS 8 KB).
34. **Livello di dettaglio delle frecce**: si disegnano solo quelle sullo schermo, raggruppate per
    colore in pochi tracciati; le etichette solo se le frecce in vista sono al più 120 e lunghe
    almeno 14 px. Le misure di pan sono due: frecce spente (criterio della Fase 1) e con le forze
    (§17, sandbox ≥ 30 fps).

## Test

| Test                                              | Dove                                                                                                                        | Stato |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----- |
| 34 — formattazione                                | `tests/unit/formatta.test.ts`                                                                                               | ✅    |
| 35 — lettura dei valori digitati                  | `tests/unit/leggi.test.ts`                                                                                                  | ✅    |
| 30 — confine di `src/fisica/`                     | `tests/unit/confine-fisica.test.ts`                                                                                         | ✅    |
| 41 — offline dopo la prima visita (pagina vuota)  | `tests/e2e/pwa.spec.ts`                                                                                                     | ✅    |
| 31 — file ↔ scena senza perdite, migrazioni       | `tests/unit/documento-file.test.ts`                                                                                         | ✅    |
| 32 — link andata e ritorno, 20 oggetti < 2000     | `tests/unit/documento-link.test.ts` (1430 caratteri; l'esercizio arriva con la Fase 5)                                      | ✅    |
| 33 — file non valido o futuro                     | `tests/unit/documento-file.test.ts`                                                                                         | ✅    |
| 37 — annulla/ripeti                               | `tests/unit/cronologia.test.ts`                                                                                             | ✅    |
| 40 — salvataggio automatico                       | `tests/e2e/lavagna.spec.ts`                                                                                                 | ✅    |
| 43 — gesti touch (pan, pinch, trascinamento)      | `tests/e2e/lavagna.spec.ts`                                                                                                 | ✅    |
| 18.1.1–9, 14, 15, 24 — casi del libro             | `tests/unit/fisica/casi-libro.test.ts` (tolleranza relativa 1e-9)                                                           | ✅    |
| 29 — residuo; vincoli incompatibili               | `tests/unit/fisica/casi-libro.test.ts`                                                                                      | ✅    |
| 38 — piano inclinato e blocco nell'ispettore      | `tests/e2e/fisica.spec.ts`                                                                                                  | ✅    |
| 45 — ogni esempio si apre senza errori            | `tests/e2e/fisica.spec.ts` (anticipato dalla Fase 3)                                                                        | ✅    |
| 31 — file della versione 1 (cuneo, piano fisso)   | `tests/unit/documento-file.test.ts`, `tests/fixtures/v1-*.lavagna`                                                          | ✅    |
| 45 — i corpi appoggiati seguono                   | `tests/unit/trasporta.test.ts`; `tests/e2e/fisica.spec.ts`                                                                  | ✅    |
| 18.1.10–13 — molla, pendolo, proiettile, urti     | `tests/unit/fisica/simulazione.test.ts`                                                                                     | ✅    |
| 25–28 — determinismo, fps, deriva, tunnel         | `tests/unit/fisica/simulazione.test.ts`                                                                                     | ✅    |
| eventi nel tempo (decisioni 49–53)                | `tests/unit/fisica/simulazione-eventi.test.ts`                                                                              | ✅    |
| 39 — avvia/pausa/ricomincia, cursore del tempo    | `tests/e2e/simulazione.spec.ts`                                                                                             | ✅    |
| scia, energia, grafici, CSV, parametri scena      | `tests/unit/fisica/registro.test.ts`; `tests/e2e/simulazione.spec.ts`                                                       | ✅    |
| 18.1.10–13 come esempi, 3 s di simulazione        | `tests/unit/fisica/esempi.test.ts`                                                                                          | ✅    |
| fune tesa sul pendolo a 90° (nessun evento finto) | `tests/unit/fisica/simulazione-eventi.test.ts`                                                                              | ✅    |
| §17 simulazione: 20 corpi, CPU ×4, memoria        | `tests/e2e/prestazioni-simulazione.spec.ts`, `tests/bench/simulazione.test.ts` (`npm run misure`)                           | ✅    |
| 31 — file della versione 2                        | `tests/unit/documento-file.test.ts`, `tests/fixtures/v2-atwood.lavagna`                                                     | ✅    |
| 46 — agganci alle superfici, calamita             | `tests/unit/agganci-superfici.test.ts`; `tests/e2e/fisica.spec.ts`                                                          | ✅    |
| 48 — ispettore chiuso sul telefono                | `tests/e2e/lavagna.spec.ts`                                                                                                 | ✅    |
| decisioni 36–42                                   | `equazioni`, `documento-file`, `oggetti-lavagna`, `altezza-ispettore` (unit); `lavagna.spec`, `fisica.spec` (e2e)           | ✅    |
| altri della Fase 2                                | esempi aggiornati e risolti, etichette, equazioni, formattazione con esattezza                                              | ✅    |
| altri della Fase 1                                | camera e griglia, oggetti e maniglie (unit); tavolozza e ispettore, link, le mie lavagne, menu contestuale, testo (e2e)     | ✅    |
| altri della Fase 0                                | token dei temi, header, i18n, esattezza; avvio senza errori sotto la CSP, tema, avviso per i vecchi browser, manifest, font | ✅    |

## Misure

Macchina: PC di sviluppo del §3.1.

| Data       | Misura                          | Valore                                                               |
| ---------- | ------------------------------- | -------------------------------------------------------------------- |
| 2026-12-01 | Bundle iniziale JS+CSS (gzip)   | 75,6 KB (JS 71,3 + CSS 2,1 + workbox-window 2,2) su 350 KB di budget |
| 2026-12-01 | Precache del service worker     | 16 file, 263 KiB                                                     |
| 2026-12-01 | Con i font                      | JS+CSS 76 KB gzip (+0,2 KB); woff2 49 KB; precache 19 file, 312 KiB  |
| 2026-12-01 | Fase 1: bundle iniziale         | JS 108 KB + CSS 4,8 KB gzip (+ workbox-window 2,2) su 350 KB         |
| 2026-12-01 | Fase 1: precache                | 19 file, 438 KiB                                                     |
| 2026-12-01 | Pan con 200 oggetti in vista    | 58–59 fps (Chromium, 1920×1080); disegno 1,4 ms mediana, 2–4 ms p99  |
| 2026-12-01 | Link di 20 oggetti              | 1430 caratteri (requisito: < 2000)                                   |
| 2026-12-01 | Test (Fase 1)                   | 104 unitari; 60 e2e (20 × Chromium, Firefox, WebKit) + 1 misura      |
| 2026-12-01 | Solutore, 20 corpi (§17)        | 0,54 ms mediana, 1,5 ms p99 (`npm run misure`; limiti 1 e 3 ms)      |
| 2026-12-01 | Fase 2: bundle iniziale         | JS 129 KB + CSS 5,2 KB gzip; KaTeX a parte 78 + 8 KB                 |
| 2026-12-01 | Pan 200 oggetti, frecce spente  | 54–57 fps (Fase 1: 58–59); disegno 1,5 ms mediana, 2–3 ms p99        |
| 2026-12-01 | Pan 200 oggetti con le forze    | 45–47 fps (§17 sandbox: ≥ 30); disegno 4 ms mediana, 8–10 ms p99     |
| 2026-12-01 | Test (Fase 2)                   | 141 unitari; 66 e2e (22 × Chromium, Firefox, WebKit) + 3 misure      |
| 2026-12-01 | Test (domande chiuse)           | 155 unitari; 78 e2e (26 × Chromium, Firefox, WebKit) + 3 misure      |
| 2026-12-02 | Test (calamita, ispettore)      | 174 unitari; 87 e2e (29 × Chromium, Firefox, WebKit) + 3 misure      |
| 2026-12-02 | Passo della simulazione         | ~0,1 ms per un pendolo o un blocco sul piano (16 passi = 1,7 ms)     |
| 2026-12-02 | Fase 3: bundle iniziale         | JS 145,5 KB + CSS 6,0 KB gzip; uPlot a parte 22,2 + 0,7 KB           |
| 2026-12-02 | Fase 3: precache                | 42 file, 1162 KiB (font, esempi, KaTeX e uPlot compresi)             |
| 2026-12-02 | Motore, 20 dischi in scatola    | 152 ms per secondo simulato (mediana), 361 il peggiore; limite 600   |
| 2026-12-02 | Simulazione + disegno, 20 corpi | 60 fps, p99 16,8 ms (1920×1080, scia accesa); §17: 60 fps            |
| 2026-12-02 | Idem con la CPU ×4              | 51–55 fps con la GPU (§17: ≥ 30); 21 fps senza GPU (raster software) |
| 2026-12-02 | Memoria a cronologia piena      | 6,94 MB → 7,07 MB dopo altri 60 s (§17: stabile)                     |
| 2026-12-02 | Solutore, 20 corpi (§17)        | 0,54–0,58 ms mediana, 1,5–1,7 ms p99                                 |
| 2026-12-02 | Test (Fase 3)                   | 211 unitari; 99 e2e (33 × Chromium, Firefox, WebKit) + 6 misure      |

35. **Domande della Fase 1 e 2 chiuse** con l'insegnante (2026-12-01):
    - **Valori predefiniti** degli oggetti e dei collegamenti confermati (`src/stato/nuoviOggetti.ts`),
      tutti modificabili dall'ispettore. Superfici lisce di default.
    - **Nomi** confermati: corpi A, B, C…; superfici «Suolo 1», «Piano 1», «Parete 1»,
      «Superficie 1», «Guida 1».
    - **Collisioni**: codice nostro (SAT) confermato; la decisione 25 non è più provvisoria.
    - **Colori delle forze** in `token.css` approvati nei due temi (§8.2).
    - **Attrito tra due corpi** liscio se non impostato (decisione 30 confermata).
    - **Punto materiale**: tocca con il raggio disegnato (decisione 28 confermata).
    - **Fluidità**: i numeri misurati (45–47 fps con le forze, minimo 30) bastano; nessuna prova
      in classe richiesta.
36. **Aggancio alla griglia acceso** all'avvio (Alt lo sospende).
37. **Vista iniziale più stretta sul telefono**: 4 m di larghezza visibile sotto i 600 px, 10 m
    altrove (un blocco nuovo viene circa 60 px invece di 25).
38. **Massa del piano inclinato solo per il cuneo mobile**: il piano fisso non ha massa nel file;
    quando diventa mobile prende 5 kg. Cambia lo schema (decisione 18), con la sua migrazione.
39. **Ispettore sul telefono ridimensionabile**: si trascina il bordo; l'altezza scelta si ricorda
    (preferenza dell'interfaccia, non nel file). Parte da max(160 px, 25 %) come nella decisione 23.
40. **Assi lungo il piano scelti per esercizio**: x′ verso il basso di default (decisione 32),
    l'autore può girarlo verso l'alto. È un dato del documento.
41. **Termini delle equazioni con i positivi per primi**: «N − P cos θ = 0», non più nell'ordine
    delle forze.
42. **Pedice del cuneo mobile**: una lettera come i corpi («N_AB»), mostrata anche sul disegno.

43. **Schema versione 2** (decisioni 38, 40, 42): il piano inclinato ha `cuneo: { massa, lettera }`
    oppure `null` al posto di `mobile` + `massa`; la scena ha `parametri.assiPiano` (`'giu'` o
    `'su'`). La migrazione 1 → 2 toglie la massa ai piani fissi, dà al cuneo mobile la prima
    lettera non usata da un corpo e mette gli assi verso il basso. I file della versione 1 sono in
    `tests/fixtures/`; gli esempi sono rigenerati nella versione 2.
44. **Decisioni 36–42 nel codice** (2026-12-01):
    - aggancio: `agganciaGriglia: true` in `src/stato/interfaccia.ts`;
    - vista: `larghezzaIniziale()` in `src/documento/file.ts` (4 m sotto i 600 px);
    - ispettore: la maniglia in cima alla striscia (`src/ui/altezzaIspettore.ts`), trascinabile o
      con le frecce, tra 120 px e il 70 % dello schermo; l'altezza sta in `localStorage`, come il
      tema;
    - assi: scelta «Verso di x′» sotto il diagramma di corpo libero, si annulla come ogni modifica;
    - termini: in `equazione()` i positivi vanno per primi, a parità di segno resta l'ordine delle
      forze;
    - cuneo: campo «Lettera (nei pedici)» nell'ispettore, lettera scritta nel baricentro del cuneo;
      un corpo nuovo non prende una lettera già usata da un cuneo.
45. **I corpi appoggiati seguono ciò su cui stanno** (richiesta dell'insegnante, 2026-12-01):
    quando una modifica cambia forma o posizione di una superficie, di un cuneo o di un corpo, i
    corpi che prima ci erano a contatto (e che la modifica non ha toccato) lo seguono: stessa
    frazione lungo la faccia, stessa distanza, ruotati con lei. Vale per l'ispettore, le maniglie,
    la rotazione e il trascinamento, ed è un solo passo da annullare. Sui corpi e sui cunei conta
    solo ciò che sta sopra (un blocco accanto non viene trascinato); ciò che è portato porta a sua
    volta. Il legame è il contatto, lo stesso del solutore: niente di nuovo nel file. Non vale per
    i corpi fissi, con Alt durante il gesto, né con «Appoggia i corpi alle superfici» spento
    (`src/stato/trasporta.ts`).
46. **Collegamenti appesi a qualunque oggetto, con la calamita** (richiesta dell'insegnante,
    2026-12-02): funi, molle, aste e carrucole si agganciano ai corpi e anche alle superfici
    (suolo, piano inclinato, parete, superficie libera, guida). Sui corpi l'estremo va nel
    baricentro (Fase 2: le forze agiscono lì; il punto sul bordo arriva con la Fase 4); sulle
    superfici va sullo spigolo vicino (cima del piano o della parete, estremi del segmento o della
    guida) entro 18 px, altrimenti sul punto più vicino del contorno, entro 20 px; a pari distanza
    vince il corpo. Il punto si salva nel riferimento della superficie (`riferimento()` in
    `src/fisica/geometria/agganci.ts`), scalato con la sua forma: la carrucola in cima al piano
    resta in cima quando cambiano angolo, lunghezza o verso. Nel file non cambia niente di nuovo:
    `Aggancio.corpo` è l'id dell'oggetto a cui è appeso (lo schema accettava già ogni id). Per il
    solutore una superficie fissa è il mondo, il cuneo mobile un corpo come gli altri. Eliminando
    la superficie si eliminano i collegamenti appesi (come per i corpi). Alt sospende la calamita.
    Conseguenza da tenere a mente: una fune dal baricentro di un blocco alla cima del piano non è
    esattamente parallela al pendio (T = 4,95 N invece di 4,91 N per 1 kg a 30°).
47. **Anteprima del collegamento**: mentre si trascina si vede il collegamento così come sarà
    rilasciato (la fune che avvolge le carrucole prese, la molla a zigzag), con un anello sugli
    estremi tenuti dalla calamita e la superficie evidenziata (`src/lavagna/azioneCollega.ts`,
    `src/lavagna/calamita.ts`).
48. **Ispettore sul telefono chiuso di default** (richiesta dell'insegnante, 2026-12-02; cambia la
    decisione 23): a ogni nuova selezione si vede solo la testata (titolo, «Mostra i dettagli»,
    chiudi); i dettagli si aprono col pulsante o trascinando il bordo, all'altezza ricordata
    (decisione 39). Sul computer l'ispettore resta una colonna sempre aperta.

49. **Restituzione elastica di default** (insegnante, 2026-12-02): e = 1 per la scena, modificabile
    per la scena e per una coppia di oggetti (`parametri.restituzione`, `coppie[].restituzione`).
    Sotto 1 mm/s di avvicinamento un contatto non rimbalza: si ferma (§7.5).
50. **Fune che si tende: strattone anelastico** (insegnante, 2026-12-02): quando una fune allentata
    torna tesa, la velocità relativa lungo la fune si annulla di colpo; l'energia persa va nella
    dissipata.
51. **Forze a gradini** (insegnante, 2026-12-02; punto aperto del §22): una forza applicata può
    agire solo da `da` a `a` secondi (`intervallo`, `a` nullo = fino alla fine). Il passo si spezza
    esattamente agli istanti di accensione e spegnimento, così l'impulso F·Δt è esatto. Niente rampe.
52. **Schema versione 3**: `parametri.restituzione` (1), `parametri.mezzo` (`nessuno`, `lineare`
    −b·v, `quadratica` −c·|v|·v, un coefficiente per tutta la scena), `coppie[].restituzione` e
    `forza.intervallo` facoltativi. La migrazione 2 → 3 aggiunge restituzione 1 e nessun mezzo.
53. **Integratore** (§7.4, `src/fisica/simulazione/`): Velocity Verlet con le accelerazioni del
    solutore esatto, passo fisso 1 ms; poi proiezione dei vincoli in posizione e velocità (la
    correzione più piccola nella metrica delle masse). Un evento è un cambio dell'insieme dei
    vincoli (contatto che inizia o finisce, fune che si allenta o si tende, fermo ↔ scivola): se un
    passo finisce con un insieme diverso, l'istante si trova per bisezione (precisione 1e-9 del
    passo) e il passo si spezza lì; fino all'evento vale l'insieme di partenza. Un corpo non si
    sposta più di ¼ della sua dimensione per sotto-passo (niente tunnel). Gli urti si risolvono con
    lo stesso solutore, sulle velocità: un contatto alla volta, nell'ordine delle chiavi (culla di
    Newton), con l'attrito che limita l'impulso tangenziale. Un contatto che si sta già staccando
    non spinge e una fune che si sta allentando non tira (vale anche in statica con le velocità
    iniziali).
54. **Scia accesa all'avvio, senza stroboscopia** (insegnante, 2026-12-02): i punti a intervalli
    regolari si accendono dalla barra.
55. **Energia** (§8.1): cinetica, potenziale gravitazionale dalla quota zero, elastica; la dissipata
    somma attrito dinamico e resistenza del mezzo (potenza integrata col trapezio, esatta per le
    forze costanti) e l'energia persa negli urti e negli strattoni; il lavoro delle forze applicate
    a parte. K + U + dissipata − lavoro resta costante (test entro 1e-6).

56. **Modifiche durante la simulazione** (§7.4): finché una simulazione è sullo schermo (in corso
    o in pausa) la scena non si modifica; ogni modifica (anche annulla/ripeti) mette in pausa e
    chiede «Ricomincia da qui» (la scena prende posizioni e velocità di adesso, un passo
    annullabile; le funi tengono la loro lunghezza anche se allentate), «Torna all'inizio» o
    «Continua a guardare». La selezione e l'ispettore funzionano sugli oggetti dove si vedono.
    La velocità dei cunei mobili non passa nella scena con «Ricomincia da qui» (lo schema non la
    prevede).
57. **Comandi della simulazione** nella barra superiore (§10.1): avvia/pausa, ricomincia, cursore
    del tempo, orologio con due decimali in secondi, velocità ×0,1–×4. Sul telefono vanno su una
    seconda riga; in modalità presentazione restano in un riquadro in alto. Spazio premuto e
    rilasciato avvia o mette in pausa, tenuto con un trascinamento sposta la vista; R ricomincia.
    La cronologia registra un fotogramma per frame (7200, cioè 120 s a 60 Hz) in forma compatta
    (`src/fisica/simulazione/registro.ts`); ripartire da un istante passato tronca il futuro. Se
    il motore non sta nei 10 ms per frame la simulazione rallenta invece di saltare passi.

58. **Velocità iniziale** nell'ispettore di ogni corpo libero (§7.4), come modulo e direzione
    (stessa convenzione degli angoli delle forze); è parte della scena, quindi del file.
59. **Scia** (§8.4): un punto per ogni fotogramma registrato, sbiadito verso il passato; con la
    stroboscopia, punti pieni ogni 0,1 s di tempo simulato. Pulsanti nella tavolozza.
60. **Pannello sotto la lavagna** con due schede (§8.4): barre dell'energia (una scala sola che
    durante una simulazione cresce soltanto; U_el solo con molle, W_F solo con forze) e grafico
    nel tempo con uPlot caricato alla prima apertura (fino a 5 grandezze, un asse per unità,
    linea dell'istante, clic per spostare il cursore, CSV con punto decimale). Le accelerazioni
    dei grafici vengono dal solutore esatto, mai da differenze finite.
61. **Parametri della scena** in una finestra dal menu: g con Terra 9,81 / Luna 1,62 / Marte 3,71 /
    assente 0, quota zero dell'energia potenziale, restituzione e (0–1), resistenza del mezzo
    (nessuna, lineare b, quadratica c). La restituzione si può cambiare per una coppia di oggetti
    nell'ispettore della coppia; la forza a gradini ha la spunta «Agisce solo per un intervallo»
    con «Da» e «A» (spostando «Da» la durata resta).

62. **Urti localizzati sulla geometria** (§7.4): dentro un passo i corpi seguono la parabola delle
    accelerazioni d'inizio passo, quindi l'istante del contatto è lo zero dello spessore lungo
    quella parabola (`src/fisica/simulazione/impatto.ts`), poi un solo passo fino a lì; la
    bisezione resta per gli altri eventi. Un vincolo che non c'era a inizio passo non agisce dentro
    il passo. Con 20 dischi che si urtano gli assemblaggi per passo scendono da 12 a 3,7.
63. **Fune tesa su un percorso curvo**: prima di cercare eventi, se lo stato previsto sembra
    cambiare, lo si riporta sui vincoli attivi a inizio passo (che l'assemblaggio di quella
    proiezione non scarta): l'errore dell'integratore (~h³) non è un allentamento; un allentamento
    vero si vede dal segno della tensione.
64. **Scia in cache**: la parte già tracciata resta su una tela fuori schermo e si aggiungono solo
    i segmenti nuovi; si ridisegna tutto quando cambiano vista, dimensioni, colori o registro, o
    quando il tempo torna indietro.
65. **Misure §17 della simulazione con la GPU** (`tests/e2e/prestazioni-simulazione.spec.ts`):
    il PC di sviluppo disegna con la GPU, Chromium headless altrimenti no. Scena: 20 dischi in una
    scatola che si urtano (`tests/bench/venti-dischi.ts`).
66. **Scala delle frecce fissa per default** (§8.2): la scala automatica va a gradini 1‑2‑5, e una freccia
    poteva allungarsi mentre la grandezza calava (piano inclinato: a 17,8° la legenda passa da
    2 a 1 m/s² per quadretto), e uno studente non legge il cambio di scala. Il lucchetto nella barra,
    acceso all'avvio, tiene le scale di forze e accelerazioni del primo disegno; una grandezza ancora
    tutta nulla si fissa al primo valore diverso da zero. La legenda dice «scala fissa». Cambiare un
    valore (angolo, massa) tiene la scala; aggiungere o togliere un corpo, aprire un'altra lavagna o
    spegnere il lucchetto la ricalcola. Non si salva nel file (stato dell'interfaccia).

## Domande aperte per l'insegnante

- **Resistenza del mezzo**: simbolo e colore della freccia. Provvisori: F_r con il colore
  dell'attrito (`src/lavagna/etichette.ts`, `src/lavagna/colori.ts`).
