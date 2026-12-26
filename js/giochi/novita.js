// Che cosa è cambiato tra due schede, a parole. Si confrontano le schede vere: chi legge sa che cosa è cambiato, non che cosa l'AI voleva cambiare.
import { leggiFrase } from './frase.js';
import { genere, iNomi, ilNome, siConta, tante, tanti } from './italiano.js';
import { CRESCE, dosi } from './quanto.js';

const GIOCO = { raccogli: 'si raccoglie ciò che cade', spara: 'si spara ai nemici', mattoncini: 'si rompono i mattoncini', serpente: 'è un serpente che cresce', pila: 'si costruisce una torre', corri: 'si corre e si salta', corsie: 'si guida tra le corsie' };
const POSTO = { oro: 'sei in un mondo d’oro', spazio: 'sei nello spazio', mare: 'sei in fondo al mare', bosco: 'sei nel bosco', fuoco: 'sei tra la lava', ghiaccio: 'sei tra i ghiacci', citta: 'sei in città', notte: 'è notte' };
const SORPRESA = { buio: 'si gioca al buio', vento: 'c’è il vento', specchio: 'si gioca allo specchio', calamita: 'hai la calamita', rimbalzo: 'tutto rimbalza' };
const FINITA = { buio: 'non si gioca più al buio', vento: 'non c’è più il vento', specchio: 'non si gioca più allo specchio', calamita: 'non hai più la calamita', rimbalzo: 'non rimbalza più niente' };
const prese = (n) => ({ buono }) => `ogni ${n} ${siConta(buono.nome) ? tante(buono.nome) : 'cose prese'}`;
const QUANDO = { ogni_5_buoni: prese(5), ogni_10_buoni: prese(10), ogni_15_secondi: () => 'ogni 15 secondi', vita_persa: () => 'quando perdi una vita' };
const ALLORA = {
  punti_doppi: () => 'i punti valgono doppio', scudo: () => 'arriva lo scudo', rallenta: () => 'tutto rallenta', vita_extra: () => 'hai una vita in più',
  pioggia_di_buoni: ({ buono: { nome } }) => `${siConta(nome) ? 'piovono' : 'piove'} ${tante(nome)}`, ondata_di_cattivi: ({ cattivo: { nome } }) => `arriva un’ondata di ${tante(nome)}`,
};
/** Di che cosa cambia la quantità: di solito si dicono solo i nemici, ma chi ha chiesto «meno ossa» deve sentir parlare delle ossa. Prima ciò che si è chiesto. */
function contate({ meccanica, buono, cattivo }, prima, detto) {
  const chiesti = detto ? dosi(leggiFrase(detto), prima) : {}, soloNemici = !chiesti.buono && (!chiesti.cattivo || meccanica === 'spara');
  return (soloNemici ? [cattivo] : chiesti.cattivo ? [cattivo, buono] : [buono, cattivo]).map((c) => c.nome);
}
/** Quanto è pieno lo schermo: «ci sono meno ossa e meno ragni». Nella torre i nemici salgono dal basso, più o meno in fretta. */
function pieno(prima, dopo, detto) {
  const diPiu = dopo.densita > prima.densita, tanto = diPiu ? 'più' : 'meno', { nome } = dopo.cattivo, molti = siConta(nome);
  if (dopo.meccanica === 'pila') return `${molti ? `${iNomi(nome)} salgono` : `${ilNome(nome)} sale`} più ${diPiu ? 'in fretta' : 'piano'}`;
  const nomi = contate(dopo, prima, detto);
  return `${siConta(nomi[0]) ? 'ci sono' : 'c’è'} ${nomi.map((n) => `${tanto} ${tante(n)}`).join(' e ')}`;
}
/** «il cane è più grande», «gli alieni sono più grandi»; quando si torna indietro, «la talpa è tornata normale». */
function grandezza({ meccanica, ...scheda }, grande) {
  const parte = { mattoncini: ['la palla', false, 'f'], pila: ['i blocchi', true, 'm'] }[meccanica], { nome } = scheda[CRESCE[meccanica]] ?? {}, tutti = CRESCE[meccanica] !== 'giocatore';
  const [chi, molti, g] = parte ?? (tutti ? [iNomi(nome), siConta(nome), genere(tante(nome))] : [ilNome(nome), tanti(nome), genere(nome)]);
  if (grande) return `${chi} ${molti ? 'sono più grandi' : 'è più grande'}`;
  return `${chi} ${molti ? 'sono tornat' : 'è tornat'}${molti ? (g === 'f' ? 'e' : 'i') : g === 'f' ? 'a' : 'o'} normal${molti ? 'i' : 'e'}`;
}
/** La sorpresa che arriva e quella che se ne va: ce n’è una sola alla volta. */
const sorprese = (prima, dopo) => [
  prima.variante === 'gigante' && grandezza(dopo, false), dopo.variante === 'gigante' ? grandezza(dopo, true) : SORPRESA[dopo.variante], FINITA[prima.variante],
];
const CONTRO = { spara: 'combatti contro', corri: 'salti', corsie: 'schivi' };

/** Frasi che continuano «Adesso …»: ['giochi con il cane', 'è più veloce']. Vuoto se le schede sono uguali. detto: le parole di chi ha chiesto il cambio. */
export function novitaPer(prima, dopo, detto = '') {
  const diverso = (...campi) => campi.some((k) => JSON.stringify(prima[k]) !== JSON.stringify(dopo[k])), verso = (k, su, giu) => (dopo[k] > prima[k] ? su : giu);
  return [
    diverso('meccanica') && GIOCO[dopo.meccanica],
    diverso('tema') && POSTO[dopo.tema],
    diverso('giocatore') && `giochi con ${ilNome(dopo.giocatore.nome)}`,
    diverso('buono') && `prendi ${iNomi(dopo.buono.nome)}`,
    diverso('cattivo') && `${CONTRO[dopo.meccanica] ?? 'eviti'} ${iNomi(dopo.cattivo.nome)}`,
    diverso('velocita') && verso('velocita', 'è più veloce', 'è più lento'),
    diverso('densita') && pieno(prima, dopo, detto),
    diverso('crescita') && verso('crescita', 'diventa difficile più in fretta', 'diventa difficile più piano'),
    diverso('vite') && (dopo.vite === 1 ? 'hai una vita sola' : `hai ${dopo.vite} vite`),
    ...(diverso('variante') ? sorprese(prima, dopo) : []),
    diverso('quando', 'allora') && (dopo.quando === 'mai' ? 'non c’è più la regola speciale' : `${QUANDO[dopo.quando](dopo)} ${ALLORA[dopo.allora](dopo)}`),
    diverso('musica') && (dopo.musica === 'nessuna' ? 'non c’è più la musica' : `la musica è ${dopo.musica}`),
    diverso('titolo') && `si chiama ${dopo.titolo}`,
  ].filter(Boolean).map((t) => t.replaceAll("'", '’'));
}
