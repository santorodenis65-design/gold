// I segni che una richiesta di cambio si è capita solo a metà: allora la legge l'AI. Meglio cinque secondi in più che il cambio sbagliato.
import { SENZA_PESO, ruoloNel } from './parole.js';
import { GRANDI, PICCOLI, cheArriva, cresceQui, generici, misura, regola } from './quanto.js';
import { giocoDi, nel, parteDelGioco, valoreDi } from './vocabolario.js';

const QUANTI = /^(?:piu|meno|tropp[oiae]|poch[ie]|poc[oa]|tant[ie]|molt[ie]|altr[ie]|alcun[ie]|qualche|tantissim[ie])$/, SI_LAMENTA = /^(?:ee|sono|piu|meno|troppo)$/;
const COM_E = /^(?:bell|brutt|nuov|vecchi|colorat|ross|verd|giall|azzurr|arancion|marron|grigi|bianc|volant)|^(?:blu|rosa|viola|ner[oaie])$/, COMANDO = /^(?:fallo|falla|farlo|rendilo|renderlo|fai|rendi|mettilo|metti)$/;
/** Un aggettivo che GOLD non sa mettere in una figura. «gigante» e «enorme» sì: sono una sorpresa del gioco. */
const aspetto = (p) => p !== undefined && (COM_E.test(p.w) || GRANDI.test(p.w) || PICCOLI.test(p.w)) && valoreDi('variante', p.w) === undefined;
const misurata = (p) => valoreDi('velocita', p.w) !== undefined || valoreDi('densita', p.w) !== undefined || GRANDI.test(p.w) || PICCOLI.test(p.w) || nel('facile', p) || nel('difficile', p);

/** Forme che dicono due cose opposte, a seconda di chi le legge: «non è difficile», «non farlo più veloce», «poche ossa», «una vita è poca». */
const DOPPIO_SENSO = [
  /\bnon (?:ee|sono) (?!abbastanza)/, /\bnon (?:farl|render|mett)\w* (?:\w+ )?(?:piu|troppo|molto|tanto|cosi)\b/, /\bnon piu (?:veloc|lent|rapid|difficil|facil|grand|piccol)/,
  /^poc(?:o|a|hi|he) (?!piu|meno)/, /\b(?:una|un|due|tre|quattro|cinque|\d+) vit[ae] (?:ee|sono) (?:poc(?:a|he)|tropp[ae])\b/, /\b(?:poc[ah]e?|troppe) (?:una|due|tre|quattro|cinque|\d+) vit[ae]\b/,
  /\bfa(?:i|r|re)? \w+(?:are|ere|ire) (?:il|lo|la|l|i|gli|le|un|una) /,   // «fai sparare il cane»: chi spara e chi è il bersaglio?
  /\b(?:pochi|pochissimi|tanti|molti|piu|meno|troppi|altri) punti\b(?! doppi)|\bpunti sono (?:poch|tropp)/,
];
const SCHERMO = /^(?:schermo|scritt[ae]|testo|titolo|numer[oi]|tast[oi]|punteggio)$/;

/** I segni che guardano il gioco che c'è. Ognuno riceve le parole lette, una scheda e il testo del pezzo. */
const SEGNI = [
  // «più squali», «meno cani», «troppo traffico» dove non ci sono squali né auto, e il cane è chi gioca
  (frase, base) => frase.some((p, i) => p.cosa && !(generici(p) && p.w !== 'traffico') && QUANTI.test(frase[i - 1]?.w === 'di' ? frase[i - 2]?.w : frase[i - 1]?.w ?? '') && !['cattivo', 'buono'].some((k) => base[k].emoji === p.cosa.emoji)),
  // «la scuola è troppo difficile», «la gara più lunga»: un posto o un gioco che non è questo
  (frase, base) => frase.some((p, i) => SI_LAMENTA.test(frase[i + 1]?.w ?? '') && !p.posto && !ruoloNel(base, p) && !parteDelGioco(base.meccanica, p.w) && ![undefined, base.tema].includes(valoreDi('tema', p.w))),
  (frase, base) => frase.some((p, i) => SI_LAMENTA.test(frase[i + 1]?.w ?? '') && !generici(p) && !ruoloNel(base, p) && !parteDelGioco(base.meccanica, p.w) && ![undefined, base.meccanica].includes(giocoDi(p)) && /^(?:il|lo|la|l|i|gli|le|un|una)$/.test(frase[i - 1]?.w ?? '')),
  (frase) => frase.some((p) => nel('musica', p)) && frase.some(misurata),   // «la musica è troppo lenta»
  (frase) => frase.some((p, i) => p.cosa && (aspetto(frase[i + p.quante]) || (aspetto(frase[i - 1]) && !QUANTI.test(frase[i - 2]?.w ?? '')))),   // «un gatto nero», «un piccolo drago»: di ogni cosa c’è una figura sola
  (frase, base, _, testo) => cheArriva(frase)?.cosa?.emoji === base.giocatore.emoji && base.cattivo.emoji !== base.giocatore.emoji && Boolean(regola(testo, null, frase, base).quando),   // «ogni 10 secondi arriva un cane», e il cane sei tu
  // «ragni giganti», «schermo più grande»: in questo gioco non crescono loro
  (frase, base, dopo) => (misura(frase) !== 0 || frase.some((p) => valoreDi('variante', p.w) === 'gigante')) && (frase.some((p) => SCHERMO.test(p.w)) || !(cresceQui(frase, base) || cresceQui(frase, dopo))),
  (frase) => frase.some((p, i) => valoreDi('tema', p.w) !== undefined && !p.cosa && (frase[i - 1]?.cosa || (/^(?:d|di)$/.test(frase[i - 1]?.w ?? '') && frase[i - 2]?.cosa))),   // «ossa dorate», «ossa d’oro»
  (frase) => frase.filter((p) => valoreDi('velocita', p.w) !== undefined).length > 1 || frase.filter((p) => !p.altrove && (nel('facile', p) || nel('difficile', p))).length > 1,   // «più veloce con i ragni più lenti»
  // «ogni 10 ossa arriva il buio»: una regola che GOLD non ha
  (frase, base, _, testo) => { const v = frase.findIndex((p) => nel('arriva', p)); return v >= 0 && Boolean(regola(testo, null, frase, base).quando) && frase.slice(v).some((p) => !p.cosa && (valoreDi('tema', p.w) ?? valoreDi('variante', p.w)) !== undefined); },
];
/** true se quel pezzo della richiesta può voler dire altro. dopo: la scheda come diventerebbe. */
export function ambiguo(frase, testo, base, dopo) {
  const detto = frase.map((p) => p.w).join(' ');
  return /(?:^|[\s,.])no\s+pi[uù]\s/i.test(testo) || DOPPIO_SENSO.some((r) => r.test(detto)) || SEGNI.some((s) => s(frase, base, dopo, testo));
}
/** true se un pezzo che non parla del gioco chiede però qualcosa: «…e bello», «fallo colorato», «cambia posto». «bello, ma…» e «grazie» no. tra: ciò che lo unisce al pezzo prima. */
export function chiedeAltro(frase, tra) {
  return frase.some((p) => nel('scambia', p)) || (frase.some((p) => COM_E.test(p.w)) && (/(?:^|\s)ed?\s/i.test(tra) || frase.some((p) => COMANDO.test(p.w)))) || frase.some((p) => /^regol/.test(p.w) && !SENZA_PESO.has(p.w));
}
