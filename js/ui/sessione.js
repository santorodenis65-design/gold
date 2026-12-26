// La conversazione in corso, senza niente di grafico: chi la guarda riceve lo stato a ogni cambiamento.

import { applica } from './parti.js';

const RIPRENDE = 30 * 60_000;

/**
 * L'id della conversazione da ritrovare sullo schermo: Android può chiudere la pagina mentre si guarda un'altra app.
 * null se è passato troppo tempo o se intanto il telefono è stato riacceso. `ultima`: { id, quando } o null; accesoDa in ms.
 */
export function daRiprendere(ultima, adesso, accesoDa = Infinity) {
  if (typeof ultima?.id !== 'string' || typeof ultima.quando !== 'number') return null;
  const passato = adesso - ultima.quando;
  return passato >= 0 && passato < Math.min(RIPRENDE, accesoDa) ? ultima.id : null;
}

const vuota = (da) => ({ tipo: 'risposta', da, modello: '', parti: [], motivo: null, avviso: null, usd: 0, bozze: [] });

function conBozza(voce, evento) {
  const i = voce.bozze.findIndex((b) => b.da === evento.da);
  const bozza = i < 0 ? { da: evento.da, modello: '', testo: '', stato: 'scrive', parti: [] } : voce.bozze[i];
  const parti = applica(bozza.parti, evento);
  const nuova = {
    ...bozza, parti, modello: evento.tipo === 'inizio' ? evento.modello : bozza.modello,
    testo: parti.filter((p) => p.tipo === 'testo').map((p) => p.testo).join('\n\n'),
    stato: evento.tipo === 'fine' ? (evento.motivo === 'guasto' ? 'guasta' : 'pronta') : bozza.stato,
  };
  return { ...voce, bozze: i < 0 ? [...voce.bozze, nuova] : voce.bozze.with(i, nuova) };
}

/** La voce che si vede mentre arriva la risposta, dopo un evento dell'agente. */
export function dopoEvento(voce, evento, modo) {
  const da = evento.da ?? voce.da;
  if (modo === 'fusione' && (da === 'claude' || da === 'chatgpt')) return conBozza(voce, { ...evento, da });
  switch (evento.tipo) {
    case 'inizio': return { ...voce, da, modello: evento.modello ?? voce.modello };
    case 'lavoro': return { ...voce, lavoro: evento.testo };
    case 'uso': return { ...voce, usd: evento.usd ?? voce.usd };
    default: return { ...voce, da, lavoro: null, parti: applica(voce.parti, evento) };
  }
}

/**
 * agente: { manda(conversazione, testo, {segnale, su, opzioni}) → Promise<conversazione> }
 * archivio: { nuova(modo), leggi(id), elenca(), elimina(id) }
 * su(stato, evento): chiamata a ogni cambiamento. stato = { conversazione, viva:{domanda, voce, modo}|null, modo }.
 * `modo` è l'AI scelta per la prossima domanda, `viva.modo` quella che sta rispondendo. "finita" porta `errore` se la domanda non è stata presa.
 */
export function creaSessione({ agente, archivio, modo: modoIniziale, opzioni = () => ({}), su }) {
  let modo = modoIniziale;
  let conversazione = archivio.nuova(modo);
  let viva = null;
  let fermo = null;

  const stato = () => ({ conversazione, viva, modo });
  const avvisa = (evento) => su(stato(), evento);

  const libera = () => {
    if (fermo) throw new Error('Aspetta che finisca la risposta, oppure premi Ferma.');
  };

  return Object.freeze({
    stato,
    occupata: () => fermo !== null,
    scegli(nuovo) {
      modo = nuovo;
      avvisa({ tipo: 'modo' });
    },
    nuova() {
      libera();
      conversazione = archivio.nuova(modo);
      avvisa({ tipo: 'cambiata' });
    },
    async apri(id) {
      libera();
      const trovata = await archivio.leggi(id);
      if (!trovata) throw new Error('Questa conversazione non c’è più.');
      libera(); // mentre si leggeva può essere partita una domanda
      conversazione = trovata;
      modo = conversazione.modo;
      avvisa({ tipo: 'cambiata' });
    },
    async invia(testo) {
      const detto = testo.trim();
      if (!detto || fermo) return false;
      const mio = new AbortController();
      const suo = modo; // mentre risponde si può già scegliere un'altra AI per la domanda dopo
      let errore = null;
      fermo = mio;
      viva = { domanda: detto, modo: suo, voce: vuota(suo) };
      try {
        avvisa({ tipo: 'inviata' });
        conversazione = await agente.manda({ ...conversazione, modo: suo }, detto, {
          segnale: mio.signal,
          opzioni: opzioni(),
          su: (evento) => {
            if (fermo !== mio) return;
            viva = { ...viva, voce: dopoEvento(viva.voce, evento, suo) };
            avvisa(evento);
          },
        });
      } catch (e) {
        errore = e;
        throw e;
      } finally {
        fermo = null;
        viva = null;
        avvisa({ tipo: 'finita', errore });
      }
      return true;
    },
    ferma() {
      fermo?.abort();
    },
  });
}
