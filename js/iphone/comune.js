// Errori, controlli e il deposito dentro il browser: ciò che sul PC fa il servizio, qui lo fa la pagina.
export class Errore extends Error {
  constructor(codice, messaggio) {
    super(messaggio);
    this.codice = codice;
  }
}
export const DATI_NON_VALIDI = 'dati_non_validi', ASSENTE = 'non_disponibile', RETE = 'rete', ANNULLATO = 'annullato', RIFIUTATO = 'rifiutato', INTERNO = 'interno';
export const interrotta = () => new Errore(ANNULLATO, 'Operazione interrotta.');

export function testoDi(dati, nome, massimo, vuoto = false) {
  const v = dati?.[nome];
  if (typeof v !== 'string' || v.length > massimo || (!vuoto && !v.trim())) throw new Errore(DATI_NON_VALIDI, `${nome} è vuoto o troppo lungo.`);
  if (v.includes('\0')) throw new Errore(DATI_NON_VALIDI, `${nome} contiene caratteri rovinati.`);
  return v;
}
export function interoDi(dati, nome, minimo, massimo) {
  const v = dati?.[nome];
  if (!Number.isInteger(v) || v < minimo || v > massimo) throw new Errore(DATI_NON_VALIDI, `${nome} deve stare tra ${minimo} e ${massimo}.`);
  return v;
}

const TAVOLE = ['testi', 'chiavi'];
const attesa = (richiesta) => new Promise((bene, male) => {
  richiesta.onsuccess = () => bene(richiesta.result);
  richiesta.onerror = () => male(richiesta.error);
});

/** Un deposito IndexedDB. Ogni `lavoro` è una transazione sola: o riesce tutto o resta com'era. */
export function creaDeposito(nome = 'gold') {
  let aperto = null;
  const apri = () => {
    aperto ??= new Promise((bene, male) => {
      const r = indexedDB.open(nome, 1);
      r.onupgradeneeded = () => { for (const t of TAVOLE) if (!r.result.objectStoreNames.contains(t)) r.result.createObjectStore(t); };
      r.onsuccess = () => {
        r.result.onversionchange = () => { r.result.close(); aperto = null; };
        r.result.onclose = () => { aperto = null; }; // Safari può chiuderlo mentre l'app riposa
        bene(r.result);
      };
      r.onerror = () => male(r.error);
      r.onblocked = () => male(new Error('GOLD è aperto anche altrove.'));
    }).catch((e) => { aperto = null; throw e; });
    return aperto;
  };
  /** fai(tavola) riceve { leggi, scrivi, togli, chiavi }; può solo aspettare quelli, altrimenti la transazione si chiude. */
  async function lavoro(tavola, fai, scrive) {
    let tr;
    for (let prova = 0; ; prova += 1) {
      try {
        tr = (await apri()).transaction(tavola, scrive ? 'readwrite' : 'readonly');
        break;
      } catch (e) {
        aperto = null;
        if (prova) throw new Errore(INTERNO, 'Safari non mi lascia aprire i dati di GOLD. Chiudi e riapri; in navigazione privata non funziona.');
      }
    }
    const t = tr.objectStore(tavola);
    const fine = new Promise((bene, male) => {
      tr.oncomplete = bene;
      tr.onabort = () => male(tr.error);
    });
    fine.catch(() => {});
    try {
      const esito = await fai({ leggi: (k) => attesa(t.get(k)), scrivi: (k, v) => attesa(t.put(v, k)), togli: (k) => attesa(t.delete(k)), chiavi: (campo) => attesa(t.getAllKeys(campo)) });
      await fine;
      return esito;
    } catch (e) {
      try { tr.abort(); } catch { /* già chiusa */ }
      if (e instanceof Errore) throw e;
      throw new Errore(INTERNO, e?.name === 'QuotaExceededError' ? 'Non riesco a salvare: lo spazio sull’iPhone è finito.' : 'Non riesco a leggere o salvare i dati di GOLD.');
    }
  }
  return Object.freeze({ guarda: (tavola, fai) => lavoro(tavola, fai, false), cambia: (tavola, fai) => lavoro(tavola, fai, true) });
}
