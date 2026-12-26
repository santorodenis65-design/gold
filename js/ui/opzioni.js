// Le opzioni: chiavi, modelli, AI dell’iPhone, spesa, memoria, registro, impostazioni di Android.

import { racconta } from '../scena/livelli.js';
import { quandoScritto } from '../agente/quando.js';
import { el, riempi, tasto } from './dom.js';
import { maiuscola, nomeModello, quando } from './nomi.js';
import { testoIntero } from './parti.js';
import { visibile } from './visibile.js';

const SERVIZI = [['claude', 'claude', 'Claude'], ['chatgpt', 'openai', 'ChatGPT']];
const STATI_MOTORE = { spento: 'Spenta', avvio: 'Si sta accendendo', pronto: 'Accesa', errore: 'Non è partita' };
const IN_VISTA = 12; // ricordi mostrati subito, dal più nuovo
const AZIONI = { python: 'Python', termux: 'Comando in Termux', root: 'Comando con root', torcia: 'Torcia', volume: 'Volume', luminosita: 'Luminosità', sveglia: 'Sveglia', timer: 'Timer', promemoria: 'Promemoria',
  apri_app: 'App aperta', apri_sito: 'Sito aperto', componi_numero: 'Numero composto', vibra: 'Vibrazione', chiave: 'Chiave' };

const riga = (nome, stato, ...comandi) => el('div.riga', {}, el('div.principale', {}, el('span', {}, nome), stato ? el('small', {}, stato) : null), ...comandi);
const gruppo = (titolo, ...righe) => el('section.gruppo', {}, el('h2.reparto', {}, titolo), ...righe);
/** Un tasto con poche parole; a voce dice anche di che cosa: «Togli la chiave di Claude». */
const comando = (testo, diChe, funzione) => tasto(testo, funzione, { 'aria-label': `${testo} ${diChe}` });
const interruttore = (nome, spiegazione, acceso, cambia) => {
  const tastino = el('button.interruttore', { type: 'button', role: 'switch', 'aria-checked': String(acceso), 'aria-label': nome, su: { click: () => {
    const nuovo = tastino.getAttribute('aria-checked') !== 'true';
    tastino.setAttribute('aria-checked', String(nuovo));
    cambia(nuovo);
  } } }, el('span'));
  return riga(nome, spiegazione, tastino);
};

export const gigabyte = (byte) => `${(byte / 1e9).toFixed(1).replace('.', ',')} GB`;

const ESITI = { rifiutato: 'hai detto di no', troppi_rifiuti: 'hai detto di no', annullato: 'fermato', non_disponibile: 'non disponibile', rete: 'mancava internet', dati_non_validi: 'richiesta sbagliata', interno: 'non riuscito' };
const valore = (v) => (v === true ? 'sì' : v === false ? 'no' : typeof v === 'string' ? v : JSON.stringify(v));

/** {"accesa":true} → "accesa: sì"; di un comando si vede il testo com'è. Ciò che non si capisce resta come è scritto. */
function comeSiLegge(tipo, testo, adesso) {
  try {
    const dati = JSON.parse(testo);
    if (tipo === 'promemoria' && Number.isFinite(dati?.quando)) return `${maiuscola(quandoScritto(dati.quando, adesso, dati.ogni))}: ${dati.testo}`;
    if (typeof dati === 'object' && dati) return testoIntero(tipo, dati) ?? Object.entries(dati).map(([nome, v]) => `${nome}: ${valore(v)}`).join('\n');
  } catch {
    // non è un elenco di dati, oppure il registro l'ha accorciato
  }
  return testo;
}

/** Il registro in parole: che cosa, quando, com'è andata. Il testo è intero: serve proprio a controllare. */
export function vocediRegistro({ t, tipo, testo, esito }, adesso) {
  return { nome: AZIONI[tipo] ?? tipo, quando: quando(t, adesso), testo: visibile(comeSiLegge(tipo, testo ?? '', adesso)), esito: ESITI[esito] ?? esito ?? '' };
}

/** In che stato è l'AI dell’iPhone. accensione: ciò che si sta leggendo mentre si accende, altrimenti null. */
export function statoMotore({ motore, accensione = null }) {
  const { stato, messaggio, scheda_grafica: grafica } = motore.motore ?? {};
  const acceso = accensione !== null || stato === 'pronto' || stato === 'avvio';
  if (accensione !== null) return { acceso, testo: accensione };
  if (motore.errore) return { acceso: null, testo: motore.errore };
  if (stato === 'errore' && messaggio) return { acceso, testo: `${STATI_MOTORE.errore}. ${messaggio}` };
  if (stato === 'pronto' && messaggio) return { acceso, testo: `${STATI_MOTORE.pronto}. ${messaggio}` };
  return { acceso, testo: `${STATI_MOTORE[stato] ?? STATI_MOTORE.spento}${grafica && acceso ? ', con la scheda grafica' : ''}` };
}

/**
 * dati(): Promise<{ chiavi|null, motore, accensione, preferenze, predefiniti:{claude, chatgpt}, spesa:{testo, limite}, promemoria:[{id, quando, ogni, testo}]|null, fatti:[{id, testo}]|null, versione }>
 * azioni: { metti(servizio), togli(servizio, nome), modello(chi), accendi(), spegni(), modelloTelefono(), web(si), limite(), togliPromemoria(p), dimentica(fatto), registro(), impostazioni(pagina), rileggi() }
 */
export function creaVistaOpzioni({ dati, azioni }) {
  const nodo = el('div.scorre.opzioni');
  let ultimi = null;
  let giro = 0;

  const chiaviDi = (d) => gruppo('Claude e ChatGPT', ...SERVIZI.flatMap(([chi, servizio, nome]) => {
    const chiave = d.chiavi?.[servizio];
    const metti = () => azioni.metti(servizio);
    if (!chiave?.presente) return [riga(nome, d.chiavi ? 'Manca la chiave' : 'Non riesco a leggere le chiavi', comando('Metti la chiave', `di ${nome}`, metti))];
    const scelto = d.preferenze.modelli[chi];
    return [
      riga(nome, `Chiave salvata, finisce con ${chiave.fine}`, comando('Cambia', `la chiave di ${nome}`, metti), comando('Togli', `la chiave di ${nome}`, () => azioni.togli(servizio, nome))),
      riga(`Modello di ${nome}`, scelto ? nomeModello(scelto) : `${nomeModello(d.predefiniti[chi])}, consigliato`, comando('Cambia', `il modello di ${nome}`, () => azioni.modello(chi))),
    ];
  }), interruttore('Cerca sul web', 'Claude e ChatGPT possono cercare notizie recenti', d.preferenze.web, azioni.web),
  riga('Spesa', d.spesa.testo, comando('Limite', 'di spesa al mese', azioni.limite)),
  el('p.quieto', {}, 'Ciò che scrivi a Claude arriva ad Anthropic, ciò che scrivi a ChatGPT arriva a OpenAI: di norma lo tengono fino a 30 giorni e non lo usano per addestrare le loro AI. L’AI dell’iPhone non manda fuori niente.'));

  const telefonoDi = (d) => {
    const { motore, preferenze } = d;
    const { acceso, testo } = statoMotore(d);
    const modelli = motore.modelli ?? [];
    const scelto = preferenze.modelli.telefono ?? motore.motore?.modello ?? modelli[0]?.nome;
    const file = modelli.find((m) => m.nome === scelto);
    const verbo = acceso === null ? comando('Riprova', 'a leggere l’AI dell’iPhone', azioni.rileggi) : acceso ? comando('Spegni', 'l’AI dell’iPhone', azioni.spegni) : comando('Accendi', 'l’AI dell’iPhone', azioni.accendi);
    const altri = modelli.some((m) => m.nome !== scelto);
    const daPrendere = (motore.scaricabili ?? []).map((m) => riga(nomeModello(m.nome), `${m.dice}. ${gigabyte(m.byte)}, da scaricare una volta sola`, d.accensione === null ? comando('Scarica', nomeModello(m.nome), () => azioni.scarica(m)) : null));
    if (!modelli.length && !motore.errore) return gruppo('AI dell’iPhone', el('p.quieto', {}, d.accensione ?? 'Gratis, funziona anche senza internet e non manda fuori niente. Meglio scaricarla con il Wi-Fi.'), d.accensione === null ? null : comando('Ferma', 'lo scaricamento', azioni.smetti), ...daPrendere);
    const daTogliere = modelli.map((m) => riga(`Elimina ${nomeModello(m.nome)}`, `Libera ${gigabyte(m.byte)}`, comando('Elimina', nomeModello(m.nome), () => azioni.elimina(m))));
    return gruppo('AI dell’iPhone', riga('Senza internet e senza costi', testo, verbo), ...daPrendere, ...daTogliere,
      scelto ? riga('Modello', `${nomeModello(scelto)}${file ? `, ${gigabyte(file.byte)}` : motore.errore ? '' : ', ma il file non c’è più'}`, altri ? comando('Cambia', 'il modello del telefono', azioni.modelloTelefono) : null) : null);
  };

  const promemoria = (tutti) => {
    if (!tutti) return [el('p.nota', {}, 'Non riesco a leggere i promemoria.')];
    if (!tutti.length) return [el('p.quieto', {}, 'Nessuno. Scrivigli per esempio: ricordami domani alle 9 di chiamare il dentista')];
    return tutti.map((p) => riga(visibile(p.testo), maiuscola(quandoScritto(p.quando, Date.now(), p.ogni)), tasto('Togli', () => azioni.togliPromemoria(p), { 'aria-label': `Togli il promemoria: ${visibile(p.testo)}` })));
  };

  const ricordi = (fatti) => {
    if (!fatti) return [el('p.nota', {}, 'Non riesco a leggere i ricordi.')];
    if (!fatti.length) return [el('p.quieto', {}, 'Ancora niente. Scrivigli per esempio: ricorda che mi chiamo…')];
    const righe = fatti.toReversed().map((f) => riga(visibile(f.testo), '', tasto('Dimentica', () => azioni.dimentica(f), { 'aria-label': `Dimentica: ${visibile(f.testo)}` })));
    const altri = righe.splice(IN_VISTA);
    return altri.length ? [...righe, el('details.altri', {}, el('summary', {}, altri.length === 1 ? 'Un altro ricordo' : `Altri ${altri.length} ricordi`), ...altri)] : righe;
  };

  const serpenteDi = (squame) => {
    if (!Number.isInteger(squame)) return [];
    const { titolo, sotto } = racconta(squame);
    return [gruppo('Il tuo serpente', riga(titolo, sotto))];
  };

  const disegna = (d) => {
    ultimi = d;
    const alto = nodo.scrollTop;
    riempi(nodo, telefonoDi(d), chiaviDi(d), gruppo('Promemoria', ...promemoria(d.promemoria)), gruppo('Che cosa ricorda di te', ...ricordi(d.fatti)), ...serpenteDi(d.squame),
      gruppo('Sicurezza', riga('Che cosa ha fatto GOLD', 'Ogni azione sul telefono, con il suo esito', comando('Apri', 'il registro', azioni.registro))),
      el('p.quieto.versione', {}, `GOLD ${d.versione}`));
    nodo.scrollTop = alto;
  };

  return Object.freeze({
    nodo,
    async aggiorna() {
      const mio = ++giro;
      if (!ultimi) riempi(nodo, el('p.vuoto', {}, 'Sto leggendo le opzioni…'));
      const d = await dati();
      if (mio === giro) disegna(d); // una lettura lenta non copre quella partita dopo
    },
    /** Cambia subito la riga dell'AI dell’iPhone, senza rileggere tutto. */
    accensione(testo) {
      if (ultimi) disegna({ ...ultimi, accensione: testo });
    },
  });
}

export function elencoRegistro(voci, adesso) {
  if (!voci.length) return el('p.vuoto', {}, 'Nessuna azione, per ora.');
  return el('div.lista', {}, voci.map((v) => vocediRegistro(v, adesso)).map((v) => el('div.registro', {},
    el('p', {}, v.nome, el('small', {}, `${v.quando}${v.esito ? `, ${v.esito}` : ''}`)), v.testo ? el('pre', { tabindex: 0 }, v.testo) : null)));
}

/** Un elenco da cui scegliere una cosa sola. voci: [{ id, nome, spiegazione }] */
export const elencoScelte = (voci, scelto, scegli) => el('div.lista', { role: 'radiogroup' }, voci.map((v) =>
  el('button.principale.scelta-riga', { type: 'button', role: 'radio', 'aria-checked': String(v.id === scelto), su: { click: () => scegli(v) } },
    el('span', {}, v.nome), v.spiegazione ? el('small', {}, v.spiegazione) : null)));
