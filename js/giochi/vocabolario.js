// Le parole italiane che GOLD capisce da solo quando si parla di giochi, e come le riconosce.
import { plurale } from './italiano.js';

// ---- i valori della scheda ----
// I verbi e i nomi del gioco valgono in ogni forma, per radice, tranne quelli con il punto esclamativo. Tutto il resto solo nella forma giusta: «Marta» non è «Marte», «venti» non è «vento».
// «dorato*» vale nelle quattro forme, «vento!» solo così, gli altri al singolare e al plurale.
const VALORI = {
  tema: {
    oro: 'oro! dorato* tesoro ricco* banca deserto sabbia piramide', spazio: 'spazio! spaziale galassia pianeta marte! universo cosmo astronauta astronave asteroide cielo', mare: 'mare marino* oceano acqua subacqueo* spiaggia onda fondale lago fiume piscina',
    bosco: 'bosco foresta albero giungla savana natura prato giardino campagna fattoria campo orto', fuoco: 'fuoco lava! vulcano inferno fiamma', ghiaccio: 'ghiaccio ghiacciato* neve inverno polo! natale! freddo* gelo',
    citta: 'citta palazzo strada autostrada traffico! grattacielo metropoli scuola supermercato negozio ospedale ufficio museo stadio ristorante discoteca parcheggio stazione', notte: 'notte notturno* luna halloween! cimitero',
  },
  variante: {
    buio: 'buio* torcia! oscurita!', vento: 'vento! ventoso* bufera', specchio: 'specchio! specchiato* contrario! invertito*', calamita: 'calamita magnete magnetico*', gigante: 'gigante enorme grandissimo*', rimbalzo: 'rimbalzo rimbalza! rimbalzano! gomma!',
  },
  allora: {
    punti_doppi: 'doppio* raddoppia! raddoppiano!', scudo: 'scudo protezione invincibile', rallenta: 'rallenta! rallentano! rallentatore moviola!', pioggia_di_buoni: 'bonus! premio', ondata_di_cattivi: 'ondata orda assalto', vita_extra: 'cura! guarisci! guarigione',
  },
  musica: { allegra: 'allegro* felice divertente', tesa: 'teso* paura horror! pauroso*', spaziale: 'elettronico*', calma: 'calmo* rilassante dolce!', eroica: 'eroico* epico* avventura' },
  velocita: { 1: 'lentissimo*', 2: 'lento* tranquillo* rilassante piano! rallentalo!', 4: 'veloce rapido* svelto* accelera! acceleralo! velocizza! velocizzalo!', 5: 'velocissimo* frenetico* scatenato* fulmineo*' },
  densita: { 2: 'pochi! poche!', 4: 'tanti! tante! molti! molte! pieno* affollato*', 5: 'tantissimi! tantissime! pienissimo*' },
};
const MECCANICHE = {
  raccogli: 'raccogli raccogliere raccolgo raccolta prendi prendere acchiappa acchiappare afferra cade cadere piovono cesto cestino caccia',
  spara: 'spara sparare sparo spari sparatutto laser cannone invasori invaders galaga nemici combatti combattere battaglia guerra colpisci contro lancia lanciare tira tirare sputa sputare',
  mattoncini: 'mattoncini mattoni racchetta pallina palla breakout arkanoid pong', serpente: 'serpente serpentello snake biscia bruco! bruchi! verme',
  pila: 'impila impilare pila! torre blocchi! grattacielo stack costruisci costruire', corri: 'corri correre corsa corridore salta saltare salti saltello ostacolo flappy runner dinosauro scappa scappare fuga fuggi',
  corsie: 'corsia autostrada strada traffico guida guidare guidando gara pista rally sorpasso sorpassi formulauno alvolante',
};
const GRUPPI = {
  // valgono solo se non c'è un nome più preciso: «prende», «scappa», «nemici» si dicono in ogni gioco, e un serpente può anche sparare
  deboli: 'raccogli raccogliere raccolta prendi prendere cade cadere piovono caccia nemici colpisci contro palla scappa scappare fuga fuggi costruisci costruire', bestie: 'serpente serpentello biscia bruco verme dinosauro',
  stradali: 'autostrada strada traffico guida guidare guidando gara pista rally sorpasso sorpassi formulauno alvolante', correre: 'corri correre corsa',   // con una macchina «correre» vuol dire guidare
  luoghi: 'strada pista', gare: 'gara rally formulauno',   // una strada può essere solo il posto; una gara è sempre un gioco
  autisti: 'autista guidatore pilota tassista camionista corriere motociclista automobilista conducente ciclista',
  scambia: 'sostituisci sostituire cambia cambiare cambiami modifica modificare rimpiazza trasforma', diventa: 'diventa diventare diventi trasforma trasformalo trasformarlo',
  leva: 'togli togliere leva levare', metti: 'metti mettere mettici metterci mettiamo voglio vorrei aggiungi aggiungere aggiungici',
  facile: 'facile semplice bambino bimbo principiante', facilissimo: 'facilissimo semplicissimo', difficile: 'difficile tosto arduo', difficilissimo: 'difficilissimo impossibile infernale', piccini: 'nonna nonno nipotino nipotina figlio figlia',
  contro: 'evita evitare evitando schiva schivare schivando sorpassa sorpassare supera superare contro scappa scappare fuggi fuggire nemici attento attenzione spara sparare colpisci colpire combatti combattere distruggi distruggere attacca attaccare abbatti sconfiggi salta saltare inseguito inseguiti inseguita',
  preso: 'prendi prendere raccogli raccogliere raccolgo mangia mangiare acchiappa cerca cercare trova trovare cattura catturare ruba rubare caccia salva salvare libera liberare aiuta aiutare difendi difendere proteggi proteggere',
  salva: 'salva salvare libera liberare aiuta aiutare difendi difendere proteggi proteggere', insegue: 'insegue inseguire inseguendo rincorre rincorrere',
  arma: 'spara sparare lancia lanciare tira tirare sputa sputare', getta: 'lancia lanciare tira tirare sputa sputare', salto: 'salta saltare spara sparare', fuga: 'scappa scappare fuggi fuggire', arriva: 'cade cadere piove piovono arriva arrivare scende scendere spunta esce insegue inseguire',
  muove: 'corri correre vola volare nuota nuotare guida guidare esplora viaggia cammina cresce deve vuole', musica: 'musica suono', vita: 'vita vite', sorpresa: 'sorpresa',
  nonCose: 'mattone mattoncino muro scudo',   // qui sono regole del gioco, non cose da disegnare
};

// ---- riconoscerle ----
export const piano = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** Toglie la desinenza e mette un trattino: gatto, gatti, gatta diventano «gatt-», ma «per» non è «pera» e «super» non è «supera». Le parole corte restano intere. */
export function radice(w) {
  if (w.length <= 3) return w;
  if (/^corsi[ae]$/.test(w)) return 'corsia';   // «corsie» non è «corse»
  const corta = w.replace(/^(.{3,}?)[aeiou]{1,2}$/, '$1');
  return corta === w ? w : `${corta.replace(/^(.{3,})h$/, '$1')}-`;
}
function forme(voce) {
  const w = voce.replace(/[*!]$/, ''), t = w.slice(0, -1);
  if (voce.endsWith('!')) return [w];
  if (!voce.endsWith('*')) return [w, piano(plurale(w))];
  const molli = /io$/.test(w), dure = /[cg]o$/.test(w) && !/ico$/.test(w);
  return [w, `${t}a`, molli ? t : dure ? `${t}hi` : `${t}i`, /[cg]o$/.test(w) ? `${t}he` : `${t}e`];
}
const perRadice = (valori) => new Map(Object.entries(valori).flatMap(([v, t]) => t.split(' ').map((w) => [w.endsWith('!') ? w.slice(0, -1) : radice(w), v])));   // «brucia» non è un bruco, «pile» non è una pila di blocchi
const perForma = (valori) => new Map(Object.entries(valori).flatMap(([v, t]) => t.split(' ').flatMap((voce) => forme(voce).map((w) => [w, v]))));
const FORME = Object.fromEntries(Object.entries(VALORI).map(([campo, valori]) => [campo, perForma(valori)])), GIOCHI = perRadice(MECCANICHE);
const R = Object.fromEntries(Object.entries(GRUPPI).map(([nome, t]) => [nome, new Set(t.split(' ').map(radice))]));

/** Il valore di un campo della scheda detto da una parola («nevi» → ghiaccio), oppure undefined. */
export const valoreDi = (campo, w) => FORME[campo].get(w);
/** Il tipo di gioco detto da una parola letta da frase.js. */
export const giocoDi = (p) => GIOCHI.get(p.w) ?? GIOCHI.get(p.r) ?? GIOCHI.get(p.v);
/** true se la parola, o la radice del suo verbo, è in quel gruppo. */
export const nel = (gruppo, p) => p !== undefined && (R[gruppo].has(p.r) || R[gruppo].has(p.v));
export const nemici = (p) => p !== undefined && (p.w === 'cattivi' || p.r === 'nemic-');
/** Le parti di un tipo di gioco, che non sono cose da aggiungere: «la palla è troppo veloce». */
const PARTI = { mattoncini: /^(?:pall(?:a|ina|ine|e)|racchetta|mattoncin[oi]|mattoni|muro)$/, pila: /^(?:torre|blocc(?:o|hi)|pezz[oi])$/, serpente: /^serpente$/, corsie: /^(?:strada|pista|corsi[ae]|gara|corsa)$/, corri: /^(?:corsa|strada|salt[oi])$/, spara: /^(?:spar[oi]|laser|colp[oi]|proiettil[ei])$/ };
/** meccanica: null se non si sa ancora che gioco è, e allora vale la parte di un gioco qualunque. */
export const parteDelGioco = (meccanica, w) => (meccanica === null ? Object.values(PARTI).some((r) => r.test(w)) : PARTI[meccanica]?.test(w) ?? false);
export const CIFRE = Object.freeze({ un: 1, una: 1, uno: 1, sola: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, quindici: 15, venti: 20 });
