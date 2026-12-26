// Tra la fabbrica dei giochi e il resto di GOLD: quale AI scrive, quale corregge, dove si salva, che cosa si racconta.
import { chiedeRitorno } from './cambio-detto.js';
import { RIMESSO, TOLTO } from './giochi-detti.js';
import { creaVoci } from './giochi-voci.js';
import { creaLetture } from './letture.js';
import { compatto } from './strumenti.js';
import { conStop } from './telefono-motore.js';

const TETTO = 2; // dollari per un gioco: poi si va avanti con i modelli pronti
const NOME_MASSIMO = 41;
const TITOLI = Object.freeze({ claude: 'Claude', chatgpt: 'ChatGPT' });
const SERVIZI = Object.freeze({ claude: 'claude', chatgpt: 'openai' });
const FATTO = Object.freeze({ crea: 'Gioco pronto', modifica: 'Gioco cambiato', ripara: 'Gioco riparato' });
const FERMATO = 'Fermato: non ho salvato niente.';
const INTERNO = 'Il gioco non è riuscito per un errore dentro GOLD. Riprova.';

const no = (testo, codice = 'non_disponibile') => ({ ok: false, codice, testo });
const errore = (testo, codice) => Object.assign(new Error(testo), { codice: codice ?? 'non_disponibile' });
const conPunto = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);

/** "Città più bella!" → "citta-piu-bella"; se c'è già, "citta-piu-bella-2". */
export function nomeLibero(titolo, presi) {
  const base = String(titolo ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').slice(0, NOME_MASSIMO - 4).replace(/^-+|-+$/g, '') || 'gioco';
  let nome = base;
  for (let k = 2; presi.has(nome); k += 1) nome = `${base}-${k}`;
  return nome;
}

/** Che cos'è un gioco che non ha scritto l'AI grande, detto al proprietario. */
const PRONTO = Object.freeze({ piccola: 'fatto con i modelli pronti', senza: 'fatto con i modelli pronti', riserva: 'uno dei giochi già pronti' });
/** Che cosa si dice all'AI che ha chiesto il gioco. La prima riga è anche quella che vede il proprietario; [gioco:…] fa comparire il tasto per giocare. */
function racconta(verbo, nome, { scheda, collaudo, novita }, { grande, telefono }) {
  const modo = scheda.autore?.modo;
  const partite = collaudo?.misure?.partite;
  const avvisi = (collaudo?.avvisi ?? []).filter((a) => a.messaggio && a.codice !== 'W_HARD').map((a) => a.messaggio); // un gioco difficile non è un difetto da raccontare
  const prova = collaudo?.ok ? `superata${partite ? `, ${partite} partite` : ''}` : 'non fatta, quindi va provato giocando';
  return [
    `${FATTO[verbo]}: ${conPunto(scheda.titolo)}`,
    ...(verbo === 'ripara' && scheda.scelte ? ['L’ho rimontato uguale, con i modelli di adesso.'] : novita?.length ? [`Adesso ${conPunto(novita.join(', '))}`] : verbo === 'crea' && scheda.scelte ? [`Che gioco è: ${conPunto(scheda.descrizione)}`] : []),
    ...(scheda.comandi ? [`Comandi: ${conPunto(scheda.comandi)}`] : []),
    ...(modo === 'riserva' ? ['Non sono riuscito a fare quello richiesto: è un gioco già pronto.'] : [`Prova dei robot: ${prova}.`]),
    ...(grande ? [`${modo === 'riserva' ? '' : 'È montato con i modelli pronti, non scritto da zero dall’AI grande. '}Il motivo: ${conPunto(grande)}`] : []),
    ...(telefono && modo === 'senza' ? [`L’AI del telefono non ha aiutato, ho usato solo le parole della richiesta: ${conPunto(telefono)}`] : []),
    ...(avvisi.length ? [`Da sapere: ${avvisi.slice(0, 2).join(' ')}`] : []),
    `Il proprietario lo trova tra i suoi giochi. Nome da usare con modifica_gioco: ${nome} [gioco:${nome}]`,
  ].join('\n');
}

/**
 * fornitori: {claude, chatgpt, telefono} con scrivi (6.3). fabbrica: il modulo web/js/giochi/fabbrica.js, oppure la sola creaGioco.
 * collauda: quella di web/js/giochi/collaudo.js. leggiTesto('/gioco/motore/API.md') → testo.
 * Facoltativi, oltre alla specifica: fotografa (web/js/giochi/fotografia.js), disegna (creaDisegno di web/js/giochi/emoji.js), spesa (spesa.js), modelli() → {claude, chatgpt} scelti dal proprietario, avvisa.
 * crea, modifica e ripara → {ok:true, testo, nome, titolo, percorso, racconto} oppure {ok:false, testo, codice}, sempre con usd (null se un prezzo non si conosce,
 * e allora anche stima). racconto: {titolo, descrizione, comandi, novita, modo} e avvisi: [testo], per chi lo dice al proprietario senza un'AI. manca: il gioco non c'è più. Non lanciano mai.
 * attesa: ms dopo i quali si fa a meno di un servizio muto.
 */
export function creaGiochi({ nativo, fornitori, fabbrica, collauda, leggiTesto, adesso = Date.now, nuovoId = () => crypto.randomUUID(), fotografa, disegna = null, spesa, modelli = () => ({}), avvisa = console.warn, attesa }) {
  const creaGioco = fabbrica.creaGioco ?? fabbrica;
  const preparaArena = (codice) => nativo.chiama('giochi.prepara', { codice });
  let fila = Promise.resolve();
  const inFila = (lavoro) => {
    const esito = fila.then(lavoro);
    fila = esito.catch(() => {}); // l'errore arriva a chi ha chiesto; la fila va avanti
    return esito;
  };

  const leggi = creaLetture({ nativo, avvisa, ...(attesa ? { attesa } : {}) });
  const elenca = () => nativo.chiama('giochi.elenco', {});

  // ---- chi lavora ----

  /** Perché questo mese non si può spendere ancora, '' se si può. Se il conto non si legge non si spende: il limite potrebbe essere già passato. */
  async function fermaSpesa() {
    try {
      return (await spesa?.stato())?.superato ? 'Hai raggiunto il limite di spesa di questo mese. Alzalo nelle opzioni, oppure scegli l’AI del telefono, che è gratis.' : '';
    } catch (e) {
      avvisa(`Spesa non letta: ${e.message}`);
      return 'Non riesco a leggere quanto hai speso questo mese, quindi non uso le AI a pagamento. Riprova tra poco, oppure scegli l’AI del telefono, che è gratis.';
    }
  }

  /** → { modo, grandi: chi può scrivere codice, scheda: true se l'AI del telefono può scegliere tra i modelli pronti }. Lancia se l'AI scelta non può. */
  async function squadra(chi, oltreLimite, segnale) {
    const [telefono, chiavi, { motore, modelli: file = [] }] = await Promise.all([leggi({}, 'telefono.stato', segnale), leggi(null, 'chiavi.stato', segnale), leggi({}, 'motore.stato', segnale)]);
    const rete = telefono.rete !== 'nessuna';
    const conChiave = Object.keys(SERVIZI).filter((c) => fornitori[c] && chiavi?.[SERVIZI[c]]?.presente !== false);
    const locale = Boolean(fornitori.telefono) && file.length > 0;
    const niente = oltreLimite ? '' : await fermaSpesa();
    const piccola = { modo: locale ? 'piccola' : 'senza', grandi: [], scheda: locale };
    if (chi === 'telefono') return piccola;
    if (chi === 'auto') return rete && !niente && conChiave.length ? { modo: 'grande', grandi: conChiave.slice(0, 1), scheda: motore?.stato === 'pronto' } : piccola;

    const volute = chi === 'fusione' ? Object.keys(SERVIZI) : [chi];
    if (!volute.every((c) => SERVIZI[c])) throw errore(`Non conosco questa AI: ${chi}.`, 'dati_non_validi');
    if (!rete) throw errore('Manca internet. Riprova quando c’è, oppure scegli l’AI del telefono: fa giochi più semplici, ma funziona sempre.');
    const grandi = volute.filter((c) => conChiave.includes(c));
    if (!grandi.length) throw errore(`Per creare giochi così serve la chiave di ${volute.map((c) => TITOLI[c]).join(' o di ')}: mettila nelle opzioni. Intanto l’AI del telefono fa giochi più semplici.`);
    if (niente) throw errore(niente, 'spesa');
    return { modo: 'grande', grandi, scheda: motore?.stato === 'pronto' };
  }

  // ---- lavoro ----

  /** I titoli già usati, tranne quello del gioco che si sta cambiando. */
  async function titoli(segnale, tranne) {
    const [miei, pronti] = await Promise.all([leggi([], 'giochi.elenco', segnale), leggi([], 'giochi.esempi', segnale)]);
    return [...miei.filter((g) => g.nome !== tranne), ...pronti].map((g) => g.titolo).filter(Boolean);
  }

  const tornati = new Set(); // giochi che mostrano la versione di prima: le versioni sono due e si scambiano, quindi annullare ancora rimette il cambio
  const code = new Map(); // nome → l'ultimo lavoro su quel gioco
  /** Due cambi dello stesso gioco, chiesti in Parla e in Giochi, si fanno uno dopo l'altro: il secondo parte da ciò che ha lasciato il primo. */
  async function unoAllaVolta(nome, lavoro, { segnale, avviso }) {
    const prima = code.get(nome);
    let finito;
    const mio = new Promise((ok) => { finito = ok; }), coda = Promise.resolve(prima).then(() => mio);
    code.set(nome, coda);
    try {
      if (prima) {
        avviso?.({ passo: 'attesa', testo: 'Sto già cambiando questo gioco: aspetto che finisca' });
        await conStop(prima, segnale);
      }
      return await lavoro();
    } finally {
      finito();
      if (code.get(nome) === coda) code.delete(nome);
    }
  }

  /** Mentre si lavorava il gioco può essere stato eliminato, o tornato alla versione di prima: ciò che ha fatto il proprietario vince. */
  async function controllaChe(vecchio) {
    const titolo = vecchio.scheda?.titolo ?? 'Questo gioco', dentro = ({ codice, scheda }) => JSON.stringify([codice, scheda]);
    if (!(await elenca()).some((g) => g.nome === vecchio.nome)) throw errore(`${titolo} non c’è più tra i tuoi giochi: non l’ho salvato.`);
    if (dentro(await nativo.chiama('giochi.leggi', { nome: vecchio.nome })) !== dentro(vecchio)) throw errore(`Intanto ${titolo} è cambiato: non ho toccato niente. Se vuoi ancora questo cambio, chiedimelo di nuovo.`);
  }

  async function conCopertina(codice, scheda, vecchia, segnale) {
    let nuova = null;
    try {
      nuova = await fotografa?.(codice, { preparaArena, segnale }) ?? null;
    } catch (e) {
      segnale.throwIfAborted();
      avvisa(`Copertina non riuscita: ${e.message}`);
    }
    const copertina = nuova ?? vecchia;
    return copertina ? { ...scheda, copertina } : scheda;
  }

  const nonCambiabile = ({ titolo, autore } = {}) => no(autore?.modo === 'riserva'
    ? `${titolo ?? 'Questo'} è un gioco già pronto di GOLD: per cambiarlo serve Claude o ChatGPT. Oppure chiedimene uno nuovo, e lo faccio come vuoi tu.`
    : 'Questo gioco l’ha scritto un’AI grande: per cambiarlo serve Claude o ChatGPT.');
  /** Il gioco resta com'era: la fabbrica sa perché, oppure un'AI non ha risposto, oppure non ha capito nessuno. */
  const nonRiuscito = (verbo, perche, { grande, telefono }) => no(`Non sono riuscito a ${verbo === 'ripara' ? 'ripararlo' : 'cambiarlo'}: il gioco resta com’era. ${perche || telefono || grande || (verbo === 'ripara' ? 'Puoi eliminarlo e chiedermene uno nuovo.' : 'Prova a dirlo con altre parole.')}`);

  /** Il gioco finito va nella raccolta. toccati: i giochi già salvati nella stessa risposta; di quelli si tiene la versione da ripristinare che c'è già. */
  const conserva = (vecchio, scheda, codice, toccati) => inFila(async () => {
    if (vecchio) await controllaChe(vecchio);
    const nome = vecchio?.nome ?? nomeLibero(scheda.titolo, new Set((await elenca()).map((g) => g.nome)));
    await nativo.chiama('giochi.salva', { nome, scheda, codice, ...(vecchio && toccati?.has(nome) ? { tieniPrima: true } : {}) });
    tornati.delete(nome);
    return nome;
  });

  /** vecchio: ciò che rende giochi.leggi, null per un gioco nuovo. voci(quali): apre le voci e le lascia a chi conta la spesa. → esito senza la spesa */
  async function monta(verbo, vecchio, { richiesta, difficolta, chi, oltreLimite, toccati }, { fermo, voci: apri }) {
    const chiLavora = await squadra(chi, oltreLimite, fermo);
    if (vecchio && chiLavora.modo !== 'grande' && !vecchio.scheda?.scelte) return nonCambiabile(vecchio.scheda);
    const voci = apri(chiLavora);
    const fatto = await creaGioco({ richiesta, modo: chiLavora.modo, difficolta, daModificare: vecchio, ripara: verbo === 'ripara', titoliPresenti: await titoli(fermo, vecchio?.nome) }, {
      ...voci.chiedi, avviso: voci.avviso, segnale: fermo, data: adesso(), seme: seme(), disegna,
      collauda: (codice, altro) => collauda(codice, { ...altro, preparaArena }), sorgenti: (percorso) => leggiTesto(`gioco/${percorso}`),
    });
    const guasti = voci.guasti();
    if (fatto.cambiato === false) return nonRiuscito(verbo, fatto.perche, guasti);
    const scheda = await conCopertina(fatto.codice, fatto.scheda, vecchio?.scheda?.copertina, fermo);
    fermo.throwIfAborted();
    const nome = await conserva(vecchio, scheda, fatto.codice, toccati), { titolo, descrizione, comandi, autore } = scheda;
    const senzaAiuto = guasti.telefono && autore?.modo === 'senza' ? [`Questa volta l’AI del telefono non mi ha aiutato. ${guasti.telefono}`] : [];
    const pronto = chiLavora.modo === 'grande' ? PRONTO[autore?.modo] : undefined, grande = pronto ? guasti.grande || 'Quello che ha scritto non superava la prova dei robot.' : '';
    const senzaGrande = pronto ? [`Questo gioco non l’ha scritto l’AI che hai scelto: è ${pronto}. ${grande}`] : [];
    return { ok: true, testo: racconta(verbo, nome, fatto, { ...guasti, grande }), nome, titolo, percorso: fatto.percorso, avvisi: [...voci.avvisi(), ...senzaGrande, ...senzaAiuto],
      racconto: { titolo, descrizione, comandi, novita: fatto.novita ?? null, modo: autore?.modo } };
  }

  /** quale: il nome del gioco da cambiare; manca per uno nuovo. tetto: dollari per questo gioco. */
  async function lavora(verbo, { segnale, avviso, tetto = TETTO, ...dati }, quale) {
    const mio = new AbortController(), fermo = segnale ? AbortSignal.any([segnale, mio.signal]) : mio.signal, tutto = { chi: 'auto', ...dati };
    let voci = null;
    const apri = (chiLavora) => { voci = creaVoci({ fornitori, spesa, modelli, avvisa }, chiLavora, { ferma: () => mio.abort(), avviso, tetto }); return voci; };
    const svolgi = (vecchio) => monta(verbo, vecchio, tutto, { fermo, voci: apri });
    const rendi = (esito) => ({ ...esito, ...(voci?.speso() ?? { usd: 0 }) });
    try {
      fermo.throwIfAborted();
      if (quale === undefined) return rendi(await svolgi(null));
      const nome = await cerca(quale);
      return rendi(await unoAllaVolta(nome, async () => svolgi(await nativo.chiama('giochi.leggi', { nome })), { segnale: fermo, avviso }));
    } catch (e) {
      if (fermo.aborted) return rendi(no(FERMATO, 'annullato'));
      if (e.codice) return rendi({ ...no(e.message, e.codice), ...(e.manca ? { manca: true } : {}) });
      avvisa(`Guasto nella creazione di un gioco: ${e?.stack ?? e}`);
      return rendi(no(INTERNO, 'interno'));
    }
  }

  /** Torna la versione di prima, come con il tasto in Giochi: chiesto due volte, rimette il cambio. → {ok, testo, nome, titolo} oppure {ok:false, testo, codice, manca} */
  async function annulla({ nome, tornato, segnale, avviso }) {
    const trova = async () => (await elenca()).find((g) => g.nome === nome);
    try {
      return await unoAllaVolta(nome, async () => {
        const gioco = await trova();
        if (!gioco) return { ...no('Questo gioco non c’è più.', 'dati_non_validi'), manca: true };
        if (!gioco.ha_versione_prima) return no(`${gioco.titolo} è ancora com’è nato: non c’è niente da annullare.`);
        await nativo.chiama('giochi.ripristina', { nome });
        const rimesso = tornato ?? tornati.has(nome);
        tornati[rimesso ? 'delete' : 'add'](nome);
        const titolo = (await trova())?.titolo ?? gioco.titolo; // l'ultimo cambio poteva essere proprio il titolo
        return { ok: true, testo: titolo, nome, titolo, rimesso };
      }, { segnale, avviso });
    } catch (e) {
      return segnale?.aborted ? no('Fermato.', 'annullato') : no(e.codice ? e.message : INTERNO, e.codice ?? 'interno');
    }
  }

  /** «annulla» scritto dove si cambia un gioco, o passato da un'AI: nessuno lo deve capire come un cambio. Rende un esito come quelli di modifica. */
  async function indietro(quale, { segnale, avviso }) {
    try {
      const esito = await annulla({ nome: await cerca(quale), segnale, avviso });
      if (!esito.ok) return { ...esito, usd: 0 };
      return { ...esito, usd: 0, avvisi: [], testo: `${esito.rimesso ? RIMESSO : TOLTO}: ${esito.titolo}.\n[gioco:${esito.nome}]`,
        racconto: { titolo: esito.titolo, novita: [esito.rimesso ? 'ha di nuovo l’ultimo cambio' : 'è com’era prima dell’ultimo cambio'] } };
    } catch (e) {
      return { ...no(e.codice ? e.message : INTERNO, e.codice ?? 'interno'), usd: 0, ...(e.manca ? { manca: true } : {}) };
    }
  }

  /** Due giochi chiesti con le stesse parole non devono venire uguali. */
  const seme = () => [...`${adesso()}${nuovoId()}`].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);

  /** → il nome interno. Un'AI, o il proprietario, a volte dice il titolo: vale più di un nome che gli somiglia. */
  async function cerca(detto) {
    const elenco = await elenca(), cercato = compatto(detto), uguali = (campo) => (cercato ? elenco.filter((g) => compatto(g[campo] ?? '') === cercato) : []);
    const esatto = elenco.find((g) => g.nome === detto), [primo, ...altri] = esatto ? [esatto] : [uguali('titolo'), uguali('nome')].find((l) => l.length) ?? [];
    if (altri.length) throw errore(`Più giochi si chiamano "${detto}": ${[primo, ...altri].map((g) => `${g.nome}${g.descrizione ? ` (${g.descrizione})` : ''}`).join(', ')}. Chiedi al proprietario quale e usa il nome.`, 'dati_non_validi');
    if (primo) return primo.nome;
    throw Object.assign(errore(`Non trovo un gioco che si chiama "${detto}". ${elenco.length ? `Ci sono: ${elenco.slice(0, 20).map((g) => g.nome).join(', ')}.` : 'La raccolta è vuota.'}`, 'dati_non_validi'), { manca: true });
  }

  return Object.freeze({
    /** chi: 'auto' | 'telefono' | 'claude' | 'chatgpt' | 'fusione'. avviso({passo, testo}): i passi da mostrare. */
    crea: ({ idea, ...altro }) => lavora('crea', { ...altro, richiesta: idea }),
    modifica: ({ nome, richiesta, ...altro }) => (chiedeRitorno(richiesta) ? indietro(nome ?? '', altro) : lavora('modifica', { ...altro, richiesta }, nome ?? '')),
    ripara: ({ nome, richiesta = 'Ripara il guasto, senza cambiare il resto.', ...altro }) => lavora('ripara', { ...altro, richiesta }, nome ?? ''),
    annulla,
    elenca,
  });
}
