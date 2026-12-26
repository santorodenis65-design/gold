// La regia: una domanda del proprietario entra, una conversazione aggiornata e salvata esce. Non perde niente di ciò che si è visto.
import { giochiDi } from '../ui/parti.js';
import { dopoEvento } from '../ui/sessione.js';
import * as conversazioni from './conversazione.js';
import { creaFreno } from './freno-giochi.js';
import { AVVISI, chiedi, fondi } from './fusione.js';
import { chiedeCambio, chiedeRitorno, soloIlGioco } from './cambio-detto.js';
import { RIMESSO, TOLTO, chiedeGioco, fraseGioco } from './giochi-detti.js';
import { creaLetture } from './letture.js';
import { senzaChiavi } from './memoria.js';
import { creaPromemoria, rinnegaPromemoria } from './promemoria.js';
import { capisci, frasePer } from './scorciatoie.js';
import { comeSpesa } from './spesa.js';
import { creaUso } from './strumenti.js';
import { conStop } from './telefono-motore.js';

const { aggiungi, cambiaFilo, nonVisti, segnaVisti, titoloDa } = conversazioni;

const OGNI = 2000; // ms tra un salvataggio e l'altro mentre la risposta arriva
const USCITA_VIVA = 4000; // caratteri dell'uscita di uno strumento mostrati mentre lavora
const ESITO_TELEFONO = 1500; // l'AI del telefono ha poco spazio
const GIOCO_RECENTE = 3; // risposte: dopo si parla d'altro
const OLTRE = 0.25; // un "continua" oltre il limite del mese vale per un altro quarto del limite
const TITOLI = Object.freeze({ claude: 'Claude', chatgpt: 'ChatGPT' });
const SERVIZI = Object.freeze({ claude: 'claude', chatgpt: 'openai' });
// un sì a spendere ancora deve essere solo un sì: "ok, lascia stare" e "certo che no" non lo sono
const CONSENSO = '(?:s[iì]|ok(?:ay)?|va bene|certo|certamente|d[’\']accordo|continua|procedi|vai(?: avanti)?)';
const CORTESIE = '(?:pure|grazie|per favore|lo stesso|da dove eri rimasto)';
const DI_SI = new RegExp(`^[\\s\\p{P}]*${CONSENSO}(?:[\\s\\p{P}]+(?:${CONSENSO}|${CORTESIE}))*[\\s\\p{P}]*$`, 'iu');
const SPENTO = 'GOLD si è chiuso prima che questa risposta finisse.';
const CHIAVE_IN_CHAT = 'Nel tuo messaggio c’era una chiave segreta. L’ho tolta e non ho mandato niente a nessuna AI. Le chiavi si mettono solo nelle opzioni, dove restano protette dal telefono. Se l’hai già scritta anche altrove, sostituiscila sul sito che te l’ha data. Poi rifammi la domanda senza la chiave.';
const NON_SALVATA = 'Non riesco a salvare questa conversazione: libera un po’ di spazio, altrimenti chiudendo GOLD la perdi.';

const errore = (codice, messaggio) => Object.assign(new Error(messaggio), { codice });
const vuota = (da) => ({ tipo: 'risposta', da, modello: '', parti: [], motivo: null, avviso: null, usd: 0, bozze: [] });
const chiamate = (modo) => (modo === 'fusione' ? ['claude', 'chatgpt'] : [modo]);

/** Uno strumento rimasto a metà non deve sembrare ancora al lavoro quando si riapre la conversazione. */
const conclusa = (p) => (p.tipo === 'strumento' && p.stato === 'in_corso' ? { ...p, stato: 'errore', testo: p.testo || 'Interrotto: non si sa se è riuscito.' } : p);

/** Dalla voce che si vede dal vivo a quella che si conserva. */
function daConservare(viva, quando, fine) {
  const { da, modello, parti, usd, bozze } = { ...viva, ...fine };
  const breviBozze = bozze?.map(({ da: chi, modello: m, testo, stato, fonti, parti: sue }) => ({
    da: chi, modello: m, testo, stato: stato === 'scrive' ? 'guasta' : stato,
    fonti: fonti ?? (sue ?? []).filter((p) => p.tipo === 'fonte').map(({ titolo, url, citato }) => ({ titolo, url, citato })),
  }));
  return { tipo: 'risposta', da, modello: modello ?? '', quando, parti: parti.map(conclusa), motivo: fine.motivo, avviso: fine.avviso ?? null, usd,
    ...(breviBozze?.length ? { bozze: breviBozze } : {}), ...(fine.limite ? { limite: fine.limite } : {}), ...(fine.azione ? { azione: fine.azione } : {}) };
}

/** Scritture in fila; chi chiede mentre un'altra è in corso trova dentro la sua anche ciò che è arrivato nel frattempo. */
function creaSalvataggio({ scrivi, adesso, avvisa }) {
  let ultimo = -Infinity;
  let coda = Promise.resolve();
  let inAttesa = null;
  const subito = () => {
    if (inAttesa) return inAttesa;
    inAttesa = coda.then(() => {
      inAttesa = null;
      ultimo = adesso();
      return scrivi();
    });
    coda = inAttesa.catch(() => {}); // l'errore arriva a chi ha chiesto; la fila va avanti
    return inAttesa;
  };
  return {
    subito,
    ogniTanto() {
      if (!inAttesa && adesso() - ultimo >= OGNI) subito().catch((e) => avvisa(`Salvataggio non riuscito: ${e.message}`));
    },
  };
}

const statoBreve = ({ rete, batteria, in_carica: inCarica }, ora) => ({
  ora: new Date(ora).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
  ...(rete ? { rete } : {}), ...(Number.isFinite(batteria) ? { batteria: `${batteria}%${inCarica ? ', in carica' : ''}` } : {}),
});

/**
 * fornitori: {telefono, claude, chatgpt} (6.3). strumenti: come si crea `usa` per un turno (predefinito creaUso di strumenti.js).
 * salva(conversazione) → Promise della conversazione come è stata scritta (predefinito: nell'archivio del telefono).
 * Facoltativi, oltre alla specifica: spesa (spesa.js), avvisa(testo), il registro dei guasti, e attesa: ms dopo i quali si fa a meno di un telefono muto.
 */
export function creaAgente({ nativo, fornitori, strumenti: creaStrumenti = creaUso, giochi, memoria, adesso = Date.now, nuovoId = () => crypto.randomUUID(),
  salva = (c) => conversazioni.salva(nativo, c), spesa, avvisa = console.warn, attesa }) {
  const occupate = new Set();

  const leggi = creaLetture({ nativo, avvisa, ...(attesa ? { attesa } : {}) });

  // ---- chi può rispondere ----

  const haTelefono = async (segnale) => ((await leggi({}, 'motore.stato', segnale)).modelli ?? []).length > 0;

  async function proposta(liberi, segnale) {
    const altre = [...liberi.map((c) => TITOLI[c]), ...(await haTelefono(segnale) ? ['l’AI del telefono, che è gratis e funziona senza internet'] : [])];
    return altre.length ? ` Intanto puoi scegliere ${altre.join(' oppure ')}.` : '';
  }

  /** → { avviso } se nessuno può rispondere, altrimenti { mancano: {chi: perché} }. */
  async function controlla(modo, telefono, segnale) {
    const servono = chiamate(modo).filter((c) => SERVIZI[c]);
    if (!servono.length) return { mancano: {} };
    if (telefono.rete === 'nessuna') return { avviso: `Manca internet: controlla il Wi-Fi o i dati mobili e riprova.${await proposta([], segnale)}` };
    const chiavi = await leggi(null, 'chiavi.stato', segnale);
    const senza = (c) => !fornitori[c] || chiavi?.[SERVIZI[c]]?.presente === false; // se non si sa, prova e lo dirà il servizio
    const mancano = servono.filter(senza);
    if (mancano.length < servono.length) return { mancano: Object.fromEntries(mancano.map((c) => [c, `Manca la chiave di ${TITOLI[c]}: puoi metterla nelle opzioni.`])) };
    const liberi = Object.keys(SERVIZI).filter((c) => !servono.includes(c) && !senza(c));
    return { avviso: `Per parlare con ${mancano.map((c) => TITOLI[c]).join(' e ')} serve la chiave del tuo account: mettila nelle opzioni.${await proposta(liberi, segnale)}` };
  }

  /** Oltre il limite del mese si chiede; un sì vale in quella conversazione per un altro pezzo di spesa. Se il conto non si legge si chiede lo stesso. */
  async function oltreLimite({ scena }, modo, opzioni) {
    if (!spesa || modo === 'telefono' || opzioni.oltreLimite) return null;
    const i = scena.findLastIndex((v) => v.limite);
    const { mese, fino, ignoto } = DI_SI.test(String(scena[i + 1]?.testo ?? '').normalize('NFC')) ? scena[i]?.limite ?? {} : {};
    let stato;
    try {
      stato = await spesa.stato();
    } catch (e) {
      avvisa(`Spesa non letta: ${e.message}`);
      return ignoto ? null : { motivo: 'spesa', limite: { ignoto: true },
        avviso: 'Non riesco a leggere quanto hai speso questo mese, quindi non so se hai superato il tuo limite. Se vuoi continuare lo stesso, scrivi "continua". L’AI del telefono è gratis e funziona sempre.' };
    }
    if (!stato.superato) return null;
    const speso = stato.usd + (stato.stimato ?? 0);
    if (mese === stato.mese && speso < fino) return null;
    const ancora = Math.max(1, stato.limite * OLTRE);
    return {
      motivo: 'spesa', limite: { mese: stato.mese, fino: speso + ancora },
      avviso: `Hai raggiunto il limite di ${stato.limite.toLocaleString('it-IT')} dollari per questo mese. Se vuoi continuare lo stesso, fino ad altri ${ancora.toLocaleString('it-IT')} dollari, scrivi "continua". Il limite si cambia nelle opzioni.`,
    };
  }

  // ---- un turno ----

  function creaTurno(conversazione, scritto, { segnale, su, opzioni }) {
    const { modo } = conversazione;
    const testo = senzaChiavi(scritto);
    const base = aggiungi({ ...conversazione, titolo: conversazione.titolo || titoloDa(testo) }, { tipo: 'utente', testo, quando: adesso() });
    const quante = base.scena.length;
    const fili = new Map(); // chi → il filo più nuovo, che contiene già la domanda
    let { cauto, letto = false } = conversazione; // cauto: sono entrati testi da internet; letto: è entrata l'uscita di un comando di root
    let freno = null;
    let viva = vuota(modo);
    let finita = null;

    const conFili = (c) => [...fili].reduce((prima, [chi, filo]) => segnaVisti(cambiaFilo(prima, chi, filo), chi, quante), { ...c, cauto, ...(letto ? { letto } : {}) });
    const istantanea = () => finita ?? conFili(aggiungi(base, daConservare(viva, adesso(), { motivo: 'fermata', avviso: SPENTO })));
    const salvataggio = creaSalvataggio({ scrivi: async () => { const c = istantanea(); return await salva(c) ?? c; }, adesso, avvisa });

    /** Il costo di una risposta comprende i giochi che ha chiesto. Un prezzo sconosciuto rende sconosciuto il totale. */
    function costoIntero(usd) {
      const giochiFatti = freno ? freno.usd() : 0;
      return typeof usd !== 'number' || giochiFatti === null ? null : usd + giochiFatti;
    }

    function mostra(ricevuto) {
      if (finita) return;
      const evento = ricevuto.tipo === 'uso' ? { ...ricevuto, usd: costoIntero(ricevuto.usd) } : ricevuto;
      if (evento.web === true || evento.tipo === 'fonte') cauto = true;
      viva = dopoEvento(viva, evento, modo);
      try {
        su(evento);
      } catch (e) {
        avvisa(`Chi ascolta la risposta si è guastato: ${e?.message ?? e}`);
      }
      salvataggio.ogniTanto();
    }
    const conserva = (chi, filo) => { fili.set(chi, filo); return salvataggio.subito(); };

    const nuovoFreno = () => {
      freno = creaFreno({ giochi, chi: modo, superato: () => oltreLimite(base, modo, opzioni), avviso: (p) => mostra({ tipo: 'lavoro', da: modo, testo: p.testo }) });
      return freno;
    };

    function creaUsa() {
      const uscite = new Map();
      const suUscita = ({ id, testo: pezzo }) => {
        const finora = `${uscite.get(id) ?? ''}${pezzo}`.slice(-USCITA_VIVA);
        uscite.set(id, finora);
        mostra({ tipo: 'strumento', da: modo, chiamata: id, stato: 'in_corso', testo: finora });
      };
      const usa = creaStrumenti({
        nativo, memoria, adesso, detto: testo, giochi: nuovoFreno(), lavoro: base.id, cauto: () => cauto, letto: () => letto,
        turno: String(nuovoId()).replace(/[^\w-]/g, '').slice(-16), segnale, suUscita, avvisa, ...(modo === 'telefono' ? { massimo: ESITO_TELEFONO } : {}),
      });
      return async (chiamata) => {
        const esito = await usa(chiamata);
        // solo un esito riuscito contiene l'uscita del comando; termux può averla presa da internet, il root legge file scritti da altri
        if (esito.ok && chiamata.nome === 'termux') cauto = true;
        if (esito.ok && chiamata.nome === 'root') letto = true;
        for (const detto of esito.avvisi ?? []) mostra({ tipo: 'avviso', da: modo, testo: detto });
        // che cosa è cambiato nel gioco lo dice GOLD: all'AI del telefono, che è lenta, non resta altro da scrivere
        return modo === 'telefono' && esito.ok && esito.racconto && soloIlGioco(testo) ? { ...esito, detto: fraseGioco(esito, { primo: primoGioco() }) } : esito;
      };
    }

    // ---- modi di rispondere: ognuno rende la fine della voce ----

    async function scorciatoia(telefono) {
      const azione = capisci(testo, { programmi: testo.length < 200 ? await leggi([], 'programmi.elenco', segnale) : [], adesso, telefono: Object.keys(telefono).length ? telefono : undefined, gioco: Boolean(giocoInBallo(GIOCO_RECENTE)) });
      if (!azione) return null;
      let esito = null;
      if (azione.nome) {
        // l'ha scritto il proprietario parola per parola: ciò che si è letto sul web non c'entra
        const usa = creaStrumenti({ nativo, memoria, lavoro: base.id, segnale, avvisa, adesso });
        esito = await usa({ id: 'scorciatoia', nome: azione.nome, argomenti: azione.argomenti });
      }
      mostra({ tipo: 'testo', da: 'gold', testo: frasePer(azione, esito) });
      const guarda = !azione.nome || ['stato_telefono', 'elenca_promemoria'].includes(azione.nome);
      return { da: 'gold', motivo: 'fatta', ...(guarda ? {} : { azione: { nome: azione.nome, argomenti: azione.argomenti, ...(esito?.ok === false ? { fallita: true } : {}) } }) };
    }

    /** «annulla» appena messo un promemoria, da GOLD o da un'AI: toglie quello. */
    async function senzaPromemoria() {
      const ultima = base.scena.findLast((v) => v.parti?.length);
      const messo = ultima?.azione?.nome === 'promemoria' ? (ultima.azione.fallita ? null : ultima.azione) : ultima?.parti.findLast((p) => p.tipo === 'strumento' && p.nome === 'promemoria' && p.stato === 'fatto');
      if (!messo || !rinnegaPromemoria(testo)) return null;
      const esito = await creaPromemoria({ nativo, adesso }).annulla(messo.argomenti.testo);
      mostra({ tipo: 'testo', da: 'gold', testo: esito.testo });
      return { da: 'gold', motivo: 'fatta', azione: { nome: 'togli_promemoria', argomenti: { quale: messo.argomenti.testo } } };
    }

    /** Il gioco di cui si sta parlando: quello appena fatto, oppure quello di un cambio appena fermato o non riuscito (fatto: false). Una risposta rimasta vuota non cambia discorso. → { nome, titolo, fatto, passo: ciò che si legge di quel cambio } oppure null */
    function giocoInBallo(risposte = 1) {
      // l'ultima cosa fatta, tra le ultime risposte: se è altro (una sveglia, la torcia) del gioco non si parla più
      const fatte = base.scena.filter((v) => v.parti?.length).slice(-risposte).findLast((v, i, tutte) => i === tutte.length - risposte || v.azione || v.parti.some((p) => p.tipo === 'strumento'));
      for (const p of (fatte?.parti ?? []).toReversed()) {
        const [fatto] = giochiDi([p]), nome = p.tipo === 'strumento' && p.nome === 'modifica_gioco' ? p.argomenti?.nome : null;
        if (fatto) return { ...fatto, fatto: true, passo: p.testo };
        if (nome) return { titolo: nome, ...base.scena.flatMap((v) => giochiDi(v.parti ?? [])).findLast((g) => g.nome === nome), nome, fatto: false, passo: '' };
      }
      return null;
    }

    const primoGioco = () => !base.scena.some((v) => giochiDi(v.parti ?? []).length);

    /** Per l'AI del telefono, che è piccola: senza saperlo legge «fallo natalizio» come una domanda qualsiasi. */
    function giocoDaPoco() {
      const gioco = base.scena.filter((v) => v.parti?.length).slice(-GIOCO_RECENTE).flatMap((v) => giochiDi(v.parti)).at(-1);
      return gioco ? { gioco: `${gioco.titolo}, appena fatto. Se il messaggio dice come lo vuole, usa modifica_gioco` } : {};
    }

    const nonCe = (titolo) => `${titolo} non c’è più tra i tuoi giochi. Se lo rivuoi, descrivimelo e lo rifaccio.`;

    /** «annulla», «era meglio prima»: torna la versione di prima, qualunque AI sia scelta. */
    async function ritorno() {
      const gioco = giochi?.annulla && chiedeRitorno(testo) ? giocoInBallo(GIOCO_RECENTE) : null; // in mezzo può esserci stata una domanda
      if (!gioco) return null;
      const dice = (detto) => { mostra({ tipo: 'testo', da: 'gold', testo: detto }); return { da: 'gold', motivo: 'fatta' }; };
      if (!gioco.fatto) return dice(`L’ultimo cambio non è stato fatto: ${gioco.titolo} è già com’era.`);
      const tornato = gioco.passo.startsWith(TOLTO) || undefined; // se non lo dice la conversazione, lo sa chi tiene i giochi
      const esito = await giochi.annulla({ nome: gioco.nome, tornato, segnale, avviso: (p) => mostra({ tipo: 'lavoro', da: 'gold', testo: p.testo }) });
      if (esito.codice === 'annullato') return { da: 'gold', motivo: 'fermata', avviso: esito.testo };
      if (!esito.ok) return dice(esito.manca ? nonCe(gioco.titolo) : esito.testo);
      const rimesso = esito.rimesso ?? Boolean(tornato); // le versioni sono due e si scambiano: annullare un «annulla» rimette il cambio
      mostra({ tipo: 'strumento', da: 'gold', chiamata: 'subito', nome: 'modifica_gioco', argomenti: { nome: gioco.nome, richiesta: testo }, stato: 'fatto', testo: `${rimesso ? RIMESSO : TOLTO}: ${esito.titolo}.\n[gioco:${gioco.nome}]` });
      return dice(rimesso ? `Fatto: ho rimesso l’ultimo cambio di ${esito.titolo}. Per toglierlo scrivi ancora «annulla».` : `Fatto: è tornata la versione di prima di ${esito.titolo}. Se cambi idea, scrivi ancora «annulla» e rimetto il cambio.`);
    }

    /** Con l'AI del telefono un gioco chiesto in modo chiaro si crea, o si cambia se è appena stato fatto, subito: farle prima capire la frase costerebbe solo tempo. */
    async function giocoSubito() {
      if (modo !== 'telefono' || !giochi) return null;
      const nuovo = chiedeGioco(testo);
      const appena = nuovo ? null : giocoInBallo();
      // il gioco si legge solo se la frase sembra un cambio: serve per capire se parla davvero di ciò che c'è dentro
      const scelte = appena && chiedeCambio(testo) ? await conStop(nativo.chiama('giochi.leggi', { nome: appena.nome }), segnale).then((g) => g?.scheda?.scelte, () => null) : null;
      const richiesta = appena ? chiedeCambio(testo, scelte) : null;
      if (!nuovo && !richiesta) return null;
      const [nome, argomenti] = nuovo ? ['crea_gioco', { idea: nuovo.idea }] : ['modifica_gioco', { nome: appena.nome, richiesta }];
      const passo = (stato, detto) => mostra({ tipo: 'strumento', da: 'gold', chiamata: 'subito', nome, argomenti, stato, testo: detto });
      passo('in_corso', '');
      // anche qui sono parole del proprietario, non di un'AI: niente da confermare
      const reso = await creaStrumenti({ nativo, memoria, giochi: nuovoFreno(), lavoro: base.id, segnale, avvisa })({ id: 'subito', nome, argomenti });
      const esito = reso.manca ? { ...reso, testo: nonCe(appena.titolo) } : reso;
      passo(esito.ok ? 'fatto' : 'errore', esito.ok ? esito.testo : '');   // il motivo si legge sotto, una volta sola
      if (esito.codice === 'annullato') return { da: 'gold', motivo: 'fermata', avviso: esito.testo };
      mostra({ tipo: 'testo', da: 'gold', testo: fraseGioco(esito, { primo: primoGioco(), manca: nuovo?.manca }) });
      for (const detto of esito.avvisi ?? []) mostra({ tipo: 'avviso', da: 'gold', testo: detto });
      return { da: 'gold', motivo: 'fatta' };
    }

    async function domande(chi, telefono) {
      const nuovi = nonVisti(base, chi);
      const ricordi = base.fili[chi].filo === null && memoria ? await conStop(memoria.testoPerDomanda(), segnale) : '';
      // con tanti ricordi si aggiungono, a ogni domanda, solo quelli che c'entrano
      const blocco = memoria?.perQuesta ? await conStop(memoria.perQuesta({ domanda: testo, filo: base.fili[chi].filo }), segnale) : ricordi;
      const detto = blocco ? `${blocco}\n\n${testo}` : testo;
      return nuovi.with(-1, { ...nuovi.at(-1), testo: detto, telefono: { ...statoBreve(telefono, adesso()), ...(chi === 'telefono' ? giocoDaPoco() : {}) } });
    }

    const scelte = (chi) => Object.fromEntries(Object.entries({
      modello: opzioni.modelli?.[chi], impegno: opzioni.impegno, web: opzioni.web !== false, spesaMassima: opzioni.spesaMassima, passiMassimi: opzioni.passiMassimi,
    }).filter(([, v]) => v !== undefined && v !== null));

    async function segna(spese) {
      for (const voce of spese.filter((s) => s.servizio !== 'telefono' && s.usd !== 0)) {
        try {
          await spesa?.aggiungi(voce);
        } catch (e) {
          avvisa(`Spesa non segnata: ${e.message}`);
        }
      }
    }

    async function rispondeUna(telefono) {
      const r = await chiedi(fornitori[modo], {
        filo: base.fili[modo].filo, nuovi: await domande(modo, telefono), opzioni: scelte(modo), usa: creaUsa(), segnale,
        salva: (filo) => conserva(modo, filo), su: (e) => mostra({ ...e, da: modo }),
      }, avvisa);
      return { ...r, autore: modo, spese: [comeSpesa(modo, r)], fili: { [modo]: r } };
    }

    const rispondonoInsieme = async (telefono, mancano) => fondi({
      fornitori, mancano, fili: { claude: base.fili.claude.filo, chatgpt: base.fili.chatgpt.filo }, usa: creaUsa(), segnale, avvisa, su: mostra,
      nuovi: { claude: await domande('claude', telefono), chatgpt: await domande('chatgpt', telefono) }, opzioni: scelte, salva: conserva,
      ...(opzioni.spesaMassima ? { spesaMassima: opzioni.spesaMassima } : {}),
    });

    async function risponde() {
      if (testo !== scritto) {
        mostra({ tipo: 'testo', da: 'gold', testo: CHIAVE_IN_CHAT });
        return { da: 'gold', motivo: 'fatta' };
      }
      const telefono = await leggi({}, 'telefono.stato', segnale);
      const subito = await scorciatoia(telefono) ?? await senzaPromemoria() ?? await ritorno() ?? await giocoSubito();
      if (subito) return subito;
      const { avviso, mancano } = await controlla(modo, telefono, segnale);
      if (avviso) return { motivo: 'guasto', avviso };
      const limite = await oltreLimite(base, modo, opzioni);
      if (limite) return limite;
      const r = await (modo === 'fusione' ? rispondonoInsieme(telefono, mancano) : rispondeUna(telefono));
      cauto ||= r.web === true;
      for (const [chi, { filo, visto }] of Object.entries(r.fili)) if (visto) fili.set(chi, filo);
      // il testo arriva con gli eventi; se un fornitore non ne ha mandati, non si perde
      if (r.testo?.trim() && !viva.parti.some((p) => p.tipo === 'testo')) mostra({ tipo: 'testo', da: modo, testo: r.testo });
      await segna(r.spese);
      return r;
    }

    // ---- fine ----

    async function concludi(fine) {
      const { autore, motivo, avviso, limite } = fine;
      const voce = daConservare(viva, adesso(), { motivo, avviso, limite, azione: fine.azione, ...(fine.da ? { da: fine.da } : { da: modo }),
        ...(fine.modello ? { modello: fine.modello } : {}), ...(fine.usd !== undefined ? { usd: costoIntero(fine.usd) } : {}), ...(fine.bozze?.length ? { bozze: fine.bozze } : {}) });
      const c = conFili(aggiungi(base, voce));
      finita = autore && fili.has(autore) ? segnaVisti(c, autore) : c; // chi ha scritto la risposta la conosce già
      try {
        return await salvataggio.subito();
      } catch (e) {
        avvisa(`Conversazione non salvata: ${e.message}`);
        const ultima = finita.scena.at(-1);
        return { ...finita, scena: finita.scena.with(-1, { ...ultima, avviso: [ultima.avviso, NON_SALVATA].filter(Boolean).join(' ') }) };
      }
    }

    return async function corri() {
      salvataggio.ogniTanto(); // la domanda è al sicuro prima ancora che qualcuno risponda
      let fine;
      try {
        fine = await risponde();
      } catch (e) {
        if (!segnale?.aborted) avvisa(`Guasto imprevisto nella regia: ${e?.stack ?? e}`);
        fine = segnale?.aborted ? { motivo: 'fermata', avviso: AVVISI.fermata } : { motivo: 'guasto', avviso: AVVISI.interno };
      }
      return concludi(fine);
    };
  }

  return Object.freeze({
    /** Non lancia per colpa di un'AI: i guasti diventano una voce con un avviso. Lancia solo se la conversazione è occupata o non valida. */
    async manda(conversazione, testo, { segnale, su = () => {}, opzioni = {} } = {}) {
      const { id } = conversazione;
      if (occupate.has(id)) throw errore('occupata', 'Sto già rispondendo in questa conversazione. Aspetta che finisca, oppure premi Ferma.');
      occupate.add(id);
      try {
        return await creaTurno(conversazione, String(testo), { segnale, su, opzioni })();
      } finally {
        occupate.delete(id);
      }
    },
  });
}
