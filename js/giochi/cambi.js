// Quando un cambio si può fare subito, senza chiedere all'AI: ogni pezzo della richiesta deve fare qualcosa, e tutti insieme quello che fanno uno per uno.
import { aScelta, inScheda, soloNomi } from './a-scelta.js';
import { ambiguo, chiedeAltro } from './dubbi.js';
import { leggiFrase } from './frase.js';
import { senzaNome, titoloDetto } from './nome-detto.js';
import { capitoTutto, parlaDiGioco, primaMisura, regolaAMeta, ritocca, ruoloDetto, ruoloNel } from './parole.js';
import { RUOLI, cambiaScheda, interpreta } from './scheda.js';
import { nel } from './vocabolario.js';

const TAGLIO = /(\s*[,;:.!\n]+\s*(?:(?:e|ed|ma|però|pero|poi)\s+)?|\s+(?:e|ed|ma|però|pero|poi)\s+|\s+con\s+(?=(?:più|piu|meno|tant[ie]|molt[ie]|qualche)\s))/i, TRATTINO = /(?:^|\s)[-–—](?:\s|$)/;
const SENZA_DIRE_COSA = /^\s*(?:(?:lo\s+)?(?:voglio|vorrei|puoi)\s+)?(?:cambi|modific)\p{L}*(?:\s+(?:il|questo)\s+gioco)?\s*$/iu;   // «cambia il gioco: più veloce»
const QUANTITA = /(?:^|\s)((?:molto\s+|ancora\s+|un\s+po(?:co|['’])?\s+)?(?:più|piu|meno|tropp[oiae]|altr[ie]|tant[ie]|poch[ie]))\s+(?:di\s+)?\S+$/i;

/** «togli i ragni e metti i lupi»: due pezzi, ma uno scambio solo. */
function eScambio(base, a, b) {
  const via = leggiFrase(a), arrivo = leggiFrase(b);
  return via.some((p) => nel('leva', p)) && !via.some((p) => nel('metti', p)) && via.some((p) => ruoloNel(base, p)) && arrivo.some((p) => nel('metti', p)) && arrivo.some((p) => p.cosa && !ruoloNel(base, p));
}
/** «cambia i nemici e i premi», «cambia nemici, posto e musica»: il «cambia» vale per tutto l'elenco. */
const continuaElenco = (base, a, b) => aScelta(leggiFrase(a), ruoloDetto(base)).campi.size > 0 && soloNomi(leggiFrase(b), ruoloDetto(base));
const INSIEME_A = /(?:^|\s)(?:e|ed|poi)\s/i, DA_SOLO = /^(?:anche\s+)?(?:pi[uù]|meno|molto|un\s+po|tropp|fallo|rendilo|mettilo|togli|leva|aggiung|cambi|raddoppi|dimezz|chiama|ambienta|senza)/i, QUELLO = /(?:^|\s)(?:quell[oaei]|un[oa]?\s+(?:pi[uù]|meno))(?=\s|$)/i;
/** «cambia musica, una rilassante», «cambia personaggio, una bambina»: il secondo pezzo dice con che cosa cambiare il primo. */
const siSpiega = (base, prima, tra, t) => aScelta(leggiFrase(prima), ruoloDetto(base)).campi.size > 0 && (QUELLO.test(t) || !(INSIEME_A.test(tra) || DA_SOLO.test(t.trim())));
/** «più veloce e difficile» → «più veloce», «più difficile». null se non si sa che cosa vuole un pezzo: «troppo facile ma veloce», «più veloce e bello». altri: quel pezzo si salta, lo ha già letto l'AI. */
function pezzi(base, testo, altri = false) {
  const parti = [];
  let tra = '';
  for (const [i, t] of testo.split(TAGLIO).entries()) {
    if (i % 2) { tra = t; continue; }
    if (!i && SENZA_DIRE_COSA.test(t) && t !== testo) continue;
    const ultimo = parti.at(-1) ?? '', porta = QUANTITA.exec(ultimo)?.[1], nudo = porta && primaMisura(t);
    if ((nudo && /\b(?:ma|per[oò])\s/i.test(tra)) || (!altri && !parlaDiGioco(t) && chiedeAltro(leggiFrase(t), tra)) || (!altri && ultimo && parlaDiGioco(t) && !continuaElenco(base, ultimo, t) && siSpiega(base, ultimo, tra, t))) return null;
    if (ultimo && (eScambio(base, ultimo, t) || continuaElenco(base, ultimo, t))) parti[parti.length - 1] = `${ultimo}${tra}${t}`;
    else parti.push(nudo ? `${porta} ${t.trim()}` : /^poch/i.test(t) && parti.some((x) => /\btropp/i.test(x)) ? `sono ${t.trim()}` : t.trim());
  }
  return parti.filter(parlaDiGioco);
}

const NUMERI = new Set(['velocita', 'densita', 'crescita', 'vite']), IN_MEZZO = Object.freeze({ velocita: 3, densita: 3, crescita: 2, vite: 3 });
/** Che cosa cambia: dei numeri il verso, delle cose chi entra, del resto il valore; di ciò che sceglie GOLD solo che è cambiato. Il titolo segue le cose del gioco e non si guarda. */
function cambiati(da, a, liberi) {
  const diversi = Object.keys(a).filter((k) => k !== 'titolo' && JSON.stringify(da[k]) !== JSON.stringify(a[k]));
  return new Set(diversi.map((k) => (liberi.has(k) ? `cambia ${k}` : NUMERI.has(k) ? `${k} ${Math.sign(a[k] - da[k])}` : RUOLI.includes(k) ? `entra ${a[k].emoji}` : `${k} ${a[k]}`)));
}

const uguale = (a, b) => JSON.stringify(a) === JSON.stringify(b), ambiguoQui = (t, base, seme) => ambiguo(leggiFrase(t), t, base, ritocca(base, t, seme));
const NEGA = /(?<!\p{L})(?:non|senza|mai|niente|n[eé]|nessun\p{L}*)(?!\p{L})/iu, CI_RIPENSA = /\S.*[\s,.;:!](?:anzi|lasci\p{L}*\s+(?:cos[iì]|com|stare|perdere))(?!\p{L})/isu;
/** true se il pezzo si capisce da solo e dice che cosa fare, non che cosa evitare: «non più veloce» e «i premi diventano nemici» li giudica l'AI. */
const chiaro = (base, t, seme) => capitoTutto(t) && !NEGA.test(t) && !leggiFrase(t).some((p) => nel('diventa', p)) && !regolaAMeta(base, t) && !ambiguoQui(t, base, seme);
/**
 * «più veloce e i nemici cambiali con delle verdure»: l'AI ha pensato alle verdure e ha dimenticato la velocità. Ciò che è chiaro si fa sempre.
 * dopo: la scheda cambiata dall'AI. Un pezzo è dimenticato se lei non ha toccato niente di ciò che chiede; dove due pezzi si contraddicono vince quello più preciso.
 */
export function conPezziChiari(scheda, dopo, richiesta, seme = 1) {
  const base = interpreta(scheda), nudo = senzaNome(richiesta), qui = { ...base, tema: dopo.tema };
  if (CI_RIPENSA.test(nudo)) return dopo;
  const chiesti = (pezzi(base, nudo, true) ?? []).filter((t) => chiaro(base, t, seme)).map((t) => { const r = ritocca(qui, t, seme); return Object.entries(r).filter(([k, v]) => k !== 'titolo' && k !== 'meccanica' && !uguale(v, qui[k])); }).sort((a, b) => b.length - a.length);
  const fatto = ([k, v]) => (NUMERI.has(k) ? Math.sign(dopo[k] - base[k]) === Math.sign(v - base[k]) : !uguale(dopo[k], base[k])), voluti = Object.fromEntries(chiesti.flat());
  const mancano = chiesti.filter((c) => !c.some(fatto)).flat().map(([k]) => [k, voluti[k]]).filter((c) => !fatto(c));
  return mancano.length ? cambiaScheda(dopo, Object.fromEntries(mancano)) : dopo;
}

/**
 * La scheda cambiata, se la richiesta si capisce fino in fondo; null se deve leggerla l'AI. «più veloce e metti una sorpresa» no: la sorpresa mancherebbe, e nessuno lo direbbe.
 * Si prova con i numeri a metà: capire una frase non dipende da quanto il gioco è già veloce.
 */
export function cambioChiaro(scheda, richiesta, seme = 1) {
  const base = interpreta(scheda), nudo = senzaNome(richiesta);
  if (!capitoTutto(richiesta) || TRATTINO.test(nudo) || regolaAMeta(base, nudo) || (!titoloDetto(richiesta) && /(?<!\p{L})(?:nome|titolo)(?!\p{L})/iu.test(nudo))) return null;
  const media = { ...base, ...IN_MEZZO }, fatti = (t) => cambiati(media, ritocca(media, t, seme), new Set(inScheda(aScelta(leggiFrase(t), ruoloDetto(base)).campi))), divisi = pezzi(base, nudo);
  if (!divisi || (!divisi.length && !titoloDetto(richiesta))) return null;
  if (divisi.some((t) => ambiguoQui(t, base, seme))) return null;
  const parti = divisi.map(fatti), soloNumeri = (c) => NUMERI.has(c.split(' ')[0]);
  if (divisi.some((t, i) => leggiFrase(t).some((p) => nel('scambia', p)) && [...parti[i]].every(soloNumeri))) return null;   // «cambia i nemici per bambini»: i nemici resterebbero
  const tutto = fatti(nudo), chiesto = [...tutto].every((c) => parti.some((p) => p.has(c))), fatto = parti.every((p) => [...p].some((c) => tutto.has(c)) && [...p].every((c) => !c.startsWith('allora ') || tutto.has(c)));   // «ogni 10 ossa una vita e lo scudo»: di regole ce n’è una sola
  return chiesto && fatto ? ritocca(base, richiesta, seme) : null;
}
