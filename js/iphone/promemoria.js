// Promemoria e timer. Un'app web chiusa non può suonare: suonano con GOLD aperto, gli altri si vedono appena lo si riapre.
import { ASSENTE, DATI_NON_VALIDI, Errore } from './comune.js';

const CHIAVE = 'interno/promemoria', QUANTI = 100, DOPO = 600_000, LONTANO = 366 * 86_400_000;

/** La prossima volta dopo adesso, alla stessa ora dell'orologio anche quando cambia l'ora legale. */
export function prossimo(quando, ogni, adesso) {
  const g = new Date(quando);
  while (g.getTime() <= adesso) g.setDate(g.getDate() + ogni);
  return g.getTime();
}

/** avvisa(titolo, testo, inRitardo) → Promise<vero se va ripetuto tra dieci minuti> */
export function creaPromemoria({ deposito, avvisa, adesso = Date.now }) {
  let coda = Promise.resolve();
  const leggi = async () => (await deposito.guarda('testi', (t) => t.leggi(CHIAVE))) ?? [];
  const cambia = (fai) => deposito.cambia('testi', async (t) => {
    const nuove = fai((await t.leggi(CHIAVE)) ?? []);
    if (nuove) await t.scrivi(CHIAVE, nuove);
  });
  async function metti(quando, ogni, testo, che = 'promemoria') {
    const ora = adesso();
    if (![0, 1, 7].includes(ogni)) throw new Errore(DATI_NON_VALIDI, 'Si può ripetere solo ogni giorno o ogni settimana.');
    if (!(quando > ora && quando <= ora + LONTANO)) throw new Errore(DATI_NON_VALIDI, 'Il momento deve essere nel futuro, entro un anno.');
    await cambia((voci) => {
      if (voci.length >= QUANTI) throw new Errore(DATI_NON_VALIDI, 'Ci sono già troppi promemoria: togline qualcuno.');
      return [...voci, { id: crypto.randomUUID(), quando, ogni, testo, che }];
    });
  }
  const inMostra = new Set();
  /** Mostra quelli arrivati, uno alla volta. Ognuno si toglie solo dopo che è stato visto: se GOLD si chiude prima, torna alla riapertura. */
  async function giro() {
    const ora = adesso();
    for (const v of (await leggi()).filter((x) => x.quando <= ora && !inMostra.has(x.id))) {
      inMostra.add(v.id);
      coda = coda.then(async () => {
        const ancora = await avvisa(v.che === 'timer' ? 'Tempo scaduto' : 'Promemoria', v.testo, ora - v.quando > 120_000 ? v.quando : null);
        const poi = adesso();
        await cambia((voci) => voci.flatMap((x) => (x.id !== v.id ? [x] : [
          ...(ancora ? [{ ...x, id: crypto.randomUUID(), quando: poi + DOPO, ogni: 0 }] : []),
          ...(x.ogni ? [{ ...x, quando: prossimo(x.quando, x.ogni, poi) }] : []),
        ])));
      }).catch(console.error).finally(() => inMostra.delete(v.id));
    }
  }
  return Object.freeze({
    metti,
    giro,
    elenco: async () => (await leggi()).map(({ id, quando, ogni, testo }) => ({ id, quando, ogni, testo })).sort((a, b) => a.quando - b.quando),
    togli: ({ id }) => cambia((voci) => {
      const restano = voci.filter((v) => v.id !== id);
      if (restano.length === voci.length) throw new Errore(ASSENTE, 'Questo promemoria non c’è più.');
      return restano;
    }),
  });
}
