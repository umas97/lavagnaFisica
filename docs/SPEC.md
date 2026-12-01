# Lavagna di Fisica — Specifica di implementazione

> **Destinatario:** agente di coding (Claude Code) che implementa il progetto.
> **Lingua del codice/commenti:** inglese. **Lingua della UI, dei messaggi e dei documenti
> (`docs/`, `STATO.md`):** italiano.
> Questo documento è la fonte di verità. Se una scelta implementativa lo contraddice, vince
> questo file; se è ambiguo su un dettaglio, **chiedi prima di inventare** (vedi §21).

---

## 1. Obiettivo

La Lavagna di Fisica è una **lavagna infinita** (pan e zoom senza limiti pratici) su cui si
costruiscono situazioni fisiche: si appoggiano corpi, superfici, funi, carrucole, molle, cariche e
campi, e l'app calcola e mostra **tutte le grandezze in gioco**: forze (con il diagramma di corpo
libero), accelerazioni, velocità, energie, quantità di moto, momenti, campi. La scena si può
studiare **da ferma**, come schema dell'esercizio con i valori istantanei, oppure **farla evolvere
nel tempo**, con grafici e la possibilità di tornare indietro.

È per un insegnante di fisica di liceo e per i suoi studenti:

- **in classe**, alla LIM o al proiettore, usata col touch o col mouse, con testi leggibili da
  lontano;
- **a casa**, dal browser (PC, Chromebook, tablet, telefono), aprendo una lavagna vuota o un
  esercizio preparato dall'insegnante tramite un link;
- come **app installata** (PWA) su qualunque sistema, anche senza rete.

Livello: **liceo completo**. Meccanica del punto materiale e del corpo rigido, gravitazione
universale, elettrostatica, campo magnetico e forza di Lorentz. Le scene tipiche hanno da 1 a 20
corpi e fino a 40 vincoli. La sandbox deve reggere fino a 200 oggetti, anche se lì la priorità
non è il caso tipico.

Il progetto è **un'unica base di codice web** (TypeScript). La stessa build serve come PWA
installabile, come app pubblicata su un Worker Cloudflare di prova (§13) e, quando sarà pronta,
come parte del sito dell'insegnante (§14). **Non esiste una seconda implementazione desktop.**

### Non-obiettivi (v1)

- Niente 3D: tutto è nel piano. Il campo B è sempre perpendicolare al piano (⊙ o ⊗).
- Niente fluidi, termodinamica, ottica, onde, circuiti elettrici, relatività. L'architettura
  dei campi (§7.6) deve però permettere di aggiungere altri ambiti in seguito.
- Niente sistemi di riferimento non inerziali né forze apparenti (sono un candidato per una v2).
- Niente derivazione simbolica delle formule. L'app mostra le equazioni con i numeri sostituiti
  (§8.4), non risolve in simboli.
- Niente server, account, classi, registro dei voti o raccolta delle risposte degli studenti.
- Niente collaborazione in tempo reale tra più dispositivi.
- Niente corpi deformabili, fili con massa o elasticità della fune: le funi sono ideali.
- Gli esercizi non sono adatti alle verifiche valutate: la soluzione viaggia dentro il file o il
  link e uno studente esperto la può leggere (§11.5).

## 2. Invarianti assoluti

### 2.1 Fisica esatta, o dichiarata non esatta

**Ogni numero mostrato è o esatto (entro l'arrotondamento in virgola mobile) o marcato come
approssimato o indeterminato. Mai un numero sbagliato presentato come giusto.**

- Le grandezze **istantanee** (forze di vincolo, attrito, accelerazioni, campi in un punto) sono
  la soluzione esatta delle equazioni del sistema nello stato corrente. In statica coincidono con
  la soluzione del libro entro una tolleranza relativa di 1e-9 (test §18).
- Le grandezze che dipendono dall'**evoluzione nel tempo** (posizione dopo 3 s, periodo misurato)
  sono frutto di un'integrazione numerica: hanno un errore dichiarato e limitato dai test (§18),
  e dove esiste la soluzione analitica di riferimento l'errore si mostra nel pannello «Precisione».
- Se il sistema è **iperstatico** (le forze di vincolo non sono univoche: per esempio una trave
  su tre appoggi), il solutore lo rileva, sceglie la soluzione di norma minima e **marca** quelle
  forze con «indeterminata» e una spiegazione. Non mostra il valore come se fosse unico.
- Se il solutore non converge o rileva un'incoerenza (vincoli incompatibili, residuo > 1e-6),
  la simulazione si ferma con un messaggio comprensibile e la scena resta modificabile.
- Valori più piccoli di 1e-12 volte la scala della grandezza si mostrano come 0, mai
  «−0,000» o «3,4·10⁻¹⁷ N».

La garanzia vive in un punto solo: il tipo `Soluzione` (§5.2) porta con sé un'**esattezza** per
ogni grandezza (`esatta` | `integrata` | `indeterminata` | `non_valida`), e il formattatore dei
numeri la rispetta sempre.

### 2.2 Nessun dato esce dal dispositivo

- Nessuna richiesta di rete verso domini diversi da quello che serve l'app. Nessuna telemetria,
  analytics, font o librerie da CDN. Tutto, KaTeX e i suoi font compresi, è nel bundle.
- Lavagne ed esercizi stanno nel dispositivo (IndexedDB) o in file scelti dall'utente. Un link
  di condivisione contiene la scena nell'indirizzo stesso (§12.4) e non passa da nessun server.

### 2.3 Il lavoro non si perde

- Salvataggio automatico in IndexedDB a ogni modifica, con un ritardo di al massimo 1 s. Dopo un
  crash o una chiusura si riapre l'ultima lavagna com'era.
- L'aggiornamento della PWA non ricarica mai la pagina da solo: lo propone, e prima di applicarlo
  salva.
- Aprire un link o un file non sovrascrive mai la lavagna corrente: ne crea una nuova.

## 3. Vincoli di ambiente

### 3.1 Macchina di sviluppo (verificata il 2026-12-01)

| Voce | Valore |
|---|---|
| OS | Ubuntu 26.04.1 LTS (kernel 7.0), Wayland / GNOME |
| CPU | Intel Core i5-13500H, 16 thread |
| RAM | 15,3 GB |
| GPU | Intel Iris Xe (integrata) |
| Node / npm | v24.21.0 / 11.19.0 |
| Browser | Google Chrome, Firefox |

### 3.2 Dispositivi di destinazione

| Dispositivo | Requisiti |
|---|---|
| LIM / proiettore | 1920×1080 (anche 1280×800), touch a un dito o a più dita, colori sbiaditi dal proiettore |
| PC degli studenti | Chrome/Edge/Firefox/Safari recenti, anche Chromebook economici (Celeron, 4 GB) |
| Tablet | iPad (Safari ≥ 16.4) e Android, touch, rotazione dello schermo |
| Telefono | da 360×640 CSS px in su, verticale e orizzontale |

**Browser supportati:** quelli con ES2022, Pointer Events, `CompressionStream` e Service Worker,
cioè Chrome/Edge ≥ 103, Firefox ≥ 113, Safari ≥ 16.4. Sotto queste versioni la pagina mostra un
avviso chiaro, mai una pagina bianca.

**Conseguenze vincolanti:**

- Rendering con **Canvas 2D**, non WebGL: basta per qualche centinaio di oggetti vettoriali, è
  identico su tutti i browser e funziona anche sui Chromebook più deboli.
- **Pointer Events** ovunque: mouse, penna e dita usano lo stesso codice. Nessuna funzione è
  raggiungibile solo col tasto destro, col passaggio del mouse o con la tastiera.
- File System Access API solo dove esiste (Chrome/Edge desktop), con un'alternativa
  (scaricamento e `<input type=file>`) per Firefox, Safari e i dispositivi mobili.

## 4. Stack tecnologico (vincolante)

Lo scaffold Python delle altre app desktop dell'insegnante **non si usa**: questa è una PWA pura,
senza backend. La Fase 0 (§19) prepara a mano l'impalcatura descritta qui.

### Applicazione

- **TypeScript** in modalità `strict`, moduli ES, **Vite** per sviluppo e build.
- **React** (versione stabile corrente alla Fase 0) per i pannelli dell'interfaccia. **La
  lavagna non è fatta di componenti React**: è un canvas disegnato da un renderer nostro (§9),
  che React ospita in un solo componente.
- **Zustand** per lo stato dell'interfaccia e **Immer** (con le patch) per il documento e la
  cronologia annulla/ripeti.
- **KaTeX** per le formule (nei pannelli, nelle etichette in sovrimpressione e nei testi degli
  esercizi), con i font serviti in locale.
- **uPlot** per i grafici nel tempo: veloce, piccolo e adatto a dati in streaming.
- **Libreria di collisione**: da scegliere nella Fase 2 con uno studio documentato (§7.7).
- **PWA**: `vite-plugin-pwa` (Workbox) per il manifest e il service worker con la precache.
- CSS: CSS moderno con custom properties (token di colore per i temi chiaro e scuro), CSS
  Modules per i componenti. Niente Tailwind: l'aspetto deve potersi allineare ai token del sito.

### Qualità

- **Vitest** per i test unitari (fisica, documento, formattazione), **Playwright** per i test
  end-to-end (Chromium, Firefox, WebKit) come nel sito.
- **ESLint** (typescript-eslint) e **Prettier**. Una regola ESLint (`no-restricted-globals` /
  `no-restricted-imports`) vieta DOM, `window`, React e `Math.random` dentro `src/fisica/`.
- `npm run check` (tsc), `npm run lint`, `npm test`, `npm run build`, `npm run e2e` devono
  passare prima di dichiarare chiusa una fase.

### Dipendenze

- Ogni dipendenza runtime va motivata nel README (scopo, peso gzip, licenza compatibile con la
  GPL-3.0). **Non aggiungerne senza chiedere** (§21).
- Nessuna dipendenza da CDN: tutto passa dal bundle.

### Decisioni prese (non riaprirle)

1. **Solo web, una base di codice.** Il PC usa la PWA installata. Niente involucro Python, Tauri
   o Electron. Motivo: massima compatibilità (Linux, Windows, Mac, Chromebook, tablet) e nessun
   codice da scrivere due volte.
2. **Motore ibrido.** Geometria e rilevamento delle collisioni vengono da una libreria
   collaudata. Dinamica, forze di vincolo, attrito e urti li calcola un **solutore nostro** che
   risolve le equazioni del sistema, perché i motori a impulsi (Rapier, Box2D, Matter) danno
   forze di contatto approssimate e oscillanti, inadatte alla didattica. **Non si usano due
   motori** (uno per la sandbox e uno per gli esercizi): la stessa scena deve dare sempre gli
   stessi numeri.
3. **Lavagna su Canvas 2D, pannelli in React.**
4. **Pubblicazione di prova su un Worker Cloudflare separato**, non collegato al sito e non
   indicizzato (§13). Il sito non deve poter raggiungere l'app finché l'insegnante non la dichiara
   pronta.
5. **Ambiti della v1:** meccanica (punto e corpo rigido), gravitazione universale, elettrostatica,
   campo magnetico con la forza di Lorentz.
6. **Convenzioni a schermo** (modificabili nelle Impostazioni): g = 9,81 m/s², virgola decimale,
   unità SI con prefissi automatici, colori fissi per tipo di forza, notazione con i pedici (§8.2).
7. **Licenza GPL-3.0-or-later**, la stessa del sito.

## 5. Architettura

### 5.1 Cartelle

```
lavagnaFisica/
├── docs/SPEC.md              questo file
├── STATO.md                  diario di sviluppo (stato delle fasi, numeri misurati)
├── index.html                app completa
├── incorpora.html            punto d'ingresso per l'iframe negli esercizi del sito (§14.2)
├── public/                   icone PWA, robots.txt, _headers
├── esempi/                   scene di esempio (.lavagna) incluse nel bundle e usate nei test e2e
├── src/
│   ├── fisica/               ⚠ puro: niente DOM, niente React, niente Math.random
│   │   ├── modello/          tipi della scena: corpi, superfici, collegamenti, campi (§6)
│   │   ├── sistema/          traduzione Scena → sistema di equazioni (gradi di libertà, jacobiani)
│   │   ├── solutore/         solutore lineare e di complementarità, attrito, iperstaticità (§7.2–7.3)
│   │   ├── integratore/      passo nel tempo, eventi, stabilizzazione dei vincoli (§7.4)
│   │   ├── urti/             rilevamento del tempo d'impatto e impulsi (§7.5)
│   │   ├── campi/            gravità uniforme e universale, Coulomb, E e B uniformi (§7.6)
│   │   ├── collisioni/       adattatore verso la libreria scelta (§7.7)
│   │   └── grandezze/        grandezze derivate: energie, lavoro, momenti, quantità di moto (§8.1)
│   ├── documento/            formato del file, versioni dello schema, migrazioni, link (§12)
│   ├── stato/                store, cronologia annulla/ripeti, sessione di simulazione
│   ├── lavagna/              renderer canvas, camera, griglia, hit-test, gesti, strumenti (§9)
│   ├── ui/                   componenti React: barre, ispettore, grafici, esercizi, impostazioni
│   ├── esercizi/             permessi, valori nascosti, verifica delle risposte (§11)
│   ├── formato/              numeri, unità, prefissi, lettura dei valori digitati (§8.3)
│   ├── i18n/it.ts            tutte le stringhe visibili
│   ├── pwa/                  registrazione del SW, banner di aggiornamento, file handler
│   └── incorpora/            avvio in modalità incorporata e protocollo postMessage (§14.2)
├── tests/unit/               Vitest (la fisica soprattutto)
├── tests/e2e/                Playwright
└── wrangler.jsonc            Worker di prova, solo file statici (§13)
```

### 5.2 Principio architetturale non negoziabile

Due tipi tengono insieme tutto il programma:

- **`Scena`**: il documento serializzabile, cioè ciò che c'è sulla lavagna e i suoi parametri.
  È l'unica cosa che si salva, si condivide e si annulla.
- **`Soluzione`**: ciò che il motore calcola da una `Scena` in un istante. Per ogni corpo
  contiene le forze (tipo, origine, punto di applicazione, vettore, esattezza), l'accelerazione
  lineare e angolare, e poi le grandezze derivate, gli avvisi (iperstatico, fune allentata, non
  convergenza) e il residuo del solutore.

Il flusso è sempre: **`Scena` (+ stato dinamico) → `risolvi()` → `Soluzione` → renderer e
pannelli**. Renderer e UI **non calcolano mai fisica**: leggono la `Soluzione`. Il valore atteso
di un esercizio si calcola dalla stessa `Soluzione` (§11.3). `src/fisica/` non dipende da
nient'altro del progetto: si testa in Node e si può spostare in un Web Worker senza modifiche.

Il motore è **deterministico**: stessa scena e stessi passi danno stati identici bit per bit. Il
passo di integrazione non dipende dal frame rate.

## 6. Modello della scena

Unità interne **SI**, angoli interni in **radianti** (nell'interfaccia in gradi). Coordinate del
mondo in metri con l'asse y **verso l'alto**: la camera fa la conversione verso lo schermo.
Ogni oggetto ha un `id` stabile, un nome visibile modificabile (A, B, C… assegnati in ordine) e i
permessi d'esercizio (§11.1).

### 6.1 Corpi

| Tipo | Parametri | Note |
|---|---|---|
| **Punto materiale** | massa, carica (opz.), raggio solo grafico | Nessuna rotazione |
| **Blocco** | massa, larghezza, altezza, carica (opz.) | Rettangolo. «Rotazione bloccata» attiva di default fino alla Fase 4 (si comporta da punto materiale esteso, come negli esercizi del biennio) |
| **Disco / anello / sfera** | massa, raggio, distribuzione (piena, anello, sfera piena, sfera cava) | Momento d'inerzia dalla distribuzione |
| **Asta** | massa, lunghezza | Sottile, I = mL²/12 rispetto al centro |
| **Poligono convesso** | massa, vertici | Baricentro e I calcolati dalla geometria con densità uniforme |

Per ogni corpo: posizione del baricentro, angolo, velocità, velocità angolare, **fisso** sì/no,
**rotazione bloccata** sì/no. I e baricentro sono calcolati, con un'opzione «momento d'inerzia
manuale» per gli esercizi che lo danno come dato.

### 6.2 Superfici

Suolo (orizzontale e infinito), **piano inclinato** (angolo, lunghezza, verso, posizione: si
disegna come un triangolo pieno), parete, segmento di superficie libero e guida circolare (per
il giro della morte e la semisfera). Ognuna ha un **materiale** con μs e μk. I coefficienti di una
coppia corpo–superficie si possono impostare a mano, altrimenti valgono quelli della superficie.
La spunta «liscia» li azzera.

Un piano inclinato può essere **mobile**: un cuneo con massa, che scivola sul suolo. Solo il cuneo mobile ha la massa e una lettera come i corpi, usata nei pedici (`STATO.md` decisioni 38, 42).

### 6.3 Collegamenti e vincoli

| Tipo | Parametri | Comportamento |
|---|---|---|
| **Fune ideale** | estremi, percorso (sequenza di carrucole) | Inestensibile, senza massa, **unilaterale**: se si allenta, T = 0 e lo segnala |
| **Carrucola** | raggio, fissa / mobile (agganciata a un corpo), ideale (fino alla Fase 3) o con massa e I (Fase 4) | La fune passa tangente. Il percorso è stabilito alla creazione e non cambia durante la simulazione |
| **Molla ideale** | k, lunghezza a riposo, estremi | Legge di Hooke, senza massa, lavora anche in compressione |
| **Asta rigida senza massa** | estremi | Distanza fissa, bilaterale (pendolo rigido) |
| **Perno / cerniera** (Fase 4) | punto del corpo, punto del mondo o di un altro corpo | Reazione vincolare con due componenti |
| **Guida** | retta o circonferenza | Vincola un punto (pendolo, anellino su un filo) |

### 6.4 Forze applicate

Forza esterna su un corpo: modulo, direzione (angolo o «parallela al piano»), punto di
applicazione (baricentro di default, o un punto del corpo dalla Fase 4). Coppia applicata (Fase 4).
Resistenza del mezzo lineare (−b·v) o quadratica (−c·|v|·v), facoltativa per ogni scena.

### 6.5 Campi e interazioni

- **Gravità uniforme**: attiva di default, g modificabile (presets Terra, Luna, Marte, assente).
- **Gravitazione universale** tra i corpi su cui è attiva, con G modificabile.
- **Coulomb** tra i corpi carichi, con k modificabile (vuoto di default).
- **Campo E uniforme** in una regione rettangolare o in tutto il piano (modulo, direzione).
- **Campo B uniforme** perpendicolare al piano, in una regione (modulo, verso ⊙/⊗).

Tutti i campi sono **forze come le altre** per il solutore: un pendolo carico in un campo E, o un
blocco carico su un piano, funziona senza codice dedicato.

### 6.6 Elementi non fisici

Testo (con KaTeX), freccia libera, penna a mano libera (livello di annotazione, utile alla LIM),
righello e quota, goniometro, **sistema di assi** (origine e rotazione: per esempio gli assi
inclinati lungo il piano, usati per scomporre le forze). Questi elementi non entrano mai nel
solutore.

### 6.7 Parametri della scena

Scala tipica (laboratorio, Terra–Luna, Sistema solare: decide griglia, unità mostrate, dt e
velocità di riproduzione di partenza), quota zero dell'energia potenziale gravitazionale,
sistema di assi attivo e impostazioni di visualizzazione (§8).

## 7. Motore fisico

### 7.1 Gradi di libertà

Ogni corpo libero ha (x, y, θ), con θ assente se la rotazione è bloccata. I corpi fissi non hanno
gradi di libertà. Il sistema raccoglie: la matrice di massa M (diagonale a blocchi), le forze
attive F (peso, molle, campi, forze applicate, resistenza del mezzo, attrito dinamico), i vincoli
bilaterali (aste, perni, guide, funi tese) e unilaterali (contatti, funi che possono allentarsi)
con i loro jacobiani J e i termini J̇q̇.

### 7.2 Problema istantaneo

A ogni istante si risolve

  M q̈ = F + Jᵀ λ,   J q̈ = −J̇ q̇   (vincoli bilaterali)

con le condizioni di complementarità per i vincoli unilaterali (λₙ ≥ 0, aₙ ≥ 0, λₙ·aₙ = 0) e per
l'attrito di Coulomb:

- **contatto che scivola** (|vₜ| > ε_v): f = −μk N sgn(vₜ), noto in funzione di N;
- **contatto fermo** (|vₜ| ≤ ε_v): f è un'incognita con aₜ = 0 se |f| ≤ μs N; altrimenti il
  contatto passa allo scivolamento nel verso che la soluzione indica.

I sistemi sono piccoli: la soluzione esatta si ottiene con un metodo diretto (fattorizzazione
densa, sistemi fino a ~100 incognite) e, per la complementarità, con la **ricerca dell'insieme
attivo** o l'algoritmo di **Lemke**. Non si usano iterazioni con un numero fisso di passi (Gauss-Seidel
proiettato), perché danno valori approssimati. ε_v è relativo alla scala della scena (default
1e-6 m/s per la scala di laboratorio).

Il risultato si verifica sempre: residuo ‖M q̈ − F − Jᵀλ‖ < 1e-9 (relativo), altrimenti
`non_valida` (§2.1).

### 7.3 Iperstaticità

Se J (ristretto ai vincoli attivi) non ha rango pieno, le forze di vincolo non sono univoche.
Il solutore lo rileva (decomposizione QR con pivoting, o SVD su sistemi piccoli), calcola la
soluzione di norma minima e marca come `indeterminata` le componenti di λ che non sono
determinate. Le accelerazioni invece restano esatte. Nell'interfaccia si legge: «Sistema
iperstatico: queste reazioni non si possono determinare con le sole equazioni della dinamica».

### 7.4 Evoluzione nel tempo

- **Passo fisso** dt (default 1 ms in scala di laboratorio, scalato con la scala della scena),
  indipendente dal frame rate; più passi per frame secondo la velocità di riproduzione (×0,1 …
  ×10⁷ per le orbite).
- Integratore: **esatto per le forze costanti** (con accelerazione costante la parabola deve
  coincidere con quella analitica entro 1e-9 relativo) e **simplettico** per le forze conservative
  (Velocity Verlet o equivalente). Per le cariche in B si usa il metodo di **Boris**. Dopo ogni
  passo i vincoli si proiettano in posizione e in velocità: la deriva dei vincoli resta sotto
  1e-9 m. La scelta precisa dell'integratore spetta all'agente, purché passi i test di §18.
- **Eventi**: distacco da una superficie, allentamento di una fune, passaggio fermo↔scivola, urto.
  L'istante dell'evento si localizza per bisezione (precisione 1e-9 s relativa) e il passo si
  spezza lì.
- **Cronologia**: lo stato si registra ad ogni frame in un buffer circolare (almeno 120 s a 60 Hz)
  per tornare indietro con il cursore del tempo. Ripartire da un istante passato tronca il futuro.
- **Stato iniziale ≠ stato corrente**: «Ricomincia» torna sempre alla scena come costruita.
  Modificare la scena durante la simulazione mette in pausa e chiede se ricominciare da lì.

### 7.5 Urti

Un contatto è un **urto** se la velocità relativa normale di avvicinamento supera una soglia
(default 1e-3 m/s, scalata), altrimenti è un **contatto di appoggio** gestito da §7.2. Gli urti si
risolvono con gli impulsi e il **coefficiente di restituzione** e (0 = completamente anelastico,
1 = elastico; si imposta per la scena o per una coppia di corpi). Negli urti tra corpi rigidi con
attrito si usa l'impulso tangenziale limitato da μ. Requisiti: la quantità di moto totale si
conserva entro 1e-12 relativo e, con e = 1 senza attrito, anche l'energia cinetica. Gli urti
simultanei di più corpi (la culla di Newton) si risolvono in sequenza deterministica.

### 7.6 Campi

Ogni campo è un modulo con la stessa interfaccia: `forza(corpo, stato)` per il solutore e
`campo(punto)` / `potenziale(punto)` per la visualizzazione. Così in futuro si possono aggiungere
altri ambiti senza toccare il solutore. Gravitazione e Coulomb sono somme sulle coppie (O(n²): va
bene fino a 200 corpi). Per evitare forze infinite, quando due corpi si sovrappongono la
distanza usata è limitata dalla somma dei raggi, oppure si produce un urto (scelta per la scena).

### 7.7 Collisioni (libreria + adattatore)

All'inizio della Fase 2 l'agente fa uno **studio** documentato in `docs/collisioni.md` sui
candidati: le funzioni di collisione di Planck.js, `detect-collisions`, SAT.js, ed eventualmente
altri. Criteri:

1. restituisce il **manifold di contatto** (normale, profondità, fino a 2 punti) per poligono–poligono, cerchio–poligono e cerchio–cerchio, contro segmenti e archi;
2. ESM tree-shakable, ≤ 30 KB gzip per la parte usata;
3. licenza compatibile con la GPL-3.0, mantenuta;
4. permette di calcolare il tempo d'impatto (TOI) o almeno un'interrogazione di distanza.

Lo studio si conclude con una raccomandazione, e **si chiede conferma prima di adottarla**. Se
nessun candidato soddisfa i criteri, l'alternativa è un'implementazione nostra (SAT + clipping
alla Box2D, circa 300 righe), anche questa da confermare. In ogni caso la libreria resta dietro
`src/fisica/collisioni/`: il resto del motore non la importa mai direttamente.

## 8. Grandezze e visualizzazione

### 8.1 Grandezze disponibili

- **Per corpo**: posizione, spostamento, velocità, accelerazione (vettori e componenti sugli assi
  attivi), ogni singola forza e la risultante, quantità di moto, energia cinetica (traslazionale e
  rotazionale), velocità e accelerazione angolare, momento angolare, momento delle forze rispetto
  a un polo scelto, lavoro di ogni forza dall'inizio, potenza.
- **Per il sistema**: energia cinetica, potenziale (gravitazionale uniforme dalla quota zero
  scelta, elastica, gravitazionale universale, elettrica), meccanica totale, energia dissipata
  dall'attrito e dagli urti anelastici, quantità di moto totale, centro di massa, momento angolare
  totale.
- **Per i campi**: vettori del campo su una griglia, linee di campo, equipotenziali (con passo
  regolabile), valore del campo e del potenziale nel punto sotto il cursore (o sotto il dito).

### 8.2 Forze: colori e notazione (default)

| Forza | Simbolo | Colore (token) |
|---|---|---|
| Peso | P (o F_g, a scelta) | `--forza-peso` |
| Normale | N | `--forza-normale` |
| Tensione | T | `--forza-tensione` |
| Attrito statico / dinamico | f_s / f_d | `--forza-attrito` |
| Elastica | F_el | `--forza-elastica` |
| Applicata | F | `--forza-applicata` |
| Gravitazionale universale | F_G | `--forza-gravitazionale` |
| Elettrica | F_E | `--forza-elettrica` |
| Magnetica (Lorentz) | F_L | `--forza-magnetica` |
| Reazione vincolare (perno) | R | `--forza-reazione` |
| Risultante | ΣF | `--forza-risultante` (tratto doppio) |

I pedici distinguono i corpi quando serve (T₁₂, N_AB). I colori devono essere distinguibili anche
per chi ha una discromatopsia e su un proiettore. Per questo ogni forza ha sempre anche
l'**etichetta**, e attrito e risultante hanno un tratto diverso (tratteggiato, doppio). I
colori dei due temi vanno approvati dall'insegnante a fine Fase 2 (§22).

Le frecce sono **in scala**: una scala per ogni tipo di grandezza (N, m/s, m/s²), automatica di
default e fissabile a mano, con la legenda «1 quadretto = 10 N» sempre visibile quando ci sono
frecce. Le componenti lungo gli assi attivi si possono mostrare tratteggiate.

### 8.3 Numeri e unità

- Formato italiano: virgola decimale, separatore delle migliaia sottile, **3 cifre significative**
  di default (da 2 a 6 nelle Impostazioni), notazione scientifica con ·10ⁿ sotto 1e-3 e sopra
  1e6 quando non c'è un prefisso adatto.
- **Prefissi SI automatici** (µ, m, k, M, G…) dove l'uso è comune: 0,0032 N → 3,2 mN. Per le
  masse si usano g e kg, non «mkg». Per i tempi lunghi s, min, h, giorni.
- **Inserimento**: i campi accettano un numero con l'unità e il prefisso («200 g», «1,5 kN»,
  «30°», «1,2e3 N», «3,0·10^8 m/s») e lo convertono. Se l'unità non è compatibile («5 N» nel
  campo della massa) mostrano un errore nel campo, mai un valore sbagliato in silenzio.

### 8.4 Pannelli di lettura

- **Ispettore** del corpo selezionato: parametri modificabili in alto, poi le grandezze calcolate
  con l'unità e l'esattezza (§2.1).
- **Diagramma di corpo libero**: il corpo isolato, con tutte le forze applicate al baricentro (o
  nel punto vero, dalla Fase 4), le componenti sugli assi scelti e la risultante.
- **Equazioni del corpo**: la seconda legge per componenti con i numeri sostituiti, scritta in KaTeX.
  Esempio: ΣF_x = P sin θ − f_d = m a_x → 19,6 N · sin 30° − 4,24 N = 2,00 kg · a_x →
  a_x = 2,78 m/s². Si costruisce dalla `Soluzione` (i termini sono le forze, non un'algebra simbolica).
- **Stato del sistema**: «in equilibrio» o «non in equilibrio: a_A = …», avvisi (fune allentata,
  iperstatico, distacco).
- **Grafici** nel tempo (uPlot): qualunque grandezza scalare o componente, più serie insieme,
  anche y(x) per la traiettoria. Esportazione in CSV. Il cursore del grafico è legato al cursore
  del tempo.
- **Barre dell'energia**: K, U (per tipo), energia dissipata e totale, aggiornate durante la
  simulazione.
- **Scia** della traiettoria sulla lavagna, con i punti a intervalli regolari («stroboscopia»)
  facoltativi.

## 9. Lavagna e interazione

### 9.1 Camera e griglia

- Pan e zoom continui. Lo zoom va da 1e-4 m a 1e13 m per larghezza dello schermo, quindi
  dalla goccia al Sistema solare (le coordinate sono in doppia precisione: niente perdita di
  dettaglio a quelle scale).
- Griglia adattiva a passi 1-2-5 con barra di scala; la si può nascondere. «Inquadra tutto» e
  «Torna all'origine» sono a un tocco.
- Il rendering avviene solo quando qualcosa cambia (o a ogni frame durante la simulazione). Il
  canvas è nitido sugli schermi ad alta densità (devicePixelRatio).

### 9.2 Strumenti

Selezione/sposta (default), mano (pan), tavolozza degli oggetti (§6), collegamento (si trascina
una fune o una molla da un corpo all'altro passando per le carrucole), forza applicata, penna,
testo, righello, goniometro, assi.

### 9.3 Manipolazione

- Si trascina per spostare, una maniglia serve a ruotare e altre maniglie a ridimensionare. I
  valori numerici si correggono nell'ispettore.
- **Aggancio**: alla griglia, agli angoli (5°/15°), e soprattutto **alle superfici**. Un blocco
  lasciato vicino a un piano inclinato vi si appoggia allineato; una fune si aggancia al bordo di
  una carrucola. Durante il trascinamento compaiono le guide di aggancio; Alt (o un pulsante a
  schermo) le disattiva.
- Selezione multipla (rettangolo, Maiusc+clic, oppure il pulsante «seleziona più» sul touch),
  copia/incolla, duplica, elimina, allinea.
- **Annulla/ripeti** con almeno 200 passi; un trascinamento conta come un passo solo.
- Menu contestuale con clic destro o pressione lunga: le stesse azioni sono anche nell'ispettore.

### 9.4 Gesti e tastiera

- Mouse: rotellina = zoom sul cursore, trascinamento con il tasto centrale o con Spazio = pan.
- Touch: un dito sullo sfondo = pan (con lo strumento selezione: rettangolo dopo una pressione
  lunga), due dita = pan + zoom, un dito su un oggetto = sposta. Il browser non deve
  zoomare la pagina intera (`touch-action: none` sul canvas).
- Penna attiva (LIM, tablet): con lo strumento penna disegna, il dito fa pan.
- Scorciatoie: V selezione, H mano, P penna, T testo, Spazio avvia/pausa, R ricomincia,
  Ctrl+Z/Ctrl+Maiusc+Z, Canc, Ctrl+D, F inquadra tutto, ? elenco delle scorciatoie.
- Bersagli toccabili ≥ 44 CSS px; la zona utile per prendere un oggetto è almeno 12 px anche
  quando l'oggetto è piccolo sullo schermo.

## 10. Interfaccia

### 10.1 Schermate

- **Lavagna** (principale): barra degli strumenti (a sinistra su desktop, in basso su telefono),
  barra superiore (nome della lavagna, annulla/ripeti, avvia/pausa/ricomincia, cursore del tempo,
  velocità, menu), ispettore a destra (foglio che sale dal basso su telefono), pannelli
  agganciabili per grafici, energia e diagramma di corpo libero.
- **Le mie lavagne**: elenco delle lavagne salvate nel dispositivo, con anteprima, data, cerca,
  duplica, elimina (con conferma), importa da file.
- **Esempi**: almeno 15 scene pronte, una per ogni caso del §18.1, divise per argomento.
- **Impostazioni**: tema (automatico/chiaro/scuro), scala dell'interfaccia (100–200 %),
  cifre significative, g, notazione del peso, colori delle forze (ripristinabili), lingua (solo
  italiano nella v1; le stringhe stanno comunque in `i18n/`).
- **Modalità presentazione** (LIM): pannelli ridotti, interfaccia al 150 %, testi e frecce più
  spessi, attivabile con un tasto. Si esce con un pulsante sempre visibile.

### 10.2 Requisiti dell'app

- Tutta la navigazione resta dentro l'app: ogni schermata ha un percorso di ritorno visibile;
  nessuna funzione è raggiungibile solo digitando un URL.
- Un errore fatale di React non lascia una pagina bianca: mostra un messaggio, «Ricarica» e
  «Scarica la lavagna corrente» (dall'ultimo salvataggio automatico).
- Utilizzabile da 360×640 a 4K. Su telefono in verticale la lavagna occupa almeno il 60 % dello
  schermo.
- Nessuna stringa visibile nei componenti: tutte stanno in `src/i18n/it.ts`, usate con `t('chiave')`.

## 11. Esercizi

Un esercizio è una `Scena` con una sezione `esercizio`. Lo stesso file si apre in **modalità
autore** (l'insegnante) o in **modalità studente**. La modalità studente è quella predefinita
quando si apre un link o un file di esercizio. L'insegnante passa alla modalità autore con un
comando esplicito: niente password, perché la soluzione non è comunque segreta (§11.5).

### 11.1 Permessi per oggetto

Per ogni oggetto: **bloccato** (non si sposta né si modifica), **parametri bloccati** (si sposta ma
non cambia massa, angolo ecc.), **nascosto in modalità studente** (per gli elementi di aiuto).
Per ogni grandezza: **valore nascosto**, mostrato come «?» nell'ispettore, sulle frecce e nei
grafici. Si può nascondere anche la freccia intera.

### 11.2 Testo e domande

- Testo dell'esercizio in Markdown con KaTeX, mostrato in un pannello.
- Una o più **domande**. Ognuna punta a una grandezza della `Soluzione` (per esempio «modulo
  della tensione della fune 1», «a_x del corpo B», «quota massima di A») e ha unità attesa,
  tolleranza relativa (default 2 %), suggerimenti progressivi (0–5) e soluzione commentata
  facoltativa.
- Le domande sui valori nel tempo (per esempio la quota massima, o il tempo per arrivare in fondo)
  si basano su un evento della simulazione, non su un istante fissato a mano.
- Lo studente scrive il valore con l'unità (§8.3). Il controllo dice «corretto», «sbagliato» o
  «unità non compatibile» e, se l'autore lo prevede, mostra il suggerimento successivo dopo ogni
  errore. Dopo una risposta corretta (o dopo N tentativi, se previsto) il valore nascosto si
  sblocca.
- **Simulazione bloccata finché non si risponde**: opzione per ogni esercizio (prima si prevede,
  poi si verifica).

### 11.3 Valore atteso

Il valore atteso **si calcola dalla scena** con il solutore, non si scrive a mano: così coincide
sempre con ciò che mostra la lavagna. L'autore può comunque fissarlo a mano (per esempio se
l'esercizio arrotonda g a 10), con un avviso se differisce da quello calcolato di più della
tolleranza.

### 11.4 Condivisione

Link (§12.4), file `.lavagna`, oppure incorporato in una pagina del sito (§14.2).

### 11.5 Limite dichiarato

La verifica avviene tutta nel browser, quindi chi sa leggere il file trova la soluzione. Va
detto chiaramente nella guida per l'insegnante: gli esercizi servono per allenarsi, non per le
verifiche.

## 12. Documenti, salvataggio e link

### 12.1 Formato

- File `.lavagna` = JSON UTF-8 (MIME `application/vnd.lavagna-fisica+json`), con `formato:
  "lavagna-fisica"`, `versione` dello schema (intero), metadati (titolo, autore facoltativo, data
  di creazione e di modifica), `scena`, `esercizio` facoltativo e `vista` (camera, pannelli aperti).
- Lo schema è definito una volta sola (TypeScript + validazione runtime, per esempio con un
  validatore leggero o scritto a mano: da decidere, §22) e **ogni cambio di schema ha una
  migrazione** testata. Un file di una versione futura si apre in sola lettura, con un avviso.
- Un file non valido si rifiuta con un messaggio che dice cosa non va, mai con un crash.

### 12.2 Salvataggio locale

IndexedDB: tutte le lavagne, il salvataggio automatico (§2.3) e un'anteprima PNG piccola per
l'elenco. All'avvio si chiede `navigator.storage.persist()`, così il browser non svuota i dati da
solo.

### 12.3 File

Apri, Salva e Salva con nome: con la File System Access API dove c'è (il file resta collegato e
«Salva» lo sovrascrive), altrimenti scaricando il file e aprendolo con `<input type=file>`. La PWA
installata su desktop Chrome registra `file_handlers` per `.lavagna`, così il doppio clic sul
file lo apre nell'app. Esportazione: **PNG** della vista (o di tutta la scena) ad alta
risoluzione, **SVG** della scena, **CSV** dei dati dei grafici.

### 12.4 Link

`https://<host>/<base>/#s=<dati>`, dove `<dati>` è il JSON compresso con `CompressionStream
("deflate-raw")` e codificato in base64url. La scena sta nel frammento (`#`) dell'indirizzo, quindi
non arriva mai al server. Requisito: una scena di 20 oggetti con un esercizio sta sotto i 2000
caratteri. Oltre gli 8000 caratteri l'app avvisa che il link potrebbe non funzionare ovunque e
propone il file. Un link si apre sempre in una **nuova** lavagna (§2.3).

## 13. PWA e Worker di prova

### 13.1 PWA

- Manifest: nome «Lavagna di Fisica», nome breve «Lavagna», `display: standalone`, icone
  192/512 e maskable, colori del tema, `file_handlers`, `scope` e `start_url` relativi alla base.
- Service worker (Workbox): precache di tutto il bundle (l'app funziona **interamente offline**
  dopo la prima visita), nessuna cache per gli altri domini (non ci sono). Gli esempi sono nel
  bundle.
- Aggiornamento: banner «È disponibile una nuova versione — Aggiorna» (§2.3). La versione e la
  data della build si vedono in Impostazioni → Informazioni.
- **Percorso base configurabile** alla build (`BASE=/` per il Worker di prova, per esempio
  `BASE=/laboratorio/lavagna/` per il sito): nessun percorso assoluto scritto a mano nel codice.

### 13.2 Worker di prova

- Un Worker Cloudflare di soli file statici (`wrangler.jsonc` con `assets`, niente `main`), di
  nome `lavagna-fisica` (indirizzo `lavagna-fisica.<account>.workers.dev`).
- **Non indicizzato**: `X-Robots-Tag: noindex, nofollow` in `public/_headers`, `robots.txt` con
  `Disallow: /`. Nessun link dal sito.
- Header di sicurezza in `_headers`: CSP stretta (`default-src 'self'`, più ciò che serve a
  KaTeX e ai worker), `Referrer-Policy: no-referrer`, `Permissions-Policy` minima.
- **Repository:** `https://github.com/umas97/lavagnaFisica` (pubblico). Il Worker è collegato
  al repository con **Workers Builds**, come il sito: a ogni push sul branch principale
  Cloudflare esegue `npm ci && npm run build` e pubblica `dist/`. I push sugli altri branch
  producono le anteprime (`previews` in `wrangler.jsonc`). Quindi **un push è una
  pubblicazione**: l'agente non fa commit né push di sua iniziativa, ma solo su richiesta
  esplicita dell'insegnante.
- Il repository è pubblico: nessun segreto, token o dato degli studenti nel codice, negli esempi
  o nella cronologia di git. `.gitignore` esclude `dist/`, `node_modules/`, `test-results/` e
  `tests/fixtures/privati/`.
- Il comando di build di Workers Builds deve coincidere con `npm run build` in locale, e deve
  fallire se falliscono tipi o lint (`npm run build` lancia prima `check`), così un errore non
  arriva online.

## 14. Integrazione nel sito (Fase 7)

Il sito (`~/Documenti/progetti/mioSito`) è Astro statico su Cloudflare Workers, ha un suo service
worker con scope `/`, non carica risorse da altri domini e **non cambia mai gli URL già
pubblicati**. Va letto il suo `CLAUDE.md` prima di toccarlo. Il lavoro su mioSito si fa solo
nella Fase 7, su richiesta.

### 14.1 App completa

- La build con la base del sito viene copiata in `mioSito/public/<base>/` da uno script
  (`npm run esporta-sito -- ../mioSito`), che sostituisce solo quella cartella.
- La lavagna conserva il suo service worker e il suo manifest con scope `<base>`: lo scope più
  specifico prevale, quindi resta installabile come app a sé. Nel service worker del sito
  `<base>` va aggiunto agli esclusi (`ESCLUSI` in `src/pwa/sw.js`), perché i due non si
  contendano le richieste.
- Il percorso definitivo è permanente (regola del sito): si sceglie con l'insegnante (§22).

### 14.2 Esercizi incorporati nelle pagine

- Un componente Astro (`<Lavagna src="…" altezza="…" modalita="lettura|interattiva" />`) inserisce
  un **iframe** stesso dominio verso `<base>/incorpora.html`. L'iframe tiene separati React e il
  CSS dell'app da quelli del sito, e il caricamento è `lazy` (chi non scorre fino all'esercizio
  non scarica niente).
- `incorpora.html` mostra la lavagna senza barra superiore né elenco delle lavagne, con un
  pulsante «Apri nella Lavagna» che apre la scena nell'app completa.
- Protocollo `postMessage` documentato in `docs/incorpora.md`: tema (chiaro/scuro, come il sito),
  altezza richiesta, «pronto». Si accettano messaggi solo dalla stessa origine.
- Il componente Astro e le modifiche al sito rispettano le regole di mioSito (controlli, test e2e
  del sito, strumento `pronto: false` finché l'insegnante non lo prova).

## 15. Errori e diagnostica

- Messaggi in italiano comprensibile. Mai un errore tecnico grezzo nell'interfaccia: i dettagli
  vanno nella console e in «Copia i dettagli» per le segnalazioni.
- Gli errori del solutore (§2.1) fermano la simulazione, evidenziano gli oggetti coinvolti e
  spiegano il problema («la fune 2 dovrebbe allungarsi: i suoi estremi sono troppo lontani»).
- Nessuna chiamata di rete oltre al caricamento dell'app e agli aggiornamenti del service worker.

## 16. Accessibilità

- Pannelli e menu usabili da tastiera, con focus visibile ed etichette ARIA. Il canvas ha una
  descrizione testuale della scena (elenco degli oggetti e dei valori principali) per i lettori
  di schermo.
- Contrasto AA per testi e icone nei due temi. Le forze non si distinguono solo per il colore
  (§8.2).
- `prefers-reduced-motion`: niente animazioni decorative dell'interfaccia (la simulazione resta).

## 17. Prestazioni e budget

| Misura | Target | Come si misura |
|---|---|---|
| Bundle iniziale (JS+CSS, gzip) | ≤ 350 KB; KaTeX e uPlot caricati quando servono | rapporto di build, controllato in CI locale |
| Primo avvio su rete 4G simulata | interattivo in < 3 s | Playwright + throttling |
| Avvio offline (PWA già installata) | < 1 s | Playwright, `performance.mark` |
| Risoluzione istantanea, 20 corpi / 40 vincoli | < 1 ms (mediana), < 3 ms (p99) | benchmark Vitest in `tests/bench/` |
| Simulazione + rendering, 20 corpi | 60 fps sul PC di sviluppo, ≥ 30 fps con CPU rallentata ×4 | Playwright + `requestAnimationFrame` |
| Sandbox 200 oggetti | ≥ 30 fps sul PC di sviluppo | idem |
| Interazione (trascinamento → ridisegno) | < 16 ms | idem |
| Memoria dopo 10 minuti di simulazione | stabile (nessuna crescita oltre il buffer della cronologia) | heap snapshot |

I numeri si **misurano** e si scrivono in `STATO.md` prima di chiudere una fase (§21).

## 18. Test richiesti

Numerati: i commenti, i nomi dei test e `STATO.md` li citano («test 18.1.5»).

### 18.1 Fisica: casi del libro (Vitest, tolleranza 1e-9 relativa in statica salvo indicazione)

Ogni caso è anche una scena in `esempi/`.

1. Corpo fermo su un piano orizzontale: N = mg, a = 0.
2. Piano inclinato liscio: a = g sin θ, N = mg cos θ.
3. Piano inclinato con attrito: con μs ≥ tan θ si ha f_s = mg sin θ e a = 0; altrimenti a = g(sin θ − μk cos θ).
4. Forza orizzontale crescente su un blocco: resta fermo fino a F = μs mg, poi a = (F − μk mg)/m.
5. Macchina di Atwood: a = (m₁ − m₂)g/(m₁ + m₂), T = 2m₁m₂g/(m₁ + m₂).
6. Blocco sul tavolo + massa appesa tramite carrucola, con e senza attrito.
7. Due blocchi a contatto spinti da F: forza di contatto F·m₂/(m₁ + m₂).
8. Blocchi sovrapposti con attrito tra loro: accelerazione comune sotto la soglia, scivolamento sopra.
9. Fune che si allenta: T = 0 e avviso; nessuna forza di trazione negativa.
10. Molla verticale: allungamento all'equilibrio mg/k; periodo 2π√(m/k) con errore < 0,1 % su 10 periodi.
11. Pendolo: periodo per piccole oscillazioni; energia conservata entro lo 0,1 % su 10 periodi a 60°; T = mg cos θ + mv²/L in ogni istante (rispetto allo stato corrente).
12. Proiettile: gittata e quota massima entro 1e-9 relativo (integratore esatto per forze costanti).
13. Urti 1D: elastico tra masse uguali (le velocità si scambiano), completamente anelastico (velocità comune), e generico; urto obliquo tra dischi. Quantità di moto conservata entro 1e-12; energia entro 1e-12 con e = 1.
14. Assi inclinati: le componenti delle forze sugli assi ruotati coincidono con quelle analitiche.
15. Trave su tre appoggi: rilevata come iperstatica, reazioni marcate `indeterminata`, accelerazioni nulle.
16. Leva in equilibrio: m₁b₁ = m₂b₂, reazione del fulcro.
17. Scala appoggiata a una parete con attrito: angolo limite di scivolamento.
18. Rotolamento puro su un piano inclinato: a = g sin θ/(1 + I/mr²) (disco: 2/3 g sin θ), attrito statico richiesto ≤ μs N; slittamento quando μs è insufficiente.
19. Macchina di Atwood con una carrucola dotata di massa (con I).
20. Orbita circolare: v = √(GM/r), periodo con errore < 0,1 % dopo 10 orbite; orbita ellittica: energia e momento angolare entro lo 0,1 %; terza legge di Keplero su tre orbite.
21. Coulomb: forza tra due cariche; campo per sovrapposizione in un punto; dipolo sull'asse.
22. Lorentz: r = mv/(|q|B) e T = 2πm/(|q|B), errore < 0,1 % dopo 100 giri; selettore di velocità (E e B incrociati): la particella con v = E/B va dritta.
23. Pendolo carico in un campo E uniforme: angolo di equilibrio tan α = qE/mg.
24. Cuneo mobile con un blocco sopra (senza attrito): accelerazioni dei due corpi analitiche.

### 18.2 Motore

25. Determinismo: la stessa scena simulata due volte per 10 s dà stati identici bit per bit.
26. Il passo non dipende dal frame rate: 60 e 144 fps simulati portano allo stesso stato a t = 5 s.
27. Deriva dei vincoli < 1e-9 m dopo 60 s (pendolo rigido, Atwood).
28. Tempo d'impatto: un disco veloce non attraversa una parete sottile (nessun tunneling).
29. Residuo del solutore sempre sotto la soglia; vincoli incompatibili → `non_valida` e un messaggio.
30. `src/fisica/` non importa DOM, React o `Math.random` (regola ESLint verificata in CI).

### 18.3 Documento, formato, esercizi

31. Andata e ritorno file → scena → file senza perdite; migrazione da ogni versione precedente dello schema.
32. Andata e ritorno di un link; una scena di 20 oggetti con esercizio sta sotto i 2000 caratteri.
33. File non valido o di una versione futura: messaggio, nessun crash; i file futuri si aprono in sola lettura.
34. Formattazione: virgola, prefissi, cifre significative, zero pulito (§2.1), notazione scientifica.
35. Lettura dei valori digitati: «200 g», «1,5 kN», «30°», «1,2e3 N», unità incompatibili rifiutate.
36. Verifica delle risposte: tolleranza, unità diversa ma compatibile (mN invece di N), valore nascosto che si sblocca.
37. Annulla/ripeti: un trascinamento = un passo; 200 passi.

### 18.4 End-to-end (Playwright, Chromium + Firefox + WebKit)

38. Creare un piano inclinato e un blocco, vedere N e P nell'ispettore con i valori giusti.
39. Avvia/pausa/ricomincia; cursore del tempo indietro e avanti.
40. Salvataggio automatico: ricaricare la pagina riporta la lavagna com'era.
41. Offline: dopo la prima visita l'app si apre e funziona senza rete.
42. Un link apre l'esercizio in modalità studente; la risposta giusta sblocca il valore.
43. Gesti touch (emulati): pan, pinch, trascinamento di un oggetto.
44. `incorpora.html` in un iframe: si carica, rispetta il tema, «Apri nella Lavagna» funziona.
45. Ogni esempio in `esempi/` si apre senza errori in console.

### 18.5 Benchmark

46. Misure di §17, registrate in `STATO.md`.

## 19. Fasi di sviluppo

Ogni fase si chiude quando i controlli (§4) e i test indicati passano e i numeri sono misurati e
scritti in `STATO.md`.

- **Fase 0 — Impalcatura.** Vite + React + TS strict, ESLint/Prettier, Vitest e Playwright
  configurati, PWA (manifest, service worker, banner di aggiornamento), base configurabile, i18n,
  temi chiaro/scuro con i token, confine di `src/fisica/` (test 30), `wrangler.jsonc` e `_headers`
  per il Worker di prova, README, `STATO.md`. *Accettazione:* build installabile come PWA da
  `npm run preview`, funzionante offline (test 41 su una pagina vuota), tutti i controlli verdi.
- **Fase 1 — Lavagna infinita.** Camera, griglia adattiva, strumenti di selezione/mano/penna/testo,
  oggetti disegnati (senza fisica), aggancio alla griglia, annulla/ripeti, salvataggio
  automatico, elenco delle lavagne, file e link, gesti touch, modalità presentazione.
  *Accettazione:* test 31–35, 37, 40, 43; 60 fps nel pan con 200 oggetti.
- **Fase 2 — Solutore esatto (statica e dinamica istantanea).** Studio sulle collisioni (§7.7, da
  confermare), modello dei corpi con rotazione bloccata, superfici, funi, carrucole ideali, molle,
  attrito, forze applicate, gravità uniforme; frecce, diagramma di corpo libero, equazioni con i
  numeri, ispettore con l'esattezza, iperstaticità. *Accettazione:* test 18.1.1–9, 14, 15, 24, 29,
  38; colori delle forze approvati dall'insegnante.
- **Fase 3 — Simulazione nel tempo.** Integratore, eventi, cronologia e cursore del tempo,
  grafici, barre dell'energia, scia, urti, resistenza del mezzo, esempi. *Accettazione:* test
  18.1.10–13, 25–28, 39, 45; benchmark del §17.
- **Fase 4 — Corpo rigido.** Rotazione, momenti, perni, carrucole con massa, rotolamento, coppie,
  punti di applicazione veri. *Accettazione:* test 18.1.16–19.
- **Fase 5 — Esercizi.** Modalità autore/studente, permessi, valori nascosti, domande,
  suggerimenti, simulazione bloccata fino alla risposta, condivisione. *Accettazione:* test 36, 42.
- **Fase 6 — Campi.** Gravitazione universale (scale astronomiche, velocità di riproduzione),
  Coulomb, E e B uniformi, linee di campo, equipotenziali, campo sotto il cursore.
  *Accettazione:* test 18.1.20–23.
- **Fase 7 — Sito.** Build con la base del sito, script di esportazione, esclusione nel service
  worker del sito, `incorpora.html` e il componente Astro, guida per l'insegnante. *Accettazione:*
  test 44 e tutti i controlli di mioSito verdi; la pubblicazione la decide l'insegnante.

## 20. Licenza

**GPL-3.0-or-later**, come il sito: il codice si può portare in mioSito senza problemi. Le
dipendenze devono essere compatibili (MIT, BSD, Apache-2.0, ISC, MPL-2.0 vanno bene). Il testo
della licenza va in `LICENSE`.

## 21. Regole di lavoro per l'agente

1. **La fisica è verificata dai test.** Ogni situazione supportata ha un test che confronta i
   valori con la soluzione analitica del libro (§18.1), con tolleranza 1e-9 in statica. Una
   funzione fisica senza test non è finita.
2. **Chiedi prima di inventare.** Su default visibili, nuove dipendenze, convenzioni fisiche (segni,
   notazione, quote zero) e testi per gli studenti, chiedi prima. I casi già decisi qui non si
   riaprono.
3. **File sotto ~400 righe.** Moduli piccoli, uno per responsabilità; se un file cresce, lo si
   divide prima di aggiungere altro.
4. **Numeri misurati prima di chiudere una fase.** FPS, tempi del solutore e peso del bundle si
   misurano e si scrivono in `STATO.md` con la data e la macchina. Le stime non contano.

## 22. Punti aperti

- **Percorso definitivo nel sito** (per esempio `/laboratorio/lavagna/`): è permanente, va deciso
  prima della Fase 7.
- **Diagramma di corpo libero disegnato dallo studente**: lo studente disegna lui le forze sul
  corpo e l'app controlla tipo e direzione (con tolleranza). Molto utile per la didattica; si
  propone per la Fase 5 se l'insegnante conferma.
- **Libreria di collisione**: dallo studio della Fase 2. *Deciso: codice nostro (SAT), `STATO.md` decisione 35.*
- **Validazione dello schema**: libreria (per esempio Valibot, ~5 KB) o codice nostro; da
  chiedere alla Fase 1. *Deciso: Valibot, `STATO.md` decisione 13.*
- **Forze che dipendono dal tempo** (F(t) a gradini o lineare): utili per l'impulso; da decidere
  alla Fase 3.
- **Palette dei colori delle forze** nei due temi: da approvare alla Fase 2. *Approvata, `STATO.md` decisione 35.*
- **Dominio del Worker di prova** (workers.dev o un sottodominio personale).
- **Lingua inglese** dell'interfaccia: le stringhe sono già separate, la traduzione non è in v1.

## 23. Primo passo

1. Leggi questo file e crea `STATO.md` (fasi, decisioni numerate, test, misure).
2. Implementa la Fase 0 (§19) e fermati per il collaudo con l'insegnante: installare la PWA dal
   PC, aprirla offline, provarla su un telefono in rete locale (`npm run preview -- --host`).
3. Il repository locale va collegato a `https://github.com/umas97/lavagnaFisica.git` (`git init`,
   remote `origin`). Il primo push, e ogni push successivo, pubblica il Worker (§13.2): si fa
   solo quando l'insegnante lo chiede.
