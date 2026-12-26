// Ciò che si chiede al telefono prima di lavorare. Può mancare senza fermare niente: se il servizio è muto si va avanti senza, e «Ferma» vale anche mentre si aspetta.
import { conStop } from './telefono-motore.js';

const ATTESA = 4000; // ms: una lettura vera ne impiega pochi

/** La promessa, oppure un errore se non arriva entro `ms`. */
function entro(ms, promessa) {
  let timer;
  const scaduta = new Promise((_, male) => { timer = setTimeout(() => male(new Error(`nessuna risposta in ${ms / 1000} secondi`)), ms); });
  return Promise.race([promessa, scaduta]).finally(() => clearTimeout(timer));
}

/** → leggi(riserva, metodo, segnale): la risposta del telefono, oppure `riserva` se non riesce o non arriva in tempo. Lancia solo lo stop del proprietario. */
export function creaLetture({ nativo, avvisa, attesa = ATTESA }) {
  return async function leggi(riserva, metodo, segnale) {
    try {
      return await conStop(entro(attesa, nativo.chiama(metodo, {})), segnale) ?? riserva;
    } catch (e) {
      if (segnale?.aborted) throw e;
      avvisa(`${metodo} non risponde: ${e.message}`);
      return riserva;
    }
  };
}
