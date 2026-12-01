# Studio sulle collisioni (Fase 2, SPEC §7.7)

Data: 2026-12-01. Misure fatte su questa macchina con `npm pack` (nessuna installazione nel
progetto) e con l'esbuild del progetto: bundle ESM minificato che importa **solo** le funzioni
necessarie, poi `gzip -9 | wc -c`. I pacchetti scaricati sono stati letti come dati.

## Che cosa serve al motore

Il solutore (LCP esatto, §7.2) chiede alla geometria soltanto dei **contatti**: normale, distanza
con segno (gap < 0 = compenetrazione) e punti.

| Fase             | Serve                                                                                       | Forme                                                       |
| ---------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 2 (traslazione)  | 1 contatto per coppia: normale + gap, **anche a corpi separati** (per attivare il contatto) | poligoni convessi, cerchi, segmenti a una faccia, semipiano |
| 3 (tempo)        | TOI contro pareti sottili (niente tunnelling), distanza                                     | come sopra + archi                                          |
| 4 (corpo rigido) | manifold fino a 2 punti, stabile tra un passo e l'altro                                     | come sopra                                                  |

Requisiti trasversali: deterministico (niente `Math.random`, niente stato globale che cambi i
risultati), funziona in Worker/Node senza DOM, tipi TypeScript, doppia precisione, nessuna
"pelle" o tolleranza nascosta che sporchi i numeri (la statica si verifica a 1e-9).

**Archi di circonferenza** (guida del giro della morte, dentro o fuori): nessuna libreria li
supporta. In ogni caso vanno scritti da noi dietro l'adattatore: cerchio–arco è in forma chiusa
(distanza dal centro dell'arco confrontata con R ± r, più il controllo che il punto di contatto
cada nell'intervallo angolare, altrimenti contatto con gli estremi); poligono–arco si riduce a
vertici e lati contro la circonferenza, ristretti allo stesso intervallo. Il semipiano (suolo) è
banale (distanza con segno dal piano) e conviene scriverlo comunque da noi.

## Candidati

| Candidato                             | Versione, licenza, ultima pubbl. | gzip parte usata                                                              | Manifold (1)                                                                                                                                                                                                                 | ESM/peso (2)                                                                       | Mantenuto (3)                                                                            | TOI/distanza (4)                                  | Note                                                                                                                                                                                       |
| ------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Planck.js** (`planck`)              | 1.5.1, MIT, 2026-10-12           | **45,9 KB** (tutto 47,7)                                                      | sì: `CollidePolygons`, `CollidePolygonCircle`, `CollideCircles`, `CollideEdgePolygon/Circle` → `Manifold`/`WorldManifold` (normale, 2 punti, `separations`)                                                                  | ESM ma **non** si riduce: 45,9 KB > 30                                             | sì (push 2026-11, 34 issue aperte)                                                       | sì: `Distance` (GJK), `TimeOfImpact`, `ShapeCast` | doppia precisione, tipi TS. Pelle dei poligoni `polygonRadius` = 2·`linearSlop` (1 cm) e soglie in `Settings` **globale e mutabile**; punti solo entro la pelle; contatori globali `stats` |
| **detect-collisions**                 | 10.10.2025, MIT, 2025-10-02      | —                                                                             | —                                                                                                                                                                                                                            | —                                                                                  | rinominata: ora è uno shim CommonJS di 3 righe verso `check2d`                           | —                                                 | si valuta `check2d`                                                                                                                                                                        |
| **check2d** (ex detect-collisions)    | 9.36.4, MIT, 2025-12-19          | 6,6 KB (`getSATTest`+forme); 10,6 KB con `System`                             | **no**: `checkCollision` → `Response` di SAT (`overlap`, `overlapN`, `overlapV`, `aInB`, `bInA`), **niente punti**, niente gap se separati                                                                                   | ESM (file unico)                                                                   | sì (push 2026-04, 9 issue)                                                               | solo `raycast`; niente distanza né TOI            | pensata per giochi: BVH, `Line` a due facce, `Ellipse` approssimata a poligono                                                                                                             |
| **SAT.js** (`sat`)                    | 0.9.0, MIT, 2021-04-05           | 2,9 KB                                                                        | **no**: `testPolygonPolygon`, `testPolygonCircle`, `testCircleCircle` danno solo MTV; restituiscono `false` se separati                                                                                                      | UMD, niente ESM né tipi propri                                                     | **fermo dal 2021**                                                                       | no                                                | piccola e corretta, ma copre ~1/4 del bisogno                                                                                                                                              |
| matter-js (`Collision`)               | 0.20.0, MIT, 2024-06-23          | 27,4 KB (build UMD intera); ~9,7 KB dai sorgenti                              | parziale: `Collision.collides` → `normal`, `depth`, `supports` (≤ 2)                                                                                                                                                         | UMD, non tree-shakable                                                             | lento (281 issue aperte)                                                                 | no                                                | i cerchi sono **poligoni a 25 lati** (non esatto); lavora solo su `Body` di Matter; id globali                                                                                             |
| phaser-box2d (porting JS di Box2D v3) | 1.1.0, MIT, 2025-01-01           | **10,3 KB** (manifold + `b2ShapeDistance` + `b2TimeOfImpact` + `b2ShapeCast`) | sì: `b2CollidePolygons`, `b2CollidePolygonAndCircle`, `b2CollideCircles`, `b2CollideSegmentAnd*`, `b2CollideChainSegmentAnd*` (a una faccia); punti con `separation` anche a corpi separati (entro `b2_speculativeDistance`) | sì, ma solo importando a mano `src/*.js`: `main` punta a un `index.js` che non c'è | debole (ultimo push 2025-04, 22 issue); dipendenze runtime sbagliate (`eslint`, `cdt2d`) | sì                                                | doppia (JS), poligoni a raggio 0; JS senza tipi; scratch a livello di modulo; soglie fisse (`b2_linearSlop` = 5 mm)                                                                        |
| @dimforge/rapier2d                    | 0.21.0, Apache-2.0, 2026-09-25   | **~906 KB** (solo il .wasm)                                                   | sì (via `World`/narrow phase)                                                                                                                                                                                                | WASM, enorme                                                                       | sì                                                                                       | sì (`castShape`, `projectPoint`)                  | f32, serve un mondo Rapier: è un secondo motore                                                                                                                                            |
| box2d3-wasm                           | 6.0.0, MIT, 2026-10-26           | ~210 KB .wasm + 38 KB glue                                                    | **no**: le funzioni `b2Collide*` non sono esposte                                                                                                                                                                            | WASM                                                                               | sì                                                                                       | `ShapeDistance`, shape cast                       | anche in variante double, ma troppo pesante                                                                                                                                                |
| box2d-wasm                            | 7.0.0, Zlib, 2021-11-28          | come sopra                                                                    | Box2D v2 via mondo                                                                                                                                                                                                           | WASM                                                                               | fermo                                                                                    | —                                                 | scartato                                                                                                                                                                                   |
| `poly-decomp(-es)`                    | —                                | —                                                                             | non è un collisore (decompone poligoni concavi)                                                                                                                                                                              | —                                                                                  | —                                                                                        | —                                                 | utile al più per le forme concave disegnate                                                                                                                                                |

Determinismo e DOM: nessun candidato JS tocca DOM o `window` nel codice di collisione; l'unico
`Math.random` trovato è in Planck (`math.random`, non usato dalle collisioni) e in
`fun_stuff.js` di phaser-box2d (non importato). Nessuna libreria gestisce archi e semipiani.

## Valutazione

- **Nessun candidato soddisfa tutti e quattro i criteri.** Planck ha l'API giusta (è Box2D v2) ma
  pesa 46 KB anche ridotto, e la pelle dei poligoni e le soglie globali introducono 1 cm di
  "tolleranza" incompatibile con la verifica a 1e-9: andrebbero azzerate cambiando `Settings`
  globale, cosa che la libreria non prevede. check2d e SAT.js non danno punti di contatto né
  distanza: bastano a malapena per la Fase 2 e andrebbero sostituiti alla Fase 3–4. Matter
  approssima i cerchi. Rapier e i porting WASM sono secondi motori, in f32 o troppo pesanti.
- Il più vicino è **phaser-box2d** (Box2D v3: poligoni senza pelle, segmenti a una faccia,
  distanza e TOI in 10 KB), ma non è un pacchetto usabile così com'è (entry rotto, dipendenze
  runtime sbagliate, niente tipi, poco mantenuto). Usarlo vorrebbe dire copiarne i file: a quel
  punto è codice nostro.

## Raccomandazione — _da confermare dall'insegnante_

**Implementazione nostra in TypeScript, "SAT + clipping alla Box2D"**, dentro
`src/fisica/collisioni/`, scritta seguendo Box2D v3 (Erin Catto, MIT) e Planck come riferimento
(se si riprendono porzioni di codice, si conserva l'avviso MIT: è compatibile con la GPL-3.0).

Stima: SAT + clipping per poligono–poligono, poligono–cerchio, cerchio–cerchio, contro segmento a
una faccia e semipiano **≈ 300 righe** (Fase 2); archi ≈ 150 righe; distanza GJK e TOI per moto di
sola traslazione (sweep lineare, con bisezione come già previsto in §7.4) ≈ 250 righe (Fase 3);
il manifold a 2 punti con id delle feature per la Fase 4 è già nel clipping. Peso stimato
sotto i 10 KB gzip. Moduli piccoli (§21.3): `poligoni.ts`, `cerchi.ts`, `segmenti.ts`,
`archi.ts`, `distanza.ts`, `toi.ts`, più `tipi.ts` con il contatto `{ normale, gap, punti[≤2] }`.

Conseguenze:

1. **Nessuna nuova dipendenza runtime** (niente voce nel README, nessun rischio di abbandono).
2. **Esattezza sotto controllo**: doppia precisione, poligoni senza pelle, tolleranze passate
   come parametri relativi alla scala della scena (non globali), gap restituito anche a corpi
   separati, funzioni pure e deterministiche, utilizzabili in Worker e in Node.
3. Archi e semipiano hanno la stessa interfaccia delle altre forme: nessun caso speciale nel
   solutore.
4. **Costo**: codice da scrivere e da testare. Servono test unitari con risultati analitici per
   ogni coppia di forme (contatto faccia-faccia, vertice-faccia, tangenze, estremi dell'arco,
   gap positivi), più test di non-tunnelling in Fase 3.
5. Ripiego, se l'insegnante preferisce una libreria: **Planck.js** (unica completa e mantenuta),
   accettando 46 KB gzip, la pelle di 1 cm da compensare nell'adattatore e un `Settings` globale.
