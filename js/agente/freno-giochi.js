// Il freno dei giochi dentro una risposta: un'AI che ne chiede tanti insieme non può spendere più di quanto è stato deciso.

export const GIOCHI_MASSIMI = 2;
const TETTO = 2; // dollari per tutti i giochi di una risposta

const no = (codice, testo) => ({ ok: false, codice, testo });

/**
 * giochi: {crea, modifica} di giochi.js; ciò che manca resta mancante. chi: l'AI con cui si sta parlando, che fa anche i giochi.
 * superato() → null oppure {avviso}: il limite del mese, ricontrollato prima di ogni gioco. avviso({passo, testo}): i passi da mostrare.
 * → { crea, modifica, usd() }. usd() è il costo dei giochi fatti fin qui, null se un prezzo non si conosce.
 */
export function creaFreno({ giochi, chi, superato, avviso, tetto = TETTO }) {
  const toccati = new Set(); // salvati in questa risposta: la versione da ripristinare resta quella di prima della risposta
  let fila = Promise.resolve();
  let fatti = 0;
  let speso = 0;
  let noto = 0;

  async function uno(lavora, dati) {
    if (fatti >= GIOCHI_MASSIMI) return no('non_disponibile', `In una risposta si fanno al massimo ${GIOCHI_MASSIMI} giochi. Di’ al proprietario che cosa è pronto e chiedigli se vuole continuare.`);
    if (speso >= tetto) return no('spesa', 'I giochi di questa risposta hanno già raggiunto la spesa massima. Dillo al proprietario e chiedigli se vuole continuare.');
    const limite = await superato();
    if (limite) return no('spesa', limite.avviso);
    const esito = await lavora({ ...dati, chi, oltreLimite: true, tetto: tetto - speso, toccati: new Set(toccati), avviso });
    const costo = esito.usd ?? esito.stima ?? 0;
    if (esito.ok || costo > 0) fatti += 1; // un nome sbagliato non conta: non ha prodotto e non ha speso niente
    if (esito.ok) toccati.add(esito.nome);
    speso += costo;
    noto = noto === null || esito.usd === null ? null : noto + (esito.usd ?? 0);
    return esito;
  }

  // uno alla volta: chiamate partite insieme leggerebbero tutte la stessa spesa, quella di prima
  const inFila = (lavora) => lavora && ((dati) => {
    const esito = fila.then(() => uno(lavora, dati));
    fila = esito.catch(() => {}); // l'errore arriva a chi ha chiesto; la fila va avanti
    return esito;
  });
  return Object.freeze({ crea: inFila(giochi?.crea), modifica: inFila(giochi?.modifica), usd: () => noto });
}
