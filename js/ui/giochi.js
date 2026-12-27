// Lo scaffale dei giochi: i tuoi, quelli già pronti, e quello che sta nascendo.

import { disegnaCopertina } from './copertina.js';
import { el, riempi, tasto } from './dom.js';

const punti = new Intl.NumberFormat('it-IT');

function copertina(gioco, pronta) {
  const tela = el('canvas', { 'aria-hidden': 'true' });
  disegnaCopertina(tela, { ...gioco, copertina: pronta(gioco) });
  return tela;
}

const scatola = (gioco, { apri, pronta }) => el('button.scatola', { type: 'button', su: { click: () => apri(gioco) } },
  copertina(gioco, pronta),
  el('span.nome', {}, gioco.titolo || gioco.nome),
  gioco.guasto ? el('small.pericolo', {}, 'Da riparare') : gioco.record > 0 ? el('small', {}, `Record ${punti.format(gioco.record)}`) : null);

const scaffale = (titolo, giochi, azioni) => (giochi.length
  ? [el('h2.reparto', {}, titolo), el('div.scaffale', {}, giochi.map((g) => scatola(g, azioni)))]
  : []);

/** I passi della creazione: quelli finiti restano, l'ultimo è in corso. */
export function dopoPasso(passi, { passo, testo }) {
  const finiti = passi.map((p) => ({ ...p, fatto: true }));
  const ultimo = finiti.at(-1);
  if (ultimo && passo !== undefined && ultimo.passo === passo) return [...finiti.slice(0, -1), { passo, testo, fatto: false }];
  return [...finiti, { passo, testo, fatto: false }];
}

const scheda = (gioco, azioni) => [
  el('div.scheda-gioco', {}, copertina(gioco, azioni.copertinaPronta), el('div', {},
    gioco.descrizione ? el('p', {}, gioco.descrizione) : null,
    gioco.comandi ? el('p.quieto', {}, gioco.comandi) : null,
    gioco.record > 0 ? el('p.quieto', {}, `Il tuo record: ${punti.format(gioco.record)}`) : null,
    tasto('Gioca', () => azioni.gioca(gioco), { classe: 'pieno' }))),
  gioco.guasto ? el('p.nota', {}, 'L’ultima volta questo gioco si è fermato per un errore.') : null,
  gioco.esempio ? null : el('div.azioni', {},
    gioco.guasto ? tasto('Fallo riparare all’AI', () => azioni.ripara(gioco)) : null,
    gioco.ha_versione_prima ? tasto('Torna alla versione di prima', () => azioni.ripristina(gioco)) : null,
    tasto('Elimina il gioco', () => azioni.elimina(gioco), { classe: 'voce.pericolo' })),
].filter(Boolean);

/**
 * azioni: { gioca(gioco), modifica(gioco, richiesta), ripara(gioco), ripristina(gioco), elimina(gioco), aggiorna(), fogli, copertinaPronta(gioco) → testo della copertina }
 */
export function creaVistaGiochi(azioni) {
  const detto = el('p.solo-voce', { role: 'status' }); // a voce si sente solo il passo nuovo, non tutto l'elenco ogni volta
  const nascita = el('div.nascita', { hidden: true });
  const elenco = el('div');
  const nodo = el('div.scorre', {}, detto, nascita, elenco);
  let aperta = null; // { gioco, foglio }: la scheda che si sta guardando

  const dettagli = (gioco) => {
    const foglio = azioni.fogli.apri(gioco.titolo || gioco.nome, scheda(gioco, azioni), {
      riga: gioco.esempio ? null : { scena: 'modifica', quale: gioco.nome, invia: (testo) => azioni.modifica(gioco, testo) },
      alChiudere: () => { aperta = null; },
    });
    aperta = { gioco, foglio };
  };

  /** Dopo una partita il record o il guasto sono cambiati: la scheda aperta non deve restare indietro. */
  const rinnova = (giochi) => {
    if (!aperta) return;
    const { gioco, foglio } = aperta;
    const nuovo = giochi.find((g) => g.nome === gioco.nome && Boolean(g.esempio) === Boolean(gioco.esempio));
    if (!nuovo) return;
    aperta = { gioco: nuovo, foglio };
    foglio.riempi(scheda(nuovo, azioni));
  };

  return Object.freeze({
    nodo,
    dettagli,
    /** guasto: perché uno dei due elenchi non si è letto, oppure null. */
    mostra({ miei, pronti: esempi, guasto = null }) {
      const altro = { apri: dettagli, pronta: azioni.copertinaPronta };
      const pronti = esempi.map((g) => ({ ...g, esempio: true }));
      riempi(elenco,
        guasto ? [el('p.nota', {}, `Non riesco a leggere tutti i giochi. ${guasto}`), tasto('Riprova', azioni.aggiorna)] : null,
        scaffale('I tuoi giochi', miei, altro),
        scaffale('Già pronti', pronti, altro),
        guasto || miei.length || pronti.length ? null : el('p.vuoto', {}, 'Nessun gioco, per ora. Descrivine uno qui sotto e GOLD lo crea.'));
      rinnova([...miei, ...pronti]);
    },
    /** { idea, passi } mentre nasce; con { errore, rifai, chiudi } se non è riuscito; null quando non c'è niente da dire. */
    nascita(stato) {
      nascita.hidden = !stato;
      detto.textContent = stato ? stato.errore ?? stato.passi.at(-1)?.testo ?? '' : '';
      if (!stato) return;
      const { idea, passi, errore, rifai, chiudi } = stato;
      riempi(nascita, el('p.idea-gioco', {}, idea),
        passi.map((p) => el(`p.passo-gioco${p.fatto ? '.fatto' : ''}`, {}, p.testo)),
        errore ? [el('p.nota', {}, errore), el('div.rimedi', {}, tasto('Riprova', rifai), tasto('Chiudi', chiudi))] : null);
      if (errore || !passi.length) nodo.scrollTop = 0; // agli altri passi no: intanto si può scorrere e giocare ad altro
    },
  });
}
