// I gesti dell'iPhone: col dito di lato si passa da una sezione all'altra, tirando giù la testa di un foglio lo si chiude.

const DI_LATO = 64, TIRATO = 110, SVELTO = 0.5; // punti, punti, punti al millisecondo
const FERMI = 'textarea, input, .tabella, .segni, pre, .interruttore';

/** Che cosa vuol dire un dito che si è spostato: 1 sezione dopo, -1 sezione prima, 0 niente. */
export function verso({ dx, dy, ms }) {
  if (Math.abs(dx) < DI_LATO || Math.abs(dx) < Math.abs(dy) * 2 || ms > 600) return 0;
  return dx < 0 ? 1 : -1;
}
export const chiude = ({ dy, ms }) => dy > TIRATO || (dy > 30 && dy / ms > SVELTO);

const testaDi = (nodo) => nodo.closest('.foglio > .testata')?.parentElement;

export function preparaGesti(radice, voci) {
  let da = null;
  const lascia = () => { da = null; };

  radice.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { if (da?.foglio) rimetti(da.foglio); lascia(); return; }
    const { clientX: x, clientY: y } = e.touches[0], foglio = e.target.closest('button') ? null : testaDi(e.target);
    const fermo = !foglio && (e.target.closest(FERMI) || radice.querySelector('.foglio, .velo') || x < 24 || x > innerWidth - 24); // dai bordi Safari torna indietro
    da = fermo ? null : { x, y, ora: e.timeStamp, foglio };
  }, { passive: true });

  radice.addEventListener('touchmove', (e) => {
    if (!da?.foglio) return;
    da.foglio.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - da.y)}px)`;
  }, { passive: true });

  function rimetti(foglio) {
    foglio.classList.add('torna');
    foglio.style.transform = '';
    setTimeout(() => foglio.classList.remove('torna'), 340);
  }

  radice.addEventListener('touchend', (e) => {
    if (!da) return;
    const { clientX, clientY } = e.changedTouches[0], mossa = { dx: clientX - da.x, dy: clientY - da.y, ms: Math.max(1, e.timeStamp - da.ora) }, { foglio } = da;
    lascia();
    if (foglio) {
      if (!chiude(mossa)) { rimetti(foglio); return; }
      foglio.classList.add('torna'); // finisce di scendere, poi si chiude davvero
      foglio.style.transform = 'translateY(100%)';
      setTimeout(() => foglio.querySelector('.testata .voce').click(), 220);
      return;
    }
    if (String(getSelection())) return; // sta scegliendo del testo
    const tutti = [...voci.children], ora = tutti.findIndex((b) => b.hasAttribute('aria-current'));
    const passo = verso(mossa);
    if (passo) tutti[ora + passo]?.click();
  }, { passive: true });
  radice.addEventListener('touchcancel', () => { if (da?.foglio) rimetti(da.foglio); lascia(); }, { passive: true });
}
