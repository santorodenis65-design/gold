// Due tocchi quasi insieme nello stesso punto sono un tocco solo: il secondo finirebbe su ciò che è appena comparso lì sotto.

const TEMPO = 350; // millisecondi
const SPAZIO = 24; // punti

export function frenaTocchi(documento = document) {
  let ultimo = null;
  documento.addEventListener('click', (e) => {
    if (e.detail === 0) return; // tastiera e TalkBack sanno già su che cosa premono
    const ripetuto = ultimo && e.timeStamp - ultimo.ora < TEMPO && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < SPAZIO;
    if (ripetuto && !e.target.closest('.segni')) { // i simboli di Python si premono anche in fretta: ((
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    ultimo = { ora: e.timeStamp, x: e.clientX, y: e.clientY };
  }, true);
}
