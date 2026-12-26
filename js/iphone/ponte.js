// Il cuore di GOLD su iPhone: risponde alla pagina al posto del programma che sul PC gira fuori dal browser.
import { creaArchivio } from './archivio.js';
import { creaCabina } from './cabina.js';
import { creaChiavi } from './chiavi.js';
import { DATI_NON_VALIDI, Errore, INTERNO, creaDeposito } from './comune.js';
import { mostraAvviso } from './dialoghi.js';
import { preparaGesti } from './gesti.js';
import { creaLavoratore } from './lavoratore.js';
import { creaMotore } from './motore.js';
import { creaPromemoria } from './promemoria.js';
import { creaPython } from './python.js';
import { creaRaccolta } from './raccolta-giochi.js';
import { creaRete } from './rete.js';
import { invitaAInstallare, preparaSuono, seguiTastiera, suona } from './schermo.js';
import { creaRegistro, creaStrumenti } from './strumenti.js';

const VERSIONE = document.querySelector('meta[name="gold-versione"]')?.content ?? '';
const ricevi = (messaggi) => window.GOLD_RICEVI?.(messaggi);
const evento = (nome, dati = {}) => ricevi([{ evento: nome, dati }]);
const leggiTesto = async (percorso) => {
  const r = await fetch(percorso);
  if (!r.ok) throw new Errore(INTERNO, 'Manca un pezzo di GOLD. Collegati a internet, chiudilo e riaprilo.');
  return r.text();
};
let sotto = null;
/** Un messaggio piccolo in fondo, anche quando la pagina non lo sta aspettando. */
const avvisa = (testo) => {
  sotto?.remove();
  sotto = Object.assign(document.createElement('p'), { className: 'avviso-iphone', textContent: testo });
  sotto.setAttribute('role', 'status');
  document.body.append(sotto);
  const mio = sotto;
  setTimeout(() => mio.remove(), 5000);
};

const deposito = creaDeposito();
const archivio = creaArchivio(deposito), registro = creaRegistro(deposito), chiavi = creaChiavi(deposito);
const giochi = creaRaccolta({ deposito, leggiTesto, evento });
const python = creaPython({ evento, leggiTesto }), motore = creaMotore({ evento, leggiTesto });
const rete = creaRete({ chiavi, evento, locale: motore.rispondi });
const promemoria = creaPromemoria({ deposito, async avvisa(titolo, testo, era) {
  suona();
  return mostraAvviso(titolo, era ? `${testo}\n\nEra per ${new Date(era).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}: GOLD era chiuso.` : testo);
} });
const strumenti = creaStrumenti({ registro, promemoria, python, evento });
const visibile = (si) => evento('visibile', { visibile: si });
const cabina = creaCabina({ quandoCambia: (aperta) => visibile(!aperta), avvisa,
  notizia: (gioco, che, testo) => giochi.notizia(gioco, che, testo).catch(console.error) });

const cornici = { prova: leggiTesto('gioco/prova.html'), gioco: leggiTesto('gioco/cornice.html') };
for (const c of Object.values(cornici)) c.catch(() => {});
const cornice = (quale) => cornici[quale].catch(() => { cornici[quale] = leggiTesto(quale === 'prova' ? 'gioco/prova.html' : 'gioco/cornice.html'); return cornici[quale]; });
let provaPronta = '';
cornice('prova').then((t) => { provaPronta = t; }, console.error);
window.GOLD_LAVORATORE = (arena) => creaLavoratore(arena, provaPronta);

const statoTelefono = async () => ({ rete: navigator.onLine === false ? 'nessuna' : 'altra' });
const niente = async () => null;
const METODI = {
  avvio: async () => ({ versione: VERSIONE, modello: 'iPhone', android: '', python: '3.14', ai: (await motore.stato()).modelli.length > 0, acceso_da: 0, chiavi: await chiavi.stato(), telefono: await statoTelefono() }),
  pronta: niente, tocco: niente, turno: niente,
  'telefono.stato': statoTelefono,
  'appunti.copia': ({ testo }) => navigator.clipboard.writeText(String(testo)).catch(() => { throw new Errore(INTERNO, 'Safari non mi lascia copiare. Tieni premuto sul testo e scegli Copia.'); }),
  'chiavi.stato': chiavi.stato, 'chiavi.inserisci': chiavi.inserisci, 'chiavi.togli': chiavi.togli,
  'archivio.elenco': archivio.elenco, 'archivio.leggi': archivio.leggi, 'archivio.scrivi': archivio.scrivi, 'archivio.elimina': archivio.elimina,
  'giochi.elenco': giochi.elenco, 'giochi.esempi': giochi.esempi, 'giochi.leggi': giochi.leggi, 'giochi.salva': giochi.salva, 'giochi.ripristina': giochi.ripristina, 'giochi.elimina': giochi.elimina,
  'giochi.prepara': async (d) => { provaPronta ||= await cornice('prova'); return giochi.prepara(d); },
  'giochi.gioca': async (d) => { const [gioco, modello] = await Promise.all([giochi.apri(d), cornice('gioco')]); cabina.apri(gioco, modello); },
  'motore.stato': motore.stato, 'motore.avvia': motore.avvia, 'motore.ferma': () => motore.ferma(), 'motore.scarica': motore.scarica, 'motore.smetti': async () => motore.smetti(), 'motore.elimina': (d) => motore.elimina(d),
  'rete.apri': rete.apri,
  ferma: async ({ filo }) => { rete.ferma(filo); strumenti.ferma(filo); },
  'strumento.usa': async (d) => strumenti.usa(d),
  'console.scrivi': ({ testo }) => python.scrivi(testo), 'console.interrompi': async () => python.interrompi(), 'console.chiudi': async () => python.chiudi(),
  'promemoria.elenco': promemoria.elenco, 'promemoria.togli': promemoria.togli,
  'programmi.elenco': async () => [],
  'registro.leggi': registro.leggi,
};

async function rispondi({ id, metodo, dati }) {
  try {
    if (!Object.hasOwn(METODI, metodo)) throw new Errore(DATI_NON_VALIDI, 'Su iPhone questa cosa non si può fare.');
    ricevi([{ id, ok: true, dati: (await METODI[metodo](dati ?? {})) ?? null }]);
  } catch (e) {
    if (!(e instanceof Errore)) console.error(metodo, e);
    ricevi([{ id, ok: false, errore: e instanceof Errore ? { codice: e.codice, messaggio: e.message } : { codice: INTERNO, messaggio: 'Qualcosa non ha funzionato dentro GOLD.' } }]);
  }
}
window.Nativo = Object.freeze({ chiama: (testo) => { rispondi(JSON.parse(testo)); } });

// ---- la pagina e l'iPhone ----

document.addEventListener('visibilitychange', () => {
  if (!cabina.aperta()) visibile(!document.hidden);
  if (!document.hidden) promemoria.giro().catch(console.error);
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
  if (cabina.aperta()) cabina.uscita(); else evento('indietro');
});
setInterval(() => { if (!document.hidden && !cabina.aperta()) promemoria.giro().catch(console.error); }, 2000);
seguiTastiera(evento);
preparaGesti(document.getElementById('viste'), document.getElementById('voci'));
preparaSuono();
invitaAInstallare();
navigator.storage?.persist?.().catch(() => {}); // chiede a Safari di non buttare via i dati
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active.postMessage('prendi i pesi')).catch((e) => console.warn('GOLD non è ancora pronto per funzionare senza internet', e));
