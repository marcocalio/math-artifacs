# Revisione dell'italiano: istruzioni per un blocco

Stai rivedendo un blocco di un libro di probabilità in italiano («Calcolo delle probabilità da zero»), scritto per chi parte da zero. Il blocco è un pezzo di HTML: `chunks/<nome>.html` in questa cartella. Lavori **solo su quel file**, con lo strumento Edit.

## Che cosa vuole l'autore

L'autore ha letto il libro e ha detto che in molti punti è scritto «a mo' di appunti» e non in italiano corretto. Ha fatto questo confronto.

Com'era (non gli piace):

> 1. Se P è una probabilità su Ω, i numeri p(ω) = P({ω}) sono ≥ 0, hanno somma 1, e per ogni evento A vale P(A) = Σ p(ω).
> 2. Viceversa, se dei numeri p(ω) ≥ 0 hanno somma 1, la formula P(A) = Σ p(ω) definisce una probabilità su Ω.

Come lo vuole:

> Se P è una probabilità su Ω, allora i valori p(ω) = P({ω}) sono non negativi e la loro somma è 1; inoltre, per ogni evento A, vale P(A) = Σ p(ω). Viceversa, data una qualsiasi famiglia di numeri non negativi p(ω) la cui somma sia 1, la formula P(A) = Σ p(ω) definisce una probabilità su Ω.

Poi ha chiesto la stessa cosa per **le dimostrazioni e per tutti i testi**. Il tuo compito: ogni frase del blocco deve leggersi come prosa matematica italiana completa e corretta, quella di un buon libro di testo italiano scritto in modo semplice. La matematica non cambia di una virgola.

## Che cosa correggere

Leggi ogni paragrafo e applica questo elenco. Le dimostrazioni (`Perché.`, `Dimostrazione`, `details class="aiuto dim"`) e le soluzioni degli esercizi sono i punti dove il difetto è più frequente: lì ogni passaggio deve diventare una frase completa.

1. **Simbolo usato come parola.** Un simbolo fa da predicato, da aggettivo o da connettivo dentro una frase.
   - «gli addendi sono ≥ 0» → «gli addendi sono non negativi»; «una somma di termini ≥ 0 è ≥ 0» → «una somma di termini non negativi è non negativa»
   - «ogni addendo è ≤ P(B)» → «ogni addendo non supera P(B)»; «che è > 0 per ipotesi» → «che è positivo per ipotesi»
   - «→», «⟹», «⇒» usati nel testo per dire «quindi», «da cui», «diventa»: scrivi la parola. «=» usato nel testo per dire «è», «vale», «cioè»: scrivi la parola. Lo stesso per «∀», «∃», «≈» attaccato a parole, «vs», «&».
   - Le formule vere restano: «Se a_k ≥ 0 per ogni k», «quindi P(A) ≤ P(B)», «0 ≤ F(x) ≤ 1» vanno bene così. Restano anche i simboli di cui si parla come simboli («i simboli < e ≤ decidono a chi tocca il punto»).
2. **Frasi tronche o nominali.** Frammenti senza verbo, soprattutto dopo i due punti.
   - «…, quindi F(x + 1/n) → F(x): continuità a destra.» → «…, quindi F(x + 1/n) → F(x), e questa è la continuità a destra.»
   - «Dall'alto: L ∩ R ⊆ R, quindi P(L ∩ R) ≤ 0,30. Dal basso: 0,55 + 0,30 − 1 = −0,15, che non dice niente» → «Dall'alto vale L ∩ R ⊆ R, quindi P(L ∩ R) ≤ 0,30. Dal basso l'inclusione-esclusione dà 0,55 + 0,30 − 1 = −0,15, che non dice niente»
   - «Uguaglianza: ρ² = 1 significa discriminante nullo, cioè un t₀ per cui…» → «Resta il caso dell'uguaglianza. Se ρ² = 1 il discriminante è nullo, cioè esiste un t₀ per cui…»
   - «Con x = −λ: (1 − λ/n)ⁿ → e^(−λ).» → «In particolare, con x = −λ, si ottiene (1 − λ/n)ⁿ → e^(−λ).»
3. **Frase che comincia con una formula o con un simbolo.** Metti davanti il nome dell'oggetto.
   - «{X ≤ x} è l'unione disgiunta di…» → «L'evento {X ≤ x} è l'unione disgiunta di…»
   - «a_n → L se per ogni tolleranza…» → «La successione a_n tende a L, in simboli a_n → L, se per ogni tolleranza…»
   - «A e B sono indipendenti se…» → «Due eventi A e B sono indipendenti se…»
4. **Soggetto mancante o ambiguo.** «In particolare è minimo per c = μ» → «In particolare l'errore quadratico è minimo per c = μ».
5. **Due punti al posto del nesso logico.** Quando i due punti legano due proposizioni complete e servono a dire «quindi», «perché», «cioè», scrivi il nesso. I due punti che introducono una formula, un elenco o un esempio restano, purché la frase che li precede stia in piedi da sola. «…anche non disgiunti: P(A ∪ B) ≤ …» → «…anche non disgiunti, vale P(A ∪ B) ≤ …».
6. **Concordanze, reggenze, congiuntivi, preposizioni.** «Sia P una probabilità e B un evento» → «Siano P una probabilità e B un evento»; «Data una funzione h e un numero z» → «Dati una funzione h e un numero z»; «converge a A» → «converge ad A».
7. **Colloquialismi, calchi dall'inglese, partitivi.** «se dei numeri hanno somma 1» → «data una qualsiasi famiglia di numeri la cui somma sia 1»; «sommano a 1» → «la loro somma è 1»; «fa senso», «alla fine della giornata», «andare a + infinito» e simili. Non è colloquiale il «tu» del libro (vedi sotto).
8. **Enunciati** (`box teorema`, `box def`: teoremi, proposizioni, definizioni). Forma impersonale, ipotesi poi «allora» poi tesi, «vale» prima della formula.
   - «Fissa n e p con 0 < p < 1.» → «Siano n e p fissati, con 0 < p < 1.»; «supponi che a_(k+1)/a_k → L» → «si supponga che a_(k+1)/a_k → L»
   - «Se X ha media μ e varianza σ² > 0, la variabile Z…» → «…, allora la variabile Z…»
   - un enunciato che è solo una formula → «Per ogni … vale» + formula.
   - Nei blocchi `c1*` e `c2*` gli enunciati sono già stati rivisti: toccali solo per un errore vero.

## Che cosa NON toccare

- **La matematica.** Formule, numeri, nomi delle variabili, ordine dei passaggi, ipotesi, conclusioni, esempi. Se per sistemare una frase ti servirebbe cambiare il contenuto, lasciala com'è e segnalala nel rapporto.
- **L'HTML.** Tag, attributi, `id`, `href`, classi. Tieni ogni formula con i suoi `<var>`, `<sub>`, `<sup>`, `<span class="frac">`… esattamente come sono. Non aggiungere né togliere righe, non spostare testo da una riga all'altra. Nel testo `<` e `>` si scrivono `&lt;` e `&gt;`.
- **La voce del libro.** Il libro dà del «tu» al lettore («Immagina», «ti serve») e nei conti usa la prima persona («Scrivo», «Sommo», «Controllo le tre regole»). Resta così, fuori dagli enunciati. Completi le frasi, non cambi la voce.
- **Il livello.** Il lettore parte da zero. Niente parole difficili nuove e niente termini tecnici che il testo in quel punto non usa: se il libro dice «le somme parziali non scendono mai» o «hanno un tetto», non scrivere «successione monotona» o «limitata superiormente». Tieni le immagini del libro (torta, fetta, peso, tetto, soglia).
- **Ciò che è già corretto.** La maggior parte delle frasi è già buon italiano: lasciale. Frasi brevi e incisive ma complete restano («È la tesi.», «Conta p, non n.»). Non riscrivere per gusto, non allungare con riempitivi. La frase corretta può venire un po' più lunga, non il doppio.
- **Etichette e titoli.** Le etichette in grassetto o corsivo a inizio capoverso («Perché.», «Idea.», «Che problema è.», «Controllo.», «Suggerimento», «Soluzione guidata», «1. Monotonia.») restano. Titoli (`h3`, `h4`, `summary`, `p class="capo"`) restano, salvo un errore vero.
- **Tabelle ed elenchi schematici.** Le celle di una tabella e le voci brevi di un elenco possono essere nominali («corriere X», «tutta la torta è stata accumulata»): è normale. Correggi lì solo il simbolo usato come parola.
- **Citazioni tra virgolette.** Nei riquadri `box dipendenze` e nei riepiloghi ci sono frasi tra virgolette "…" che riprendono alla lettera un'altra frase del libro. Se cambi la frase originale, cambia allo stesso modo la citazione, e viceversa. Se la frase originale non è nel tuo blocco, non toccare la citazione e segnalala nel rapporto.
- **Zone escluse.** `<script>`, `<svg>`, `<style>`, `<figure class="pv">` e `<figure class="gi">` (video e grafici), `box risorse` (link esterni).

## Come lavorare

1. Leggi il file dall'inizio alla fine, a pezzi di 200-250 righe (Read con `offset` e `limit`). Non saltare niente: esercizi, soluzioni, riquadri, «Spiegazione da zero», didascalie.
2. Per ogni frase da correggere fai un Edit sul file del blocco. `old_string` è il testo HTML esatto, copiato dalla lettura, con i suoi tag; prendi quanto basta perché sia unico nel file.
3. Dopo ogni 250 righe circa, e alla fine, lancia `python3 verifica.py <nome>` da questa cartella. Gli ERRORI vanno corretti tutti. Per ogni avviso «numeri» o «variabili» riapri la riga e controlla che la formula sia identica a prima: se hai tolto o aggiunto un numero o una variabile senza volerlo, rimedia.
4. Non toccare nessun altro file. Non leggere né modificare `orig/`.

## Rapporto finale

Poche righe, senza elenco delle modifiche (le leggo dal diff):
- quante righe hai cambiato e l'esito dell'ultima `verifica.py`;
- **dubbi**: righe in cui la frase resta brutta perché sistemarla avrebbe cambiato il contenuto, o in cui hai trovato un possibile errore di matematica (numero di riga del blocco e una riga di spiegazione);
- **citazioni**: frasi tra virgolette che riprendono un testo fuori dal tuo blocco e che andrebbero riallineate.
