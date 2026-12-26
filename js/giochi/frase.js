// Legge una richiesta parola per parola: ogni parola con ciò che le sta intorno.
import { cosaIn, trovaCosa } from './cose.js';
import { nel, nemici, piano, radice, valoreDi } from './vocabolario.js';

const parole = (t) => new Set(t.split(' '));
const NEGA = parole('non senza niente nessun nessuna nessuno meno poco no togli togliere leva levare');
const TROPPO = parole('troppo troppa troppi troppe'), LEGGERE = parole('c ci ee sono sia siano molto cosi tanto il lo la l i gli le un uno una');   // «non c'è il vento»: queste parole non consumano il «non»
const RICOMINCIA = parole('e ma poi pero'), COMANDI = parole('fallo rendilo mettilo metti mettici aggiungi voglio vorrei fammi');
const LUOGO = parole('in nel nello nella nei negli nelle su sul sullo sulla sui sugli sulle sopra sotto dentro dietro'), TRA = parole('tra fra'), VERSO_CHI = parole('a ad al allo alla ai agli alle contro verso addosso'), DA = parole('da dal dallo dalla dai dagli dalle');
const TRASPARENTI = parole('il lo la l i gli le un uno una grande piccolo piccola vecchio vecchia bel bello bella enorme');   // «in un grande castello»: il posto è il castello
const FISSE = new Map([['formulauno', 'formula uno'], ['traffico', 'auto']]);
const COM_E = parole('persona mostro');   // «gatto astronauta», «nave pirata»: il secondo nome dice com'è il primo
const eVerbo = (p) => nel('contro', p) || nel('preso', p) || nel('getta', p) || /(?:are|ere|ire)$/.test(p.w);

/** «è» diventa «ee»: senza accento sarebbe la congiunzione «e». */
const segnaVerbo = (testo) => testo.normalize('NFC').replace(/(?<!\p{L})(?:[eE]['’`´](?=\s|$)|[èÈ](?!\p{L}))/gu, ' ee ');
/** Due parole che insieme vogliono dire una cosa sola («al volante»), e la macchina scritta come viene. */
const unisci = (t) => t.replace(/\bformula\s*(?:1|uno)\b/g, 'formulauno').replace(/\b(?:al|il)\s+volante\b/g, 'alvolante').replace(/\bma(?:ch|kk?)in(?=(?:a|e|ina|ine)\b)/g, 'macchin');
function cosaA(frase, i) {
  if (nel('nonCose', { r: radice(frase[i]) })) return null;
  return FISSE.has(frase[i]) ? { cosa: trovaCosa(FISSE.get(frase[i])), quante: 1 } : cosaIn(frase, i);
}

// Quello che si sa mentre si legge. Ogni numero dice per quante parole vale ancora.
// nega: «senza…»; non: un «non» che gira tutta la frase, «non deve essere molto difficile»; dura: per quanto vale il verso; per: «per la nonna»; getta: «lancia palle di fuoco ai draghi»; salva: «salva la principessa dal drago»; dentro: resto di un nome di più parole.
// attaccato: la parola di prima finiva una cosa; detto: si sa già che cosa evitare; sospeso: «evita con il robot le auto», il robot sei tu.
const INIZIO = Object.freeze({ nega: 0, non: false, dura: 0, verso: null, dentro: 0, per: 0, getta: 0, salva: 0, attaccato: false, luogo: false, tra: false, detto: false, sospeso: false });
const puntoFermo = (s) => ({ ...s, nega: 0, non: false, dura: 0, per: 0, getta: 0, salva: 0, verso: null, attaccato: false, luogo: false, tra: false, sospeso: false });

/** «troppo lento e facile», «sono troppi e veloci», «meno veloce e difficile»: il «troppo» vale anche dopo la «e». */
function continua(fuori) {
  const [quanto, chi, e] = fuori.slice(-3);
  return e?.w === 'e' && (TROPPO.has(quanto.w) || TROPPO.has(chi.w) || (quanto.w === 'meno' && !chi.cosa && !nemici(chi)));
}

/** Che cosa è vero dopo la parola p. prima: quella che la precede; dopo: il testo della prossima. */
function avanti(s, p, prima, dopo) {
  const n = { ...s, nega: LEGGERE.has(p.w) ? s.nega : s.nega - 1, dura: s.dura - 1, getta: s.getta - 1, salva: s.salva - 1, dentro: p.cosa ? p.quante - 1 : s.dentro - 1, per: p.w === 'per' ? 3 : eVerbo(p) ? 0 : s.per - 1 };
  n.attaccato = n.dentro === 0 && (Boolean(p.cosa) || s.dentro > 0);
  if (p.w === 'non') n.non = true;
  if (p.w === 'abbastanza' || RICOMINCIA.has(p.w) || (COMANDI.has(p.w) && prima?.w !== 'non')) Object.assign(n, { non: false, nega: 0 });   // «non è abbastanza difficile» lo vuole più difficile
  if (RICOMINCIA.has(p.w)) { n.nega = 0; n.dura = Math.min(s.dura, 2) - 1; }
  n.luogo = LUOGO.has(p.w) ? !nel('salto', prima) : s.luogo && TRASPARENTI.has(p.w);   // «salta sopra i gatti»: i gatti non sono il posto
  n.tra = TRA.has(p.w) || (s.tra && TRASPARENTI.has(p.w));
  if (NEGA.has(p.w) && !(p.w === 'poco' && (prima?.w === 'un' || dopo === 'piu' || dopo === 'meno'))) n.nega = 3;   // «un poco più veloce» non nega niente
  if (p.w === 'con' && prima?.w !== 'non') n.nega = 0;   // «togli i nemici con il gatto»
  if (p.w === 'con') { n.sospeso = n.dura >= 0 && s.verso === 'contro' && !s.detto; n.verso = null; }
  if (n.sospeso && p.cosa) Object.assign(n, { verso: 'contro', dura: 4, sospeso: false }); else if (p.cosa) n.detto = true;
  if (nel('getta', p)) n.getta = 7;
  if (nel('contro', p) || (p.w === 'cattivi' && !prima?.cosa) || (s.getta > 0 && VERSO_CHI.has(p.w))) Object.assign(n, { verso: 'contro', dura: 4, detto: nemici(p), sospeso: false, ...(nel('getta', p) ? {} : { getta: 0 }) });
  else if (s.salva > 0 && DA.has(p.w)) Object.assign(n, { verso: 'contro', dura: 3, salva: 0 });
  else if (nel('preso', p)) Object.assign(n, { verso: 'preso', dura: 4, sospeso: false, salva: nel('salva', p) ? 7 : 0 });
  return n;
}

/**
 * Le parole con ciò che le circonda: { w, r, v, nega, contrario, verso, cosa, quante, altrove, posto }.
 * contrario: per «difficile», «veloce»… vale il rovescio: «troppo difficile», «non deve essere difficile».
 * v: la radice del verbo, uguale per «scappa» e «scappano». verso: 'contro' ciò che si evita, 'preso' ciò che si raccoglie.
 * altrove: la cosa è solo il posto («nel castello»), un tipo («da corsa»), un colpo («spara fuoco») o la persona per cui è il gioco («per la nonna»). posto: la parola dice dove si è.
 */
export function leggiFrase(testo) {
  const grezze = unisci(piano(segnaVerbo(testo))).match(/[a-z]+|\d{1,4}|[.,;:!?\n]/g) ?? [], frase = grezze.filter((w) => /[a-z0-9]/.test(w)), fuori = [];
  let s = INIZIO;
  for (const w of grezze) {
    const prima = fuori.at(-1);
    if (!/[a-z0-9]/.test(w)) { if (w !== ':' || !nemici(prima)) s = puntoFermo(s); continue; }
    const trovata = s.dentro > 0 ? null : cosaA(frase, fuori.length), nome = { w, r: radice(w), v: radice(w.replace(/([aeo])no$/, '$1')) };
    const colpo = prima && nel('arma', { r: prima.v }) || (s.getta > 0 && !VERSO_CHI.has(w));
    const altrove = s.luogo || (s.per > 0 && !eVerbo(nome)) || prima?.w === 'da' || Boolean(colpo) || (s.attaccato && COM_E.has(trovata?.cosa.gruppo)) || (s.tra && valoreDi('tema', w) !== undefined);
    const p = { ...nome, nega: s.nega > 0 && !RICOMINCIA.has(w), contrario: s.nega > 0 || s.non || TROPPO.has(prima?.w) || continua(fuori), verso: s.dura > 0 ? s.verso : null, cosa: trovata?.cosa ?? null, quante: trovata?.quante ?? 1, altrove, posto: s.luogo };
    fuori.push(p);
    s = avanti(s, p, prima, frase[fuori.length]);
  }
  return fuori;
}
