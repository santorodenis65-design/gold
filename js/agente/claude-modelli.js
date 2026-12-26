// I modelli di Claude tra cui scegliere.
import { prezzoAParole } from './claude-prezzi.js';
import { PREDEFINITO } from './claude-richiesta.js';

const FAMIGLIE = Object.freeze({ opus: 'bravo in tutto', sonnet: 'veloce e capace', haiku: 'velocissimo, per cose semplici', fable: 'il più potente, più lento' });
const ORDINE = Object.keys(FAMIGLIE);
const FISSI = Object.freeze([
  { id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', line: 'opus' }, { id: 'claude-sonnet-5-6', display_name: 'Claude Sonnet 5.6', line: 'sonnet' },
  { id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', line: 'haiku' }, { id: 'claude-fable-5-2', display_name: 'Claude Fable 5.2', line: 'fable' },
]);

const voce = ({ id, display_name, line }) => ({ id, nome: display_name, livello: FAMIGLIE[line], prezzo: prezzoAParole(id, PREDEFINITO), consigliato: id === PREDEFINITO });
const consigliatoPrima = (a, b) => ORDINE.indexOf(a.line) - ORDINE.indexOf(b.line) || (b.id === PREDEFINITO) - (a.id === PREDEFINITO);

function scegli(tutti) {
  const attivi = tutti.filter((m) => m.lifecycle === 'active' && Object.hasOwn(FAMIGLIE, m.line ?? ''));
  const recente = (famiglia) => attivi.filter((m) => m.line === famiglia).reduce((a, b) => (!a || b.created_at > a.created_at ? b : a), null);
  const nuovi = new Set(ORDINE.map(recente));
  return attivi.filter((m) => nuovi.has(m) || m.id === PREDEFINITO).sort(consigliatoPrima);
}

/** Il più nuovo di ogni famiglia, più quello consigliato. Se l'elenco vero non arriva vale quello fisso. */
export async function elencoModelli(creaCliente, avvisa) {
  try {
    const { cliente } = await creaCliente();
    const tutti = [];
    for await (const m of cliente.models.list({ limit: 100 })) tutti.push(m);
    const scelti = scegli(tutti);
    if (scelti.length) return scelti.map(voce);
  } catch (e) {
    avvisa(`Non riesco a leggere i modelli di Claude, uso l'elenco fisso: ${e?.message ?? e}`);
  }
  return FISSI.map(voce);
}
