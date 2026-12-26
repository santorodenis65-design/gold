// Mette insieme GOLD: collegamento con Android, agente, schermate.

import { creaGold } from './agente/avvia.js';
import { creaNativo } from './nativo.js';
import { vesti } from './scena/telefono.js';
import { creaApp } from './ui/app.js';

const nativo = creaNativo({ invia: (testo) => window.Nativo.chiama(testo), marca: Math.random().toString(36).slice(2, 10) });
window.GOLD_RICEVI = nativo.ricevi;

const caratteri = await (await fetch('comune/caratteri5x7.json')).json();
await creaApp({ nativo, caratteri, creaGold, vesti }).parti();
