// Lo schermo dell'iPhone: la tastiera, il pannello in basso che spiega come installarla, il suono dei promemoria.
const TASTIERA = 120; // punti: sotto è solo la barra di Safari che si muove

/** Safari non restringe la pagina quando si apre la tastiera: qui la pagina segue la parte che si vede davvero. */
export function seguiTastiera(evento, vista = globalThis.visualViewport) {
  if (!vista) return;
  let aperta = false;
  const misura = () => {
    if (vista.scale > 1.01) return; // sta ingrandendo per leggere
    const scrive = document.activeElement?.matches?.('input, textarea') ?? false;
    const ora = scrive && innerHeight - vista.height > TASTIERA;
    document.documentElement.style.setProperty('--alta-vista', ora ? `${vista.height}px` : '100%');
    if (ora) scrollTo(0, 0);
    if (ora !== aperta) {
      aperta = ora;
      evento('margini', { tastiera: ora });
    }
  };
  vista.addEventListener('resize', misura);
  vista.addEventListener('scroll', misura);
  document.addEventListener('focusout', () => setTimeout(misura, 100));
}

export const installata = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/** L'iPad si presenta come un Mac, ma ha lo schermo che si tocca. */
export const suApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Come si installa. Safari e l'app sulla schermata Home tengono i dati separati: per questo va detto subito. */
export function invitaAInstallare() {
  if (installata() || !suApple() || sessionStorage.getItem('gold.invito')) return;
  const nodo = document.createElement('aside');
  nodo.className = 'installa';
  const testo = document.createElement('p');
  testo.textContent = 'Per avere GOLD come un’app: tocca Condividi, poi «Aggiungi alla schermata Home». Fallo prima di cominciare: ciò che scrivi qui non passa nell’app.';
  const via = Object.assign(document.createElement('button'), { type: 'button', className: 'voce', textContent: 'Ho capito' });
  via.addEventListener('click', () => { sessionStorage.setItem('gold.invito', '1'); nodo.remove(); });
  nodo.append(testo, via);
  document.body.append(nodo);
}

let audio = null;
/** Safari lascia suonare solo dopo un tocco finito, e può zittire tutto quando si cambia app: ogni tocco rimette a posto. */
export function preparaSuono() {
  const sveglia = () => {
    audio ??= globalThis.AudioContext ? new AudioContext() : null;
    if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  };
  for (const gesto of ['touchend', 'click']) addEventListener(gesto, sveglia, { capture: true, passive: true });
}
export async function suona(volte = 4) {
  if (!audio) return;
  await audio.resume().catch(() => {});
  for (let i = 0; i < volte; i += 1) {
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * 0.6;
    o.frequency.value = 880;
    v.gain.setValueAtTime(0.25, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(v).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.5);
  }
}
