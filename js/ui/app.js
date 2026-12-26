// La regia dello schermo: quale vista si vede, a chi va ciò che si scrive, che cosa mostra il pannello.

import { senzaChiavi } from '../agente/memoria.js';
import { creaBenvenuto } from './benvenuto.js';
import { creaConsole } from './console.js';
import { el } from './dom.js';
import { creaAvviso, creaFogli } from './foglio.js';
import { collegaGiochi } from './gestione-giochi.js';
import { collegaOpzioni } from './gestione-opzioni.js';
import { messaggioDi } from './guasti.js';
import { creaPannello } from './pannello.js';
import { creaParla } from './parla.js';
import { annuncioDi } from './parti.js';
import { leggiPreferenze } from './preferenze.js';
import { creaVistaProgrammi } from './programmi.js';
import { creaProva } from './prova.js';
import { creaScrivi } from './scrivi.js';
import { creaSessione, daRiprendere } from './sessione.js';
import { creaStorie } from './storia.js';
import { frenaTocchi } from './tocchi.js';

const VOCI = [['parla', 'Parla'], ['giochi', 'Giochi'], ['opzioni', 'Opzioni']];
const RIGA = { parla: 'parla', python: 'python', giochi: 'giochi', app: 'app', opzioni: null };
const PENSA = new Set(['strumento', 'lavoro', 'pensiero']);
const MINUTO = 60_000;
const ASPETTA = 'Aspetta che finisca la risposta, oppure premi Ferma.';
const CHIAVE_QUI = 'Questa sembra una chiave segreta: non la mando a nessuno e non la salvo. Va messa in Opzioni, con «Metti la chiave».';
const NON_LETTO = 'Non riesco a leggere lo stato del telefono: le chiavi salvate potrebbero non vedersi. Prova a riaprire GOLD.';

const unaVolta = (lavoro) => {
  let fatto = false;
  return () => {
    if (fatto) return;
    fatto = true;
    lavoro();
  };
};

/** vesti(pannello): chi disegna dietro alle schermate segue il pannello senza che la regia lo conosca. */
export function creaApp({ nativo, caratteri, creaGold, vesti = (p) => p }) {
  const id = (n) => document.getElementById(n);
  const radice = id('viste');
  const avvisa = creaAvviso(radice);
  const pannello = vesti(creaPannello({ tela: id('led'), annuncio: id('annuncio'), ora: id('ora'), caratteri }));
  const fogli = creaFogli(radice, { cambiato: () => { if (riga) aggiorna(); }, fuori: () => [riga?.nodo, id('voci')].filter(Boolean) });
  const guasto = (errore) => {
    console.error(errore);
    avvisa(messaggioDi(errore));
  };
  const prova = async (lavoro) => {
    try {
      return await lavoro();
    } catch (errore) {
      guasto(errore);
      return undefined;
    }
  };

  let vista = 'parla';
  let tastiera = false;
  let chiedeChiave = false;
  let info = { versione: '', modello: '', android: '', chiavi: {}, telefono: {} };
  let preferenze; let gold; let sessione; let parla; let console_; let giochi; let programmi; let opzioni; let riga;

  // ---- azioni comuni ----

  const turno = (id_, attivo) => nativo.chiama('turno', { id: id_, attivo }).catch(guasto);
  const nuoveChiavi = (chiavi) => {
    info = { ...info, chiavi };
    sessione.scegli(sessione.stato().modo); // chi guarda la conversazione rifà il benvenuto e i tasti sotto la risposta
  };

  const contesto = {
    nativo, caratteri, fogli, avvisa, prova, guasto, pannello,
    nuovoId: () => crypto.randomUUID(),
    info: () => info,
    preferenze: () => preferenze,
    gold: () => gold,
    ai: () => (preferenze.ora().chi === 'python' ? preferenze.ora().ai : preferenze.ora().chi),
    vai,
    aggiorna,
    /** Il proprietario ha davanti questa schermata e non sta scrivendo: si può aprirgli un foglio senza disturbare. */
    guarda: (nome) => vista === nome && !tastiera && !fogli.aperti(),
    /** Il pannello torna a ciò che succede davvero: un'altra AI può essere ancora al lavoro. */
    riposa() {
      if (sessione.occupata()) return;
      if (giochi.occupata()) pannello.pensa(giochi.chi());
      else pannello.riposo();
    },
    /** Rende true solo se è finito davvero negli appunti. */
    async copia(testo) {
      try {
        await nativo.chiama('appunti.copia', { testo });
        return true;
      } catch (errore) {
        guasto(errore);
        return false;
      }
    },
    /** Rende true solo se è stata salvata una chiave nuova. */
    async mettiChiave(servizio) {
      if (chiedeChiave) return false; // la finestra è già aperta
      chiedeChiave = true;
      const prima = info.chiavi[servizio]?.fine;
      const chiavi = await prova(() => nativo.chiama('chiavi.inserisci', { servizio }));
      chiedeChiave = false;
      if (!chiavi) return false;
      const nuova = Boolean(chiavi[servizio]?.presente) && chiavi[servizio].fine !== prima;
      if (nuova) avvisa(`Chiave salvata: ora puoi parlare con ${servizio === 'claude' ? 'Claude' : 'ChatGPT'}.`);
      nuoveChiavi(chiavi);
      return nuova;
    },
    async togliChiave(servizio) {
      const chiavi = await prova(() => nativo.chiama('chiavi.togli', { servizio }));
      if (chiavi) nuoveChiavi(chiavi);
    },
  };

  const { benvenuto, rimedi } = creaBenvenuto({ apriOpzioni: () => vai('opzioni'), info: () => info, mettiChiave: contesto.mettiChiave, invia: (testo) => invia(testo) });

  const azioni = {
    copia: contesto.copia,
    esegui: creaProva(contesto),
    rimedi,
    gioca: (nome) => prova(() => nativo.chiama('giochi.gioca', { nome, esempio: false })),
    sito: (url) => prova(async () => {
      const esito = await nativo.chiama('strumento.usa', { chiamata: `sito.${contesto.nuovoId()}`, nome: 'apri_sito', argomenti: JSON.stringify({ indirizzo: url }), lavoro: 'pagina', cauto: false });
      if (!esito.ok && esito.codice !== 'rifiutato') avvisa(esito.testo);
    }),
    invia: (testo) => invia(testo),
    crea: (idea) => giochi.crea(idea),
    nuova: () => prova(() => sessione.nuova()),
    storia: () => storie(),
  };

  // ---- conversazioni ----

  let storie = () => {};
  const conversazioneAperta = () => {
    vai('parla');
    const { modo } = sessione.stato();
    if (modo !== preferenze.ora().chi) scegli(modo);
    parla.inCima();
  };

  const segnaUltima = ({ conversazione, viva }) => {
    const ultima = viva || conversazione.scena.length ? { id: conversazione.id, quando: Date.now() } : null;
    preferenze.cambia({ ultima }).catch((errore) => console.warn('ultima conversazione non segnata', errore));
  };

  /** Se Safari ha chiuso la pagina poco fa si riparte da dove si era, con l'AI che era scelta. */
  async function riprendi(accesoDa) {
    const ultima = daRiprendere(preferenze.ora().ultima, Date.now(), accesoDa);
    if (!ultima) return;
    try {
      await sessione.apri(ultima);
      sessione.scegli(preferenze.ora().ai);
    } catch (errore) {
      console.warn('ultima conversazione non ripresa', errore);
    }
  }

  const haScritto = ({ voce }) => voce.parti.some((p) => p.tipo === 'testo') || voce.bozze.some((b) => b.testo);

  function suSessione(stato, evento) {
    try {
      parla.mostra(stato, evento);
    } catch (errore) {
      guasto(errore); // il resto va fatto comunque: altrimenti il telefono crede che si stia ancora lavorando
    }
    const { viva } = stato;
    if (['inviata', 'finita', 'cambiata'].includes(evento.tipo)) segnaUltima(stato);
    if (evento.tipo === 'inviata') {
      pannello.pensa(viva.modo);
      turno('conversazione', true);
      pannello.giro?.();
    } else if (evento.tipo === 'testo') pannello.parla(viva.modo, evento.testo.length);
    else if (PENSA.has(evento.tipo)) {
      // nella Fusione due AI lavorano insieme: mentre una scrive, l'altra che pensa non deve spegnere la voce
      if (viva.modo !== 'fusione' || !haScritto(viva)) pannello.pensa(viva.modo);
    } else if (evento.tipo === 'finita') {
      turno('conversazione', false);
      contesto.riposa();
      pannello.annuncia(annuncioDi(stato.conversazione.scena.at(-1)));
      if (vista === 'giochi') rileggi(); // può aver creato un gioco, e lo si sta aspettando lì
    }
    aggiorna();
  }

  function invia(testo) {
    if (!testo.trim()) return false;
    if (sessione.occupata()) {
      avvisa(ASPETTA);
      return false;
    }
    nativo.chiama('tocco').catch(guasto);
    if (preferenze.ora().chi === 'python') scegli(preferenze.ora().ai);
    vai('parla');
    sessione.invia(testo).catch((errore) => {
      guasto(errore);
      riga.rendi('parla', testo); // non è partita: non va riscritta da capo
    });
    return true;
  }

  /** L'AI del telefono si accende mentre il proprietario sta ancora scrivendo. */
  function scalda() {
    const chi = vista === 'parla' ? preferenze.ora().chi : vista === 'giochi' ? contesto.ai() : null;
    if (chi === 'telefono') gold.telefono.scalda();
  }

  function scegli(chi) {
    const daPython = preferenze.ora().chi === 'python';
    prova(() => preferenze.cambia(chi === 'python' ? { chi } : { chi, ai: chi }));
    if (chi !== 'python') sessione.scegli(chi);
    aggiorna();
    scalda();
    if (chi === 'python') console_.inFondo();
    else if (daPython) parla.inCima(); // altrimenti si resta dove si stava leggendo
  }

  // ---- viste ----

  const suPython = () => vista === 'parla' && preferenze.ora().chi === 'python';
  const lavora = () => (suPython() ? console_.stato().lavora : vista === 'parla' ? sessione.occupata() : vista === 'giochi' && giochi.occupata());

  function aggiorna() {
    const { chi } = preferenze.ora();
    const { conversazione, viva } = sessione.stato();
    const mostrata = suPython() ? 'python' : vista;
    document.body.dataset.vista = mostrata;
    id('titolo').textContent = { giochi: 'Giochi', opzioni: 'Opzioni' }[vista] ?? '';
    pannello.sezione?.(vista);
    for (const nodo of radice.querySelectorAll(':scope > .vista')) nodo.hidden = nodo.dataset.nome !== mostrata;
    for (const b of id('voci').children) {
      const scelta = b.dataset.nome === vista;
      b.classList.toggle('scelta', scelta);
      if (scelta) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    const foglio = fogli.riga();
    riga.scena(foglio === undefined ? RIGA[mostrata] : foglio?.scena ?? null, foglio?.quale);
    riga.aiuto(foglio === undefined && suPython() ? console_.aiuto() : null);
    riga.chi(vista === 'parla' ? chi : contesto.ai());
    riga.occupata(foglio === undefined && lavora());
    pannello.basso(tastiera || vista !== 'parla' || chi === 'python' || Boolean(viva) || conversazione.scena.length > 0);
  }

  const rileggi = () => prova(async () => ({ giochi: giochi.aggiorna, app: programmi.aggiorna, opzioni: opzioni.aggiorna })[vista]?.());

  function vai(nome) {
    fogli.chiudiTutti();
    vista = nome;
    aggiorna();
    rileggi();
  }

  const suInvio = (testo) => {
    const foglio = fogli.riga();
    const resta = !foglio && (suPython() || vista === 'app'); // non esce dal telefono e non va a nessuna AI
    if (!resta && senzaChiavi(testo) !== testo) {
      avvisa(CHIAVE_QUI);
      return false;
    }
    if (foglio) return foglio.invia(testo);
    if (suPython()) {
      console_.scrivi(testo);
      return true;
    }
    if (vista === 'giochi') return giochi.crea(testo);
    if (vista === 'app') {
      const prima = programmi.prima();
      if (prima) prova(() => nativo.chiama('programmi.apri', { pacchetto: prima.pacchetto }));
      return Boolean(prima);
    }
    return invia(testo);
  };

  /** Mandata una richiesta si guarda la risposta: la tastiera si toglie di mezzo. In Python resta, si scrive una riga dopo l'altra. */
  const suInvioTuttoSchermo = (testo) => {
    const python = !fogli.riga() && suPython();
    const presa = suInvio(testo);
    if (presa !== false && !python) riga.lascia();
    return presa;
  };

  function costruisci() {
    riga = creaScrivi({
      invia: suInvioTuttoSchermo,
      ferma: () => (suPython() ? console_.ferma() : vista === 'giochi' ? giochi.ferma() : sessione.ferma()),
      scegli,
      entra: scalda,
      cambia: (testo) => { if (vista === 'app' && !fogli.aperti()) programmi.filtra(testo); },
    });
    parla = creaParla({ azioni, benvenuto });
    console_ = creaConsole({ nativo, versione: info.python ?? '3', azioni: {
      occupata: () => { if (riga && preferenze) aggiorna(); },
      spiega: (errore) => invia(`Ho questo errore in Python: spiegami in parole semplici che cosa vuol dire e come lo correggo.\n\n${errore}`),
    } });
    programmi = creaVistaProgrammi({
      elenco: () => nativo.chiama('programmi.elenco'),
      apri: (app) => prova(() => nativo.chiama('programmi.apri', { pacchetto: app.pacchetto })),
      scheda: (app) => prova(() => nativo.chiama('programmi.scheda', { pacchetto: app.pacchetto })),
    });
    giochi = collegaGiochi(contesto);
    opzioni = collegaOpzioni(contesto);
    storie = creaStorie({ fogli, prova, archivio: gold.conversazioni, sessione, aperta: conversazioneAperta });
    const viste = { parla: parla.nodo, python: console_.nodo, giochi: giochi.nodo, app: programmi.nodo, opzioni: opzioni.nodo };
    radice.prepend(...Object.entries(viste).map(([nome, nodo]) => el('section.vista', { hidden: true, dati: { nome } }, nodo)));
    radice.after(riga.nodo);
    id('voci').append(...VOCI.map(([nome, testo]) => el('button', { type: 'button', dati: { nome }, su: { click: () => vai(nome) } }, testo)));
  }

  // ---- telefono ----

  const statoTelefono = async () => {
    try {
      const telefono = await nativo.chiama('telefono.stato');
      info = { ...info, telefono };
      pannello.batteria(telefono);
    } catch (errore) {
      console.warn('stato del telefono non letto', errore);
    }
  };

  function ascolta() {
    let battito = null;
    const visibile = (si) => {
      pannello.visibile(si);
      clearInterval(battito);
      battito = si ? setInterval(statoTelefono, MINUTO) : null;
      if (!si) return;
      statoTelefono();
      scalda();
      rileggi(); // mentre non si guardava può essere cambiato: un record, un'app nuova, l'AI accesa
    };
    nativo.su('visibile', (e) => visibile(e.visibile));
    nativo.su('margini', (e) => {
      if (e.tastiera === tastiera) return;
      tastiera = e.tastiera;
      document.body.classList.toggle('tastiera', tastiera);
      aggiorna();
      if (suPython()) console_.inFondo();
    });
    nativo.su('ferma', () => {
      sessione.ferma();
      giochi.ferma();
    });
    nativo.su('ai', ({ ce }) => { info = { ...info, ai: ce }; sessione.scegli(sessione.stato().modo); });
    nativo.su('casa', () => {
      riga.lascia();
      vai('parla');
    });
    nativo.su('indietro', () => {
      if (!fogli.chiudi() && vista !== 'parla') vai('parla');
    });
    visibile(true);
  }

  return Object.freeze({
    async parti() {
      const inizio = nativo.chiama('avvio').catch((errore) => {
        console.error(errore);
        return null;
      });
      preferenze = await leggiPreferenze({ nativo, avvisa: (t) => console.warn(t) });
      const letto = await inizio;
      if (letto) info = letto;
      gold = creaGold({ nativo, preferenze, nuovoId: contesto.nuovoId, adesso: () => Date.now() });
      sessione = creaSessione({
        agente: gold.agente, archivio: gold.conversazioni, modo: preferenze.ora().ai, su: suSessione,
        opzioni: () => ({ modelli: preferenze.ora().modelli, web: preferenze.ora().web }),
      });
      costruisci();
      frenaTocchi();
      await riprendi(letto?.acceso_da);
      pannello.segui?.(gold.memoria, avvisa);
      parla.mostra(sessione.stato(), { tipo: 'cambiata' });
      aggiorna();
      ascolta();
      if (!letto) avvisa(NON_LETTO);
      // con lo schermo spento i fotogrammi non arrivano: Android deve sapere lo stesso che la schermata è partita
      const pronta = unaVolta(() => prova(() => nativo.chiama('pronta')));
      requestAnimationFrame(() => requestAnimationFrame(pronta));
      setTimeout(pronta, 1000);
      setTimeout(contesto.riposa, 2600);
    },
  });
}
