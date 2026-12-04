import rickSheet from './assets/tactical-actions.png';
import spiderSheet from './assets/spider-actions.png';
import supportSheet from './assets/robot-support.png';
import officer from './assets/security-officer.png';
import { cyberopsDirectionalRows } from './sprite-formats.js';

export const directionNames = ['Sur', 'Suroeste', 'Oeste', 'Noroeste', 'Norte', 'Noreste', 'Este', 'Sureste'];
const repeatedDelay = (count, delay) => Array(count).fill(delay);
const action = (id, name, url, offset, columns, delay, loop = true) => ({
  id, name, url, columns, frameMs: repeatedDelay(columns.length, delay), loop,
  rows: cyberopsDirectionalRows.map(row => row + offset)
});
const six = [0, 1, 2, 3, 4, 5];
export const builtinSprites = [
  {
    id: 'rick', name: 'Rick', cell: [96, 96], pivot: [48, 84],
    actions: [
      action('idle', 'Reposo', rickSheet, 32, [5], 140),
      action('move', 'Correr', rickSheet, 32, six.slice(0, 5), 85),
      action('attack', 'Disparar', rickSheet, 8, six, 70, false),
      action('hit', 'Recibir daño', rickSheet, 16, six, 70, false),
      action('deploy', 'Desplegar araña', supportSheet, 16, [0, 1, 2, 3], 110, false)
    ]
  },
  {
    id: 'spider', name: 'Araña recolectora', cell: [96, 96], pivot: [48, 82],
    actions: [
      action('idle', 'Reposo', spiderSheet, 0, [0], 150),
      action('move', 'Caminar', spiderSheet, 0, six, 95),
      action('repair', 'Reparar', spiderSheet, 8, [1, 2, 3], 100),
      action('hit', 'Recibir daño', spiderSheet, 16, six, 70, false)
    ]
  },
  {
    id: 'drone', name: 'Dron de batalla', cell: [96, 96], pivot: [48, 90],
    actions: [action('idle', 'Vuelo estacionario', supportSheet, 0, six, 100), action('move', 'Volar', supportSheet, 0, six, 100)]
  },
  {
    id: 'officer', name: 'Oficial de seguridad', cell: [128, 128], pivot: [64, 128],
    actions: [{ id: 'idle', name: 'Retrato', url: officer, columns: [0], rows: [0], frameMs: [100], loop: false }]
  }
];
