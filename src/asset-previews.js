const gifs = import.meta.glob('../docs/media/*.gif', { eager: true, query: '?url', import: 'default' });

const sequences = {
  'cyberops-cover': 'portada-animada',
  cyborgs: 'rick', 'spider-actions': 'arana', 'robot-support': 'dron',
  'air-router': 'router', 'router-directions': 'router', 'monitoring-switch': 'switch', 'switch-directions': 'switch',
  'mega-scorpion': 'escorpion', 'scorpion-directions': 'escorpion', 'repair-directions': 'reparador', 'repair-crawler': 'reparador',
  'civilian-run-front': 'civil', 'civilian-run-back': 'civil', 'cyborg-scientist': 'cientifico',
  'cyborg-beetle': 'escarabajo-bug', 'beetle-directions': 'escarabajo-bug', 'cyborg-mantis': 'mantis', 'mantis-directions': 'mantis',
  'enemy-dropship': 'nave-enemiga', 'hostile-mecha': 'mecha-amarillo', 'hostile-mecha-actions': 'golpe-mecha',
  'octospider-mecha-actions': 'desembarco-pulpo-arana',
  'telecom-tower-ecorp': 'torre-ecorp', 'telecom-tower-e': 'torre-ecorp', 'telecom-tower': 'torre-pulsos',
  'ecorp-orbital-collar': 'laser-orbital', 'ecorp-underground-silo': 'silo', 'ecorp-missile-pods': 'misil-antiaereo',
  'automatic-turret': 'torreta-metralleta', 'turret-rotation': 'torreta-metralleta', 'turret-fire': 'fuego-metralleta',
  'drone-factory': 'fabrica-drones', 'data-center': 'centro-datos', 'power-generator': 'generador',
  'nuclear-plant': 'planta-nuclear', 'radio-station': 'estacion-radio', 'research-lab': 'laboratorio',
  'district-buildings': 'edificios-civiles', 'boss-ordnance': 'misil-hostil', 'neon-projectiles': 'plasma'
};

export function previewSequence(name) {
  const stem = name.replace(/\.[^.]+$/, '');
  return gifs['../docs/media/' + (sequences[stem] ?? stem) + '.gif'];
}
