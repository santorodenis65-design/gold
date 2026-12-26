// «cambia i nemici», «nemici diversi», «cambia posto»: si dice che cosa cambiare e non con che cosa. Qualunque altra va bene: sceglie GOLD, subito.
import { suStrada, trovaCosa } from './cose.js';
import { INSIEME } from './insieme.js';
import { PROTAGONISTA } from './quanto.js';
import { RUOLI, VOCI } from './scheda.js';
import { nel, nemici } from './vocabolario.js';

const NOMI = [
  ['tema', /^(?:post[oi]|luog(?:o|hi)|sfond[oi]|ambient(?:e|i|azion[ei])|scenar(?:i|io)|mondo|paesagg(?:i|io))$/], ['musica', /^(?:music(?:a|he)|musichetta)$/],
  ['variante', /^sorpres[ae]$/], ['regola', /^regol[ae]$/],
];
const LEGGERE = new Set('il lo la l i gli le un uno una e ed anche pure ancora solo soltanto tutti tutte altri altre mio mia miei mie tuo tua suo sua quel quello quella quei quelle questo questa questi queste speciale'.split(' '));
const NUOVO = /^(?:divers[oaie]|nuov[oaie]|differenti?)$/, ALTRO = /^altr[oa]$/;
const SPIEGA = /^(?:in|con|da|di|d|del|dello|della|dei|degli|delle|per|perche|che|come|a|al|allo|alla|ai|agli|alle|quando|se|tranne|non|piu|meno|tropp[oiae]|invece|nel|nella|sono|ee)$/;   // «cambia i nemici in lupi», «cambia i nemici che sono brutti»: c'è altro da capire

/** Chi si nomina senza sapere che gioco è: «nemici», «personaggio», «premi», una cosa qualunque. */
export const chiunque = (p) => (nemici(p) ? 'cattivo' : PROTAGONISTA.test(p.w) ? 'giocatore' : /^premi/.test(p.w) ? 'buono' : p.cosa ? 'cosa' : undefined);
/** true se da i comincia la spiegazione di come cambiarle. «per favore» non spiega niente. */
const spiega = (frase, i) => SPIEGA.test(frase[i]?.w ?? '') && !(frase[i].w === 'per' && /^(?:favore|piacere|cortesia)$/.test(frase[i + 1]?.w ?? ''));

/** «aggiungi un altro posto», «metti un altro nemico»: uno in più, non uno al posto di quello che c'è. */
const inPiu = (frase, i) => frase.slice(0, i).some((x) => /^aggiung/.test(x.w) || (/^mett/.test(x.w) && ALTRO.test(frase[i].w) && nemici(frase[i + 1])));

/**
 * Che cosa si chiede di cambiare senza dire con che cosa.
 * frase: di leggiFrase. ruoloDi(p, precedente) → il ruolo di quella parola nel gioco che c'è, undefined se non c'entra.
 * Rende { campi: Set di ruoli, 'tema', 'musica', 'variante', 'regola'; parole: i posti nella frase che lo dicono }.
 */
export function aScelta(frase, ruoloDi = chiunque) {
  const campi = new Set(), parole = new Set(), nome = (p) => p && NOMI.find(([, r]) => r.test(p.w))?.[0], quale = (i) => frase[i] && (nome(frase[i]) ?? ruoloDi(frase[i], frase[i - 1]));
  const prendi = (i) => { campi.add(quale(i)); for (let k = 0; k < (frase[i].cosa ? frase[i].quante : 1); k++) parole.add(i + k); };
  const generale = (i) => frase[i] !== undefined && (!frase[i].cosa || nome(frase[i])) && Boolean(quale(i));   // «metti un altro cane» non dice di cambiare il cane che c'è
  frase.forEach((p, i) => {
    if (p.nega) return;
    if (nel('scambia', p)) {
      const dette = [];
      let j = i + 1;
      while (j < frase.length && (LEGGERE.has(frase[j].w) || quale(j))) { if (quale(j)) dette.push(j); j += frase[j].cosa ? frase[j].quante : 1; }
      if (!spiega(frase, j)) dette.forEach(prendi);
    } else if ((NUOVO.test(p.w) || ALTRO.test(p.w)) && !inPiu(frase, i)) {
      const dove = NUOVO.test(p.w) && generale(i - 1) ? i - 1 : generale(i + 1) ? i + 1 : -1;
      if (dove >= 0 && !spiega(frase, Math.max(dove, i) + 1)) { prendi(dove); parole.add(i); }
    }
  });
  return { campi, parole };
}
/** true se sono solo nomi di cose da cambiare: «i premi», in «cambia i nemici e i premi». */
export const soloNomi = (frase, ruoloDi) => frase.length > 0 && frase.every((p) => LEGGERE.has(p.w) || NOMI.some(([, r]) => r.test(p.w)) || ruoloDi(p)) && frase.some((p) => !LEGGERE.has(p.w));
/** I campi della scheda: una regola speciale ne ha due. */
export const inScheda = (campi) => [...campi].flatMap((k) => (k === 'regola' ? ['quando', 'allora'] : [k]));

const DA_GUIDARE = 'macchina moto taxi camion autobus trattore ambulanza'.split(' ').map((n) => { const { nome, emoji } = trovaCosa(n); return Object.freeze({ nome, emoji }); });
/** Una cosa per ogni ruolo da cambiare, adatta al posto e diversa da tutte quelle che ci sono. scegli(elenco, va): una a caso tra quelle che vanno. */
export function altreCose(base, quali, tema, scegli, vietate = new Set()) {
  const diversa = (c) => !vietate.has(c.emoji) && !RUOLI.some((k) => base[k].emoji === c.emoji);
  return Object.fromEntries(quali.map((k) => [k, scegli(k === 'giocatore' && suStrada(base.giocatore) && base.meccanica === 'corsie' ? DA_GUIDARE : INSIEME[tema][k], diversa)]));
}
/** Il posto, la musica, la sorpresa e la regola nuovi, tra quelli da cambiare. */
export function altreScelte(base, campi, scegli) {
  const altro = (k, vuoto) => scegli(VOCI[k], (v) => v !== base[k] && v !== vuoto);
  return {
    ...(campi.has('tema') ? { tema: altro('tema') } : {}), ...(campi.has('musica') ? { musica: altro('musica', 'nessuna') } : {}), ...(campi.has('variante') ? { variante: altro('variante', 'nessuna') } : {}),
    ...(campi.has('regola') ? { quando: base.quando === 'mai' ? 'ogni_10_buoni' : base.quando, allora: altro('allora', 'niente') } : {}),
  };
}
