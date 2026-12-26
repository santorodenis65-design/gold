// Lettere e cifre fatte di LED.

const SPAZIO = 3;

/** Le celle [colonna, riga] di una parola in caratteri 5×7, senza le colonne vuote delle lettere strette. */
export function scritta(caratteri, testo) {
  const celle = [];
  let colonna = 0;
  for (const segno of String(testo).toUpperCase().normalize('NFC')) {
    if (segno === ' ') {
      colonna += SPAZIO;
      continue;
    }
    const disegno = caratteri[segno] ?? caratteri[segno.normalize('NFD')[0]] ?? caratteri['?'];
    const accese = [0, 1, 2, 3, 4].filter((c) => disegno.some((linea) => linea[c] === '1'));
    const prima = accese[0] ?? 0;
    disegno.forEach((linea, r) => accese.forEach((c) => {
      if (linea[c] === '1') celle.push([colonna + c - prima, r]);
    }));
    colonna += (accese.at(-1) ?? 0) - prima + 2;
  }
  return { celle, larghezza: Math.max(0, colonna - 1) };
}

/** Cifre dell'orologio, 7×11, tratto di due LED. */
const CIFRE = [
  '.#####. ####### ##...## ##...## ##...## ##...## ##...## ##...## ##...## ####### .#####.',
  '...##.. ..###.. .####.. ...##.. ...##.. ...##.. ...##.. ...##.. ...##.. .###### .######',
  '.#####. ####### ##...## .....## ....### ...###. ..###.. .###... ###.... ####### #######',
  '.#####. ####### ##...## .....## ..####. ..####. .....## .....## ##...## ####### .#####.',
  '....### ...#### ..##.## .##..## ##...## ##...## ####### ####### .....## .....## .....##',
  '####### ####### ##..... ##..... ######. ####### .....## .....## ##...## ####### .#####.',
  '..####. .#####. ###.... ##..... ######. ####### ##...## ##...## ##...## ####### .#####.',
  '####### ####### .....## ....### ....##. ...###. ...##.. ..###.. ..##... ..##... ..##...',
  '.#####. ####### ##...## ##...## .#####. .#####. ##...## ##...## ##...## ####### .#####.',
  '.#####. ####### ##...## ##...## ##...## ####### .###### .....## ....### .#####. .####..',
].map((cifra) => cifra.split(' '));

const cifra = (n, colonna) => CIFRE[n].flatMap((linea, r) => [...linea].flatMap((p, c) => (p === '#' ? [[colonna + c, r]] : [])));

/** L'ora grande: 35 colonne per 11 righe, con i due punti nella colonna centrale. */
export function oraGrande(ore, minuti) {
  const cifre = [Math.floor(ore / 10), ore % 10, Math.floor(minuti / 10), minuti % 10];
  const colonne = [0, 8, 20, 28];
  return {
    celle: cifre.flatMap((n, i) => cifra(n, colonne[i])),
    punti: [[17, 3], [17, 4], [17, 7], [17, 8]],
    larghezza: 35,
  };
}

/** Le tre frecce del prompt di Python, 11 colonne per 5 righe. */
export const FRECCE = Object.freeze([0, 4, 8].flatMap((c) => [[c, 0], [c + 1, 1], [c + 2, 2], [c + 1, 3], [c, 4]]));
