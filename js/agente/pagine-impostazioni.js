// Le pagine delle impostazioni di Android che GOLD sa aprire. Accendere il Wi-Fi al posto del proprietario Android non lo permette alle app: si apre il punto giusto.
import { semplice } from './frase-semplice.js';

/** nome della pagina per il telefono → [come si chiama nella risposta, come la chiama il proprietario] */
const PAGINE = Object.freeze({
  wifi: ['del Wi-Fi', /^(?:wi ?-?fi|wireless|(?:rete|connessione)(?: (?:wi ?-?fi|internet))?|internet)$/],
  bluetooth: ['del Bluetooth', /^(?:bluetooth|blutooth|blutut|bluethooth|bt)$/],
  aereo: ['della modalità aereo', /^(?:(?:modalita )?(?:aereo|aereoplano|offline))$/],
  dati: ['dei dati mobili', /^(?:(?:dati|rete|connessione)(?: (?:mobil[ei]|cellulare))|dati|roaming|sim|4g|5g)$/],
  hotspot: ['dell’hotspot', /^(?:hot ?spot|tethering|router)$/],
  posizione: ['della posizione', /^(?:posizione|gps|localizzazione|geolocalizzazione)$/],
  nfc: ['dell’NFC', /^nfc$/],
  suoni: ['dei suoni', /^(?:suoneri[ae]|suon[oi]|vibrazione|(?:modalita )?silenzios[oa]|silenzioso|notifiche sonore)$/],
  disturbare: ['di Non disturbare', /^(?:(?:modalita )?non disturbare)$/],
  sfondo: ['dello sfondo', /^(?:sfond[oi]|wallpaper|immagine di sfondo)$/],
  schermo: ['dello schermo', /^(?:(?:impostazioni )?schermo|display|tema scuro|risoluzione)$/],
  batteria: ['della batteria', /^(?:batteria|consumi)$/],
  risparmio: ['del risparmio energetico', /^(?:risparmio(?: (?:energetico|batteria|energia|della batteria))?)$/],
  app: ['delle app', /^(?:app|applicazioni|gestione app)$/],
  notifiche: ['delle notifiche', /^notifiche$/],
  spazio: ['dello spazio', /^(?:spazio|memoria|archiviazione|memoria interna)$/],
  sicurezza: ['della sicurezza', /^(?:sicurezza|blocco (?:dello )?schermo|impronta|impronte|pin|password|sblocco)$/],
  data: ['di data e ora', /^(?:data|ora|data e ora|fuso orario|orologio di sistema)$/],
  lingua: ['della lingua', /^lingu[ae]$/],
  tastiera: ['della tastiera', /^tastier[ae]$/],
  accessibilita: ['dell’accessibilità', /^accessibilita$/],
  info: ['delle informazioni sul telefono', /^(?:informazioni(?: (?:sul|del) telefono)?|info(?: telefono)?)$/],
  aggiornamenti: ['degli aggiornamenti', /^aggiornament[oi](?: (?:di )?sistema)?$/],
  tutte: ['delle impostazioni del telefono', /^(?:pagina |schermata )?(?:delle |le )?impostazioni(?: (?:generali|(?:del |di )?(?:telefono|cellulare|android|sistema)))?$/],
});

const ARTICOLO = /^(?:il |lo |la |l'|i |gli |le |del |dello |della |dell'|dei |degli |delle |al |alla )/;
const IMPOSTAZIONI = /^(?:pagina |schermata )?(?:delle |dell'|le )?(?:impostazion[ei]|opzion[ei]|menu)\s+|\s+(?:impostazioni|settings)$/;
const trova = (t) => Object.keys(PAGINE).find((k) => PAGINE[k][1].test(t)) ?? null;

export const comeSiChiama = (pagina) => PAGINE[pagina][0];

/** «Wi-Fi», «impostazioni del bluetooth» → il nome della pagina, oppure null */
export function paginaDi(nome) {
  const detto = semplice(String(nome)), t = detto.replace(IMPOSTAZIONI, '').trim();
  return trova(detto) ?? trova(t) ?? trova(t.replace(ARTICOLO, ''));
}

const VERBO = /^(?:(?:mi )?(?:attiva|attivare|attivami|accendi|accendere|accendimi|spegni|spegnere|disattiva|disattivare|abilita|abilitare|disabilita|disabilitare|apri|aprimi|aprire|metti|mettere|togli|togliere|cambia|cambiami|cambiare|imposta|impostare|regola|regolare|configura|configurare|vai|andare|portami)|(?:connett|colleg)\S*) (.+)$/;
/** «voglio cambiare lingua», «come faccio ad attivare il bluetooth?» */
const VUOLE = /^(?:(?:io )?(?:voglio|vorrei|devo|dovrei|fammi)|come (?:faccio|si fa|posso fare) ad?|come (?:posso|si puo)) /;
/** Delle impostazioni tutte insieme si dice anche così. */
const GUARDA = /^(?:modifica|modificare|vedi|vedere|controlla|controllare|sistema|sistemare|entra|entrare) /;
/** «cambia sfondo», «metti l'aereo», «togli i suoni» subito dopo un gioco parlano del gioco: lì bastano solo le parole che non si confondono. */
const NON_SI_CONFONDE = /wi ?-?fi|bluetooth|hot ?spot|modalita|dati mobili|rete (?:mobile|cellulare)|nfc|non disturbare|impostazion|risparmio energetico|aggiornament|telefono|suoneri/;
/** Hanno già un'azione vera, o vogliono dire altro: «spegni lo schermo», «metti la batteria». */
const SOLO_APRENDO = new Set(['schermo', 'batteria', 'app', 'spazio', 'data', 'sicurezza', 'info', 'notifiche', 'suoni']);
const SUONERIA = /suoneri|silenzios|vibrazione/;

/** Una richiesta intera, come «attiva il wifi» → il nome della pagina, oppure null. t: già semplice. gioco: si sta parlando di un gioco appena fatto. */
export function paginaChiesta(t, gioco = false) {
  const fare = t.replace(VUOLE, ''), vuole = fare !== t, m = VERBO.exec(fare) ?? VERBO.exec(fare.replace(GUARDA, 'apri '));
  if (!m || (gioco && !NON_SI_CONFONDE.test(t))) return null;
  const pagina = paginaDi(m[1].replace(/^(?:al|alla|alle|nelle|nel|in|a|su|sul) /, ''));
  if (pagina === 'tutte') return gioco && !/telefono|cellulare|android|sistema/.test(t) ? null : pagina;
  const chiare = /impostazion/.test(t); // senza la parola, «devo cambiare la batteria» può voler dire quella vera
  if (GUARDA.test(fare) && !chiare) return null;
  const apre = chiare || (!vuole && /^(?:mi )?(?:apri|vai|portami|cambia|imposta|regola|configura)/.test(t));
  return pagina && SOLO_APRENDO.has(pagina) && !apre && !(pagina === 'suoni' && SUONERIA.test(t)) ? null : pagina;
}
