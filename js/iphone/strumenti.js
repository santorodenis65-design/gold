// Ciò che le AI possono chiedere all'iPhone, con il diario di ogni azione.
import { ANNULLATO, DATI_NON_VALIDI, Errore, INTERNO, RIFIUTATO, interoDi, testoDi } from './comune.js';
import { chiediPermesso } from './dialoghi.js';

const DIARIO = 'interno/registro', VOCI = 500, TESTO = 2000;
const SEGRETI = /(sk-[a-z0-9_-]{8,}|bearer\s+[a-z0-9._-]{8,}|gh[pousr]_[a-z0-9]{8,}|github_pat_[a-z0-9_]{8,}|xox[a-z]-[a-z0-9-]{8,}|AIza[a-z0-9_-]{20,})/gi;
const DELLA_PAGINA = new Set(['crea_gioco', 'modifica_gioco']), REVERSIBILI = new Set(['timer', 'promemoria']);
const ALTRUI = 'In questa conversazione sono entrati testi scritti da altri: per questo chiedo prima di agire.';

export function creaRegistro(deposito, adesso = Date.now) {
  return Object.freeze({
    scrivi: (tipo, testo, esito) => deposito.cambia('testi', async (t) => {
      const pulito = testo.replace(SEGRETI, '[chiave nascosta]');
      const voce = { t: adesso(), tipo, testo: pulito.length > TESTO ? `${pulito.slice(0, TESTO)}…` : pulito, esito };
      await t.scrivi(DIARIO, [...((await t.leggi(DIARIO)) ?? []), voce].slice(-VOCI));
    }),
    leggi: async ({ quante = 200 } = {}) => ((await deposito.guarda('testi', (t) => t.leggi(DIARIO))) ?? []).slice(-quante).reverse(),
  });
}

/** Solo indirizzi https veri, senza nome e password nascosti dentro. */
export function sitoSicuro(scritto) {
  let u;
  try { u = new URL(scritto); } catch { throw new Errore(DATI_NON_VALIDI, 'Questo indirizzo non è valido.'); }
  if (u.protocol !== 'https:' || u.username || u.password) throw new Errore(DATI_NON_VALIDI, 'Apro solo indirizzi che cominciano con https://.');
  return u.href;
}

const chiaro = (nome, a) => (nome === 'promemoria' ? `${new Date(a.quando).toLocaleString('it-IT')}\n${a.testo}` : Object.entries(a).map(([k, v]) => `${k}: ${v}`).join('\n')) || '(nessun dettaglio)';

export function creaStrumenti({ registro, promemoria, python, evento, permesso = chiediPermesso, apriSito = (u) => window.open(u, '_blank', 'noopener,noreferrer') }) {
  const fili = new Map(), gia = new Map(), segnati = new Set();
  async function chiedi(dati) {
    if (await permesso(dati)) return;
    throw dati.segnale.aborted ? new Errore(ANNULLATO, 'Operazione interrotta.') : new Errore(RIFIUTATO, 'Il proprietario ha detto di no.');
  }
  const fanno = {
    crea_gioco: () => 'Il proprietario ha detto di sì.',
    modifica_gioco: () => 'Il proprietario ha detto di sì.',
    async python(a, { chiamata, lavoro, segnale }) {
      return JSON.stringify(await python.esegui(testoDi(a, 'codice', 200_000), { lavoro, segnale, uscita: (testo) => evento('strumento', { chiamata, testo }) }));
    },
    async timer(a) {
      const secondi = interoDi(a, 'secondi', 1, 86_400);
      await promemoria.metti(Date.now() + secondi * 1000, 0, typeof a.etichetta === 'string' && a.etichetta.trim() ? a.etichetta.slice(0, 80) : 'Il tempo è finito.', 'timer');
      return `Timer di ${secondi} secondi partito. Suona solo se GOLD resta aperto sullo schermo: dillo al proprietario.`;
    },
    async promemoria(a) {
      await promemoria.metti(interoDi(a, 'quando', 0, 2 ** 53 - 1), interoDi(a, 'ogni', 0, 7), testoDi(a, 'testo', 200));
      return 'Promemoria messo.';
    },
    async apri_sito(a, { segnale }) {
      const indirizzo = sitoSicuro(testoDi(a, 'indirizzo', 2000));
      await chiedi({ titolo: 'Aprire questo sito?', spiegazione: 'GOLD vuole aprire Safari su questo indirizzo.', contenuto: indirizzo, verbo: 'Sì, apri', fai: () => apriSito(indirizzo), segnale });
      return 'Sito aperto.';
    },
  };

  async function esegui(r, segnale) {
    let a = null;
    try { a = JSON.parse(r.argomenti); } catch { /* detto sotto */ }
    if (!Object.hasOwn(fanno, r.nome) || typeof a !== 'object' || a === null || Array.isArray(a)) throw new Errore(DATI_NON_VALIDI, `Argomenti non validi per ${r.nome}, o strumento sconosciuto.`);
    if (r.cauto === true || r.letto === true) segnati.add(r.lavoro);
    if (DELLA_PAGINA.has(r.nome) || (segnati.has(r.lavoro) && REVERSIBILI.has(r.nome))) {
      await chiedi({ titolo: `GOLD vuole usare: ${r.nome.replace('_', ' ')}`, spiegazione: ALTRUI, contenuto: chiaro(r.nome, a), segnale });
    }
    return fanno[r.nome](a, { chiamata: r.chiamata, lavoro: r.lavoro, segnale });
  }

  async function prova(r) {
    const stop = new AbortController();
    fili.set(r.chiamata, stop);
    let esito;
    try {
      esito = { ok: true, testo: await esegui(r, stop.signal) };
    } catch (e) {
      if (!(e instanceof Errore)) console.error(e);
      esito = e instanceof Errore ? { ok: false, testo: e.message, codice: e.codice } : { ok: false, testo: 'Qualcosa non ha funzionato dentro GOLD.', codice: INTERNO };
    } finally {
      fili.delete(r.chiamata);
    }
    await registro.scrivi(r.nome, String(r.argomenti ?? ''), esito.ok ? (DELLA_PAGINA.has(r.nome) ? 'permesso dato' : 'fatto') : esito.codice).catch(console.error);
    return esito;
  }

  return Object.freeze({
    /** La stessa chiamata non si ripete mai due volte. */
    usa(r) {
      for (const [nome, massimo] of [['chiamata', 300], ['nome', 40], ['lavoro', 100]]) testoDi(r, nome, massimo);
      if (!gia.has(r.chiamata)) gia.set(r.chiamata, prova(r));
      if (gia.size > 256) gia.delete(gia.keys().next().value);
      return gia.get(r.chiamata);
    },
    ferma: (chiamata) => fili.get(chiamata)?.abort(),
  });
}
