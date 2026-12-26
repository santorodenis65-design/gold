// Dalle parole del proprietario a una scheda, senza AI: chi gioca, che cosa si prende, che cosa si evita, che gioco è, quanto è difficile.
import { aScelta, altreCose, altreScelte } from './a-scelta.js';
import { conMaiuscole, stessaCosa, suStrada, trovaCosa } from './cose.js';
import { leggiFrase } from './frase.js';
import { INSIEME, casaDi } from './insieme.js';
import { senzaNome, titoloDetto } from './nome-detto.js';
import { GRANDI, PICCOLI, PROTAGONISTA, alLimite, cheArriva, crescita, dosi, generici, livelli, misura, regola } from './quanto.js';
import { eVivo, naturale, ruoli } from './ruoli.js';
import { RUOLI, VOCI, cambiaScheda, interpreta } from './scheda.js';
import { CIFRE, giocoDi, nel, nemici, parteDelGioco, piano, valoreDi } from './vocabolario.js';

// ---- che cosa si è detto ----
/** Il valore nominato per un campo (vince il primo detto, la strada per ultima), quelli da escludere, e il posto detto chiaramente: «nel deserto». */
function cerca(campo, frase) {
  const vale = (p) => valoreDi(campo, p.w), dette = frase.filter((p) => vale(p) !== undefined), si = dette.filter((p) => !p.nega);
  const primo = (campo === 'tema' && si.find((p) => !nel('stradali', p))) || si[0], posto = si.find((p) => p.posto && !nel('stradali', p));
  return { scelto: primo ? vale(primo) : null, no: new Set(dette.filter((p) => p.nega).map(vale)), posto: posto ? vale(posto) : null };
}
/** Che gioco è: vince il nome preciso, poi la strada, poi le parole che si dicono in ogni gioco. conAuto: si è parlato di macchine. libero: il tipo di gioco si può cambiare. */
function cercaMeccanica(frase, conAuto, libero) {
  const dette = frase.filter(giocoDi), no = new Set(dette.filter((p) => p.nega).map(giocoDi)), si = dette.filter((p) => !no.has(giocoDi(p))), una = (nome) => si.some((p) => nel(nome, p));
  const guida = conAuto || si.some((p) => nel('stradali', p) && p.r !== 'strad-');
  const preciso = si.find((p) => !nel('deboli', p) && !nel('bestie', p) && !nel('stradali', p) && !(guida && nel('correre', p))) ?? si.find((p) => nel('bestie', p));
  const altro = si.some((p) => nel('deboli', p) && ['raccogli', 'corri'].includes(giocoDi(p)));   // «prendi le stelle sulla strada»: la strada è solo il posto
  const strada = libero ? conAuto || si.some((p) => nel('stradali', p) && !(altro && nel('luoghi', p))) : una('gare') || (conAuto && una('correre'));
  const resto = libero ? si.find((p) => giocoDi(p) !== 'corsie') : null;   // «il gatto deve prendere le carote» non chiede un altro gioco
  return { scelto: preciso ? giocoDi(preciso) : strada && !no.has('corsie') ? 'corsie' : resto ? giocoDi(resto) : null, no };
}
const muto = (frase, testo) => frase.some((p) => p.nega && nel('musica', p)) || /\bsilenzios[oa]\b/.test(piano(testo));

// ---- una frase parla del gioco? ----
const CAMPI_DETTI = ['tema', 'variante', 'allora', 'musica', 'velocita', 'densita'], REGOLE = ['facile', 'facilissimo', 'difficile', 'difficilissimo', 'vita', 'musica', 'sorpresa'];
const PARTE = /^(?:titolo|premi|ostacol|personaggi|protagonist|giocator|eroe|velocita|difficolta|sfondo|regol|punt[oi])/;
/** Una parola che in un gioco si può cambiare: una cosa, un posto, i nemici, la velocità, le vite, la musica… */
const delGioco = (p) => Boolean(p.cosa) || nemici(p) || p.w === 'cattivo' || giocoDi(p) !== undefined || CAMPI_DETTI.some((c) => valoreDi(c, p.w) !== undefined) || REGOLE.some((g) => nel(g, p)) || PARTE.test(p.w);
const VERBI = ['contro', 'preso', 'arriva', 'muove', 'fuga', 'insegue', 'getta', 'salto', 'scambia', 'diventa', 'leva', 'metti'];
const COMUNI = new Set(`ee il lo la l i gli le un uno una di d a ad da in con su per tra fra del dello della dell dei degli delle al allo alla all ai agli alle dal dallo dalla dall dai dagli dalle nel nello nella nell nei negli nelle sul sullo sulla sull sui sugli sulle
  e ed ma o oppure che chi cui non niente senza si ci mi c è se come quando dove mentre ogni piu meno poco po troppo troppa troppi troppe molto tutto tutta tutti tutte altro altra altri altre ancora anche solo sola invece posto tipo stile gioco giochino sia siano fosse fossero essere
  grazie favore piacere cortesia ora adesso mio mia miei mie suo sua questo questa quello quella quei quegli quelle nuovo nuova nuovi nuove piccolo piccola piccoli piccole grande grandi bello bella belli belle brutto brutta brutti brutte buono buona buoni buone vecchio vecchia secondi quale quali
  tanto tanta molta poca pochissimi pochissime qualche alcuni alcune abbastanza dimezza triplica grosso grossa grossi grosse sono
  rosso rossa rossi rosse verde verdi blu giallo gialla gialli gialle nero nera neri nere bianco bianca bianchi bianche rosa viola azzurro azzurra azzurri azzurre arancione marrone grigio grigia grigi grigie colorato colorata colorati colorate volante volanti cinese`.split(/\s+/));
/** true se le parole nominano qualcosa che in un gioco si può cambiare, o come ci si muove: «fallo volare». */
export function parlaDiGioco(testo) {
  const frase = leggiFrase(testo);
  return misura(frase) !== 0 || frase.some((p) => delGioco(p) || (nel('muove', p) && /are$/.test(p.w))) || aScelta(frase).campi.size > 0;
}
/** Le parole che non c'entrano con i giochi, o che GOLD non conosce: «modalità», «spesa», «ricetta». */
export function paroleEstranee(testo) {
  const frase = leggiFrase(testo), dentro = new Set([...aScelta(frase).parole, ...frase.flatMap((p, i) => (p.w === 'speciale' && /^regol/.test(frase[i - 1]?.w) ? [i] : Array.from({ length: p.cosa ? p.quante : 0 }, (_, k) => i + k)))]);
  return frase.filter((p, i) => !dentro.has(i) && !delGioco(p) && !COMUNI.has(p.w) && !/^\d+$/.test(p.w) && !Object.hasOwn(CIFRE, p.w) && !VERBI.some((g) => nel(g, p))).map((p) => p.w);
}
/** Le parole con cui si chiede un cambio, che da sole non dicono quale: «fallo», «puoi», «grazie». */
export const SENZA_PESO = new Set(`fallo farlo falla farla rendilo renderlo rendila rendi fai fammi fammelo trasformalo trasformarlo cambialo cambiarlo modificalo modificarlo modifica modificare mettilo mettila ambientalo chiamalo chiamarlo intitolalo intitolarlo rinominalo rinominarlo nome
  puoi potresti riesci riusciresti vorrei voglio dammi dacci servono mancano vogliono mi me no ok bene dai allora poi anzi favore grazie rendere cosi disposizione cose videogioco schermo livello livelli partita piace`.split(/\s+/));
const DA_MISURARE = new Set(['piu', 'meno', 'troppo', 'troppa']);
const siMisura = (p) => p !== undefined && (Boolean(p.cosa) || generici(p) || /^premi/.test(p.w) || GRANDI.test(p.w) || PICCOLI.test(p.w) || ['velocita', 'densita'].some((c) => valoreDi(c, p.w) !== undefined) || ['facile', 'facilissimo', 'difficile', 'difficilissimo', 'vita'].some((g) => nel(g, p)));
/** «più veloce e difficile»: il pezzo dopo la «e» comincia da ciò che si misura, e gli manca il «più». */
export const primaMisura = (testo) => siMisura(leggiFrase(testo)[0]);
/** true se di una richiesta di cambio non sfugge niente: nessuna parola sconosciuta, e ogni «più» parla di una cosa che si sa regolare. «più veloce e più bello» no: «bello» lo decide l'AI. */
export function capitoTutto(testo) {
  const nudo = senzaNome(testo), frase = leggiFrase(nudo);
  return paroleEstranee(nudo).every((w) => SENZA_PESO.has(w)) && frase.every((p, i) => !DA_MISURARE.has(p.w) || frase[i - 1]?.w === 'in' || siMisura(frase[i + 1]));
}

// ---- il caso ----
function creaCaso(seme) {
  let s = (Number.isFinite(seme) ? Math.floor(seme) : 1) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Una voce a caso tra quelle che vanno bene; se non ne va bene nessuna, una qualunque. */
const creaScelta = (seme) => { const caso = creaCaso(seme); return { caso, scegli: (elenco, va = () => true) => { const v = elenco.filter(va), da = v.length ? v : elenco; return da[Math.floor(caso() * da.length)]; } }; };

// ---- un gioco nuovo ----
const stessa = (a, b) => a?.emoji === b?.emoji, uguale = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const [MACCHINA, AUTO] = ['macchina', 'auto'].map((n) => { const { nome, emoji } = trovaCosa(n); return Object.freeze({ nome, emoji }); }), DOLCI = ['calamita', 'gigante', 'rimbalzo'];

/** «Ciccio» scritto con la maiuscola in mezzo alla frase è un nome proprio, anche se l'AI lo scrive minuscolo. */
function conNomeProprio(c, testo) {
  if (!c || trovaCosa(c.nome) || testo === testo.toUpperCase()) return c;
  const nome = conMaiuscole(c.nome), dove = testo.indexOf(nome);
  return dove > 0 && !/[.!?:\n]\s*$/.test(testo.slice(0, dove)) ? { ...c, nome } : c;
}
/** Il tipo di gioco: decide l'AI, ma nel traffico ci va solo chi guida o chi lo ha chiesto. */
function scegliMeccanica(voluta, frase, giocatore, { scelto, no }, scegli) {
  if (voluta === 'corsie' && giocatore && !suStrada(giocatore) && !frase.some((p) => nel('stradali', p) || nel('autisti', p))) return scelto && scelto !== 'corsie' ? scelto : eVivo(giocatore) ? 'corri' : 'raccogli';
  const senzaSparare = frase.some((p) => !p.nega && (nel('contro', p) || nel('preso', p) || nel('insegue', p)));   // chi evita o rincorre non spara
  return voluta ?? scelto ?? scegli(senzaSparare ? ['raccogli', 'corri'] : giocatore ? ['raccogli', 'corri', 'spara'] : VOCI.meccanica, (m) => !no.has(m));
}
/** La richiesta senza il nome del gioco: «La notte dei pirati, con una nave» parla di una nave. Se si dice solo il nome, il nome dice tutto. */
export function senzaTitolo(testo) {
  const nudo = titoloDetto(testo) ? senzaNome(testo).replace(/\s+/g, ' ').trim() : testo;
  return leggiFrase(nudo).some((p) => p.cosa) ? nudo : testo;
}
/**
 * Una scheda dalle parole del proprietario. Stesso testo e stesso seme: stessa scheda.
 * difficolta: 'facile' | 'normale' | 'difficile'. noti: i campi già scelti dall'AI (leggiCampi), che vincono sulle parole; il posto detto chiaramente vince su tutto.
 */
export function daParole(testo, seme = 1, { difficolta = 'normale', noti: scelti = {} } = {}) {
  const t = typeof testo === 'string' ? testo.slice(0, 4000) : '', frase = leggiFrase(senzaTitolo(t)), { caso, scegli } = creaScelta(seme), { cose, vietate, altrove } = ruoli(frase);
  const detti = Object.fromEntries(['tema', 'variante', 'allora', 'musica'].map((k) => [k, cerca(k, frase)]));
  if (!detti.tema.scelto) detti.tema = { ...detti.tema, scelto: cerca('tema', leggiFrase(t)).scelto };   // il nome può dire almeno il posto
  const noti = { ...scelti, ...Object.fromEntries(RUOLI.filter((k) => scelti[k]).map((k) => [k, conNomeProprio(scelti[k], t)])) };
  const detta = (k) => noti[k] ?? cose[k] ?? null, sceltaDi = (k) => detti[k].posto ?? noti[k] ?? detti[k].scelto;
  const meccanica = scegliMeccanica(noti.meccanica, frase, detta('giocatore'), cercaMeccanica(frase, [detta('giocatore'), detta('cattivo')].some(suStrada), true), scegli), guidi = meccanica === 'corsie';
  const chiSei = detta('giocatore') ?? (guidi && !vietate.has(MACCHINA.emoji) ? MACCHINA : null), casa = chiSei && casaDi(chiSei);
  const voluto = [noti.buono, cose.buono].find((c) => c && !(chiSei && stessa(c, chiSei))) ?? null;   // chi gioca non può raccogliere sé stesso
  const doppia = voluto && detta('cattivo') && stessaCosa(voluto, detta('cattivo')), premio = doppia && naturale(voluto) === 'cattivo' ? null : voluto, nemico = doppia && premio ? null : detta('cattivo');   // né si raccoglie ciò che si evita
  const tema = sceltaDi('tema') ?? (casa && caso() < 0.7 && !detti.tema.no.has(casa) ? casa : scegli(VOCI.tema, (x) => !detti.tema.no.has(x)));
  const presi = [chiSei, premio, nemico].filter(Boolean).map((c) => c.emoji), libera = (ruolo) => { const c = scegli(INSIEME[tema][ruolo], (x) => !vietate.has(x.emoji) && !altrove.has(x.emoji) && !presi.includes(x.emoji)); presi.push(c.emoji); return c; };
  const numeri = livelli(frase, t, null, difficolta), facile = numeri.vite === 5;
  const s = {
    velocita: scegli([2, 3, 3, 3, 4]), densita: scegli([2, 3, 3, 4]), crescita: 2, vite: 3, ...numeri, variante: sceltaDi('variante') ?? (caso() < 0.5 ? 'nessuna' : scegli(facile ? DOLCI : VOCI.variante, (x) => !detti.variante.no.has(x))),
    musica: muto(frase, t) ? 'nessuna' : sceltaDi('musica') ?? INSIEME[tema].musica,
  };
  const r = regola(t, detti.allora.scelto, frase, { buono: premio, cattivo: nemico }), conRegola = r.quando || r.allora || caso() < 0.6;
  s.quando = r.quando ?? (!conRegola ? 'mai' : r.allora ? 'ogni_10_buoni' : scegli(VOCI.quando.slice(1)));
  s.allora = r.allora ?? (conRegola ? scegli(VOCI.allora.slice(1), (x) => !detti.allora.no.has(x) && !(facile && x === 'ondata_di_cattivi')) : 'niente');
  const cattivo = nemico ?? (guidi && !vietate.has(AUTO.emoji) ? AUTO : null), giocatore = chiSei ?? libera('giocatore'), buono = premio ?? libera('buono');
  return interpreta({ ...s, ...noti, meccanica, tema, giocatore, buono, cattivo: cattivo ?? libera('cattivo'), titolo: titoloDetto(t) });
}

// ---- un gioco che c'è già ----
const PARTI = [['giocatore', PROTAGONISTA], ['buono', /^prem/]], DEFINITO = /^(?:il|lo|la|l|i|gli|le|del|dello|della|dei|degli|delle)$/;
/** Il ruolo di una cosa che sta già nel gioco, o di chi si chiama «nemici», «protagonista», «premi». undefined se non è nel gioco. */
export const ruoloNel = (base, p) => (nemici(p) ? 'cattivo' : p.cosa ? RUOLI.find((k) => stessa(base[k], p.cosa)) : PARTI.find(([, nome]) => nome.test(p.w))?.[0]);
/** Il ruolo di una cosa nominata da sola. «le macchine» e «il traffico» in un gioco di guida sono le altre, «la macchina» è la tua. */
export const ruoloDetto = (base) => (p, prima) => { const k = ruoloNel(base, p); return p.w === 'traffico' || (k === 'giocatore' && stessa(base.giocatore, base.cattivo) && p.cosa && /^(?:i|gli|le|altr[ie])$/.test(prima?.w ?? '')) ? 'cattivo' : k; };
/**
 * «metti un cane al posto del gatto», «togli i ragni e metti i lupi»: ciò che c'è nel gioco esce, ciò che non c'è entra al suo posto, nell'ordine in cui è detto.
 * null se la frase non parla di uno scambio.
 */
function scambi(frase, base) {
  const posto = (i) => (frase[i]?.w === 'posto' && frase[i - 1]?.w === 'al') || frase[i]?.w === 'invece', levaEMetti = frase.some((p) => nel('leva', p)) && frase.some((p) => nel('metti', p));
  if (!levaEMetti && !frase.some((p, i) => nel('scambia', p) || nel('diventa', p) || posto(i))) return null;
  const esce = [], entra = [];
  frase.forEach((p, i) => {
    const ruolo = ruoloNel(base, p) ?? (p.cosa && [2, 3].some((n) => posto(i - n)) ? naturale(p.cosa) : null);
    if (ruolo) esce.push(ruolo); else if (p.cosa) entra.push({ nome: p.cosa.nome, emoji: p.cosa.emoji });
  });
  return esce.length && entra.length ? Object.fromEntries(esce.slice(0, entra.length).map((k, n) => [k, entra[n]])) : null;
}
/** «più veloce» di un gioco che va già al massimo: la frase da dire, '' se c'è qualcos'altro da fare o da capire. */
export function giaAlMassimo(scheda, testo) {
  const base = interpreta(scheda), detto = paroleEstranee(testo).some((w) => !SENZA_PESO.has(w)) || !uguale(ritocca(base, testo), base) ? [] : alLimite(leggiFrase(testo), testo, base);
  return detto.length ? `${detto[0].charAt(0).toUpperCase()}${detto.join(' e ').slice(1)}.` : '';
}
/** «ogni 10 secondi arriva un lupo»: chi arriva è un nemico o un premio, mai chi gioca. */
function conOspite({ giocatore, ...altre }, ospite) {
  const nemico = giocatore && ospite?.cosa?.emoji === giocatore.emoji && !altre.cattivo;
  return nemico ? { ...altre, cattivo: giocatore } : { ...(giocatore ? { giocatore } : {}), ...altre };
}
/** La regola speciale che si chiede, solo se si sa sia quando sia che cosa. «qualcosa di speciale» sono i punti doppi. */
function regolaNuova({ quando, allora }, base, t) {
  if (!quando && !allora) return {};
  const cosa = allora ?? (VAGA.test(piano(t)) ? (base.allora === 'niente' ? 'punti_doppi' : base.allora) : null);
  return cosa ? { quando: quando ?? (base.quando === 'mai' ? 'ogni_10_buoni' : base.quando), allora: cosa } : {};
}
const VAGA = /\b(?:qualcosa|sorpres[ae]|special[ei]|regol[ae]|succed\w*)\b/;
/** true se la richiesta dice quando ma non che cosa: «ogni 10 secondi più veloce» non è una regola che GOLD sa fare. */
export function regolaAMeta(scheda, testo) {
  const frase = leggiFrase(testo), r = regola(testo, cerca('allora', frase).scelto, frase, interpreta(scheda));
  return Boolean(r.quando) && !r.allora;
}
/** Una scheda che c'è già, cambiata solo in ciò che il testo nomina. */
export function ritocca(scheda, testo, seme = 1) {
  const base = interpreta(scheda), intero = typeof testo === 'string' ? testo.slice(0, 4000) : '', t = senzaNome(intero), letta = leggiFrase(t), quanti = dosi(letta, base), { scegli } = creaScelta(seme), libere = aScelta(letta, ruoloDetto(base)), nuovi = altreScelte(base, libere.campi, scegli);
  const dentro = (p, i) => libere.parole.has(i) || quanti.legate.has(i) || (generici(p) && p.w !== 'traffico' && /^(?:piu|meno|sono|ee)$/.test(letta[i + 1]?.w ?? '')) || (!ruoloNel(base, p) && parteDelGioco(base.meccanica, p.w) && DEFINITO.test(letta[i - 1]?.w ?? ''));   // in «più ostacoli» gli ostacoli sono i nemici che ci sono già; «la palla è troppo veloce» non aggiunge una palla
  const frase = letta.map((p, i) => (p.cosa && dentro(p, i) ? { ...p, cosa: null } : p)), scambiate = scambi(frase, base), quandoArriva = regola(t, null, frase, base).quando;
  const { cose, vietate } = ruoli(frase, new Set(RUOLI.map((k) => base[k].emoji))), nuove = scambiate ?? (quandoArriva ? conOspite(cose, cheArriva(frase)) : cose), detti = Object.fromEntries(['tema', 'variante', 'musica'].map((k) => [k, cerca(k, frase)]));
  const altroGioco = frase.some((p) => nel('diventa', p)), tema = detti.tema.scelto ?? nuovi.tema ?? base.tema;
  const senzaCose = altroGioco && !scambiate ? frase : frase.filter((_, i) => !letta[i].cosa && frase[i + 1]?.w !== 'da' && !quanti.legate.has(i));   // il nome di una cosa nuova non cambia il tipo di gioco: «metti i serpenti», «palline da tennis»
  const meccanica = cercaMeccanica(senzaCose, !scambiate && Object.values(nuove).some(suStrada), altroGioco).scelto;
  const guidaUguale = (k) => k === 'giocatore' && stessa(base.giocatore, base.cattivo);   // «togli le macchine»: la tua resta
  const via = scambiate ? [] : RUOLI.filter((k) => !nuove[k] && (libere.campi.has(k) || (vietate.has(base[k].emoji) && !guidaUguale(k) && !RUOLI.some((q) => quanti[q] && stessa(base[q], base[k])))));   // «togli i ragni», «cambia i nemici»: ne arrivano altri; «meno ragni» no
  const campi = {
    ...Object.fromEntries(Object.entries(detti).map(([k, d]) => [k, d.scelto ?? nuovi[k] ?? null])), meccanica, ...altreCose(base, via, tema, scegli, vietate), ...nuove,
    ...livelli(frase, t, base, 'normale'), ...(muto(frase, t) ? { musica: 'nessuna' } : {}), titolo: titoloDetto(intero),
  };
  if (detti.variante.no.has(base.variante) || frase.some((p) => p.nega && nel('sorpresa', p))) campi.variante = 'nessuna';
  const grandezza = crescita(frase, { ...base, ...nuove }), regole = regola(t, cerca('allora', frase.filter((_, i) => !quanti.legate.has(i) && !libere.parole.has(i))).scelto, frase, { ...base, ...nuove }), frena = regole.allora === 'rallenta' && !regole.quando;
  if (grandezza > 0) campi.variante = 'gigante'; else if (grandezza < 0 && base.variante === 'gigante') campi.variante = 'nessuna';
  if (frena) campi.velocita = Math.max(1, base.velocita - 1);   // «rallenta il gioco» lo vuole più lento; «ogni 10 stelle rallenta» è una regola
  Object.assign(campi, frena ? {} : libere.campi.has('regola') ? { quando: nuovi.quando, allora: nuovi.allora } : regolaNuova(regole, base, t));
  return cambiaScheda(base, Object.fromEntries(Object.entries(campi).filter(([, v]) => v !== null)));
}
