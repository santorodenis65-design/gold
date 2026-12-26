// I numeri di un gioco detti a parole: quanto è difficile, quante vite, quanti nemici, la regola speciale.
import { naturale } from './ruoli.js';
import { CIFRE, nel, nemici, parteDelGioco, piano, valoreDi } from './vocabolario.js';

const stringi = (v, a, b) => Math.min(b, Math.max(a, v)), cifra = (t) => CIFRE[t] ?? Number(t);
const DURO = { facile: { velocita: -1, densita: -1, crescita: 1, vite: 5 }, difficile: { velocita: 1, densita: 1, crescita: 3, vite: 2 } };
const PIU_O_MENO = { piu: 1, meno: -1, troppi: -1, troppe: -1, troppo: -1, troppa: -1 }, MOLTO = new Set(['molto', 'tanto']);
const senzaApostrofi = (testo) => piano(testo).replace(/['’`´]/g, ' ').replace(/\s+/g, ' ');

// ---- vite ----
const VITE = /\b(?:altr[ae] )?(\d{1,4}|un|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)(?: sola| altr[ae])? vit[ae]\b/;
const SE_SUCCEDE = '\\b(?:ogni|quando|appena|perd\\w*|pers[oa]|se (?:prend|raccol|mang)\\w*|dopo (?:\\d+|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|quindici|venti))\\b';
/** «quando perdo una vita», «una vita extra ogni 10 stelle»: le vite stanno in una regola. «5 vite e ogni 10 stelle lo scudo» no. */
const VITA_IN_REGOLA = new RegExp(`${SE_SUCCEDE}[^.,;]*\\bvit[ae]\\b|\\bvit[ae]\\b(?:(?! (?:e|ma|poi) )[^.,;])*${SE_SUCCEDE}`), FUORI_REGOLA = / (?:e|ma|poi) (?:\w+ )?(?:(?:[3-9]|tre|quattro|cinque) vite|una vita sola|una sola vita)\b/, UNA_IN_PIU = /\b(?:dammi|dacci|metti|mettimi|mettici|regalami) una vita\b(?! sola)/;
/** «con tre vite» → 3; «aggiungi due vite» e «togli una vita» partono da `prima`. null se non se ne parla. cambia: si parla di un gioco che c'è già, e «dammi una vita» ne vuole una in più. */
function contaVite(t, prima, cambia) {
  const m = VITE.exec(t);
  if (!m) return null;
  const n = cifra(m[1]), regalo = cambia && (UNA_IN_PIU.test(t) || (n < prima && /\b(?:dammi|dacci|regalami)\b/.test(t) && !/\bsol(?:o|a|e|tanto)\b/.test(t)));   // chi ha tre vite e dice «dammi due vite» ne vuole due in più
  const altre = regalo || /\b(?:aggiung\w*|altr[ae]|extra|in piu)\b/.test(t), via = /\b(?:togli\w*|leva\w*|in meno)\b/.test(t);
  return stringi(altre || via ? prima + (via ? -n : n) : n, 1, 5);
}
/** «più vite», «le vite sono poche», «raddoppia le vite». d: { n, verbo } da dosi(). */
const altreVite = ({ n, verbo }, prima) => stringi(/^(?:raddopp|triplic)/.test(verbo) ? prima * (/^t/.test(verbo) ? 3 : 2) : /^dimezz/.test(verbo) ? Math.ceil(prima / 2) : prima + n, 1, 5);

/** «più grande», «troppo grande» → 1, -1, 0 se non se ne parla. */
const quanto = (frase, chi) => frase.reduce((n, p, i) => n || (chi(p) ? PIU_O_MENO[frase[i - 1]?.w] ?? 0 : 0), 0);
export const GRANDI = /^(?:grand[ei]|gross[oiae]|enorm[ei])$/, PICCOLI = /^(?:piccol[oiae]|minuscol[oiae])$/;
/** «nemici», «ostacoli», «traffico», «cose»: ciò che si evita, senza dire che cos'è. */
export const generici = (p) => nemici(p) || /^(?:traffico|ostacol[oi]|pericol[oi]|cose|roba|oggetti)$/.test(p?.w ?? '');
/** «più grande» → 1, «più piccolo» e «troppo grande» → -1, 0 se non se ne parla. */
export const misura = (frase) => quanto(frase, (p) => GRANDI.test(p.w)) - quanto(frase, (p) => PICCOLI.test(p.w));
/** Chi diventa più grande con la sorpresa «gigante»: dipende dal gioco. */
export const CRESCE = Object.freeze({ raccogli: 'giocatore', corri: 'giocatore', corsie: 'giocatore', spara: 'cattivo', serpente: 'buono' });
const PARTI_CHE_CRESCONO = { mattoncini: /^pall/, pila: /^(?:blocc|pezz)/ }, PEZZO = new Set(['e', 'ma', 'poi', 'pero']), TUTTO = /^tutt/;
export const PROTAGONISTA = /^(?:protagonist|personaggi|giocator|eroe)/;
/** true se ciò di cui si dice la grandezza in questo gioco può crescere, o se non si dice che cosa. «fai i ragni più grandi» no, dove cresce solo il cane. */
export function cresceQui(frase, scheda) {
  const dove = frase.findIndex((p, i) => (GRANDI.test(p.w) || PICCOLI.test(p.w)) && PIU_O_MENO[frase[i - 1]?.w]);
  const fine = frase.findIndex((p, i) => i > dove && PEZZO.has(p.w)), pezzo = frase.slice(frase.slice(0, dove).findLastIndex((p) => PEZZO.has(p.w)) + 1, fine < 0 ? undefined : fine), chi = CRESCE[scheda.meccanica];
  const nominate = pezzo.filter((p) => p.cosa || generici(p) || PROTAGONISTA.test(p.w) || /^premi/.test(p.w) || parteDelGioco(scheda.meccanica, p.w));
  const cresce = (p) => PARTI_CHE_CRESCONO[scheda.meccanica]?.test(p.w) || (generici(p) ? chi === 'cattivo' : PROTAGONISTA.test(p.w) ? chi === 'giocatore' : /^premi/.test(p.w) ? chi === 'buono' : Boolean(chi) && scheda[chi].emoji === p.cosa?.emoji);
  return !nominate.length || nominate.some(cresce) || pezzo.some((p) => TUTTO.test(p.w));
}
/** Come misura(), ma 0 se si parla di una cosa che in questo gioco non può crescere. */
export function crescita(frase, scheda) {
  const n = misura(frase);
  return n && cresceQui(frase, scheda) ? n : 0;
}

// ---- più e meno di ciò che c'è già ----
const QUANTI = new Map(Object.entries({
  1: 'piu altri altre tanti tante molti molte po qualche alcuni alcune aggiungi aggiungici aggiungere', 2: 'tantissimi tantissime raddoppia raddoppiami triplica', '-1': 'meno troppi troppe troppo troppa pochi poche poco poca', '-2': 'pochissimi pochissime dimezza',
}).flatMap(([n, t]) => t.split(' ').map((w) => [w, Number(n)])));
const LEGGERE = new Set('il lo la l i gli le di d dei degli delle del dello della'.split(' '));
const UNO = /^(?:un|una|uno)$/, VUOTE = new Set('un una uno bel altro altra ancora anche pure tutti tutte mi ci per favore piacere ora adesso subito'.split(' ')), NEUTRI = new Set(['po', 'qualche', 'alcuni', 'alcune']), pochi = (w) => /^poc(?:h|[oa]$)/.test(w ?? '');
/** «togli un bel po’ di ragni»: il «togli» vale per questa cosa. In «togli la musica e metti più ragni» no. k: il posto della quantità. */
function siLeva(frase, i, k) {
  const l = frase.slice(0, k).findLastIndex((p) => nel('leva', p)), elenco = NEUTRI.has(frase[k].w);   // «togli un po’ di ragni e un po’ di ossa»
  return l >= 0 && (frase[i].nega || frase.slice(l + 1, k).every((p) => LEGGERE.has(p.w) || QUANTI.has(p.w) || VUOTE.has(p.w) || (elenco && (p.w === 'e' || p.cosa || generici(p)))));
}
/**
 * Quanti se ne vogliono in più o in meno della cosa al posto i, e la parola che lo dice: «più topi» 1, «troppi topi» -1, «togli un po’ di topi» -1, «raddoppia i topi» 2. null se non lo dice.
 * nuovo: il gioco non c'è ancora, e «i topi sono pochi» lo descrive; di un gioco che c'è già è una lamentela.
 */
function dose(frase, i, nuovo) {
  const w = (k) => frase[k]?.w, fine = i + frase[i].quante;
  if (w(fine) === 'in' && ['piu', 'meno'].includes(w(fine + 1))) return { n: siLeva(frase, i, i) ? -1 : PIU_O_MENO[w(fine + 1)], dove: fine + 1 };   // «qualche topo in meno», «togli i topi in più»
  if (w(fine) === 'sono' && /^(?:tropp|poch)[ie]$/.test(w(fine + 1) ?? '')) return { n: pochi(w(fine + 1)) && !nuovo ? 1 : -1, dove: fine + 1 };   // «i topi sono pochi»: ne vuole di più
  let k = i - 1;
  while (LEGGERE.has(w(k))) k--;
  if (UNO.test(w(k) ?? '') && !nuovo && frase.filter((p) => p.cosa).length === 1) return nel('leva', frase[k - 1]) ? { n: -1, dove: k } : /^aggiung/.test(w(k - 1) ?? '') ? { n: 1, dove: k } : null;   // «togli un ragno»: gli altri restano
  if (/^altr[ie]$/.test(w(k) ?? '') && /^(?:i|gli|le)$/.test(w(k - 1) ?? '')) return null;   // «le altre macchine più lente»
  const prima = frase.slice(Math.max(0, k - 4), Math.max(0, k)), non = prima.some((p) => p.w === 'non'), n = w(k) === 'abbastanza' && non ? 1 : QUANTI.get(w(k));
  if (!n || (non && ['piu', 'altri', 'altre'].includes(w(k)))) return null;   // «non voglio più topi»: non ne vuole nessuno
  if (siLeva(frase, i, k) || (non && n > 0 && w(k) !== 'abbastanza')) return { n: -Math.abs(n), dove: k };
  const mancano = pochi(w(k)) && (w(k - 1) === 'un' || (!nuovo && (['sono', 'ee'].includes(w(k - 1)) || frase.some((p) => /^tropp/.test(p.w)))));   // «ci sono pochi topi», «c’è poco traffico», «troppi ragni e poche ossa», «un poco di traffico»
  return { n: mancano ? 1 : n, dove: k };
}
/**
 * Di che cosa se ne vogliono di più o di meno. base: la scheda del gioco che c'è, null per uno nuovo.
 * → { cattivo, buono: quanti in più o in meno, vite: { n, verbo } o null, legate: i posti delle parole già lette }
 */
export function dosi(frase, base) {
  const nuovo = !base, legate = new Set(), v = frase.findIndex((p) => nel('vita', p)), dv = v < 0 ? null : dose(frase, v, nuovo), esito = { cattivo: 0, buono: 0, vite: dv && { n: dv.n, verbo: frase[dv.dove].w } };
  let ultima = null;   // «più topi e carote»: vale anche per le carote
  if (dv) legate.add(dv.dove);
  if (frase.some((p) => p.w === 'invece' || p.w === 'posto' || nel('scambia', p) || nel('diventa', p))) return { ...esito, legate };
  frase.forEach((p, i) => {
    const generico = generici(p), daPrendere = frase[i + 1]?.w === 'da' && nel('preso', frase[i + 2]), chi = generico ? (daPrendere ? 'buono' : 'cattivo') : /^premi/.test(p.w) ? 'buono' : base && p.cosa && ['cattivo', 'buono'].find((k) => base[k].emoji === p.cosa.emoji);
    if (!chi) return;
    const d = dose(frase, i, nuovo) ?? (frase[i - 1]?.w === 'e' ? ultima : null);
    if (!d) return;
    esito[chi] ||= d.n;
    legate.add(d.dove);
    if (/^(?:piu|meno)$/.test(frase[d.dove].w) && /^(?:molt|tant)/.test(frase[d.dove - 1]?.w ?? '')) legate.add(d.dove - 1);   // «molte più ossa»
    if ((generico && p.w !== 'traffico') || !p.cosa) legate.add(i);   // il traffico sono sempre le auto
    ultima = d;
  });
  return { ...esito, legate };
}
const PIOGGIA = Object.freeze({ quando: 'ogni_15_secondi', allora: 'pioggia_di_buoni' }), ONDATA = Object.freeze({ quando: 'ogni_15_secondi', allora: 'ondata_di_cattivi' }), NESSUNA = Object.freeze({ quando: 'mai', allora: 'niente' });
/** I campi della scheda che lo fanno: i cattivi riempiono lo schermo o arrivano a ondate, le cose buone piovono ogni tanto. da: la scheda di adesso; se ha già una regola speciale, quella resta e lo schermo si riempie. */
function conDosi({ cattivo, buono }, da) {
  const piove = da.allora === PIOGGIA.allora, aOnde = da.allora === ONDATA.allora, libera = (da.quando ?? 'mai') === 'mai';
  const onda = cattivo > 0 && (libera || aOnde) && (da.densita === 5 || buono < 0), pioggia = buono > 0 && libera, basta = (cattivo < 0 && aOnde) || (buono < 0 && piove && !onda);
  const passi = (!onda && !(cattivo < 0 && aOnde) && cattivo) || (!pioggia && !(buono < 0 && piove) && buono) || 0;
  return { ...(onda ? ONDATA : pioggia ? PIOGGIA : basta ? NESSUNA : {}), ...(passi ? { densita: stringi(da.densita + passi, 1, 5) } : {}) };
}

/** Che verso ha una richiesta di difficoltà: «non troppo difficile» e «è troppo difficile» vogliono dire più facile. In un gioco che c'è già, «per una bambina» sì, «metti una bambina» no: è chi gioca. */
function versoDi(frase, base, scelta) {
  const uno = (nome) => frase.find((p) => nel(nome, p) && (!base || !p.cosa || p.altrove)), f = uno('facile') ?? uno('facilissimo'), d = uno('difficile') ?? uno('difficilissimo');
  if (d) return d.contrario ? 'facile' : 'difficile';
  if (f) return f.contrario ? 'difficile' : 'facile';
  if (base) return null;
  return frase.some((p) => p.altrove && nel('piccini', p)) ? 'facile' : { facile: 'facile', difficile: 'difficile' }[scelta] ?? null;   // «per mia nonna»
}

/** Quanto deve essere difficile: numeri assoluti per un gioco nuovo, spostamenti per uno che c'è già (base). */
export function livelli(frase, testo, base, scelta) {
  const verso = versoDi(frase, base, scelta), forte = frase.some((p) => nel('facilissimo', p) || nel('difficilissimo', p)) ? 2 : 1, duro = DURO[verso], esito = {}, da = { velocita: 3, densita: 3, vite: 3, ...base }, quanti = dosi(frase, base);
  for (const campo of ['velocita', 'densita']) {
    const i = frase.findIndex((x, k) => valoreDi(campo, x.w) && !quanti.legate.has(k)), p = frase[i], n = p && Number(valoreDi(campo, p.w)), alRovescio = p?.contrario;
    if (p && base) esito[campo] = stringi(da[campo] + Math.sign(n - 3) * (alRovescio ? -1 : 1) * (MOLTO.has(frase[i - 2]?.w) ? 2 : 1), 1, 5);
    else if (p) esito[campo] = alRovescio ? 6 - n : n;
    else if (duro) esito[campo] = stringi(da[campo] + duro[campo] * forte, 1, 5);
  }
  if (duro) { esito.crescita = duro.crescita; esito.vite = verso === 'difficile' && forte === 2 ? 1 : duro.vite; }
  if (quanti.cattivo || quanti.buono) Object.assign(esito, conDosi(quanti, da));
  const t = senzaApostrofi(testo), vite = VITA_IN_REGOLA.test(t) && !FUORI_REGOLA.test(t) ? null : contaVite(t, da.vite, Boolean(base)) ?? (quanti.vite && altreVite(quanti.vite, da.vite));
  if (vite) esito.vite = vite;
  return esito;
}

// ---- quando di più non si può ----
const LIMITI = {
  velocita: ['va già al massimo della velocità', 'va già pianissimo'], densita: ['lo schermo è già pieno', 'lo schermo è già quasi vuoto'], vite: ['hai già cinque vite, di più non si può', 'hai già una vita sola'],
};
/** Ciò che si chiede ma c'è già: ['va già al massimo della velocità']. Vuoto se almeno una cosa chiesta si può ancora fare. */
export function alLimite(frase, testo, base) {
  const prima = { ...base, velocita: 3, densita: 3, vite: 3 }, voluti = livelli(frase, testo, prima, 'normale'), ora = livelli(frase, testo, base, 'normale');
  const chiesti = Object.keys(LIMITI).filter((k) => voluti[k] !== undefined && voluti[k] !== 3);
  return chiesti.some((k) => (ora[k] ?? base[k]) !== base[k]) ? [] : chiesti.map((k) => LIMITI[k][voluti[k] > 3 ? 0 : 1]);
}

// ---- la regola speciale ----
const PRESE = '(?:quando|se|appena|ogni volta che) (?:(?:ne|mi|io|tu) )?(?:prend|raccol|raccog|mang|pigli|acchiapp|cattur|arriv|colpisc|elimin)\\w*(?: a)?';
const OGNI = new RegExp(`\\b(?:ogni|dopo|${PRESE}) (\\d{1,4}|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|quindici|venti)\\b(?: (second|minut))?`), OGNI_TANTO = /\bogni (?:tanto|poco)\b/;
/** Ciò che arriva, piove o spunta: «ogni 10 secondi piovono stelle». null se non arriva niente. */
export function cheArriva(frase) {
  const v = frase.findIndex((p) => nel('arriva', p)), eCosa = (p) => nemici(p) || (p.cosa && !p.nega);
  return (v < 0 ? null : frase.slice(v).find(eCosa) ?? frase.slice(0, v).findLast(eCosa)) ?? null;
}
/** Ciò che arriva dice se è una pioggia o un'ondata. chi: { buono, cattivo } del gioco. */
function arrivo(frase, chi) {
  const p = cheArriva(frase), detta = (c) => c && p.cosa?.emoji === c.emoji;
  if (!p) return null;
  return nemici(p) || detta(chi.cattivo) || (!detta(chi.buono) && naturale(p.cosa) !== 'buono') ? 'ondata_di_cattivi' : 'pioggia_di_buoni';
}
const TOGLIE_VITA = /\b(?:togli\w*|leva\w*|meno)\b[^.,;]*\bvit[ae]\b/;
/** «ogni 10 stelle punti doppi» → { quando, allora }; null dove non se ne parla. allora: quello trovato tra le parole. chi: { buono, cattivo } del gioco. */
export function regola(testo, allora, frase, chi) {
  const t = piano(testo), n = OGNI.exec(t), quanti = n ? cifra(n[1]) || 20 : 0, vita = /\b(?:perd\w*|pers[oa]) (?:una |la )?vita\b/.test(t);
  const quando = n?.[2] || (!n && OGNI_TANTO.test(t)) ? 'ogni_15_secondi' : n ? (quanti <= 7 ? 'ogni_5_buoni' : 'ogni_10_buoni') : vita ? 'vita_persa' : null;
  const inPiu = !TOGLIE_VITA.test(t) && (/\bvita (?:extra|in piu)\b/.test(t) || (n && /\b(?:piu|altre) vite\b/.test(t)) || (n && /\b(?:aggiung\w*|dammi|guadagn\w*|un altra|(?<!\bcon )una) (?:un altra |una )?vita\b(?! sola)/.test(senzaApostrofi(testo))));   // «una vita ogni 10 monete»
  const detto = allora === 'punti_doppi' && !quando && !/\bpunt[oi]\b/.test(t) ? null : allora;   // «raddoppia» da solo non dice che cosa
  return { quando, allora: inPiu && quando ? 'vita_extra' : detto ?? (quando ? arrivo(frase, chi) : null) };
}
