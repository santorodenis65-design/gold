// Il collegamento con la parte Android: domande con risposta, ed eventi che arrivano da soli.

const NON_VA = 'Qualcosa non ha funzionato dentro GOLD.';

const creaErrore = (codice, messaggio, causa) => Object.assign(new Error(messaggio || NON_VA, { cause: causa }), { codice: codice || 'interno' });

/**
 * invia(testo) consegna un messaggio alla parte nativa. `marca` cambia a ogni apertura della pagina:
 * una risposta destinata alla pagina di prima non può finire a una domanda nuova.
 */
export function creaNativo({ invia, marca, suErrore = (e) => console.error(e) }) {
  const attese = new Map();
  const ascolti = new Map();
  let contatore = 0;

  const chiama = (metodo, dati = {}) => new Promise((bene, male) => {
    const id = `${marca}-${++contatore}`;
    attese.set(id, { bene, male });
    try {
      invia(JSON.stringify({ id, metodo, dati }));
    } catch (causa) {
      attese.delete(id);
      male(creaErrore('interno', NON_VA, causa));
    }
  });

  const su = (evento, funzione) => {
    const gruppo = ascolti.get(evento) ?? new Set();
    ascolti.set(evento, gruppo);
    gruppo.add(funzione);
    return () => gruppo.delete(funzione);
  };

  const consegna = (evento, dati) => {
    for (const funzione of [...(ascolti.get(evento) ?? [])]) {
      try {
        funzione(dati ?? {});
      } catch (errore) {
        // chi ascolta male non deve togliere l'evento agli altri
        suErrore(errore);
      }
    }
  };

  const rispondi = ({ id, ok, dati, errore }) => {
    const attesa = attese.get(id);
    if (!attesa) return;
    attese.delete(id);
    if (ok) attesa.bene(dati);
    else attesa.male(creaErrore(errore?.codice, errore?.messaggio));
  };

  const ricevi = (gruppo) => {
    for (const messaggio of gruppo) {
      if (messaggio.evento) consegna(messaggio.evento, messaggio.dati);
      else rispondi(messaggio);
    }
  };

  return Object.freeze({ chiama, su, ricevi });
}
