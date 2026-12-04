const integer = (value, min, max) =>
  Number.isInteger(value) && value >= min && value <= max ? value : null;
const text = (value, limit) => typeof value === 'string' && value.trim().length <= limit ? value.trim() : '';

export function enemySpec(value) {
  const name = text(value?.name, 70);
  const sprite = value?.sprite;
  const hp = integer(value?.hp, 20, 900);
  const speed = integer(value?.speed, 1, 12);
  const damage = integer(value?.damage, 1, 45);
  if (!name || !['beetle', 'mantis'].includes(sprite) || hp === null || speed === null || damage === null) return null;
  return { name, sprite, hp, speed, damage };
}
export function levelSpec(value) {
  const name = text(value?.name, 70);
  const description = text(value?.description, 240);
  const waves = integer(value?.waves, 1, 20);
  const passengers = integer(value?.passengers, 1, 24);
  const secondsBetweenWaves = integer(value?.secondsBetweenWaves, 5, 90);
  if (!name || !description || waves === null || passengers === null || secondsBetweenWaves === null) return null;
  const enemy = value.enemy == null ? null : enemySpec(value.enemy);
  if (value.enemy != null && !enemy) return null;
  return { name, description, waves, passengers, secondsBetweenWaves, enemy };
}
export function enemyTrial(enemy) {
  return { name: 'Prueba · ' + enemy.name.slice(0, 60), description: 'Resiste el desembarco de ' + enemy.name + '.',
    waves: 1, passengers: 3, secondsBetweenWaves: 10, enemy };
}
