// Controllo di una cartuccia senza eseguirla. I messaggi sono in inglese: li legge l'AI che corregge il gioco.
// Nel dubbio tace: ciò che sfugge qui lo trovano il nucleo e i robot.

export const MASSIMO_BYTE = 60 * 1024, MASSIMO_RIGHE = 400;

const parole = (t) => t.split(' ');
export const NOMI = Object.freeze({
  g: parole('W H sprite add remove all count near onHit hit toward touch stick tilt btn btnp swipe map grid world follow cam bg px rect circle ring line text light '
    + 'burst pop shake flash tween after every sfx tone music buzz score loseLife lose win nextLevel save load rnd rndi pick chance clamp lerp dist points best lives level time diff'),
  touch: parole('x y dx dy down pressed released'), stick: ['x', 'y'], tilt: ['x', 'y'],
  btn: parole('a b left right'), btnp: parole('a b left right'),
});

// il nucleo ha un elenco più lungo: qui bastano gli sbagli più comuni
const SINONIMI = {
  g: indice({
    add: 'spawn create entity addentity', remove: 'destroy delete kill', all: 'entities getall find filter', near: 'closest nearest', onHit: 'collide collision oncollide overlap',
    hit: 'collides touching overlaps', toward: 'moveto chase seek', touch: 'pointer mouse input finger', btn: 'button buttons key keys', btnp: 'pressed justpressed', stick: 'joystick joy',
    bg: 'background clear cls', px: 'pixel pset plot point', rect: 'fillrect rectfill box', circle: 'circ circfill ball', text: 'print write drawtext filltext',
    burst: 'particles explode explosion emit', pop: 'popup floattext showtext', shake: 'screenshake', tween: 'animate ease', after: 'settimeout delay wait', every: 'setinterval interval repeat',
    sfx: 'play sound playsound beep', tone: 'note playtone', music: 'song melody', buzz: 'vibrate', score: 'addscore addpoints', points: 'getscore total', best: 'highscore record hiscore',
    lives: 'life health hp', loseLife: 'hurt damage', lose: 'gameover end die', win: 'victory', nextLevel: 'levelup advance', time: 'elapsed now t frame', diff: 'difficulty',
    save: 'store setitem', load: 'getitem', rnd: 'random rand', rndi: 'randint int', pick: 'choice choose sample', chance: 'probability', clamp: 'limit constrain', lerp: 'mix', dist: 'distance',
    W: 'width', H: 'height', cam: 'camera', follow: 'camerafollow',
  }),
  touch: indice({ down: 'isdown held active', pressed: 'justpressed tapped tap', released: 'up end justreleased' }),
  btn: indice({ a: 'fire jump action shoot x', b: 'y', left: 'l', right: 'r' }),
  btnp: indice({ a: 'fire jump action shoot x', b: 'y', left: 'l', right: 'r' }),
};
function indice(voci) {
  return new Map(Object.entries(voci).flatMap(([giusto, altri]) => parole(altri).map((a) => [a, giusto])));
}

const VIETATI = new Map(Object.entries({
  Date: 'use g.time', performance: 'use g.time', setTimeout: 'use g.after(sec, fn)', setInterval: 'use g.every(sec, fn)', requestAnimationFrame: 'use update(dt)',
  window: 'use only g', document: 'draw with g', self: 'use only g', globalThis: 'use only g', fetch: 'there is no network', XMLHttpRequest: 'there is no network', WebSocket: 'there is no network',
  importScripts: 'one file, no imports', import: 'one file, no imports', export: 'one file, no exports', require: 'one file, no imports', eval: 'write plain code', Function: 'write plain code',
  postMessage: 'use only g', navigator: 'use only g', localStorage: 'use g.save(key,value) and g.load(key,default)', sessionStorage: 'use g.save(key,value)', indexedDB: 'use g.save(key,value)',
}));
const CASO = 'use g.rnd(a,b), g.rndi(a,b), g.pick(array) or g.chance(p)';
// nomi che ogni oggetto ha: il nucleo li lascia passare
const DISCRETI = new Set(parole('toString valueOf toJSON toLocaleString constructor hasOwnProperty isPrototypeOf propertyIsEnumerable then __proto__ nodeType inspect'));

// ---- dal testo ai pezzi ----
const SPAZI = /[\s\uFEFF]+/y, NOME = /#?[\p{ID_Start}$_][\p{ID_Continue}$\u200c\u200d]*/uy, NUMERO = /(?:0[xXbBoO][\da-fA-F_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)n?/y;
const SEGNO = />>>=|\.\.\.|===|!==|\*\*=|<<=|>>=|>>>|&&=|\|\|=|\?\?=|=>|\?\.(?!\d)|==|!=|<=|>=|\+\+|--|&&|\|\||\?\?|\*\*|<<|>>|[+\-*/%&|^]=|[^]/uy;
const REGOLARE = /\/(?:[^\\/[\n\r]|\\[^\n\r]|\[(?:[^\]\\\n\r]|\\[^\n\r])*\])+\/[\p{ID_Continue}$]*/uy;
const PRIMA_DI_REGOLARE = new Set(parole('return typeof case in of delete void throw new else do instanceof yield await'));
const CON_TONDA = new Set(['if', 'while', 'for', 'with']);
const COPPIE = { ')': '(', ']': '[', '}': '{' };

/** Pezzi del codice: {t:'nome'|'numero'|'segno'|'testo'|'regola'|'template', v, i}. Commenti e contenuto delle stringhe spariscono; il codice dentro ${} resta. */
export function spezza(codice) {
  return leggi(codice).pezzi;
}

function leggi(codice) {
  const pezzi = [], aperte = [];   // aperte: '(' '[' '{' oppure '`' per un ${ di un template
  let i = 0, intero = true, chiusaDaIf = false;
  const prova = (re) => { re.lastIndex = i; return re.exec(codice)?.[0] ?? ''; };
  const metti = (t, v, dove) => pezzi.push({ t, v, i: dove });

  function stringa(q) {
    let k = i + 1;
    while (k < codice.length && codice[k] !== q && codice[k] !== '\n') k += codice[k] === '\\' ? 2 : 1;
    if (codice[k] !== q) intero = false;
    metti('testo', codice.slice(i + 1, k), i);
    i = Math.min(k + 1, codice.length);
  }
  /** Legge il testo di un template da i fino al prossimo ${ oppure alla fine. */
  function template() {
    while (i < codice.length) {
      if (codice[i] === '\\') { i += 2; continue; }
      if (codice[i] === '`') { i++; return; }
      if (codice[i] === '$' && codice[i + 1] === '{') { i += 2; aperte.push({ v: '`' }); return; }
      i++;
    }
    intero = false;
  }
  function vuoleRegolare() {
    const p = pezzi.at(-1);
    if (!p) return true;
    if (p.t === 'nome') return PRIMA_DI_REGOLARE.has(p.v) && pezzi.at(-2)?.v !== '.';
    if (p.t !== 'segno') return false;
    return p.v === ')' ? chiusaDaIf : p.v !== ']' && p.v !== '}' && p.v !== '++' && p.v !== '--';
  }
  function segno() {
    const v = prova(SEGNO), qui = i;
    i += v.length;
    if (v === '(' || v === '[' || v === '{') aperte.push({ v, suIf: v === '(' && pezzi.at(-1)?.t === 'nome' && CON_TONDA.has(pezzi.at(-1).v) });
    else if (v === ')' || v === ']' || v === '}') {
      const a = aperte.pop();
      if (v === '}' && a?.v === '`') { template(); return; }
      if (a?.v !== COPPIE[v]) intero = false;
      chiusaDaIf = Boolean(a?.suIf);
    }
    metti('segno', v, qui);
  }

  while (i < codice.length) {
    const spazio = prova(SPAZI);
    if (spazio) { i += spazio.length; continue; }
    const c = codice[i], due = codice.slice(i, i + 2);
    if (due === '//') { const f = codice.indexOf('\n', i); i = f < 0 ? codice.length : f; continue; }
    if (due === '/*') { const f = codice.indexOf('*/', i + 2); if (f < 0) intero = false; i = f < 0 ? codice.length : f + 2; continue; }
    if (c === '"' || c === "'") { stringa(c); continue; }
    if (c === '`') { metti('template', '`', i); i++; template(); continue; }
    const nome = prova(NOME);
    if (nome) { metti('nome', nome, i); i += nome.length; continue; }
    const numero = prova(NUMERO);
    if (numero) { metti('numero', numero, i); i += numero.length; continue; }
    const regola = c === '/' && vuoleRegolare() ? prova(REGOLARE) : '';
    if (regola) { metti('regola', regola, i); i += regola.length; continue; }
    segno();
  }
  return { pezzi, intero: intero && aperte.length === 0 };
}

/** Il testo ha tutte le parentesi, le stringhe e i commenti chiusi? */
export const equilibrato = (codice) => leggi(codice).intero;

/** Posizione subito dopo la parentesi che chiude quella in posizione `da`, oppure -1. */
export function chiudeIn(codice, da) {
  let fondo = 0;
  for (const p of spezza(codice.slice(da))) {
    if (p.t !== 'segno') continue;
    if (p.v === '(' || p.v === '[' || p.v === '{') fondo++;
    else if (COPPIE[p.v] && --fondo === 0) return da + p.i + 1;
  }
  return -1;
}

// ---- suggerimenti ----
function distanza(a, b) {
  let riga = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nuova = [i];
    for (let j = 1; j <= b.length; j++) nuova[j] = Math.min(nuova[j - 1] + 1, riga[j] + 1, riga[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    riga = nuova;
  }
  return riga[b.length];
}
function forse(nome, gruppo) {
  const n = nome.toLowerCase().replaceAll('_', '').slice(0, 40), elenco = NOMI[gruppo];
  const sicuro = SINONIMI[gruppo]?.get(n) ?? elenco.find((v) => v.toLowerCase() === n);
  if (sicuro) return `did you mean "${sicuro}"?`;
  const [vicino, d] = elenco.map((v) => [v, distanza(n, v.toLowerCase())]).reduce((a, b) => (b[1] < a[1] ? b : a));
  if (d <= Math.max(1, Math.min(n.length, 9) / 3)) return `did you mean "${vicino}"?`;
  return gruppo === 'g' ? 'use only the names in the engine description' : `use one of: ${elenco.join(' ')}`;
}

// ---- controlli ----
/** Per ogni parentesi, la posizione di quella che la chiude. */
function abbina(pezzi) {
  const chiude = new Map(), apre = new Array(pezzi.length).fill(-1), pila = [];
  pezzi.forEach((p, k) => {
    apre[k] = pila.length ? pila.at(-1) : -1;
    if (p.t !== 'segno') return;
    if (p.v === '(' || p.v === '[' || p.v === '{') pila.push(k);
    else if (COPPIE[p.v] && pila.length) chiude.set(pila.pop(), k);
  });
  return { chiude, apre };
}

/** Nomi dichiarati nel codice (variabili, funzioni, parametri): non sono quelli del browser. */
function dichiarati(pezzi) {
  const nomi = new Map(), { chiude, apre } = abbina(pezzi);
  const segna = (k) => nomi.set(pezzi[k].v, [...(nomi.get(pezzi[k].v) ?? []), k]);
  const v = (k) => (pezzi[k]?.t === 'nome' || pezzi[k]?.t === 'segno' ? pezzi[k].v : '');
  /** La parentesi aperta in k contiene parametri o nomi da spacchettare? */
  function dichiara(k) {
    const f = chiude.get(k);
    if (f === undefined) return false;
    const dopo = v(f + 1), prima = v(k - 1);
    if (v(k) === '(') return dopo === '=>' || (dopo === '{' && !CON_TONDA.has(prima) && prima !== 'switch');
    return dopo === '=' || dopo === 'of' || ['let', 'const', 'var'].includes(prima) || (apre[k] >= 0 && sa(apre[k]));
  }
  const gia = new Map();
  const sa = (k) => { if (!gia.has(k)) { gia.set(k, false); gia.set(k, dichiara(k)); } return gia.get(k); };
  pezzi.forEach((p, k) => {
    if (p.t !== 'nome') return;
    const prima = v(k - 1), dopo = v(k + 1);
    if (['let', 'const', 'var', 'function', 'class'].includes(prima) || dopo === '=>') segna(k);
    else if (prima === ',' && dopo === '=' && apre[k] >= 0 && !sa(apre[k])) segna(k);   // let a = 1, b = 2
    else if (['(', ',', '[', '{', ':', '...'].includes(prima) && [')', ',', ']', '}', '='].includes(dopo) && apre[k] >= 0 && sa(apre[k])) segna(k);
  });
  return nomi;
}

/** Posizione del nome che la fabbrica dà al motore, di solito «g». */
function nomeMotore(pezzi, chiamata) {
  const { chiude } = abbina(pezzi);
  let k = chiamata + 4, f;
  if (pezzi[k]?.v === '{') f = chiude.get(k); else while (pezzi[k] && pezzi[k].v !== ',') f = k++;
  if (f === undefined || pezzi[f + 1]?.v !== ',') return -1;
  k = f + 2;
  if (pezzi[k]?.v === 'async') k++;
  if (pezzi[k]?.v === 'function') { k++; if (pezzi[k]?.t === 'nome') k++; }
  if (pezzi[k]?.v === '(') k++;
  return pezzi[k]?.t === 'nome' ? k : -1;
}

export function controlla(codice) {
  const errori = [], avvisi = [];
  const dove = (i) => { const prima = codice.slice(0, i), a = prima.lastIndexOf('\n'); return { riga: prima.split('\n').length, colonna: i - a }; };
  const sbaglio = (elenco, codiceErrore, messaggio, i = null) => elenco.push({ codice: codiceErrore, messaggio, ...(i === null ? { riga: null, colonna: null } : dove(i)) });

  const byte = new TextEncoder().encode(codice).length, righe = codice.split('\n').filter((r) => r.trim()).length;
  if (byte > MASSIMO_BYTE || righe > MASSIMO_RIGHE) {
    sbaglio(errori, 'E_SIZE', `the file has ${righe} lines and ${Math.ceil(byte / 1024)} KB; the limit is ${MASSIMO_RIGHE} lines and ${MASSIMO_BYTE / 1024} KB. Hint: write a simpler game`);
    return { errori, avvisi };
  }

  const pezzi = spezza(codice), miei = dichiarati(pezzi);
  const v = (k) => pezzi[k]?.v, segno = (k, s) => pezzi[k]?.t === 'segno' && pezzi[k].v === s;
  const proprieta = (k) => segno(k - 1, '.') || segno(k - 1, '?.');
  const chiave = (k) => (segno(k + 1, ':') && (segno(k - 1, '{') || segno(k - 1, ','))) || (segno(k + 1, '(') && (segno(k - 1, '{') || segno(k - 1, ',')) && metodo(k + 1));
  const { chiude } = abbina(pezzi);
  const metodo = (k) => segno((chiude.get(k) ?? -2) + 1, '{');

  const chiamate = [], visti = new Set();
  const vieta = (nome, consiglio, k) => { if (!visti.has(nome)) { visti.add(nome); sbaglio(errori, 'E_FORBIDDEN', `${nome} is not available in GOLD games. Hint: ${consiglio}`, pezzi[k].i); } };
  pezzi.forEach((p, k) => {
    if (p.t !== 'nome' || proprieta(k)) return;
    if (p.v === 'GOLD' && segno(k + 1, '.') && v(k + 2) === 'game' && segno(k + 3, '(')) chiamate.push(k);
    if (p.v === 'Math' && !miei.has('Math') && ((segno(k + 1, '.') && v(k + 2) === 'random') || (segno(k + 1, '[') && pezzi[k + 2]?.t === 'testo' && v(k + 2) === 'random'))) vieta('Math.random', CASO, k);
    if (VIETATI.has(p.v) && !miei.has(p.v) && !chiave(k)) vieta(p.v, VIETATI.get(p.v), k);
    if ((p.v === 'while' && segno(k + 1, '(') && (v(k + 2) === 'true' || v(k + 2) === '1') && segno(k + 3, ')'))
      || (p.v === 'for' && segno(k + 1, '(') && segno(k + 2, ';') && segno(k + 3, ';'))) sbaglio(avvisi, 'W_LOOP', `${p.v} without a condition can hang the game. Hint: use a fixed bound`, p.i);
  });
  if (chiamate.length !== 1) sbaglio(errori, 'E_CONTRACT', chiamate.length ? `GOLD.game is called ${chiamate.length} times. Hint: one call per file` : 'GOLD.game(meta, factory) is never called');
  else controllaMembri();
  return { errori, avvisi };

  function controllaMembri() {
    const motore = nomeMotore(pezzi, chiamate[0]), nome = v(motore);
    // se lo stesso nome è usato anche per altro non si può sapere quale sia: ci pensa il nucleo
    if (motore < 0 || (miei.get(nome) ?? []).some((k) => k !== motore)) return;
    const gia = new Set();
    pezzi.forEach((p, k) => {
      if (p.t !== 'nome' || p.v !== nome || proprieta(k) || k <= motore) return;
      const passo = (j) => (proprieta(j + 2) && pezzi[j + 2].t === 'nome' ? pezzi[j + 2].v : null);
      const membro = passo(k), sotto = Object.hasOwn(NOMI, membro ?? '') && membro !== 'g' ? passo(k + 2) : null;
      const guasto = membro === null || DISCRETI.has(membro) ? null : !NOMI.g.includes(membro) ? [membro, 'g', 'g', k + 2]
        : sotto === null || DISCRETI.has(sotto) || NOMI[membro].includes(sotto) ? null : [sotto, membro, `g.${membro}`, k + 4];
      if (!guasto || gia.has(`${guasto[2]}.${guasto[0]}`) || gia.size >= 6) return;
      gia.add(`${guasto[2]}.${guasto[0]}`);
      sbaglio(errori, 'E_API', `${guasto[2]}.${guasto[0].slice(0, 40)} does not exist. Hint: ${forse(guasto[0], guasto[1])}`, pezzi[guasto[3]].i);
    });
  }
}
