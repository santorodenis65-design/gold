'use strict';
// Nucleo dei giochi di GOLD. Prodotto da giochi/nucleo/unisci.mjs: non modificarlo a mano, modifica le parti.
// Subito dopo questo file viene accodata la cartuccia: insieme formano l'unico file del Worker.
const GOLD = (() => {
const S = globalThis;
const RIGHE = 2243;   // righe prima della cartuccia
const manda = S.postMessage.bind(S);
const ascolta = S.addEventListener.bind(S);
const adesso = S.performance.now.bind(S.performance);
S.Error.stackTraceLimit = 40;

// Serve a dare errori chiari. La barriera vera è fuori: CSP del Worker, app senza rete, processo separato.
const VIETATI = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'EventSource', 'WebTransport', 'RTCPeerConnection',
  'importScripts', 'Worker', 'SharedWorker', 'ServiceWorker', 'indexedDB', 'caches', 'cookieStore', 'localStorage', 'sessionStorage',
  'BroadcastChannel', 'MessageChannel', 'Notification', 'navigator', 'location', 'crypto', 'scheduler', 'WebAssembly',
  'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'queueMicrotask', 'requestIdleCallback', 'Date', 'performance', 'Function', 'eval', 'postMessage', 'onmessage', 'onmessageerror', 'onerror',
  'addEventListener', 'removeEventListener', 'dispatchEvent', 'close', 'reportError', 'window', 'document', 'self', 'globalThis',
  'fonts', 'FontFace', 'alert', 'prompt', 'confirm', 'Image', 'Audio', 'AudioContext', 'OffscreenCanvas', 'require', 'process'];

function togli(nome) {
  for (let o = S; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
    try { if (Object.prototype.hasOwnProperty.call(o, nome)) delete o[nome]; } catch { /* non si può togliere: lo copre la riga sotto */ }
  }
  const nega = () => guasta('E_FORBIDDEN', `"${nome}" is not available in GOLD games`, CONSIGLI[nome] ?? 'use only the g API');
  try { Object.defineProperty(S, nome, { get: nega, set: nega, enumerable: false, configurable: false }); } catch { /* idem */ }
}
const CONSIGLI = { setTimeout: 'use g.after(sec, fn)', setInterval: 'use g.every(sec, fn)', requestAnimationFrame: 'use update(dt)',
  Date: 'use g.time', performance: 'use g.time', localStorage: 'use g.save(key,value) and g.load(key,default)',
  document: 'draw with g', window: 'draw with g', Audio: 'use g.sfx or g.tone', AudioContext: 'use g.sfx or g.tone',
  Image: 'use g.sprite(name, rows)', crypto: 'use g.rnd(a,b)', addEventListener: 'read g.touch, g.swipe, g.stick or g.btn' };

VIETATI.forEach(togli);
for (const f of [function () {}, async function () {}, function* () {}, async function* () {}]) {
  try { Object.defineProperty(Object.getPrototypeOf(f), 'constructor', { value: undefined }); } catch { /* già protetta */ }
}
// Android legge i messaggi della console della pagina: la cartuccia non deve poterci scrivere.
{
  const muta = {};
  for (const n of ['log', 'info', 'warn', 'error', 'debug', 'trace', 'table', 'group', 'groupEnd', 'time', 'timeEnd', 'assert', 'dir', 'clear', 'count']) muta[n] = () => {};
  try { Object.defineProperty(S, 'console', { value: Object.freeze(muta), configurable: false, writable: false }); } catch { /* resta quella vera */ }
}

const LARGO = 90, ALTO = 193, TESTATA = 12, CAMPO = 160, FASCIA = 172, PUNTI_BUFFER = LARGO * ALTO, DT = 1 / 60;
const LIMITI = { entita: 400, timer: 200, disegni: 20000, eventi: 16, salvati: 4096, casa: 24 };

const stringi = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Generatore con seme (mulberry32): stessi semi, stessa partita. */
function creaCaso(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Numero intero ricavato da due numeri: serve per semi nuovi e per i disegni «sparsi» ripetibili. */
function mescola(a, b) {
  let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x632BE5AB, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 13), 0x27D4EB2F);
  return (h ^ (h >>> 15)) >>> 0;
}

// ---- errori chiari ----
let ultimoGuasto = null;   // anche se la cartuccia lo nasconde con try/catch
class Guasto extends Error {
  constructor(codice, messaggio, consiglio = '') {
    super(consiglio ? `${messaggio}. Hint: ${consiglio}` : messaggio);
    this.name = 'Guasto';
    this.codice = codice;
    ultimoGuasto = this;
  }
}
function guasta(codice, messaggio, consiglio) { throw new Guasto(codice, messaggio, consiglio); }

/** Un guasto già completo di posizione e contesto: attraversa il nucleo senza essere toccato. */
class Fermata {
  constructor(dati) { this.dati = dati; }
}

const RIGA_PILA = /^\s*at (?:.*? \()?(.+):(\d+):(\d+)\)?$/;
const FILE = (() => {
  for (const r of String(new Error('x').stack).split('\n')) { const m = RIGA_PILA.exec(r); if (m) return m[1]; }
  return '';
})();

/** Prima riga della cartuccia nella pila di un errore. */
function posizione(errore) {
  for (const r of String(errore?.stack ?? '').split('\n')) {
    const m = RIGA_PILA.exec(r);
    if (m && m[1] === FILE && Number(m[2]) > RIGHE) return { riga: Number(m[2]) - RIGHE, colonna: Number(m[3]) };
  }
  return { riga: null, colonna: null };
}

const breve = (t, n) => { const s = String(t); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

function codiceDi(e) {
  if (e instanceof Guasto) return e.codice;
  if (e instanceof ReferenceError && /is not defined/.test(e.message)) return 'E_UNDEF';
  return 'E_RUNTIME';
}
function consiglioDi(e) {
  const m = String(e?.message ?? '');
  if (/of null/.test(m)) return 'g.near() and g.hit() return null when nothing is found: check the result first';
  if (/of undefined/.test(m)) return 'is the variable set in start()? A second const/let with the same name inside start() hides the outer one';
  if (/is not defined/.test(m)) return 'declare it with let inside the factory; everything of the engine is on g';
  if (/before initialization/.test(m)) return 'move the declaration above its first use';
  if (/call stack/i.test(m)) return 'a function calls itself without end';
  if (/constant variable/.test(m)) return 'declare it with let';
  return '';
}

/** Dati per il messaggio 'guasto'. Il testo è in inglese: lo leggono le AI. */
function descrivi(e, contesto) {
  if (e instanceof Fermata) return e.dati;
  let messaggio = e instanceof Guasto ? e.message : e instanceof Error ? `${e.name}: ${e.message}` : `thrown value: ${String(e)}`;
  const c = e instanceof Guasto ? '' : consiglioDi(e);
  if (c) messaggio += `. Hint: ${c}`;
  return { codice: codiceDi(e), messaggio: breve(messaggio, 400), ...posizione(e), contesto: breve(contesto, 200) };
}

// ---- nome giusto più vicino ----
function distanza(a, b) {
  let riga = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nuova = [i];
    for (let j = 1; j <= b.length; j++) nuova[j] = Math.min(nuova[j - 1] + 1, riga[j] + 1, riga[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    riga = nuova;
  }
  return riga[b.length];
}
function vicino(nome, elenco, sinonimi = {}) {
  const n = String(nome).toLowerCase().replace(/[_\-\s]/g, '');
  const s = Object.prototype.hasOwnProperty.call(sinonimi, n) ? sinonimi[n] : '';
  if (s) return s;
  let migliore = '', punti = Infinity;
  for (const v of elenco) {
    const w = v.toLowerCase();
    if (w === n) return v;
    let d = distanza(n, w);
    if (w.length > 2 && n.length > 2 && (n.startsWith(w) || w.startsWith(n) || n.endsWith(w))) d = Math.min(d, 1.5);
    if (d < punti) { punti = d; migliore = v; }
  }
  return punti <= Math.max(1.5, Math.min(n.length, 9) / 3) ? migliore : '';
}
const forse = (nome, elenco, sinonimi) => {
  const v = vicino(nome, elenco, sinonimi);
  return v ? `did you mean ${JSON.stringify(v)}?` : `use one of: ${elenco.join(' ')}`;
};

// un nome comune per ogni voce dell'API: serve quando la distanza tra le lettere non dice niente
const SINONIMI_G = (() => {
  const t = {};
  const voci = {
    add: 'addentity spawn create createentity newentity entity push insert instantiate make',
    remove: 'destroy delete kill removeentity despawn erase dispose', all: 'entities getall find findall filter getentities query list get',
    sprite: 'addsprite loadsprite createsprite defsprite image loadimage texture spr', count: 'countentities size howmany',
    near: 'closest nearest findnearest getclosest', onHit: 'collide collision oncollide oncollision overlap onoverlap collisions onhits addcollision oncollisionenter',
    hit: 'collides touching overlaps istouching checkcollision intersects hittest', toward: 'moveto movetoward movetowards chase seek towards follow2 aim',
    touch: 'pointer mouse finger tap input touches cursor', btn: 'button buttons keys key keyboard isdown keydown', btnp: 'pressed justpressed keypressed buttonpressed',
    swipe: 'onswipe gesture swiped', stick: 'joystick joy pad analog dpad gamepad', tilt: 'accel gyro orientation accelerometer motion',
    map: 'tilemap loadmap tiles setmap levelmap', grid: 'board matrix creategrid table', world: 'setworld worldsize bounds setbounds',
    follow: 'camerafollow followcam', cam: 'camera setcamera scroll scrollto',
    bg: 'background setbackground drawbackground clear cls', px: 'pixel pset plot setpixel point dot drawpixel', rect: 'rectangle rectfill fillrect box drawrect bar',
    circle: 'circ circfill disc disk ball fillcircle drawcircle', ring: 'strokecircle circleoutline outline', line: 'drawline stroke',
    text: 'print write label drawtext filltext string', light: 'spotlight lamp dark darkness fog',
    burst: 'particles explode explosion particle emit sparks splash emitter', pop: 'popup floattext showtext floatingtext toast message popuptext',
    shake: 'screenshake camerashake rumble', flash: 'screenflash blink fade', tween: 'animate ease easing to animation', after: 'timeout settimeout delay wait schedule later once',
    every: 'interval setinterval repeat loop timer', sfx: 'playsound sound play audio beep playsfx effect sounds', tone: 'note playtone oscillator freq',
    music: 'song playmusic melody bgm tune', buzz: 'vibrate vibration haptic haptics', score: 'addscore addpoints scorepoints addtoscore givepoints increasescore',
    points: 'getscore currentscore total', best: 'highscore record hiscore bestscore', lives: 'life health hp hearts',
    loseLife: 'hurt damage takedamage loselives removelife', lose: 'gameover end die gameend over fail finish stop', win: 'victory won complete youwin',
    nextLevel: 'advance levelup levelcomplete completelevel newlevel', level: 'stage currentlevel wave', time: 'elapsed now t clock seconds gametime frame frames ticks',
    diff: 'difficulty hardness progress', save: 'store setitem persist write2', load: 'getitem restore read', rnd: 'random rand randomfloat rndf uniform float',
    rndi: 'randint randomint irnd int integer randi rndint', pick: 'choice choose sample randomitem oneof select', chance: 'probability luck prob maybe',
    clamp: 'limit constrain minmax bound', lerp: 'mix interpolate', dist: 'distance distanceto len length', W: 'width screenwidth sw canvaswidth', H: 'height screenheight sh canvasheight',
  };
  for (const [giusto, altri] of Object.entries(voci)) for (const a of altri.split(' ')) t[a] = giusto;
  return t;
})();
const SINONIMI_TOCCO = { isdown: 'down', held: 'down', active: 'down', touching: 'down', justpressed: 'pressed', tapped: 'pressed', tap: 'pressed', start: 'pressed', click: 'pressed',
  up: 'released', end: 'released', justreleased: 'released', deltax: 'dx', deltay: 'dy', movex: 'dx', movey: 'dy', positionx: 'x', positiony: 'y' };
const SINONIMI_TASTI = { fire: 'a', jump: 'a', action: 'a', shoot: 'a', start: 'a', l: 'left', r: 'right', x: 'a', y: 'b', arrowleft: 'left', arrowright: 'right' };

const DISCRETI = new Set(['toString', 'valueOf', 'toJSON', 'toLocaleString', 'constructor', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'then', '__proto__', 'nodeType', 'inspect']);

/**
 * Rende «parlante» un oggetto: un nome che non c'è dà subito E_API. La guardia sta nel prototipo,
 * così leggere un nome giusto non costa niente.
 */
function proteggi(oggetto, nome, sinonimi = {}, consiglioScrittura = '') {
  const elenco = Object.keys(oggetto);
  const guardia = new Proxy(Object.create(null), {
    get(_, k) {
      if (typeof k === 'symbol' || DISCRETI.has(k)) return Object.prototype[k];
      return guasta('E_API', `${nome}.${k} does not exist`, forse(k, elenco, sinonimi));
    },
    set(_, k) { return guasta('E_API', `cannot set ${nome}.${String(k)}`, consiglioScrittura || forse(k, elenco, sinonimi)); },
    has: () => false,
  });
  Object.setPrototypeOf(oggetto, guardia);
  return oggetto;
}

/** Numero vero, oppure errore con il nome del valore sbagliato. */
function numero(v, nome, riserva) {
  if (typeof v === 'number' && v - v === 0) return v;
  if (v === undefined && riserva !== undefined) return riserva;
  return guasta('E_NAN', `${nome} must be a finite number, got ${typeof v === 'string' ? JSON.stringify(v) : String(v)}`, 'check divisions by zero and undefined variables');
}
function funzione(v, nome) {
  return typeof v === 'function' ? v : guasta('E_API', `${nome} needs a function, got ${v === null ? 'null' : typeof v}`);
}

// ---- colori: un byte per LED ----
const LETTERE = 'kwsdroyglcbnpmft';
const VUOTO = 255;   // trasparente: non arriva mai nel buffer
const K = 0, W = 1, S1 = 2, D1 = 3, R = 4, O = 5, Y = 6, G = 7, L = 8, C = 9, B = 10, N = 11, P1 = 12, M1 = 13, F1 = 14, T1 = 15;
const RGB = [0x000000, 0xf4f7ff, 0xa9b4c2, 0x474e5c, 0xff2d3f, 0xff8a1f, 0xffcf33, 0x39ff14, 0xb6ff3c, 0x22e6ff, 0x2f7bff, 0x14246b, 0xa24bff, 0xff4fc3, 0xffc49b, 0x9a5b2c];
/** Lo stesso colore più scuro: interni dei blocchi, bordo della luce, partita finita. */
const SCURO = Uint8Array.from([K, S1, D1, K, T1, T1, T1, N, N, N, N, K, N, P1, T1, K]);

const NOMI_COLORE = { black: 'k', white: 'w', silver: 's', lightgray: 's', lightgrey: 's', gray: 's', grey: 's', darkgray: 'd', darkgrey: 'd', dimgray: 'd',
  red: 'r', crimson: 'r', tomato: 'r', maroon: 'r', orange: 'o', darkorange: 'o', coral: 'o', yellow: 'y', gold: 'y', khaki: 'y',
  green: 'g', limegreen: 'g', forestgreen: 'g', darkgreen: 'g', lime: 'l', greenyellow: 'l', olive: 'l', cyan: 'c', aqua: 'c', turquoise: 'c', teal: 'c', skyblue: 'c', lightblue: 'c',
  blue: 'b', royalblue: 'b', dodgerblue: 'b', navy: 'n', darkblue: 'n', midnightblue: 'n', indigo: 'p', purple: 'p', violet: 'p', magenta: 'm', fuchsia: 'm', pink: 'm', hotpink: 'm',
  skin: 'f', beige: 'f', peach: 'f', salmon: 'f', wheat: 'f', brown: 't', chocolate: 't', sienna: 't', tan: 't', transparent: '.', none: '.' };

const TINTE = new Int16Array(128).fill(-1);
for (let i = 0; i < LETTERE.length; i++) TINTE[LETTERE.charCodeAt(i)] = i;
TINTE[46] = TINTE[32] = VUOTO;

function dallaTavolozza(esa) {
  let h = esa.slice(1);
  if (h.length < 6) h = [...h.slice(0, 3)].map((x) => x + x).join('');
  const v = parseInt(h.slice(0, 6), 16);
  let migliore = 0, minimo = Infinity;
  for (let i = 0; i < 16; i++) {
    const r = (RGB[i] >> 16) - (v >> 16), g = ((RGB[i] >> 8) & 255) - ((v >> 8) & 255), b = (RGB[i] & 255) - (v & 255);
    const d = 2 * r * r + 4 * g * g + 3 * b * b;
    if (d < minimo) { minimo = d; migliore = i; }
  }
  return migliore;
}
const tinteLunghe = new Map();
function tintaLunga(c) {
  const gia = tinteLunghe.get(c);
  if (gia !== undefined) return gia;
  const n = c.toLowerCase().replace(/[\s_-]/g, '');
  let v = -1;
  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(n)) v = dallaTavolozza(n);
  else if (Object.prototype.hasOwnProperty.call(NOMI_COLORE, n)) v = TINTE[NOMI_COLORE[n].charCodeAt(0)];
  if (v >= 0 && tinteLunghe.size < 500) tinteLunghe.set(c, v);
  return v;
}
/** Indice di un colore; 255 se trasparente. Accetta la lettera, i nomi inglesi e #rrggbb (il più vicino). */
function tinta(c, riserva = W) {
  if (c === undefined) return riserva;
  if (typeof c === 'string') {
    const v = c.length === 1 ? (TINTE[c.charCodeAt(0)] ?? -1) : tintaLunga(c);
    if (v >= 0) return v;
    const n = c.length === 1 ? c.toLowerCase() : vicino(c, Object.keys(NOMI_COLORE));
    const g = c.length === 1 ? (LETTERE.includes(n) ? n : '') : (NOMI_COLORE[n] ?? '');
    return guasta('E_API', `unknown colour ${JSON.stringify(breve(c, 30))}`, g ? `did you mean "${g}"?` : `one letter of: ${LETTERE} or "." transparent`);
  }
  return guasta('E_API', `a colour must be one letter, got ${c === null ? 'null' : typeof c}`, `one letter of: ${LETTERE} or "." transparent`);
}

// ---- caratteri: 5×7 (comune/caratteri5x7.json) e 3×5 ----
const DISEGNO5 = {"0":["01110","10001","10011","10101","11001","10001","01110"],"1":["00100","01100","00100","00100","00100","00100","01110"],"2":["01110","10001","00001","00010","00100","01000","11111"],"3":["11111","00010","00100","00010","00001","10001","01110"],"4":["00010","00110","01010","10010","11111","00010","00010"],"5":["11111","10000","11110","00001","00001","10001","01110"],"6":["00110","01000","10000","11110","10001","10001","01110"],"7":["11111","00001","00010","00100","01000","01000","01000"],"8":["01110","10001","10001","01110","10001","10001","01110"],"9":["01110","10001","10001","01111","00001","00010","01100"],"A":["01110","10001","10001","11111","10001","10001","10001"],"B":["11110","10001","10001","11110","10001","10001","11110"],"C":["01110","10001","10000","10000","10000","10001","01110"],"D":["11110","10001","10001","10001","10001","10001","11110"],"E":["11111","10000","10000","11110","10000","10000","11111"],"F":["11111","10000","10000","11110","10000","10000","10000"],"G":["01110","10001","10000","10111","10001","10001","01110"],"H":["10001","10001","10001","11111","10001","10001","10001"],"I":["01110","00100","00100","00100","00100","00100","01110"],"J":["00111","00010","00010","00010","00010","10010","01100"],"K":["10001","10010","10100","11000","10100","10010","10001"],"L":["10000","10000","10000","10000","10000","10000","11111"],"M":["10001","11011","10101","10101","10001","10001","10001"],"N":["10001","11001","11001","10101","10011","10011","10001"],"O":["01110","10001","10001","10001","10001","10001","01110"],"P":["11110","10001","10001","11110","10000","10000","10000"],"Q":["01110","10001","10001","10001","10101","10010","01101"],"R":["11110","10001","10001","11110","10100","10010","10001"],"S":["01111","10000","10000","01110","00001","00001","11110"],"T":["11111","00100","00100","00100","00100","00100","00100"],"U":["10001","10001","10001","10001","10001","10001","01110"],"V":["10001","10001","10001","10001","10001","01010","00100"],"W":["10001","10001","10001","10101","10101","11011","10001"],"X":["10001","10001","01010","00100","01010","10001","10001"],"Y":["10001","10001","01010","00100","00100","00100","00100"],"Z":["11111","00001","00010","00100","01000","10000","11111"]," ":["00000","00000","00000","00000","00000","00000","00000"],".":["00000","00000","00000","00000","00000","01100","01100"],",":["00000","00000","00000","00000","01100","00100","01000"],":":["00000","01100","01100","00000","01100","01100","00000"],";":["00000","01100","01100","00000","01100","00100","01000"],"!":["00100","00100","00100","00100","00100","00000","00100"],"?":["01110","10001","00001","00010","00100","00000","00100"],"'":["01100","00100","01000","00000","00000","00000","00000"],"\"":["01010","01010","01010","00000","00000","00000","00000"],"-":["00000","00000","00000","11111","00000","00000","00000"],"+":["00000","00100","00100","11111","00100","00100","00000"],"=":["00000","00000","11111","00000","11111","00000","00000"],"_":["00000","00000","00000","00000","00000","00000","11111"],"/":["00000","00001","00010","00100","01000","10000","00000"],"\\":["00000","10000","01000","00100","00010","00001","00000"],"*":["00000","00100","10101","01110","10101","00100","00000"],"%":["11000","11001","00010","00100","01000","10011","00011"],"&":["01100","10010","10100","01000","10101","10010","01101"],"@":["01110","10001","00001","01101","10101","10101","01110"],"#":["01010","01010","11111","01010","11111","01010","01010"],"$":["00100","01111","10100","01110","00101","11110","00100"],"(":["00010","00100","01000","01000","01000","00100","00010"],")":["01000","00100","00010","00010","00010","00100","01000"],"[":["01110","01000","01000","01000","01000","01000","01110"],"]":["01110","00010","00010","00010","00010","00010","01110"],"<":["00010","00100","01000","10000","01000","00100","00010"],">":["01000","00100","00010","00001","00010","00100","01000"],"^":["00100","01010","10001","00000","00000","00000","00000"],"°":["01100","10010","10010","01100","00000","00000","00000"],"€":["00110","01001","11100","01000","11100","01001","00110"],"À":["01000","00100","01110","10001","11111","10001","10001"],"È":["01000","00100","11111","10000","11110","10000","11111"],"É":["00010","00100","11111","10000","11110","10000","11111"],"Ì":["01000","00100","01110","00100","00100","00100","01110"],"Ò":["01000","00100","01110","10001","10001","10001","01110"],"Ù":["01000","00100","10001","10001","10001","10001","01110"]};
// ogni cifra è una riga di tre LED (4 = sinistra, 2 = centro, 1 = destra)
const DISEGNO3 = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755',
  N: '65555', O: '25552', P: '65644', Q: '25573', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
  ' ': '00000', '.': '00002', ',': '00024', ':': '02020', ';': '02024', '!': '22202', '?': '71202', "'": '22000', '"': '55000', '-': '00700', '+': '02720',
  '=': '07070', _: '00007', '/': '11244', '\\': '44211', '*': '05250', '%': '51245', '&': '25253', '@': '75747', '#': '57575', $: '36736',
  '(': '12221', ')': '42224', '[': '64446', ']': '31113', '<': '12421', '>': '42124', '^': '25000', '°': '25200', '€': '34643', '|': '22222', '♥': '57720', '×': '05250',
  À: '42575', È: '47647', É: '17647', Ì: '47227', Ò: '47557', Ù: '45557', Á: '12575', Í: '17227', Ó: '17557', Ú: '15557',
};

/** Ogni carattere diventa un elenco di righe a bit: il bit 0 è la colonna di sinistra. */
const GLIFI5 = new Map(), GLIFI3 = new Map();
for (const [ch, righe] of Object.entries(DISEGNO5)) GLIFI5.set(ch, Uint8Array.from(righe, (r) => [...r].reduce((v, b, i) => v | (b === '1' ? 1 << i : 0), 0)));
for (const [ch, cifre] of Object.entries(DISEGNO3)) GLIFI3.set(ch, Uint8Array.from([...cifre], (d) => ((d >> 2) & 1) | (d & 2) | ((d & 1) << 2)));

function glifo(tabella, ch) {
  const g = tabella.get(ch);
  if (g) return g;
  const base = ch.normalize('NFD')[0].toUpperCase();
  const trovato = tabella.get(ch.toUpperCase()) ?? tabella.get(base) ?? tabella.get(ch === '’' || ch === '‘' || ch === '`' ? "'" : ch === '–' || ch === '—' ? '-' : '?');
  if (tabella.size < 2000) tabella.set(ch, trovato);
  return trovato;
}

/** Larghezza in LED. misura 0 = 3×5; 1, 2, 3… = 5×7 ingrandito. */
const larghezza = (testo, misura) => (testo.length === 0 ? 0 : misura === 0 ? testo.length * 4 - 1 : (testo.length * 6 - 1) * misura);
const altezza = (misura) => (misura === 0 ? 5 : 7 * misura);

/** Spezza in righe di al massimo n caratteri, senza tagliare le parole se non è inevitabile. */
function aCapo(testo, n) {
  const righe = [];
  let riga = '';
  for (let parola of String(testo).split(/\s+/)) {
    while (parola.length > n) {
      if (riga) { righe.push(riga); riga = ''; }
      righe.push(parola.slice(0, n)); parola = parola.slice(n);
    }
    if (!parola) continue;
    if (riga && riga.length + 1 + parola.length > n) { righe.push(riga); riga = parola; } else riga = riga ? `${riga} ${parola}` : parola;
  }
  if (riga) righe.push(riga);
  return righe;
}

// ---- tela: tutte le figure passano da qui, sempre ritagliate ----
// Con una lista ogni figura viene anche scritta là (vedi 35-lista.js); con `sola` non accende nessun LED.
const tela = { lista: null, sola: false, d: new Uint8Array(PUNTI_BUFFER), passo: LARGO, x0: 0, y0: 0, x1: LARGO, y1: ALTO, ox: 0, oy: 0 };

/** Dove si disegna: buffer, larghezza di una riga, ritaglio (x1 e y1 esclusi) e spostamento. */
function puntaSu(d, passo, x0, y0, x1, y1, ox, oy) {
  tela.d = d; tela.passo = passo; tela.x0 = x0; tela.y0 = y0; tela.x1 = x1; tela.y1 = y1; tela.ox = ox; tela.oy = oy;
  if (tela.sola) segno(tela.lista, SEGNO.ritaglio, x0, y0, x1, y1);
}
const schermoIntero = (d) => puntaSu(d, LARGO, 0, 0, LARGO, ALTO, 0, 0);

function punto(x, y, c) {
  if (tela.lista && c !== VUOTO) segno(tela.lista, SEGNO.punto, mezzo(x) + tela.ox, mezzo(y) + tela.oy, c);
  if (tela.sola) return;
  const i = Math.floor(x) + tela.ox, j = Math.floor(y) + tela.oy;
  if (c !== VUOTO && i >= tela.x0 && i < tela.x1 && j >= tela.y0 && j < tela.y1) tela.d[j * tela.passo + i] = c;
}
/** Rettangolo pieno: angolo in alto a sinistra e misure. */
function lastra(x, y, w, h, c) {
  if (c === VUOTO) return;
  if (tela.lista && w > 0 && h > 0) segno(tela.lista, SEGNO.lastra, x + tela.ox, y + tela.oy, w, h, c);
  if (tela.sola) return;
  x = Math.round(x); y = Math.round(y); w = Math.max(Math.round(w), w > 0 ? 1 : 0); h = Math.max(Math.round(h), h > 0 ? 1 : 0);
  const a = Math.max(x + tela.ox, tela.x0), b = Math.min(x + w + tela.ox, tela.x1);
  const s = Math.max(y + tela.oy, tela.y0), t = Math.min(y + h + tela.oy, tela.y1);
  if (a >= b) return;
  const d = tela.d, p = tela.passo;
  for (let j = s; j < t; j++) d.fill(c, j * p + a, j * p + b);
}
function cornice(x, y, w, h, c) {
  lastra(x, y, w, 1, c); lastra(x, y + h - 1, w, 1, c); lastra(x, y + 1, 1, h - 2, c); lastra(x + w - 1, y + 1, 1, h - 2, c);
}
/** Ovale pieno o vuoto (bordo di un LED) dentro il riquadro dato. */
function ovale(x, y, w, h, c, vuoto) {
  if (tela.lista && c !== VUOTO) segno(tela.lista, SEGNO.ovale, x + tela.ox, y + tela.oy, w, h, c, vuoto ? 1 : 0);
  if (tela.sola) return;
  const lista = tela.lista;
  tela.lista = null;   // le strisce che seguono sono i LED dell'ovale già scritto
  strisce(x, y, w, h, c, vuoto);
  tela.lista = lista;
}
function strisce(x, y, w, h, c, vuoto) {
  if (w < 3 || h < 3) { lastra(x, y, w, h, c); return; }
  const a = w / 2, b = h / 2, ai = a - 1.15, bi = b - 1.15;
  const primo = Math.max(0, tela.y0 - tela.oy - y), ultimo = Math.min(h, tela.y1 - tela.oy - y);
  for (let j = primo; j < ultimo; j++) {
    const v = j + 0.5 - b, q = 1.02 - (v * v) / (b * b);
    if (q <= 0) continue;
    const m = Math.sqrt(q) * a, s = Math.max(0, Math.ceil(a - m - 0.5)), e = w - s;
    const qi = vuoto && ai > 0 && bi > 0 ? 1 - (v * v) / (bi * bi) : 0;
    if (qi <= 0) { lastra(x + s, y + j, e - s, 1, c); continue; }
    const si = Math.max(s + 1, Math.ceil(a - Math.sqrt(qi) * ai - 0.5));
    lastra(x + s, y + j, si - s, 1, c); lastra(x + w - si, y + j, si - s, 1, c);
  }
}
/** Cerchio con centro su un LED e raggio in LED. */
function cerchio(x, y, r, c, vuoto) {
  if (r < 0) return;
  const n = 2 * Math.round(r) + 1, lista = tela.lista;
  if (lista) { segno(lista, SEGNO.ovale, mezzo(x) - r - 0.5 + tela.ox, mezzo(y) - r - 0.5 + tela.oy, 2 * r + 1, 2 * r + 1, c, vuoto ? 1 : 0); if (tela.sola) return; tela.lista = null; }
  ovale(Math.floor(x) - Math.round(r), Math.floor(y) - Math.round(r), n, n, c, vuoto);
  tela.lista = lista;
}
/** Segmento: prima si ritaglia, poi si cammina, così anche coordinate enormi costano poco. */
function linea(xa, ya, xb, yb, c) {
  if (c === VUOTO) return;
  const lista = tela.lista;
  if (lista) segno(lista, SEGNO.linea, mezzo(xa) + tela.ox, mezzo(ya) + tela.oy, mezzo(xb) + tela.ox, mezzo(yb) + tela.oy, c);
  if (tela.sola) return;
  tela.lista = null;
  segmento(xa, ya, xb, yb, c);
  tela.lista = lista;
}
function segmento(xa, ya, xb, yb, c) {
  const sx = tela.x0 - tela.ox, dx = tela.x1 - tela.ox - 0.001, sy = tela.y0 - tela.oy, dy = tela.y1 - tela.oy - 0.001;
  let t0 = 0, t1 = 1;
  const vx = xb - xa, vy = yb - ya;
  for (let lato = 0; lato < 4; lato++) {
    const p = lato === 0 ? -vx : lato === 1 ? vx : lato === 2 ? -vy : vy;
    const q = lato === 0 ? xa - sx : lato === 1 ? dx - xa : lato === 2 ? ya - sy : dy - ya;
    if (p === 0) { if (q < 0) return; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
  }
  if (t0 > t1) return;
  let x = Math.floor(xa + vx * t0), y = Math.floor(ya + vy * t0);
  const fx = Math.floor(xa + vx * t1), fy = Math.floor(ya + vy * t1);
  const lx = Math.abs(fx - x), ly = -Math.abs(fy - y), px = x < fx ? 1 : -1, py = y < fy ? 1 : -1;
  let e = lx + ly;
  for (let k = lx - ly; k >= 0; k--) {
    punto(x, y, c);
    const e2 = 2 * e;
    if (e2 >= ly) { e += ly; x += px; }
    if (e2 <= lx) { e += lx; y += py; }
    if (e2 >= ly && e2 <= lx) k--;
  }
}
/** Figura a byte (255 = trasparente). Il nome dice alla pagina che cosa rappresenta. */
function figura(b, w, h, x, y, nome = '') {
  if (tela.lista) { const id = numeroFigura(b, w, h, nome); if (id >= 0) segno(tela.lista, SEGNO.figura, id, x + tela.ox, y + tela.oy); }
  if (tela.sola) return;
  const a = x + tela.ox, s = y + tela.oy;
  const i0 = Math.max(0, tela.x0 - a), i1 = Math.min(w, tela.x1 - a), j0 = Math.max(0, tela.y0 - s), j1 = Math.min(h, tela.y1 - s);
  const d = tela.d, p = tela.passo;
  for (let j = j0; j < j1; j++) {
    let q = j * w + i0, z = (s + j) * p + a + i0;
    for (let i = i0; i < i1; i++, q++, z++) { const c = b[q]; if (c !== VUOTO) d[z] = c; }
  }
}
/** Testo con il primo carattere in (x, y). */
function testo(str, x, y, c, misura) {
  if (c === VUOTO || str.length === 0) return;
  const lista = tela.lista;
  if (lista) segno(lista, SEGNO.testo, segnoTesto(lista, str), x + tela.ox, y + tela.oy, c, misura, larghezza(str, misura));
  if (tela.sola) return;
  tela.lista = null;
  lettere(str, x, y, c, misura);
  tela.lista = lista;
}
function lettere(str, x, y, c, misura) {
  const piccolo = misura === 0, tab = piccolo ? GLIFI3 : GLIFI5, m = piccolo ? 1 : misura;
  const larghe = piccolo ? 3 : 5, alte = piccolo ? 5 : 7, salto = (larghe + 1) * m;
  for (let k = 0; k < str.length; k++, x += salto) {
    if (x + tela.ox >= tela.x1) return;
    if (x + salto + tela.ox <= tela.x0) continue;
    const g = glifo(tab, str[k]);
    for (let j = 0; j < alte; j++) {
      const bit = g[j];
      if (bit) for (let i = 0; i < larghe; i++) if ((bit >> i) & 1) { if (m === 1) punto(x + i, y + j, c); else lastra(x + i * m, y + j * m, m, m, c); }
    }
  }
}
function testoCentrato(str, x, y, c, misura) {
  const a = x - larghezza(str, misura) / 2, b = y - altezza(misura) / 2;
  if (tela.sola) testo(str, a, b, c, misura); else testo(str, Math.round(a), Math.round(b), c, misura);
}

// ---- lista dei disegni: la grafica liscia. Le stesse chiamate della tela, scritte come numeri con i decimali; le disegna la pagina ----
const SEGNO = { punto: 1, lastra: 2, ovale: 3, linea: 4, figura: 5, testo: 6, ritaglio: 7, insegna: 8, luce: 9, lampo: 10, cielo: 11, velo: 12, fondo: 13, freccia: 14 };
const VERSI = ['left', 'right', 'up', 'down'], LISTA_MASSIMA = 400000, TESTI_MASSIMI = 4000, FIGURE_MASSIME = 2000;

function creaLista() { return { v: new Float32Array(4096), n: 0, testi: [], piena: false }; }
function svuotaLista(l) { l.n = 0; l.testi.length = 0; l.piena = false; }
/** Aggiunge un segno: il suo numero e poi le misure. Una lista troppo lunga si ferma: meglio un disegno incompleto che un telefono bloccato. */
function segno(l, ...numeri) {
  if (l.n + numeri.length > LISTA_MASSIMA) { l.piena = true; return; }
  if (l.n + numeri.length > l.v.length) { const v = new Float32Array(l.v.length * 2); v.set(l.v); l.v = v; }
  for (let i = 0; i < numeri.length; i++) l.v[l.n++] = numeri[i];
}
function segnoTesto(l, str) { if (l.testi.length >= TESTI_MASSIMI) { l.piena = true; return -1; } l.testi.push(str); return l.testi.length - 1; }
/** Mette in fondo a `l` una copia di un'altra lista. I testi cambiano posto, quindi si riscrive il loro numero. */
const LUNGHI = [0, 4, 6, 7, 6, 4, 7, 5, 9, 4, 3, 2, 2, 7, 6];
function accodaLista(l, altra) {
  const spostati = l.testi.length;
  if (spostati + altra.testi.length > TESTI_MASSIMI) { l.piena = true; return; }
  l.testi.push(...altra.testi);
  for (let i = 0; i < altra.n; i += LUNGHI[altra.v[i]]) {
    const pezzo = altra.v.slice(i, i + LUNGHI[altra.v[i]]);
    if (pezzo[0] === SEGNO.testo || pezzo[0] === SEGNO.insegna) pezzo[1] += spostati;
    segno(l, ...pezzo);
  }
}
function copiaLista(l) { return { v: l.v.slice(0, l.n), testi: [...l.testi], piena: l.piena }; }
const mezzo = (v) => (Number.isInteger(v) ? v + 0.5 : v);   // chi conta i LED parla della casella: il centro è mezzo LED più in là

// ogni figura viaggia una volta sola: poi basta il suo numero
const figureNote = new Map();
let figureNuove = [];
function numeroFigura(b, w, h, nome) {
  let testo = `${nome} ${w} ${h} `;
  for (let i = 0; i < b.length; i++) testo += String.fromCharCode(65 + (b[i] === VUOTO ? 40 : b[i]));
  let id = figureNote.get(testo);
  if (id === undefined) {
    id = figureNote.size;
    if (id >= FIGURE_MASSIME) return -1;
    figureNote.set(testo, id); figureNuove.push({ id, nome, w, h, b: b.slice() });
  }
  return id;
}
/** Le figure che la pagina non ha ancora visto. */
function prendiFigure() { const f = figureNuove; figureNuove = []; return f; }
/** Un gioco che inventa figure di continuo finisce i numeri: tra un fotogramma e l'altro si ricomincia a contare. */
function ricontaFigure() { if (figureNote.size > FIGURE_MASSIME * 0.75) figureNote.clear(); }
/** Scrive nella lista ciò che `fn` disegna, invece di accendere i LED. */
function scrivendo(l, fn) {
  const prima = tela.lista, sola = tela.sola;
  tela.lista = l; tela.sola = true;
  try { fn(); } finally { tela.lista = prima; tela.sola = sola; }
}

// ---- ingressi: dalle dita grezze a touch, swipe, stick, btn, btnp ----
const COMANDI = ['drag', 'tap', 'swipe', 'stick', 'tilt', 'lr', 'a', 'ab'];
const SINONIMI_COMANDI = { touch: 'drag', mouse: 'drag', pointer: 'drag', click: 'tap', press: 'tap', gesture: 'swipe', joystick: 'stick', dpad: 'stick', accelerometer: 'tilt', gyro: 'tilt',
  arrows: 'lr', leftright: 'lr', keyboard: 'lr', keys: 'lr', left: 'lr', right: 'lr', button: 'a', buttons: 'ab', fire: 'a', jump: 'a', b: 'ab' };
const RAGGIO_LEVETTA = 12, SCORRI_LED = 8, SCORRI_PASSI = 18, STORIA = 20;

/** Colonne dei tasti nella fascia: [nome, prima colonna, ultima colonna]. */
function disposizioneTasti(c) {
  const lr = c.includes('lr'), ab = c.includes('ab'), a = c.includes('a') && !ab;
  if (lr && ab) return [['left', 0, 21], ['right', 22, 44], ['b', 45, 66], ['a', 67, 89]];
  if (lr && a) return [['left', 0, 29], ['right', 30, 59], ['a', 60, 89]];
  if (lr) return [['left', 0, 44], ['right', 45, 89]];
  if (ab) return [['b', 0, 44], ['a', 45, 89]];
  return a ? [['a', 0, 89]] : [];
}

function creaIngressi(controlli) {
  const tasti = disposizioneTasti(controlli);
  const aTocco = controlli.some((c) => c === 'drag' || c === 'tap' || c === 'swipe');
  const conLevetta = controlli.includes('stick');
  // con soli tasti basta toccare la metà bassa dello schermo, dovunque se sono solo sinistra e destra; altrimenti conta la fascia
  const quota = aTocco || conLevetta ? FASCIA : tasti.every(([nome]) => nome === 'left' || nome === 'right') ? 0 : 96;
  const I = {
    tasti, conLevetta, aTocco,
    touch: { x: LARGO / 2, y: CAMPO / 2, dx: 0, dy: 0, down: false, pressed: false, released: false },
    stick: { x: 0, y: 0 }, tilt: { x: 0, y: 0 },
    btn: { a: false, b: false, left: false, right: false }, btnp: { a: false, b: false, left: false, right: false },
    swipe: '', appena: false, sx: LARGO / 2, sy: CAMPO / 2, base: null,   // appena: un dito si è appoggiato adesso; base: dove è nata la levetta
    passo, continua, pulisci, porta,
  };
  const dita = new Map();
  let primo = null, levetta = null, orologio = 0, dal = 0, ultimaDirezione = '';
  const hx = new Float32Array(STORIA), hy = new Float32Array(STORIA);
  proteggi(I.touch, 'g.touch', SINONIMI_TOCCO); proteggi(I.stick, 'g.stick'); proteggi(I.tilt, 'g.tilt');
  proteggi(I.btn, 'g.btn', SINONIMI_TASTI); proteggi(I.btnp, 'g.btnp', SINONIMI_TASTI);

  const tastoSotto = (x) => { for (const t of tasti) if (x < t[2] + 1) return t[0]; return tasti[tasti.length - 1][0]; };
  const nuovaStoria = () => { dal = orologio; hx[orologio % STORIA] = I.sx; hy[orologio % STORIA] = I.sy; };
  const muoviTocco = (x, y) => { I.touch.dx += x - I.sx; I.touch.dy += y - TESTATA - I.sy; I.sx = x; I.sy = y - TESTATA; };

  function scorrimento() {
    const k = Math.max(dal, orologio - SCORRI_PASSI) % STORIA, dx = I.sx - hx[k], dy = I.sy - hy[k];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SCORRI_LED) return;
    const verso = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (verso !== ultimaDirezione) I.swipe = verso;   // un gesto lungo vale una volta sola
    ultimaDirezione = verso;
    nuovaStoria();
  }
  function muoviLevetta(x, y) {
    let dx = x - I.base.x, dy = y - I.base.y;
    const l = Math.hypot(dx, dy);
    if (l > RAGGIO_LEVETTA) {   // la base segue il pollice: cambiare verso resta immediato
      I.base.x = x - dx * RAGGIO_LEVETTA / l; I.base.y = y - dy * RAGGIO_LEVETTA / l;
      dx = x - I.base.x; dy = y - I.base.y;
    }
    const morta = l < RAGGIO_LEVETTA * 0.15;
    I.stick.x = morta ? 0 : dx / RAGGIO_LEVETTA; I.stick.y = morta ? 0 : dy / RAGGIO_LEVETTA;
  }

  function giu(id, x, y) {
    if (dita.has(id)) su(id, x, y);
    if (dita.size >= 10) return;
    const d = { ruolo: 'tocco', tasto: '', x, y };
    I.appena = true;
    dita.set(id, d);
    if (tasti.length && y >= quota) { d.ruolo = 'tasto'; d.tasto = tastoSotto(x); I.btnp[d.tasto] = true; } else if (conLevetta && levetta === null) {
      d.ruolo = 'levetta'; levetta = id; I.base = { x, y }; I.stick.x = I.stick.y = 0;
      return;
    }
    if (primo !== null || (d.ruolo === 'tasto' && (aTocco || conLevetta))) return;
    primo = id; I.sx = x; I.sy = y - TESTATA; I.touch.dx = I.touch.dy = 0; I.touch.pressed = true; ultimaDirezione = ''; nuovaStoria();
  }
  function mosso(id, x, y) {
    const d = dita.get(id);
    if (!d) return;
    d.x = x; d.y = y;
    if (d.ruolo === 'tasto') { const t = tastoSotto(x); if (t !== d.tasto) { d.tasto = t; I.btnp[t] = true; } }
    if (d.ruolo === 'levetta') muoviLevetta(x, y);
    if (id === primo) { muoviTocco(x, y); scorrimento(); }
  }
  function su(id, x, y) {
    if (!dita.has(id)) return;
    mosso(id, x, y);
    dita.delete(id);
    if (id === levetta) { levetta = null; I.base = null; I.stick.x = I.stick.y = 0; }
    if (id !== primo) return;
    primo = null; I.touch.released = true;
    for (const [altro, d] of dita) if (d.ruolo === 'tocco') { primo = altro; I.sx = d.x; I.sy = d.y - TESTATA; nuovaStoria(); break; }
  }
  function pulisci() {
    I.touch.pressed = I.touch.released = false; I.touch.dx = I.touch.dy = 0; I.swipe = ''; I.appena = false;
    for (const k in I.btnp) I.btnp[k] = false;
  }
  function tieni() {
    I.touch.down = primo !== null || I.touch.pressed;
    for (const k in I.btn) I.btn[k] = I.btnp[k];
    for (const d of dita.values()) if (d.ruolo === 'tasto') I.btn[d.tasto] = true;
  }
  /** Primo passo di un messaggio: consuma gli eventi arrivati. */
  function passo(eventi, inclinazione) {
    pulisci(); orologio++; hx[orologio % STORIA] = I.sx; hy[orologio % STORIA] = I.sy;
    if (Array.isArray(eventi)) {
      for (const e of eventi) {
        if (!Array.isArray(e) || !Number.isFinite(e[2]) || !Number.isFinite(e[3])) continue;
        if (e[0] === 0) giu(e[1], e[2], e[3]); else if (e[0] === 1) mosso(e[1], e[2], e[3]); else if (e[0] === 2) su(e[1], e[2], e[3]);
      }
    }
    if (Array.isArray(inclinazione)) {
      I.tilt.x = stringi(Number(inclinazione[0]) || 0, -1, 1); I.tilt.y = stringi(Number(inclinazione[1]) || 0, -1, 1);
    }
    tieni();
  }
  /** Passi successivi dello stesso messaggio: niente di nuovo, i tasti tenuti restano tenuti. */
  function continua() { pulisci(); orologio++; hx[orologio % STORIA] = I.sx; hy[orologio % STORIA] = I.sy; tieni(); }
  /** Il tocco si legge nelle coordinate del mondo, come le entità. */
  function porta(camX, camY) { I.touch.x = I.sx + camX; I.touch.y = I.sy + camY; }
  return I;
}

// ---- mondo: figure, entità, movimento, scontri ----
const REC = Symbol('gold');   // dati del nucleo appesi a ogni entità, invisibili a Object.keys
const BORDI = ['die', 'stop', 'bounce', 'wrap', 'none'], FORME = ['box', 'ball', 'ring'];
const SINONIMI_BORDO = { remove: 'die', destroy: 'die', kill: 'die', clamp: 'stop', solid: 'stop', block: 'stop', reflect: 'bounce', loop: 'wrap', teleport: 'wrap', ignore: 'none', keep: 'none', off: 'none' };
const SINONIMI_FORMA = { rect: 'box', rectangle: 'box', square: 'box', circle: 'ball', disc: 'ball', dot: 'ball', sphere: 'ball', outline: 'ring' };
const CAMPI_SBAGLIATI = { velocityX: 'vx', velocityY: 'vy', velX: 'vx', velY: 'vy', speedX: 'vx', speedY: 'vy', image: 'sprite', img: 'sprite', width: 'w', height: 'h',
  colour: 'color', fill: 'color', gravity: 'ay', lifetime: 'ttl', lifespan: 'ttl', tags: 'tag', zIndex: 'z' };

function creaMondo(partita, seme) {
  return {
    partita, seme, caso: creaCaso(seme), casoDisegno: creaCaso(mescola(seme, 1)), casoEffetti: creaCaso(mescola(seme, 2)), inDisegno: false, inAvvio: true,
    dove: 'factory', scontro: null, vivi: [], quanti: 0, prossimo: 1, passo: 0, time: 0, larga: LARGO, alta: CAMPO, camX: 0, camY: 0, vistaX: 0, vistaY: 0, segue: null,
    figure: new Map(), scontri: [], timer: [], tween: [], mappa: null, fondi: [], fondo: null, coda: creaCoda(), effetti: creaEffetti(),
    esito: null, motivo: '', immune: 0, lampeggia: [], visti: new Map(), ing: partita.ingressi,
  };
}

// ---- figure ----
function righeDi(r, nome) {
  const v = typeof r === 'string' ? r.replace(/^\n+|\s+$/g, '').split('\n').map((x) => x.trim()) : r;
  if (!Array.isArray(v) || v.length === 0) guasta('E_API', `sprite "${nome}" needs rows like ["..y..",".yyy."]`);
  return v.map((x) => (typeof x === 'string' ? x : guasta('E_API', `sprite "${nome}": each row must be a string of colour letters`)));
}
function creaFigura(m, nome, righe, fps) {
  if (typeof nome !== 'string' || !nome) guasta('E_API', 'sprite(name, rows, fps): name must be a string');
  const fotogrammi = (Array.isArray(righe) && Array.isArray(righe[0]) ? righe : [righe]).map((r) => righeDi(r, nome));
  const h = Math.max(...fotogrammi.map((f) => f.length)), w = Math.max(...fotogrammi.flat().map((r) => r.length));
  if (w < 1 || w > 128 || h > 192) guasta('E_API', `sprite "${nome}" is ${w}x${h}`, 'keep sprites between 1 and 128 LEDs wide');
  if (fotogrammi.some((f) => f.length !== h || f.some((r) => r.length !== w))) m.partita.avvisa('W_ROWS', `sprite "${nome}" has rows of different length: padded with "."`);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  const byte = fotogrammi.map((f) => {
    const b = new Uint8Array(w * h).fill(VUOTO);
    f.forEach((riga, j) => {
      for (let i = 0; i < riga.length; i++) {
        const c = TINTE[riga.charCodeAt(i)] ?? -1;
        if (c < 0) guasta('E_API', `sprite "${nome}" row ${j + 1}: "${riga[i]}" is not a colour`, `letters are ${LETTERE} and "." transparent`);
        b[j * w + i] = c;
        if (c !== VUOTO) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
      }
    });
    return b;
  });
  if (x1 < 0) { x0 = y0 = 0; x1 = w - 1; y1 = h - 1; }
  m.figure.set(nome, { nome, w, h, byte, fps: byte.length > 1 ? stringi(numero(fps, 'sprite fps', 6), 0.1, 60) : 0,
    hw: (x1 - x0 + 1) / 2, hh: (y1 - y0 + 1) / 2, hx: (x0 + x1 + 1 - w) / 2, hy: (y0 + y1 + 1 - h) / 2 });
  return nome;
}
function cercaFigura(m, nome) {
  return m.figure.get(nome) ?? guasta('E_API', `no sprite called ${JSON.stringify(breve(nome, 30))}`,
    m.figure.size ? forse(nome, [...m.figure.keys()]) : 'call g.sprite(name, rows) in the factory first');
}

// ---- entità ----
/** Riquadro che conta per gli scontri: i LED accesi della figura, oppure w e h. */
function vesti(m, e, r) {
  if (e.sprite != null) {
    if (e.sprite !== r.nome) {
      const f = cercaFigura(m, e.sprite);
      r.fig = f; r.nome = e.sprite; r.nato = m.time;
      if (!r.misura) { e.w = f.w; e.h = f.h; r.hw = f.hw; r.hh = f.hh; r.hx = f.hx; r.hy = f.hy; }
    }
    if (!r.misura) return;
  } else if (r.fig) { r.fig = null; r.nome = null; }
  r.hw = e.w / 2; r.hh = e.h / 2; r.hx = r.hy = 0;
}
function troppe(m) {
  const conta = new Map();
  for (const e of m.vivi) if (e[REC].viva) conta.set(e.tag, (conta.get(e.tag) ?? 0) + 1);
  const [tag, n] = [...conta].sort((a, b) => b[1] - a[1])[0];
  guasta('E_LEAK', `more than ${LIMITI.entita} entities alive, ${n} of them have tag "${tag}"`, 'remove them, or give them a ttl or the edge "die"');
}
function controllaCampi(def) {
  for (const k in def) {
    if (Object.prototype.hasOwnProperty.call(CAMPI_SBAGLIATI, k)) guasta('E_API', `g.add(): unknown field "${k}"`, `did you mean "${CAMPI_SBAGLIATI[k]}"?`);
    if (typeof def[k] === 'function' && /^(on)?(update|draw|render|tick|hit)$/i.test(k)) guasta('E_API', `g.add(): the engine never calls "${k}" of an entity`, 'use update(dt) with g.all(tag), or g.onHit(tagA, tagB, fn)');
  }
}
function aggiungi(m, def) {
  if (def === null || typeof def !== 'object' || Array.isArray(def)) guasta('E_API', 'g.add() needs one object', 'g.add({ sprite:"ship", x:45, y:100 })');
  controllaCampi(def);
  if (m.quanti >= LIMITI.entita) troppe(m);
  const raggio = def.radius ?? (def.shape === 'ball' || def.shape === 'ring' ? def.r : undefined), lato = def.w === undefined && typeof raggio === 'number' ? raggio * 2 : 4;
  const e = { x: 0, y: 0, vx: 0, vy: 0, ay: 0, w: 0, h: 0, z: 0, tag: '', edge: 'die', ttl: null, body: false, ground: false, color: 'w', sprite: null, shape: 'box', ...def };
  e.x = numero(def.x, 'g.add() x', LARGO / 2); e.y = numero(def.y, 'g.add() y', CAMPO / 2);
  e.vx = numero(def.vx, 'g.add() vx', 0); e.vy = numero(def.vy, 'g.add() vy', 0); e.ay = numero(def.ay, 'g.add() ay', 0); e.z = numero(def.z, 'g.add() z', 0);
  e.w = numero(def.w, 'g.add() w', lato); e.h = numero(def.h, 'g.add() h', def.w === undefined ? lato : e.w);
  e.tag ??= ''; e.edge ??= 'die'; e.shape ??= 'box'; e.sprite ??= null; e.ttl = e.ttl == null ? null : numero(e.ttl, 'g.add() ttl');
  if (typeof e.tag !== 'string') guasta('E_API', 'g.add(): tag must be one string');
  if (!BORDI.includes(e.edge)) guasta('E_API', `unknown edge ${JSON.stringify(e.edge)}`, forse(e.edge, BORDI, SINONIMI_BORDO));
  if (!FORME.includes(e.shape)) guasta('E_API', `unknown shape ${JSON.stringify(e.shape)}`, forse(e.shape, FORME, SINONIMI_FORMA));
  tinta(e.color);
  const r = { id: m.prossimo++, viva: true, px: e.x, py: e.y, hw: 0, hh: 0, hx: 0, hy: 0, fig: null, nome: null, nato: m.time, terra: -99, misura: e.sprite !== null && def.w !== undefined && def.h !== undefined };
  e[REC] = r;
  vesti(m, e, r);
  m.vivi.push(e); m.quanti++;
  m.visti.set(e.tag, (m.visti.get(e.tag) ?? 0) + 1);
  return e;
}
function togliEntita(m, e) {
  const r = e?.[REC];
  if (!r) guasta('E_API', `g.remove() needs an entity returned by g.add(), got ${e === null ? 'null' : typeof e}`, 'g.near() and g.hit() may return null');
  if (r.viva) { r.viva = false; m.quanti--; }
}
/** Le posizioni di adesso diventano quelle «di prima» per il passo che viene. */
function ricorda(m) { for (const e of m.vivi) { const r = e[REC]; r.px = e.x; r.py = e.y; } }
function spazza(m) {
  if (m.vivi.length === m.quanti) return;
  let n = 0;
  for (const e of m.vivi) if (e[REC].viva) m.vivi[n++] = e;
  m.vivi.length = n;
}

// ---- movimento ----
function controllaNumeri(e) {
  const s = e.x + e.y + e.vx + e.vy + e.ay + e.w + e.h + e.z;
  if (typeof s === 'number' && s - s === 0) return;
  for (const k of ['x', 'y', 'vx', 'vy', 'ay', 'w', 'h', 'z']) numero(e[k], `entity "${e.tag}" field ${k}`);
}
function muovi(m) {
  const quante = m.vivi.length;
  for (let i = 0; i < quante; i++) {
    const e = m.vivi[i], r = e[REC];
    if (!r.viva) continue;
    controllaNumeri(e);
    if (e.ttl != null) { e.ttl -= DT; if (e.ttl <= 1e-9) { togliEntita(m, e); continue; } }
    vesti(m, e, r);
    if (Math.abs(e.x - r.px) > LIMITI.casa || Math.abs(e.y - r.py) > LIMITI.casa) { r.px = e.x; r.py = e.y; r.terra = -99; }   // messa altrove dal gioco
    e.vy += e.ay * DT;
    const nx = e.x + e.vx * DT, ny = e.y + e.vy * DT;
    if (e.body && m.mappa) muoviCorpo(m, e, r, nx, ny); else { e.x = nx; e.y = ny; }
    bordo(m, e, r);
    if (e.body || e.ay !== 0) {
      if (e.vy < 0) r.terra = -99;
      e.ground = m.passo - r.terra <= 6;   // un decimo di secondo per chi salta appena oltre il bordo
    }
  }
}
function bordo(m, e, r) {
  const w = e.w / 2, h = e.h / 2, X = m.larga, Y = m.alta;
  switch (e.edge) {
    case 'die': {
      const dx = e.x - r.px, dy = e.y - r.py;
      const via = (e.x + w <= 0 && dx < 0) || (e.x - w >= X && dx > 0) || (e.y + h <= 0 && dy < 0 && e.ay <= 0) || (e.y - h >= Y && dy > 0 && e.ay >= 0);
      if (via || e.x < -300 || e.x > X + 300 || e.y < -300 || e.y > Y + 300) togliEntita(m, e);
      return;
    }
    case 'stop':
      if (e.x < w) { e.x = w; if (e.vx < 0) e.vx = 0; } else if (e.x > X - w) { e.x = X - w; if (e.vx > 0) e.vx = 0; }
      if (e.y < h) { e.y = h; if (e.vy < 0) e.vy = 0; } else if (e.y > Y - h) { e.y = Y - h; if (e.vy > 0) e.vy = 0; if (e.ay > 0) r.terra = m.passo; }
      return;
    case 'bounce':
      if (e.x < w && e.vx < 0) { e.x = 2 * w - e.x; e.vx = -e.vx; } else if (e.x > X - w && e.vx > 0) { e.x = 2 * (X - w) - e.x; e.vx = -e.vx; }
      if (e.y < h && e.vy < 0) { e.y = 2 * h - e.y; e.vy = -e.vy; } else if (e.y > Y - h && e.vy > 0) { e.y = 2 * (Y - h) - e.y; e.vy = -e.vy; if (e.ay > 0) r.terra = m.passo; }
      return;
    case 'wrap': {
      const x = e.x < -w ? X + w : e.x > X + w ? -w : e.x, y = e.y < -h ? Y + h : e.y > Y + h ? -h : e.y;
      if (x !== e.x) e.x = r.px = x;
      if (y !== e.y) e.y = r.py = y;
      return;
    }
    case 'none': return;
    default: guasta('E_API', `unknown edge ${JSON.stringify(e.edge)}`, forse(e.edge, BORDI, SINONIMI_BORDO));
  }
}

// ---- scontri ----
/** Vero se i due riquadri si toccano in un momento qualunque del passo: anche gli oggetti veloci e sottili. */
function siToccano(a, b) {
  const p = a[REC], q = b[REC], X = p.hw + q.hw, Y = p.hh + q.hh;
  const x1 = a.x + p.hx - b.x - q.hx, y1 = a.y + p.hy - b.y - q.hy;
  if (x1 < X && x1 > -X && y1 < Y && y1 > -Y) return true;
  const x0 = p.px + p.hx - q.px - q.hx, y0 = p.py + p.hy - q.py - q.hy;
  if ((x0 >= X && x1 >= X) || (x0 <= -X && x1 <= -X) || (y0 >= Y && y1 >= Y) || (y0 <= -Y && y1 <= -Y)) return false;
  let da = 0, a1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  if (dx !== 0) { const t = (-X - x0) / dx, u = (X - x0) / dx; da = Math.max(da, Math.min(t, u)); a1 = Math.min(a1, Math.max(t, u)); }
  if (dy !== 0) { const t = (-Y - y0) / dy, u = (Y - y0) / dy; da = Math.max(da, Math.min(t, u)); a1 = Math.min(a1, Math.max(t, u)); }
  return da < a1;
}
const listaA = [], listaB = [];
function dichiaraScontro(m, a, b, fn) {
  if (typeof a !== 'string' || typeof b !== 'string') guasta('E_API', 'g.onHit(tagA, tagB, fn) needs two tag strings');
  funzione(fn, 'g.onHit()');
  const uguale = m.inAvvio ? null : m.scontri.find((s) => s.a === a && s.b === b);
  if (uguale) { uguale.fn = fn; return; }   // ridichiarato a ogni passo: vale l'ultimo
  if (m.scontri.length >= 100) guasta('E_LEAK', 'more than 100 onHit rules', 'declare them once, in start()');
  m.scontri.push({ a, b, fn, contatti: new Map(), volte: 0, minima: Infinity });
}
function scontri(m) {
  for (let k = 0; k < m.scontri.length; k++) {
    const s = m.scontri[k];
    listaA.length = listaB.length = 0;
    for (const e of m.vivi) { if (e.tag === s.a) listaA.push(e); if (e.tag === s.b) listaB.push(e); }
    const stessi = s.a === s.b;
    for (let i = 0; i < listaA.length; i++) {
      const a = listaA[i];
      for (let j = stessi ? i + 1 : 0; j < listaB.length; j++) {
        const b = listaB[j];
        if (!a[REC].viva) break;
        if (!b[REC].viva || !siToccano(a, b)) continue;
        const chiave = a[REC].id * 67108864 + b[REC].id, prima = s.contatti.get(chiave);
        s.contatti.set(chiave, m.passo);
        if (prima !== undefined && prima >= m.passo - 1) continue;   // stesso contatto di prima
        s.volte++; m.scontro = a; m.partita.scontroVisto(m, s, a, b);
        if (m.esito) { k = Infinity; i = Infinity; break; }
      }
    }
    if (s.contatti.size > 64) for (const [c, p] of s.contatti) if (p < m.passo - 1) s.contatti.delete(c);
  }
  m.scontro = null; listaA.length = listaB.length = 0;
}
/** Prima entità con quel tag che tocca e adesso (senza guardare il movimento). */
function toccata(m, e, tag) {
  const p = e?.[REC];
  if (!p) guasta('E_API', `g.hit() needs an entity, got ${e === null ? 'null' : typeof e}`, 'g.near() may return null');
  if (!p.viva) return null;
  vesti(m, e, p);
  for (const o of m.vivi) {
    const q = o[REC];
    if (o === e || !q.viva || (tag !== undefined && o.tag !== tag)) continue;
    if (Math.abs(e.x + p.hx - o.x - q.hx) < p.hw + q.hw && Math.abs(e.y + p.hy - o.y - q.hy) < p.hh + q.hh) return o;
  }
  return null;
}

// ---- mappe con blocchi solidi, corpi che ci camminano, griglie ----
const POCO = 1e-3;

function creaGriglia(cols, rows, cell, fill, ox, oy, quandoCambia) {
  const intero = (v, nome, max) => { const n = Math.round(numero(v, nome)); return n >= 1 && n <= max ? n : guasta('E_API', `${nome} must be between 1 and ${max}, got ${v}`); };
  cols = intero(cols, 'grid cols', 1000); rows = intero(rows, 'grid rows', 1000); cell = intero(cell, 'grid cell', 160);
  if (cols * rows > 100000) guasta('E_LEAK', `a grid of ${cols}x${rows} is too big`);
  const v = new Array(cols * rows).fill(null);
  const dentro = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && Number.isInteger(c) && Number.isInteger(r);
  const x0 = ox ?? Math.floor((LARGO - cols * cell) / 2), y0 = oy ?? Math.floor((CAMPO - rows * cell) / 2);
  const q = {
    cols, rows, cell,
    get: (c, r) => (dentro(c, r) ? v[r * cols + c] : null),
    set: (c, r, n) => { if (dentro(c, r)) { v[r * cols + c] = n; quandoCambia?.(c, r, n); } },
    each: (fn) => { funzione(fn, 'grid.each()'); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(v[r * cols + c], c, r); },
    x: (c) => x0 + (c + 0.5) * cell, y: (r) => y0 + (r + 0.5) * cell,
    at: (x, y) => ({ c: Math.floor((x - x0) / cell), r: Math.floor((y - y0) / cell) }),
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) v[r * cols + c] = typeof fill === 'function' ? fill(c, r) : fill ?? null;
  return proteggi(q, 'grid', { width: 'cols', height: 'rows', columns: 'cols', w: 'cols', h: 'rows', foreach: 'each', cellsize: 'cell', put: 'set', read: 'get', tocell: 'at', tox: 'x', toy: 'y' });
}

function creaMappa(m, righe, cell, legenda = {}) {
  const testo = typeof righe === 'string' ? righe.replace(/^\n+|\n\s*$/g, '').split('\n') : righe;
  if (!Array.isArray(testo) || !testo.length || testo.some((r) => typeof r !== 'string')) guasta('E_API', 'g.map(rows, cell, legend): rows must be an array of strings');
  if (legenda === null || typeof legenda !== 'object') guasta('E_API', 'g.map(): the legend must be an object like { "#":"b" }');
  const cols = Math.max(1, ...testo.map((r) => r.length)), rows = testo.length, nascite = [];
  const mp = { cols, rows, cell: 0, blocchi: new Uint8Array(cols * rows), qualcuno: false };   // 0 libero, altrimenti colore + 1
  const valore = (ch) => {
    const v = Object.prototype.hasOwnProperty.call(legenda, ch) ? legenda[ch] : undefined;
    if (v === undefined && ch !== '.' && ch !== ' ') guasta('E_API', `map letter "${ch}" is not in the legend`, 'add it, or use "." for empty');
    return v;
  };
  const griglia = creaGriglia(cols, rows, cell === undefined ? 8 : cell, (c, r) => {
    const ch = testo[r][c] ?? '.', v = valore(ch);
    if (typeof v === 'function') { nascite.push([v, c, r]); return '.'; }
    if (v != null) { const t = tinta(v); if (t !== VUOTO) mp.blocchi[r * cols + c] = t + 1; }
    return ch;
  }, 0, 0, (c, r, ch) => {
    const v = ch === null || ch === undefined ? undefined : valore(ch), t = typeof v === 'string' ? tinta(v) : VUOTO;
    mp.blocchi[r * cols + c] = t === VUOTO ? 0 : t + 1;
  });
  mp.cell = griglia.cell;
  m.mappa = mp;
  ampiezza(m, Math.max(LARGO, cols * mp.cell), Math.max(CAMPO, rows * mp.cell));
  for (const [fn, c, r] of nascite) fn(griglia.x(c), griglia.y(r));
  return griglia;
}
function ampiezza(m, w, h) {
  m.larga = stringi(Math.round(numero(w, 'g.world() w')), LARGO, 100000); m.alta = stringi(Math.round(numero(h, 'g.world() h')), CAMPO, 100000);
}
function disegnaMappa(m) {
  const mp = m.mappa;
  if (!mp) return;
  const l = mp.cell, b = mp.blocchi, n = mp.cols;
  const c0 = Math.max(0, Math.floor((tela.x0 - tela.ox) / l)), c1 = Math.min(n - 1, Math.floor((tela.x1 - 1 - tela.ox) / l));
  const r0 = Math.max(0, Math.floor((tela.y0 - tela.oy) / l)), r1 = Math.min(mp.rows - 1, Math.floor((tela.y1 - 1 - tela.oy) / l));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const v = b[r * n + c];
    if (!v) continue;
    const t = v - 1, x = c * l, y = r * l, s = SCURO[t];
    if (l < 4 || s === K) { lastra(x, y, l, l, t); continue; }
    lastra(x, y, l, l, s);   // interno scuro, bordi esposti accesi
    if (r === 0 || !b[(r - 1) * n + c]) lastra(x, y, l, 1, t);
    if (r === mp.rows - 1 || !b[(r + 1) * n + c]) lastra(x, y + l - 1, l, 1, t);
    if (c === 0 || !b[r * n + c - 1]) lastra(x, y, 1, l, t);
    if (c === n - 1 || !b[r * n + c + 1]) lastra(x + l - 1, y, 1, l, t);
  }
}

/** C'è un blocco sotto il riquadro con questo centro? */
function murato(mp, cx, cy, hw, hh) {
  const l = mp.cell, c0 = Math.max(0, Math.floor((cx - hw + POCO) / l)), c1 = Math.min(mp.cols - 1, Math.floor((cx + hw - POCO) / l));
  const r0 = Math.max(0, Math.floor((cy - hh + POCO) / l)), r1 = Math.min(mp.rows - 1, Math.floor((cy + hh - POCO) / l));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (mp.blocchi[r * mp.cols + c]) return true;
  return false;
}
const corpo = { x: 0, y: 0 };
/** Un corpo finito dentro un muro (nato male o spostato a mano) esce dal lato più vicino. */
function disincastra(mp, hw, hh) {
  for (let d = 0.5; d <= mp.cell; d += 0.5) {
    for (let k = 0; k < 4; k++) {
      const x = corpo.x + (k === 2 ? -d : k === 3 ? d : 0), y = corpo.y + (k === 0 ? -d : k === 1 ? d : 0);
      if (!murato(mp, x, y, hw, hh)) { corpo.x = x; corpo.y = y; return true; }
    }
  }
  return false;
}
/** Cammina lungo un asse fermandosi a filo del primo blocco. Rende vero se ha urtato. */
function cammina(mp, d, inX, hw, hh, scivola) {
  const tratto = mp.cell / 2, mezzo = inX ? hw : hh, l = mp.cell;
  for (let resto = Math.abs(d), k = 0; resto > 0 && k < 200; k++) {
    const p = Math.min(resto, tratto) * Math.sign(d), x = corpo.x + (inX ? p : 0), y = corpo.y + (inX ? 0 : p);
    if (murato(mp, x, y, hw, hh)) {
      if (scivola && smussa(mp, x, y, inX, hw, hh, Math.abs(p))) return false;
      const fronte = (inX ? x : y) + Math.sign(d) * (mezzo - POCO), cella = Math.floor(fronte / l);
      const filo = d > 0 ? cella * l - mezzo : (cella + 1) * l + mezzo;
      if (inX) corpo.x = filo; else corpo.y = filo;
      return true;
    }
    corpo.x = x; corpo.y = y; resto -= tratto;
  }
  return false;
}
/** Visto dall'alto: chi sfiora uno spigolo viene accompagnato nel passaggio, invece di incastrarsi. */
function smussa(mp, x, y, inX, hw, hh, passo) {
  for (let d = 0.5; d <= mp.cell * 0.4; d += 0.5) {
    for (const s of [-d, d]) {
      if (murato(mp, inX ? x : x + s, inX ? y + s : y, hw, hh)) continue;
      const v = Math.sign(s) * Math.min(d, passo), nx = inX ? corpo.x : corpo.x + v, ny = inX ? corpo.y + v : corpo.y;
      if (murato(mp, nx, ny, hw, hh)) continue;
      corpo.x = nx; corpo.y = ny;
      return true;
    }
  }
  return false;
}
function muoviCorpo(m, e, r, nx, ny) {
  const mp = m.mappa, { hw, hh, hx, hy } = r;
  corpo.x = r.px + hx; corpo.y = r.py + hy;
  if (murato(mp, corpo.x, corpo.y, hw, hh) && !disincastra(mp, hw, hh)) { e.x = nx; e.y = ny; return; }
  const dx = nx - r.px, dy = ny - r.py, alto = e.ay === 0, rimbalza = e.edge === 'bounce';
  if (dx !== 0 && cammina(mp, dx, true, hw, hh, alto && dy === 0)) e.vx = rimbalza && e.vx * dx > 0 ? -e.vx : e.vx * dx > 0 ? 0 : e.vx;
  if (dy !== 0 && cammina(mp, dy, false, hw, hh, alto && dx === 0)) {
    if (dy > 0) r.terra = m.passo;
    if (e.vy * dy > 0) e.vy = rimbalza ? -e.vy : 0;
  }
  e.x = corpo.x - hx; e.y = corpo.y - hy;
}

// ---- tempo ed effetti ----
const CURVE = {
  linear: (t) => t, in: (t) => t * t, out: (t) => 1 - (1 - t) * (1 - t), inout: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75;
    return t < 2.5 / d ? n * (t - 2.25 / d) ** 2 + 0.9375 : n * (t - 2.625 / d) ** 2 + 0.984375;
  },
};
const NOMI_CURVE = Object.keys(CURVE);
const SINONIMI_CURVA = { easein: 'in', easeout: 'out', easeinout: 'inout', quadin: 'in', quadout: 'out', cubicout: 'out', sine: 'inout', elastic: 'back', overshoot: 'back', bounceout: 'bounce', backout: 'back' };

function nuovoTimer(m, sec, fn, ripeti) {
  const nome = ripeti ? 'g.every()' : 'g.after()';
  if (typeof sec === 'function') guasta('E_API', `${nome}: arguments are swapped`, `${nome.slice(0, -1)}sec, fn)`);
  funzione(fn, nome); numero(sec, `${nome} seconds`);
  if (sec > 200) m.partita.avvisa('W_UNITS', `${nome} waits ${sec} seconds: times are in seconds, not milliseconds`);
  if (m.timer.length >= LIMITI.timer) guasta('E_LEAK', `more than ${LIMITI.timer} timers are waiting`, 'do not call g.after() or g.every() at every update');
  const t = { quando: m.time + Math.max(sec, ripeti ? DT : 0), ogni: ripeti ? Math.max(sec, DT) : 0, fn, vivo: true, dove: ripeti ? 'every' : 'after' };
  m.timer.push(t);
  return () => { t.vivo = false; };
}
function faiTimer(m) {
  const lista = m.timer, quanti = lista.length;
  for (let i = 0; i < quanti; i++) {
    const t = lista[i];
    if (!t.vivo || m.esito || m.time < t.quando - 1e-9) continue;
    if (t.ogni) t.quando += t.ogni; else t.vivo = false;
    m.partita.chiama(m, t.dove, t.fn);
  }
  let n = 0;
  for (let i = 0; i < lista.length; i++) if (lista[i].vivo) lista[n++] = lista[i];
  lista.length = n;
}
function nuovoTween(m, o, fine, sec, curva, poi) {
  if (o === null || typeof o !== 'object' || fine === null || typeof fine !== 'object') guasta('E_API', 'g.tween(obj, {x:10}, sec, ease, then) needs two objects');
  if (typeof curva === 'function') { poi = curva; curva = undefined; }
  const nome = curva ?? 'inout';
  if (!Object.prototype.hasOwnProperty.call(CURVE, nome)) guasta('E_API', `unknown ease ${JSON.stringify(nome)}`, forse(nome, NOMI_CURVE, SINONIMI_CURVA));
  if (poi !== undefined && poi !== null) funzione(poi, 'g.tween() then');
  const chiavi = Object.keys(fine);
  const t = { o, chiavi, da: chiavi.map((k) => numero(o[k], `g.tween() start value of ${k}`)), a: chiavi.map((k) => numero(fine[k], `g.tween() ${k}`)),
    t: 0, d: Math.max(numero(sec, 'g.tween() seconds'), DT), curva: CURVE[nome], poi, vivo: true };
  for (const v of m.tween) if (v.o === o && v.chiavi.some((k) => chiavi.includes(k))) v.vivo = false;   // vale l'ultimo
  if (m.tween.length >= LIMITI.timer) guasta('E_LEAK', `more than ${LIMITI.timer} tweens are running`, 'do not call g.tween() at every update');
  m.tween.push(t);
  return () => { t.vivo = false; };
}
function faiTween(m) {
  const lista = m.tween, quanti = lista.length;
  for (let i = 0; i < quanti; i++) {
    const t = lista[i];
    if (!t.vivo || m.esito) continue;
    t.t = Math.min(t.t + DT, t.d);
    const fine = t.t >= t.d - 1e-9, u = fine ? 1 : t.curva(t.t / t.d);
    for (let k = 0; k < t.chiavi.length; k++) t.o[t.chiavi[k]] = fine ? t.a[k] : t.da[k] + (t.a[k] - t.da[k]) * u;
    if (fine) { t.vivo = false; if (t.poi) m.partita.chiama(m, 'tween', t.poi); }
  }
  let n = 0;
  for (let i = 0; i < lista.length; i++) if (lista[i].vivo) lista[n++] = lista[i];
  lista.length = n;
}

// ---- scintille, scritte che salgono, scosse, lampi, luce ----
const SCINTILLE = 256, SCRITTE = 12, LUCI = 16;
function creaEffetti() {
  return {
    s: new Float32Array(SCINTILLE * 6), sTesta: 0, sVive: 0,   // x, y, vx, vy, vita, colore
    scritte: Array.from({ length: SCRITTE }, () => ({ t: 0, testo: '', x: 0, y: 0, c: W })), prossima: 0,
    scossa: 0, forza: 0, lampo: 0, tinta: W, riposo: 0, luci: new Float32Array(LUCI * 3), nLuci: 0,
  };
}
function scintille(m, x, y, c, n) {
  const f = m.effetti, s = f.s, caso = m.casoEffetti;
  for (let k = Math.min(n, SCINTILLE); k > 0; k--) {
    const i = f.sTesta * 6, a = caso() * Math.PI * 2, v = 12 + caso() * 45;
    s[i] = x; s[i + 1] = y; s[i + 2] = Math.cos(a) * v; s[i + 3] = Math.sin(a) * v - 12; s[i + 4] = 0.25 + caso() * 0.45; s[i + 5] = c;
    f.sTesta = (f.sTesta + 1) % SCINTILLE;
  }
  f.sVive = SCINTILLE;
}
function scritta(m, testoNuovo, x, y, c) {
  const f = m.effetti, p = f.scritte[f.prossima];
  p.t = 0.8; p.testo = breve(testoNuovo, 22); p.x = x; p.y = y; p.c = c;
  f.prossima = (f.prossima + 1) % SCRITTE;
}
function faiEffetti(m) {
  const f = m.effetti, s = f.s;
  if (f.sVive) {
    let vive = 0;
    for (let i = 0; i < s.length; i += 6) {
      if (s[i + 4] <= 0) continue;
      s[i + 4] -= DT; s[i] += s[i + 2] * DT; s[i + 1] += s[i + 3] * DT; s[i + 3] += 70 * DT; vive++;
    }
    f.sVive = vive;
  }
  for (const p of f.scritte) if (p.t > 0) { p.t -= DT; p.y -= 14 * DT; }
  if (f.scossa > 0) f.scossa -= DT;
  if (f.lampo > 0) f.lampo -= DT;
  if (f.riposo > 0) f.riposo -= DT;
}
function disegnaScintille(m) {
  const s = m.effetti.s;
  if (!m.effetti.sVive) return;
  for (let i = 0; i < s.length; i += 6) if (s[i + 4] > 0) { const c = s[i + 5]; punto(s[i], s[i + 1], s[i + 4] < 0.12 && SCURO[c] ? SCURO[c] : c); }
}
function disegnaScritte(m) {
  for (const p of m.effetti.scritte) if (p.t > 0) testoCentrato(p.testo, stringi(p.x, m.camX + larghezza(p.testo, 0) / 2 + 1, m.camX + LARGO - larghezza(p.testo, 0) / 2 - 1), p.y, p.c, 0);
}
/** Lampo: riempie i LED spenti e si dirada in pochi fotogrammi. Mai più di tre al secondo. */
function disegnaLampo(m, d) {
  const f = m.effetti;
  if (f.lampo <= 0) return;
  if (tela.sola) { segno(tela.lista, SEGNO.lampo, f.tinta, stringi(f.lampo / 0.13, 0, 1)); return; }
  const pieno = f.lampo > 0.1, rado = f.lampo < 0.05;
  for (let y = TESTATA; y < FASCIA; y++) for (let x = 0, i = y * LARGO; x < LARGO; x++, i++) if (d[i] === K && (pieno || ((x + y) & 1) === 0 && (!rado || (x & 3) === 0))) d[i] = f.tinta;
}
const maschera = new Uint8Array(LARGO * CAMPO);
function disegnaLuce(m, d) {
  const f = m.effetti;
  if (!f.nLuci) return;
  if (tela.sola) {
    for (let i = 0; i < f.nLuci; i++) segno(tela.lista, SEGNO.luce, f.luci[i * 3] + tela.ox, f.luci[i * 3 + 1] + tela.oy, f.luci[i * 3 + 2]);
    return;
  }
  maschera.fill(0);
  const { x0, y0, x1, y1, ox, oy } = tela;
  puntaSu(maschera, LARGO, 0, 0, LARGO, CAMPO, ox, oy - TESTATA);
  for (let giro = 0; giro < 2; giro++) {   // prima tutti i bordi, poi tutti gli interni: due luci vicine si uniscono
    for (let i = 0; i < f.nLuci; i++) cerchio(f.luci[i * 3], f.luci[i * 3 + 1], f.luci[i * 3 + 2] - giro * 2, giro + 1, false);
  }
  puntaSu(d, LARGO, x0, y0, x1, y1, ox, oy);
  for (let i = 0, j = TESTATA * LARGO; i < maschera.length; i++, j++) { const v = maschera[i]; if (v !== 2) d[j] = v === 0 ? K : SCURO[d[j]]; }
}

// ---- disegni della cartuccia: si mettono in fila e durano un fotogramma ----
const OP = { px: 1, rect: 2, circle: 3, ring: 4, line: 5, text: 6 };
function creaCoda() {
  return { n: 0, op: new Uint8Array(256), c: new Uint8Array(256), v: new Float64Array(1024), s: [], quanteS: 0, scorta: [] };
}
function ingrandisci(q) {
  const n = q.op.length * 2, op = new Uint8Array(n), c = new Uint8Array(n), v = new Float64Array(n * 4);
  op.set(q.op); c.set(q.c); v.set(q.v); q.op = op; q.c = c; q.v = v;
}
function svuotaCoda(m) { m.coda.n = 0; m.coda.quanteS = 0; m.effetti.nLuci = 0; }

function traccia(op, a, b, c, d, t, s) {
  if (op === OP.px) punto(a, b, t);
  else if (op === OP.rect) lastra(a, b, c, d, t);
  else if (op === OP.circle) cerchio(a, b, c, t, false);
  else if (op === OP.ring) cerchio(a, b, c, t, true);
  else if (op === OP.line) linea(a, b, c, d, t);
  else testoCentrato(s, a, b, t, c);
}
function accoda(m, op, a, b, c, d, t, s) {
  if (m.suFondo) { traccia(op, a, b, c, d, t, s); return; }
  const q = m.coda;
  if (q.n >= LIMITI.disegni) guasta('E_LEAK', `more than ${LIMITI.disegni} drawing calls in one frame`, 'draw still things once with g.bg()');
  if (q.n >= q.op.length) ingrandisci(q);
  const i = q.n++;
  q.op[i] = op; q.c[i] = t; q.v[i * 4] = a; q.v[i * 4 + 1] = b; q.v[i * 4 + 2] = c;
  if (op === OP.text) { q.v[i * 4 + 3] = q.quanteS; q.s[q.quanteS++] = s; } else q.v[i * 4 + 3] = d;
}
function disegnaCoda(m) {
  const { op, c, v, s, n } = m.coda;
  for (let i = 0, k = 0; i < n; i++, k += 4) traccia(op[i], v[k], v[k + 1], v[k + 2], v[k + 3], c[i], op[i] === OP.text ? s[v[k + 3]] : null);
}
let fondiFatti = 0;
/** Lo sfondo si disegna una volta sola su una tela grande come il mondo (o ripetuta, se il mondo è enorme). */
function dipingiFondo(m, fn, daCapo) {
  const intero = m.larga * m.alta <= 1e6, w = intero ? m.larga : LARGO, h = intero ? m.alta : CAMPO;
  if (daCapo || !m.fondo || m.fondo.w !== w || m.fondo.h !== h) m.fondo = { w, h, d: new Uint8Array(w * h), lista: m.partita.muto ? null : creaLista() };
  puntaSu(m.fondo.d, w, 0, 0, w, h, 0, 0);
  const { lista, sola } = tela;   // draw() può rifare lo sfondo mentre si scrive il fotogramma liscio
  m.suFondo = true; tela.lista = m.fondo.lista; tela.sola = false; m.fondo.volta = ++fondiFatti;
  try { m.partita.chiama(m, 'bg', fn); } finally { m.suFondo = false; tela.lista = lista; tela.sola = sola; }
}

// ---- suoni ----
const SUONI = ['coin', 'jump', 'shoot', 'hit', 'boom', 'power', 'click', 'step', 'win', 'lose'];
const SINONIMI_SUONI = { explosion: 'boom', explode: 'boom', bomb: 'boom', laser: 'shoot', pew: 'shoot', fire: 'shoot', pickup: 'coin', collect: 'coin', score: 'coin', gem: 'coin', eat: 'coin', powerup: 'power',
  levelup: 'power', bonus: 'power', hurt: 'hit', damage: 'hit', impact: 'hit', bounce: 'click', beep: 'click', blip: 'click', tick: 'click', select: 'click', tap: 'click', walk: 'step', move: 'step', gameover: 'lose', die: 'lose', death: 'lose', victory: 'win' };
const ONDE = ['square', 'triangle', 'saw', 'noise'];
const SINONIMI_ONDE = { sawtooth: 'saw', sine: 'triangle', sin: 'triangle', pulse: 'square', white: 'noise', tri: 'triangle' };
const NOTA = /^(?:[a-g][#b]?[0-8]|-|\.|_)$/i;
function onda(v, nome) {
  if (v === undefined) return 'square';
  return ONDE.includes(v) ? v : guasta('E_API', `${nome}: unknown wave ${JSON.stringify(v)}`, forse(v, ONDE, SINONIMI_ONDE));
}
function musica(m, note, opz) {
  if (note === null || note === undefined || note === '' || note === false) { m.partita.musica(null); return; }
  const lista = (Array.isArray(note) ? note.join(' ') : String(note)).trim().split(/\s+/);
  const storta = lista.find((n) => !NOTA.test(n));
  if (storta !== undefined) guasta('E_API', `g.music(): "${breve(storta, 12)}" is not a note`, 'notes are like c4 f#3 bb5, "-" is a rest');
  if (opz !== undefined && opz !== null && typeof opz !== 'object') guasta('E_API', 'g.music(notes, {bpm, wave}): the second argument is an object');
  m.partita.musica(lista.slice(0, 512).join(' ').toLowerCase(), { bpm: stringi(numero(opz?.bpm, 'g.music() bpm', 120), 30, 400), wave: onda(opz?.wave, 'g.music()') });
}

/** L'oggetto g: 61 nomi, tutti descritti in giochi/motore/API.md. */
function creaApi(m) {
  const p = m.partita, I = m.ing;
  const caso = () => (m.inDisegno ? m.casoDisegno() : m.caso());
  const n = numero, punto2 = (o, nome) => (o !== null && typeof o === 'object' ? o : guasta('E_API', `${nome} needs something with x and y, got ${o === null ? 'null' : typeof o}`, 'g.near() returns null when nothing is found'));
  const solo = (nome, consiglio) => () => guasta('E_API', `g.${nome} cannot be assigned`, consiglio);
  const g = {
    W: LARGO, H: CAMPO,
    sprite: (nome, righe, fps) => creaFigura(m, nome, righe, fps),
    add: (def) => aggiungi(m, def),
    remove: (e) => togliEntita(m, e),
    all: (tag) => { const r = []; for (const e of m.vivi) if (e[REC].viva && (tag === undefined || e.tag === tag)) r.push(e); return r; },
    count: (tag) => { let k = 0; for (const e of m.vivi) if (e[REC].viva && (tag === undefined || e.tag === tag)) k++; return k; },
    near: (e, tag) => {
      punto2(e, 'g.near()');
      let b = null, d = Infinity;
      for (const o of m.vivi) if (o !== e && o[REC].viva && (tag === undefined || o.tag === tag)) { const q = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (q < d) { d = q; b = o; } }
      return b;
    },
    onHit: (a, b, fn) => dichiaraScontro(m, a, b, fn),
    hit: (e, tag) => toccata(m, e, tag),
    toward: (e, t, v) => {
      punto2(e, 'g.toward()'); punto2(t, 'g.toward() target'); n(v, 'g.toward() speed');
      const dx = n(t.x, 'g.toward() target.x') - e.x, dy = n(t.y, 'g.toward() target.y') - e.y, l = Math.hypot(dx, dy);
      e.vx = l > 1e-6 ? dx / l * v : 0; e.vy = l > 1e-6 ? dy / l * v : 0;
    },
    touch: I.touch, stick: I.stick, tilt: I.tilt, btn: I.btn, btnp: I.btnp, swipe: '',
    map: (r, l, leg) => creaMappa(m, r, l, leg),
    grid: (c, r, l, f) => creaGriglia(c, r, l === undefined ? 8 : l, f),
    world: (w, h) => ampiezza(m, w, h),
    follow: (e) => { m.segue = e == null ? null : punto2(e, 'g.follow()'); inquadra(m); },
    cam: (x, y) => { m.segue = null; m.camX = n(x, 'g.cam() x') - LARGO / 2; m.camY = n(y, 'g.cam() y') - CAMPO / 2; inquadra(m); },
    bg: (fn) => { funzione(fn, 'g.bg()'); if (m.inAvvio) m.fondi.push(fn); else dipingiFondo(m, fn, true); },
    px: (x, y, c) => accoda(m, OP.px, n(x, 'g.px() x'), n(y, 'g.px() y'), 0, 0, tinta(c)),
    rect: (x, y, w, h, c) => accoda(m, OP.rect, n(x, 'g.rect() x'), n(y, 'g.rect() y'), n(w, 'g.rect() w'), n(h, 'g.rect() h'), tinta(c)),
    circle: (x, y, r, c) => accoda(m, OP.circle, n(x, 'g.circle() x'), n(y, 'g.circle() y'), Math.min(n(r, 'g.circle() r'), 400), 0, tinta(c)),
    ring: (x, y, r, c) => accoda(m, OP.ring, n(x, 'g.ring() x'), n(y, 'g.ring() y'), Math.min(n(r, 'g.ring() r'), 400), 0, tinta(c)),
    line: (a, b, c, d, t) => accoda(m, OP.line, n(a, 'g.line() x1'), n(b, 'g.line() y1'), n(c, 'g.line() x2'), n(d, 'g.line() y2'), tinta(t)),
    text: (s, x, y, c, z) => {
      const t = breve(s, 200);
      let k = stringi(Math.round(n(z, 'g.text() size', 1)), 0, 8);
      while (k > 0 && larghezza(t, k) > LARGO) k--;   // troppo largo: carattere più piccolo
      accoda(m, OP.text, n(x, 'g.text() x'), n(y, 'g.text() y'), k, 0, tinta(c), t);
    },
    light: (x, y, r) => {
      const f = m.effetti; n(x, 'g.light() x'); n(y, 'g.light() y'); n(r, 'g.light() r');
      if (f.nLuci < LUCI) { f.luci[f.nLuci * 3] = x; f.luci[f.nLuci * 3 + 1] = y; f.luci[f.nLuci++ * 3 + 2] = Math.min(r, 400); }
    },
    burst: (x, y, c, k) => { scintille(m, n(x, 'g.burst() x'), n(y, 'g.burst() y'), tinta(c), n(k, 'g.burst() n', 12)); p.colpo('burst'); },
    pop: (s, x, y, c) => { scritta(m, s, n(x, 'g.pop() x'), n(y, 'g.pop() y'), tinta(c)); p.colpo('pop'); },
    shake: (k) => { m.effetti.forza = stringi(n(k, 'g.shake()', 2), 0, 5); m.effetti.scossa = 0.3; p.colpo('shake'); },
    flash: (c) => { const t = tinta(c), f = m.effetti; if (f.riposo <= 0 && t !== VUOTO) { f.lampo = 0.13; f.riposo = 0.35; f.tinta = t; } },
    tween: (o, fine, sec, curva, poi) => nuovoTween(m, o, fine, sec, curva, poi),
    after: (sec, fn) => nuovoTimer(m, sec, fn, false),
    every: (sec, fn) => nuovoTimer(m, sec, fn, true),
    sfx: (nome) => { if (!SUONI.includes(nome)) guasta('E_API', `unknown sound ${JSON.stringify(nome)}`, forse(nome, SUONI, SINONIMI_SUONI)); p.colpo('sfx'); p.evento(['sfx', nome]); },
    tone: (hz, sec, w, fine) => p.evento(['tone', stringi(n(hz, 'g.tone() hz'), 20, 12000), stringi(n(sec, 'g.tone() sec', 0.1), 0.01, 3), onda(w, 'g.tone()'), stringi(n(fine, 'g.tone() hzEnd', hz), 20, 12000)]),
    music: (note, opz) => musica(m, note, opz),
    buzz: (ms) => p.evento(['buzz', stringi(Math.round(n(ms, 'g.buzz() ms', 20)), 5, 60)]),
    score: (k) => p.segna(n(k, 'g.score()', 1)),
    loseLife: () => perdiVita(m), lose: () => finisci(m, 'over'), win: () => finisci(m, 'win'), nextLevel: () => finisci(m, 'level'),
    save: (k, v) => p.conserva(String(k), v), load: (k, riserva) => p.rileggi(String(k), riserva),
    rnd: (a, b) => { if (a === undefined) return caso(); n(a, 'g.rnd() a'); return b === undefined ? caso() * a : a + caso() * (n(b, 'g.rnd() b') - a); },
    rndi: (a, b) => {
      let x = Math.ceil(n(a, 'g.rndi() a', 1)), y = Math.floor(n(b, 'g.rndi() b', x));
      if (b === undefined) x = 0;
      if (y < x) [x, y] = [y, x];
      return x + Math.floor(caso() * (y - x + 1));
    },
    pick: (a) => (a && a.length > 0 ? a[Math.floor(caso() * a.length)] : guasta('E_API', 'g.pick() needs a non-empty array')),
    chance: (k) => caso() < n(k, 'g.chance()', 0.5),
    clamp: (v, a, b) => stringi(n(v, 'g.clamp() v'), n(a, 'g.clamp() a'), n(b, 'g.clamp() b')),
    lerp: (a, b, t) => n(a, 'g.lerp() a') + (n(b, 'g.lerp() b') - a) * n(t, 'g.lerp() t'),
    dist: (a, b, c, d) => (typeof a === 'number' ? Math.hypot(n(c, 'g.dist() x2') - a, n(d, 'g.dist() y2') - n(b, 'g.dist() y1')) : Math.hypot(punto2(b, 'g.dist()').x - punto2(a, 'g.dist()').x, b.y - a.y)),
  };
  const legge = (nome, get, set) => Object.defineProperty(g, nome, { get, set, enumerable: true, configurable: false });
  const fisso = 'keep your own state in let variables inside the factory';
  legge('swipe', () => I.swipe, solo('swipe', fisso));
  legge('points', () => p.punti, solo('points', 'use g.score(n) to add points'));
  legge('best', () => p.record, solo('best', 'the engine keeps the record'));
  legge('lives', () => p.vite, (v) => { p.vite = stringi(Math.round(n(v, 'g.lives')), 0, 9); if (p.vite === 0) finisci(m, 'over'); });
  legge('level', () => p.livello, solo('level', 'use g.nextLevel()'));
  legge('time', () => m.time, solo('time', fisso));
  legge('diff', () => p.difficolta(m), solo('diff', 'it grows by itself'));
  proteggi(g, 'g', SINONIMI_G, 'keep your own state in let variables inside the factory');
  return Object.freeze(g);
}
function perdiVita(m) {
  if (m.esito || m.time < m.immune) return;
  const p = m.partita;
  p.vite = Math.max(0, p.vite - 1); m.immune = m.time + 1; p.vitePerse++;
  // lampeggia il giocatore: chi si chiama "player", oppure chi era il primo dello scontro, oppure chi è seguito dalla telecamera
  const g = m.vivi.filter((e) => e.tag === 'player');
  m.lampeggia = g.length ? g : m.scontro ? [m.scontro] : m.segue ? [m.segue] : [];
  if (p.vite === 0) finisci(m, 'over');
}
function finisci(m, esito, motivo = '') {
  if (!m.esito) { m.esito = esito; m.motivo = motivo; }
}
/** Tiene la telecamera dentro il mondo. */
function inquadra(m) {
  if (m.segue) { m.camX = numero(m.segue.x, 'g.follow() x') - LARGO / 2; m.camY = numero(m.segue.y, 'g.follow() y') - CAMPO / 2; }
  m.vistaX = stringi(m.camX, 0, m.larga - LARGO); m.vistaY = stringi(m.camY, 0, m.alta - CAMPO);   // con i decimali: serve alla grafica liscia
  m.camX = Math.round(m.vistaX); m.camY = Math.round(m.vistaY);
  m.ing.porta(m.camX, m.camY);
}

// ---- partita: titolo, livelli, vite, record, ripartenza ----
let attuale = null;                               // mondo che sta girando: gli serve Math.random
const spiaCaso = { volte: 0, dove: null };
Math.random = () => {
  if (spiaCaso.volte++ === 0) spiaCaso.dove = posizione(new Error('Math.random'));
  return attuale ? (attuale.inDisegno ? attuale.casoDisegno() : attuale.caso()) : 0.5;
};

const VOCI_META = ['title', 'how', 'controls', 'lives', 'time', 'levels', 'goal'];
const SINONIMI_META = { name: 'title', instructions: 'how', description: 'how', help: 'how', control: 'controls', input: 'controls', inputs: 'controls', life: 'lives', timer: 'time', timelimit: 'time', duration: 'time', level: 'levels', target: 'goal' };
/** Controlla la scheda della cartuccia e ne fa una copia pulita. */
function leggiMeta(meta, avvisa) {
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) guasta('E_CONTRACT', 'GOLD.game(meta, factory): meta must be an object', '{ title, how, controls, lives }');
  for (const k of Object.keys(meta)) if (!VOCI_META.includes(k)) avvisa('W_META', `meta.${breve(k, 30)} is ignored. Hint: ${forse(k, VOCI_META, SINONIMI_META)}`);
  const intero = (k, riserva, a, b) => {
    const v = meta[k] === undefined || meta[k] === null ? riserva : Number(meta[k]);
    return Number.isFinite(v) ? stringi(Math.round(v), a, b) : guasta('E_CONTRACT', `meta.${k} must be a number`);
  };
  const grezzi = meta.controls === undefined ? ['drag'] : typeof meta.controls === 'string' ? meta.controls.split(/[\s,+]+/) : meta.controls;
  if (!Array.isArray(grezzi) || !grezzi.length) guasta('E_CONTRACT', 'meta.controls must be a list', `any of: ${COMANDI.join(' ')}`);
  for (const c of grezzi) if (!COMANDI.includes(c)) guasta('E_API', `unknown control ${JSON.stringify(c)}`, forse(c, COMANDI, SINONIMI_COMANDI));
  if (typeof meta.title !== 'string' || !meta.title.trim()) avvisa('W_META', 'meta.title is missing');
  return Object.freeze({
    title: breve(typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim().toUpperCase() : 'GIOCO', 40),
    how: breve(meta.how === undefined || meta.how === null ? '' : String(meta.how).trim(), 120),
    controls: Object.freeze([...new Set(grezzi)]), lives: intero('lives', 3, 1, 9), time: intero('time', 0, 0, 3600), levels: intero('levels', 1, 1, 20), goal: intero('goal', 0, 0, 1e9),
  });
}
const NOMI_GIOCO = { init: 'start', setup: 'start', create: 'start', begin: 'start', tick: 'update', loop: 'update', step: 'update', render: 'draw', onUpdate: 'update', onStart: 'start', onDraw: 'draw' };
function controllaGioco(o) {
  if (o === null || typeof o !== 'object') guasta('E_CONTRACT', `the factory must return { start(level){}, update(dt){}, draw(){} }, got ${o === null ? 'null' : typeof o}`);
  for (const k of ['start', 'update', 'draw']) if (o[k] !== undefined && typeof o[k] !== 'function') guasta('E_CONTRACT', `${k} must be a function`);
  for (const k of Object.keys(NOMI_GIOCO)) if (typeof o[k] === 'function' && !o[NOMI_GIOCO[k]]) guasta('E_CONTRACT', `the engine never calls ${k}()`, `call it ${NOMI_GIOCO[k]}()`);
  if (!o.start && !o.update) guasta('E_CONTRACT', 'the factory must return an object with start() and update()');
  return o;
}

const DIFFICOLTA = { facile: [-0.15, 4 / 3], normale: [0, 1], difficile: [0.2, 2 / 3] };
const TARATURA_NORMALE = Object.freeze({ base: 0.15, secs: 90 });
const PAUSA_TOCCO = 0.5, DURATA_LIVELLO = 1.6;

/** o: { seed, level, best, save, tune, diff, muto, spia }. muto = collaudo: niente titolo, suoni e pause tra i livelli. */
function creaPartita(meta, fabbrica, o) {
  const [piu, per] = DIFFICOLTA[o.diff] ?? DIFFICOLTA.normale;
  const base = stringi((Number.isFinite(o.tune?.base) ? o.tune.base : TARATURA_NORMALE.base) + piu, 0, 0.9);
  const secs = stringi((Number.isFinite(o.tune?.secs) ? o.tune.secs : TARATURA_NORMALE.secs) * per, 10, 3600);
  const primoLivello = stringi(Math.round(Number(o.level) || 1), 1, meta.levels);
  const p = {
    meta, ingressi: creaIngressi(meta.controls), muto: !!o.muto, fase: 'title', t: 0, giro: 0, seme: (Number(o.seed) || 0) >>> 0,
    punti: 0, puntiPrima: 0, vite: meta.lives, vitePerse: 0, livello: primoLivello, record: Math.max(0, Math.round(Number(o.best) || 0)), nuovoRecord: false,
    mondo: null, gioco: null, vetrina: null, fermo: null, fermaLista: null, segnate: 0, colpi: 0, ultimoScontro: '', avvisi: new Map(),
    chiama, avvisa, scontroVisto, evento, musica, conserva, rileggi, segna, difficolta, colpo, passo, stato, prendiEventi, inizia,
  };
  let eventi = [], daSalvare = false, daSegnare = false, canto, cantoOra = null;
  let salvati = {};
  if (o.save && typeof o.save === 'object' && !Array.isArray(o.save)) salvati = { ...o.save };

  // --- ciò che chiede il mondo ---
  function contesto(m) {
    const d = p.ingressi.touch;
    return `${m.dove}, t=${m.time.toFixed(2)} s, level ${p.livello}, points ${p.punti}, lives ${p.vite}${d.down ? `, touch at (${Math.round(d.x)},${Math.round(d.y)})` : ''}${p.ultimoScontro ? `, last onHit ${p.ultimoScontro}` : ''}`;
  }
  /** Ogni funzione della cartuccia passa da qui: un errore diventa una Fermata con riga e contesto. */
  function chiama(m, dove, fn, che, a, b) {
    const prima = m.dove, altro = attuale;
    m.dove = dove; attuale = m; ultimoGuasto = null;
    let esito;
    try { esito = fn.call(che, a, b); } catch (e) { throw e instanceof Fermata ? e : new Fermata(descrivi(e, contesto(m))); }
    if (ultimoGuasto) throw new Fermata(descrivi(ultimoGuasto, contesto(m)));   // nascosto da un try/catch
    m.dove = prima; attuale = altro;
    return esito;
  }
  function avvisa(codice, messaggio) { if (p.avvisi.size < 20) p.avvisi.set(messaggio, codice); }
  function scontroVisto(m, s, a, b) {
    const punti = p.punti, perse = p.vitePerse;
    p.ultimoScontro = `${s.a}>${s.b}`;
    chiama(m, `onHit ${s.a}>${s.b}`, s.fn, undefined, a, b);
    o.spia?.(s, p.punti - punti, p.vitePerse - perse, m);
  }
  function colpo() { p.colpi++; }
  function evento(e) {
    if (p.muto || eventi.length >= LIMITI.eventi || (e[0] === 'sfx' && eventi.some((x) => x[0] === 'sfx' && x[1] === e[1]))) return;
    eventi.push(e);
  }
  function musica(note, opz) {
    const chiave = note === null ? null : `${note}|${opz.bpm}|${opz.wave}`;
    if (chiave === cantoOra) return;
    cantoOra = chiave; canto = note === null ? ['music', null] : ['music', note, opz];
  }
  function segna(n) { p.segnate++; p.punti = stringi(Math.round(p.punti + n), 0, 999999999); }
  function conserva(k, v) {
    const t = v === undefined ? undefined : JSON.stringify(v), copia = { ...salvati };
    if (t === undefined) delete copia[k]; else copia[k] = JSON.parse(t);
    if (JSON.stringify(copia).length > LIMITI.salvati) guasta('E_LEAK', 'g.save(): more than 4 KB of saved data');
    salvati = copia; daSalvare = true;
  }
  function rileggi(k, riserva) { return Object.prototype.hasOwnProperty.call(salvati, k) ? JSON.parse(JSON.stringify(salvati[k])) : riserva; }
  function difficolta(m) {
    const livelli = meta.levels > 1 ? 0.5 * (p.livello - 1) / (meta.levels - 1) : 0;
    return stringi(base + m.time / secs + livelli, 0, 1);
  }
  /** Al massimo 16 eventi: prima ciò che non si può perdere. */
  function prendiEventi() {
    const e = [];
    if (daSegnare) e.push(['best', p.record]);
    if (daSalvare) e.push(['save', salvati]);
    if (canto) e.push(canto);
    daSegnare = daSalvare = false; canto = undefined;
    for (const x of eventi) if (e.length < LIMITI.eventi) e.push(x);
    eventi = [];
    return e;
  }

  // --- fasi ---
  function apri(m) {
    const gioco = chiama(m, 'factory', fabbrica, undefined, creaApi(m));
    chiama(m, 'factory', controllaGioco, undefined, gioco);
    return gioco;
  }
  function entra(livello) {
    p.livello = livello; p.puntiPrima = p.punti; p.fase = 'play'; p.t = 0; p.ultimoScontro = '';
    p.ingressi.pulisci();
    const m = p.mondo = creaMondo(p, mescola(p.seme, p.giro * 64 + livello));
    p.gioco = apri(m);
    if (p.gioco.start) chiama(m, 'start', p.gioco.start, p.gioco, livello);
    m.inAvvio = false;
    for (const fn of m.fondi) dipingiFondo(m, fn, false);
    m.fondi = [];
    spazza(m); chiama(m, 'follow', inquadra, undefined, m);
  }
  function inizia() {
    p.giro++; p.punti = 0; p.vite = meta.lives; p.vitePerse = 0; p.nuovoRecord = false; p.vetrina = null; p.fermo = null;
    musica(null);
    evento(['sfx', 'power']);
    entra(primoLivello);
  }
  function cambia(fase) {
    p.mondo.effetti.lampo = p.mondo.effetti.scossa = 0;   // la foto resta sullo schermo: senza lampi e diritta
    if (!p.muto) p.fermo = fotografa(p);
    p.fase = fase; p.t = 0;
  }
  function chiudi(fase) {
    cambia(fase);
    musica(null);
    evento(['sfx', fase === 'win' ? 'win' : 'lose']);
    if (p.punti > p.record) { p.record = p.punti; p.nuovoRecord = true; daSegnare = true; }
  }
  function gioca() {
    const m = p.mondo;
    m.passo++; m.time = m.passo * DT;
    svuotaCoda(m);
    p.ingressi.porta(m.camX, m.camY);
    faiTimer(m);
    chiama(m, 'tween', faiTween, undefined, m);
    if (p.gioco.update && !m.esito) chiama(m, 'update', p.gioco.update, p.gioco, DT);
    chiama(m, 'movement', muovi, undefined, m);
    if (!m.esito) chiama(m, 'collisions', scontri, undefined, m);
    chiama(m, 'follow', inquadra, undefined, m);
    faiEffetti(m); spazza(m); ricorda(m);
    if (meta.goal > 0 && p.punti - p.puntiPrima >= meta.goal) finisci(m, 'level');
    if (meta.time > 0 && m.time >= meta.time) finisci(m, 'over', 'tempo');
    if (!m.esito) return;
    if (m.esito === 'level' && p.livello < meta.levels) {
      if (p.muto) { entra(p.livello + 1); return; }
      evento(['sfx', 'win']); cambia('level');
    } else chiudi(m.esito === 'over' ? 'over' : 'win');
  }
  /** Un sessantesimo di secondo. dita e tilt arrivano solo con il primo passo di un messaggio. */
  function passo(primo, dita, tilt) {
    if (primo) p.ingressi.passo(dita, tilt); else p.ingressi.continua();
    p.t += DT;
    const tocco = p.ingressi.appena;
    if (p.fase === 'play') gioca();
    else if (p.fase === 'title') { if (tocco && p.t > 0.2) inizia(); } else if (p.fase === 'level') {
      if (p.t >= DURATA_LIVELLO || (tocco && p.t >= PAUSA_TOCCO)) entra(p.livello + 1);
    } else if (tocco && p.t >= PAUSA_TOCCO) inizia();
  }
  function stato() {
    return { phase: p.fase, points: p.punti, best: p.record, lives: p.vite, level: p.livello, time: p.mondo ? Math.round(p.mondo.time * 100) / 100 : 0 };
  }

  if (p.muto) inizia();
  else {   // il titolo mostra le figure del gioco; se la fabbrica è rotta si sa subito
    p.vetrina = creaMondo(p, p.seme);
    apri(p.vetrina);
    musica(null); eventi = []; canto = undefined; daSalvare = false;
  }
  return p;
}

// ---- ciò che si vede ----
const CUORE = figuraDa(['rr.rr', 'rrrrr', 'rrrrr', '.rrr.', '..r..']), CUORE_SPENTO = CUORE.map((c) => (c === VUOTO ? c : D1));
function figuraDa(righe) { return Uint8Array.from(righe.join(''), (ch) => TINTE[ch.charCodeAt(0)]); }
const ordine = [];
const resto = (a, n) => ((a % n) + n) % n;
const scintillio = (x, y) => mescola(x * 193 + y, 77) / 4294967296;

function disegnaEntita(m, e) {
  const r = e[REC];
  if (e.sprite !== r.nome && (e.sprite != null || r.nome !== null)) vesti(m, e, r);
  if (r.fig) {
    const f = r.fig, k = f.fps ? Math.floor((m.time - r.nato) * f.fps + 1e-6) % f.byte.length : 0;
    const a = e.x - f.w / 2, b = e.y - f.h / 2;
    if (tela.sola) figura(f.byte[k], f.w, f.h, a, b, `${f.nome}/${k}`); else figura(f.byte[k], f.w, f.h, Math.floor(a + 0.5), Math.floor(b + 0.5));
    return;
  }
  if (tela.sola) {
    const w = Math.max(1, e.w), h = Math.max(1, e.h), c = tinta(e.color);
    if (e.shape === 'box') lastra(e.x - w / 2, e.y - h / 2, w, h, c); else ovale(e.x - w / 2, e.y - h / 2, w, h, c, e.shape === 'ring');
    return;
  }
  const w = Math.max(1, Math.round(e.w)), h = Math.max(1, Math.round(e.h)), x = Math.floor(e.x - w / 2 + 0.5), y = Math.floor(e.y - h / 2 + 0.5), c = tinta(e.color);
  if (e.shape === 'box') lastra(x, y, w, h, c); else ovale(x, y, w, h, c, e.shape === 'ring');
}
function disegnaTutte(m) {
  ordine.length = 0;
  for (const e of m.vivi) {
    if (!e[REC].viva) continue;
    let i = ordine.length;
    ordine.push(e);
    while (i > 0 && ordine[i - 1].z > e.z) { ordine[i] = ordine[i - 1]; i--; }
    ordine[i] = e;
  }
  const spente = m.time < m.immune && Math.floor(m.time * 12) % 2 === 1;
  for (const e of ordine) if (!(spente && m.lampeggia.includes(e))) disegnaEntita(m, e);
  ordine.length = 0;
}
function copiaFondo(m, d, ox, oy) {
  const f = m.fondo;
  if (!f) return;
  if (tela.sola) { segno(tela.lista, SEGNO.fondo, f.volta, ox, oy + TESTATA, f.w, f.h, 0); return; }
  if (ox === 0 && oy === 0 && f.w === LARGO && f.h === CAMPO) { d.set(f.d, TESTATA * LARGO); return; }
  const x0 = resto(-ox, f.w);
  for (let y = 0, i = TESTATA * LARGO; y < CAMPO; y++) {
    const riga = resto(y - oy, f.h) * f.w;
    for (let x = 0, q = x0; x < LARGO; x++, i++) { d[i] = f.d[riga + q]; if (++q === f.w) q = 0; }
  }
}
/** Il campo di gioco, righe 12–171. Non chiama la cartuccia. */
function disegnaCampo(m, d) {
  const f = m.effetti;
  let sx = 0, sy = 0;
  if (f.scossa > 0) {
    const forza = f.forza * f.scossa / 0.3, h = mescola(m.passo, 5);
    sx = Math.round(((h & 255) / 127.5 - 1) * forza); sy = Math.round((((h >> 8) & 255) / 127.5 - 1) * forza);
  }
  const ox = sx - (tela.sola ? m.vistaX : m.camX), oy = sy - (tela.sola ? m.vistaY : m.camY);
  if (tela.sola) segno(tela.lista, SEGNO.ritaglio, 0, TESTATA, LARGO, FASCIA);
  copiaFondo(m, d, ox, oy);
  puntaSu(d, LARGO, 0, TESTATA, LARGO, FASCIA, ox, oy + TESTATA);
  disegnaMappa(m); disegnaTutte(m); disegnaCoda(m); disegnaScintille(m); disegnaLuce(m, d); disegnaLampo(m, d); disegnaScritte(m);
  schermoIntero(d);
}
/** draw() della cartuccia: i suoi disegni si aggiungono a quelli fatti in update(). */
function chiediDisegni(p) {
  const m = p.mondo;
  if (!p.gioco.draw) return;
  m.inDisegno = true;
  try { p.chiama(m, 'draw', p.gioco.draw, p.gioco); } finally { m.inDisegno = false; }
}
function fotografa(p) {
  const d = new Uint8Array(PUNTI_BUFFER);
  chiediDisegni(p); disegnaCampo(p.mondo, d);
  const l = creaLista();
  scrivendo(l, () => disegnaCampo(p.mondo, null));
  p.fermaLista = l;
  return d;
}

// ---- testata: il foro della fotocamera copre le colonne 41–48, il tasto pausa sta oltre la 74 ----
function disegnaTestata(p) {
  const m = p.mondo, s = String(p.punti), meta = p.meta;
  testo(s, 2, s.length > 6 ? 2 : 1, p.punti > p.record && p.record > 0 ? Y : W, s.length > 6 ? 0 : 1);
  const frazione = meta.goal > 0 ? (p.punti - p.puntiPrima) / meta.goal : meta.time > 0 ? 1 - m.time / meta.time : -1;
  if (frazione >= 0) { lastra(2, 10, 36, 1, D1); lastra(2, 10, Math.round(36 * stringi(frazione, 0, 1)), 1, meta.goal > 0 ? Y : frazione < 0.2 ? R : C); }
  const spento = m.time < m.immune && Math.floor(m.time * 8) % 2 === 1;
  if (meta.lives > 1 || p.vite > 1) {
    const viste = Math.min(p.vite, 4);
    if (p.vite <= 4) for (let i = 0; i < Math.max(viste, Math.min(meta.lives, 4)); i++) figura(i < p.vite && !spento ? CUORE : CUORE_SPENTO, 5, 5, 51 + i * 6, 1);
    else { figura(spento ? CUORE_SPENTO : CUORE, 5, 5, 51, 1); testo(`×${p.vite}`, 58, 1, W, 0); }
  }
  const sotto = meta.levels > 1 ? `L${p.livello}` : '', secondi = meta.time > 0 ? String(Math.max(0, Math.ceil(meta.time - m.time))) : '';
  if (sotto) testo(sotto, 51, 7, C, 0);
  if (secondi) testo(secondi, 74 - larghezza(secondi, 0), 7, frazione < 0.2 && meta.goal === 0 ? R : W, 0);
  if (!sotto && !secondi && p.record > 0) testo(`R${p.record}`, 51, 7, D1, 0);
  lastra(80, 2, 2, 7, S1); lastra(84, 2, 2, 7, S1);
}

// ---- fascia dei comandi: righe 172–192 ----
const COLORE_TASTO = { left: C, right: C, a: G, b: O };
function freccia(cx, cy, verso, c) { if (tela.sola) segno(tela.lista, SEGNO.freccia, cx, cy, VERSI.indexOf(verso), c, 4.5); else for (let i = 0; i < 5; i++) lastra(cx + (verso === 'left' ? i - 3 : 2 - i), cy - i, 1, 2 * i + 1, c); }
function freccetta(cx, cy, verso, c) { if (tela.sola) segno(tela.lista, SEGNO.freccia, cx, cy, VERSI.indexOf(verso), c, 2.5); else for (let i = 0; i < 3; i++) lastra(cx - i, cy + (verso === 'up' ? i - 1 : 1 - i), 2 * i + 1, 1, c); }
function disegnaFascia(p) {
  const I = p.ingressi, comandi = p.meta.controls, cy = 182;
  for (const [nome, x0, x1] of I.tasti) {
    const acceso = I.btn[nome], c = COLORE_TASTO[nome], cx = Math.floor((x0 + x1) / 2);
    if (acceso) lastra(x0 + 2, 175, x1 - x0 - 3, 15, c);
    cornice(x0 + 1, 174, x1 - x0 - 1, 17, acceso ? W : SCURO[c]);
    if (nome === 'left' || nome === 'right') freccia(cx, cy, nome, acceso ? K : c); else testoCentrato(nome.toUpperCase(), cx + 0.5, cy + 0.5, acceso ? K : c, 1);
  }
  if (I.tasti.length === 0) {
    const giu = I.touch.down, x = stringi(Math.floor(I.sx), 3, 86);
    if (comandi.includes('stick') && !I.base) { ovale(35, 173, 19, 19, N, true); ovale(42, 180, 5, 5, D1, false); }
    else if (comandi.includes('swipe')) {
      p.gesto = I.swipe ? { verso: I.swipe, t: 0.25 } : p.gesto && p.gesto.t > 0 ? { ...p.gesto, t: p.gesto.t - DT } : null;
      const c = (v) => (p.gesto?.verso === v ? Y : N);
      freccia(36, cy, 'left', c('left')); freccia(53, cy, 'right', c('right')); freccetta(45, 177, 'up', c('up')); freccetta(45, 187, 'down', c('down'));
    } else if (comandi.includes('drag')) { lastra(3, cy, 84, 1, N); if (giu) { lastra(x - 3, cy - 1, 7, 3, Y); punto(x, cy, W); } else lastra(43, cy - 1, 5, 3, D1); }
    else if (comandi.includes('tap')) { ovale(38, 175, 15, 15, giu ? Y : N, true); ovale(42, 179, 7, 7, giu ? W : N, false); }
    if (comandi.includes('tilt')) { lastra(15, 190, 60, 1, N); lastra(Math.round(45 + I.tilt.x * 28) - 1, 189, 3, 3, C); }
  }
  if (I.base) { ovale(Math.round(I.base.x) - 12, Math.round(I.base.y) - 12, 25, 25, D1, true); ovale(Math.round(I.base.x + I.stick.x * 10) - 3, Math.round(I.base.y + I.stick.y * 10) - 3, 7, 7, S1, false); }
}

// ---- cartelli ----
/** Spegne l'ultima immagine del gioco un LED alla volta e la lascia scura sullo sfondo. */
function velo(p, d) {
  const q = stringi(p.t / 0.45, 0, 1), f = p.fermo;
  if (tela.sola) { accodaLista(tela.lista, p.fermaLista); segno(tela.lista, SEGNO.velo, q); return; }
  for (let y = TESTATA, i = TESTATA * LARGO; y < FASCIA; y++) for (let x = 0; x < LARGO; x++, i++) d[i] = scintillio(x, y) < q ? (((x + y) & 1) === 0 ? SCURO[f[i]] : K) : f[i];
}
function invito(righe, y, t) {
  if (t % 1 < 0.68) righe.forEach((r, i) => testoCentrato(r, 45, y + i * 10, W, 1));
}
function insegna(str, cy, t, colori, sx, sy) {
  if (tela.sola) { segno(tela.lista, SEGNO.insegna, segnoTesto(tela.lista, str), cy, t, sx, sy, colori[1], colori[2], colori[3]); return; }
  const g = str.length, x0 = Math.round(45 - (g * 6 - 1) * sx / 2);
  for (let k = 0; k < g; k++) {
    const u = stringi((t - k * 0.045) / 0.6, 0, 1), cade = Math.round((1 - CURVE.bounce(u)) * -70), onda2 = u >= 1 ? Math.round(Math.sin(t * 2.4 - k * 0.6) * 0.9) : 0;
    if (t - k * 0.045 <= 0) continue;
    const gl = glifo(GLIFI5, str[k]);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
      if (!((gl[j] >> i) & 1)) continue;
      const x = x0 + (k * 6 + i) * sx, y = cy + j * sy + cade + onda2;
      lastra(x + sx - 1, y + 1, sx, sy, colori[3]);   // con le lettere strette l'ombra di lato riempirebbe lo spazio tra una e l'altra
    }
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
      if (!((gl[j] >> i) & 1)) continue;
      for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
        const x = x0 + (k * 6 + i) * sx + a, y = cy + j * sy + b, lampo = resto(x + y * 0.6 - t * 70, 190);   // il riflesso attraversa le lettere
        punto(x, y + cade + onda2, lampo < 4 ? W : lampo < 9 ? colori[0] : (j * sy + b) / (7 * sy) < 0.45 ? colori[1] : colori[2]);
      }
    }
  }
}
function cielo(t) {
  if (tela.sola) { segno(tela.lista, SEGNO.cielo, t); return; }
  for (let k = 0; k < 46; k++) {
    const h = mescola(k, 991), v = 3 + (h >> 20) % 9, y = resto(((h >> 8) % 190) + t * v, 190), brilla = Math.sin(t * 2 + k * 1.7);
    punto(h % 90, y, v > 8 ? (brilla > 0.6 ? W : B) : brilla > 0.75 ? D1 : N);
  }
  for (let x = 0; x < LARGO; x++) {
    const a = 184 + Math.sin(x * 0.11 + t * 1.3) * 4 + Math.sin(x * 0.05 - t * 0.8) * 3, b = 187 + Math.sin(x * 0.09 - t * 1.1) * 3;
    lastra(x, Math.round(a), 1, 193 - Math.round(a), N); punto(x, a, B);
    if ((x & 1) === 0) punto(x, b, C);
  }
}
function parata(m, t, y) {
  if (!m.figure.size) return;
  const f = [...m.figure.values()].filter((q) => q.w <= 24 && q.h <= 20).slice(0, 5);
  if (!f.length) return;
  const passo = Math.max(26, ...f.map((q) => q.w + 8)), giro = Math.max(passo * f.length, 90 + passo);
  f.forEach((q, i) => {
    const x = resto(i * passo + t * 16, giro) - passo / 2, salto = Math.abs(Math.sin(t * 5 + i)) * 3;
    figura(q.byte[q.fps ? Math.floor(t * q.fps) % q.byte.length : 0], q.w, q.h, tela.sola ? x - q.w / 2 : Math.round(x - q.w / 2), tela.sola ? y - q.h / 2 - salto : Math.round(y - q.h / 2 - salto), `${q.nome}/0`);
  });
}
function disegnaTitolo(p) {
  const t = p.t, parole = aCapo(p.meta.title, 14), grandi = aCapo(p.meta.title, 7);
  const doppio = grandi.length <= 3 && p.meta.title.split(' ').every((x) => x.length <= 7), righe = doppio ? grandi : parole.slice(0, 4);
  cielo(t);
  const alto = 18, y0 = Math.max(18, 50 - Math.round(righe.length * alto / 2));
  righe.forEach((r, i) => insegna(r, y0 + i * alto, t - i * 0.25, [Y, Y, O, T1], doppio ? 2 : 1, 2));
  const base = y0 + righe.length * alto + 2, apre = Math.round(stringi((t - 0.5) / 0.5, 0, 1) * 36);
  lastra(45 - apre, base, apre * 2, 1, O);
  if (t > 0.8) parata(p.vetrina, t - 0.8, base + 16);
  const come = p.meta.how.toUpperCase();
  let testoCome = aCapo(come, 14), misura = 1;
  if (testoCome.length > 4) { testoCome = aCapo(come, 21).slice(0, 6); misura = 0; }
  if (t > 0.6) testoCome.forEach((r, i) => testoCentrato(r, 45, base + 34 + i * (misura ? 9 : 7), S1, misura));
  if (p.record > 0) testoCentrato(`RECORD ${p.record}`, 45, 148, Y, 0);
  if (t > 0.9) invito(['TOCCA PER', 'GIOCARE'], 160, t);
}
const TITOLI = { over: 'HAI PERSO', win: 'HAI VINTO!', tempo: 'TEMPO!' };
function disegnaFine(p, d) {
  velo(p, d);
  const vinto = p.fase === 'win', t = p.t;
  if (vinto) for (let k = 0; k < 60; k++) {   // coriandoli
    const h = mescola(k, 313), y = TESTATA + resto((h >> 9) % 160 + t * (18 + (h >> 4) % 22), 160);
    punto(resto(h % 90 + Math.sin(t * 2 + k) * 4, 90), y, [Y, G, C, M1, R, W][k % 6]);
  }
  const punti = String(p.punti), misura = punti.length <= 3 ? 3 : punti.length <= 6 ? 2 : 1;
  const quanti = p.meta.goal > 0 || p.punti > 0 || p.segnate > 0;
  insegna(p.mondo.motivo === 'tempo' ? TITOLI.tempo : TITOLI[p.fase], 40, t, vinto ? [W, Y, G, N] : [W, O, R, K], 1, 2);
  if (t > 0.3 && quanti) {
    const conto = String(Math.round(p.punti * stringi((t - 0.3) / 0.6, 0, 1)));
    lastra(6, 68, 78, 11 + 7 * misura + 8, K); cornice(6, 68, 78, 11 + 7 * misura + 8, SCURO[Y]);
    testoCentrato('PUNTI', 45, 74, S1, 0); testoCentrato(conto, 45, 81 + 3.5 * misura, Y, misura);
  }
  if (t > 0.7) {
    if (p.nuovoRecord) testoCentrato('NUOVO RECORD!', 45, 118, [Y, O, W, Y][Math.floor(t * 8) % 4], 1);
    else if (p.record > 0) testoCentrato(`RECORD ${p.record}`, 45, 118, S1, 0);
  }
  if (t >= PAUSA_TOCCO) invito(['TOCCA PER', 'RIGIOCARE'], 146, t);
}
function disegnaPassaggio(p, d) {
  velo(p, d);
  const apre = Math.round(CURVE.out(stringi(p.t / 0.3, 0, 1)) * 19);
  lastra(0, 88 - apre, 90, apre * 2, K); lastra(0, 88 - apre, 90, 1, C); lastra(0, 88 + apre, 90, 1, C);
  if (p.t > 0.25) insegna(`LIVELLO ${p.livello + 1}`, 76, p.t - 0.25, [W, C, B, N], 1, 2);
  if (p.t > 0.7) testoCentrato('PRONTI!', 45, 99, Y, 0);
}

/** Un fotogramma intero come lista di disegni, per la grafica liscia. */
function elencaPartita(p, l) {
  svuotaLista(l);
  scrivendo(l, () => disegnaPartita(p, null));
}
/** Un fotogramma intero nel buffer di un byte per LED. */
function disegnaPartita(p, d) {
  schermoIntero(d); d?.fill(K);
  if (p.fase === 'title') { disegnaTitolo(p); return; }
  if (p.fase === 'play') { chiediDisegni(p); disegnaCampo(p.mondo, d); disegnaTestata(p); disegnaFascia(p); return; }
  puntaSu(d, LARGO, 0, TESTATA, LARGO, ALTO, 0, 0);   // le lettere che cadono non passano sulla testata
  if (p.fase === 'level') disegnaPassaggio(p, d); else disegnaFine(p, d);
  schermoIntero(d); disegnaTestata(p);
}

// ---- robot del collaudo: muovono dita vere, le stesse che manda la pagina ----
const BIT = { left: 1, right: 2, b: 4, a: 8 };
const nuovaMano = () => ({ giu: false, x: 45, y: 140, tasti: 0, tx: 0, ty: 0 });

/** Trasforma la mano di prima in quella di adesso con eventi [tipo, dito, x, y]. */
function creaDita(ingressi) {
  let giu = false, x = 0, y = 0, tasti = 0;
  const centri = ingressi.tasti.map(([n, a, b], i) => [BIT[n], 11 + i, (a + b + 1) / 2]);
  return (mano) => {
    if (mano.giu === giu && mano.tasti === tasti && (!giu || (mano.x === x && mano.y === y))) return null;
    const e = [];
    if (mano.giu && !giu) e.push([0, 1, mano.x, mano.y]); else if (!mano.giu && giu) e.push([2, 1, x, y]); else if (giu && (mano.x !== x || mano.y !== y)) e.push([1, 1, mano.x, mano.y]);
    for (const [bit, dito, cx] of centri) if ((mano.tasti ^ tasti) & bit) e.push([mano.tasti & bit ? 0 : 2, dito, cx, 182]);
    giu = mano.giu; x = mano.x; y = mano.y; tasti = mano.tasti;
    return e;
  };
}

/** Gesti a caso, adatti ai comandi del gioco. */
function creaCasuale(comandi, caso) {
  const gesti = comandi.filter((c) => c === 'drag' || c === 'tap' || c === 'swipe' || c === 'stick');
  const lr = comandi.includes('lr'), a = comandi.includes('a') || comandi.includes('ab'), b = comandi.includes('ab'), tilt = comandi.includes('tilt');
  const tra = (da, fino) => da + caso() * (fino - da);
  const ritmo = 0.7 + caso() * 1.6;   // c'è chi tocca di continuo e chi aspetta
  let tipo = '', resta = 0, durata = 0, px = 45, py = 140, vx = 0, vy = 0, tLr = 0, tA = 0, tT = 0;
  function nuovo(m) {
    const prima = tipo;
    tipo = gesti[Math.floor(caso() * gesti.length)];
    if (tipo === 'drag' && prima === 'drag') { /* il dito resta giù */ } else if (tipo === 'stick' && prima === 'stick') { /* idem */ } else m.giu = false;
    if (tipo === 'drag') { durata = Math.round(tra(8, 45)); px = tra(4, 86); py = tra(TESTATA + 6, FASCIA - 4); }
    else if (tipo === 'tap') { durata = Math.round(6 + tra(0, 39) * ritmo); px = tra(4, 86); py = tra(TESTATA + 4, FASCIA - 4); }
    else if (tipo === 'swipe') { durata = Math.round(tra(8, 34)); const v = Math.floor(caso() * 4); vx = [5, -5, 0, 0][v]; vy = [0, 0, 5, -5][v]; } else {
      durata = Math.round(tra(10, 50)); const v = caso() * Math.PI * 2; vx = Math.cos(v) * 11; vy = Math.sin(v) * 11;
    }
    resta = durata;
  }
  return (m) => {
    if (gesti.length) {
      const appena = resta <= 0;
      if (appena) { nuovo(m); if (!m.giu && m.x !== px) { m.x = tipo === 'drag' ? px : m.x; } }
      const k = durata - resta;
      if (tipo === 'drag') { if (!m.giu) { if (k > 0) m.giu = true; } else { const l = Math.max(1, resta); m.x += (px - m.x) / l; m.y += (py - m.y) / l; } }
      else if (tipo === 'tap') { if (k === 1) { m.x = px; m.y = py; m.giu = true; } else if (k === 4) m.giu = false; }
      else if (tipo === 'swipe') { if (k === 1) { m.x = 45; m.y = 110; m.giu = true; } else if (k > 1 && k < 6) { m.x += vx; m.y += vy; } else if (k === 6) m.giu = false; }
      else if (!m.giu) { if (k > 0) { m.giu = true; m.x = 22; m.y = 150; } } else { m.x = 22 + vx; m.y = 150 + vy; }
      resta--;
    }
    if (tilt && tT-- <= 0) { tT = Math.round(tra(10, 50)); m.tx = tra(-1, 1); m.ty = tra(-1, 1); }
    if (lr && tLr-- <= 0) { tLr = Math.round(tra(5, 40)); m.tasti = (m.tasti & ~3) | Math.floor(caso() * 3); }
    if (a && tA-- <= 0) { const premi = (m.tasti & 12) === 0; tA = Math.round(premi ? tra(2, 14) : tra(3, 35) * ritmo); m.tasti = (m.tasti & ~12) | (premi ? (b && caso() < 0.4 ? 4 : 8) : 0); }
  };
}

/** Che cosa si è capito dagli scontri visti: quali tag danno punti e quali tolgono vite. */
function creaSapere() {
  const voci = new Map();
  const voce = (t) => { let v = voci.get(t); if (!v) voci.set(t, v = { punti: 0, perse: 0, volte: 0, lontano: 0 }); return v; };
  return {
    voci,
    impara(s, punti, perse, m) {
      const chi = giocatore(m)?.tag, danno = perse + (m.esito === 'over' && perse === 0 ? 1 : 0);
      const altro = s.a === chi ? s.b : s.b === chi ? s.a : null;
      if (altro !== null) { const v = voce(altro); v.volte++; v.punti += punti; v.perse += danno; } else if (punti > 0) { voce(s.a).lontano++; voce(s.b).lontano++; }
    },
    valore(t) { const v = voci.get(t); return !v || !v.volte ? 0 : v.perse > 0 ? -3 : v.punti > 0 ? 1 : 0; },
    bersaglio(t) { return (voci.get(t)?.lontano ?? 0) > 0; },
  };
}
function giocatore(m) {
  let scelta = null;
  for (const e of m.vivi) if (e.tag === 'player') return e;
  if (m.segue?.[REC]?.viva) return m.segue;
  for (const s of m.scontri) for (const t of [s.a, s.b]) {
    if ((m.visti.get(t) ?? 9) > 2) continue;
    for (const e of m.vivi) if (e.tag === t && (scelta === null || e.y > scelta.y)) scelta = e;
  }
  return scelta;
}

const ANTICIPI = [0.12, 0.3, 0.55, 0.85];
/** Quanto conviene trovarsi in (x, y): vicino a ciò che dà punti, lontano da ciò che toglie vite. */
function conviene(m, io, sapere, quanti, x, y, vel) {
  let v = 0;
  for (const e of m.vivi) {
    if (e === io) continue;
    const q = sapere.valore(e.tag);
    if (q === 0) { if (sapere.bersaglio(e.tag)) v += 0.4 * Math.max(0, 1 - Math.abs(e.x + e.vx * 0.15 - x) / 60) / (quanti.get(e.tag) ?? 1) ** 2; continue; }   // la palla sì, il muro di mattoni no
    const largo = (e.w + io.w) / 2 + 3;
    for (const h of ANTICIPI) {
      const px = vel ? io.x + stringi(x - io.x, -vel * h, vel * h) : x, py = vel ? io.y + stringi(y - io.y, -vel * h, vel * h) : y;
      const d = Math.max(Math.abs(e.x + e.vx * h - px), Math.abs(e.y + (e.vy + e.ay * h / 2) * h - py));
      v += q * Math.max(0, 1 - d / largo) * (1.4 - h) + (q > 0 ? 0.05 * Math.max(0, 1 - d / 150) : 0);
    }
  }
  return v;
}
/** Regole semplici: guarda le entità e sceglie tra poche mosse. errore = quanto spesso fa una mossa a caso. */
function creaMira(comandi, caso, sapere, errore) {
  const aCaso = creaCasuale(comandi, caso);
  const ha = (c) => comandi.includes(c);
  let mx = 45, my = 140, svago = 0, dopo = 0, verso = -1;
  const quanti = new Map();
  const DIR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  function direzione(m, io, quante, vel) {
    let b = 0, meglio = -Infinity;
    for (let k = 0; k < quante; k++) {
      const v = conviene(m, io, sapere, quanti, stringi(io.x + DIR[k][0] * vel, 3, m.larga - 3), stringi(io.y + DIR[k][1] * vel, 3, m.alta - 3), vel) - (k === verso ? 0 : 0.02);
      if (v > meglio) { meglio = v; b = k; }
    }
    return b;
  }
  return (mano, p, passo) => {
    const m = p.mondo, io = giocatore(m);
    if (passo % 20 === 0 && svago <= 0 && caso() < errore) svago = 20 + Math.floor(caso() * 30);
    if (svago-- > 0 || io === null || sapere.voci.size === 0 || (ha('tap') && !ha('drag'))) { aCaso(mano); return; }
    if (passo % 5 === 0 || quanti.size === 0) { quanti.clear(); for (const e of m.vivi) quanti.set(e.tag, (quanti.get(e.tag) ?? 0) + 1); }
    if (ha('drag')) {
      if (passo % 5 === 0) {
        let meglio = -Infinity;
        for (let k = 0; k <= 12; k++) for (let j = 0; j < 4; j++) {
          const x = k === 12 ? io.x - m.camX : 5 + k * 7.2, y = j === 0 ? io.y - m.camY : j * 38, v = conviene(m, io, sapere, quanti, x + m.camX, y + m.camY, 110) - Math.abs(x + m.camX - io.x) * 0.0005 - j * 0.02;
          if (v > meglio) { meglio = v; mx = x; my = y + TESTATA; }
        }
      }
      if (!mano.giu) { mano.giu = true; mano.x = stringi(io.x - m.camX, 1, 89); mano.y = stringi(io.y - m.camY + TESTATA, 13, 171); } else { mano.x += stringi(mx - mano.x, -4, 4); mano.y += stringi(my - mano.y, -4, 4); }
    } else if (ha('stick') || ha('tilt')) {
      if (passo % 6 === 0) verso = direzione(m, io, 9, 45);
      const [dx, dy] = DIR[Math.max(0, verso)];
      if (ha('tilt')) { mano.tx = dx; mano.ty = dy; }
      if (ha('stick')) { if (!mano.giu) { mano.giu = true; mano.x = 22; mano.y = 150; } else { mano.x = 22 + dx * 11; mano.y = 150 + dy * 11; } }
    } else if (ha('swipe')) {
      if (dopo-- <= 0) {
        const k = direzione(m, io, 5, 30);
        if (k > 0 && k !== verso) { verso = k; dopo = 9; mano.x = 45; mano.y = 110; mano.giu = true; return; }
        dopo = 3;
      }
      if (mano.giu) { if (dopo > 3) { mano.x += DIR[verso][0] * 5; mano.y += DIR[verso][1] * 5; } else mano.giu = false; }
    }
    if (ha('lr') && passo % 5 === 0) { const k = direzione(m, io, 3, 50); mano.tasti = (mano.tasti & ~3) | (k === 1 ? BIT.right : k === 2 ? BIT.left : 0); }
    if ((ha('a') || ha('ab')) && dopo-- <= 0) {
      const pericolo = m.vivi.some((e) => sapere.valore(e.tag) < 0 && Math.abs(e.x - io.x) < 26 && Math.abs(e.y - io.y) < 16), premi = (mano.tasti & 12) === 0 && (pericolo || caso() < 0.25);
      mano.tasti = (mano.tasti & ~12) | (premi ? (ha('ab') && caso() < 0.3 ? BIT.b : BIT.a) : 0); dopo = premi ? 5 : 3;
    }
  };
}

/** Partita registrata un passo alla volta: a parità di seme si rigioca identica. */
function creaPiano(passi) {
  return { n: 0, bit: new Uint8Array(passi), v: new Float32Array(passi * 4) };
}
function segnaPiano(piano, i, m) {
  piano.bit[i] = (m.giu ? 16 : 0) | m.tasti; piano.v[i * 4] = m.x; piano.v[i * 4 + 1] = m.y; piano.v[i * 4 + 2] = m.tx; piano.v[i * 4 + 3] = m.ty; piano.n = i + 1;
}
function leggiPiano(piano, i, m) {
  m.giu = (piano.bit[i] & 16) !== 0; m.tasti = piano.bit[i] & 15; m.x = piano.v[i * 4]; m.y = piano.v[i * 4 + 1]; m.tx = piano.v[i * 4 + 2]; m.ty = piano.v[i * 4 + 3];
}

// ---- collaudo: partite simulate a tutta velocità, senza titolo né suoni ----
const SOGLIE = {
  luci: 30, colori: 2, istanti: [1, 5],   // E_BLANK
  immobile: 3,                             // E_FROZEN: secondi con la stessa immagine
  subito: 6, subitoBravo: 18,              // E_INSTANT: mediana del robot casuale; il più bravo o quello fermo possono smentirla
  nonPerde: 90,                            // E_NOLOSE: secondi del robot fermo
  bravura: 1.5, facile: 180, piatto: 30,   // W_SKILL, W_EASY, W_FLAT
  p95: 4, massimo: 16, volteMassimo: 5,    // E_SLOW: millesimi di secondo
  semiFermo: 3, semiCasuale: 5, tentativi: 400, passiScalata: 400000, tempoCasuale: 90,
  duro: 10,                                // taratura: sotto questa mediana si prova più facile
};
const TARATURE = { duro: [{ base: 0.35, secs: 60 }, { base: 0.55, secs: 45 }, { base: 0.7, secs: 30 }], facile: [{ base: 0.05, secs: 120 }, { base: 0, secs: 180 }, { base: 0, secs: 360 }] };
const SEGNO_DI_VITA = 100;

const provino = new Uint8Array(PUNTI_BUFFER + 2), parole32 = new Uint32Array(provino.buffer);
function improntaCampo(m) {
  provino.fill(0);
  const d = provino.subarray(0, PUNTI_BUFFER);
  disegnaCampo(m, d);
  let h = 2166136261;
  for (let i = TESTATA * LARGO >> 2; i < parole32.length; i++) h = Math.imul(h ^ parole32[i], 16777619);
  return h >>> 0;
}
/** Somma di controllo delle posizioni esatte: vede anche le differenze più piccole di un LED. */
function traccia32(h, p) {
  for (const e of p.mondo.vivi) h = Math.imul(h ^ Math.imul(Math.round(e.x * 4096), 31) ^ Math.round(e.y * 4096), 16777619);
  return Math.imul(h ^ p.punti, 16777619) >>> 0;
}
function contaLuci() {
  let n = 0, viste = 0;
  for (let i = TESTATA * LARGO; i < FASCIA * LARGO; i++) if (provino[i]) { n++; viste |= 1 << provino[i]; }
  let c = 0;
  for (; viste; viste &= viste - 1) c++;
  return { luci: n, colori: c };
}
/** Ultima immagine a caratteri: 30×32, un carattere ogni 3×5 LED. */
function immagineTesto(m) {
  improntaCampo(m);
  const righe = [];
  for (let r = 0; r < 32; r++) {
    let riga = '';
    for (let c = 0; c < 30; c++) {
      const conta = new Uint8Array(16);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) conta[provino[(TESTATA + r * 5 + j) * LARGO + c * 3 + i]]++;
      let b = 0;
      for (let k = 1; k < 16; k++) if (conta[k] > (b ? conta[b] : 0)) b = k;
      riga += b ? LETTERE[b] : '.';
    }
    righe.push(riga);
  }
  return righe;
}
function statoTesto(p, seme) {
  const m = p.mondo, conta = {};
  for (const e of m.vivi) if (e[REC].viva) conta[e.tag || '(no tag)'] = (conta[e.tag || '(no tag)'] ?? 0) + 1;
  const vive = Object.entries(conta).slice(0, 12).map(([t, n]) => `${breve(t, 20)} ${n}`).join(', ');
  return `seed ${seme}, t=${m.time.toFixed(2)}: points ${p.punti}, lives ${p.vite}, level ${p.livello}; alive: ${vive || 'nothing'}`;
}
const mediana = (v) => { const o = [...v].sort((a, b) => a - b); return o.length ? o[Math.floor((o.length - 1) / 2)] : 0; };

function creaCollaudo(meta, fabbrica, ms, semeBase) {
  const inizio = adesso(), fine = inizio + ms;
  const errori = [], avvisi = new Map(), tempi = new Uint32Array(400), tuttiTempi = new Uint32Array(400);   // istogrammi a scatti di 0,1 ms: passi con disegno, passi qualunque
  const sapere = creaSapere();
  const tot = { partite: 0, passi: 0, lenti: 0, massimo: 0, somma: 0, entita: 0, scontri: new Map(), visti: new Map(), minime: new Map(), segnate: 0, colpi: 0, muti: 0 };
  let ultimoSegno = -Infinity, foto = null, livelloMassimo = 1;

  function segno(robot, subito) {
    const ora = adesso();
    if (!subito && ora - ultimoSegno < SEGNO_DI_VITA) return;
    ultimoSegno = ora;
    manda({ t: 'prova', fatto: stringi((ora - inizio) / ms, 0, 0.99), robot });
  }
  function sbaglio(codice, messaggio, altro = {}) {
    if (!errori.some((e) => e.codice === codice && (e.riga ?? null) === (altro.riga ?? null))) errori.push({ codice, messaggio, riga: null, colonna: null, contesto: '', ...altro });
  }
  function misura(durata, conDisegno) {
    if (durata > tot.massimo) tot.massimo = durata;
    if (durata > SOGLIE.massimo) tot.lenti++;
    const k = Math.min(399, Math.floor(durata * 10));
    tuttiTempi[k]++;
    if (conDisegno) tempi[k]++;
    tot.somma += durata;
  }

  /** Una partita. robot(mano, p, passo) muove la mano; entro = istante reale in cui smettere. */
  function gioca({ nome, seme, tune, secondi, robot, entro, guarda, piano }) {
    const r = { nome, seme, tempo: 0, punti: 0, livello: 1, fine: 'viva', troncata: false, impronte: [], tracce: [], immobile: false, buia: 0, istanti: 0, guasto: null, meglioLuci: 0, meglioColori: 0 };
    segno(nome, true); tot.partite++;
    let p = null, passo = 0, uguali = 0, traccia = 0;
    try {
      p = creaPartita(meta, fabbrica, { seed: seme, tune, muto: true, spia: (s, punti, perse, m) => { sapere.impara(s, punti, perse, m); const k = `${s.a}>${s.b}`; tot.scontri.set(k, (tot.scontri.get(k) ?? 0) + 1); } });
      for (const s of p.mondo.scontri) if (!tot.scontri.has(`${s.a}>${s.b}`)) tot.scontri.set(`${s.a}>${s.b}`, 0);
      const dita = creaDita(p.ingressi), mano = nuovaMano(), tilt = [0, 0], massimo = Math.round(secondi * 60);
      for (; passo < massimo; passo++) {
        robot(mano, p, passo);
        if (piano) segnaPiano(piano, passo, mano);
        tilt[0] = mano.tx; tilt[1] = mano.ty;
        const istante = SOGLIE.istanti.includes((passo + 1) / 60), mostra = guarda && passo % 15 === 14, a = adesso();
        p.passo(true, dita(mano), tilt);
        const viva = p.fase === 'play';
        if (viva) chiediDisegni(p);
        const h = mostra && viva ? improntaCampo(p.mondo) : 0, b = adesso();
        if (guarda) { traccia = traccia32(traccia, p); if (mostra) r.tracce.push(traccia); }
        misura(b - a, mostra); tot.passi++;
        if (p.mondo.quanti > tot.entita) tot.entita = p.mondo.quanti;
        if (mostra && viva) {
          uguali = h === r.impronte[r.impronte.length - 1] ? uguali + 1 : 0;
          if (uguali * 0.25 >= SOGLIE.immobile) r.immobile = true;
          r.impronte.push(h);
        }
        if (istante && viva) {
          if (!mostra) improntaCampo(p.mondo);
          const l = contaLuci(); r.istanti++;
          r.meglioLuci = Math.max(r.meglioLuci, l.luci); r.meglioColori = Math.max(r.meglioColori, l.colori);
          if (l.luci < SOGLIE.luci || l.colori < SOGLIE.colori) r.buia++;
        }
        if (!viva) { r.fine = p.fase === 'win' ? 'vinta' : p.mondo.motivo === 'tempo' ? 'tempo' : 'persa'; passo++; break; }
        if ((passo & 3) === 3) { if (b - ultimoSegno >= SEGNO_DI_VITA) segno(nome); if (b > entro) { r.troncata = true; passo++; break; } }
      }
    } catch (e) {
      const d = descrivi(e, nome);
      r.guasto = d; r.fine = 'guasto';
      sbaglio(d.codice, d.messaggio, { riga: d.riga, colonna: d.colonna, contesto: d.contesto, robot: nome, seme, tempo: Math.round(passo / 0.6) / 100 });
    }
    r.tempo = passo / 60;
    if (p?.mondo) {
      r.punti = p.punti; r.livello = p.livello; r.esatta = `${p.punti}|${p.vite}|${p.livello}|${passo}`;
      livelloMassimo = Math.max(livelloMassimo, p.livello);
      for (const [t, n] of p.mondo.visti) tot.visti.set(t, (tot.visti.get(t) ?? 0) + n);
      tot.segnate += p.segnate; tot.colpi += p.colpi;
      for (const [messaggio, codice] of p.avvisi) avvisi.set(messaggio, codice);
      if (r.guasto || !foto || (!foto.guasto && nome === 'casuale' && foto.nome !== 'casuale')) foto = { nome, guasto: !!r.guasto, immagine: scatta(p), stato: statoTesto(p, seme) };
    }
    return r;
  }
  function scatta(p) { try { return immagineTesto(p.mondo); } catch { return []; } }

  /** Prima le regole semplici, poi la partita del robot casuale; da lì in avanti rigioca il piano migliore, lo taglia poco prima della fine
   *  e prova un'altra coda. */
  function scala(tune, entro, tentativi, seme) {
    const passi = SOGLIE.facile * 60, caso = creaCaso(mescola(seme, 4242));
    let bravo = null, migliore = creaPiano(passi), prova = creaPiano(passi), k = 0;
    const primaPassi = tot.passi;
    const batte = (a, b) => (a.fine === 'vinta') - (b.fine === 'vinta') || a.livello - b.livello || a.punti - b.punti || a.tempo - b.tempo;
    for (; k < tentativi && (k === 0 || (adesso() < entro && tot.passi - primaPassi < SOGLIE.passiScalata)); k++) {
      let taglio = 0;
      if (k > 1) { const n = migliore.n; taglio = bravo.fine === 'persa' ? Math.max(0, Math.floor(n - 18 - caso() * 222)) : Math.floor(caso() * n); }
      const regole = k === 1 ? casuale(seme) : creaMira(meta.controls, creaCaso(mescola(seme, 100 + k)), sapere, k === 0 ? 0 : k % 3 === 2 ? 1 : 0.15), vecchio = migliore;
      const r = gioca({ nome: 'scalatore', seme, tune, secondi: SOGLIE.facile, entro, piano: prova, robot: (mano, p, i) => (i < taglio ? leggiPiano(vecchio, i, mano) : regole(mano, p, i)) });
      if (r.guasto) break;
      if (!bravo || batte(r, bravo) > 0) { bravo = r; [migliore, prova] = [prova, migliore]; }
      if (bravo.fine === 'vinta' || (bravo.fine === 'viva' && !bravo.troncata)) { k++; break; }
    }
    return { bravo, tentativi: k };
  }
  const casuale = (seme) => { const r = creaCasuale(meta.controls, creaCaso(mescola(seme, 31))); return (m) => r(m); };
  const sopravvive = (r) => (r.fine === 'persa' ? r.tempo : Infinity);
  const quota = (f) => inizio + ms * f;

  function robot() {
    const fermi = [], casuali = [];
    for (let k = 0; k < SOGLIE.semiFermo && (k === 0 || adesso() < quota(0.2)); k++) {
      fermi.push(gioca({ nome: 'fermo', seme: semeBase + k, tune: TARATURA_NORMALE, secondi: SOGLIE.nonPerde, entro: k === 0 ? quota(0.45) : quota(0.25), guarda: true, robot: () => {} }));
    }
    for (let k = 0; k < SOGLIE.semiCasuale && (k < 2 || adesso() < quota(0.5)); k++) {
      casuali.push(gioca({ nome: 'casuale', seme: semeBase + k, tune: TARATURA_NORMALE, secondi: SOGLIE.tempoCasuale, entro: k < 2 ? quota(0.6) : quota(0.5), guarda: true, robot: casuale(semeBase + k) }));
    }
    return { fermi, casuali };
  }
  /** Stesso seme e stesse dita una seconda volta: deve uscire la stessa partita. */
  function ripeti(prima) {
    const poi = gioca({ nome: 'ripetizione', seme: prima.seme, tune: TARATURA_NORMALE, secondi: prima.tempo, entro: fine, guarda: true, robot: casuale(prima.seme) });
    if (poi.guasto) return;
    const n = Math.min(prima.tracce.length, poi.tracce.length);
    let k = 0;
    while (k < n && prima.tracce[k] === poi.tracce[k] && prima.impronte[k] === poi.impronte[k]) k++;
    if (k < n || (!poi.troncata && !prima.troncata && prima.esatta !== poi.esatta)) {
      sbaglio('E_RESTART', `the same seed and the same touches gave a different game${k < n ? ` after ${(k / 4 + 0.25).toFixed(2)} s` : ''}. Hint: keep every variable inside the factory function, never outside GOLD.game or in shared objects`);
    }
  }
  function tara(casuali, bravo) {
    const media = mediana(casuali.map(sopravvive)), troppoFacile = bravo && meta.time === 0 && bravo.fine === 'viva' && !bravo.troncata;
    if (!troppoFacile && media >= SOGLIE.duro) return { taratura: { ...TARATURA_NORMALE }, media, facile: false };
    let scelta = { ...TARATURA_NORMALE }, trovata = media;
    for (const t of troppoFacile ? TARATURE.duro : TARATURE.facile) {
      if (adesso() > quota(0.95)) break;
      const prove = [];
      for (let k = 0; k < 3; k++) prove.push(gioca({ nome: 'taratura', seme: semeBase + k, tune: t, secondi: SOGLIE.tempoCasuale, entro: fine, robot: casuale(semeBase + k) }));
      const v = mediana(prove.map(sopravvive));
      if (troppoFacile) {
        if (v < SOGLIE.duro) break;
        scelta = { ...t }; trovata = v;
        if (adesso() < quota(0.95)) { const b = scala(t, fine, 2, semeBase).bravo; if (b && b.fine !== 'viva') return { taratura: scelta, media: v, facile: false }; }
      } else { if (v > trovata) { scelta = { ...t }; trovata = v; } if (v >= SOGLIE.duro) break; }
    }
    return { taratura: scelta, media: trovata, facile: troppoFacile };
  }

  // --- giudizi ---
  function perchéZeroPunti() {
    if (tot.segnate > 0) return 'g.score() was called but the points stayed at 0';
    const mai = [...tot.scontri].filter(([, n]) => n === 0).map(([k]) => k), tag = [...tot.visti.keys()].filter(Boolean);
    let t = 'g.score() was never called';
    for (const k of mai.slice(0, 3)) {
      t += `; onHit ${k.replace('>', ' > ')} never fired`;
      for (const nome of k.split('>')) if (!tag.includes(nome)) t += `, no entity has tag "${nome}"${vicino(nome, tag) ? ` (did you mean "${vicino(nome, tag)}"?)` : ''}`;
    }
    return `${t}. Tags seen: ${tag.slice(0, 12).join(', ') || 'none'}`;
  }
  function giudica({ fermi, casuali }, bravo, taratura) {
    const tutti = [...fermi, ...casuali, ...(bravo ? [bravo] : [])], punti = Math.max(...tutti.map((r) => r.punti));
    const avanza = livelloMassimo > 1 || tutti.some((r) => r.fine === 'vinta'), aLivelli = meta.levels > 1 || meta.goal > 0 || avanza;
    if (tutti.some((r) => r.istanti > 0) && tutti.every((r) => r.buia === r.istanti)) {
      const l = tutti.reduce((a, r) => (r.meglioLuci > a.meglioLuci ? r : a)); sbaglio('E_BLANK', `the playfield is almost empty: ${l.meglioLuci} lit LEDs and ${l.meglioColori} colours after 1 s and 5 s. Hint: add entities or draw something in start() and draw()`);
    }
    if (casuali.filter((r) => r.immobile).length * 2 >= casuali.length) sbaglio('E_FROZEN', `nothing changes on the screen for ${SOGLIE.immobile} s while a random player touches everything. Hint: move things with vx, vy or in update(), and react to the controls`);
    const coppie = casuali.slice(0, fermi.length).map((r, i) => [r, fermi[i]]);
    if (coppie.every(([a, b]) => { const n = Math.min(a.impronte.length, b.impronte.length); for (let k = 0; k < n; k++) if (a.impronte[k] !== b.impronte[k]) return false; return n > 0; })) {
      sbaglio('E_INPUT', `touching or not touching gives the same game. Controls are ${meta.controls.join(', ')}. Hint: read them in update(): drag and tap use g.touch, swipe g.swipe, stick g.stick, tilt g.tilt, lr g.btn.left/right, a and ab g.btn.a/b`);
    }
    const media = mediana(casuali.map(sopravvive)), fermo = mediana(fermi.map(sopravvive));
    if (media < SOGLIE.subito) {
      if (taratura.media >= SOGLIE.subito || fermo >= SOGLIE.subito || (bravo && bravo.tempo >= SOGLIE.subitoBravo)) avvisi.set(`random players last only ${media.toFixed(1)} s`, 'W_HARD');
      else sbaglio('E_INSTANT', `a random player loses after ${media.toFixed(1)} s, it should last at least ${SOGLIE.subito} s. Hint: no dangers in the first 3 s, and start them slow and few`);
    }
    const nessunoFermato = fermi.some((r) => r.troncata && r.tempo < SOGLIE.nonPerde);
    if (nessunoFermato) avvisi.set('the game is too slow to simulate it all in the time given: the still player was not followed to the end', 'W_TIME');
    if (meta.time === 0 && fermo >= SOGLIE.nonPerde && !nessunoFermato && !(punti === 0 && avanza)) sbaglio('E_NOLOSE', `a player who never touches the screen survives ${SOGLIE.nonPerde} s. Hint: make dangers reach a still player with g.loseLife() or g.lose(), or set meta.time`);
    if (punti === 0 && !avanza && tutti.some((r) => r.tempo >= 10)) sbaglio('E_NOSCORE', aLivelli ? `nobody scored and nobody passed level 1. ${perchéZeroPunti()}` : perchéZeroPunti());
    if (punti > 0 && bravo && !bravo.troncata && bravo.punti < SOGLIE.bravura * mediana(casuali.map((r) => r.punti))) avvisi.set(`the best robot made ${bravo.punti} points, random ones ${mediana(casuali.map((r) => r.punti))}: playing well is not rewarded`, 'W_SKILL');
    if (taratura.facile) avvisi.set(`the best robot is still alive after ${SOGLIE.facile} s: make dangers grow with g.diff`, 'W_EASY');
    if (meta.levels > 1 && livelloMassimo < 2) avvisi.set('no robot reached level 2', 'W_HARD');
    if (tot.colpi === 0 && tutti.reduce((s, r) => s + r.tempo, 0) >= SOGLIE.piatto) avvisi.set('no g.sfx, g.burst, g.pop or g.shake: give feedback to every event', 'W_FLAT');
  }
  function lentezza() {
    const somma = (v) => v.reduce((a, b) => a + b, 0), usati = somma(tempi) >= 20 ? tempi : tuttiTempi, totale = somma(usati);
    if (!totale) return 0;
    let n = 0, i = 0;
    while (i < 399 && (n += usati[i]) < totale * 0.95) i++;
    const p95 = i >= 399 ? Math.max(40, tot.somma / tot.passi) : (i + 1) / 10;
    if (p95 > SOGLIE.p95 || (tot.lenti >= SOGLIE.volteMassimo && tot.lenti > tot.passi * 0.01)) sbaglio('E_SLOW', `one frame takes ${p95.toFixed(1)} ms (95th percentile), the longest ${tot.massimo.toFixed(0)} ms; the limit is ${SOGLIE.p95} ms. Hint: fewer entities, no nested loops over all of them, draw still things once with g.bg()`);
    return p95;
  }
  function esegui() {
    const giri = robot();
    let bravo = null, tentativi = 0, taratura = { taratura: { ...TARATURA_NORMALE }, media: 0, facile: false };
    if (!errori.length) ripeti(giri.casuali[0]);
    if (!errori.length) ({ bravo, tentativi } = scala(TARATURA_NORMALE, quota(0.8), SOGLIE.tentativi, giri.casuali.reduce((a, r) => (r.livello - a.livello || r.punti - a.punti) > 0 ? r : a).seme));
    if (!errori.length) taratura = tara(giri.casuali, bravo);
    if (!errori.some((e) => e.robot)) giudica(giri, bravo, taratura);
    const p95 = lentezza(), arr = (v) => Math.round(v * 100) / 100;
    const gruppo = (v) => ({ tempi: v.map((r) => arr(r.tempo)), fini: v.map((r) => r.fine), punti: v.map((r) => r.punti) });
    return {
      t: 'rapporto', ok: errori.length === 0, errori: errori.slice(0, 6), avvisi: [...avvisi].map(([messaggio, codice]) => ({ codice, messaggio })), taratura: taratura.taratura, meta,
      misure: {
        partite: tot.partite, secondi: Math.round(tot.passi / 60), durata_ms: Math.round(adesso() - inizio), fermo: gruppo(giri.fermi), casuale: gruppo(giri.casuali),
        scalatore: bravo ? { tempo: arr(bravo.tempo), punti: bravo.punti, livello: bravo.livello, fine: bravo.fine, tentativi } : null,
        livello_massimo: livelloMassimo, luci: giri.casuali[0]?.meglioLuci ?? 0, colori: giri.casuali[0]?.meglioColori ?? 0, entita_massime: tot.entita,
        passo_ms: { medio: arr(tot.passi ? tot.somma / tot.passi : 0), p95, massimo: arr(tot.massimo) },
        scontri: Object.fromEntries([...tot.scontri].slice(0, 20)), tag: [...tot.visti.keys()].filter(Boolean).slice(0, 20), stato: foto?.stato ?? '', immagine: foto?.immagine ?? [],
      },
    };
  }
  return { esegui };
}
function rapportoRotto(meta, d) {
  return { t: 'rapporto', ok: false, errori: [{ ...d }], avvisi: [], misure: { partite: 0, immagine: [], stato: '' }, taratura: { ...TARATURA_NORMALE }, meta };
}

// ---- la porta verso la pagina ----
let cartuccia = null, partita = null, rotto = null, partenze = 0;
const avvisiMeta = [];

function rompi(e, dove) {
  const d = descrivi(e, dove);
  partita = null;
  if (!rotto) rotto = d;
  return d;
}
function avvia(m) {
  fondoMandato = 0;
  partita = creaPartita(cartuccia.meta, cartuccia.fabbrica, { seed: m.seed, level: m.level, best: m.best, save: m.save, tune: m.tune, diff: m.diff });
  if (partenze++ > 0) manda({ t: 'ready', meta: cartuccia.meta });   // il primo 'ready' è già partito al caricamento
}
let foglio = null, fondoMandato = 0;
/** Un fotogramma liscio: la lista dei disegni, lo sfondo solo quando cambia, le figure solo la prima volta. */
function mandaListe(buf) {
  foglio ??= creaLista();
  ricontaFigure();
  elencaPartita(partita, foglio);
  const { v, testi } = copiaLista(foglio), f = partita.fase === 'title' ? null : partita.mondo?.fondo, via = [buf, v.buffer];
  let fondo = null;
  if (f && f.volta !== fondoMandato) {
    fondoMandato = f.volta;
    const l = copiaLista(f.lista);
    // uno sfondo con troppi disegni viaggia come immagine
    fondo = l.piena ? { volta: f.volta, w: f.w, h: f.h, punti: f.d.slice() } : { volta: f.volta, w: f.w, h: f.h, v: l.v, testi: l.testi };
    via.push((fondo.v ?? fondo.punti).buffer);
  }
  manda({ t: 'frame', buf, disegni: v, testi, fondo, figure: prendiFigure(), ev: partita.prendiEventi(), st: partita.stato() }, via);
}
function passi(m) {
  const n = stringi(Math.floor(Number(m.steps) || 1), 1, 5);
  if (m.buf?.byteLength !== PUNTI_BUFFER) guasta('E_RUNTIME', 'step without a valid buffer');
  const d = new Uint8Array(m.buf);
  if (!partita) avvia({ seed: 1 });
  for (let i = 0; i < n; i++) partita.passo(i === 0, m.dita, m.tilt);
  if (m.liscio === true) { mandaListe(m.buf); return; }
  disegnaPartita(partita, d);
  manda({ t: 'frame', buf: m.buf, ev: partita.prendiEventi(), st: partita.stato() }, [m.buf]);
}
/** Con il telefono occupato i robot giocano poco: prima di bocciare un gioco per questo, si rifà una volta con più calma. */
const DA_RIFARE = ['E_NOSCORE', 'E_INSTANT', 'E_SLOW'];
function giudizio(ms, seme) {
  const prova = (quanto) => creaCollaudo(cartuccia.meta, cartuccia.fabbrica, quanto, seme).esegui(), primo = prova(ms);
  const fretta = (primo.misure.scalatore?.tentativi ?? 0) < 3, lento = primo.errori.some((e) => e.codice === 'E_SLOW');
  return !primo.ok && fretta && primo.errori.every((e) => DA_RIFARE.includes(e.codice)) ? prova(lento ? ms : ms * 3) : primo;
}
function collauda(m) {
  partita = null;
  const r = giudizio(stringi(Number(m.ms) || 4000, 200, 60000), (Number(m.seed) || 1) >>> 0);
  if (spiaCaso.volte > 0) {
    r.errori = [{ codice: 'E_FORBIDDEN', messaggio: 'Math.random is not allowed. Hint: use g.rnd(a,b), g.rndi(a,b), g.pick(array) or g.chance(p)', ...spiaCaso.dove, contesto: '' }, ...r.errori].slice(0, 6);
    r.ok = false;
  }
  r.avvisi.push(...avvisiMeta);
  return r;
}
function ricevi(m) {
  if (m === null || typeof m !== 'object') return;
  const prova = m.t === 'collauda';
  if (!prova && m.t !== 'start' && m.t !== 'step') return;
  if (!cartuccia && !rotto) rotto = descrivi(new Guasto('E_CONTRACT', 'the file never calls GOLD.game(meta, factory)'), 'load');
  if (rotto && (!cartuccia || m.t === 'step')) { manda(prova ? rapportoRotto(null, rotto) : { t: 'guasto', ...rotto }); return; }
  rotto = null;
  try {
    if (prova) manda(collauda(m)); else if (m.t === 'start') avvia(m); else passi(m);
  } catch (e) {
    const d = rompi(e, m.t);
    manda(prova ? rapportoRotto(cartuccia.meta, d) : { t: 'guasto', ...d });
  }
}
ascolta('message', (e) => ricevi(e.data));
// errori della cartuccia fuori da GOLD.game e promesse finite male
function daFuori(e, errore) {
  e.preventDefault?.();
  if (partenze === 0) cartuccia = null;   // il file si è fermato a metà del caricamento
  manda({ t: 'guasto', ...rompi(errore ?? new Error(String(e.message ?? 'error')), 'load') });
}
ascolta('error', (e) => daFuori(e, e.error));
ascolta('unhandledrejection', (e) => daFuori(e, e.reason));

return Object.freeze({
  /** L'unico nome che la cartuccia vede. */
  game(meta, fabbrica) {
    try {
      if (cartuccia) guasta('E_CONTRACT', 'GOLD.game was called twice', 'one call per file');
      const m = leggiMeta(meta, (codice, messaggio) => avvisiMeta.push({ codice, messaggio }));
      if (typeof fabbrica !== 'function') guasta('E_CONTRACT', 'the second argument of GOLD.game must be a function', 'GOLD.game({...}, g => { ...; return { start(){}, update(dt){} } })');
      cartuccia = { meta: m, fabbrica };
      manda({ t: 'ready', meta: m });
    } catch (e) {
      cartuccia = null;
      manda({ t: 'guasto', ...rompi(e, 'GOLD.game') });
    }
  },
});
})();