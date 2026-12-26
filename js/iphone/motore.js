// L'AI dentro l'iPhone: si scarica una volta, resta qui e risponde anche senza internet. Usa la grafica dell'iPhone, o il processore se la grafica non parte.
import { ASSENTE, DATI_NON_VALIDI, Errore, INTERNO, RETE, interrotta } from './comune.js';

const CASA = 'https://huggingface.co/unsloth/';
/** Le due AI, ferme a una versione precisa: ciò che si scarica è ciò che è stato provato. */
const CATALOGO = [
  { nome: 'Qwen3.5-0.8B-Q4_K_M.gguf', dove: 'Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0/', byte: 532517120, dice: 'La più leggera e veloce' },
  { nome: 'Qwen3.5-2B-Q4_K_M.gguf', dove: 'Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/', byte: 1280835840, dice: 'Più brava, ma più pesante' },
].map((m) => ({ ...m, url: CASA + m.dove + m.nome }));
const CONTESTO = 4096, LARGO = 1.1; // spazio libero chiesto in più del peso
const PROVA = 'gold.motore.prova', SCELTO = 'gold.motore.scelto';
const SPENTO = Object.freeze({ stato: 'spento', modello: null, scheda_grafica: false, messaggio: '', voluto: false });
const CHIUSA = 'L’ultima volta l’iPhone ha chiuso GOLD mentre usava questa AI: probabilmente la memoria non bastava. Chiudi le altre app e riprova, oppure usa quella più leggera.';
const giga = (byte) => `${(byte / 1e9).toFixed(1).replace('.', ',')} GB`;
const muto = { debug() {}, log() {}, warn() {}, error: (...a) => console.warn('AI', ...a) };

export function creaMotore({ evento, casa = new URL('../../lib/ai/', import.meta.url) }) {
  let libreria = null, gestore = null, ai = null, scarico = null, fila = Promise.resolve(), giro = 0, spente = 0;
  // il segno resta solo se l'iPhone chiude tutto di colpo: uscendo normalmente si toglie
  const segna = (nome) => { try { if (nome) localStorage.setItem(PROVA, nome); else localStorage.removeItem(PROVA); } catch { /* senza segno si perde solo l'avviso */ } };
  const caduta = (() => { try { return localStorage.getItem(PROVA); } catch { return null; } })();
  segna(null);
  let lavora = null; // l'AI che sta accendendosi o rispondendo
  const comincia = (nome) => segna(lavora = nome);
  const smette = () => segna(lavora = null);
  let motore = caduta ? { ...SPENTO, stato: 'errore', modello: caduta, messaggio: CHIUSA } : { ...SPENTO, modello: localStorage.getItem(SCELTO) };
  addEventListener('pagehide', () => segna(null));
  document.addEventListener('visibilitychange', () => segna(document.hidden ? null : lavora));
  const avanza = (testo) => evento('motore', { tipo: 'avanzamento', testo });

  const carica = () => (libreria ??= import(new URL('wllama.js', casa).href).catch((e) => { libreria = null; throw e; }));
  async function gestisci() {
    const { ModelManager } = await carica();
    return (gestore ??= new ModelManager({ allowOffline: true, logger: muto, parallelDownloads: 1 }));
  }
  const inCasa = async () => (await (await gestisci()).getModels()).filter((m) => CATALOGO.some((c) => c.url === m.url && c.byte === m.size));
  const nelCatalogo = (nome) => CATALOGO.find((c) => c.nome === nome) ?? (() => { throw new Errore(DATI_NON_VALIDI, 'Non conosco questa AI.'); })();

  async function spegni() {
    const era = ai;
    ai = null;
    await era?.exit().catch(() => {});
  }

  /** Se intanto è stata spenta, ciò che si è caricato si butta subito: resterebbe in memoria senza padrone. */
  async function prova(modello, grafica, mio) {
    const { Wllama } = await carica(), wasmPath = new URL('wllama.wasm', casa).href;
    if (mio !== giro) throw interrotta();
    const nuova = new Wllama({ default: wasmPath }, { logger: muto, suppressNativeLog: true, modelManager: gestore });
    nuova.getWorkerResources = () => ({ wasmPath, compat: true }); // è la versione per Safari: usarla ovunque vuol dire provare proprio quella
    ai = nuova;
    try {
      await nuova.loadModel(modello, { n_ctx: CONTESTO, n_batch: 512, n_ubatch: 256, n_parallel: 1, n_ctx_checkpoints: 4, checkpoint_min_step: 256, jinja: true, reasoning: false, ...(grafica ? {} : { n_gpu_layers: 0 }) });
    } catch (e) {
      if (ai === nuova) ai = null;
      await nuova.exit().catch(() => {});
      throw e;
    }
    if (mio !== giro) {
      if (ai === nuova) ai = null;
      await nuova.exit().catch(() => {});
      throw interrotta();
    }
  }

  async function avvia({ modello: chiesto, inizio }, chiamata) {
    const pronti = await inCasa();
    if (chiamata !== spente) throw interrotta(); // spenta mentre aspettava il suo turno
    if (!pronti.length) throw new Errore(ASSENTE, 'L’AI va prima scaricata: la trovi in Opzioni, una volta sola.');
    const nome = [chiesto, motore.modello].find((n) => pronti.some((m) => m.url.endsWith(`/${n}`))) ?? pronti[0].url.split('/').at(-1);
    if (motore.stato === 'pronto' && motore.modello === nome) return motore;
    const mio = ++giro;
    await spegni();
    if (mio !== giro) throw interrotta();
    const vecchio = motore;
    motore = { ...SPENTO, stato: 'avvio', modello: nome };
    comincia(nome);
    const modello = pronti.find((m) => m.url.endsWith(`/${nome}`));
    let grafica = Boolean(await navigator.gpu?.requestAdapter().catch(() => null)), messaggio = '';
    try {
      if (mio !== giro) throw interrotta();
      avanza('Accendo l’AI: serve una decina di secondi.');
      if (grafica) {
        try { await prova(modello, true, mio); } catch (e) {
          if (mio !== giro) throw interrotta();
          console.warn('la grafica non è partita', e);
          grafica = false;
          avanza('La grafica non è partita: provo con il solo processore.');
        }
      }
      if (!grafica) {
        messaggio = 'Questo dispositivo non mi fa usare la scheda grafica: una risposta può volere più di un minuto.';
        await prova(modello, false, mio);
      }
      if (inizio) {
        avanza('L’AI si prepara…');
        await ai.createChatCompletion({ ...JSON.parse(inizio), stream: false, max_tokens: 1, cache_prompt: true });
      }
      if (mio !== giro) throw interrotta();
      motore = { ...SPENTO, stato: 'pronto', modello: nome, scheda_grafica: grafica, messaggio };
      localStorage.setItem(SCELTO, nome);
      return motore;
    } catch (e) {
      if (mio !== giro) throw interrotta();
      console.warn('AI non partita', e);
      await spegni();
      motore = { ...vecchio, stato: 'errore', modello: nome, voluto: false, messaggio: 'L’AI non è partita: forse la memoria non basta. Chiudi le altre app e riprova, oppure usa quella più leggera.' };
      throw new Errore(INTERNO, motore.messaggio);
    } finally {
      if (mio === giro) smette();
    }
  }
  /** Un lavoro alla volta: accendere, spegnere e rispondere non si pestano i piedi. */
  const inFila = (fai) => {
    const mio = fila.then(fai);
    fila = mio.catch(() => {});
    return mio;
  };

  const parziale = async (m) => {
    try { const { cacheManager: c } = await gestisci(), nome = await c.getNameFromURL(m.url); return (await c.list()).find((f) => f.name === nome)?.size ?? 0; } catch { return 0; }
  };
  async function scarica({ nome }) {
    const m = nelCatalogo(nome);
    if (scarico) throw new Errore(DATI_NON_VALIDI, 'Sto già scaricando un’AI.');
    const { quota = 0, usage = 0 } = await (navigator.storage?.estimate?.() ?? {});
    const aMeta = await parziale(m); // ciò che è già arrivato non serve di nuovo
    if (quota && quota - usage < m.byte * LARGO - aMeta) throw new Errore(INTERNO, `Non c’è abbastanza spazio: servono ${giga(m.byte * LARGO)} liberi sull’iPhone.`);
    scarico = new AbortController();
    let detto = -1;
    try {
      avanza('Comincio a scaricare: tieni GOLD aperto sullo schermo.');
      const sveglio = await navigator.wakeLock?.request('screen').catch(() => null); // con lo schermo spento lo scaricamento si ferma
      try {
        await (await gestisci()).downloadModel(m.url, { connections: 1 /* un filo solo: se si ferma, riprende dall'ultimo pezzo */, signal: scarico.signal, progressCallback({ loaded }) {
          const parte = Math.floor((loaded / m.byte) * 100);
          if (parte !== detto) avanza(`Scarico l’AI: ${detto = parte}% di ${giga(m.byte)}. Tieni GOLD aperto.`);
        } });
      } finally {
        sveglio?.release().catch(() => {});
      }
      if (!(await inCasa()).some((x) => x.url === m.url)) throw new Error('file incompleto');
      evento('ai', { ce: true });
    } catch (e) {
      if (scarico.signal.aborted) throw interrotta();
      console.warn('AI non scaricata', e);
      throw new Errore(RETE, 'Lo scaricamento si è fermato. Tocca di nuovo Scarica: riprende da dove era arrivato.');
    } finally {
      scarico = null;
    }
  }

  async function* aPezzi(corpo, segnale) {
    const domanda = JSON.parse(corpo);
    for await (const pezzo of await ai.createChatCompletion({ ...domanda, stream: true, abortSignal: segnale })) yield `data: ${JSON.stringify(pezzo)}\n\n`;
    yield 'data: [DONE]\n\n';
  }
  /** → Response come quella di un servizio in rete, un pezzo alla volta. */
  function rispondi(corpo, segnale) {
    let libera;
    const finita = new Promise((bene) => { libera = bene; });
    return new Promise((bene, male) => {
      inFila(async () => {
        if (segnale.aborted) { male(interrotta()); return; }
        if (motore.stato !== 'pronto' || !ai) { bene(Response.json({ error: { type: 'unavailable', message: 'spenta' } }, { status: 503 })); return; }
        const mia = ai, codifica = new TextEncoder();
        comincia(motore.modello);
        const guasta = async (e) => {
          console.warn('AI guasta', e);
          const contesto = /context|exceed/i.test(e?.message ?? '');
          if (!contesto && ai === mia) { // caduta: si spegne, e la prossima domanda la riaccende
            await spegni();
            motore = { ...SPENTO, stato: 'errore', modello: motore.modello, messaggio: 'L’AI si è fermata mentre rispondeva: forse la memoria non bastava.' };
          }
          return { type: contesto ? 'exceed_context_size_error' : 'server_error', message: String(e?.message ?? e) };
        };
        const pezzi = aPezzi(corpo, segnale);
        let primo;
        try { primo = await pezzi.next(); } catch (e) {
          smette();
          if (segnale.aborted) male(interrotta()); else bene(Response.json({ error: await guasta(e) }, { status: 500 }));
          return;
        }
        bene(new Response(new ReadableStream({
          async pull(c) {
            try {
              const { value, done } = primo ?? await pezzi.next();
              primo = null;
              if (done) { c.close(); libera(); } else c.enqueue(codifica.encode(value));
            } catch (e) {
              if (segnale.aborted) c.error(interrotta());
              else { c.enqueue(codifica.encode(`data: ${JSON.stringify({ error: await guasta(e) })}\n\n`)); c.close(); }
              libera();
            }
          },
          cancel() { libera(); },
        }), { headers: { 'content-type': 'text/event-stream' } }));
        segnale.addEventListener('abort', () => libera(), { once: true });
        await finita;
        smette();
      }).catch(male);
    });
  }

  return Object.freeze({
    async stato() {
      const qui = await inCasa().catch((e) => { console.warn('non leggo le AI scaricate', e); return []; });
      const ce = (c) => qui.some((m) => m.url === c.url);
      const modello = motore.modello && CATALOGO.some((c) => c.nome === motore.modello && ce(c)) ? motore.modello : CATALOGO.find(ce)?.nome ?? null;
      return { motore: { ...motore, modello }, modelli: CATALOGO.filter(ce).map(({ nome, byte }) => ({ nome, byte })), scaricabili: CATALOGO.filter((c) => !ce(c)).map(({ nome, byte, dice }) => ({ nome, byte, dice })) };
    },
    avvia: (d) => { const chiamata = spente; return inFila(() => avvia(d, chiamata)); },
    scarica,
    smetti: () => scarico?.abort(),
    async ferma() {
      giro += 1;
      spente += 1;
      motore = { ...SPENTO, modello: motore.modello, voluto: true };
      smette();
      await spegni();
    },
    async elimina({ nome }) {
      const m = nelCatalogo(nome);
      if (motore.modello === nome) { await this.ferma(); motore = { ...SPENTO }; }
      await inFila(async () => { for (const x of await (await gestisci()).getModels({ includeInvalid: true })) if (x.url === m.url) await x.remove(); }); // dopo che ha lasciato il file
      evento('ai', { ce: (await inCasa()).length > 0 });
    },
    rispondi,
  });
}
