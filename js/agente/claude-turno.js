// Un turno di Claude: domanda, passaggi con gli strumenti, risposta. La storia si allunga soltanto.
import { contesto, daRendere } from './claude-prezzi.js';
import { aperta, chiudi, conDomanda, conMessaggio, conRiassunto, conRicerca, perStoria, puntoDiTaglio, senzaSistemaInCoda, testoDi } from './claude-storia.js';
import { AVVISI, eColpaDellaDomanda, spiega } from './claude-errori.js';
import { SPAZIO, SPAZIO_MASSIMO, troppoLungo } from './claude-richiesta.js';
import { creaScrittore } from './claude-flusso.js';
import { eseguiChiamate } from './claude-strumenti.js';
import { creaFonti } from './claude-fonti.js';

const PAUSE_MASSIME = 5;
const ATTESA_RIASSUNTO = 20_000;
// solo se Claude, invece di riassumere, chiede uno strumento: queste istruzioni prendono il posto di quelle del servizio
const RIASSUMI = `Riassumi questa conversazione in modo che il lavoro possa continuare leggendo solo il riassunto. Tieni: che cosa vuole il proprietario e la sua ultima richiesta aperta, le decisioni e i motivi, i nomi esatti di file, giochi e app, che cosa è stato fatto e controllato, che cosa non ha funzionato, che cosa manca, i limiti che il proprietario ha messo, i link delle fonti importanti. Non scrivere password, codici o chiavi. Non usare strumenti: rispondi solo con il testo del riassunto.`;

const fine = (motivo, avviso = null) => ({ motivo, avviso });

/**
 * nucleo: { invia, conto, Errori } da claude-flusso.js. Rende la risposta della sezione 6.3. Non lancia.
 */
export async function giraTurno({ filo: iniziale, nuovi, opzioni, strumenti, nucleo, usa, salva, segnale, manda: mandaFuori, avvisa }) {
  const { invia, conto, Errori } = nucleo;
  let web = false;
  const manda = (evento) => { web ||= evento.web === true; mandaFuori(evento); };
  const scrittore = creaScrittore(manda);
  const fonti = creaFonti();
  const testi = [];
  let filo = iniziale;
  let modello = filo.modello;
  let spazio = SPAZIO;
  let soloTesto = false;
  let insistito = false;
  let ripetuta = false;
  let pause = 0;

  const mostraFonti = () => fonti.nuove().forEach(scrittore.chiudiCon);
  const tieni = (content, messaggio) => {
    filo = conMessaggio(filo, 'assistant', content);
    testi.push(testoDi(content));
    fonti.raccogli(content, filo.messaggi);
    scrittore.conferma();
    dichiaraModello(messaggio);
  };

  async function riassumi() {
    const taglio = puntoDiTaglio(filo);
    if (!taglio) return;
    manda({ tipo: 'lavoro', testo: 'Riassumo la conversazione' });
    const muto = creaScrittore(() => {});
    const massimo = filo.impegno === 'max' ? SPAZIO_MASSIMO : SPAZIO;
    for (const proprie of [{}, { instructions: RIASSUMI }]) {
      const r = await invia(filo, muto, { messaggi: filo.messaggi.slice(0, taglio), massimo, riassunto: { type: 'summarize', ...proprie } });
      ({ filo } = r);
      if (r.messaggio?.stop_reason === 'compaction' && r.messaggio.content.length) {
        filo = conRiassunto(filo, taglio, r.messaggio.content);
        return;
      }
      if (r.messaggio?.stop_reason !== 'tool_use') break;
    }
    filo = { ...filo, riassumiDa: filo.contesto + ATTESA_RIASSUNTO }; // si va avanti con tutto e si riprova più tardi
  }

  /** Chi ha scritto davvero, se un controllo di sicurezza ha fatto subentrare un altro modello. */
  function dichiaraModello({ model, content, usage }) {
    const subentrato = content.some((b) => b.type === 'fallback') || usage.iterations?.some((i) => i.type === 'fallback_message');
    if (!subentrato) modello = filo.modello;
    if (!subentrato || model === modello) return;
    const nome = (id) => id.replace(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?$/, (_, n, a, b) => `Claude ${n[0].toUpperCase()}${n.slice(1)} ${a}${b ? `.${b}` : ''}`);
    scrittore.chiudiCon({ tipo: 'avviso', testo: `Un controllo di sicurezza automatico ha fermato ${nome(modello)}: ha risposto ${nome(model)}.` });
    modello = model;
    manda({ tipo: 'inizio', modello });
  }

  function segnaWeb({ server_tool_use: s }) {
    if (web || !((s?.web_search_requests ?? 0) + (s?.web_fetch_requests ?? 0))) return;
    manda({ tipo: 'lavoro', testo: 'Leggo quello che ho trovato', web: true });
  }

  const casi = {
    async tool_use(content, chiamate, messaggio) {
      if (!chiamate.length) return casi.end_turn(content, chiamate, messaggio); // le aveva chieste il modello fermato: non valgono
      tieni(content, messaggio);
      try {
        await salva(filo); // prima di agire: se il telefono si spegne si sa che cosa era partito
      } catch (e) {
        return fine('guasto', `Non riesco a salvare la conversazione, quindi non ho fatto niente sul telefono. ${e?.message ?? ''}`.trim());
      }
      mostraFonti();
      const { esiti, basta, annullato } = await eseguiChiamate({ chiamate, strumenti, usa, segnale, mostra: scrittore.chiudiCon });
      filo = conMessaggio(filo, 'user', esiti);
      soloTesto = basta;
      if (segnale?.aborted || annullato) return ferma('');
      await salvaPoi();
      if (conto.ora().stima >= opzioni.spesaMassima) return fine('spesa', AVVISI.spesa);
      if (troppoLungo(filo) && !aperta(filo.messaggi)) await riassumi();
      filo = conRicerca(filo, opzioni.web); // il riassunto può essersi portato via il messaggio che la spegneva
      return null;
    },
    pause_turn(content, _, messaggio) {
      if (content.length) tieni(content, messaggio);
      pause += 1;
      if (pause > PAUSE_MASSIME) return fine('troppi_passi', AVVISI.pause);
      return conto.ora().stima >= opzioni.spesaMassima ? fine('spesa', AVVISI.spesa) : null;
    },
    end_turn(content, chiamate, messaggio) {
      const detto = testoDi(content) !== '';
      const soloDomanda = filo.messaggi.at(-1) === domanda;
      if (content.length) tieni(content, messaggio);
      if (detto) return fine('fatta');
      if (insistito || chiamate.length || aperta(filo.messaggi)) return fine('vuota', AVVISI.vuota);
      insistito = true;
      filo = conRicerca(conMessaggio(senzaSistemaInCoda(filo), 'user', [{ type: 'text', text: 'Continua.' }]), opzioni.web);
      if (soloDomanda) domanda = filo.messaggi.at(-1); // non è successo ancora niente: se viene rifiutata si toglie tutto
      return null;
    },
    max_tokens(content, chiamate, messaggio) {
      if (testoDi(content) && !chiamate.length && !aperta([...filo.messaggi, { role: 'assistant', content }])) {
        tieni(content, messaggio);
        return fine('tagliata', AVVISI.tagliata);
      }
      scrittore.butta(); // una chiamata tagliata a metà può sembrare intera: non parte mai
      if (messaggio.stop_reason !== 'max_tokens' || spazio === SPAZIO_MASSIMO) return fine('tagliata', AVVISI.tagliata);
      spazio = SPAZIO_MASSIMO;
      return null;
    },
    refusal() {
      scrittore.butta();
      togliDomanda();
      return fine('rifiutata', AVVISI.rifiutata);
    },
    schema_enforcement_failed() {
      scrittore.butta();
      if (ripetuta) return fine('guasto', AVVISI.incompleta);
      ripetuta = true;
      return null;
    },
  };
  casi.stop_sequence = casi.end_turn;
  casi.model_context_window_exceeded = casi.max_tokens;
  const ignoto = () => { scrittore.butta(); return fine('guasto', AVVISI.incompleta); };

  // ---- il giro ----

  function ferma(parziale) {
    if (parziale) testi.push(parziale);
    filo = { ...chiudi(filo, parziale), fermata: true };
    return fine('fermata', AVVISI.fermata);
  }

  /** Un salvataggio che può fallire senza fermare la risposta: rende false. */
  async function salvaPoi() {
    try {
      await salva(filo);
      return true;
    } catch (e) {
      avvisa(`Salvataggio della conversazione non riuscito: ${e?.message ?? e}`);
      return false;
    }
  }

  function togliDomanda() {
    if (filo.messaggi.at(-1) !== domanda) return; // ci sono già azioni fatte: restano
    filo = { ...senzaDomanda, senza: filo.senza, togliRagionamenti: filo.togliRagionamenti };
  }

  async function passo() {
    filo = { ...filo, ultimoInvio: filo.messaggi.length };
    const r = await invia(filo, scrittore, { massimo: spazio, soloTesto });
    ({ filo } = r);
    if (r.fermata !== undefined) return ferma(r.fermata);
    if (r.errore) {
      if (eColpaDellaDomanda(r.errore)) togliDomanda();
      return fine('guasto', spiega(r.errore, Errori));
    }
    const { messaggio } = r;
    const content = perStoria(messaggio.content);
    filo = { ...filo, contesto: contesto(messaggio), contenitore: messaggio.container?.id ?? filo.contenitore };
    segnaWeb(messaggio.usage);
    if (messaggio.stop_reason !== 'pause_turn') pause = 0;
    const chiamate = content.filter((b) => b.type === 'tool_use');
    return (Object.hasOwn(casi, messaggio.stop_reason) ? casi[messaggio.stop_reason] : ignoto)(content, chiamate, messaggio);
  }

  filo = chiudi(filo);
  if (troppoLungo(filo)) await riassumi();
  const senzaDomanda = filo;
  filo = conDomanda(filo, nuovi, opzioni.web);
  let domanda = filo.messaggi.at(-1);

  let esito = null;
  for (let n = 0; !esito; n += 1) esito = n < opzioni.passiMassimi ? await passo() : fine('troppi_passi', AVVISI.troppi_passi);

  mostraFonti();
  filo = { ...chiudi(filo), contenitore: null };
  if (filo.messaggi.length && !(await salvaPoi())) esito = { ...esito, avviso: esito.avviso ?? 'Non riesco a salvare questa conversazione: se chiudi GOLD potresti perderla.' };
  return { filo: filo.messaggi.length ? filo : null, ...esito, testo: testi.filter(Boolean).join('\n\n'), ...daRendere(conto.ora()), web, modello };
}
