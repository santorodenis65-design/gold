// Chi fa che cosa in una richiesta: chi gioca, che cosa si prende, che cosa si evita.
import { gruppoDi } from './cose.js';
import { nel, nemici } from './vocabolario.js';

const parole = (t) => new Set(t.split(' '));
const DI_SOLITO = Object.fromEntries(Object.entries({ giocatore: 'animale marino persona veicolo famoso', buono: 'cibo tesoro oggetto sport spaziale natura', cattivo: 'mostro insetto pericolo' }).flatMap(([ruolo, t]) => t.split(' ').map((g) => [g, ruolo])));
const INVECE = new Map(Object.entries({ giocatore: '👻 🐉 🤖 🧞 ⛄ 🐝 🦋 🐛 🪱 🐌 🐞 🐜', buono: '🎃 🐚 🪸 🦪 🌿', cattivo: '☄️ ⚫ 🌵 🌪️ 🔥 🌋 🪨 🦀 🐙 🪼 🦞 🦹 🚧 🟥 🪦' }).flatMap(([ruolo, t]) => t.split(' ').map((e) => [e, ruolo])));
/** Il ruolo che una cosa ha di solito. */
export const naturale = (cosa) => INVECE.get(cosa.emoji) ?? DI_SOLITO[gruppoDi(cosa)] ?? 'buono';
const VIVI = parole('animale marino insetto mostro persona famoso');
export const eVivo = (cosa) => VIVI.has(gruppoDi(cosa));
const CON_VERBO = parole('mi ti ci vi lo la li le'), eInfinito = (p) => /(?:are|ere|ire)$/.test(p?.w ?? '');

/** Il ruolo che la frase dà a una cosa, oppure null se non lo dice. */
function ruoloDetto({ cosa, p, dopo, poi }) {
  if (p.w === 'traffico' || dopo?.r === 'cattiv-' || (dopo?.w === 'come' && nemici(poi))) return 'cattivo';
  if (dopo?.w === 'a' && eInfinito(poi)) return 'giocatore';   // «aiuta la volpe a prendere le uova»
  if (dopo?.w === 'da' && eInfinito(poi) && (nel('contro', poi) || nel('preso', poi))) return nel('contro', poi) ? 'cattivo' : 'buono';   // «i fantasmi da evitare»
  if (p.verso) return p.verso === 'contro' ? 'cattivo' : 'buono';
  if (dopo?.w === 'contro') return 'giocatore';
  if (dopo?.w !== 'che' || !poi) return null;
  const n = naturale(cosa);
  if (CON_VERBO.has(poi.w)) return n === 'buono' ? null : 'cattivo';   // «zombie che ti inseguono»
  if (nel('arriva', poi)) return n === 'giocatore' ? 'cattivo' : null;   // «i cani che arrivano», «le stelle che cadono»
  if (n === 'giocatore' || nel('fuga', poi)) return 'giocatore';
  return !/no$/.test(poi.w) && (nel('contro', poi) || nel('preso', poi) || nel('muove', poi)) ? 'giocatore' : null;   // «una pizza che salta»
}
/** «un gatto che insegue i topi»: chi insegue gioca e chi scappa si prende. Un mostro, o chi insegue il protagonista, è invece il nemico. Rende posto nella frase → ruolo. */
function inseguimenti(dette, frase, gia) {
  return new Map(frase.flatMap((p, i) => {
    const preda = nel('insegue', p) && !CON_VERBO.has(frase[i - 1]?.w) ? dette.find((d) => d.i > i && d.i <= i + 3) : null, chi = dette.findLast((d) => d.i < i && d.i >= i - 4);
    if (!preda) return [];
    const nemico = Boolean(chi) && (naturale(chi.cosa) === 'cattivo' || gia.has(preda.cosa.emoji) || dette.some((d) => d.i < chi.i && d.cosa.emoji === preda.cosa.emoji));
    return [[preda.i, nemico ? 'giocatore' : 'buono'], ...(chi ? [[chi.i, nemico ? 'cattivo' : 'giocatore']] : [])];
  }));
}

/** { cose: { giocatore, buono, cattivo } per quelle dette, vietate: gli emoji che non si vogliono, altrove: quelli detti solo come posto o come tipo }. gia: cose che stanno già nel gioco e non cambiano posto da sole. */
export function ruoli(frase, gia = new Set()) {
  const dette = frase.flatMap((p, i) => (p.cosa ? [{ cosa: p.cosa, p, i, dopo: frase[i + p.quante], poi: frase[i + p.quante + 1] }] : []));
  const vietate = new Set(dette.filter((d) => d.p.nega).map((d) => d.cosa.emoji)), libere = dette.filter((d) => !d.p.altrove && !d.p.nega && !vietate.has(d.cosa.emoji));
  const corse = inseguimenti(libere, frase, gia), detto = (d) => corse.get(d.i) ?? ruoloDetto(d);
  const scelte = {}, usata = (c) => Object.values(scelte).some((d) => d.cosa.emoji === c.emoji), dai = (ruolo, d) => { scelte[ruolo] ??= d; };
  for (const d of libere) if (detto(d)) dai(detto(d), d);
  const altre = libere.filter((d) => !detto(d) && !gia.has(d.cosa.emoji));
  const tanti = (d) => gia.size > 0 && /^(?:i|gli|le|dei|degli|delle|tant[ie]|molt[ie]|altr[ie]|alcun[ie]|tantissim[ie])$/.test(frase[d.i - 1]?.w ?? '');   // «metti i lupi» in un gioco che c'è: sono nemici, chi gioca è uno solo
  for (const d of altre) if (!usata(d.cosa)) dai(naturale(d.cosa) === 'giocatore' && tanti(d) ? 'cattivo' : naturale(d.cosa), d);
  for (const d of altre.filter((x) => !usata(x.cosa) && naturale(x.cosa) !== 'buono')) dai(!scelte.giocatore ? 'giocatore' : !scelte.cattivo ? 'cattivo' : 'buono', d);   // «un cane e un gatto»: il secondo è il nemico
  const c = scelte.cattivo;
  if (c && !scelte.giocatore && !detto(c) && eVivo(c.cosa) && /^un[oa]?$/.test(frase[c.i - 1]?.w ?? '')) { scelte.giocatore = c; delete scelte.cattivo; }   // «un gioco con uno zombie»
  return { cose: Object.fromEntries(Object.entries(scelte).map(([k, d]) => [k, { nome: d.cosa.nome, emoji: d.cosa.emoji }])), vietate, altrove: new Set(dette.filter((d) => d.p.altrove).map((d) => d.cosa.emoji)) };
}
