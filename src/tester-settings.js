export const testerLimits = {
  budget: [0, 999999],
  research: [0, 999],
  bugHp: [0, 100000],
  mechaHp: [0, 100000],
  hero: [1, 24],
  spider: [0, 100],
  drone: [0, 100],
  repairBot: [0, 100],
  scorpion: [0, 100],
  router: [0, 5],
  relay: [0, 21]
};

export function testerSettings(stage, overrides = {}) {
  const nodes = stage === 6 ? 1 : stage >= 4 ? 2 : 0;
  const defaults = {
    budget: 7500, research: 20, bugHp: 0, mechaHp: 0, hero: 1, spider: 3, drone: 5, repairBot: 0,
    scorpion: 0, router: nodes, relay: nodes * 7
  };
  for (const [name, [min, max]] of Object.entries(testerLimits)) {
    const value = overrides[name];
    if (value === '' || value == null || !Number.isFinite(Number(value))) continue;
    defaults[name] = Math.max(min, Math.min(max, Math.trunc(Number(value))));
  }
  return defaults;
}
