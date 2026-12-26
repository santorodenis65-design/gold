// Conversazioni e memoria: testi con un nome, dentro l'iPhone.
import { DATI_NON_VALIDI, Errore, testoDi } from './comune.js';

const NOME = /^[a-z0-9][a-z0-9_-]{0,63}$/, MASSIMO = 8 * 2 ** 20, RACCOLTE = new Set(['conversazioni', 'memoria']);

export function creaArchivio(deposito, adesso = Date.now) {
  const chiave = ({ raccolta, nome }) => {
    if (!RACCOLTE.has(raccolta) || typeof nome !== 'string' || !NOME.test(nome)) throw new Errore(DATI_NON_VALIDI, 'Nome di file non valido.');
    return `${raccolta}/${nome}`;
  };
  let ultimo = 0;
  return Object.freeze({
    /** I nomi, dal più recente. */
    async elenco({ raccolta }) {
      if (!RACCOLTE.has(raccolta)) throw new Errore(DATI_NON_VALIDI, 'Nome di raccolta non valido.');
      const inizio = `${raccolta}/`;
      const voci = await deposito.guarda('testi', async (t) => {
        const chiavi = await t.chiavi(IDBKeyRange.bound(inizio, `${inizio}\uffff`));
        return Promise.all(chiavi.map(async (k) => [k, (await t.leggi(k)).quando]));
      });
      return voci.sort((a, b) => b[1] - a[1]).map(([k]) => k.slice(inizio.length));
    },
    leggi: async (d) => { const k = chiave(d); return (await deposito.guarda('testi', (t) => t.leggi(k)))?.testo ?? null; },
    async scrivi(d) {
      const k = chiave(d), testo = testoDi(d, 'testo', MASSIMO, true);
      ultimo = Math.max(adesso(), ultimo + 1); // due scritture nello stesso istante restano in ordine
      await deposito.cambia('testi', (t) => t.scrivi(k, { testo, quando: ultimo }));
    },
    async elimina(d) {
      const k = chiave(d);
      return deposito.cambia('testi', async (t) => {
        const cera = await t.leggi(k) !== undefined;
        await t.togli(k);
        return cera;
      });
    },
  });
}
