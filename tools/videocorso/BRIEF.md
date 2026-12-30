# Videocorso: come si scrive il copione di un capitolo

Un copione (`tools/videocorso/copioni/capN.txt`) diventa **un unico video** con voce italiana di sistema: lavagne con formule, animazioni già pronte (le «clip»), sottotitoli, indice.
Il modello da imitare, nel tono e nella densità, sono le sezioni 1.1–1.3 di `copioni/cap1.txt`: **leggile prima di cominciare**.

## Che cosa deve contenere
- L'utente ha chiesto «un video per capitolo che dice **tutto quello che c'è da sapere** sul capitolo»: conta il contenuto. Tutte le sezioni, nell'ordine del libro, nessuna saltata né liquidata con «vedi il libro».
- Per ogni sezione: a che cosa serve, definizioni, teoremi **con le ipotesi**, l'idea o i passi della dimostrazione (se il libro la fa), almeno un esempio svolto con i conti, gli errori tipici, il metodo per riconoscere il problema. Chi guarda solo il video deve poter affrontare l'esame.
- «Approfondimenti facoltativi»: ogni argomento va spiegato, più in breve. «Domande di verifica»: 5-8 domande con pausa e risposta. «Esercizi»: 4-6 esercizi di tipo diverso, svolti (riconoscere il problema, passi, risultato). «Compiti»: un compito svolto. «Il capitolo in breve»: il riepilogo.
- Lunghezza: 48 000–62 000 caratteri di voce (circa 55-70 minuti). Le sezioni importanti hanno più spazio. Mai allungare con frasi vuote.
- Solo fatti e numeri del libro (testo in cartella, vedi sotto). Un conto intermedio tuo va ricontrollato. Non introdurre un concetto prima della sezione che lo definisce.

## Formato (testo semplice; righe che cominciano con `//` sono commenti)
```
=== 1.4                         nuova sezione: il cartello e la voce «Sezione 1.4. Titolo» sono automatici
=== 3.36 La funzione caratteristica    se il titolo nel libro contiene simboli, scrivi qui come va LETTO
=== inizio Titolo da leggere    solo in testa;   === fine Riepilogo finale   solo se serve
--- Titolo della lavagna        nuova lavagna (titolo breve, una riga, al massimo ~55 caratteri)
[tipo] contenuto                scrive una riga nuova sulla lavagna…
> voce                          …mentre la voce dice questo (più righe > si uniscono)
[] Testo semplice               riga di testo senza riquadro
> altra voce                    una riga > dopo un'altra > NON aggiunge scritte
--- clip: idclip                un'animazione già pronta
@0 > voce                       voce per il sottotitolo n. 0 di quella clip
@1-2 > voce                     voce unica per i sottotitoli 1 e 2
```
Tipi di riga: `[]` testo · `[li]` punto elenco · `[f]` formula LaTeX centrata (solo LaTeX, senza `$`) · `[def]` `[teo]` `[dim]` `[es]` `[att]` `[idea]` `[nota]` `[ric]` riquadri; con un'etichetta propria: `[def:Evento]`, `[teo:Formula di Bayes]`, `[es:Il test diagnostico]` · `[tab] a | b // c | d` tabella (prima riga = intestazione; `//` va a capo riga; dentro le celle niente `|` né `//`: per P(A|B) usa `$P(A \mid B)$`) · `[barre] 0:0.25 1:0.5 2:0.25 | evidenzia 1` diagramma a barre (etichette senza spazi, usa `_`) · `[grafico] -4 4 | Math.exp(-x*x/2)/2.5066 | area -1 1 | segna -1 0:μ 1` grafico di una o più funzioni JavaScript di `x` (altre opzioni: `ymax 1`, `scalini`; l'area è sotto la prima funzione) · `[fig] 1.12#1` figura statica del libro.
Dentro i testi: `<b>…</b>` e formule LaTeX in linea fra `$…$` (KaTeX: niente pacchetti; virgola decimale `0{,}5`; `\mid` per «dato»; `\dfrac` solo in `[f]` o se la riga ha spazio, altrimenti `\frac`).
La lavagna scorre da sola quando è piena: 4-9 righe per lavagna vanno bene. Una riga sta al massimo su 3-4 righe di testo. Le formule lunghe vanno spezzate in più `[f]`, un passaggio per volta: nei conti ogni passaggio è una riga con la sua voce.
Metti grafici, barre, tabelle e figure dove aiutano davvero (leggi, densità, confronti): non solo testo.

## La voce
- È letta da un sintetizzatore: frasi complete, brevi, in **italiano naturale da docente** (dai del tu). Niente stile da appunti, niente calchi dall'inglese («la loro somma è 1», non «sommano a 1»). Niente «come vedi qui sotto», «nel libro», «in questa sezione vedremo» ripetuto.
- La voce **spiega** la riga, non la rilegge. Quando compare una formula, dilla una volta a parole e di' che cosa significa.
- Matematica nella voce solo fra graffe. `{P(A ∪ B)}` viene letto in automatico «pi di a unito bi»; se la lettura automatica non è buona scrivila tu: `{1/11::un undicesimo}`, `{|Ω| = 6::cardinalità di omega uguale a 6}`, `{E[X²]::valore atteso di ics al quadrato}`. Prova le letture con `node tools/videocorso/dici.mjs '{Var(X₁ + X₂)}'`. Preferisci letture naturali («la probabilità di {A} dato {B}») a formule lunghe lette simbolo per simbolo: le formule lunghe si spiegano a parole, si vedono sulla lavagna.
- Fuori dalle graffe nessun simbolo (= + − × ≤ Ω σ …) e nessuna variabile sola: scrivi `{X}`, `{n}`, `{A}`. Numeri in cifre vanno bene anche fuori (12, 0,5, 95%). I rimandi si dicono «la sezione 1.12».
- Ogni blocco 60-400 caratteri; sopra 700 dividi, aggiungendo una riga alla lavagna.
- Clip: la voce accompagna quello che si vede, un blocco `@k` per sottotitolo (tutti, in ordine). Riformula il sottotitolo in voce e aggiungi la spiegazione che manca, ma senza raddoppiarne la lunghezza oltre misura. Usa **tutte** le clip del capitolo, ciascuna nella sua sezione, dopo che i concetti che usa sono stati detti; attorno metti lavagne con enunciati, dimostrazioni, esempi, errori.

## Come lavorare
1. Testo delle sezioni: cartella indicata nell'incarico, un file per sezione (`4.12.txt`; le frazioni sono scritte `(a)/(b)`). Leggi tutto il capitolo, a blocchi.
2. Clip con i sottotitoli numerati: `node tools/videocorso/copione.mjs clip N`.
3. Scrivi il copione a pezzi (6-10 sezioni per volta), in ordine, aggiungendo in coda allo stesso file.
4. Controlla: `node tools/videocorso/copione.mjs N` (sintassi, simboli nella voce, clip coperte, numeri che nel capitolo non compaiono) e poi `node tools/videocorso/monta.mjs N --solo-tempi --bozza` (voce vera e lavagne disegnate: formule sbagliate, righe troppo larghe o troppo alte). Zero ERRORI; gli avvisi vanno letti uno per uno.
5. Guarda qualche lavagna: `node tools/videocorso/monta.mjs N --foto 120,300.5` scrive i fotogrammi in `../lavoro-probabilita/videocorso/foto/capN-*.jpg` (`--foto scene` = la fine di ogni scena). Guardane 6-8, soprattutto quelle con grafici, tabelle e formule lunghe.
6. Alla fine rileggi il copione confrontandolo con il testo: ipotesi dei teoremi, segni, numeri, sezioni povere. Correggi.

Non toccare altri file del repository, non lanciare il montaggio completo, non fare commit.
Rapporto finale (max 15 righe): durata, clip usate, cose del capitolo lasciate fuori e perché, dubbi sul contenuto, eventuali errori trovati nel libro.
