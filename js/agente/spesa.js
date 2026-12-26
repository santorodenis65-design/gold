// Quanto si è speso, mese per mese e servizio per servizio. Si contano nanodollari interi: niente errori di decimali.
import { creaFoglio } from './memoria.js';

const NANO = 1e9;
const LIMITE = 20;
const LIMITE_MASSIMO = 100_000;
const MESI_TENUTI = 24;
const SERVIZI = Object.freeze(['telefono', 'claude', 'chatgpt']);
const ZERO = Object.freeze({ nano: 0, gettoni: 0 });

const eOggetto = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const positivo = (v) => Number.isFinite(v) && v >= 0;
const numero = (n, decimali) => n.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali, useGrouping: 'always' });
const erroreDati = (messaggio) => Object.assign(new Error(messaggio), { codice: 'dati_non_validi' });
const eLimite = (v) => positivo(v) && v <= LIMITE_MASSIMO;
const eMese = (m) => eOggetto(m) && Object.values(m).every((s) => eOggetto(s) && positivo(s.nano) && positivo(s.gettoni) && positivo(s.stimati ?? 0));
const valido = (d) => eOggetto(d) && d.versione === 1 && eLimite(d.limite) && eOggetto(d.mesi) && Object.values(d.mesi).every(eMese);

/** Una voce per aggiungi(), da ciò che rende un'AI: la stima serve solo quando il prezzo vero non si conosce. */
export const comeSpesa = (servizio, { usd, stima, gettoni }) => ({ servizio, usd, ...(usd === null && positivo(stima) ? { stima } : {}), gettoni });

export const inDollari = (usd) => (usd > 0 && usd < 0.005 ? 'meno di 0,01' : numero(usd, 2));

/** Un numero, oppure un oggetto: vale "totale" se c'è, altrimenti la somma dei suoi numeri. */
function contaGettoni(gettoni) {
  if (positivo(gettoni)) return Math.round(gettoni);
  if (!eOggetto(gettoni)) return 0;
  if (positivo(gettoni.totale)) return Math.round(gettoni.totale);
  return Object.values(gettoni).filter(positivo).reduce((a, b) => a + Math.round(b), 0);
}

function conSpesa(dati, mese, { servizio, usd, stima, gettoni }) {
  const delMese = dati.mesi[mese] ?? {};
  const prima = delMese[servizio] ?? ZERO;
  const senzaPrezzo = () => ({ ...prima, gettoni: prima.gettoni + contaGettoni(gettoni), ...(positivo(stima) ? { stimati: (prima.stimati ?? 0) + Math.round(stima * NANO) } : {}) });
  const dopo = positivo(usd) ? { ...prima, nano: prima.nano + Math.round(usd * NANO) } : senzaPrezzo();
  const mesi = { ...dati.mesi, [mese]: { ...delMese, [servizio]: dopo } };
  const tenuti = Object.keys(mesi).sort().slice(-MESI_TENUTI);
  return { ...dati, mesi: Object.fromEntries(tenuti.map((m) => [m, mesi[m]])) };
}

const somma = (mese, campo) => Object.values(mese).reduce((n, s) => n + (s[campo] ?? 0), 0);

function leggibile(dati, mese) {
  const delMese = dati.mesi[mese] ?? {};
  const nano = somma(delMese, 'nano');
  const limite = Math.round(dati.limite * NANO);
  const gettoniSenzaPrezzo = somma(delMese, 'gettoni');
  const stimati = somma(delMese, 'stimati'); // ciò di cui non si sa il prezzo conta lo stesso per il limite, come se fosse il più caro
  const contati = nano + stimati;
  const frasi = [
    `Questo mese: ${inDollari(nano / NANO)} dollari su ${numero(dati.limite, Number.isInteger(dati.limite) ? 0 : 2)}`,
    ...(gettoniSenzaPrezzo ? [`In più ${numero(gettoniSenzaPrezzo, 0)} gettoni di cui non conosco il prezzo${stimati ? `: li conto come circa ${inDollari(stimati / NANO)} dollari` : ''}`] : []),
    ...(dati.ripartito === mese ? ['Il conto è ripartito da zero questo mese, perché il file era rovinato'] : []),
  ];
  return {
    mese, usd: nano / NANO, limite: dati.limite, rimasto: Math.max(0, limite - contati) / NANO, superato: contati >= limite, gettoniSenzaPrezzo,
    ...(stimati ? { stimato: stimati / NANO } : {}),
    servizi: Object.fromEntries(Object.entries(delMese).map(([s, v]) => [s, { usd: v.nano / NANO, gettoniSenzaPrezzo: v.gettoni }])),
    testo: frasi.length > 1 ? `${frasi.join('. ')}.` : frasi[0],
  };
}

/** Da un file rovinato si salva almeno il limite scelto dal proprietario. */
function limiteDa(testo) {
  const limite = Number(/"limite"\s*:\s*(\d+(?:\.\d+)?)/.exec(testo)?.[1]);
  return eLimite(limite) ? limite : LIMITE;
}

export function creaSpesa({ nativo, adesso = Date.now, avvisa = console.warn }) {
  const meseOra = () => {
    const d = new Date(adesso());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const vuoto = { versione: 1, limite: LIMITE, mesi: {} };
  const recupera = (testo) => ({ ...vuoto, limite: limiteDa(testo), ripartito: meseOra() });
  const foglio = creaFoglio({ nativo, nome: 'spesa', vuoto, valido, avvisa, recupera });
  const aggiorna = (cambia) => foglio.cambia((prima) => {
    const dati = cambia(prima);
    return { dati, esito: leggibile(dati, meseOra()) };
  });

  return {
    /** {servizio, usd, stima, gettoni}: con usd null (prezzo sconosciuto) si contano i gettoni e, per il limite, la stima. Rende lo stato. */
    async aggiungi(voce) {
      if (!SERVIZI.includes(voce.servizio)) throw erroreDati(`Servizio sconosciuto: ${voce.servizio}.`);
      return aggiorna((dati) => conSpesa(dati, meseOra(), voce));
    },
    /** {mese, usd, limite, rimasto, superato, gettoniSenzaPrezzo, servizi, testo}, e stimato se c'è una spesa di cui non si conosce il prezzo. */
    stato: async () => leggibile(await foglio.leggi(), meseOra()),
    async cambiaLimite(dollari) {
      if (!eLimite(dollari)) throw erroreDati('Scrivi un limite in dollari, da 0 a 100.000.');
      return aggiorna((dati) => ({ ...dati, limite: Math.round(dollari * 100) / 100 }));
    },
    /** [{mese, usd}], dal più recente. */
    async mesi() {
      const { mesi } = await foglio.leggi();
      return Object.keys(mesi).sort().reverse().map((mese) => ({ mese, usd: somma(mesi[mese], 'nano') / NANO }));
    },
  };
}
