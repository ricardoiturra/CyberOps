import { cyberopsDirectionalRows as directedRows } from './sprite-formats.js';
import { levelSpec } from './workshop-specs.js';
import { testerSettings } from './tester-settings.js';
import { emitEffect } from './sound-effects.js';
import { setMusic, updateCombatMusic } from './audio.js';
import * as T from 'three';
import './style.css';
import beetleDirectionsUrl from './assets/beetle-directions.png';
import beetleUrl from './assets/cyborg-beetle.png';
import crawlerGaitUrl from './assets/crawler-gaits.png';
import mantisDirectionsUrl from './assets/mantis-directions.png';
import mantisUrl from './assets/cyborg-mantis.png';
import dropshipUrl from './assets/enemy-dropship.png';
import logisticsUrl from './assets/logistics-structures.png';
import scorpionUrl from './assets/scorpion-directions.png';
import repairBotUrl from './assets/repair-directions.png';
import rickPortrait from './assets/rick-portrait.png';
import rickVictory from './assets/rick-victory.png';
import supportAtlasUrl from './assets/robot-support.png';
import droneBar from './health-bars/drone.json';
import spiderAtlasUrl from './assets/spider-actions.png';
import spiderBar from './health-bars/spider.json';
import telecomUrl from './assets/telecom-tower-ecorp.png';
import orbitalCollarUrl from './assets/ecorp-orbital-collar.png';
import dropshipWreckUrl from './assets/dropship-wreck.png';
import projectileAtlasUrl from './assets/neon-projectiles.png';
import tacticalAtlasUrl from './assets/tactical-actions.png';
import actionEffectsUrl from './assets/action-effects.png';
import resourceDepositsUrl from './assets/resource-deposits.png';
import dataCenterUrl from './assets/data-center.png';
import droneFactoryUrl from './assets/drone-factory.png';
import nuclearPlantUrl from './assets/nuclear-plant.png';
import powerGeneratorUrl from './assets/power-generator.png';
import radioStationUrl from './assets/radio-station.png';
import buildingsOffUrl from './assets/buildings-off.png';
import turretRotationUrl from './assets/automatic-turret.png';
import specialtyTurretsUrl from './assets/defense-specializations.png';
import civilianFrontUrl from './assets/civilian-run-front.png';
import civilianBackUrl from './assets/civilian-run-back.png';
import armoredMechaUrl from './assets/hostile-mecha-actions.png';
import octopusMechaUrl from './assets/octospider-mecha-actions.png';
import larvaWestUrl from './assets/boss-larva-west.png';
import larvaEastUrl from './assets/boss-larva-east.png';
import beetleWestUrl from './assets/boss-beetle-west.png';
import beetleEastUrl from './assets/boss-beetle-east.png';
import beetleChargeWestUrl from './assets/boss-charge-west.png';
import beetleChargeEastUrl from './assets/boss-charge-east.png';
import ordnanceUrl from './assets/boss-ordnance.png';
import missileSiloUrl from './assets/ecorp-underground-silo.png';
import districtBuildingsUrl from './assets/district-buildings.png';
import relayUrl from './assets/switch-directions.png';
import routerUrl from './assets/router-directions.png';
import researchLabUrl from './assets/research-lab.png';
import hero from './health-bars/hero.json';
import enemy from './health-bars/enemy.json';

// Offsets in 64px sprite coordinates, relative to the sprite's ground anchor.
const healthBarAnchors = { hero, enemy, spider: spiderBar, drone: droneBar, relay: droneBar, router: droneBar,
  scorpion: { x: 0, y: 48 }, repairBot: { x: 0, y: 42 } };

const $ = id => document.getElementById(id);
const scene = new T.Scene();
scene.background = new T.Color(0x15172b);
scene.fog = new T.FogExp2(0x15172b, .007);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
$('game').append(renderer.domElement);
const camera = new T.OrthographicCamera(-40, 40, 25, -25, 1, 350);
const center = new T.Vector3(0, 10, 0);
let zoom = Math.max(34, Math.min(54, 22 * innerHeight / innerWidth));
let hudCameraShift = 0;
let cameraYaw = 0;
let towerRepositionAt = Infinity;
const verticalAxis = new T.Vector3(0, 1, 0);
const cameraOffset = new T.Vector3();
const cameraMove = new T.Vector3();
const objects = [];
const startingBudget = 7500;
const stock = { energy: startingBudget, chips: startingBudget, alloy: startingBudget, parts: startingBudget,
  rareEarth: startingBudget, uranium: startingBudget, batteries: startingBudget };
const kinds = { chips: 'Depósito de chips', alloy: 'Pila de aleación', energy: 'Celda de energía', salvage: 'Restos hostiles', hero: 'Rick', spider: 'Araña robótica', drone: 'Dron de custodia', enemy: 'Cíborg hostil', tower: 'Torre de pulsos', hall: 'Torre de telecomunicaciones', clinic: 'Clínica de campo', workshop: 'Taller de refacciones' };
Object.assign(kinds, {
  drone: 'Dron patrullero', relay: 'Switch de monitoreo', router: 'Router aéreo',
  scorpion: 'Megaescorpión', repairBot: 'Unidad reparadora',
  machineGun: 'Torreta metralleta', antiAir: 'Torreta antiaérea',
  rareEarth: 'Tierras raras', uranium: 'Mineral nuclear',
  dataCenter: 'Centro de datos', droneFactory: 'Fábrica de drones', nuclearPlant: 'Planta nuclear',
  generator: 'Generador', radio: 'Estación de radio', researchLab: 'Laboratorio de investigación'
});
const worker = { hp: 65, damage: 8, range: 9, speed: 6.4, reload: 1.15 };
const rickCombatMultiplier = 2.5;
const fieldSpeedMultiplier = 2.5;
const patrolSpeedMultiplier = 5;
const isAircraft = obj => ['drone', 'relay', 'router'].includes(obj?.kind);
const isRobot = obj => ['spider', 'scorpion', 'repairBot'].includes(obj?.kind) || isAircraft(obj);
const isHostile = obj => obj?.kind === 'enemy';
const isAlliedRobot = obj => isRobot(obj) && !obj.dead;
const infrastructure = ['hall', 'clinic', 'dataCenter', 'droneFactory', 'nuclearPlant', 'generator', 'radio', 'researchLab'];
const missionSites = [];
let selected, selection = [], order, airOrder, gaia = false, paused = false, ended = false, mode = 'ataque', time = 0, nextWave = 22, waves = 0;
const technologies = [
  { title: 'Pulso amplificado', cost: 1, description: 'Las torres infligen más daño.' },
  { title: 'Sensores de largo alcance', cost: 2, description: 'Las torres detectan enemigos más lejos.' },
  { title: 'Autorreparación', cost: 2, description: 'Rick repara defensas cercanas cuando queda libre.' }
];
const combatResearch = [
  ['drone', 'Armamento de drones', 'Blindaje de drones', 2, 10],
  ['scorpion', 'Metralleta de megaescorpiones', 'Blindaje de megaescorpiones', 2, 20],
  ['hero', 'Cañón de Rick', 'Protección de Rick', 3, 25]
];
const bonusDamage = {};
const combatLevels = {};
const orbitalStages = [
  { title: 'Emisor láser', cost: 3, resources: { chips: 45, alloy: 30 }, damage: 34, range: 102, cycle: .54 },
  { title: 'Óptica de seguimiento', cost: 5, resources: { chips: 75, alloy: 35, energy: 10, batteries: 1 }, damage: 52, range: 114, cycle: .42 },
  { title: 'Haz de alta energía', cost: 8, resources: { chips: 110, uranium: 60, energy: 15, batteries: 3 }, damage: 75, range: 128, cycle: .32 }
];
let orbitalLevel = 0;
const waveGoal = 10;
const currentDifficulty = { min: 4, max: 8, budget: startingBudget, troopLimit: 2000, restorationSeconds: 240 };
let armamentPhase = false;
let armamentSeen = false;
let processedWrecks = 0;
let missileResearchDone = false;
let turretResearchDone = false;
let missileConfirmed = false;
let recoveryPhase = false;
let recoveryStage = 3;
let stageTester = false;
let testerBugHp = 0;
let testerMechaHp = 0;
let workshopLevel;
let testerWaveRequested = false;
let restorationDeadline;
let siegeWaves = 0;
const wreckSatellitePiles = 4;
const enemyMechas = new Set();
let mechaAssault = 0;
const octopusSquadSize = 3;
let octopusesRemaining = octopusSquadSize;
let nextMechaAssault = Infinity;
let empFired = false;
let empCoreRecovered = false;
let empWeaponUnlocked = false;
const mechaVariants = [
  { name: 'Amarillo', armor: 0xffdb52, design: 0, hull: 205, shield: 120 },
  { name: 'Naranja', armor: 0xff984c, design: 0, hull: 235, shield: 155 },
  { name: 'Rojo', armor: 0xff5757, design: 0, hull: 265, shield: 185 },
  { name: 'Larva centinela', armor: 0xffab55, design: 1, hull: 1050, shield: 420 }
];
const octopusVariant = { name: 'Pulpo araña', armor: 0xff674d, design: 2, hull: 320, shield: 95 };
const mechaEmpRadius = 48;
const empRestartDuration = 15;
const systemsRestarting = unit => (unit?.restartUntil ?? 0) > time;
const playerEmpRadius = 24;
const playerEmpStun = 7;
const playerEmpCooldown = 16;
const bossMissiles = [];
const mechaBattle = () => enemyMechas.size > 0;
const isDefenseTurret = kind => ['tower', 'machineGun', 'antiAir'].includes(kind);
const insideFireBelt = point => point.distanceToSquared(pos(hall)) <= telecomInfluenceRadius ** 2;
const specialtyDefenses = {
  machineGun: { points: 2, wrecks: 3, range: 13, cycle: .24, damage: 5,
    tip: 'Cubre accesos terrestres con disparos rápidos.' },
  antiAir: { points: 3, wrecks: 4, range: 46, cycle: 1.2, damage: 28,
    tip: 'Intercepta naves en retirada. Colócala cerca de sus rutas de salida.' }
};
const unlockedDefenses = new Set();
const missileWreckGoal = 5;
const towerFusionGoal = { spider: 5, drone: 3 };
const towerFusionRange = 14;
const towerFusion = { spider: 0, drone: 0 };
const towerArmed = () => missileResearchDone && towerFusion.spider === towerFusionGoal.spider && towerFusion.drone === towerFusionGoal.drone;
let researchPoints = 0;
let researchChips = 0;
const chipsPerResearchPoint = 30;
let towerCommissioned = false;
let deploymentSequence = 0;
const researched = new Set();
const materials = new Map();
const geometries = {
  box: new T.BoxGeometry(1, 1, 1),
  rock: new T.DodecahedronGeometry(1, 0),
  cylinder: new T.CylinderGeometry(1, 1, 1, 8),
  ball: new T.SphereGeometry(1, 10, 8)
};
const material = color => {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, flatShading: true }));
  return materials.get(color);
};
function mesh(group, shape, color, x, y, z, sx, sy, sz) {
  const item = new T.Mesh(geometries[shape], color.isMaterial ? color : material(color));
  item.position.set(x, y, z);
  item.scale.set(sx, sy, sz);
  item.castShadow = true;
  item.receiveShadow = true;
  group.add(item);
  return item;
}
const tacticalFrames = {};
const runStrideFrames = [0, 1, 2, 3, 4];
const stoppedRunFrame = 5;
const rickSpriteSize = 4.2;
const spiderSpriteSize = 2.6;
const standingSpriteAnchor = .04;
// Bottom edge of the planted feet in each walking cell, in facing order.
const rickFootline = [
  [84,84,84,84,84,84], [84,84,77,81,85,82], [85,87,82,81,86,85], [84,82,84,79,83,84],
  [84,84,83,85,82,82], [83,83,82,82,83,83], [84,84,78,81,85,85], [83,83,78,79,83,83]
];
const spiderFootline = [
  [82,82,82,82,82,81], [82,80,80,81,81,81], [82,82,82,82,81,82], [76,74,73,73,76,74],
  [82,82,82,82,81,82], [75,75,74,76,76,76], [80,80,82,82,79,78], [75,76,78,76,77,77]
];
const shotFrame = 4;
function directionalFrames(url) {
  const atlas = new T.TextureLoader().load(url);
  return [0, 8, 16].map(offset => directedRows.map(row => Array.from({ length: 6 }, (_, frame) => {
    const texture = atlas.clone();
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = texture.minFilter = T.NearestFilter;
    texture.generateMipmaps = false;
    texture.repeat.set(1 / 6, 1 / 24);
    texture.offset.set(frame / 6, (23 - row - offset) / 24);
    return new T.SpriteMaterial({ map: texture, transparent: true, alphaTest: .12 });
  })));
}
const spiderFrames = directionalFrames(spiderAtlasUrl);
const supportFrames = directionalFrames(supportAtlasUrl);
const actionFrameTime = .07;
// Cannon anchors in the 96-pixel attack tiles, in facing order.
const muzzleAnchors = [[40,54], [75,56], [82,37], [76,20], [65,22], [21,22], [22,38], [22,49]];
const cameraAngle = Math.atan2(30, 54);
function facingDirection(obj) {
  return T.MathUtils.euclideanModulo(Math.round(((obj.heading ?? cameraAngle) - cameraAngle - cameraYaw) * 4 / Math.PI), 8);
}
const tacticalAtlas = new T.TextureLoader().load(tacticalAtlasUrl);
for (const [state, rowOffset] of [['attack', 8], ['hit', 16], ['run', 32]]) {
  tacticalFrames[state] = directedRows.map(row => Array.from({ length: 6 }, (_, frame) => {
    const texture = tacticalAtlas.clone();
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = texture.minFilter = T.NearestFilter;
    texture.generateMipmaps = false;
    texture.repeat.set(1 / 6, 1 / 40);
    texture.offset.set(frame / 6, (39 - row - rowOffset) / 40);
    const material = new T.SpriteMaterial({ map: texture, alphaTest: .12, transparent: true });
    if (state === 'run') {
      material.userData.runningPose = true;
      material.userData.footAnchor = 1 - rickFootline[directedRows.indexOf(row)][frame] / 96;
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          float peak = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          float armor = 1.0 - smoothstep(0.065, 0.34, peak);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(2.55, 2.15, 1.85), armor);
        `);
      };
    }
    return material;
  }));
}

const deployFrameTime = .11;
const spiderSummonFrames = 4;
const spiderPortalAnchors = [[60,76], [62,76], [63,78], [62,70], [63,73], [47,71], [46,76], [49,70]];
const factoryFrameTime = .17;
const factoryLaunchFrames = [0, 1, 4, 4, 4, 5];
const patrolDroneSize = 3;
const attackFrameDuration = obj => obj.kind === 'hero' ? actionFrameTime / rickCombatMultiplier : actionFrameTime;
function tacticalMaterial(obj, direction) {
  if (obj.isRepairing) return tacticalFrames.attack[direction][1 + Math.floor(time * 10) % 3];
  const deployFrame = Math.floor((time - (obj.deployAt ?? -1)) / deployFrameTime);
  if (obj.deploying && obj.deployKind === 'spider' && deployFrame < spiderSummonFrames)
    return supportFrames[2][direction][deployFrame];
  const hitFrame = Math.floor((time - (obj.hitAt ?? -1)) / actionFrameTime);
  const attackFrame = Math.floor((time - (obj.attackAt ?? -1)) / attackFrameDuration(obj));
  if (attackFrame === shotFrame && obj.firedAt === obj.attackAt) return tacticalFrames.attack[direction][shotFrame];
  if (hitFrame < 6) return tacticalFrames.hit[direction][Math.max(0, hitFrame)];
  if (attackFrame < 6) return tacticalFrames.attack[direction][Math.max(0, attackFrame)];
  if (obj.isMoving) {
    const phase = Math.floor(obj.gaitFrame ?? 0);
    return tacticalFrames.run[direction][runStrideFrames[phase % runStrideFrames.length]];
  }
  return tacticalFrames.run[direction][stoppedRunFrame];
}

const telecomTexture = new T.TextureLoader().load(telecomUrl);
telecomTexture.colorSpace = T.SRGBColorSpace;
telecomTexture.magFilter = T.NearestFilter;
telecomTexture.minFilter = T.NearestMipmapLinearFilter;
const telecomHeight = 32;
const telecomWidthMultiplier = 1.55;
const plazaHalfSize = 19.6;
const plazaDeckHeight = .19;
const telecomInfluenceRadius = 48;
const constructionPlots = [[-33, -11], [-33, -33], [33, -33], [-33, 33], [33, 33]];
const constructionPlotAt = (x, z) => constructionPlots.find(([cx, cz]) => Math.abs(cx - x) <= 8.8 && Math.abs(cz - z) <= 8.8);
let firstBreachAt;
const criticalTileColor = 0x4d303d;
const criticalEdgeColor = 0xbb7078;
const facilityTilePalette = {
  unmonitored: [criticalTileColor, criticalEdgeColor],
  monitored: [0x285e4c, 0x72dca7],
  damaged: [0x786837, 0xf1d16c],
  severe: [0x864928, 0xffa653],
  critical: [0x932e3a, 0xff6872]
};
const inTelecomPlaza = (x, z, margin = 0) => Math.max(Math.abs(x), Math.abs(z)) < plazaHalfSize + margin;
const telecomArtwork = { width: 1024, height: 1536, footX: 511.5, footY: 1519, topY: 15 };
const telecomPixelScale = telecomHeight / (telecomArtwork.footY - telecomArtwork.topY);
function surfaceHeightAt(x, z) {
  if (inTelecomPlaza(x, z)) {
    const absX = Math.abs(x), absZ = Math.abs(z);
    if ((absX >= 7.4 && absZ <= 2.25) || (absZ >= 7.4 && absX <= 2.25)) return .24;
    if (Math.abs(absX - 10.4) <= 7 && Math.abs(absZ - 10.4) <= 7) return plazaDeckHeight + .0225;
    return Math.max(absX, absZ) < plazaHalfSize - .35 ? .185 : .15;
  }
  if (constructionPlotAt(x, z)) return .025;
  return missionSites.some(site => site.kind !== 'hall' && !site.dead &&
    Math.abs(x - site.view.position.x) <= 9.6 && Math.abs(z - site.view.position.z) <= 9.6) ? .025 : 0;
}
const telecomPlinthHeight = .185;
const beaconCanvas = document.createElement('canvas');
beaconCanvas.width = beaconCanvas.height = 64;
const beaconContext = beaconCanvas.getContext('2d');
const beaconGradient = beaconContext.createRadialGradient(32, 32, 0, 32, 32, 32);
for (const [stop, alpha] of [[0, 1], [.28, .92], [.5, .35], [1, 0]])
  beaconGradient.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')');
beaconContext.fillStyle = beaconGradient;
beaconContext.fillRect(0, 0, 64, 64);
const beaconTexture = new T.CanvasTexture(beaconCanvas);
const contactShadowGeometry = new T.PlaneGeometry(1, 1);
const fixedShadowMaterial = new T.MeshBasicMaterial({
  map: beaconTexture, color: 0x040711, transparent: true, opacity: .54, depthWrite: false, polygonOffset: true,
  polygonOffsetFactor: -1, polygonOffsetUnits: -1
});
const mobileShadowSizes = {
  hero: [1.6, 1.2], spider: [2.05, 1.62], enemy: [2.65, 2.1], scorpion: [4.9, 3.45],
  repairBot: [3.25, 2.45], drone: [2.4, 1.65], relay: [3.45, 2.6], router: [4.1, 2.75], ship: [13, 8]
};
function contactShadow(parent, size, depth, dynamic = false) {
  const shadow = new T.Mesh(contactShadowGeometry, dynamic ? fixedShadowMaterial.clone() : fixedShadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .037;
  shadow.scale.set(size, depth, 1);
  shadow.raycast = () => {};
  shadow.userData.footprint = [size, depth];
  parent.add(shadow);
  return shadow;
}
function placeContactShadow(shadow, ground, offset, heading = 0) {
  const altitude = Math.max(0, offset.y - surfaceHeightAt(ground.x + offset.x, ground.z + offset.z));
  const dx = offset.x + altitude * .32;
  const dz = offset.z - altitude * .27;
  const [width, depth] = shadow.userData.footprint;
  const spread = 1 + altitude * .038;
  shadow.position.set(dx, surfaceHeightAt(ground.x + dx, ground.z + dz) + .017, dz);
  shadow.rotation.z = -heading;
  shadow.scale.set(width * spread, depth * spread, 1);
  shadow.material.opacity = .67 / (1 + altitude * .12);
}
const sceneOrigin = new T.Vector3();
const towerBeaconOffset = new T.Vector3();
const towerScreenOffset = new T.Vector3();
const ledLetters = {
  E: [31, 16, 16, 30, 16, 16, 31], C: [14, 17, 16, 16, 16, 17, 14],
  o: [0, 0, 14, 17, 17, 17, 14], r: [0, 0, 22, 25, 16, 16, 16],
  p: [0, 0, 30, 17, 30, 16, 16], ' ': [0, 0, 0, 0, 0, 0, 0]
};
function towerMarquee() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 20;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.generateMipmaps = false;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending }));
  sprite.renderOrder = 2;
  sprite.scale.set(292 * telecomPixelScale * telecomWidthMultiplier, 44 * telecomPixelScale, 1);
  sprite.raycast = () => {};
  return { canvas, context: canvas.getContext('2d'), sprite, frame: -1 };
}
function updateTowerMarquee(screen) {
  const frame = Math.floor(time * 5);
  if (screen.frame === frame) return;
  screen.frame = frame;
  const { context, canvas, sprite } = screen;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#34c9ff';
  context.shadowColor = '#148cff';
  context.shadowBlur = 2;
  const pitch = 56;
  for (let left = 14 - frame % pitch; left < canvas.width / 2; left += pitch) {
    [...'E Corp'].forEach((letter, index) => {
      ledLetters[letter].forEach((row, y) => {
        for (let x = 0; x < 5; x++) {
          if (row & (16 >> x)) context.fillRect((left + index * 6 + x) * 2, (y + 1) * 2, 2, 2);
        }
      });
    });
  }
  sprite.material.map.needsUpdate = true;
}
const towerBeaconColor = 0x2cffe5;
const damagedBeaconColor = 0xffc842;
const cityWindowLight = new T.MeshBasicMaterial({ color: damagedBeaconColor });

function telecomTower(group) {
  const platform = new T.Group();
  group.add(platform);
  const plazaSize = plazaHalfSize * 2;
  const tiles = { panels: [], edges: [] };
  group.userData.facilityTiles = tiles;
  mesh(platform, 'box', 0x2c3d55, 0, .075, 0, plazaSize, .15, plazaSize);
  mesh(platform, 'box', 0x18283e, 0, .16, 0, plazaSize - .7, .05, plazaSize - .7);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      tiles.panels.push(mesh(platform, 'box', criticalTileColor, x * 10.4, plazaDeckHeight, z * 10.4, 14, .045, 14));
      mesh(platform, 'box', cityWindowLight, x * 17.8, .23, z * 17.8, .85, .08, .85).castShadow = false;
      mesh(platform, 'box', cityWindowLight, x * 18.5, .22, z * 11.5, .10, .025, 12).castShadow = false;
      mesh(platform, 'box', cityWindowLight, x * 11.5, .22, z * 18.5, 12, .025, .10).castShadow = false;
    }
    mesh(platform, 'box', 0x34465f, x * 13.5, .22, 0, 12.2, .04, 4.5).castShadow = false;
    mesh(platform, 'box', 0x34465f, 0, .22, x * 13.5, 4.5, .04, 12.2).castShadow = false;
  }
  const uplink = new T.Mesh(
    new T.RingGeometry(.96, 1, 48),
    new T.MeshBasicMaterial({ color: damagedBeaconColor, transparent: true, depthWrite: false, side: T.DoubleSide })
  );
  uplink.rotation.x = -Math.PI / 2;
  uplink.position.y = .21;
  platform.add(uplink);
  platform.traverse(part => { part.raycast = () => {}; });
  group.userData.platform = platform;
  group.userData.uplink = uplink;
  const tower = new T.Sprite(new T.SpriteMaterial({ map: telecomTexture, alphaTest: .35, transparent: false }));
  const { width, height, footX, footY } = telecomArtwork;
  tower.center.set(footX / width, 1 - footY / height);
  tower.position.y = telecomPlinthHeight;
  tower.scale.set(width * telecomPixelScale * telecomWidthMultiplier, height * telecomPixelScale, 1);
  group.add(tower);
  group.userData.towerBody = tower;
  contactShadow(group, 9.4, 7.7).position.y = telecomPlinthHeight + .016;
  const screen = towerMarquee();
  group.userData.marquee = screen;
  group.add(screen.sprite);
  const influence = new T.Mesh(new T.RingGeometry(telecomInfluenceRadius - .13, telecomInfluenceRadius + .13, 96),
    new T.MeshBasicMaterial({ color: criticalEdgeColor, transparent: true, opacity: .48, depthWrite: false, side: T.DoubleSide }));
  influence.rotation.x = -Math.PI / 2;
  influence.position.y = .09;
  influence.raycast = () => {};
  group.userData.influence = influence;
  group.add(influence);
  const beaconMaterial = new T.SpriteMaterial({
    map: beaconTexture, color: towerBeaconColor, transparent: true, depthWrite: false, blending: T.AdditiveBlending
  });
  const beacons = [[512, 203, 1.35, 1.55], [512, 24, .48, .48], [614, 311, .54, .54], [385, 407, .50, .50], [512, 858, .72, .46]].map(([x, y, w, h]) => {
    const sprite = new T.Sprite(beaconMaterial);
    sprite.scale.set(w * telecomHeight / 12.6, h * telecomHeight / 12.6, 1);
    group.add(sprite);
    return { sprite, x: (x - footX) * telecomPixelScale * telecomWidthMultiplier, y: (footY - y) * telecomPixelScale };
  });
  group.userData.beacons = beacons;
  const emitter = new T.Sprite(buildingCell(new T.TextureLoader().load(orbitalCollarUrl), 1, 1, 0));
  emitter.scale.set(13, 13 / 3, 1);
  emitter.raycast = () => {};
  emitter.visible = false;
  group.add(emitter);
  group.userData.orbitalEmitter = emitter;
  group.userData.missileSilos = [[-10.4, -10.4], [10.4, 10.4]].map(([x, z]) => {
    const hatch = buildingSprite(group, siloFrames[0], 12.8, 1 - 605 / 887);
    hatch.position.set(x, surfaceHeightAt(x, z), z);
    hatch.raycast = () => {};
    hatch.visible = false;
    return { hatch, openUntil: 0 };
  });
}

function updateTelecomTower(obj) {
  const beacons = obj.view.userData.beacons;
  const emitter = obj.view.userData.orbitalEmitter;
  const screen = obj.view.userData.marquee;
  screen.sprite.visible = !obj.dead;
  obj.view.userData.influence.visible = !obj.dead;
  const silosOnline = !obj.dead && towerArmed();
  for (const silo of obj.view.userData.missileSilos) {
    silo.hatch.visible = silosOnline && !silo.destroyed;
    if (silosOnline) silo.hatch.material = siloFrames[time < silo.openUntil ? 1 : 0];
  }
  emitter.visible = !obj.dead && (orbitalLevel > 0 || silosOnline);
  if (obj.dead) {
    for (const { sprite } of beacons) sprite.visible = false;
    for (const part of obj.view.userData.platform.children)
      if (part.material === cityWindowLight) part.visible = false;
    obj.view.userData.uplink.visible = false;
    return;
  }
  const { footX, footY } = telecomArtwork;
  if (emitter.visible) {
    emitter.position.copy(towerScreenOffset.set(0, (footY - 382) * telecomPixelScale, .12).applyQuaternion(camera.quaternion));
    emitter.position.y += telecomPlinthHeight;
  }
  screen.sprite.position.copy(towerScreenOffset.set((511 - footX) * telecomPixelScale * telecomWidthMultiplier,
    (footY - 640) * telecomPixelScale, .07).applyQuaternion(camera.quaternion));
  screen.sprite.position.y += telecomPlinthHeight;
  updateTowerMarquee(screen);
  const damaged = obj.hp < maxHealth.hall;
  const light = beacons[0].sprite.material;
  const color = damaged ? damagedBeaconColor : towerBeaconColor;
  light.color.setHex(color);
  cityWindowLight.color.setHex(color);
  light.opacity = damaged ? .35 + .65 * (.5 + .5 * Math.sin(time * 8)) : 1;
  const uplink = obj.view.userData.uplink;
  const pulse = (time * (damaged ? .36 : .57)) % 1;
  uplink.scale.setScalar(2.65 + pulse * 2.95);
  uplink.material.color.setHex(color);
  uplink.material.opacity = .55 * (1 - pulse);
  for (const { sprite, x, y } of beacons) {
    sprite.position.copy(towerBeaconOffset.set(x, y, .04).applyQuaternion(camera.quaternion));
    sprite.position.y += telecomPlinthHeight;
  }
}

function buildingCell(atlas, columns, rows, index) {
  const frame = spriteCell(atlas, columns, rows, index % columns, Math.floor(index / columns));
  frame.alphaTest = .3;
  frame.depthWrite = true;
  return frame;
}
function buildingSprite(group, frame, size, ground = .1) {
  const sprite = new T.Sprite(frame);
  sprite.center.set(.5, ground);
  sprite.scale.set(size, size, 1);
  group.add(sprite);
  return sprite;
}
const armoredAtlas = new T.TextureLoader().load(armoredMechaUrl);
const octopusAtlas = new T.TextureLoader().load(octopusMechaUrl);
const mechaDesigns = [
  { size: 9, reach: 5.8, damage: 14, feet: [.11, .12, .11, .118, .117, .117],
    frames: Array.from({ length: 6 }, (_, index) => buildingCell(armoredAtlas, 3, 2, index)) },
  { size: 29, reach: 11, damage: 42, speed: 10 },
  { size: 15, reach: 7.2, damage: 22, speed: 5.5, feet: [.19, .21, .21, .19, .21, .20],
    frames: Array.from({ length: 6 }, (_, index) => buildingCell(octopusAtlas, 3, 2, index)) }
];
const bossFacing = [[0, 0], [1, 3], [1, 2], [1, 1], [1, 0], [0, 3], [0, 2], [0, 1]];
const bossFeet = {
  larva: [
    [.08, .15, .223, .18, .133, .18, .263, .20, .19, .223, .25, .183, .15, .20, .263, .247],
    [.083, .117, .223, .203, .10, .16, .267, .213, .107, .153, .253, .257, .157, .187, .277, .223]
  ],
  beetle: [
    [.067, .083, .113, .107, .21, .173, .21, .187, .143, .15, .187, .153, .22, .21, .233, .20],
    [.107, .077, .107, .083, .203, .203, .233, .233, .213, .20, .20, .207, .273, .26, .273, .27]
  ]
};
const bossPoses = Object.fromEntries(Object.entries({
  larva: [larvaWestUrl, larvaEastUrl], beetle: [beetleWestUrl, beetleEastUrl]
}).map(([form, urls]) => {
  const atlases = urls.map(url => new T.TextureLoader().load(url));
  return [form, bossFacing.map(([atlas, column]) => Array.from({ length: 4 }, (_, row) => ({
    material: buildingCell(atlases[atlas], 4, 4, row * 4 + column),
    foot: bossFeet[form][atlas][row * 4 + column] ?? .13
  })))];
}));
const chargeAtlases = [beetleChargeWestUrl, beetleChargeEastUrl].map(url => new T.TextureLoader().load(url));
const chargeFeet = [
  [.15, .133, .15, .15, .103, .127, .233, .17, .133, .147, .173, .22, .207, .227, .24, .197],
  [.143, .103, .147, .113, .193, .24, .23, .237, .25, .307, .333, .343, .32, .313, .343, .343]
];
const chargePoses = bossFacing.map(([atlas, column]) => Array.from({ length: 4 }, (_, row) => ({
  material: buildingCell(chargeAtlases[atlas], 4, 4, row * 4 + column),
  foot: chargeFeet[atlas][row * 4 + column]
})));
const beetleDesign = { size: 36, reach: 13, damage: 55, speed: 13, hull: 1650, shield: 620 };
const ordnanceAtlas = new T.TextureLoader().load(ordnanceUrl);
const cocoonPose = { material: buildingCell(ordnanceAtlas, 2, 2, 3), foot: .097 };
// The ordnance atlas has 2:1 cells. Scale the planes to match the art.
const missileVisuals = Object.fromEntries(Object.entries({ silo: 5.6, interceptor: 4, hostile: 5 }).map(([kind, size], index) => {
  const frame = buildingCell(ordnanceAtlas, 2, 2, index);
  if (index < 2) {
    frame.map.offset.y += .024;
    frame.map.repeat.y -= .024;
  }
  const angles = Array.from({ length: 16 }, (_, facing) => {
    const material = frame.clone();
    material.rotation = facing * Math.PI / 8;
    return material;
  });
  return [kind, { angles, size }];
}));
function missileSprite(kind, from) {
  const { angles, size } = missileVisuals[kind];
  const sprite = new T.Sprite(angles[0]);
  sprite.userData.missileKind = kind;
  sprite.scale.set(size, size * .5, 1);
  sprite.position.copy(from);
  return sprite;
}
function aimMissile(sprite, target) {
  const { x, y, z } = sprite.position;
  const dx = target.x - x, dy = target.y - y, dz = target.z - z;
  const axis = camera.matrixWorld.elements;
  const angle = Math.atan2(dx * axis[4] + dy * axis[5] + dz * axis[6], dx * axis[0] + dy * axis[1] + dz * axis[2]);
  sprite.material = missileVisuals[sprite.userData.missileKind].angles[(Math.round(angle * 8 / Math.PI) + 16) % 16];
}
const mechaSweepGeometry = new T.RingGeometry(.83, 1, 44, 1, 0, Math.PI * 1.45);
const mechaStepSequence = [0, 1, 2, 1];
const specialtyAtlas = new T.TextureLoader().load(specialtyTurretsUrl);
const specialtyTurretFrames = {
  machineGun: buildingCell(specialtyAtlas, 2, 1, 0),
  antiAir: buildingCell(specialtyAtlas, 2, 1, 1)
};
const offAtlas = new T.TextureLoader().load(buildingsOffUrl);
const siloAtlas = new T.TextureLoader().load(missileSiloUrl);
const siloFrames = [0, 1].map(index => buildingCell(siloAtlas, 2, 1, index));
const turretAtlas = new T.TextureLoader().load(turretRotationUrl);
const turretFrames = Array.from({ length: 8 }, (_, index) => {
  const frame = buildingCell(turretAtlas, 4, 2, index);
  return [1, 2, 3, 6].includes(index) ? mirroredMaterial(frame) : frame;
});
const turretGround = direction => direction < 4 ? .167 : .169;
const turretDamagedFrames = turretFrames.map(frame => {
  const damaged = frame.clone();
  damaged.color.setHex(0xb98383);
  return damaged;
});
const turretOff = turretFrames[0].clone();
turretOff.color.setHex(0x515666);
const districtAtlas = new T.TextureLoader().load(districtBuildingsUrl);
const districtFrames = Array.from({ length: 6 }, (_, index) => buildingCell(districtAtlas, 3, 2, index));
const districtGround = [.07, .07, .076, .127, .109, .111];
const factoryGround = .113;
const offlineFacilityGround = [.101, .135, .126, .097];
const districtOff = districtFrames.slice(0, 4).map(frame => {
  const dark = frame.clone();
  dark.color.setHex(0x505967);
  return dark;
});
const serviceSites = {
  clinic: { frame: 4, color: 0x78ffc5, radius: 6, rate: 24, kinds: ['hero'], description: 'Clínica de campo · Cura a Rick en el área verde.' },
  workshop: { frame: 5, color: 0xffb676, radius: 6, rate: 17, kinds: ['spider', 'drone', 'relay', 'router', 'scorpion', 'repairBot'], description: 'Taller de refacciones · Repara robots en el área naranja.' }
};
const serviceRingGeometry = new T.RingGeometry(.97, 1, 64);
const canRestore = (service, unit) => service.kinds.includes(unit.kind);

function addServiceRing(group, radius, color) {
  const ring = new T.Mesh(serviceRingGeometry, new T.MeshBasicMaterial({
    color, side: T.DoubleSide, transparent: true, opacity: .28, depthWrite: false
  }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  ring.position.y = .045;
  ring.scale.setScalar(radius);
  ring.raycast = () => {};
  group.add(ring);
  group.userData.serviceRing = ring;
}
const laboratoryFrame = buildingCell(new T.TextureLoader().load(researchLabUrl), 1, 1, 0);
function updatePulseTower(tower) {
  const direction = facingDirection(tower);
  const damaged = tower.hp < maxHealth.tower / 2;
  const sprite = tower.view.userData.turret;
  sprite.material = tower.view.userData.powerLost ? turretOff : (damaged ? turretDamagedFrames : turretFrames)[direction];
  sprite.center.y = turretGround(tower.view.userData.powerLost ? 0 : direction);
}
const resourceAtlas = new T.TextureLoader().load(resourceDepositsUrl);
const logisticsAtlas = new T.TextureLoader().load(logisticsUrl);
const workshopFrame = buildingCell(logisticsAtlas, 3, 2, 0);
function mirroredMaterial(frame) {
  const copy = frame.clone();
  copy.map = frame.map.clone();
  copy.map.offset.x += copy.map.repeat.x;
  copy.map.repeat.x *= -1;
  return copy;
}
function poseCells(url, grounds, height, aspect = 1) {
  const atlas = new T.TextureLoader().load(url);
  return grounds.map((ground, index) => ({ material: buildingCell(atlas, 4, 2, index), ground, height, width: height * aspect }));
}
function applyPose(sprite, pose) {
  sprite.material = pose.material;
  sprite.center.set(.5, pose.ground);
  sprite.scale.set(pose.width, pose.height, 1);
}
function gaitPose(sprite, phase) {
  sprite.center.x += .015 * Math.sin(phase * 2 * Math.PI);
}
const beetleDirections = poseCells(beetleDirectionsUrl, [.165, .233, .26, .181, .135, .205, .237, .19], 4.9);
const mantisDirections = poseCells(mantisDirectionsUrl, [.14, .153, .169, .153, .155, .169, .169, .16], 4.8);
const enemyDesigns = Object.fromEntries(Object.entries({ beetle: beetleUrl, mantis: mantisUrl }).map(([kind, url]) => {
  const atlas = new T.TextureLoader().load(url);
  const frames = Array.from({ length: 6 }, (_, index) => buildingCell(atlas, 3, 2, index));
  const mirrored = frames.map(mirroredMaterial);
  return [kind, { frames, mirrored, size: kind === 'beetle' ? 4.9 : 5.1, ground: kind === 'beetle' ? .235 : .2 }];
}));
const crawlerGaits = poseCells(crawlerGaitUrl, [.158, .166, .162, .166, .219, .223, .223, .219], 6.1, .75);
for (const pose of crawlerGaits.slice(4)) {
  pose.height = 5.15;
  pose.width = pose.height * .75;
}
const crawlerGaitsLeft = crawlerGaits.map(pose => ({ ...pose, material: mirroredMaterial(pose.material) }));
const crawlerDesigns = {
  scorpion: { poses: poseCells(scorpionUrl, [.102, .124, .14, .163, .133, .149, .137, .122], 5.8), gaitStart: 0 },
  repairBot: { poses: poseCells(repairBotUrl, [.138, .147, .16, .147, .151, .167, .167, .16], 4.7), gaitStart: 4 }
};
const dropship = buildingSprite(scene, buildingCell(new T.TextureLoader().load(dropshipUrl), 1, 1, 0), 21);
dropship.scale.y = 14;
dropship.center.set(.5, .5);
dropship.material.depthTest = false;
dropship.material.depthWrite = false;
dropship.material.transparent = true;
dropship.renderOrder = 30;
dropship.visible = false;
const dropshipShadow = contactShadow(scene, ...mobileShadowSizes.ship, true);
dropshipShadow.visible = false;
let dropWave;
const dropApproachTime = 2.25;
const dropInterval = .52;
const dropFallTime = .95;
const dropDepartureTime = 3.3;
const dropshipHull = 100;
function sizeDropship(wave) {
  const { count, mechaVariant, siegeMechas } = wave;
  const beetles = Math.floor((count + Number(waves % 2 !== 0)) / 2);
  // Summing areas lets small passengers share deck space without shrinking the bay for a heavy unit.
  let passengerArea = mechaVariant ? count * mechaDesigns[mechaVariant.design].size ** 2
    : beetles * enemyDesigns.beetle.size ** 2 + (count - beetles) * enemyDesigns.mantis.size ** 2;
  if (siegeMechas) {
    for (const variant of mechaVariants.slice(0, 3)) passengerArea += mechaDesigns[variant.design].size ** 2;
  }
  const width = 7 + 1.55 * Math.sqrt(passengerArea);
  const height = width * 2 / 3;
  dropship.scale.set(width, height, 1);
  dropshipShadow.userData.footprint = mobileShadowSizes.ship.map(size => size * width / 21);
  wave.hoverHeight = Math.max(17, height * .52 + 10);
  dropship.visible = true;
}
function dropshipHatch() {
  return new T.Vector3(0, -dropship.scale.y * (3.4 / 14), .04)
    .applyQuaternion(camera.quaternion).add(dropship.position);
}
const resourceCatalog = {
  chips: { label: 'chips', cell: [0, 0], site: 'researchLab' },
  energy: { label: 'energía', cell: [1, 0], site: 'generator' },
  alloy: { label: 'aleación', cell: [2, 1], site: 'droneFactory' },
  rareEarth: { label: 'tierras raras', cell: [1, 1], site: 'droneFactory' },
  uranium: { label: 'mineral nuclear', cell: [2, 0], site: 'nuclearPlant' },
  salvage: { label: 'restos', cell: [0, 1], site: 'researchLab' }
};
const resourceSprites = new Map(Object.entries(resourceCatalog).map(([kind, {cell: [column, row]}]) => {
  const spriteMaterial = kind === 'salvage' ? spriteCell(logisticsAtlas, 3, 2, 1, 1) : spriteCell(resourceAtlas, 3, 2, column, row);
  spriteMaterial.alphaTest = .24;
  return [kind, spriteMaterial];
}));
const dropshipWreckMaterial = buildingCell(new T.TextureLoader().load(dropshipWreckUrl), 1, 1, 0);
function dropshipWreckModel() {
  const wreck = new T.Group();
  const sprite = buildingSprite(wreck, dropshipWreckMaterial, 11.6, .095);
  sprite.scale.y *= 846 / 1860;
  return wreck;
}
const aircraftPoses = {
  relay: poseCells(relayUrl, [.181, .178, .176, .178, .184, .185, .18, .183], 4),
  router: poseCells(routerUrl, [.183, .181, .178, .18, .18, .185, .18, .182], 4.8)
};
function model(kind) {
  const g = new T.Group();
  if (resourceSprites.has(kind)) {
    const deposit = new T.Sprite(resourceSprites.get(kind));
    deposit.center.set(.5, .16);
    deposit.scale.set(3.6, 3.6, 1);
    g.add(deposit);
  } else if (kind === 'hall') {
    telecomTower(g);
  } else if (kind === 'tower') {
    g.userData.turret = buildingSprite(g, turretFrames[0], 7, turretGround(0));
  } else if (specialtyTurretFrames[kind]) {
    const turret = buildingSprite(g, specialtyTurretFrames[kind], 7.8, .072);
    turret.scale.x *= 960 / 819;
    g.userData.turret = turret;
  } else if (kind === 'researchLab') {
    g.userData.serviceSprite = buildingSprite(g, laboratoryFrame, 10.5, .104);
    addServiceRing(g, 4.7, 0xcb94ff);
  } else if (serviceSites[kind]) {
    const { frame, radius, color } = serviceSites[kind];
    g.userData.serviceSprite = kind === 'workshop' ? buildingSprite(g, workshopFrame, 9.2, .121) :
      buildingSprite(g, districtFrames[frame], 9.2, districtGround[frame]);
    addServiceRing(g, radius, color);
  } else if (crawlerDesigns[kind]) {
    const pose = crawlerDesigns[kind].poses[0];
    g.userData.sprite = new T.Sprite(pose.material);
    applyPose(g.userData.sprite, pose);
    g.add(g.userData.sprite);
  } else {
    const sprite = new T.Sprite(aircraftPoses[kind]?.[0].material ?? (kind === 'hero' ? tacticalFrames.run[0][stoppedRunFrame] : kind === 'spider' ? spiderFrames[0][0][0] : kind === 'drone' ? supportFrames[0][0][0] : enemyDesigns.beetle.frames[0]));
    const size = kind === 'hero' ? rickSpriteSize : kind === 'spider' ? spiderSpriteSize :
      kind === 'drone' ? patrolDroneSize : kind === 'router' ? 4.8 : kind === 'relay' ? 4 : 3.6;
    sprite.center.set(.5, standingSpriteAnchor);
    sprite.scale.set(size, size, 1);
    g.add(sprite);
    g.userData.sprite = sprite;
  }
  return g;
}

const healthGeometry = new T.PlaneGeometry(1, 1);
const healthBack = new T.MeshBasicMaterial({ color: 0x2e332b });
const healthFill = new T.MeshBasicMaterial({ color: 0x8bd78e });
const selectedHealthFill = new T.MeshBasicMaterial({ color: 0xffd584 });
const offlineHealthFill = new T.MeshBasicMaterial({ color: 0x97aaff });
const maxHealth = { hero: Math.round(worker.hp * rickCombatMultiplier), spider: worker.hp, drone: worker.hp, relay: worker.hp, router: worker.hp,
  scorpion: 130, repairBot: 110, enemy: 50, tower: 190, machineGun: 165, antiAir: 180, hall: 350, clinic: 210, workshop: 210, dataCenter: 230, droneFactory: 230,
  nuclearPlant: 230, generator: 230, radio: 230, researchLab: 230 };
function add(kind, x, z, view = model(kind)) {
  const obj = { kind, view, hp: maxHealth[kind], cooldown: 0, amount: 90 };
  obj.view.position.set(x, 0, z);
  obj.view.traverse(part => { part.userData.entity = obj; });
  if (!obj.view.parent) scene.add(obj.view);
  if (isMobile(obj)) {
    obj.shadow = contactShadow(view, ...mobileShadowSizes[kind], true);
  } else if (kind !== 'hall') {
    const sprite = view.userData.serviceSprite ?? view.userData.turret ?? view.children[0];
    const width = sprite.scale.x * (resourceSprites.has(kind) ? .53 : .83);
    obj.shadow = contactShadow(view, width, width * .73);
    obj.shadow.position.y = surfaceHeightAt(x, z) + .017;
    sprite.position.y = surfaceHeightAt(x, z);
  }
  if (obj.hp) {
    obj.bar = new T.Group();
    const backdrop = new T.Mesh(healthGeometry, healthBack);
    backdrop.scale.set(1.6, .19, 1);
    obj.fill = new T.Mesh(healthGeometry, healthFill);
    obj.fill.position.z = .02;
    obj.bar.add(backdrop, obj.fill);
    scene.add(obj.bar);
  }
  objects.push(obj);
  if (infrastructure.includes(kind)) {
    missionSites.push(obj);
    if (kind !== 'hall') {
      obj.shadow.position.y = surfaceHeightAt(x, z) + .017;
      view.userData.serviceSprite.position.y = surfaceHeightAt(x, z);
      const tile = mesh(obj.view, 'box', criticalTileColor, 0, .012, 0, 19.2, .025, 19.2);
      tile.castShadow = false;
      tile.raycast = () => {};
      view.userData.facilityTiles = { panels: [tile], edges: [] };
      for (const edge of [-9.1, 9.1]) {
        const horizontal = mesh(obj.view, 'box', criticalEdgeColor, 0, .033, edge, 18.2, .02, .11);
        const vertical = mesh(obj.view, 'box', criticalEdgeColor, edge, .033, 0, .11, .02, 18.2);
        horizontal.castShadow = vertical.castShadow = false;
        horizontal.raycast = vertical.raycast = () => {};
        view.userData.facilityTiles.edges.push(horizontal, vertical);
      }
    }
  }
  return obj;
}
const pos = obj => obj.view.position;
const isResource = obj => resourceSprites.has(obj?.kind);
const isSheltered = obj => obj?.refuge?.until !== undefined;
const isProtected = obj => isSheltered(obj) || !!obj?.stationedAt;
const isMobile = obj => isRobot(obj) || ['hero', 'enemy'].includes(obj?.kind);
const isOwn = obj => !!obj && !isResource(obj) && !isHostile(obj) && !isProtected(obj);
function remove(obj) {
  obj.dead = true;
  if (isMobile(obj)) obj.shadow?.material.dispose();
  for (const resident of objects)
    if (resident.stationedAt === obj || resident.garrisonTarget === obj) releaseStationedUnit(resident);
  if (obj.kind === 'hero' && obj !== rick && !rick.dead) {
    const pending = pendingRickDeployments(obj);
    if (pending.length) (rick.deployQueue ??= []).push(...pending);
  }
  if (obj.kind === 'hall') updateTelecomTower(obj);
  else scene.remove(obj.view);
  if (obj.bar) scene.remove(obj.bar);
  for (const key of ['link', 'contactLink', 'rickLink']) {
    const link = obj[key];
    if (!link) continue;
    scene.remove(link);
    link.geometry.dispose();
    link.userData.pulses.geometry.dispose();
  }
  objects.splice(objects.indexOf(obj), 1);
  if (selection.includes(obj)) selectUnits(selection.filter(unit => unit !== obj));
  if (obj.kind === 'drone' && obj.hp <= 0) launchDroneReserve(obj.monitor?.structure);
}
const ring = new T.Mesh(new T.RingGeometry(.95, 1.03, 64), new T.MeshBasicMaterial({ color: 0xffd584, side: T.DoubleSide }));
ring.rotation.x = -Math.PI / 2;
ring.visible = false;
scene.add(ring);
const groupRings = [];
const rangeGeometry = new T.RingGeometry(.985, 1, 64);
const monitoringRing = new T.Mesh(
  rangeGeometry,
  new T.MeshBasicMaterial({ color: 0x69f8df, side: T.DoubleSide, transparent: true, opacity: .48 })
);
monitoringRing.rotation.x = -Math.PI / 2;
monitoringRing.visible = false;
monitoringRing.raycast = () => {};
const selectionRangeRings = [monitoringRing];
scene.add(monitoringRing);
const hasDuty = unit => !!(unit.guard || unit.airPatrol?.perimeter || unit.airPatrol?.fireBelt);
const delegatedUnit = unit => isRobot(unit) && (systemsRestarting(unit) ||
  unit.stationedAt || unit.garrisonTarget || unit.contingencySite ||
  !hasDuty(unit) && (unit.monitor || relayOnline(unit.commandRelay)));
function selectUnits(units, announce = true) {
  selection = units.filter(unit => !delegatedUnit(unit));
  selected = selection[0] || null;
  for (const button of $('unit-shortcuts').querySelectorAll('button')) {
    const kind = button.dataset.unit ?? 'hero';
    button.setAttribute('aria-pressed', String(selection.some(unit => unit.kind === kind)));
  }
  if (!announce) return;
  if (selection.length > 1) show(selection.length + ' unidades seleccionadas');
  else if (selected) show(selected === researchLab
    ? 'Laboratorio · Entrega chips aquí para desbloquear mejoras.'
    : selected.refund ? 'Restos propios · Una araña puede llevarlos al laboratorio y recuperar su costo.'
      : selected.empCore ? 'Núcleo del mecha rojo · Llévalo al laboratorio para investigar EMP táctico.'
      : serviceSites[selected.kind]?.description ?? kinds[selected.kind]);
}
function select(obj) {
  selectUnits(obj ? [obj] : []);
}
function show(text) { $('status').textContent = text; }
let networkLossUntil = 0;
function showNetworkLoss(kind) {
  const message = kind === 'router'
    ? 'Router perdido. Sugerencia: puedes guarecer su reemplazo en la torre E para mantener conectada la defensa robótica.'
    : 'Switch perdido. Sugerencia: puedes guarecer su reemplazo en el edificio que quieras proteger para coordinar a los robots contra los bugs.';
  const notice = $('network-loss');
  notice.textContent = message + ' Selección y clic derecho para guarecer.';
  notice.hidden = false;
  networkLossUntil = time + 15;
}
function lights(world) {
  world.add(new T.HemisphereLight(0xb4c8ff, 0x472056, 2.35));
  const sun = new T.DirectionalLight(0x8ebaff, 2.5);
  sun.position.set(-32, 56, 29);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { top: 75, bottom: -75, left: -75, right: 75, far: 155 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .12;
  world.add(sun);
}
lights(scene);
let seed = 19;
const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
const landscape = new T.Group();
const cityBuildings = [];
const rooftopBeacons = [];
const animatedFacilities = [];
const facilityLots = new Map([
  ['-33,11', ['dataCenter', dataCenterUrl, 1, 12.5, .135]],
  ['-11,33', ['droneFactory', droneFactoryUrl, null, 12.5, factoryGround, [[0, 0], [-6, 0], [-9, 0], [0, 4], [-6, 4], [-9, 4]]]],
  ['11,-33', ['nuclearPlant', nuclearPlantUrl, 2, 15, .139]],
  ['33,-11', ['generator', powerGeneratorUrl, 0, 13.5, .119]],
  ['33,11', ['radio', radioStationUrl, 3, 13.8, .064, [[0, 0], [-7, 0], [-15, 0], [0, 0], [-7, 0], [-15, 0]]]],
]);
const serviceDrones = [
  { x: -10, z: -5, width: 13, depth: 5, phase: .4 },
  { x: 12, z: -11, width: 7, depth: 12, phase: 2.1 },
  { x: 4, z: 16, width: 19, depth: 4, phase: 4.5 },
].map(route => {
  const sprite = new T.Sprite(supportFrames[0][0][0]);
  sprite.scale.set(1.95, 1.95, 1);
  landscape.add(sprite);
  const shadow = contactShadow(landscape, 1.6, 1.15, true);
  return { ...route, sprite, shadow };
});
scene.add(landscape);
mesh(landscape, 'box', 0x26263b, 0, -.65, 0, 132, 1.3, 132);
for (const line of [-44, -22, 0, 22, 44]) {
  const spans = line === 0 ? [[-43, 46], [43, 46]] : [[0, 130]];
  for (const [midpoint, length] of spans) {
    mesh(landscape, 'box', 0x151727, line, -.013, midpoint, 4.8, .042, length).castShadow = false;
    mesh(landscape, 'box', 0x151727, midpoint, -.012, line, length, .042, 4.8).castShadow = false;
  }
  for (let z = -60; z <= 61; z += 5) {
    if (line === 0 && Math.abs(z) < plazaHalfSize) continue;
    mesh(landscape, 'box', 0x4d6a94, line, .012, z, .095, .025, 1.8).castShadow = false;
  }
}
const fieldServices = new Map([['-11,-33', 'clinic'], ['11,33', 'researchLab']]);
for (const x of [-53, -33, -11, 11, 33, 53]) for (const z of [-53, -33, -11, 11, 33, 53]) {
  if (inTelecomPlaza(x, z) || fieldServices.has(x + ',' + z)) continue;
  if (constructionPlotAt(x, z)) {
    const plot = mesh(landscape, 'box', 0x243943, x, .0125, z, 17.6, .025, 17.6);
    plot.castShadow = false;
    for (const sign of [-1, 1]) for (const cross of [-1, 1]) {
      mesh(landscape, 'box', 0x54767c, x + sign * 7.6, .03, z + cross * 8.1, 1.3, .012, .12).castShadow = false;
      mesh(landscape, 'box', 0x54767c, x + sign * 8.2, .03, z + cross * 7.5, .12, .012, 1.3).castShadow = false;
    }
    continue;
  }
  const districtVariant = Math.floor(random() * districtOff.length);
  const building = new T.Group();
  building.position.set(x, 0, z);
  landscape.add(building);
  cityBuildings.push(building);
  const deposit = ['chips', 'energy', 'alloy'][Math.floor(random() * 3)];
  add(deposit, x + 5.3, z + 6.4);
  const lot = facilityLots.get(x + ',' + z);
  if (lot) {
    const [kind, url, offIndex, size, ground, frameOffsets] = lot;
    const atlas = new T.TextureLoader().load(url);
    const frames = Array.from({ length: 6 }, (_, index) => buildingCell(atlas, 3, 2, index));
    if (kind === 'droneFactory') {
      // Replace the painted aircraft above the open factory with the actual battle sprite.
      frames[4].onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec2 tileUV = fract(vMapUv * vec2(3.0, 2.0));
          if (tileUV.x > 390.0 / 512.0 && tileUV.y > 1.0 - 80.0 / 512.0) discard;
        `);
      };
    }
    const off = offIndex === null ? frames[0].clone() : buildingCell(offAtlas, 4, 2, offIndex);
    if (offIndex === null) off.color.setHex(0x64666b);
    const sprite = buildingSprite(building, frames[0], size, ground);
    building.userData.serviceSprite = sprite;
    const facility = add(kind, x, z, building);
    animatedFacilities.push({ facility, sprite, frames, off, ground, offGround: offlineFacilityGround[offIndex] ?? ground, frameOffsets, phase: animatedFacilities.length });
    continue;
  }
  const size = [14.4, 13.6, 11.8, 13][districtVariant];
  const sprite = buildingSprite(building, districtFrames[districtVariant], size, districtGround[districtVariant]);
  building.userData.districtSprite = { sprite, off: districtOff[districtVariant] };
  contactShadow(building, size * .82, size * .62);
  if (Math.abs(x) + Math.abs(z) <= 44) {
    const beacon = new T.Sprite(new T.SpriteMaterial({
      map: beaconTexture, transparent: true, depthWrite: false, blending: T.AdditiveBlending
    }));
    beacon.position.set(3.9, .48, 3.9);
    beacon.scale.set(1.7, 1.7, 1);
    building.add(beacon);
    rooftopBeacons.push({ beacon, phase: (x + 2 * z) * .15 });
  }
}
for (const [kind, x, z] of [
  ['chips', -15, -24], ['chips', 15, 24], ['alloy', -16, 24], ['alloy', -26, 14],
  ['energy', 25, -17], ['energy', 25, 15], ['rareEarth', -26, -14], ['rareEarth', 25, 23],
  ['uranium', 16, -27], ['uranium', 5, -39]
]) add(kind, x, z);
const hall = add('hall', 0, 0);
hall.hp = 140;
for (const [plot, kind] of fieldServices) add(kind, ...plot.split(',').map(Number));
const researchLab = missionSites.find(site => site.kind === 'researchLab');
const labResearchPulse = new T.Sprite(new T.SpriteMaterial({
  map: beaconTexture, color: 0xffa33f, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false
}));
labResearchPulse.position.y = 5.4;
labResearchPulse.raycast = () => {};
labResearchPulse.visible = false;
researchLab.view.add(labResearchPulse);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const civilianAtlases = [civilianFrontUrl, civilianBackUrl].map(url => new T.TextureLoader().load(url));
const civilianDirections = [[0, 0], [1, 3], [1, 2], [1, 1], [1, 0], [0, 3], [0, 2], [0, 1]];
const civilianPalettes = [
  [null, null], [0x58a3ff, 0xd4a068], [0xbe5571, 0x7d5450],
  [0x77c996, 0x373137], [0xbb92e4, 0xbbbbb8]
];
const civilianFrames = civilianPalettes.map(([jacket, hair]) => civilianDirections.map(([atlas, column]) =>
  [0, 1].map(row => {
    const material = spriteCell(civilianAtlases[atlas], 4, 2, column, row);
    material.alphaTest = .35;
    if (jacket === null) return material;
    material.onBeforeCompile = shader => {
      shader.uniforms.jacketColor = { value: new T.Color(jacket) };
      shader.uniforms.hairColor = { value: new T.Color(hair) };
      shader.fragmentShader = 'uniform vec3 jacketColor; uniform vec3 hairColor;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 pixel = diffuseColor.rgb;
        float localY = fract(vMapUv.y * 2.0);
        if (localY < 0.76 && pixel.r > 0.09 && pixel.g > pixel.b * 2.9 && pixel.r > pixel.g * 1.35) {
          diffuseColor.rgb = jacketColor * (0.34 + pixel.r * 1.65);
        } else if (localY > 0.77 && pixel.r < 0.18 && pixel.r > pixel.b * 1.2) {
          diffuseColor.rgb = hairColor * (0.30 + pixel.r * 3.3);
        }
      `);
    };
    return material;
  })));
const civilianStep = new T.Vector3();
const civilians = cityBuildings.filter(building => building.userData.districtSprite).filter((_, index) => index % 2 === 0).map((home, index) => {
  const frames = civilianFrames[index % civilianFrames.length];
  const view = new T.Group();
  const sprite = new T.Sprite(frames[0][0]);
  sprite.center.set(.5, .06);
  sprite.scale.setScalar(2.3);
  sprite.raycast = () => {};
  view.add(sprite);
  const shadow = contactShadow(view, .9, .75);
  shadow.raycast = () => {};
  scene.add(view);
  const door = home.position.clone().add(new T.Vector3(2.4, 0, 3.5));
  const sidewalk = home.position.clone().add(new T.Vector3(index % 2 ? 7.1 : -6.8, 0, 6.6));
  view.position.copy(sidewalk);
  return { view, door, sidewalk, frames, sprite, index, shelterUntil: 0 };
});
function updateCivilians(dt) {
  const enemies = objects.filter(unit => isHostile(unit) && !unit.dead && !unit.drop);
  const districtAlert = mechaBattle() || time < nextMechaAssault && mechaAssault > 0 && Number.isFinite(nextMechaAssault);
  const cameraBasis = camera.matrixWorld.elements;
  for (const civilian of civilians) {
    const { view, door, sidewalk, sprite, frames, index } = civilian;
    const threatened = districtAlert || enemies.some(enemy => pos(enemy).distanceToSquared(door) < 21 ** 2);
    if (threatened) civilian.shelterUntil = time + 5;
    const shelter = time < civilian.shelterUntil;
    const to = shelter ? door : sidewalk;
    civilianStep.subVectors(to, view.position);
    const distance = civilianStep.length();
    view.visible = !shelter || distance > .25;
    if (distance <= .2) continue;
    const sx = civilianStep.x * cameraBasis[0] + civilianStep.z * cameraBasis[2];
    const sy = civilianStep.x * cameraBasis[4] + civilianStep.z * cameraBasis[6];
    const direction = T.MathUtils.euclideanModulo(Math.round(Math.atan2(sx, -sy) * 4 / Math.PI), 8);
    const stride = Math.floor(time * (shelter ? 9 : 5) + index) % 2;
    sprite.material = frames[direction][stride];
    sprite.center.y = direction >= 1 && direction <= 4 ? .08 : .06;
    view.position.addScaledVector(civilianStep, Math.min(distance, dt * (shelter ? 7.4 : 3.1)) / distance);
  }
}
const droneFactory = missionSites.find(site => site.kind === 'droneFactory');
const factoryLaunchShadow = contactShadow(scene, ...mobileShadowSizes.drone, true);
factoryLaunchShadow.visible = false;
const factoryLaunchDrone = new T.Sprite(supportFrames[0][3][0]);
factoryLaunchDrone.center.set(.5, standingSpriteAnchor);
factoryLaunchDrone.scale.set(patrolDroneSize, patrolDroneSize, 1);
factoryLaunchDrone.visible = false;
scene.add(factoryLaunchDrone);
const siteByKind = new Map(missionSites.map(site => [site.kind, site]));
const rick = add('hero', 1, 11);
select(rick);
show('Resiste diez oleadas. Repara la torre y despliega defensas.');

function updateResearchSignal(now) {
  const active = armamentPhase && !armamentSeen && !researchLab.dead && !ended;
  labResearchPulse.visible = active;
  $('open-lab').classList.toggle('research-ready', active);
  if (!active) return;
  const pulse = reducedMotion.matches ? .7 : .5 + .5 * Math.sin(now * Math.PI / 650);
  labResearchPulse.scale.set(12 + pulse * 4, 8 + pulse * 5, 1);
  labResearchPulse.material.opacity = .55 + pulse * .45;
}
function updateCityAmbience() {
  for (const { facility, sprite, frames, off, ground, offGround, frameOffsets, phase } of animatedFacilities) {
    const powered = !facility.view.userData.powerLost;
    const frame = facility === droneFactory
      ? factoryLaunchFrames[Math.min(5, Math.max(0, Math.floor((time - (facility.launchAt ?? Infinity)) / factoryFrameTime)))]
      : Math.floor(time * 3 + phase) % frames.length;
    sprite.material = powered ? frames[frame] : off;
    // Match the stationary chassis across the 512 px atlas cells.
    const [x, y] = powered && frameOffsets ? frameOffsets[frame] : [0, 0];
    sprite.center.set(.5 + x / 512, powered ? ground - y / 512 : offGround);
  }
  const launchAge = time - (droneFactory.launchAt ?? Infinity);
  factoryLaunchDrone.visible = !ended && !droneFactory.view.userData.powerLost &&
    droneFactory.launchPending && launchAge >= factoryFrameTime * 2;
  factoryLaunchShadow.visible = factoryLaunchDrone.visible;
  if (factoryLaunchDrone.visible) {
    const progress = T.MathUtils.smoothstep(launchAge, factoryFrameTime * 2, factoryFrameTime * 5);
    factoryLaunchDrone.position.copy(factoryDroneOrigin(T.MathUtils.lerp(260, 444, progress),
      T.MathUtils.lerp(228, 51, progress))).add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(-.08));
    placeContactShadow(factoryLaunchShadow, sceneOrigin, factoryLaunchDrone.position);
  }
  for (const { beacon, phase } of rooftopBeacons) {
    beacon.visible = !hall.dead;
    beacon.material.color.copy(cityWindowLight.color);
    beacon.material.opacity = .28 + .55 * (.5 + .5 * Math.sin(time * 3.1 + phase));
  }
  for (const { sprite, shadow, x, z, width, depth, phase } of serviceDrones) {
    sprite.visible = !hall.dead;
    const angle = time * .34 + phase;
    sprite.position.set(x + width * Math.cos(angle), 7.5 + .28 * Math.sin(time * 4 + phase), z + depth * Math.sin(angle));
    const heading = Math.atan2(-width * Math.sin(angle), depth * Math.cos(angle));
    const direction = facingDirection({ heading });
    sprite.material = supportFrames[0][direction][Math.floor(time * 10 + phase) % 6];
    shadow.visible = sprite.visible;
    if (shadow.visible) placeContactShadow(shadow, sceneOrigin, sprite.position, heading);
  }
}

const previewScene = new T.Scene();
previewScene.background = new T.Color(0x21182f);
previewScene.add(new T.HemisphereLight(0xffeed7, 0x799189, 3));
const previewCamera = new T.PerspectiveCamera(35, 1, .1, 35);
previewCamera.position.set(7, 6, 8);
previewCamera.lookAt(0, 1.8, 0);
mesh(previewScene, 'box', 0x22213d, 0, -.1, 0, 12, .2, 12);
let previewRenderer, previewModel;
function updatePreview() {
  if (!previewRenderer) {
    previewRenderer = new T.WebGLRenderer({ antialias: true });
    $('preview').append(previewRenderer.domElement);
  }
  if (previewModel) previewScene.remove(previewModel);
  previewModel = model($('object').value);
  previewScene.add(previewModel);
  const { clientWidth: w, clientHeight: h } = $('preview');
  previewRenderer.setSize(w, h);
  previewCamera.aspect = w / h;
  previewCamera.updateProjectionMatrix();
}
$('object').onchange = updatePreview;
$('gaia').onclick = () => {
  if (ended) return;
  gaia = !gaia;
  removeTool.setAttribute('aria-pressed', false);
  removeTool.textContent = 'Quitar';
  order = airOrder = null;
  $('gaia').setAttribute('aria-pressed', gaia);
  $('editor').hidden = !gaia;
  if (gaia) updatePreview();
  show(gaia ? 'Gaia activa. La simulación está en pausa.' : 'Gaia cerrada.');
};
$('pause').onclick = () => {
  paused = !paused;
  $('pause').textContent = paused ? 'Reanudar' : 'Pausar';
  $('pause').dataset.paused = String(paused);
};
const canPay = cost => Object.entries(cost).every(([k, v]) => stock[k] >= v);
function pay(cost) { for (const [k, v] of Object.entries(cost)) stock[k] -= v; }
const constructionCosts = {
  tower: { chips: 60, alloy: 30 },
  machineGun: { chips: 50, alloy: 65 },
  antiAir: { alloy: 85, rareEarth: 35, batteries: 1 },
  workshop: { chips: 40, alloy: 35 }
};
const constructionUnlocked = kind => kind === 'tower' ? turretResearchDone :
  !specialtyDefenses[kind] || unlockedDefenses.has(kind);
const canConstruct = kind => constructionUnlocked(kind) && canPay(constructionCosts[kind]);
function selectedBuilder() {
  return selection.find(unit => unit.kind === 'spider' && !unit.dead && !unit.refuge && !hasDuty(unit));
}
for (const kind of Object.keys(constructionCosts)) {
  $(kind).onclick = () => {
    const builder = selectedBuilder();
    if (!builder || gaia || ended || !canConstruct(kind)) return;
    if (order?.kind === kind) {
      cancelConstruction();
      return;
    }
    airOrder = null;
    order = { builder, kind };
    show('Coloca ' + kinds[kind] + '. Los escaques con marcas cian son solares libres. Esc o clic derecho para cancelar.');
  };
}
const constructionPreviews = new Map();
const constructionDuration = 2;
const constructionSignals = new Map();
const constructionSignalGeometry = new T.PlaneGeometry(8, 8);
const reducedConstructionMotion = matchMedia('(prefers-reduced-motion: reduce)');
function showConstructionSignal(builder, build) {
  let signal = constructionSignals.get(builder);
  if (signal?.userData.build !== build) {
    if (signal) {
      signal.removeFromParent();
      signal.material.dispose();
    }
    const material = new T.ShaderMaterial({
      uniforms: { elapsed: { value: 0 }, progress: { value: 0 } },
      vertexShader: `
        varying vec2 groundUv;
        void main() {
          groundUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float elapsed;
        uniform float progress;
        varying vec2 groundUv;
        void main() {
          vec2 p = abs(groundUv - .5);
          float edge = max(p.x, p.y);
          float frame = (1.0 - smoothstep(.004, .015, abs(edge - .42)));
          float corners = frame * smoothstep(.28, .35, min(p.x, p.y));
          float interior = 1.0 - smoothstep(.415, .44, edge);
          float scan = 1.0 - smoothstep(.009, .06, abs(groundUv.y - (.09 + .82 * fract(elapsed * 1.6))));
          vec2 tiles = groundUv * 12.0;
          vec2 cell = floor(tiles);
          float phase = fract(sin(dot(cell, vec2(23.1, 48.7))) * 4831.17 + elapsed * 2.2);
          vec2 particle = abs(fract(tiles) - .5);
          float star = 1.0 - smoothstep(.015, .17, particle.x + particle.y);
          float sparks = star * smoothstep(.68, .8, phase) * (1.0 - smoothstep(.90, 1.0, phase));
          float fill = step(groundUv.x, .08 + .84 * progress);
          float meter = fill * (1.0 - smoothstep(.005, .016, abs(groundUv.y - .08))) * interior;
          vec3 color = mix(vec3(1., .57, .16), vec3(1., .98, .78), max(sparks, scan * .45));
          float alpha = interior * (.048 + .28 * scan + .75 * sparks) + frame * .18 + corners * .7 + meter * .8;
          gl_FragColor = vec4(color, min(1., alpha));
        }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending
    });
    signal = new T.Mesh(constructionSignalGeometry, material);
    signal.rotation.x = -Math.PI / 2;
    signal.position.copy(build.point);
    signal.position.y = surfaceHeightAt(build.point.x, build.point.z) + .034;
    signal.userData.build = build;
    signal.raycast = () => {};
    constructionSignals.set(builder, signal);
    scene.add(signal);
  }
  signal.material.uniforms.elapsed.value = reducedConstructionMotion.matches ? 0 : constructionDuration - build.remaining;
  signal.material.uniforms.progress.value = 1 - build.remaining / constructionDuration;
}
function updateConstructionSignals() {
  for (const [builder, signal] of constructionSignals) {
    if (ended || builder.dead || builder.construction !== signal.userData.build) {
      signal.removeFromParent();
      signal.material.dispose();
      constructionSignals.delete(builder);
    } else signal.visible = !builder.refuge && !systemsRestarting(builder);
  }
}
function cancelConstruction() {
  order = null;
  show('Colocación cancelada.');
}
function updateConstructionPreview() {
  if (order && (ended || order.builder.dead || order.builder.refuge || !selection.includes(order.builder))) order = null;
  for (const [kind, preview] of constructionPreviews) preview.visible = order?.kind === kind;
  if (!order) return;
  const location = order.pointer ? screenPoint(order.pointer) : order.point;
  const point = location && snapConstructionPlot(location);
  let preview = constructionPreviews.get(order.kind);
  if (!preview) {
    preview = new T.Group();
    const source = model(order.kind);
    const sprite = source.userData.turret ?? source.userData.serviceSprite;
    sprite.material = sprite.material.clone();
    sprite.material.opacity = .58;
    sprite.material.depthWrite = false;
    preview.add(sprite);
    const footprint = mesh(preview, 'box', new T.MeshBasicMaterial({ transparent: true, opacity: .35, depthWrite: false }),
      0, .045, 0, 5.6, .012, 5.6);
    footprint.castShadow = false;
    preview.userData.sprite = sprite;
    preview.userData.footprint = footprint;
    constructionPreviews.set(order.kind, preview);
    scene.add(preview);
  }
  preview.visible = !!point;
  if (!point) return;
  const valid = clearBuildingSite(point, order.builder, order.kind) && canConstruct(order.kind);
  const tint = valid ? 0x71ffc7 : 0xff716d;
  const { sprite, footprint } = preview.userData;
  if (order.kind === 'tower') {
    const direction = facingDirection({});
    sprite.material.map = turretFrames[direction].map;
    sprite.center.y = turretGround(direction);
  }
  sprite.material.color.setHex(tint);
  footprint.material.color.setHex(tint);
  preview.position.copy(point);
  preview.position.y = surfaceHeightAt(point.x, point.z);
}
function snapConstructionPlot(point) {
  const plot = constructionPlotAt(point.x, point.z);
  return plot ? new T.Vector3(plot[0], 0, plot[1]) : point;
}
const towerClearance = 13;
function towerViewCoordinates(point) {
  const yaw = cameraAngle + cameraYaw;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return { lateral: point.x * cos - point.z * sin, depth: point.x * sin + point.z * cos, sin, cos };
}
function isBehindTower(point) {
  const { lateral, depth } = towerViewCoordinates(point);
  return depth < -1 && Math.abs(lateral) < towerClearance;
}
function keepParkingVisible(point, clearance = towerClearance) {
  const { lateral, depth, sin, cos } = towerViewCoordinates(point);
  if (depth >= -1 || Math.abs(lateral) >= clearance) return point;
  const flank = (lateral < 0 ? -1 : 1) * (clearance + .5 + Math.abs(lateral) * .35);
  point.x = T.MathUtils.clamp(flank * cos + depth * sin, -61, 61);
  point.z = T.MathUtils.clamp(-flank * sin + depth * cos, -61, 61);
  return point;
}
function approachTower(unit, dt, gap) {
  const { lateral, depth, sin, cos } = towerViewCoordinates(pos(unit));
  if (depth >= -1) return walk(unit, pos(hall), dt, gap);
  const flank = (lateral < 0 ? -1 : 1) * Math.max(towerClearance, Math.abs(lateral));
  const forward = Math.abs(lateral) < towerClearance - .3 ? depth : 2;
  const waypoint = new T.Vector3(flank * cos + forward * sin, 0, -flank * sin + forward * cos);
  walk(unit, waypoint, dt, .15);
  return true;
}
function clearBuildingSite(point, builder, kind, alreadyPlaced = false) {
  if (!alreadyPlaced && isBehindTower(point)) return false;
  if (recoveryPhase && isDefenseTurret(kind) && !insideFireBelt(point)) return false;
  return !inTelecomPlaza(point.x, point.z, 2) && cityBuildings.every(building => building.position.distanceToSquared(point) >= 5.5 ** 2) &&
    objects.every(obj => obj === builder ||
      (!obj.construction || obj.construction.point.distanceToSquared(point) >= 4 ** 2) &&
      pos(obj).distanceToSquared(point) >= (obj.kind === 'hall' ? 8 ** 2 : serviceSites[obj.kind] ? 5 ** 2 : 2.8 ** 2));
}
$('rick-portrait').src = rickPortrait;
$('rick-resume-portrait').src = rickPortrait;
const unitShortcuts = $('unit-shortcuts');
for (const button of unitShortcuts.querySelectorAll('button')) {
  const badge = document.createElement('span');
  badge.className = 'unit-available-count';
  badge.setAttribute('aria-hidden', 'true');
  button.append(badge);
  button.setAttribute('aria-pressed', String(selection.some(unit => unit.kind === (button.dataset.unit ?? 'hero'))));
}
const groupShortcuts = [...unitShortcuts.querySelectorAll('[data-unit]')];
function shortcutAvailable(unit) {
  if (!isAlliedRobot(unit) || delegatedUnit(unit)) return false;
  if (unit.kind !== 'router' && unit.kind !== 'repairBot') return true;
  if (unit.refuge || unit.serviceStop) return false;
  return unit.kind !== 'repairBot' || ![unit.repairingSite, unit.repairRequest, unit.target].some(needsRepair);
}
$('hero').onclick = () => {
  if (ended || gaia || tutorialHeroLocked()) return;
  selectUnits(objects.filter(unit => unit.kind === 'hero' && !unit.dead && !isProtected(unit)));
  if (monitoringTutorial?.step === 0) {
    monitoringTutorial.step++;
    monitoringTutorial.repairAt = time + 5;
    $('rick-repair').disabled = true;
  }
};
$('hero').ondblclick = () => {
  if (ended || gaia || rick.dead) return;
  const position = pos(rick.stationedAt ?? rick.refuge?.site ?? rick);
  center.set(position.x, 10, position.z);
};
for (const button of groupShortcuts) {
  button.onclick = () => {
    if (ended || gaia) return;
    const kind = button.dataset.unit;
    const units = objects.filter(unit => unit.kind === kind && shortcutAvailable(unit));
    if (units.length) selectUnits(units);
  };
}
function setRickMode(rick, nextMode) {
  if (mode === nextMode) return;
  mode = nextMode;
  rick.pendingShot = null;
  rick.attackAt = undefined;
  rick.target = null;
}
const bottleHealing = 50;
const rickBaseHealRadius = 8;
const selectedRicks = () => selection.filter(unit => unit.kind === 'hero' && !unit.dead && !isProtected(unit));
function canDrinkBottle(unit) {
  return unit.bottleReady !== false && !unit.dead && !unit.refuge && unit.hp < maxHealth.hero;
}
function drinkHealthBottle(unit) {
  if (!canDrinkBottle(unit)) return false;
  unit.bottleReady = false;
  unit.hp = Math.min(maxHealth.hero, unit.hp + bottleHealing);
  return true;
}
$('rick-heal').onclick = () => {
  if (ended || paused || gaia) return;
  const healed = selectedRicks().filter(drinkHealthBottle).length;
  if (healed) show('Botellas de salud usadas: ' + healed + '. Se recargan en la base.');
};
const securityChat = $('security-chat');
const securityBriefing = $('security-briefing');
let briefingTimeout;
let currentBriefing;
function dismissSecurityBriefing() {
  securityBriefing.hidden = true;
  clearTimeout(briefingTimeout);
}
$('security-briefing-dismiss').onclick = () => {
  dismissSecurityBriefing();
  if (monitoringTutorial?.intro === 'officer') {
    monitoringTutorial.intro = 'rick';
    securityBriefing.after(rickChat);
    rickChat.classList.add('intro-hire-message');
    thankRickEmployer();
  }
};
export function announceSecurityBriefing(title, objective, welcome) {
  const greeting = $('security-briefing-greeting');
  const keepGreeting = welcome || (!securityBriefing.hidden && !greeting.hidden);
  dismissSecurityBriefing();
  currentBriefing = { title, objective };
  $('security-briefing-title').textContent = 'Oficial de seguridad · ' + title;
  greeting.hidden = !keepGreeting;
  greeting.textContent = keepGreeting ? 'Mucho gusto, Rick. Espero que podamos mantener a los bugs a raya.' : '';
  $('security-briefing-objective').textContent = objective;
  securityBriefing.classList.toggle('intro-hire-message', monitoringTutorial?.intro === 'officer');
  securityBriefing.hidden = false;
  if (welcome && !monitoringTutorial) thankRickEmployer();
  if (!keepGreeting) briefingTimeout = setTimeout(dismissSecurityBriefing, 14_000);
}
const sendRepairCrew = $('send-ricks-to-repair');
$('rick-repair').onclick = () => {
  if (tutorialRepairLocked()) return;
  sendRicksToRepair(selectedRicks().filter(unit => !hasDuty(unit)));
};
let towerUnattendedSince;
function sendRicksToRepair(crew, overrideDuty = false) {
  if (ended || paused || gaia || !needsRepair(hall)) return;
  for (const unit of crew) {
    if (overrideDuty) {
      unit.airPatrol = null;
      unit.guard = null;
    }
    prepareDuty(unit);
    unit.airPatrol = null;
    unit.target = hall;
  }
  if (crew.length) show('Ricks enviados a reparar la torre: ' + crew.length + '.');
}
function updateTowerRepairNotice() {
  if (monitoringTutorial && monitoringTutorial.step <= 1 || ended || !needsRepair(hall) || objects.some(unit => unit.isRepairing && unit.repairingSite === hall)) {
    towerUnattendedSince = undefined;
    securityChat.hidden = true;
    return;
  }
  towerUnattendedSince ??= time;
  if (time - towerUnattendedSince >= 5 && securityChat.hidden) {
    securityChat.hidden = false;
    emitEffect('message');
  }
}
sendRepairCrew.onclick = () => {
  if (securityChat.hidden || ended || paused || gaia || !needsRepair(hall)) return;
  sendRicksToRepair(objects.filter(unit => unit.kind === 'hero' && !unit.dead), true);
  towerUnattendedSince = time;
  securityChat.hidden = true;
};

const deployCosts = {
  drone: { energy: 5, alloy: 10, parts: 1 },
  router: { energy: 5, chips: 12, rareEarth: 8, parts: 2 },
  spider: { energy: 5, alloy: 25 }
};
const deployCounts = { drone: 1, router: 1, spider: 1 };
const deployButtons = { 'rick-drone': 'drone', 'launch-drone': 'drone', 'rick-spiders': 'spider' };
const routerLimit = 5;
const pendingRickDeployments = unit => [
  ...(unit.deploying ? [unit.deployKind] : []), ...(unit.deployQueue ?? [])
];
const routerCount = () => objects.filter(unit => unit.kind === 'router' && !unit.dead).length;
const factoryQueue = [];
function troopCount() {
  const deployed = objects.filter(unit => !unit.dead && (unit.kind === 'hero' || isRobot(unit)) &&
    !(unit.kind === 'drone' && (unit.monitor || unit.airPatrol))).length;
  const queuedRicks = objects.reduce((count, unit) => count +
    (unit.kind === 'hero' && !unit.dead ? pendingRickDeployments(unit).length : 0), 0);
  const scheduled = factoryQueue.reduce((total, job) => total + job.count, 0) + queuedRicks;
  return deployed + scheduled + Number(!!droneFactory.launchPending);
}
const batchCost = (kind, count) => Object.fromEntries(Object.entries(deployCosts[kind]).map(([key, value]) => [key, value * count]));
function canDeploy(kind, crew = selectedRicks().filter(unit => !hasDuty(unit)), count = deployCounts[kind]) {
  if (ended || paused || gaia || troopCount() + count > currentDifficulty.troopLimit || !canPay(batchCost(kind, count))) return false;
  if (kind === 'drone') return (crew.length || selected === droneFactory) && !droneFactory.dead;
  return crew.length > 0;
}
function startRickDeployment(unit) {
  if (unit.deploying || !unit.deployQueue?.length || unit.target === hall && needsRepair(hall)) return false;
  unit.airPatrol = null;
  unit.deploying = true;
  unit.deployAt = time;
  unit.deployKind = unit.deployQueue.shift();
  unit.pendingShot = null;
  unit.destination = null;
  unit.target = null;
  return true;
}
function deploy(kind, count = deployCounts[kind]) {
  const crew = selectedRicks().filter(unit => !hasDuty(unit));
  if (!canDeploy(kind, crew, count)) return false;
  pay(batchCost(kind, count));
  if (kind === 'drone' && !crew.length) factoryQueue.push({ count, destination: null });
  for (const [index, unit] of crew.entries()) {
    const share = Math.floor(count / crew.length) + Number(index < count % crew.length);
    if (!share) break;
    if (kind === 'drone') factoryQueue.push({ count: share, destination: pos(unit).clone() });
    else {
      (unit.deployQueue ??= []).push(...Array(share).fill(kind));
      startRickDeployment(unit);
    }
  }
  if (kind === 'drone') advanceFactoryLaunch();
  show('En cola: ' + count + ' × ' + kinds[kind] + '.');
  return true;
}
$('rick-drone').onclick = () => deploy('drone');
$('launch-drone').onclick = () => deploy('drone');
$('rick-spiders').onclick = () => deploy('spider');

const isStructure = obj => obj?.kind === 'tower' || Object.hasOwn(specialtyDefenses, obj?.kind) || obj?.kind === 'workshop' || infrastructure.includes(obj?.kind);
const monitoringRange = 7;
const siteMonitoringRange = site => site === hall ? 14 : monitoringRange;
const monitoringScanTime = 2;
const patrolSize = 5;
const patrolSlots = Array.from({ length: patrolSize }, (_, slot) => slot);
const assignedDefenders = site => objects.filter(unit => !unit.dead &&
  (unit.monitor?.structure === site || unit.contingencySite === site));
const droneReserveCapacity = site => site === hall ? 25 : 5;
const patrolRegenPerSecond = 1;
const switchRange = 32;
const routerRange = 48;
const switchCapacity = 10;
const requiredSwitches = Math.ceil(infrastructure.length * patrolSize / switchCapacity);
const detectionRange = { drone: 20, relay: worker.range * rickCombatMultiplier, router: 28 };
const switchSafeDistance = 15;

function stationedUnits(site, kind) {
  return site ? objects.filter(unit => unit.kind === kind && !unit.dead &&
    (unit.stationedAt === site || unit.garrisonTarget === site)) : [];
}
const relaySlotsPerSite = 3;
const redundancyGoal = 2;
const activeStationedRelays = site => stationedUnits(site, 'relay').filter(unit => unit.stationedAt === site && relayOnline(unit));
function canStation(unit, site) {
  return unit.kind === 'router' ? site === hall : ['relay', 'drone'].includes(unit.kind) && missionSites.includes(site);
}
function releaseStationedUnit(unit) {
  const site = unit.stationedAt;
  unit.stationedAt = null;
  unit.garrisonTarget = null;
  if (!site) return;
  pos(unit).copy(pos(site)).add(new T.Vector3(3.8, 0, 3.8));
  unit.view.visible = true;
}
function orderGarrison(unit, site) {
  if (hasDuty(unit)) return;
  const occupants = stationedUnits(site, unit.kind);
  const limit = unit.kind === 'relay' ? relaySlotsPerSite : unit.kind === 'drone' ? droneReserveCapacity(site) : routerLimit;
  if (!occupants.includes(unit) && occupants.length >= limit) {
    show(kinds[site.kind] + ' · ' + limit + (limit === 1 ? ' puesto ocupado.' : ' puestos ocupados.'));
    return;
  }
  unit.garrisonTarget = site;
  unit.towerDetour = null;
  unit.contingencySite = null;
  unit.airPatrol = null;
  unit.monitor = null;
  if (unit.kind === 'drone') {
    unit.commandRelay = null;
    unit.stationCommandSite = null;
    unit.pinnedRelay = false;
    unit.defenseSite = null;
  }
  unit.target = null;
  unit.destination = null;
  unit.serviceStop = null;
  if (selection.includes(unit)) selectUnits(selection, false);
  show(kinds[unit.kind] + ' en camino a ' + kinds[site.kind] + '.');
}
for (const [id, kind] of [['release-router', 'router'], ['release-relay', 'relay']]) {
  $(id).onclick = () => {
    if (ended || gaia || paused) return;
    const unit = stationedUnits(selected, kind).findLast(candidate => candidate.stationedAt === selected && !systemsRestarting(candidate));
    if (!unit?.stationedAt) return;
    releaseStationedUnit(unit);
    select(unit);
    show(kinds[kind] + ' salió de la instalación.');
  };
}
const orderableUnits = () => selection.filter(unit => isMobile(unit) && isOwn(unit) &&
  !unit.dead && !unit.refuge && !unit.deploying && !delegatedUnit(unit));
const dutyField = type => type === 'patrol' ? 'airPatrol' : 'guard';
const supportsMapOrder = (unit, type) => type === 'patrol' ? unit.kind !== 'spider' :
  type !== 'garrison' || isAircraft(unit);
function setAirOrder(type) {
  if (ended || gaia || paused) return;
  const units = orderableUnits();
  if (type !== 'garrison') {
    const field = dutyField(type);
    const active = units.filter(unit => unit[field]);
    if (active.length) {
      for (const unit of active) {
        unit[field] = null;
        if (field === 'guard') {
          unit.monitor = null;
          unit.commandRelay = null;
          unit.stationCommandSite = null;
          unit.pinnedRelay = false;
        }
      }
      airOrder = null;
      show(type === 'patrol' ? 'Patrulla cancelada.' : 'Protección cancelada.');
      return;
    }
  }
  if (!units.some(unit => !hasDuty(unit) && supportsMapOrder(unit, type))) return;
  order = null;
  airOrder = airOrder === type ? null : type;
  if (airOrder === 'patrol') show('Elige un edificio o un punto del mapa para patrullar.');
  else if (airOrder === 'guard') show('Elige un edificio o un punto del mapa para proteger.');
  else if (airOrder === 'garrison') show('Elige una instalación compatible para guarecer.');
}
$('air-patrol').onclick = () => setAirOrder('patrol');
$('air-garrison').onclick = () => setAirOrder('garrison');
$('monitor-hall').onclick = () => setAirOrder('guard');

function prepareDuty(unit) {
  unit.garrisonTarget = null;
  unit.serviceStop = null;
  unit.target = null;
  unit.destination = null;
  unit.pendingShot = null;
  unit.burst = null;
  unit.towerDetour = null;
  unit.defenseSite = null;
  unit.repairRequest = null;
  unit.construction = null;
  unit.airPatrol = null;
  unit.gatherKind = null;
  unit.recoveryOrder = false;
  unit.hauling = false;
}
function applyAirOrder(point, hit) {
  const units = orderableUnits().filter(unit => !hasDuty(unit) && supportsMapOrder(unit, airOrder));
  if (airOrder === 'garrison') {
    const hosts = units.filter(unit => canStation(unit, hit) && !hit.dead);
    if (!hosts.length) {
      show('Elige una instalación compatible con la unidad seleccionada.');
      return;
    }
    for (const unit of hosts) orderGarrison(unit, hit);
    selectUnits(selection, false);
  } else {
    const structure = isStructure(hit);
    const center = structure ? pos(hit) : point;
    let assigned = 0;
    for (const [index, unit] of units.entries()) {
      const phase = Math.PI * 2 * index / units.length;
      if (airOrder === 'guard' && unit.kind === 'drone' && hit === hall) {
        if (assignMonitor(unit, hall)) assigned++;
        continue;
      }
      prepareDuty(unit);
      if (airOrder === 'guard') {
        const spread = structure ? 7 : units.length > 1 ? 2.5 : 0;
        unit.guard = keepParkingVisible(new T.Vector3(
          T.MathUtils.clamp(center.x + Math.cos(phase) * spread, -61, 61),
          0,
          T.MathUtils.clamp(center.z + Math.sin(phase) * spread, -61, 61)
        ));
      } else {
        unit.airPatrol = {
          point: center.clone(), phase,
          radius: hit === hall ? telecomInfluenceRadius : structure ? 7 : 5,
          perimeter: structure && hit !== hall, fireBelt: hit === hall
        };
      }
      assigned++;
    }
    if (assigned) show(airOrder === 'guard' ? 'Puesto de protección asignado.' : 'Patrulla asignada.');
  }
  airOrder = null;
}
const relayOnline = relay => relay?.kind === 'relay' && !relay.dead && !systemsRestarting(relay) && !relay.refuge && !relay.serviceStop;
const routerOnline = router => router?.kind === 'router' && !router.dead && !systemsRestarting(router) && !router.refuge && !router.serviceStop;
const networkRouter = relay => hall.dead ? null : nearest(relay, routerOnline, routerRange);
const bossUnavailable = unit => unit.transformAt !== undefined || unit.deathAt !== undefined;
const liveContact = target => target && !target.dead && !target.drop && !bossUnavailable(target);
const relayLoad = relay => objects.filter(drone => drone.commandRelay === relay).length;
const linkedWithin = (unit, node, range) => pos(unit).distanceToSquared(pos(node)) <= range ** 2;
const spiderCapacity = 15;
const retreatThreshold = .25;
const shelterDuration = 5;
const patrolPoint = new T.Vector3();
const antennaLink = new T.LineBasicMaterial({ color: 0xffdf89, transparent: true, opacity: .75 });

const localLink = new T.LineBasicMaterial({ color: 0x60cec7, transparent: true, opacity: .45 });
const contactLink = new T.LineBasicMaterial({ color: 0xff7180, transparent: true, opacity: .65 });
const rickLink = new T.LineBasicMaterial({ color: 0xa995ff, transparent: true, opacity: .65 });
const dataPulses = new T.PointsMaterial({ color: 0xb8fff0, size: .32, transparent: true, opacity: .95, depthWrite: false });
const backboneLink = new T.LineBasicMaterial({ color: 0xffae60, transparent: true, opacity: .64 });
const gatherCommands = $('gather-commands');
const gatherButtons = new Map();
for (const [kind, resource] of Object.entries(resourceCatalog)) {
  const button = document.createElement('button');
  const icon = document.createElement('span');
  button.className = 'action-button';
  button.type = 'button';
  button.dataset.commandDetail = 'Entrega en ' + kinds[resource.site] + '.';
  button.setAttribute('aria-label', 'Recolectar ' + resource.label);
  icon.className = 'action-icon gather-icon';
  icon.style.setProperty('--icon-position', resource.cell[0] * 50 + '% ' + resource.cell[1] * 100 + '%');
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);
  button.onclick = () => {
    if (gaia || ended) return;
    let assigned = 0;
    for (const spider of selection.filter(unit => unit.kind === 'spider' && !unit.refuge && !hasDuty(unit))) {
      const deposit = nearestDeposit(spider, kind);
      if (!deposit) continue;
      spider.airPatrol = null;
      spider.gatherKind = kind;
      spider.recoveryOrder = false;
      spider.target = deposit;
      spider.destination = null;
      spider.construction = null;
      spider.serviceStop = null;
      spider.hauling = !!spider.cargo;
      assigned++;
    }
    if (assigned) show('Recolección de ' + resource.label + ' · Entrega en ' + kinds[resource.site] + '.');
  };
  gatherCommands.append(button);
  gatherButtons.set(kind, button);
}
$('recover-ship').onclick = () => {
  if (gaia || ended || !recoveryPhase) return;
  let assigned = 0;
  for (const spider of selection.filter(unit => unit.kind === 'spider' && !unit.refuge && !hasDuty(unit))) {
    const deposit = nearestRecoveryDeposit(spider);
    if (!deposit) continue;
    spider.airPatrol = null;
    spider.recoveryOrder = true;
    spider.gatherKind = null;
    spider.construction = null;
    spider.serviceStop = null;
    spider.destination = null;
    spider.target = deposit;
    spider.hauling = !!spider.cargo;
    assigned++;
  }
  if (assigned) show(assigned + ' arañas enviadas a recuperar carga de la nave.');
};

function assignMonitor(drone, structure) {
  if (drone.monitor?.structure === structure) return;
  if (!towerCommissioned && structure !== hall) {
    show('Primero activa los ' + patrolSize + ' defensores de la torre central.');
    return;
  }
  const defenders = assignedDefenders(structure);
  const slot = patrolSlots.find(candidate => !defenders.some(unit => unit.monitor?.slot === candidate));
  if (defenders.length >= patrolSize || slot === undefined) {
    show(kinds[structure.kind] + ' ya tiene ' + patrolSize + ' drones defensores.');
    return;
  }
  prepareDuty(drone);
  drone.monitor = { structure, scan: 0, slot };
  if (structure === hall) {
    const angle = cameraAngle + cameraYaw + (slot - 2) * .62;
    drone.guard = pos(hall).clone().add(new T.Vector3(Math.sin(angle) * 12, 0, Math.cos(angle) * 12));
  }
  drone.airPatrol = null;
  drone.garrisonTarget = null;
  drone.serviceStop = null;
  drone.target = null;
  drone.destination = null;
  if (selection.includes(drone)) selectUnits(selection, false);
  show('Dron defensor asignado a ' + kinds[structure.kind] + '.');
  return true;
}
function launchDroneReserve(site) {
  if (!site || site.dead || ended || assignedDefenders(site).length >= patrolSize || !towerCommissioned && site !== hall) return;
  const reserve = stationedUnits(site, 'drone').find(drone => drone.stationedAt === site && !systemsRestarting(drone));
  if (!reserve) return;
  releaseStationedUnit(reserve);
  assignMonitor(reserve, site);
  show('Contingencia · ' + kinds[site.kind] + ' desplegó un dron de reserva.');
}
$('release-drone').onclick = () => {
  if (ended || gaia || paused || !missionSites.includes(selected)) return;
  launchDroneReserve(selected);
};
let repairFusions = 0;
let scorpionBuilt = false;
const fusionRecipes = [
  { button: 'fuse-router', source: 'relay', count: 2, result: 'router' },
  { button: 'fuse-drones', source: 'drone', count: 3, result: 'relay' },
  { button: 'fuse-repair', source: 'spider', count: 3, result: 'repairBot' },
  { button: 'fuse-scorpion', source: 'spider', count: 5, result: 'scorpion' }
];
function fusionSources(recipe) {
  return selection.filter(unit => unit.kind === recipe.source && !unit.dead && !hasDuty(unit));
}
const aircraftHeight = unit => (unit.kind === 'router' ? 5.4 : unit.kind === 'relay' ? 4.6 : 3.8) +
  Math.sin(time * 4 + pos(unit).x * .25) * .19;
function unitsInFormation(recipe, sources) {
  const ready = sources.filter(unit => !unit.refuge);
  for (const anchor of ready) {
    const group = ready.toSorted((left, right) =>
      pos(anchor).distanceToSquared(pos(left)) - pos(anchor).distanceToSquared(pos(right))).slice(0, recipe.count);
    if (group.length === recipe.count && group.every((unit, index) =>
      group.slice(index + 1).every(peer => pos(unit).distanceToSquared(pos(peer)) <= 10 ** 2))) return group;
  }
  return [];
}
for (const recipe of fusionRecipes) {
  $(recipe.button).onclick = () => {
    if (gaia || paused || ended || recipe.result === 'router' && routerCount() >= routerLimit) return;
    const units = unitsInFormation(recipe, fusionSources(recipe));
    if (!units.length) return;
    const remaining = selection.filter(unit => !units.includes(unit));
    const point = new T.Vector3();
    for (const unit of units) point.add(pos(unit));
    point.divideScalar(units.length);
    const fused = add(recipe.result, point.x, point.z);
    if (fused.kind === 'repairBot') repairFusions++;
    if (fused.kind === 'scorpion') scorpionBuilt = true;
    fused.hp *= units.reduce((sum, unit) => sum + unit.hp / maxHealth[unit.kind], 0) / units.length;
    for (const unit of units) {
      spillCargo(unit);
      remove(unit);
    }
    selectUnits(remaining.length ? remaining : [fused]);
    show(kinds[fused.kind] + (fused.kind === 'repairBot' ? ' lista. Acudirá a los edificios dañados.' : ' listo.'));
  };
}

function assignCommandRelay(drones, relay) {
  let available = switchCapacity - relayLoad(relay);
  let attached = 0;
  for (const drone of drones) {
    if (drone.kind !== 'drone' || !linkedWithin(drone, relay, switchRange)) continue;
    if (drone.commandRelay !== relay) {
      if (available === 0) continue;
      drone.commandRelay = relay;
      available--;
    }
    drone.pinnedRelay = true;
    drone.stationCommandSite = relay.stationedAt ?? null;
    drone.airPatrol = null;
    drone.garrisonTarget = null;
    drone.serviceStop = null;
    drone.target = null;
    drone.destination = null;
    attached++;
  }
  if (attached) selectUnits(selection, false);
  show(attached ? 'Drones asociados: ' + attached + ' · Switch ' + relayLoad(relay) + '/' + switchCapacity + '.'
    : 'Switch lleno o fuera del alcance de enlace (' + switchRange + ').');
}
function updateTacticalNetwork() {
  const switches = objects.filter(relayOnline);
  const hasBackhaul = !hall.dead && objects.some(routerOnline);
  const ready = relay => relayOnline(relay) && relayLoad(relay) < switchCapacity;
  for (const relay of switches) {
    if (!liveContact(relay.contact) || !linkedWithin(relay, relay.contact, detectionRange.relay))
      relay.contact = nearest(relay, isHostile, detectionRange.relay);
  }
  for (const drone of objects) {
    if (drone.kind !== 'drone') continue;
    const current = drone.commandRelay;
    if (drone.stationedAt || drone.garrisonTarget || drone.refuge || drone.serviceStop) continue;
    const commandSite = drone.stationCommandSite ?? current?.stationedAt ?? drone.monitor?.structure;
    if (current?.dead && commandSite) drone.stationCommandSite = commandSite;
    const backup = activeStationedRelays(commandSite).find(relay => ready(relay) && linkedWithin(drone, relay, switchRange));
    const currentReachable = relayOnline(current) && linkedWithin(drone, current, switchRange);
    if (backup && (!currentReachable || current.stationedAt !== commandSite) && (!drone.pinnedRelay || drone.stationCommandSite)) {
      drone.commandRelay = backup;
      continue;
    }
    if (current?.dead) {
      drone.commandRelay = null;
      drone.pinnedRelay = false;
    }
    if (drone.stationCommandSite?.hadCommandSwitch && !backup && !activeStationedRelays(drone.stationCommandSite).length) {
      const routed = hasBackhaul && nearest(drone, relay => ready(relay) && networkRouter(relay), switchRange);
      drone.commandRelay = currentReachable && networkRouter(current) ? current : routed || null;
      continue;
    }
    if (drone.pinnedRelay) continue;
    if (relayOnline(current) && linkedWithin(drone, current, switchRange) &&
        (!hasBackhaul || networkRouter(current) || liveContact(current.contact))) continue;
    if (drone.monitor?.scan >= monitoringScanTime) {
      const routed = hasBackhaul && nearest(drone, relay => ready(relay) && networkRouter(relay), switchRange);
      drone.commandRelay = routed ?? (relayOnline(current) && linkedWithin(drone, current, switchRange) ? current :
        nearest(drone, ready, switchRange));
    } else if (current && !linkedWithin(drone, current, switchRange)) {
      drone.commandRelay = null;
    }
  }
  rick.reportingRelay = switches.find(relay => liveContact(relay.contact) &&
    linkedWithin(rick, relay, switchRange) && !rick.refuge);
}

function networkNodeHeight(unit, fallback) {
  const site = unit.stationedAt ?? unit;
  if (site === hall) return telecomPlinthHeight + telecomHeight * .85;
  if (unit.stationedAt) return site.view.userData.serviceSprite.scale.y * .78;
  return isAircraft(unit) ? aircraftHeight(unit) + 1.2 : fallback;
}
function updateLink(unit, destination, key = 'link', material = unit.kind === 'relay' ? backboneLink : localLink) {
  if (!destination) {
    if (unit[key]) unit[key].visible = false;
    return;
  }
  if (!unit[key]) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
    unit[key] = new T.Line(geometry, material);
    const pulseGeometry = new T.BufferGeometry();
    pulseGeometry.setAttribute('position', new T.BufferAttribute(new Float32Array(15), 3));
    const pulses = new T.Points(pulseGeometry, dataPulses);
    pulses.frustumCulled = false;
    unit[key].userData.pulses = pulses;
    unit[key].add(pulses);
    unit[key].frustumCulled = false;
    scene.add(unit[key]);
  }
  const link = unit[key];
  const coordinates = link.geometry.attributes.position;
  const startY = networkNodeHeight(unit, 2.2);
  const endY = networkNodeHeight(destination, 1.8);
  const start = pos(unit), end = pos(destination);
  const relayOffset = node => node.stationedAt && node.kind === 'relay' ?
    (activeStationedRelays(node.stationedAt).indexOf(node) - 1) * 1.1 : 0;
  const startX = start.x + relayOffset(unit), endX = end.x + relayOffset(destination);
  coordinates.setXYZ(0, startX, startY, start.z);
  coordinates.setXYZ(1, endX, endY, end.z);
  coordinates.needsUpdate = true;
  const pulses = link.userData.pulses.geometry.attributes.position;
  const outbound = key === 'contactLink' || unit.kind === 'drone' && liveContact(destination.contact);
  for (let i = 0; i < pulses.count; i++) {
    const phase = (time * (outbound ? 1.45 : .65) + i / pulses.count) % 1;
    const t = unit.kind === 'drone' && outbound ? 1 - phase : phase;
    pulses.setXYZ(i, T.MathUtils.lerp(startX, endX, t), T.MathUtils.lerp(startY, endY, t), T.MathUtils.lerp(start.z, end.z, t));
  }
  pulses.needsUpdate = true;
  link.visible = true;
}

function updateFacilityTile(site, monitored) {
  if (site.dead) return;
  const tiles = site.view.userData.facilityTiles;
  const ratio = site.hp / maxHealth[site.kind];
  const state = ratio < .25 ? 'critical' : ratio < .5 ? 'severe' : ratio < 1 ? 'damaged' :
    monitored ? 'monitored' : 'unmonitored';
  if (tiles.state === state) return;
  tiles.state = state;
  const [ground, edge] = facilityTilePalette[state].map(material);
  for (const panel of tiles.panels) panel.material = ground;
  for (const border of tiles.edges) border.material = edge;
}
function updateMonitoringNetwork() {
  const sites = new Map();
  const switches = objects.filter(obj => obj.kind === 'relay');
  const routers = objects.filter(obj => obj.kind === 'router');
  const uplinks = new Set();
  updateLink(rick, rick.reportingRelay ?? null, 'rickLink', rickLink);
  for (const router of routers)
    updateLink(router, routerOnline(router) && !hall.dead && !router.stationedAt ? hall : null, 'link', antennaLink);
  for (const relay of switches) {
    const online = relayOnline(relay);
    const router = online ? networkRouter(relay) : null;
    if (router) uplinks.add(relay);
    updateLink(relay, relay.stationedAt && relay.stationedAt === router?.stationedAt ? null : router);
    updateLink(relay, relayOnline(relay) && liveContact(relay.contact) ? relay.contact : null, 'contactLink', contactLink);
  }
  for (const drone of objects.filter(obj => obj.kind === 'drone')) {
    const monitor = drone.monitor;
    const relay = !systemsRestarting(drone) && !drone.refuge && !drone.serviceStop && relayOnline(drone.commandRelay) &&
      linkedWithin(drone, drone.commandRelay, switchRange) ? drone.commandRelay : null;
    updateLink(drone, relay);
    if (systemsRestarting(drone) || drone.refuge || !monitor || monitor.scan < monitoringScanTime || monitor.structure.dead ||
        !linkedWithin(drone, monitor.structure, siteMonitoringRange(monitor.structure))) continue;
    if (!sites.has(monitor.structure)) sites.set(monitor.structure, { drones: [], routed: 0 });
    const site = sites.get(monitor.structure);
    site.drones.push(drone);
    if (uplinks.has(relay)) site.routed++;
  }
  const monitoredBuildings = new Set(sites.keys());
  for (const relay of switches)
    if (relay.stationedAt && relayOnline(relay)) monitoredBuildings.add(relay.stationedAt);
  if (activeTowerRouters().length) monitoredBuildings.add(hall);
  const networkGoal = recoveryStage === 4 ? redundancyGoal : recoveryStage === 6 ? 1 : 0;
  for (const site of missionSites) {
    const monitored = networkGoal ? networkLinkCount(site) >= networkGoal : monitoredBuildings.has(site);
    updateFacilityTile(site, monitored);
  }
  const complete = missionSites.filter(site => sites.get(site)?.routed === patrolSize).length;
  const central = sites.get(hall)?.drones.length ?? 0;
  towerCommissioned ||= central === patrolSize;
  $('goal-wrecks').parentElement.hidden = !armamentPhase || missileResearchDone;
  const restoring = recoveryPhase && recoveryStage === 6;
  const seconds = Math.max(0, Math.ceil((restorationDeadline ?? time + currentDifficulty.restorationSeconds) - time));
  const countdown = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const timer = $('goal-restoration-time').parentElement;
  timer.hidden = !restoring;
  timer.classList.toggle('deadline-warning', restoring && seconds <= 30);
  $('goal-waves').parentElement.hidden = restoring;
  const objectives = [
    ['goal-troops', troopCount() + '/' + currentDifficulty.troopLimit, 'Tropas que ocupan cupo y pedidos en cola'],
    ['goal-phase', recoveryPhase ? String(recoveryStage) : armamentPhase ? '2' : '1', 'Fase de la misión'],
    ['goal-waves', Math.min(recoveryStage === 5 ? siegeWaves : waves, workshopLevel?.waves ?? waveGoal) + '/' + (workshopLevel?.waves ?? waveGoal), recoveryStage === 5 ? 'Oleadas del asedio' : 'Oleadas de monitoreo'],
    ['goal-restoration-time', countdown, 'Tiempo para restaurar el monitoreo'],
    ['goal-wrecks', Math.min(processedWrecks, missileWreckGoal) + '/' + missileWreckGoal, 'Restos enemigos procesados'],
    ['goal-tower', central + '/' + patrolSize, 'Defensores de la torre'],
    ['goal-sites', (recoveryStage >= 4 ? readyNetworkSites(recoveryStage === 4 || recoveryStage === 5 ? redundancyGoal : 1) : complete) + '/' + missionSites.length, 'Edificios en red'],
    ['goal-switches', uplinks.size + '/' + requiredSwitches, 'Switches enrutados'],
    ['goal-routers', (hall.dead ? 0 : routers.filter(routerOnline).length) + '/' + routerLimit, 'Routers en antena']
  ];
  for (const [id, value, name] of objectives) {
    const chip = $(id);
    if (chip.textContent === value) continue;
    chip.textContent = value;
    chip.parentElement.setAttribute('aria-label', name + ': ' + value);
  }
  return sites;
}

function towerFusionCandidates() {
  return selection.filter(unit => isOwn(unit) && towerFusionGoal[unit.kind] &&
    !unit.refuge && !unit.dead && !hasDuty(unit) && towerFusion[unit.kind] < towerFusionGoal[unit.kind] &&
    linkedWithin(unit, hall, towerFusionRange));
}
function towerFusionProgress() {
  return towerFusion.spider + '/' + towerFusionGoal.spider + ' arañas · ' +
    towerFusion.drone + '/' + towerFusionGoal.drone + ' drones';
}
$('fuse-tower').onclick = () => {
  if (ended || paused || gaia || hall.dead || !missileResearchDone || towerArmed()) return;
  let added = 0;
  for (const unit of towerFusionCandidates()) {
    if (towerFusion[unit.kind] >= towerFusionGoal[unit.kind]) continue;
    towerFusion[unit.kind]++;
    spillCargo(unit);
    remove(unit);
    added++;
  }
  if (!added) return;
  if (!selection.length) select(hall);
  show(towerArmed() ? 'Silos subterráneos activos · Lanzamisiles preparado.' : 'Integración en torre E · ' + towerFusionProgress());
};
function selectedRange(unit) {
  if (unit.dead || isProtected(unit) || systemsRestarting(unit) || unit === hall) return 0;
  if (unit.kind === 'relay') return switchRange;
  if (unit.kind === 'router') return routerRange;
  if (unit.kind === 'drone') return detectionRange.drone;
  if (unit.kind === 'researchLab') return 4.7;
  if (serviceSites[unit.kind]) return serviceSites[unit.kind].radius;
  if (specialtyDefenses[unit.kind]) return specialtyDefenses[unit.kind].range;
  if (missionSites.includes(unit)) return siteMonitoringRange(unit);
  return ['hero', 'scorpion', 'tower'].includes(unit.kind) ? attackRange(unit) : 0;
}
function updateSelectionRanges() {
  let count = 0;
  if (!gaia && !ended) {
    for (const unit of selection) {
      const radius = selectedRange(unit);
      if (!radius) continue;
      if (count === selectionRangeRings.length) {
        const marker = monitoringRing.clone();
        marker.raycast = () => {};
        selectionRangeRings.push(marker);
        scene.add(marker);
      }
      const marker = selectionRangeRings[count++];
      marker.visible = true;
      marker.position.copy(pos(unit));
      marker.position.y = surfaceHeightAt(pos(unit).x, pos(unit).z) + .045;
      marker.scale.setScalar(radius);
    }
  }
  for (let index = count; index < selectionRangeRings.length; index++) selectionRangeRings[index].visible = false;
}
function updateFieldOrders() {
  const sites = updateMonitoringNetwork();
  if (selection.some(delegatedUnit)) selectUnits(selection, false);
  const task = $('unit-task');
  const strategy = $('armament-guide');
  strategy.hidden = ended || !armamentPhase;
  let strategyText;
  if (recoveryStage === 7 && octopusesRemaining) strategyText = 'Derrota a los tres pulpos araña para que llegue la larva centinela.';
  else if (mechaBattle()) strategyText = empFired
    ? 'Los robots reanudan órdenes tras 15 segundos. Reemplaza los nodos de red destruidos.'
    : 'Al caer el escudo, el EMP destruye nodos y reinicia robots a 48 unidades. Mantén redundancia.';
  else if (recoveryStage === 4) strategyText = 'Guarece al menos dos routers en torre E y dos switches en cada instalación crítica.';
  else if (recoveryStage === 5) strategyText = 'Resiste diez oleadas y elimina a los tres mechas.';
  else if (recoveryStage === 6) strategyText = 'Restablece al menos un router en torre E y un switch conectado por instalación crítica.';
  else if (recoveryStage === 7) strategyText = 'Cuando llegue la larva, dispara con Rick cada cinco segundos para alejarla de la torre E.';
  else if (recoveryPhase) strategyText = 'Derrota en orden al mecha amarillo, al naranja y al rojo. Los restos aportan recursos y tecnología.';
  else if (missileResearchDone && !towerArmed()) strategyText = 'Para instalar silos, integra cinco arañas y tres drones en la torre E.';
  else if (towerArmed()) strategyText = 'La torre coordina los silos. Defiende E Corp hasta la retirada de la nave.';
  else if (unlockedDefenses.has('antiAir')) strategyText = 'Sugerencia: coloca antiaéreas cerca de las rutas de retirada y cúbrelas con tropas terrestres.';
  else if (unlockedDefenses.has('machineGun')) strategyText = 'Sugerencia: cubre los accesos a instalaciones con metralletas. Las antiaéreas y los silos pueden derribar naves.';
  else strategyText = 'Sugerencia: la metralleta cubre el suelo. La antiaérea es local y los silos guiados cubren mayor distancia.';
  if (strategy.textContent !== strategyText) strategy.textContent = strategyText;
  const launcher = $('launch-drone');
  const recruit = $('recruit-orders');
  const hasRick = selectedRicks().length > 0;
  const factorySelected = selection.length === 1 && selected === droneFactory;
  recruit.hidden = gaia || ended || !hasRick && !factorySelected;
  $('hire-rick').hidden = !hasRick;
  for (const id of ['rick-drone', 'rick-spiders']) $(id).hidden = !hasRick;
  const unit = selection.length === 1 ? selected : null;
  const spidersSelected = selection.some(item => item.kind === 'spider');
  const deposits = new Set();
  if (spidersSelected && !gaia && !ended) {
    for (const item of objects)
      if (isResource(item) && item.amount > 0) deposits.add(item.kind);
    const available = !!selectedBuilder();
    for (const [kind, button] of gatherButtons) {
      button.disabled = !available || !deposits.has(kind);
      setCommandHint(button, deposits.has(kind) ? 'Entrega en ' + kinds[resourceCatalog[kind].site] + '.' : 'Sin depósitos disponibles.');
    }
  }
  gatherCommands.hidden = !spidersSelected || gaia || ended;
  const recoveryButton = $('recover-ship');
  recoveryButton.hidden = !recoveryPhase || !spidersSelected ||
    !objects.some(item => item.wreckCargo && item.amount > 0);
  recoveryButton.disabled = !selectedBuilder();
  let label = '';
  if (unit?.cargo) {
    const cargo = unit.cargo;
    const destination = cargoDestination(cargo.kind);
    label = 'Carga: ' + (cargo.kind === 'salvage' ? (cargo.ship ? 'restos de la nave' : 'restos electrónicos') : cargo.amount + ' de ' + resourceCatalog[cargo.kind].label) +
      (unit.hauling ? ' · Entrega en ' : ' · Ordena descargar en ') + kinds[destination.kind];
  } else if (unit?.kind === 'spider') {
    label = unit.gatherKind ? 'Recolectando ' + resourceCatalog[unit.gatherKind].label + '.'
      : deposits.size ? 'Elige un recurso. La araña transporta hasta ' + spiderCapacity + ' unidades por viaje.'
      : 'No quedan depósitos disponibles.';
  } else if (unit === hall) {
    const tier = orbitalStages[orbitalLevel - 1];
    label = towerArmed() ? (missileConfirmed ? 'Lanzamisiles operativo · Derribo confirmado.' : 'Silos subterráneos activos · Interceptan naves en retirada.')
      : missileResearchDone ? 'Instalación del lanzamisiles · ' + towerFusionProgress()
      : armamentPhase ? 'Armamento · Analiza restos enemigos en Tecnología.'
      : 'Monitoreo · Resiste diez oleadas.' + (tier ? ' Láser orbital activo.' : '');
  } else if (unit === droneFactory) {
    label = droneFactory.launchAt === undefined ? 'Fábrica en espera.' : 'Ciclo de despegue en curso.';
  } else if (unit?.kind === 'drone') {
    const monitor = unit.monitor;
    label = !monitor ? 'Dron patrullero · Detección 20 · Ataque 9. Ordena atacar un hostil o asocia un switch.'
      : monitor.scan >= monitoringScanTime ? 'Patrullando · ' + kinds[monitor.structure.kind]
      : 'Estableciendo enlace · ' + kinds[monitor.structure.kind];
    if (relayOnline(unit.commandRelay)) label += ' · Switch asociado';
  } else if (unit?.kind === 'relay') {
    label = 'Switch · Drones ' + relayLoad(unit) + '/' + switchCapacity + ' · Detección ' + detectionRange.relay +
      ' · Cobertura ' + switchRange + (liveContact(unit.contact) ? ' · Rastreando hostil' : ' · A la escucha');
  } else if (isAircraft(unit)) {
    const radius = routerRange;
    const detected = objects.filter(obj => isHostile(obj) &&
      pos(unit).distanceToSquared(pos(obj)) <= detectionRange[unit.kind] ** 2).length;
    label = kinds[unit.kind] + ' · Enlace ' + radius + ' · Detección ' + detectionRange[unit.kind] + ' (' + detected +
      ' hostiles) · ' + (routerOnline(unit) && !hall.dead ? 'Enlazado a la antena' : 'Sin enlace a la antena');
  } else if (unit?.kind === 'repairBot') {
    label = unit.isRepairing ? 'Reparando infraestructura.' : 'Busca y repara automáticamente el edificio dañado más cercano.';
  } else if (unit?.kind === 'scorpion') {
    label = 'Metralleta de cola · Ráfaga de tres pulsos · ' + (worker.damage + (bonusDamage.scorpion ?? 0)) + ' de daño por pulso.';
  }
  let fusionAvailable = false;
  let fusionReady = false;
  for (const recipe of fusionRecipes) {
    const button = $(recipe.button);
    const sources = fusionSources(recipe);
    button.hidden = sources.length < recipe.count;
    const atLimit = recipe.result === 'router' && routerCount() >= routerLimit;
    const ready = !button.hidden && !atLimit && unitsInFormation(recipe, sources).length > 0;
    button.disabled = paused || !ready;
    const batches = Math.floor(sources.filter(unit => !unit.refuge).length / recipe.count);
    const commandCost = recipe.count + (recipe.source === 'drone' ? ' drones' : recipe.source === 'relay' ? ' switches' : ' arañas');
    const detail = atLimit ? 'Límite de cinco routers alcanzado.' : ready ? commandCost + ' por fusión.' : commandCost + ' a menos de 10 unidades, fuera del refugio.';
    setCommandHint(button, detail);
    if (batches > 1 && button.dataset.batchCount !== String(batches)) button.dataset.batchCount = String(batches);
    else if (batches <= 1 && button.dataset.batchCount) delete button.dataset.batchCount;
    fusionAvailable ||= !button.hidden;
    fusionReady ||= ready;
  }
  if (fusionAvailable && !fusionReady) label = 'Reúne las unidades a menos de 10 y fuera del refugio.';
  if (unit?.serviceStop)
    label = (unit.kind === 'hero' ? 'Atención médica' : 'Reparación') + ' · ' + kinds[unit.serviceStop.kind];
  if (unit?.refuge)
    label = isSheltered(unit) ? 'Guarecida · Sale en ' + Math.max(0, Math.ceil(unit.refuge.until - time)) + ' s con la vida completa.'
      : 'Daño crítico · Huyendo a ' + kinds[unit.refuge.site.kind] + '.';
  const hostedRouter = stationedUnits(unit, 'router').find(router => router.stationedAt === unit);
  const hostedDrones = stationedUnits(unit, 'drone').filter(drone => drone.stationedAt === unit);
  const flightSelections = selection.filter(item => isAircraft(item) && !isProtected(item));
  const controllable = orderableUnits();
  if (airOrder && !controllable.some(unit => !hasDuty(unit) && supportsMapOrder(unit, airOrder))) airOrder = null;
  for (const [type, id] of [['patrol', 'air-patrol'], ['guard', 'monitor-hall']]) {
    const button = $(id);
    const field = dutyField(type);
    const active = selection.some(unit => unit[field]);
    button.hidden = !selection.some(unit => isOwn(unit) && isMobile(unit) && supportsMapOrder(unit, type));
    button.disabled = paused || !controllable.some(unit => supportsMapOrder(unit, type) && (!hasDuty(unit) || unit[field]));
    button.setAttribute('aria-pressed', String(active || airOrder === type));
    button.dataset.duty = active ? 'active' : airOrder === type ? 'aiming' : '';
    const label = active ? (type === 'patrol' ? 'Cancelar patrulla' : 'Cancelar protección') :
      type === 'patrol' ? 'Patrullar perímetro' : 'Proteger posición o edificio';
    button.setAttribute('aria-label', label);
    button.parentElement.setAttribute('aria-label', label);
  }
  $('air-garrison').hidden = !flightSelections.length;
  $('air-garrison').disabled = paused || !controllable.some(unit => isAircraft(unit) && !hasDuty(unit));
  $('air-garrison').setAttribute('aria-pressed', String(airOrder === 'garrison'));
  $('release-drone').hidden = !hostedDrones.length;
  const patrolFull = !!unit && assignedDefenders(unit).length >= patrolSize;
  $('release-drone').disabled = paused || patrolFull || !hostedDrones.some(drone => !systemsRestarting(drone));
  const hostedSwitches = activeStationedRelays(unit);
  const hostedSwitch = hostedSwitches[0];
  $('release-router').hidden = !hostedRouter?.stationedAt;
  $('release-relay').hidden = !hostedSwitch?.stationedAt;
  $('release-router').disabled = $('release-relay').disabled = paused;
  const towerFusionButton = $('fuse-tower');
  towerFusionButton.hidden = hall.dead || !missileResearchDone || towerArmed() || !selection.some(unit => towerFusionGoal[unit.kind] &&
    towerFusion[unit.kind] < towerFusionGoal[unit.kind]);
  if (!towerFusionButton.hidden) {
    const candidates = towerFusionCandidates();
    towerFusionButton.disabled = paused || !candidates.length;
    const consumed = Object.entries(towerFusionGoal).map(([kind, goal]) =>
      Math.min(goal - towerFusion[kind], candidates.filter(unit => unit.kind === kind).length));
    const summary = candidates.length ? 'Consume ' + consumed[0] + ' arañas y ' + consumed[1] + ' drones.'
      : 'Acerca las unidades seleccionadas a la torre E.';
    const patrolWarning = candidates.some(unit => unit.monitor) ? ' Los drones usados abandonan su patrulla.' : '';
    setCommandHint(towerFusionButton, summary + ' Progreso: ' + towerFusionProgress() + '.' + patrolWarning);
  }
  $('open-site-lab').hidden = unit !== researchLab;
  for (const id of ['unit-orders', 'patrol-orders']) {
    const group = $(id);
    group.hidden = gaia || ended || !group.querySelector('.action-button:not([hidden])');
  }
  if (missionSites.includes(unit)) {
    const assigned = assignedDefenders(unit).length;
    label += (label ? ' · ' : '') + 'Defensa ' + assigned + '/' + patrolSize +
      ' · Reserva ' + hostedDrones.length + '/' + droneReserveCapacity(unit) + '.';
  }
  if (unit === hall) label += (label ? ' · ' : '') + 'Routers guarecidos ' + activeTowerRouters().length + '/' + routerLimit + '.';
  if (!hostedSwitch && unit?.hadCommandSwitch) label += (label ? ' · ' : '') + 'Sin switch local.';
  if (hostedSwitch?.stationedAt) label += (label ? ' · ' : '') +
    ('Enlaces ' + hostedSwitches.length + '/' + relaySlotsPerSite +
      (hostedSwitches.some(relay => liveContact(relay.contact)) ? ' · Bugs detectados.' : ' · Monitoreando bugs.'));
  launcher.hidden = unit !== droneFactory;
  launcher.disabled = !canDeploy('drone');
  if (unit?.airPatrol) label = hasDuty(unit) ? 'En patrulla · Pulsa Patrullar para cancelar.'
    : 'Patrulla circular · Puede recibir otras órdenes.';
  if (unit?.guard) label = 'Protegiendo · Pulsa Proteger para cancelar.';
  if (task.textContent !== label) task.textContent = label;
  task.hidden = !label || gaia || ended;

  const focus = sites.has(hall) ? hall : sites.keys().next().value;
  const telemetry = $('telemetry');
  const structure = isStructure(unit) ? unit : unit?.monitor?.structure ?? focus;
  telemetry.hidden = !structure || ended;
  $('field-details').hidden = task.hidden && telemetry.hidden && strategy.hidden;
  if (telemetry.hidden) {
    updateFieldAlert(!!unit?.refuge);
    return;
  }
  const site = sites.get(structure);
  const status = kinds[structure.kind] + ' · Defensa ' + (site?.drones.length ?? 0) + '/' + patrolSize + ' · Enrutados ' + (site?.routed ?? 0) + '/' + patrolSize;
  const integrity = Math.ceil(structure.hp / maxHealth[structure.kind] * 100);
  const residents = activeStationedRelays(structure);
  const threats = objects.filter(obj => isHostile(obj) && !obj.drop &&
    (site?.drones.some(drone => linkedWithin(drone, obj, detectionRange.drone)) ||
      residents.some(relay => linkedWithin(relay, obj, detectionRange.relay)))).length;
  const warning = threats ? ' · ' + threats + (threats === 1 ? ' hostil cerca' : ' hostiles cerca')
    : structure === hall ? dropWave ? ' · Nave hostil detectada' : !armamentPhase && waves >= waveGoal ? ' · Última oleada de monitoreo' : ' · Refuerzos en ' + Math.max(0, Math.ceil(nextWave - time)) + ' s'
      : ' · Sin hostiles cerca';
  const threatLabel = missionSites.includes(structure) ? 'Infraestructura crítica · ' : '';
  const response = (structure.responseCount ? ' · Defensa: ' + structure.responseCount + ' unidades' : '') +
    (structure.repairCrew ? ' · Reparación: ' + kinds[structure.repairCrew.kind] : '');
  const redundantLinks = residents.length ? ' · Enlaces ' + residents.length + '/' + relaySlotsPerSite : '';
  const report = threatLabel + status + ' · Integridad ' + integrity + '%' + redundantLinks + warning + response;
  if (telemetry.textContent !== report) telemetry.textContent = report;
  const alert = integrity <= 35 || threats > 0;
  telemetry.classList.toggle('critical', alert);
  updateFieldAlert(alert || !!unit?.refuge);
}
function updateFieldAlert(alert) {
  const details = $('field-details');
  const label = alert ? 'Alerta de campo' : 'Estado de campo';
  details.classList.toggle('critical', alert);
  if (details.firstElementChild.textContent !== label) details.firstElementChild.textContent = label;
}

function updateRickCard() {
  const card = $('rick-card');
  const crew = selectedRicks();
  card.hidden = !crew.length || gaia;
  if (card.hidden) return;
  const hp = crew.reduce((sum, unit) => sum + Math.ceil(unit.hp), 0), max = maxHealth.hero * crew.length;
  const label = (crew.length > 1 ? crew.length + ' Ricks · ' : '') + hp + ' / ' + max + ' PV';
  if ($('rick-hp').textContent !== label) $('rick-hp').textContent = label;
  const meter = $('rick-health');
  meter.max = max;
  meter.value = hp;
  for (const button of card.querySelectorAll('button')) button.disabled = ended;
  const bottle = $('rick-heal');
  const bottles = crew.filter(unit => unit.bottleReady !== false).length;
  bottle.disabled = ended || paused || !crew.some(canDrinkBottle);
  bottle.dataset.charge = bottles ? '1' : '0';
  setCommandHint(bottle, bottles ? 'Botellas listas: ' + bottles + ' · Recuperan hasta ' + bottleHealing + ' PV por Rick.'
    : 'Las botellas se recargan en la base de E Corp con la vida al 100 %.');
  $('rick-repair').disabled = ended || paused || gaia || !needsRepair(hall) || crew.every(hasDuty) || tutorialRepairLocked();
  $('rick-emp').hidden = !empWeaponUnlocked;
  $('rick-emp').disabled = !canFireRickEmp();
  $('hire-rick').disabled = !canHireRick();
  $('rick-drone').disabled = !canDeploy('drone');
  $('rick-spiders').disabled = !canDeploy('spider');
}
const ray = new T.Raycaster();
const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
const pickCanvas = document.createElement('canvas');
pickCanvas.width = pickCanvas.height = 1;
const pickPixel = pickCanvas.getContext('2d', { willReadFrequently: true });
const resourceSilhouetteMaterial = new T.SpriteMaterial({
  map: resourceSprites.get('chips').map, color: 0x64f9e7, opacity: .64, transparent: true,
  alphaTest: .15, depthWrite: false, depthFunc: T.GreaterDepth, fog: false
});
resourceSilhouetteMaterial.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuse;');
};
const resourceSilhouette = new T.Sprite(resourceSilhouetteMaterial);
resourceSilhouette.renderOrder = 20;
resourceSilhouette.visible = false;
scene.add(resourceSilhouette);
let hoveredResource;
let hoveredBuilding;
const buildingFunctions = {
  clinic: 'Cura a Rick dentro del área verde.',
  workshop: 'Repara drones, arañas y otros robots dentro del área naranja.',
  dataCenter: 'Instalación crítica de la red. Puede alojar switches de monitoreo.',
  droneFactory: 'Construye drones y recibe aleación y tierras raras.',
  nuclearPlant: 'Recibe mineral nuclear recolectado por las arañas.',
  generator: 'Recibe la energía que recolectan las arañas.',
  radio: 'Instalación crítica de comunicaciones. Puede alojar switches de monitoreo.',
  researchLab: 'Procesa chips y restos. Desde aquí se investigan nuevas tecnologías.',
  tower: 'Dispara pulsos contra enemigos que entran en su alcance.'
};
const buildingCard = $('building-card');
const buildingName = $('building-name');
const buildingFunction = $('building-function');
const buildingHealth = $('building-health');
const buildingHealthValue = $('building-health-value');
function updateBuildingCard() {
  const building = hoveredBuilding && !hoveredBuilding.dead ? hoveredBuilding : selected;
  buildingCard.hidden = ended || gaia || !!drag || !!order || !!airOrder || !isStructure(building) || building.dead;
  if (buildingCard.hidden) return;
  const name = building === hall ? 'Torre E Corp' : kinds[building.kind];
  const description = building === hall
    ? (towerArmed() ? 'Conecta los routers de la red, cura a Rick y coordina los silos de misiles.' : 'Conecta los routers de la red y cura a Rick dentro de su área de influencia.')
    : buildingFunctions[building.kind] ?? specialtyDefenses[building.kind]?.tip ?? '';
  const max = maxHealth[building.kind];
  const hp = Math.min(max, Math.max(0, Math.ceil(building.hp)));
  const ratio = building.hp / max;
  const health = hp + ' / ' + max + ' PV';
  if (buildingName.textContent !== name) buildingName.textContent = name;
  if (buildingFunction.textContent !== description) buildingFunction.textContent = description;
  if (buildingHealth.max !== max) buildingHealth.max = max;
  if (buildingHealth.value !== hp) buildingHealth.value = hp;
  if (buildingHealthValue.textContent !== health) buildingHealthValue.textContent = health;
  const severity = ratio < .25 ? 'critical' : ratio < .5 ? 'danger' : ratio < 1 ? 'damaged' : 'ok';
  if (buildingCard.dataset.health !== severity) buildingCard.dataset.health = severity;
}

function visibleAlphaHit(hit) {
  const material = hit.object.material;
  const map = material?.map;
  const image = map?.image;
  if (!hit.object.isSprite || !hit.uv || !image?.width) return true;
  const uv = map.transformUv(hit.uv.clone());
  const x = T.MathUtils.clamp(Math.floor(uv.x * image.width), 0, image.width - 1);
  const y = T.MathUtils.clamp(Math.floor(uv.y * image.height), 0, image.height - 1);
  pickPixel.clearRect(0, 0, 1, 1);
  pickPixel.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
  return pickPixel.getImageData(0, 0, 1, 1).data[3] >= Math.max(.12, material.alphaTest) * 255;
}
const towerOcclusionAnchor = new T.Vector3();
const towerOcclusionPoint = new T.Vector3();
function repositionUnitsBehindTower(now) {
  if (now < towerRepositionAt || paused || gaia || ended || $('mission-difficulty-dialog').open || $('audio-dialog').open) return;
  towerRepositionAt = Infinity;
  if (hall.dead) return;
  const { towerBody } = hall.view.userData;
  towerOcclusionAnchor.copy(pos(hall)).add(towerBody.position).applyMatrix4(camera.matrixWorldInverse);
  for (const unit of objects) {
    if (!isMobile(unit) || unit.dead || isProtected(unit) || hasDuty(unit)) continue;
    unit.towerDetour = null;
    if (unit.drop || unit.construction || unit.garrisonTarget || unit.charge ||
        unit.deploying || unit.serviceStop || bossUnavailable(unit)) continue;
    const sprite = unit.view.userData.sprite;
    if (!sprite?.isSprite) continue;
    towerOcclusionPoint.copy(pos(unit)).add(sprite.position).applyMatrix4(camera.matrixWorldInverse);
    const silhouetteHalfWidth = towerBody.scale.x * .29 + sprite.scale.x * .24;
    const height = sprite.scale.y;
    const hiddenByTower = towerOcclusionPoint.z < towerOcclusionAnchor.z - .65 &&
      Math.abs(towerOcclusionPoint.x - towerOcclusionAnchor.x) < silhouetteHalfWidth &&
      towerOcclusionPoint.y + height * (1 - sprite.center.y) > towerOcclusionAnchor.y + .3 &&
      towerOcclusionPoint.y - height * sprite.center.y < towerOcclusionAnchor.y + telecomHeight;
    if (!hiddenByTower) continue;
    const clearance = Math.max(towerClearance, silhouetteHalfWidth + 1.2);
    unit.towerDetour = keepParkingVisible(pos(unit).clone(), clearance);
    unit.swingAt = undefined;
    if (unit.destination) keepParkingVisible(unit.destination);
  }
}
function pickMapEntity(preferResource) {
  const hits = ray.intersectObjects(objects.filter(obj => !isProtected(obj)).map(obj => obj.view), true);
  let fallback;
  for (const hit of hits) {
    const entity = hit.object.userData.entity;
    if (!entity || !visibleAlphaHit(hit)) continue;
    if (!preferResource || isResource(entity)) return entity;
    fallback ??= entity;
  }
  return fallback;
}
const selectionCenter = new T.Vector3();
function projectUnit(unit) {
  const sprite = unit.view.userData.sprite;
  selectionCenter.set(sprite.scale.x * (.5 - sprite.center.x), sprite.scale.y * (.5 - sprite.center.y), 0).applyQuaternion(camera.quaternion)
    .add(pos(unit)).add(sprite.position);
  return selectionCenter.project(camera);
}
renderer.domElement.ondblclick = event => {
  if (ended || gaia || order || airOrder) return;
  setPointerRay(event);
  const unit = pickMapEntity(false);
  if (!isOwn(unit) || !['spider', 'drone'].includes(unit.kind)) return;
  selectUnits(objects.filter(candidate => {
    if (candidate.kind !== unit.kind || !isOwn(candidate)) return false;
    const { x, y, z } = projectUnit(candidate);
    return Math.abs(x) <= 1 && Math.abs(y) <= 1 && Math.abs(z) <= 1;
  }));
};
function updateResourceSilhouette() {
  const resource = hoveredResource && !hoveredResource.dead ? hoveredResource : isResource(selected) ? selected : null;
  resourceSilhouette.visible = !!resource && !gaia && !ended;
  if (!resourceSilhouette.visible) return;
  const sprite = resource.view.children[0];
  resourceSilhouette.position.copy(pos(resource)).add(sprite.position);
  resourceSilhouette.scale.copy(sprite.scale);
  resourceSilhouette.center.copy(sprite.center);
  resourceSilhouetteMaterial.map = sprite.material.map;
}
function setPointerRay(event) {
  ray.setFromCamera(new T.Vector2(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2), camera);
}
function screenPoint(event) {
  setPointerRay(event);
  const point = ray.ray.intersectPlane(plane, new T.Vector3());
  return point && Math.max(Math.abs(point.x), Math.abs(point.z)) < 62 ? point : null;
}
renderer.domElement.oncontextmenu = e => e.preventDefault();
renderer.domElement.onauxclick = e => { if (e.button === 1) e.preventDefault(); };
function handleMapClick(e, button = e.button) {
  if (ended || ![0, 2].includes(button) || monitoringTutorial && monitoringTutorial.step <= 1) return;
  if (airOrder && airOrder !== 'garrison' && button === 2) {
    airOrder = null;
    show('Orden aérea cancelada.');
    return;
  }
  if (order && button === 2) {
    cancelConstruction();
    return;
  }
  const point = screenPoint(e);
  const preferResource = e.altKey || e.pointerType === 'touch' && button === 2 && !!selectedBuilder()?.gatherKind;
  const hit = pickMapEntity(preferResource);
  if (!point && !(airOrder === 'garrison' && hit)) return;
  if (gaia) {
    if (button === 2 && isResource(hit)) remove(hit);
    if (button === 0) add($('object').value, point.x, point.z);
  } else if (airOrder && (button === 0 || airOrder === 'garrison')) {
    applyAirOrder(point, hit);
  } else if (order && button === 0) {
    const { builder, kind } = order;
    if (builder.dead) {
      order = null;
      return;
    }
    const previousPoint = order.point;
    const sitePoint = snapConstructionPlot(point);
    order.point = sitePoint;
    if (!clearBuildingSite(sitePoint, builder, kind) || !canConstruct(kind)) {
      show(isBehindTower(sitePoint) ? 'Construye delante de la torre E o en uno de sus costados.'
        : recoveryPhase && isDefenseTurret(kind) && !insideFireBelt(sitePoint)
          ? 'Coloca la torreta dentro del cinturón de fuego.' : 'Ubicación bloqueada o recursos insuficientes.');
      return;
    }
    if (e.pointerType === 'touch' && (!previousPoint || previousPoint.distanceToSquared(sitePoint) > 4)) {
      show('Toca de nuevo la vista previa para construir.');
      return;
    }
    builder.airPatrol = null;
    builder.construction = { kind, point: sitePoint, remaining: constructionDuration };
    builder.towerDetour = null;
    builder.gatherKind = null;
    builder.recoveryOrder = false;
    builder.serviceStop = null;
    builder.hauling = false;
    builder.target = null;
    builder.destination = null;
    builder.pendingShot = null;
    order = null;
    show('Araña enviada a construir.');
  } else if (button === 0) {
    if (e.shiftKey && hit && isMobile(hit) && isOwn(hit))
      selectUnits(selection.includes(hit) ? selection.filter(unit => unit !== hit) : [...selection.filter(isMobile), hit]);
    else if (delegatedUnit(hit)) {
      select(null);
      show(systemsRestarting(hit) ? 'Unidad reiniciando sistemas · ' + Math.ceil(hit.restartUntil - time) + ' s.' : 'Unidad bajo control del edificio o switch asignado.');
    } else select(hit || null);
  } else {
    const moving = selection.filter(unit => isMobile(unit) && isOwn(unit) && !unit.refuge && !hasDuty(unit));
    if (!moving.length && selection.some(hasDuty)) {
      show('Cancela Patrullar o Proteger para dar otra orden.');
      return;
    }
    const commandNode = relayOnline(hit) ? hit : e.shiftKey && activeStationedRelays(hit).find(relay => relayLoad(relay) < switchCapacity);
    if (relayOnline(commandNode) && (!commandNode.garrisonTarget) && moving.some(unit => unit.kind === 'drone')) {
      assignCommandRelay(moving, commandNode);
      return;
    }
    const ordered = hit?.mecha ? moving.filter(unit => canDamageWithShots(unit, hit)) : moving;
    if (ordered.length < moving.length) show(hullAcceptsShots(hit) ? 'Solo Rick o los misiles dañan ese casco.' : missileOnlyWarning);
    const columns = Math.ceil(Math.sqrt(ordered.length));
    for (const [index, unit] of ordered.entries()) {
      if (unit.kind !== 'drone' && canStation(unit, hit) && !hit.dead) {
        orderGarrison(unit, hit);
        continue;
      }
      unit.garrisonTarget = null;
      unit.airPatrol = null;
      const service = serviceSites[hit?.kind];
      const needsService = service && canRestore(service, unit) && unit.hp < maxHealth[unit.kind];
      if (unit.kind === 'drone' && isStructure(hit) && hit !== hall && !needsService) {
        assignMonitor(unit, hit);
        continue;
      }
      unit.serviceStop = null;
      if (unit.kind !== 'drone' || !isHostile(hit)) unit.monitor = null;
      unit.construction = null;
      unit.towerDetour = null;
      unit.pendingShot = null;
      unit.burst = null;
      unit.gatherKind = null;
      unit.recoveryOrder = false;
      if (unit.cargo) unit.hauling = false;
      if (needsService) {
        unit.serviceStop = hit;
        unit.target = null;
        unit.destination = null;
        show('Unidad enviada a ' + kinds[hit.kind] + '.');
        continue;
      }
      const repairable = needsRepair(hit) || unit.kind === 'hero' && needsMachineRepair(hit);
      if (unit.cargo) {
        const destination = cargoDestination(unit.cargo.kind);
        unit.hauling = hit === destination || isResource(hit);
        if (unit.hauling && hit === destination) {
          unit.target = null;
          unit.destination = null;
          continue;
        }
      }
      const canCollect = unit.kind === 'hero' || unit.kind === 'spider';
      const canFix = canCollect || unit.kind === 'repairBot';
      unit.target = (isHostile(hit) && !['spider', 'repairBot', 'relay'].includes(unit.kind)) ||
        (canCollect && isResource(hit)) || (canFix && repairable) ? hit : null;
      if (unit.kind === 'hero' && needsMachineRepair(unit.target)) show('Rick en camino para reparar ' + kinds[unit.target.kind] + '.');
      if (unit.kind === 'spider' && isResource(unit.target)) unit.gatherKind = unit.target.kind;
      unit.destination = unit.target ? null : point.clone();
      if (moving.length > 1 && unit.destination) {
        unit.destination.x = T.MathUtils.clamp(point.x + (index % columns - (columns - 1) / 2) * 2.2, -61, 61);
        unit.destination.z = T.MathUtils.clamp(point.z + Math.floor(index / columns) * 2.2, -61, 61);
      }
      if (unit.destination) keepParkingVisible(unit.destination);
    }
  }
}

const selectionBox = document.createElement('div');
selectionBox.className = 'selection-box';
selectionBox.hidden = true;
$('game').append(selectionBox);
let touchMode = 'select';
const touchTools = document.querySelector('.touch-tools');
for (const button of touchTools.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    touchMode = button.dataset.mode;
    for (const tool of touchTools.querySelectorAll('[data-mode]'))
      tool.setAttribute('aria-pressed', tool === button);
  };
}
const changeZoom = factor => { zoom = T.MathUtils.clamp(zoom * factor, 17, 62); };
$('zoom-out').onclick = () => changeZoom(1.14);
$('zoom-in').onclick = () => changeZoom(1 / 1.14);
const removeTool = $('gaia-remove');
removeTool.onclick = () => {
  const removing = removeTool.getAttribute('aria-pressed') !== 'true';
  removeTool.setAttribute('aria-pressed', removing);
  removeTool.textContent = removing ? 'Volver a colocar' : 'Quitar';
};
let drag;
function dragBounds(e) {
  const x = Math.min(e.clientX, drag.x), y = Math.min(e.clientY, drag.y);
  return { x, y, width: Math.abs(e.clientX - drag.x), height: Math.abs(e.clientY - drag.y) };
}
function isDrag(bounds) { return Math.max(bounds.width, bounds.height) >= 6; }
renderer.domElement.onpointerdown = e => {
  if (drag || ended) return;
  const touch = e.pointerType === 'touch';
  if (!touch && e.button === 1) {
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: 'pan' };
    renderer.domElement.classList.add('camera-dragging');
    renderer.domElement.setPointerCapture(e.pointerId);
    return;
  }
  if (!touch && (e.button !== 0 || gaia || order || airOrder)) {
    handleMapClick(e);
    return;
  }
  if (e.button !== 0) return;
  const mode = !touch ? 'select' :
    touchMode === 'pan' ? 'pan' :
    gaia || order || airOrder ? 'edit' : touchMode;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mode };
  renderer.domElement.setPointerCapture(e.pointerId);
};
renderer.domElement.onpointermove = e => {
  if (order && e.pointerType !== 'touch') order.pointer = { clientX: e.clientX, clientY: e.clientY };
  if (!drag && !order && e.pointerType !== 'touch') {
    const hit = screenPoint(e) ? pickMapEntity(e.altKey) : null;
    hoveredResource = isResource(hit) ? hit : null;
    hoveredBuilding = isStructure(hit) ? hit : null;
  }
  if (drag?.id !== e.pointerId) return;
  if (drag.mode === 'pan') {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const pixelsToWorld = 2 * zoom / innerHeight;
    const basis = camera.matrixWorld.elements;
    const verticalScale = basis[4] ** 2 + basis[6] ** 2;
    cameraMove.set(-dx * basis[0] + dy * basis[4] / verticalScale, 0, -dx * basis[2] + dy * basis[6] / verticalScale);
    center.addScaledVector(cameraMove, pixelsToWorld);
    center.x = T.MathUtils.clamp(center.x, -44, 44);
    center.z = T.MathUtils.clamp(center.z, -44, 44);
    Object.assign(drag, { x: e.clientX, y: e.clientY });
    return;
  }
  if (drag.mode !== 'select') return;
  const { x, y, width, height } = dragBounds(e);
  selectionBox.hidden = !isDrag({ width, height });
  Object.assign(selectionBox.style, { left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px' });
};
renderer.domElement.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  const bounds = dragBounds(e), { mode } = drag;
  drag = null;
  selectionBox.hidden = true;
  if (mode === 'pan') {
    renderer.domElement.classList.remove('camera-dragging');
    return;
  }
  if (!isDrag(bounds)) {
    const secondary = mode === 'order' || (gaia && mode === 'edit' && removeTool.getAttribute('aria-pressed') === 'true');
    handleMapClick(e, secondary ? 2 : 0);
    return;
  }
  if (mode !== 'select' || ended || gaia || order || airOrder) return;
  const matches = objects.filter(unit => {
    if (!isOwn(unit) || !isMobile(unit)) return false;
    const sprite = unit.view.userData.sprite;
    const projected = projectUnit(unit);
    if (Math.abs(projected.z) > 1) return false;
    const x = (projected.x + 1) * innerWidth / 2;
    const y = (1 - projected.y) * innerHeight / 2;
    const halfWidth = sprite.scale.x * innerWidth / (camera.right - camera.left) * .32;
    const halfHeight = sprite.scale.y * innerHeight / (camera.top - camera.bottom) * .44;
    return x + halfWidth >= bounds.x && x - halfWidth <= bounds.x + bounds.width &&
      y + halfHeight >= bounds.y && y - halfHeight <= bounds.y + bounds.height;
  });
  selectUnits(e.shiftKey ? [...new Set([...selection.filter(isMobile), ...matches])] : matches);
};
renderer.domElement.onpointercancel = renderer.domElement.onlostpointercapture = () => {
  renderer.domElement.classList.remove('camera-dragging');
  drag = null;
  selectionBox.hidden = true;
};
renderer.domElement.onpointerleave = () => {
  hoveredResource = null;
  hoveredBuilding = null;
  if (order?.pointer) {
    order.pointer = null;
    order.point = null;
  }
};
renderer.domElement.onwheel = e => {
  e.preventDefault();
  if (e.shiftKey) rotateCamera(Math.sign(e.deltaY) * Math.PI / 12);
  else changeZoom(e.deltaY > 0 ? 1.09 : .92);
};
function rotateCamera(amount) {
  if (!amount) return;
  towerRepositionAt = performance.now() + 160;
  cameraYaw = T.MathUtils.euclideanModulo(cameraYaw + amount, Math.PI * 2);
}
$('camera-left').onclick = () => rotateCamera(-Math.PI / 8);
$('camera-right').onclick = () => rotateCamera(Math.PI / 8);
const keys = new Set();
addEventListener('keydown', e => {
  if (!document.body.classList.contains('playing') || terminal.open || lab.open || rickResume.open || $('mission-difficulty-dialog').open || $('match-result').open ||
      e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'Delete') {
    e.preventDefault();
    if (e.repeat || ended || gaia || paused) return;
    const units = selection.filter(unit => isAlliedRobot(unit) && !delegatedUnit(unit) && !hasDuty(unit));
    for (const unit of units) destroyFriendlyRobot(unit);
    if (units.length) show('Robots desmantelados: ' + units.length + ' · Recupera sus restos con arañas.');
    return;
  }
  if (e.key === 'Escape' && airOrder) {
    airOrder = null;
    show('Orden aérea cancelada.');
    return;
  }
  if (e.key === 'Escape' && order) {
    cancelConstruction();
    return;
  }
  if (e.key === 'Enter' && !e.repeat && !e.target.closest?.('button, summary, a')) {
    e.preventDefault();
    $('console').click();
  } else if (e.key.toLowerCase() === 'r') {
    rotateCamera(-cameraYaw);
  } else keys.add(e.key.toLowerCase());
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function hireRickPosition(source) {
  const origin = pos(source);
  for (let distance = 3; distance <= 15; distance += 3) {
    for (let direction = 0; direction < 8; direction++) {
      const angle = cameraAngle + cameraYaw + direction * Math.PI / 4;
      const candidate = new T.Vector3(origin.x + distance * Math.sin(angle), 0, origin.z + distance * Math.cos(angle));
      if (Math.max(Math.abs(candidate.x), Math.abs(candidate.z)) <= 61 && !isBehindTower(candidate) &&
          !objects.some(unit => pos(unit).distanceToSquared(candidate) < 4)) return candidate;
    }
  }
  return null;
}
const rickChat = $('rick-chat');
function dismissRickChat() {
  rickChat.hidden = true;
}
$('rick-chat-dismiss').onclick = () => {
  dismissRickChat();
  if (monitoringTutorial?.intro === 'rick') {
    monitoringTutorial.intro = null;
    monitoringTutorial.heroReadyAt = time + 1;
    rickChat.classList.remove('intro-hire-message');
    $('field-chats').append(rickChat);
  }
};
function thankRickEmployer() {
  rickChat.hidden = false;
  $('rick-chat-message').textContent = 'Gracias Jefe, prometo no defraudarle';
}
const rickResume = $('rick-resume');
$('rick-export-pdf').onclick = () => window.print();
const rickResumeStatus = $('rick-resume-status');
const canHireRick = () => !ended && !paused && !gaia && troopCount() < currentDifficulty.troopLimit;
let initialHire = false;
let resumeContent;
async function loadRickResume() {
  if (!import.meta.env.DEV) return;
  resumeContent ??= fetch('/__cyberops_rick_resume')
    .then(response => response.ok && response.headers.get('content-type')?.includes('application/json') ? response.json() : null)
    .catch(() => null);
  const sections = await resumeContent;
  if (!sections || !rickResume.open) return;
  const documentPanel = $('rick-resume-document');
  if (!documentPanel.hasChildNodes()) {
    for (const { title, blocks } of sections) {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = title;
      section.append(heading);
      let list;
      for (const { type, text } of blocks) {
        const line = document.createElement(type === 'bullet' ? 'li' : type === 'heading' ? 'h4' : 'p');
        line.textContent = text;
        if (type === 'bullet') {
          if (!list) {
            list = document.createElement('ul');
            section.append(list);
          }
          list.append(line);
        } else {
          list = null;
          section.append(line);
        }
      }
      documentPanel.append(section);
    }
  }
  documentPanel.hidden = false;
  $('rick-resume-summary').hidden = true;
  rickResume.classList.add('with-dossier');
}
function openRickResume(firstHire = false) {
  initialHire = firstHire;
  keys.clear();
  rickResume.returnValue = '';
  rickResumeStatus.hidden = true;
  rickResume.showModal();
  $('rick-resume-content').scrollTop = 0;
  const confirm = $('confirm-hire-rick');
  const exportPdf = $('rick-export-pdf');
  confirm.disabled = exportPdf.disabled = true;
  void loadRickResume().finally(() => { confirm.disabled = exportPdf.disabled = false; });
}
export function reviewInitialRickHire() {
  openRickResume(true);
  return new Promise(resolve => rickResume.addEventListener('close', () => resolve(rickResume.returnValue === 'hire'), { once: true }));
}
$('hire-rick').onclick = () => {
  if (!selectedRicks().length || !canHireRick() || rickResume.open) return;
  openRickResume();
};
$('rick-resume-form').onsubmit = event => {
  if (event.submitter?.value !== 'hire') return;
  event.preventDefault();
  if (initialHire) {
    rickResume.close('hire');
    return;
  }
  const source = selectedRicks()[0];
  const position = source && canHireRick() ? hireRickPosition(source) : null;
  if (!position) {
    rickResumeStatus.textContent = source && canHireRick()
      ? 'Mueve a Rick a una zona despejada para llamar al refuerzo.'
      : 'La contratación no está disponible ahora.';
    rickResumeStatus.hidden = false;
    return;
  }
  add('hero', position.x, position.z).heading = source.heading;
  rickResume.close('hire');
  thankRickEmployer();
  fieldSound('deploy', position);
  show('Rick contratado. El selector de Rick reúne a todos los disponibles.');
  if (currentBriefing) announceSecurityBriefing(currentBriefing.title, currentBriefing.objective, true);
};
const terminal = $('terminal');
function terminalLine(message) {
  const log = $('terminal-log');
  log.textContent = (log.textContent + message + '\n').split('\n').slice(-42).join('\n');
  log.scrollTop = log.scrollHeight;
}
$('console').onclick = () => {
  const rick = objects.find(o => o.kind === 'hero');
  if (ended || !rick || terminal.open) return;
  keys.clear();
  terminal.showModal();
  if (!$('terminal-log').textContent) terminalLine('Matrix conectada. Escribe ayuda.');
  $('terminal-input').focus();
};
$('close-console').onclick = () => terminal.close();
$('terminal-form').onsubmit = event => {
  event.preventDefault();
  const input = $('terminal-input');
  const command = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
  const [action, type, amount, extra] = command.split(' ');
  input.value = '';
  if (!command) return;
  const rick = objects.find(o => o.kind === 'hero');
  if (ended || !rick) {
    terminalLine('Conexión cerrada.');
    return;
  }
  terminalLine('> ' + command);
  if (action === 'ayuda' && !type) {
    terminalLine('gaia · pausa · modo ataque|curacion · recurso energia|chips|aleacion N · reparar · gift from the gods');
  } else if (command === 'gift from the gods') {
    const bonus = currentDifficulty.budget;
    for (const resource of Object.keys(stock)) stock[resource] += bonus;
    terminalLine('+' + bonus.toLocaleString('es-CL') + ' de cada recurso.');
  } else if (action === 'gaia' && !type) {
    $('gaia').click();
    terminalLine(gaia ? 'Gaia activada.' : 'Gaia cerrada.');
  } else if (action === 'pausa' && !type) {
    $('pause').click();
    terminalLine(paused ? 'Simulación pausada.' : 'Simulación reanudada.');
  } else if (action === 'modo' && !amount && ['ataque', 'curacion', 'curación'].includes(type)) {
    setRickMode(rick, type === 'ataque' ? 'ataque' : 'curación');
    select(rick);
    terminalLine('Modo ' + mode + '.');
  } else if (action === 'recurso' && !extra && ['energia', 'chips', 'aleacion'].includes(type) && /^\d{1,4}$/.test(amount ?? '') && Number(amount) >= 1 && Number(amount) <= 1000) {
    const resource = { energia: 'energy', chips: 'chips', aleacion: 'alloy' }[type];
    stock[resource] += Number(amount);
    terminalLine('+' + Number(amount) + ' de ' + type + '.');
  } else if (action === 'reparar' && !type) {
    hall.hp = maxHealth.hall;
    terminalLine('Torre reparada.');
  } else terminalLine('Comando inválido. Escribe ayuda.');
};
const lab = $('lab');
const labOptions = [];
function registerLabOption(container, icon, specialization, getOption) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tech-card';
  const image = document.createElement('span');
  image.className = 'action-icon icon-' + icon;
  image.setAttribute('aria-hidden', 'true');
  const text = document.createElement('span');
  text.className = 'tech-card-text';
  const title = document.createElement('strong');
  const badges = document.createElement('span');
  badges.className = 'tech-badges';
  const category = document.createElement('span');
  category.textContent = specialization;
  const level = document.createElement('span');
  const state = document.createElement('span');
  state.className = 'tech-state';
  const detail = document.createElement('small');
  const cost = document.createElement('small');
  badges.append(category, level, state);
  text.append(title, badges, detail, cost);
  button.append(image, text);
  button.onclick = () => {
    const option = getOption();
    if (!canResearch(option)) return;
    researchPoints -= option.cost;
    if (option.resources) pay(option.resources);
    option.apply();
    show(option.description);
    updateLab();
  };
  $(container).append(button);
  labOptions.push({ button, title, level, state, detail, cost, getOption });
}
function canResearch(option) {
  return !ended && !researchLab.dead && !option.complete && researchPoints >= option.cost &&
    (!option.resources || canPay(option.resources)) && !option.blocked;
}
for (const [i, tech] of technologies.entries())
  registerLabOption('support-' + i, ['tower', 'monitor', 'repair'][i], ['Potencia', 'Sensores', 'Reparación'][i],
    () => ({ ...tech, complete: researched.has(i), apply: () => researched.add(i) }));
for (const [kind, weapon, armor, damage, health] of combatResearch) {
  for (const [title, stat, increase] of [[weapon, 'damage', damage], [armor, 'health', health]]) {
    const key = kind + ':' + stat;
    registerLabOption('combat-' + kind, kind === 'hero' ? 'rick' : kind, stat === 'damage' ? 'Armamento' : 'Blindaje', () => {
      const level = combatLevels[key] ?? 0;
      return {
        title,
        level: level + ' → ' + (level + 1),
        description: '+' + increase + (stat === 'damage' ? ' de daño por disparo.' : ' PV para las unidades actuales y futuras.'),
        cost: 2 + level * 2 + Math.floor(level ** 2 / 2),
        apply: () => {
          combatLevels[key] = level + 1;
          if (stat === 'damage') bonusDamage[kind] = (bonusDamage[kind] ?? 0) + increase;
          else {
            maxHealth[kind] += increase;
            for (const item of objects) if (item.kind === kind) item.hp += increase;
          }
        }
      };
    });
  }
}
registerLabOption('kamikaze-research', 'tower-defense', 'Defensa', () => ({
  title: 'Carga kamikaze', level: 1, cost: 2, resources: { chips: 30 },
  blocked: !armamentPhase, requirement: 'Disponible al desbloquear Armamento.',
  description: 'Las unidades en protección detonan al morir y dañan a los enemigos cercanos.',
  complete: researched.has('kamikaze'), apply: () => researched.add('kamikaze')
}));
const labResourceNames = { rareEarth: 'tierras raras', chips: 'chips', alloy: 'aleación', energy: 'energía', batteries: 'baterías', uranium: 'mineral nuclear' };
for (const [index, stage] of orbitalStages.entries()) {
  registerLabOption('orbital-research', ['orbital', 'monitor', 'orbital'][index], 'Orbital', () => {
    const requirement = index > orbitalLevel ? 'Requiere ' + orbitalStages[index - 1].title + '.'
      : index === 0 && hall.hp < maxHealth.hall ? 'Repara la torre E al 100 % con Rick.' : '';
    const description = stage.damage + ' de daño por pulso. Disparo automático contra naves en retirada.';
    return { ...stage, level: index + 1, complete: orbitalLevel > index, blocked: !!requirement,
      requirement, description, apply: () => { orbitalLevel++; } };
  });
}
registerLabOption('turret-research', 'tower', 'Torreta base', () => ({
  title: 'Torreta automática',
  cost: 2,
  complete: turretResearchDone,
  description: 'Permite a las arañas construir una torreta láser que dispara automáticamente contra los bugs.',
  apply: () => { turretResearchDone = true; }
}));
for (const [kind, defense] of Object.entries(specialtyDefenses)) {
  registerLabOption(kind + '-research', kind === 'machineGun' ? 'machine-gun' : 'anti-air', kind === 'machineGun' ? 'Terrestre' : 'Antiaérea', () => ({
    title: kinds[kind],
    requirement: !armamentPhase ? 'Se abre en Armamento.' : processedWrecks < defense.wrecks ? Math.min(processedWrecks, defense.wrecks) + '/' + defense.wrecks + ' restos entregados.' : '',
    cost: defense.points,
    blocked: !armamentPhase || processedWrecks < defense.wrecks,
    complete: unlockedDefenses.has(kind),
    description: defense.tip,
    apply: () => unlockedDefenses.add(kind)
  }));
}
registerLabOption('missile-research', 'silo', 'Silos · Torre E', () => {
  const enoughWrecks = processedWrecks >= missileWreckGoal;
  const progress = Math.min(processedWrecks, missileWreckGoal) + '/' + missileWreckGoal + ' restos';
  return {
    title: 'Misiles guiados',
    requirement: !armamentPhase ? 'Se abre en Armamento.' : enoughWrecks ? '' : progress + ' entregados.',
    cost: 3,
    complete: missileResearchDone,
    blocked: !armamentPhase || !enoughWrecks,
    description: armamentPhase ? 'Analiza restos enemigos y desbloquea la integración de 5 arañas y 3 drones.'
      : 'Disponible al completar las diez oleadas de monitoreo.',
    apply: () => { missileResearchDone = true; }
  };
});
registerLabOption('emp-research', 'emp', 'Guerra electrónica', () => ({
  title: 'EMP táctico',
  level: 1,
  cost: 3,
  complete: empWeaponUnlocked,
  blocked: !empCoreRecovered,
  requirement: empCoreRecovered ? '' : 'Entrega el núcleo del mecha rojo al laboratorio.',
  description: 'Rick aturde mechas cercanos durante 7 segundos. Recarga en 16 segundos.',
  apply: () => {
    empWeaponUnlocked = true;
  }
}));
const empReady = unit => time >= (unit.empReadyAt ?? 0) &&
  [...enemyMechas].some(boss => liveContact(boss) && linkedWithin(unit, boss, playerEmpRadius));
const canFireRickEmp = () => empWeaponUnlocked && !ended && !paused && !gaia && selectedRicks().some(empReady);
$('rick-emp').onclick = () => {
  if (!canFireRickEmp()) return;
  for (const unit of selectedRicks().filter(empReady)) {
    for (const boss of enemyMechas) {
      if (!liveContact(boss) || !linkedWithin(unit, boss, playerEmpRadius)) continue;
      boss.stunnedUntil = time + playerEmpStun;
      boss.swingAt = undefined;
      boss.shieldHitAt = time;
    }
    unit.empReadyAt = time + playerEmpCooldown;
    const pulse = new T.Mesh(monitoringRing.geometry, new T.MeshBasicMaterial({
      color: 0x78f6ff, side: T.DoubleSide, transparent: true, opacity: .84, depthWrite: false
    }));
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.copy(pos(unit)).setY(.23);
    pulse.raycast = () => {};
    scene.add(pulse);
    effects.push({ object: pulse, born: time, until: time + .65, radius: playerEmpRadius, disposeMaterial: true });
    fieldSound('emp', pos(unit), 36, .24);
  }
  show('EMP táctico · Mechas aturdidos durante ' + playerEmpStun + ' segundos.');
};
function updateLab() {
  const guide = $('missile-lab-guide');
  const instruction = towerArmed() ? 'Silos activos. La torre E puede disparar contra las naves en retirada.'
    : missileResearchDone ? 'Instalar silos. Acerca 5 arañas y 3 drones a la torre E. Selecciónalos y usa Integrar unidades en torre E.'
    : armamentPhase ? 'Desbloquear silos. Entrega 5 restos enemigos al laboratorio e investiga Misiles guiados por 3 puntos.'
    : 'Desbloquear armamento avanzado. Completa las 10 oleadas y elimina a los bugs restantes para investigar metralleta, antiaérea y silos.';
  if (guide.textContent !== instruction) guide.textContent = instruction;
  for (const node of labOptions) {
    const option = node.getOption();
    const resources = Object.entries(option.resources ?? {}).map(([key, amount]) => amount + ' ' + labResourceNames[key]);
    const price = [option.cost + ' pts.', ...resources].join(' · ');
    const available = canResearch(option);
    const fields = [
      [node.title, option.title],
      [node.level, option.level === undefined ? '' : 'Nivel ' + option.level],
      [node.state, option.complete ? 'Activa' : option.blocked ? 'Bloqueada' : available ? 'Investigar' : 'Faltan recursos'],
      [node.detail, option.description],
      [node.cost, option.complete ? '' : [option.requirement, price].filter(Boolean).join(' · ')]
    ];
    for (const [element, value] of fields) {
      if (element.textContent !== value) element.textContent = value;
      element.hidden = !value;
    }
    node.button.dataset.techState = option.complete ? 'active' : available ? 'ready' : 'locked';
    node.button.disabled = !available;
  }
}

const scienceChat = $('science-chat');
const announcedResearch = new Set();
let nextResearchAnnouncement = 0;
function updateResearchAnnouncement(now) {
  if (now < nextResearchAnnouncement) return;
  nextResearchAnnouncement = now + 250;
  if (ended || lab.open || $('mission-difficulty-dialog').open) {
    scienceChat.hidden = true;
    return;
  }
  const available = labOptions.map(({ getOption }) => getOption())
    .filter(canResearch)
    .map(option => ({ title: option.title, key: option.title + ':' + (option.level ?? '') }));
  const newlyAvailable = available.filter(option => !announcedResearch.has(option.key));
  if (!newlyAvailable.length) return;
  for (const option of newlyAvailable) announcedResearch.add(option.key);
  const titles = newlyAvailable.map(option => option.title);
  const list = titles.slice(0, 3).join(', ');
  const extra = titles.length > 3 ? ' y ' + (titles.length - 3) + ' más' : '';
  $('science-chat-message').textContent = 'Tenemos el conocimiento y los recursos para desarrollar ' + list + extra + '.';
  scienceChat.hidden = false;
  emitEffect('message');
}
$('science-chat-dismiss').onclick = () => { scienceChat.hidden = true; };
$('science-chat-open').onclick = () => $('open-lab').click();
$('open-lab').onclick = $('open-site-lab').onclick = () => {
  if (armamentPhase) armamentSeen = true;
  scienceChat.hidden = true;
  updateLab();
  lab.showModal();
};
$('close-lab').onclick = () => lab.close();
const arrowMaterial = new T.LineBasicMaterial({ color: 0xffd985 });
const healingMaterial = new T.LineBasicMaterial({ color: 0x8fffc1 });
const effects = [];
function spriteCell(atlas, columns, rows, column, row) {
  const texture = atlas.clone();
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.repeat.set(1 / columns, 1 / rows);
  texture.offset.set(column / columns, (rows - 1 - row) / rows);
  return new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
}
const actionEffectsAtlas = new T.TextureLoader().load(actionEffectsUrl);
const repairSparkFrames = Array.from({ length: 6 }, (_, frame) => {
  return spriteCell(actionEffectsAtlas, 6, 4, frame, 0);
});
// Alerts and stage cues use the console mix. Physical activity is heard from Rick's position.
function fieldSound(name, point, range = 36, floor = 0) {
  if (rick.dead) return;
  const listener = pos(rick);
  const dx = point.x - listener.x, dz = point.z - listener.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= range) return false;
  const yaw = cameraAngle + cameraYaw;
  const pan = T.MathUtils.clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / range, -.9, .9);
  return emitEffect(name, Math.max(floor, (1 - distance / range) ** 1.5), pan);
}
function showRepairSparks(worker, asset) {
  fieldSound('repair', pos(asset));
  const spark = new T.Sprite(repairSparkFrames[0]);
  spark.position.lerpVectors(pos(worker), pos(asset), .62);
  spark.position.y = 1.45;
  spark.center.set(.5, .08);
  spark.scale.set(2.8, 4.2, 1);
  scene.add(spark);
  effects.push({ object: spark, frames: repairSparkFrames, born: time, until: time + .5 });
}
const projectileAtlas = new T.TextureLoader().load(projectileAtlasUrl);
const projectileFrames = [0, 6, 3, 7, 1, 5, 2, 4].map(row => Array.from({ length: 6 }, (_, frame) => {
  const texture = projectileAtlas.clone();
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.repeat.set(1 / 6, 1 / 8);
  texture.offset.set(frame / 6, (7 - row) / 8);
  return new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
}));
// Bright core in each projectile tile so the visible tip tracks the shot origin.
const projectileCores = [
  [[79,32],[83,32],[94,31],[93,30],[95,31],[98,31]],
  [[79,18],[83,16],[87,15],[86,19],[89,18],[89,16]],
  [[62,20],[62,19],[63,18],[65,24],[66,17],[65,17]],
  [[47,23],[44,21],[41,21],[42,23],[46,25],[50,23]],
  [[45,30],[43,30],[37,30],[41,29],[41,30],[51,30]],
  [[46,37],[43,38],[40,38],[37,37],[42,36],[48,39]],
  [[67,38],[65,41],[65,43],[67,42],[69,44],[67,39]],
  [[77,41],[80,44],[86,44],[90,45],[92,44],[87,45]]
];
function centerProjectile(sprite, [x, y]) {
  sprite.center.set(x / 128, 1 - y / 64);
}
function shoot(from, target, heal = false) {
  fieldSound(heal ? 'repair' : from.kind === 'hero' ? 'rickPlasma' : 'plasma', pos(from));
  const start = pos(from).clone().add(new T.Vector3(0, 1.4, 0));
  const end = pos(target).clone().add(new T.Vector3(0, 1, 0));
  if (isAircraft(from)) start.y = aircraftHeight(from);
  if (isAircraft(target)) end.y = aircraftHeight(target);
  if ((from.kind === 'hero' || from.kind === 'scorpion' || isAircraft(from)) && !heal) {
    const isRick = from.kind === 'hero';
    const sprite = from.view.userData.sprite;
    const direction = facingDirection(from);
    const [x, y] = isRick ? muzzleAnchors[direction] : from.kind === 'scorpion' ? [facesRight(direction) ? 62 : 34, 22] : [48, 47];
    const width = isRick ? rickSpriteSize : sprite.scale.x;
    const height = isRick ? rickSpriteSize : sprite.scale.y;
    start.set((x / 96 - .5) * width, (1 - y / 96 - sprite.center.y) * height, .05)
      .applyQuaternion(camera.quaternion).add(pos(from));
    if (isAircraft(from)) start.y += aircraftHeight(from);
    const projectedStart = start.clone().project(camera), projectedEnd = end.clone().project(camera);
    const dx = (projectedEnd.x - projectedStart.x) * innerWidth;
    const dy = (projectedEnd.y - projectedStart.y) * innerHeight;
    const trajectory = (Math.round(Math.atan2(dy, dx) * 4 / Math.PI) + 8) % 8;
    const frames = projectileFrames[trajectory];
    const bolt = new T.Sprite(frames[0]);
    bolt.position.copy(start);
    const cores = projectileCores[trajectory];
    centerProjectile(bolt, cores[0]);
    bolt.scale.set(isRick ? 4 : 2.5, isRick ? 2 : 1.25, 1);
    scene.add(bolt);
    effects.push({ object: bolt, start, end, frames, cores, born: time, until: time + T.MathUtils.clamp(start.distanceTo(end) / 30, .16, .42) });
    return;
  }
  const geometry = new T.BufferGeometry().setFromPoints([start, end]);
  const line = new T.Line(geometry, heal ? healingMaterial : arrowMaterial);
  scene.add(line);
  effects.push({ object: line, until: time + .17 });
}
function nearest(obj, predicate, radius) {
  let result;
  for (const candidate of objects) {
    if (candidate === obj || !liveContact(candidate) || !predicate(candidate)) continue;
    const d = pos(obj).distanceTo(pos(candidate));
    if (d <= radius) { radius = d; result = candidate; }
  }
  return result;
}
function nearestDeposit(source, kind) {
  return nearest(source, item => item.kind === kind, Infinity);
}
function walk(obj, to, dt, gap = .2) {
  const dir = to.clone().sub(pos(obj));
  const dist = dir.length();
  if (dist - gap < .002) return false;
  obj.heading = Math.atan2(dir.x, dir.z);
  const remaining = dist - gap;
  const multiplier = obj.kind === 'hero' || obj.kind === 'spider' || obj.kind === 'repairBot' ? fieldSpeedMultiplier :
    obj.kind === 'drone' ? patrolSpeedMultiplier : 1;
  const topSpeed = obj.kind === 'enemy' ? (obj.mecha?.speed ?? obj.blueprint?.speed ?? 3.3) : worker.speed * multiplier;
  const acceleration = 23 * multiplier;
  const targetSpeed = Math.min(topSpeed, Math.sqrt(2 * acceleration * remaining));
  obj.speed = T.MathUtils.damp(obj.speed ?? 0, targetSpeed, 9, dt);
  const distance = Math.min(obj.speed * dt, remaining);
  pos(obj).addScaledVector(dir, distance / dist);
  const oldStride = obj.stride ?? 0;
  obj.stride = oldStride + distance * 7;
  if (obj.mecha || obj.kind === 'hero' || obj.kind === 'enemy') {
    const stepSize = obj.mecha ? (obj.finalBoss ? 23 : 17) : 20;
    if (Math.floor(oldStride / stepSize) < Math.floor(obj.stride / stepSize))
      fieldSound(obj.finalBoss ? 'heavyStep' : 'step', pos(obj));
  }
  if (obj.kind === 'hero' || obj.kind === 'spider') {
    const frames = obj.kind === 'hero' ? runStrideFrames.length : 6;
    const strideLength = obj.kind === 'hero' ? 4.5 : 3.6;
    obj.gaitFrame = ((obj.gaitFrame ?? 0) + distance * frames / strideLength) % frames;
  }
  obj.isMoving = true;
  return true;
}
const dronePartsPerWreck = 2;
function spillCargo(unit) {
  if (!unit.cargo) return;
  const { kind, amount, parts, ship, wreckCargo, scrap, empCore, refund } = unit.cargo;
  Object.assign(add(kind, pos(unit).x, pos(unit).z), { amount, parts, ship, wreckCargo, scrap, empCore, refund });
  unit.cargo = null;
}
function unitRecoveryCost(kind) {
  if (kind === 'router') return batchCost('drone', 6);
  if (Object.hasOwn(deployCosts, kind)) return deployCosts[kind];
  const fusion = fusionRecipes.find(recipe => recipe.result === kind);
  return fusion ? batchCost(fusion.source, fusion.count) : null;
}
function destroyFriendlyRobot(unit) {
  if (unit.dead) return;
  if (unit.guard && researched.has('kamikaze')) explodeGuard(unit);
  const refund = unitRecoveryCost(unit.kind);
  if (refund) {
    const { x, z } = pos(unit);
    const wreck = add('salvage', x, z);
    wreck.amount = 1;
    wreck.refund = { ...refund };
  }
  spillCargo(unit);
  unit.hp = 0;
  remove(unit);
}
const cargoDestination = kind => siteByKind.get(resourceCatalog[kind].site);
function deliverChips(amount) {
  const site = siteByKind.get('researchLab');
  if (site) fieldSound('delivery', pos(site));
  stock.chips += amount;
  researchChips += amount;
  const earned = Math.floor(researchChips / chipsPerResearchPoint);
  researchPoints += earned;
  researchChips %= chipsPerResearchPoint;
  return earned;
}
function redeemWreck(parts, ship = false) {
  const chips = ship ? 60 : 12;
  const energy = ship ? 95 : 15 * parts;
  const research = (ship ? 4 : 1) + deliverChips(chips);
  researchPoints += ship ? 4 : 1;
  stock.parts += parts;
  stock.energy += energy;
  processedWrecks++;
  if (ship) stock.batteries += 3;
  show((ship ? 'Nave desmantelada' : 'Restos procesados') + ' · +' + parts + ' piezas · +' + energy +
    ' energía · +' + chips + ' chips · +' + research + ' investigación' + (ship ? ' · +3 baterías.' : '.'));
}
function nearestRecoveryDeposit(unit) {
  return nearest(unit, deposit => deposit.wreckCargo && deposit.amount > 0, Infinity);
}
function haulResources(unit, dt) {
  if (unit.hauling) {
    const { kind, amount, parts, ship, empCore, refund } = unit.cargo;
    const destination = cargoDestination(kind);
    if (walk(unit, pos(destination), dt, 4)) return true;
    if (refund) {
      for (const [resource, value] of Object.entries(refund)) stock[resource] += value;
      show('Restos propios reciclados · Costo de producción recuperado.');
    } else if (kind === 'salvage') {
      redeemWreck(parts, ship);
      if (empCore) {
        empCoreRecovered = true;
        show('Núcleo EMP analizado · Abre Tecnología para investigar el arma de Rick.');
      }
    }
    else if (kind === 'chips' && amount) {
      const research = deliverChips(amount);
      show('Chips entregados al laboratorio · +' + amount + ' chips' +
        (research ? ' · +1 punto de investigación.' : '.'));
    } else if (amount) {
      stock[kind] += amount;
      if (selection.includes(unit)) show(kinds[destination.kind] + ' · +' + amount + ' de ' + resourceCatalog[kind].label + '.');
    }
    unit.cargo = null;
    unit.hauling = false;
    return true;
  }
  if (unit.recoveryOrder && (!unit.target || unit.target.dead)) {
    unit.target = nearestRecoveryDeposit(unit);
    if (!unit.target) unit.recoveryOrder = false;
  }
  if (unit.gatherKind && (!unit.target || unit.target.dead)) {
    unit.target = nearestDeposit(unit, unit.gatherKind);
    if (!unit.target) {
      if (selection.includes(unit)) show('Sin depósitos de ' + resourceCatalog[unit.gatherKind].label + ' disponibles.');
      unit.gatherKind = null;
    }
  }
  const deposit = unit.target;
  if (!isResource(deposit) || deposit.dead) return false;
  if (unit.kind === 'hero' && deposit.wreckCargo) {
    unit.target = null;
    if (selection.includes(unit)) show('La carga del impacto debe recuperarla una araña.');
    return true;
  }
  if (unit.kind === 'hero' && cargoDestination(deposit.kind) !== researchLab) return false;
  if (walk(unit, pos(deposit), dt, 1.5) || unit.cooldown > 0) return true;
  const amount = deposit.kind === 'salvage' ? 12 : Math.min(spiderCapacity, deposit.amount);
  unit.cargo = { kind: deposit.kind, amount, parts: deposit.parts ?? 0, ship: deposit.ship,
    wreckCargo: deposit.wreckCargo, scrap: deposit.scrap, empCore: deposit.empCore, refund: deposit.refund };
  unit.hauling = true;
  deposit.amount -= amount;
  unit.cooldown = .65;
  if (deposit.kind === 'salvage' || deposit.amount <= 0) {
    remove(deposit);
    if (unit.gatherKind) unit.target = nearestDeposit(deposit, unit.gatherKind);
  }
  return true;
}
const attackRange = obj => obj.kind === 'enemy' ? 2.2 : obj.kind === 'hero' ? worker.range * rickCombatMultiplier
  : obj.kind === 'machineGun' ? specialtyDefenses.machineGun.range : ['spider', 'repairBot', 'relay'].includes(obj.kind) ? 0 : obj.kind === 'tower' ? (researched.has(1) ? 24 : 17) : worker.range;
const hullAcceptsShots = target => target.finalBoss || target.octopus;
const canDamageWithShots = (attacker, target) => !target.mecha || target.shield > 0 ||
  attacker.kind === 'hero' && hullAcceptsShots(target);
const missileOnlyWarning = 'El casco resiste los disparos. Atácalo con misiles.';
const scorpionShotInterval = .11;
function continueScorpionBurst(unit) {
  const burst = unit.burst;
  if (!burst) return false;
  const target = burst.target;
  if (target.dead || target.drop || isProtected(target) || !canDamageWithShots(unit, target) || pos(unit).distanceToSquared(pos(target)) > worker.range ** 2) {
    unit.burst = null;
    return false;
  }
  if (time >= burst.next) {
    resolveAttack(unit, target, false);
    burst.remaining--;
    burst.next = time + scorpionShotInterval;
    if (!burst.remaining) unit.burst = null;
  }
  return true;
}

function patrolStructure(drone, dt) {
  const { structure, slot } = drone.monitor;
  if (structure.dead) {
    drone.monitor = null;
    return;
  }
  const angle = time * .85 + slot * Math.PI * 2 / patrolSize;
  patrolPoint.copy(pos(structure));
  const orbit = structure === hall ? 11 : 5.2;
  patrolPoint.x += orbit * Math.cos(angle);
  patrolPoint.z += orbit * Math.sin(angle);
  walk(drone, patrolPoint, dt, .25);
  if (linkedWithin(drone, structure, siteMonitoringRange(structure))) {
    drone.monitor.scan = Math.min(monitoringScanTime, drone.monitor.scan + dt);
    drone.hp = Math.min(maxHealth.drone, drone.hp + patrolRegenPerSecond * dt);
  } else drone.monitor.scan = 0;
}
function fireAircraftAtNearbyHostile(aircraft) {
  if (aircraft.cooldown > 0) return;
  const hostile = nearest(aircraft, target => isHostile(target) && canDamageWithShots(aircraft, target), worker.range);
  if (!hostile) return;
  aircraft.cooldown = worker.reload;
  aircraft.heading = Math.atan2(pos(hostile).x - pos(aircraft).x, pos(hostile).z - pos(aircraft).z);
  resolveAttack(aircraft, hostile, false);
}
function retreatToService(unit, dt) {
  if (unit.refuge?.site.dead) {
    unit.refuge = null;
    unit.view.visible = true;
  }
  if (!unit.refuge && unit.hp <= maxHealth[unit.kind] * retreatThreshold) {
    const site = nearest(unit, obj => unit.kind === 'hero' ? obj.kind === 'clinic' || obj === hall : obj.kind === 'workshop', Infinity);
    if (site) {
      unit.refuge = { site };
      if (unit.monitor) unit.monitor.scan = 0;
      unit.burst = null;
      unit.pendingShot = null;
    }
  }
  if (!unit.refuge) return false;
  const refuge = unit.refuge;
  if (isSheltered(unit)) {
    if (time < refuge.until) return true;
    unit.hp = maxHealth[unit.kind];
    unit.refuge = null;
    unit.view.visible = true;
    if (selection.includes(unit)) show(kinds[unit.kind] + ' al 100 %. Retoma su tarea.');
    return false;
  }
  if (!walk(unit, pos(refuge.site), dt, 3.6)) {
    refuge.until = time + shelterDuration;
    unit.view.visible = false;
  }
  return true;
}

function deployUnit(rick) {
  const position = pos(rick).clone();
  if (rick.deployKind === 'spider') {
    const [x, y] = spiderPortalAnchors[facingDirection(rick)];
    position.add(new T.Vector3((x / 96 - .5) * rickSpriteSize,
      (1 - y / 96 - standingSpriteAnchor) * rickSpriteSize, 0).applyQuaternion(camera.quaternion));
    const forward = camera.getWorldDirection(new T.Vector3());
    position.addScaledVector(forward, -position.y / forward.y);
  } else {
    const angle = (deploymentSequence++ % 8) * Math.PI / 4;
    position.x += 3.6 * Math.cos(angle);
    position.z += 3.6 * Math.sin(angle);
  }
  const unit = add(rick.deployKind, T.MathUtils.clamp(position.x, -61, 61), T.MathUtils.clamp(position.z, -61, 61));
  unit.heading = rick.heading;
  fieldSound('deploy', pos(unit));
  show(unit.kind === 'spider' ? 'Araña obrera desplegada.' : kinds[unit.kind] + ' desplegado.');
}
function trackContact(relay, dt) {
  const target = relay.contact;
  if (!relayOnline(relay) || !liveContact(target)) return false;
  const position = pos(relay);
  const away = position.clone().sub(pos(target));
  const distance = away.length();
  if (distance < switchSafeDistance) {
    if (distance === 0) away.set(1, 0, 0);
    const step = away.normalize().multiplyScalar(6);
    const point = position.clone().add(step);
    point.x = T.MathUtils.clamp(point.x, -59, 59);
    point.z = T.MathUtils.clamp(point.z, -59, 59);
    if (point.distanceToSquared(position) < 1) {
      point.copy(position).add(new T.Vector3(-step.z, 0, step.x));
      point.x = T.MathUtils.clamp(point.x, -59, 59);
      point.z = T.MathUtils.clamp(point.z, -59, 59);
    }
    walk(relay, point, dt);
    return true;
  }
  if (relay.destination) return false;
  if (distance > switchSafeDistance + 3) walk(relay, pos(target), dt, switchSafeDistance + 2);
  relay.heading = Math.atan2(-away.x, -away.z);
  return true;
}
function interceptContact(drone, dt) {
  const relay = drone.commandRelay;
  if (!relayOnline(relay) || drone.destination || drone.serviceStop || !liveContact(relay.contact) ||
      !linkedWithin(drone, relay, switchRange) || !canDamageWithShots(drone, relay.contact)) return false;
  const target = relay.contact;
  if (walk(drone, pos(target), dt, worker.range * .88) || drone.cooldown > 0) return true;
  drone.cooldown = worker.reload;
  drone.heading = Math.atan2(pos(target).x - pos(drone).x, pos(target).z - pos(drone).z);
  resolveAttack(drone, target, false);
  return true;
}
function needsRepair(site) {
  return isStructure(site) && !site.dead && site.hp < maxHealth[site.kind];
}
function needsMachineRepair(unit) {
  return isAlliedRobot(unit) && !systemsRestarting(unit) && !isProtected(unit) && unit.hp < maxHealth[unit.kind];
}
function repairStructure(unit, site, dt, rate) {
  unit.repairingSite = site;
  if (walk(unit, pos(site), dt, 4)) return;
  unit.isRepairing = true;
  unit.heading = Math.atan2(pos(site).x - pos(unit).x, pos(site).z - pos(unit).z);
  if (time >= (unit.nextRepairSpark ?? 0)) {
    showRepairSparks(unit, site);
    unit.nextRepairSpark = time + .5;
  }
  site.hp = Math.min(maxHealth[site.kind], site.hp + dt * rate);
  if (site.hp >= maxHealth[site.kind]) {
    if (unit.target === site) unit.target = null;
    show('Reparación completada · ' + kinds[site.kind] + '.');
  }
}
function updateInfrastructureResponse() {
  const available = unit => !unit.dead && !systemsRestarting(unit) && !isHostile(unit) && !unit.stationedAt && !unit.garrisonTarget && !unit.refuge && !unit.serviceStop && !unit.destination && !unit.deploying && !unit.construction;
  const defenses = new Set();
  const repairers = new Set();
  const patrols = objects.filter(unit => unit.kind === 'drone' && !systemsRestarting(unit) && !unit.stationedAt && !unit.refuge && !unit.serviceStop &&
    unit.monitor?.scan >= monitoringScanTime);
  for (const site of missionSites) {
    const localPatrol = patrols.some(drone => drone.monitor.structure === site &&
      (linkedWithin(drone, site, siteMonitoringRange(site)) || drone.defenseSite === site));
    const localSwitch = activeStationedRelays(site).length > 0;
    site.hadCommandSwitch ||= localSwitch;
    const monitored = !site.dead && (localPatrol || localSwitch);
    const bridged = site.hadCommandSwitch && !localSwitch && patrols.some(drone =>
      drone.monitor.structure === site && relayOnline(drone.commandRelay) && networkRouter(drone.commandRelay));
    site.defenseContact = monitored && (!site.hadCommandSwitch || localSwitch || bridged) ? nearest(site, isHostile, detectionRange.relay) : null;
    site.responseCount = 0;
    site.repairCrew = null;
    if (site.defenseContact) {
      for (const [kind, capacity] of [['drone', patrolSize], ['scorpion', 1]]) {
        for (let i = 0; i < capacity; i++) {
          const defender = nearest(site, unit => unit.kind === kind && available(unit) && !hasDuty(unit) && canDamageWithShots(unit, site.defenseContact) &&
            (site === hall && kind === 'drone' ? unit.monitor?.structure === hall : !unit.monitor || unit.monitor.structure === site) &&
            (!relayOnline(unit.commandRelay) || unit.commandRelay.stationedAt === site || unit.monitor?.structure === site) &&
            !unit.target && !defenses.has(unit) && (!unit.defenseSite || unit.defenseSite === site ||
              !liveContact(unit.defenseSite.defenseContact)), Infinity);
          if (!defender) break;
          defender.defenseSite = site;
          defenses.add(defender);
          site.responseCount++;
        }
      }
    }
    if (!monitored || !needsRepair(site) || objects.some(unit => available(unit) && unit.target === site)) continue;
    const worker = nearest(site, unit => ['hero', 'spider'].includes(unit.kind) && available(unit) && !hasDuty(unit) &&
      (!unit.target || unit.target.dead || isResource(unit.target)) && !repairers.has(unit), Infinity);
    if (worker) {
      worker.repairRequest = site;
      repairers.add(worker);
      site.repairCrew = worker;
    }
  }
  launchTowerCounterattack();
  for (const unit of objects) {
    if (!defenses.has(unit)) unit.defenseSite = null;
    if (!repairers.has(unit)) unit.repairRequest = null;
  }
}
function launchTowerCounterattack() {
  if (hall.dead) return;
  const openings = patrolSize - assignedDefenders(hall).length;
  if (openings <= 0) return;
  const reserves = stationedUnits(hall, 'drone').filter(unit => unit.stationedAt === hall && !systemsRestarting(unit)).slice(0, openings);
  if (!reserves.length) return;
  const contact = missionSites.map(site => site.defenseContact).find(liveContact) ??
    objects.find(relay => relayOnline(relay) && liveContact(relay.contact) && networkRouter(relay))?.contact;
  if (!contact) return;
  for (const drone of reserves) {
    releaseStationedUnit(drone);
    assignMonitor(drone, hall);
  }
  show('Torre E · ' + reserves.length + ' drones de reserva cubren los puestos de defensa.');
}
function defendStructure(unit, target, dt) {
  if (!canDamageWithShots(unit, target) || walk(unit, pos(target), dt, worker.range * .88) || unit.cooldown > 0) return;
  unit.cooldown = worker.reload;
  unit.heading = Math.atan2(pos(target).x - pos(unit).x, pos(target).z - pos(unit).z);
  if (unit.kind === 'scorpion') unit.burst = { target, next: time + scorpionShotInterval, remaining: 2 };
  resolveAttack(unit, target, false);
}
function explodeGuard(unit) {
  const impact = pos(unit).clone();
  const explosion = new T.Sprite(orbitalFlashMaterial);
  explosion.position.copy(impact).setY(1.4);
  explosion.scale.setScalar(9);
  scene.add(explosion);
  effects.push({ object: explosion, until: time + .45 });
  for (const hostile of [...objects]) {
    if (!isHostile(hostile) || hostile.dead || hostile.drop || !linkedWithin(unit, hostile, 4)) continue;
    if (hostile.mecha) {
      drawBossAttention(hostile, unit);
      damageMechaShield(hostile, 55);
    }
    else {
      hostile.hp -= 55;
      if (hostile.hp <= 0) {
        const wreck = add('salvage', pos(hostile).x, pos(hostile).z);
        wreck.parts = dronePartsPerWreck;
        remove(hostile);
      }
    }
  }
  show('Carga kamikaze detonada.');
}
function followTowerDetour(unit, dt) {
  if (!unit.towerDetour) return false;
  if (!walk(unit, unit.towerDetour, dt, .25)) unit.towerDetour = null;
  return true;
}
function followPerimeter(unit, dt) {
  const route = unit.airPatrol;
  const { point, phase, radius = 5, perimeter, fireBelt } = route;
  const angle = fireBelt ? route.angle ?? phase : time * (isAircraft(unit) ? .85 : .45) + phase;
  const x = Math.cos(angle), z = Math.sin(angle);
  const offset = perimeter ? radius / Math.max(Math.abs(x), Math.abs(z)) : radius;
  patrolPoint.set(
    T.MathUtils.clamp(point.x + x * offset, -61, 61), 0,
    T.MathUtils.clamp(point.z + z * offset, -61, 61)
  );
  const moving = walk(unit, fireBelt ? patrolPoint : keepParkingVisible(patrolPoint), dt, .25);
  if (fireBelt && !moving) route.angle = (angle + .12) % (2 * Math.PI);
}
function act(obj, dt) {
  if (obj.dead || systemsRestarting(obj) || isResource(obj) || (isStructure(obj) && !['tower', 'machineGun'].includes(obj.kind))) return;
  if (obj.stationedAt || obj.drop && time - obj.drop.start < dropFallTime) return;
  if (obj.launchHoverUntil > time) return;
  if (obj.drop) fieldSound('landing', pos(obj));
  obj.drop = null;
  obj.cooldown -= dt;
  if (obj.mecha) {
    actEnemyMecha(obj, dt);
    return;
  }
  if (obj.guard) {
    if (walk(obj, obj.guard, dt, .25)) return;
    if (obj.monitor) obj.monitor.scan = Math.min(monitoringScanTime, obj.monitor.scan + dt);
    if (obj.kind === 'hero' && mode === 'curación') drinkHealthBottle(obj);
    else if (obj.kind === 'scorpion' && continueScorpionBurst(obj)) return;
    else if (['hero', 'scorpion', 'drone', 'router'].includes(obj.kind) && obj.cooldown <= 0) {
      const target = nearest(obj, unit => isHostile(unit) && canDamageWithShots(obj, unit), attackRange(obj));
      if (target) {
        obj.cooldown = worker.reload / (obj.kind === 'hero' ? rickCombatMultiplier : 1);
        obj.heading = Math.atan2(pos(target).x - pos(obj).x, pos(target).z - pos(obj).z);
        if (obj.kind === 'hero') obj.attackAt = time;
        if (obj.kind === 'scorpion') obj.burst = { target, next: time + scorpionShotInterval, remaining: 2 };
        resolveAttack(obj, target, false);
      }
    }
    return;
  }
  if (obj.kind === 'drone' && obj.monitor) {
    if (obj.hp <= maxHealth.drone * retreatThreshold) obj.patrolRecovering = true;
    if (obj.patrolRecovering && obj.hp < maxHealth.drone * .4) {
      patrolStructure(obj, dt);
      return;
    }
    obj.patrolRecovering = false;
  } else if (isMobile(obj) && obj.kind !== 'enemy' && retreatToService(obj, dt)) return;
  if (followTowerDetour(obj, dt)) return;
  if (obj.garrisonTarget) {
    const site = obj.garrisonTarget;
    if (site.dead) obj.garrisonTarget = null;
    else {
      if (!walk(obj, pos(site), dt, 2.4)) {
        pos(obj).copy(pos(site));
        obj.stationedAt = site;
        obj.garrisonTarget = null;
        obj.view.visible = false;
        if (selection.includes(obj)) select(site);
        show(kinds[obj.kind] + ' protegido en ' + kinds[site.kind] + '.');
      }
      return;
    }
  }
  if (obj.deploying) {
    const frames = obj.deployKind === 'spider' ? spiderSummonFrames : 6;
    if (time - obj.deployAt < deployFrameTime * frames) return;
    obj.deploying = false;
    deployUnit(obj);
  }
  if (obj.kind === 'hero' && startRickDeployment(obj)) return;
  if (obj.construction) {
    const build = obj.construction;
    if (walk(obj, build.point, dt, 2)) return;
    build.remaining -= dt;
    if (build.remaining > 0) {
      showConstructionSignal(obj, build);
      return;
    }
    obj.construction = null;
    const cost = constructionCosts[build.kind];
    if (!clearBuildingSite(build.point, obj, build.kind, true) || !canConstruct(build.kind)) {
      show('Construcción cancelada. Revisa el espacio y los recursos.');
      return;
    }
    pay(cost);
    add(build.kind, build.point.x, build.point.z);
    fieldSound('build', build.point);
    show(build.kind === 'workshop' ? 'Taller operativo. Lleva las unidades dañadas al área naranja.' : kinds[build.kind] + ' operativa.');
    return;
  }
  if (obj.pendingShot) {
    if (time - obj.attackAt < shotFrame * attackFrameDuration(obj)) return;
    const { target, healing } = obj.pendingShot;
    obj.pendingShot = null;
    if (liveContact(target) && (healing || canDamageWithShots(obj, target)) && pos(obj).distanceToSquared(pos(target)) <= attackRange(obj) ** 2) {
      obj.firedAt = obj.attackAt;
      resolveAttack(obj, target, healing);
    }
    return;
  }
  if (obj.kind === 'relay' && trackContact(obj, dt)) return;
  if (obj.destination) {
    if (!walk(obj, obj.destination, dt)) obj.destination = null;
    if (obj.kind === 'router') fireAircraftAtNearbyHostile(obj);
    return;
  }
  if (obj.serviceStop) {
    const site = obj.serviceStop;
    if (!site.dead && obj.hp < maxHealth[obj.kind]) {
      walk(obj, pos(site), dt, serviceSites[site.kind].radius - .6);
      return;
    }
    obj.serviceStop = null;
  }
  if (obj.kind === 'relay') return;
  if (obj.kind === 'drone' && obj.target?.dead) obj.target = null;
  if (obj.contingencySite && !obj.target) {
    const site = obj.contingencySite;
    obj.target = site.defenseContact;
    if (!obj.target && !site.dead) {
      orderGarrison(obj, site);
      return;
    }
  }
  if (obj.kind === 'scorpion' && continueScorpionBurst(obj)) return;
  if (!obj.target && liveContact(obj.defenseSite?.defenseContact)) {
    defendStructure(obj, obj.defenseSite.defenseContact, dt);
    return;
  }
  if (obj.kind === 'drone' && !obj.target && interceptContact(obj, dt)) return;
  if (obj.repairRequest && needsRepair(obj.repairRequest)) {
    repairStructure(obj, obj.repairRequest, dt, 55);
    return;
  }
  if (obj.airPatrol && isAircraft(obj) && !obj.target) {
    followPerimeter(obj, dt);
    fireAircraftAtNearbyHostile(obj);
    if (obj.kind === 'drone' && pos(obj).distanceToSquared(patrolPoint) <= monitoringRange ** 2)
      obj.hp = Math.min(maxHealth.drone, obj.hp + patrolRegenPerSecond * dt);
    return;
  }
  if (obj.monitor && !obj.target) {
    patrolStructure(obj, dt);
    return;
  }
  if ((obj.kind === 'spider' || obj.kind === 'hero') && haulResources(obj, dt)) return;
  const healing = obj.kind === 'hero' && mode === 'curación';
  const range = attackRange(obj);
  if (obj.kind === 'hero' || obj.kind === 'spider' || obj.kind === 'repairBot') {
    const repairsRobot = obj.kind === 'hero' && isAlliedRobot(obj.target);
    if (isStructure(obj.target) && !needsRepair(obj.target) || repairsRobot && !needsMachineRepair(obj.target)) obj.target = null;
    const manual = needsRepair(obj.target) || repairsRobot && needsMachineRepair(obj.target);
    const autoRange = obj.kind === 'repairBot' ? Infinity : researched.has(2) ? 17 : 0;
    const asset = manual ? obj.target : !obj.target && autoRange ? nearest(obj, needsRepair, autoRange) : null;
    if (asset) {
      repairStructure(obj, asset, dt, obj.kind === 'repairBot' ? 42 : manual ? 55 : 12);
      return;
    }
  }
  if (obj.kind === 'spider' || obj.kind === 'repairBot') return;
  if (healing) {
    drinkHealthBottle(obj);
    if (!obj.airPatrol) return;
  }
  const hostile = obj.kind === 'enemy' ? isOwn : target => isHostile(target) && canDamageWithShots(obj, target);
  if (obj.target && (obj.target.dead || bossUnavailable(obj.target) || isProtected(obj.target) || !canDamageWithShots(obj, obj.target))) obj.target = null;
  const collecting = obj.kind === 'hero' && isResource(obj.target);
  const groundPatrol = obj.airPatrol;
  const target = collecting ? obj.target :
    obj.target || (!healing && obj.kind !== 'drone' ? nearest(obj, hostile, obj.kind === 'enemy' ? 10 : range) : null) || (obj.kind === 'hero' && !groundPatrol && liveContact(obj.reportingRelay?.contact) && canDamageWithShots(obj, obj.reportingRelay.contact) ? obj.reportingRelay.contact : null) || (obj.kind === 'enemy' ? hall : null);
  if (!target || target.dead) {
    if (groundPatrol) followPerimeter(obj, dt);
    return;
  }
  if (isResource(target)) {
    if (walk(obj, pos(target), dt, 1.5) || obj.cooldown > 0) return;
    stock[target.kind] += Math.min(5, target.amount);
    target.amount -= 5;
    obj.cooldown = .65;
    if (target.amount <= 0) remove(target);
    return;
  }
  if (obj.kind === 'enemy' && target === hall && towerViewCoordinates(pos(obj)).depth < -1) {
    approachTower(obj, dt, range * .85);
    return;
  }
  if (pos(obj).distanceTo(pos(target)) > range) {
    if (isMobile(obj)) walk(obj, pos(target), dt, range * .85);
    return;
  }
  if (obj.cooldown > 0) return;
  obj.cooldown = obj.kind === 'machineGun' ? specialtyDefenses.machineGun.cycle : worker.reload / (obj.kind === 'hero' ? rickCombatMultiplier : 1);
  obj.heading = Math.atan2(pos(target).x - pos(obj).x, pos(target).z - pos(obj).z);
  if (obj.kind === 'hero') {
    obj.attackAt = time;
    obj.pendingShot = { target, healing };
    return;
  }
  if (obj.kind === 'scorpion') obj.burst = { target, next: time + scorpionShotInterval, remaining: 2 };
  resolveAttack(obj, target, healing);
}

function resolveAttack(obj, target, healing) {
  if (['spider', 'repairBot', 'relay'].includes(obj.kind) || !liveContact(target) || isProtected(target) ||
      !healing && !canDamageWithShots(obj, target)) return;
  if (obj.kind === 'enemy') {
    obj.attackAt = time;
    if (!obj.mecha) fieldSound('slash', pos(obj));
  }
  if (obj.kind !== 'enemy' && obj !== target) shoot(obj, target, healing);
  if (healing) target.hp = Math.min(maxHealth[target.kind], target.hp + 18);
  else {
    target.hitAt = time;
    const baseDamage = obj.mecha?.damage ?? obj.blueprint?.damage ?? (obj.kind === 'machineGun' ? specialtyDefenses.machineGun.damage : obj.kind === 'hero' ? worker.damage * rickCombatMultiplier : isRobot(obj) ? worker.damage :
      obj.kind === 'tower' && researched.has(0) ? 22 : 12);
    const damage = baseDamage + (bonusDamage[obj.kind] ?? 0);
    if (target.mecha) {
      drawBossAttention(target, obj);
      if (target.shield === 0) damageMechaHull(target, damage, 1);
      else damageMechaShield(target, damage);
      return;
    }
    const lethalRetaliation = obj.finalBoss && target !== hall && target !== rick;
    target.hp -= lethalRetaliation ? target.hp : obj.finalBoss && target === hall ? maxHealth.hall * .11 : damage;
    if (target.hp <= 0) {
      if (target.kind === 'hero' && target.guard && researched.has('kamikaze')) explodeGuard(target);
      const drop = pos(target).clone();
      if (isHostile(target)) add('salvage', drop.x, drop.z).parts = dronePartsPerWreck;
      if (isAlliedRobot(target)) destroyFriendlyRobot(target);
      else {
        spillCargo(target);
        remove(target);
      }
      if (target === hall) blackout();
      else if (target === rick) finishMatch(false, 'Rick cayó antes de poner en marcha la red.', target);
      else if (missionSites.includes(target)) finishMatch(false, kinds[target.kind] + ' quedó fuera de servicio.', target);
      else if (['relay', 'router'].includes(target.kind)) showNetworkLoss(target.kind);
    }
  }
}
function defeatSprite(target) {
  if (target === hall) return telecomUrl;
  if (target === rick) return rickPortrait;
  const frame = animatedFacilities.find(({ facility }) => facility === target)?.frames[0]
    ?? target.view.userData.serviceSprite.material;
  const { image, offset, repeat } = frame.map;
  if (!image?.width) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * repeat.x);
  canvas.height = Math.round(image.height * repeat.y);
  canvas.getContext('2d').drawImage(image,
    Math.round(offset.x * image.width), Math.round((1 - offset.y - repeat.y) * image.height),
    canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL();
}
function finishMatch(won, failure = 'La torre cayó y el distrito perdió energía.', target = hall) {
  ended = true;
  dismissRickChat();
  securityChat.hidden = true;
  dismissSecurityBriefing();
  if (!won) setMusic('defeat');
  emitEffect(won ? 'victory' : 'defeat');
  if (dropWave?.rocket) scene.remove(dropWave.rocket.mesh);
  for (const rocket of bossMissiles.splice(0)) scene.remove(rocket.mesh);
  for (const boss of enemyMechas) clearMechaPulse(boss);
  for (const flight of dropWave?.antiAirFlights ?? []) scene.remove(flight.mesh);
  dropship.visible = false;
  const title = won ? 'Victoria' : 'Derrota';
  const message = won
    ? (workshopLevel ? 'Superaste las oleadas de ' + workshopLevel.name + '.' : 'Derrotaste a la larva centinela y al escarabajo rinoceronte. E Corp sigue en pie.')
    : failure;
  show(title + ' · ' + message);
  const result = $('match-result');
  result.dataset.outcome = won ? 'victory' : 'defeat';
  $('match-result-title').textContent = title;
  $('match-result-message').textContent = message;
  const illustration = $('match-result-sprite');
  const image = won ? telecomUrl : defeatSprite(target);
  if (won) {
    $('victory-rick').src = rickVictory;
    window.dispatchEvent(new Event('cyberops:victory'));
  }
  illustration.parentElement.hidden = !image;
  if (image) illustration.src = image;
  $('victory-actions').hidden = !won;
  $('defeat-actions').hidden = won;
  result.oncancel = event => {
    event.preventDefault();
    if (won) $('victory-menu').click();
  };
  result.showModal();
  if (!won) $('restart-mission').focus();
}
function blackout() {
  const radiusSquared = telecomInfluenceRadius ** 2;
  const structures = objects.filter(obj => isStructure(obj) && obj.view.parent !== landscape).map(obj => obj.view);
  for (const building of [...cityBuildings, ...structures]) {
    if (building.position.distanceToSquared(pos(hall)) > radiusSquared) continue;
    building.userData.powerLost = true;
    const district = building.userData.districtSprite;
    if (district) district.sprite.material = district.off;
    if (building.userData.serviceRing) building.userData.serviceRing.visible = false;
  }
  if (!rick.dead) {
    const fallen = new T.Sprite(tacticalFrames.hit[facingDirection(rick)][4].clone());
    fallen.material.rotation = -Math.PI / 2;
    fallen.material.color.setHex(0x81909f);
    fallen.position.copy(pos(rick)).add(new T.Vector3(0, .45, 0));
    fallen.scale.set(rickSpriteSize, rickSpriteSize, 1);
    scene.add(fallen);
    rick.hp = 0;
    remove(rick);
  }
  for (const effect of effects) {
    scene.remove(effect.object);
    if (effect.disposeMaterial) effect.object.material.dispose();
    if (effect.object.isLine) effect.object.geometry.dispose();
  }
  effects.length = 0;
  finishMatch(false);
}
function restoreUnits(dt) {
  const stations = objects.filter(obj => serviceSites[obj.kind]);
  for (const station of stations) station.view.userData.serviceRing.material.opacity = .28;
  for (const unit of objects) {
    if (unit.kind === 'drone' && unit.stationedAt && !systemsRestarting(unit)) {
      unit.hp = Math.min(maxHealth.drone, unit.hp + patrolRegenPerSecond * dt);
      continue;
    }
    if (!isMobile(unit) || !isOwn(unit) || systemsRestarting(unit) || unit.hp >= maxHealth[unit.kind]) continue;
    if (unit.refuge || unit.hp <= maxHealth[unit.kind] * retreatThreshold) continue;
    let rate = unit.kind === 'hero' && !hall.dead && linkedWithin(unit, hall, rickBaseHealRadius) ? 12 : 0;
    for (const station of stations) {
      const service = serviceSites[station.kind];
      if (canRestore(service, unit) && pos(station).distanceToSquared(pos(unit)) <= service.radius ** 2) {
        rate = Math.max(rate, service.rate);
        station.view.userData.serviceRing.material.opacity = .65;
      }
    }
    unit.hp = Math.min(maxHealth[unit.kind], unit.hp + rate * dt);
  }
  if (!hall.dead) for (const unit of objects) {
    if (unit.kind !== 'hero' || unit.bottleReady !== false || unit.dead || unit.refuge ||
        unit.hp < maxHealth.hero || !linkedWithin(unit, hall, rickBaseHealRadius)) continue;
    unit.bottleReady = true;
    show('Botella de Rick recargada en la base.');
  }
}
function factoryDroneOrigin(x, y) {
  const factorySprite = droneFactory.view.userData.serviceSprite;
  // Both the emerging sprite and the playable drone use the open hatch frame's coordinates.
  const release = new T.Vector3(
    (x / 512 - (.5 - 6 / 512)) * factorySprite.scale.x,
    (1 - y / 512 - (factoryGround - 4 / 512)) * factorySprite.scale.y,
    0
  );
  const liveCenter = new T.Vector3((51.5 / 96 - .5) * patrolDroneSize,
    (1 - 43.5 / 96 - standingSpriteAnchor) * patrolDroneSize, 0);
  return release.sub(liveCenter).applyQuaternion(camera.quaternion).add(pos(droneFactory));
}
function advanceFactoryLaunch() {
  if (droneFactory.launchAt === undefined) {
    const job = factoryQueue[0];
    if (!job || droneFactory.dead) return;
    droneFactory.launchAt = time;
    droneFactory.launchPending = true;
    droneFactory.launchDestination = job.destination;
    if (--job.count === 0) factoryQueue.shift();
  }
  const elapsed = time - droneFactory.launchAt;
  if (droneFactory.launchPending && elapsed >= factoryFrameTime * 5) {
    const { x, z } = pos(droneFactory);
    const origin = factoryDroneOrigin(444, 51);
    const forward = camera.getWorldDirection(new T.Vector3());
    const point = origin.clone();
    for (let iteration = 0; iteration < 3; iteration++) {
      const hover = 3.8 + Math.sin(time * 4 + point.x * .25) * .19;
      point.copy(origin).addScaledVector(forward, (hover - origin.y) / forward.y);
    }
    const drone = add('drone', point.x, point.z);
    fieldSound('deploy', point);
    drone.heading = cameraAngle + cameraYaw + Math.PI * .75;
    drone.launchHoverUntil = time + .14;
    const requestedDestination = droneFactory.launchDestination;
    if (requestedDestination) {
      drone.destination = requestedDestination;
    } else {
      const angle = (deploymentSequence++ % 8) * Math.PI / 4;
      drone.destination = new T.Vector3(x + 3.6 * Math.cos(angle), 0, z + 8 + 3.6 * Math.sin(angle));
    }
    droneFactory.launchDestination = null;
    droneFactory.launchPending = false;
    show(requestedDestination ? 'Dron en camino a la posición indicada por Rick.' : 'Dron patrullero desplegado desde la fábrica.');
  }
  if (elapsed >= factoryFrameTime * 6) droneFactory.launchAt = undefined;
}
let previousDropZone;
function lateralDropRoute() {
  const yaw = cameraAngle + cameraYaw;
  const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const near = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const preferredSide = previousDropZone ? -Math.sign(previousDropZone.dot(right)) || 1 : random() < .5 ? -1 : 1;
  const lateral = T.MathUtils.clamp(zoom * (innerWidth / innerHeight) * .68, 20, 36);
  const candidates = [];
  for (const side of [preferredSide, -preferredSide]) {
    const flank = right.clone().multiplyScalar(side);
    for (const distance of [lateral, lateral + 6, lateral + 12]) {
      for (const depth of [10, 18, 25, 4]) {
        const zone = flank.clone().multiplyScalar(distance).addScaledVector(near, depth);
        if (Math.max(Math.abs(zone.x), Math.abs(zone.z)) > 49 || inTelecomPlaza(zone.x, zone.z, 3)) continue;
        const clear = !cityBuildings.some(building => zone.distanceToSquared(building.position) < 7 ** 2) &&
          !objects.some(obj => isStructure(obj) && zone.distanceToSquared(pos(obj)) < 7 ** 2);
        candidates.push({ zone, flank, clear, separated: !previousDropZone || zone.distanceToSquared(previousDropZone) >= 12 ** 2 });
      }
    }
  }
  const route = candidates.find(candidate => candidate.clear && candidate.separated)
    ?? candidates.find(candidate => candidate.clear) ?? candidates[0];
  const { zone, flank } = route;
  previousDropZone = zone;
  return {
    zone, formationAxis: near,
    entry: zone.clone().addScaledVector(flank, 58),
    exit: zone.clone().addScaledVector(flank, 58).addScaledVector(near, 10)
  };
}
function mechaLandingPoint(wave, index) {
  return wave.zone.clone().addScaledVector(wave.formationAxis, (index - 1) * 9);
}
const orbitalBeamMaterial = new T.MeshBasicMaterial({ color: 0x9defff, transparent: true, opacity: .75 });
const orbitalFlashMaterial = new T.SpriteMaterial({ map: beaconTexture, color: 0xffb167, transparent: true, depthWrite: false,
  blending: T.AdditiveBlending });
function fireOrbitalLaser(wave) {
  const stage = orbitalStages[orbitalLevel - 1];
  if (!stage || hall.dead || hall.hp <= maxHealth.hall * .35 || time < (wave.nextLaser ?? 0) ||
      dropship.position.distanceToSquared(pos(hall)) > stage.range ** 2) return;
  wave.nextLaser = time + stage.cycle;
  const start = hall.view.userData.orbitalEmitter.position.clone().add(pos(hall));
  const end = dropship.position.clone();
  const delta = end.clone().sub(start);
  const beam = new T.Mesh(geometries.cylinder, orbitalBeamMaterial);
  beam.position.copy(start).lerp(end, .5);
  beam.scale.set(.34, delta.length(), .34);
  beam.quaternion.setFromUnitVectors(verticalAxis, delta.normalize());
  scene.add(beam);
  effects.push({ object: beam, until: time + .17 });
  wave.hull -= stage.damage;
  if (wave.hull <= 0) wave.crash = { start: time, point: end };
}
function advanceOrbitalRocket(wave) {
  if (wave.rocket) {
    const flight = wave.rocket;
    const { mesh: projectile, from, born, duration } = flight;
    const progress = T.MathUtils.clamp((time - born) / duration, 0, 1);
    const target = dropship.position;
    projectile.visible = progress > .18;
    const climb = T.MathUtils.smoothstep(progress, .18, .42);
    const intercept = T.MathUtils.smoothstep(progress, .42, 1);
    projectile.position.copy(from);
    projectile.position.y += climb * 9;
    projectile.position.lerp(target, intercept);
    projectile.position.y += Math.sin(intercept * Math.PI) * 4;
    if (projectile.visible && !flight.flybyHeard) flight.flybyHeard = fieldSound('missilePass', projectile.position, 28, .17);
    if (progress < 1) aimMissile(projectile, intercept > 0 ? target : projectile.position.clone().add(verticalAxis));
    if (progress < 1) return;
    scene.remove(projectile);
    wave.rocket = null;
    fieldSound('missileImpact', target, 44, .18);
    wave.hull -= 60;
    if (wave.hull <= 0) wave.crash = { start: time, point: target.clone(), missile: true };
    return;
  }
  if (hall.dead || hall.hp <= maxHealth.hall * .35 || time < (wave.nextRocket ?? 0) ||
      dropship.position.distanceToSquared(pos(hall)) > 120 ** 2) return;
  const silos = hall.view.userData.missileSilos.filter(silo => !silo.destroyed);
  if (!silos.length) return;
  const launchIndex = wave.launchedRockets ?? 0;
  const silo = silos[launchIndex % silos.length];
  wave.launchedRockets = launchIndex + 1;
  silo.openUntil = time + .52;
  const from = silo.hatch.getWorldPosition(new T.Vector3());
  from.y += .25;
  const projectile = missileSprite('silo', from);
  fieldSound('missile', from, 43, .16);
  projectile.visible = false;
  scene.add(projectile);
  wave.rocket = { mesh: projectile, from, born: time, duration: .72 };
  wave.nextRocket = time + .84;
}
function advanceAntiAir(wave, canLaunch) {
  const defense = specialtyDefenses.antiAir;
  const target = dropship.position;
  wave.antiAirFlights ??= [];
  for (let i = wave.antiAirFlights.length - 1; i >= 0; i--) {
    const flight = wave.antiAirFlights[i];
    const progress = T.MathUtils.clamp((time - flight.born) / .48, 0, 1);
    flight.mesh.position.lerpVectors(flight.from, target, progress);
    flight.mesh.position.y += Math.sin(progress * Math.PI) * 3;
    if (progress < 1) {
      if (!flight.flybyHeard) flight.flybyHeard = fieldSound('missilePass', flight.mesh.position, 28, .17);
      aimMissile(flight.mesh, target);
      continue;
    }
    scene.remove(flight.mesh);
    wave.antiAirFlights.splice(i, 1);
    fieldSound('missileImpact', target, 44, .18);
    wave.hull -= defense.damage;
    if (wave.hull <= 0) {
      wave.crash = { start: time, point: target.clone() };
      return;
    }
  }
  if (!canLaunch) return;
  for (const turret of objects) {
    if (turret.kind !== 'antiAir' || turret.view.userData.powerLost || time < (turret.nextIntercept ?? 0) ||
        Math.hypot(pos(turret).x - target.x, pos(turret).z - target.z) > defense.range) continue;
    turret.nextIntercept = time + defense.cycle;
    const from = turret.view.userData.turret.getWorldPosition(new T.Vector3());
    from.y += 3.2;
    const missile = missileSprite('interceptor', from);
    fieldSound('missile', from, 43, .16);
    scene.add(missile);
    wave.antiAirFlights.push({ mesh: missile, from, born: time });
  }
}
function scatterWreckResources(x, z) {
  const cargo = [['chips', 90], ['energy', 150], ['alloy', 120], ['rareEarth', 90], ['uranium', 60],
    ...Array.from({ length: wreckSatellitePiles }, () => ['salvage', 12])];
  for (const [i, [kind, amount]] of cargo.entries()) {
    const angle = i * 2 * Math.PI / cargo.length;
    const px = T.MathUtils.clamp(x + 7.2 * Math.cos(angle), -60, 60);
    const pz = T.MathUtils.clamp(z + 7.2 * Math.sin(angle), -60, 60);
    const deposit = add(kind, px, pz);
    deposit.amount = amount;
    deposit.wreckCargo = recoveryPhase;
    if (kind === 'salvage') {
      deposit.parts = 2;
      deposit.scrap = 3;
    }
  }
}
function finishDropshipCrash(wave) {
  if (wave.rocket) {
    scene.remove(wave.rocket.mesh);
    wave.rocket = null;
  }
  for (const flight of wave.antiAirFlights ?? []) scene.remove(flight.mesh);
  wave.antiAirFlights = [];
  const { start, point } = wave.crash;
  const progress = T.MathUtils.clamp((time - start) / .85, 0, 1);
  const x = T.MathUtils.clamp(point.x, -54, 54);
  const z = T.MathUtils.clamp(point.z, -54, 54);
  dropship.position.set(T.MathUtils.lerp(point.x, x, progress), point.y * (1 - progress ** 2),
    T.MathUtils.lerp(point.z, z, progress));
  dropship.material.rotation = progress * .65;
  if (progress < 1) return;
  const flash = new T.Sprite(orbitalFlashMaterial);
  flash.position.set(x, 2, z);
  fieldSound('impact', flash.position);
  flash.scale.setScalar(15);
  scene.add(flash);
  effects.push({ object: flash, until: time + .45 });
  const startedRecovery = armamentPhase && !recoveryPhase;
  if (startedRecovery) {
    recoveryPhase = true;
    nextMechaAssault = time + 7;
  }
  const wreck = add('salvage', x, z, dropshipWreckModel());
  wreck.wreckCargo = recoveryPhase;
  wreck.scrap = 12;
  wreck.ship = true;
  wreck.parts = 5;
  scatterWreckResources(x, z);
  missileConfirmed ||= !!wave.crash.missile;
  show(startedRecovery ? 'Fase 3 · Prepara defensas para los tres mechas. Los restos de la nave quedan disponibles para recolección.'
    : 'Nave derribada · Restos, chips, energía y minerales dispersos alrededor del impacto.');
  dropship.visible = false;
  dropship.material.rotation = 0;
  dropWave = null;
  if (startedRecovery) window.dispatchEvent(new CustomEvent('cyberops:stage', { detail: 3 }));
}
$('tester-wave').onclick = () => {
  if (!stageTester || ended || paused || gaia) return;
  testerWaveRequested = true;
  nextWave = time;
  show('Modo desarrollador · Oleada de bugs solicitada.');
};
export function enableStageTester(stage, options) {
  const setup = testerSettings(stage, options);
  for (const resource of Object.keys(stock)) stock[resource] = setup.budget;
  stageTester = true;
  testerBugHp = setup.bugHp;
  testerMechaHp = setup.mechaHp;
  $('tester-wave').hidden = false;
  recoveryStage = Math.max(3, stage);
  armamentPhase = stage >= 2;
  armamentSeen = armamentPhase;
  recoveryPhase = stage >= 3;
  mechaAssault = stage >= 4 ? 3 : 0;
  siegeWaves = 0;
  waves = stage === 1 ? 0 : waveGoal;
  nextWave = stage <= 2 || stage === 5 ? time + 2 : stage === 7 ? time + 12 : Infinity;
  nextMechaAssault = stage === 3 || stage === 7 ? time + 2 : Infinity;
  if (stage === 4 || stage === 6) {
    testerWaveRequested = true;
    nextWave = time + 2;
  }

  hall.hp = maxHealth.hall;
  turretResearchDone = true;
  towerCommissioned = stage >= 2;
  researchPoints = setup.research;
  processedWrecks = armamentPhase ? missileWreckGoal : 0;
  if (armamentPhase) {
    orbitalLevel = 1;
    unlockedDefenses.add('machineGun');
    unlockedDefenses.add('antiAir');
  }
  if (recoveryPhase) {
    missileResearchDone = true;
    Object.assign(towerFusion, towerFusionGoal);
    empCoreRecovered = true;
  }

  const roster = [
    ...Array(setup.hero - 1).fill('hero'), ...Array(setup.spider).fill('spider'),
    ...Array(setup.drone).fill('drone'), ...Array(setup.repairBot).fill('repairBot'),
    ...Array(setup.scorpion).fill('scorpion')
  ];
  let deployed = 0;
  for (let row = 0; row < 45 && deployed < roster.length; row++) {
    // Start near Rick, then expand toward the edges for larger groups.
    const z = 14 + (row % 2 ? -1 : 1) * Math.ceil(row / 2) * 2.8;
    if (Math.abs(z) > 61) continue;
    for (let column = 0; column < 43 && deployed < roster.length; column++) {
      const x = (column % 2 ? -1 : 1) * Math.ceil(column / 2) * 2.8;
      if (isBehindTower({ x, z }) ||
          cityBuildings.some(building => Math.hypot(building.position.x - x, building.position.z - z) < 7) ||
          objects.some(unit => Math.hypot(pos(unit).x - x, pos(unit).z - z) < (isStructure(unit) ? 7 : 2.4))) continue;
      add(roster[deployed++], x, z);
    }
  }
  add('tower', -22, 12);
  add('tower', 22, -12);
  if (armamentPhase) {
    add('antiAir', -24, -14);
    add('machineGun', 24, 14);
  }
  const salvage = add('salvage', -13, 17);
  salvage.parts = 6;

  const secured = stage === 5 || stage === 7;
  const relaySites = missionSites.filter(site => site !== hall);
  for (const [kind, count, sites] of [['router', setup.router, [hall]], ['relay', setup.relay, relaySites]]) {
    for (let index = 0; index < count; index++) {
      const site = sites[index % sites.length];
      const slot = Math.floor(index / sites.length);
      const { x, z } = pos(site);
      const node = add(kind, secured ? x : x + 5 + slot * 2.5, secured ? z : z + 4);
      if (secured) {
        node.stationedAt = site;
        node.view.visible = false;
      }
    }
  }
  select(rick);
  show('Modo desarrollador · Recursos, defensas y unidades preparados para la etapa ' + stage + '.');
}
export function enableWorkshopLevel(input) {
  workshopLevel = levelSpec(input);
  if (!workshopLevel) throw new Error('Nivel vibecodeado inválido.');
  enableStageTester(1);
  $('tester-wave').hidden = true;
  show(workshopLevel.name + ' · Resiste ' + workshopLevel.waves + ' oleadas.');
}
const tutorialBudget = { energy: 90, alloy: 195, parts: 17, chips: 0, rareEarth: 0, uranium: 0, batteries: 0 };
const tutorialBugs = [3, 3, 3, 3, 3, 4, 4, 5, 6, 8];
const tutorialChat = $('tutorial-chat');
const tutorialAction = $('tutorial-action');
const tutorialProgress = $('tutorial-progress');
const tutorialMessage = $('tutorial-message');
const tutorialDrones = () => objects.filter(unit => unit.kind === 'drone' && shortcutAvailable(unit) && !hasDuty(unit));
const tutorialLanded = count => tutorialDrones().filter(unit => !unit.destination && !(unit.launchHoverUntil > time)).length >= count;
const allShipsCleared = () => !dropWave && !objects.some(isHostile);
const tutorialUnit = kind => objects.find(unit => unit.kind === kind && !unit.dead);
let monitoringTutorial = null;

function tutorialHeroLocked() {
  return monitoringTutorial?.step === 0 &&
    (!!monitoringTutorial.intro || time < monitoringTutorial.heroReadyAt);
}
function tutorialRepairLocked() {
  return monitoringTutorial?.waveLimit === 0 &&
    (monitoringTutorial.step !== 1 || time < monitoringTutorial.repairAt);
}

const tutorialSteps = [
  {
    title: '1/7 · Mando', text: 'Rick, yo construí tu armadura. Selecciona tu retrato para acceder a sus sistemas y reunir a los Ricks disponibles.',
    highlight: 'hero'
  },
  {
    title: '1/7 · Reparación',
    text: 'Tu armadura puede reparar la torre E sin gastar recursos. Pulsa Reparar torre para dejar la antena lista. Llamamos Anillo de Fuego al conjunto de instalaciones críticas que vas a proteger.',
    highlight: 'rick-repair', ready: () => time >= monitoringTutorial.repairAt
  },
  {
    title: '1/7 · Curación', text: 'El traje tiene una reserva curativa propia. Úsala para recuperar vida. Se recarga en la base de E Corp cuando estás al 100 %.',
    label: 'Usar reserva curativa', run: () => { drinkHealthBottle(rick); }
  },
  {
    title: '2/7 · Patrulla', text: 'Encarga cinco drones defensores. Tu traje envía la solicitud a la fábrica. Los drones saldrán de allí y volarán hasta Rick. Reservaremos recursos para hasta tres reemplazos si hay bajas.',
    label: 'Pedir 5 drones', run: () => { select(rick); return deploy('drone', patrolSize); }
  },
  {
    title: '2/7 · Patrulla', text: 'Asignemos cinco defensores a la torre E. Se quedarán en su puesto y dispararán a los enemigos que se acerquen. Una patrulla de perímetro usa una orden separada y no ocupa estas plazas.',
    label: 'Proteger torre E', ready: () => tutorialLanded(patrolSize),
    run: () => { for (const drone of tutorialDrones().slice(0, patrolSize)) assignMonitor(drone, hall); }
  },
  {
    title: '3/7 · Coordinación', text: 'Tres drones juntos pueden fusionarse en un switch. El switch sigue contactos y coordina a los drones que están en su alcance.',
    label: 'Pedir 3 drones', run: () => { select(rick); return deploy('drone', 3); }
  },
  {
    title: '3/7 · Coordinación', text: 'Fusionemos los tres drones libres. La patrulla que ya tenemos en la torre sigue en su puesto.',
    label: 'Fusionar en switch', ready: () => tutorialLanded(3),
    run: () => {
      selectUnits(tutorialDrones());
      $('fuse-drones').onclick();
      return !!tutorialUnit('relay');
    }
  },
  {
    title: '4/7 · Enlace', text: 'Para fabricar un router hacen falta dos switches. Conserva el primero para defender la torre y solicita seis drones más a la fábrica.',
    label: 'Pedir 6 drones', run: () => { select(rick); return deploy('drone', 6); }
  },
  {
    title: '4/7 · Enlace', text: 'Forma dos switches con los seis drones y fusiónalos en un router. El router conecta la red de defensa con la antena de la torre.',
    label: 'Fusionar dos switches en router', ready: () => tutorialLanded(6),
    run: () => {
      const newSwitches = [];
      for (let i = 0; i < 2; i++) {
        selectUnits(tutorialDrones());
        const existing = new Set(objects);
        $('fuse-drones').onclick();
        const relay = objects.find(unit => unit.kind === 'relay' && !existing.has(unit));
        if (relay) newSwitches.push(relay);
      }
      selectUnits(newSwitches);
      $('fuse-router').onclick();
      return !!tutorialUnit('router');
    }
  },
  {
    title: '4/7 · Enlace', text: 'Guarezcamos ambos nodos en E Corp. El router mantiene el enlace con la antena y el switch puede pedir defensa y reparaciones para la torre.',
    label: 'Proteger los enlaces', ready: () => !!tutorialUnit('router'),
    run: () => {
      orderGarrison(tutorialUnit('router'), hall);
      orderGarrison(tutorialUnit('relay'), hall);
    }
  },
  {
    title: '5/7 · Economía', text: 'Tu armadura despliega nanobots que se ensamblan en una araña recolectora. Cuando caigan los primeros bugs, podrá llevar sus restos al laboratorio para recuperar piezas.',
    label: 'Desplegar 1 araña', run: () => { select(rick); return deploy('spider'); }
  },
  {
    title: '6/7 · Defensa', text: 'Cuando los enlaces estén protegidos, probaremos la red contra la primera incursión. Los patrulleros disparan solos al detectar amenazas.',
    label: 'Iniciar primera oleada', ready: () => tutorialUnit('router')?.stationedAt === hall &&
      !!tutorialUnit('relay')?.stationedAt && !!tutorialUnit('spider') &&
      objects.filter(unit => unit.monitor?.structure === hall && unit.monitor.scan >= monitoringScanTime).length >= patrolSize,
    run: () => { towerCommissioned = true; monitoringTutorial.waveLimit = 1; nextWave = time + 2; }
  },
  {
    title: '6/7 · Recuperación', text: 'Los restos de los bugs son nuestra reserva. Envía la araña a recolectarlos antes de seguir con las próximas cuatro oleadas.',
    label: 'Reciclar y continuar', ready: () => waves === 1 && allShipsCleared(),
    run: () => {
      if (tutorialUnit('spider')) {
        select(tutorialUnit('spider'));
        gatherButtons.get('salvage')?.onclick();
      }
      monitoringTutorial.waveLimit = 5;
      nextWave = time + 6;
    }
  },
  {
    title: '7/7 · Mantener la defensa', text: 'Revisa la integridad de la torre. Tu traje puede repararla sin gastar recursos. Si cae un dron, selecciona a Rick y pide un reemplazo para la patrulla.',
    label: 'Revisar torre y continuar', ready: () => waves === 5 && allShipsCleared(),
    run: () => {
      select(rick);
      sendRicksToRepair([rick].filter(unit => !hasDuty(unit)));
      monitoringTutorial.waveLimit = 7;
      nextWave = time + 8;
    }
  },
  {
    title: '7/7 · Últimas oleadas', text: 'Quedan tres incursiones. Mantén la patrulla cerca de la torre y envía a Rick a defender el acceso si la red recibe más presión.',
    label: 'Iniciar tramo final', ready: () => waves === 7 && allShipsCleared(),
    run: () => { select(rick); monitoringTutorial.waveLimit = waveGoal; nextWave = time + 6; }
  }
];

export function beginMonitoringTutorial() {
  if (monitoringTutorial || waves > 0) return;
  monitoringTutorial = { step: 0, waveLimit: 0, renderedStep: -1, intro: 'officer', heroReadyAt: Infinity };
  hall.hp = Math.min(hall.hp, Math.round(maxHealth.hall * .8));
  rick.hp = Math.min(rick.hp, maxHealth.hero - 35);
  for (const key of Object.keys(stock)) stock[key] = tutorialBudget[key];
  select(null);
}
function updateMonitoringTutorial() {
  if (monitoringTutorial?.step === 1 && !tutorialRepairLocked() && !needsRepair(hall)) monitoringTutorial.step++;
  const lesson = monitoringTutorial && tutorialSteps[monitoringTutorial.step];
  const focused = monitoringTutorial?.waveLimit === 0 && !ended;
  const repairLesson = focused && lesson?.highlight === 'rick-repair';
  const repairReady = repairLesson && !tutorialRepairLocked();
  const visible = !!lesson && !monitoringTutorial.intro && !ended && !$('mission-difficulty-dialog').open &&
    !rickResume.open && (!repairLesson || repairReady);
  tutorialChat.hidden = !visible;
  $('command-dock').inert = focused && !repairReady;
  unitShortcuts.inert = focused && lesson?.highlight !== 'hero';
  if (repairReady) {
    $('command-dock').open = true;
    commandCategory = 'tactics';
  }
  $('hero').classList.toggle('tutorial-focus', visible && lesson.highlight === 'hero' && !tutorialHeroLocked());
  $('rick-repair').classList.toggle('tutorial-focus', visible && repairReady && !$('rick-repair').disabled);
  if (!visible) return;
  if (monitoringTutorial.renderedStep !== monitoringTutorial.step) {
    monitoringTutorial.renderedStep = monitoringTutorial.step;
    tutorialProgress.textContent = lesson.title;
    tutorialMessage.textContent = lesson.text;
    tutorialAction.textContent = lesson.label ?? '';
    tutorialAction.hidden = !lesson.label;
  }
  // Briefings wait out active combat. The player keeps the regular HUD during the defense.
  if (monitoringTutorial.waveLimit && lesson.ready && !lesson.ready()) {
    tutorialChat.hidden = true;
    return;
  }
  tutorialAction.disabled = paused || gaia || (lesson.ready && !lesson.ready());
}
tutorialAction.onclick = () => {
  const lesson = monitoringTutorial && tutorialSteps[monitoringTutorial.step];
  if (!lesson?.run || paused || gaia || ended || (lesson.ready && !lesson.ready())) return;
  if (lesson.run() !== false) monitoringTutorial.step++;
};

function tutorialDropRoute() {
  const yaw = cameraAngle + cameraYaw;
  const side = waves % 2 ? -1 : 1;
  const flank = new T.Vector3(Math.cos(yaw) * side, 0, -Math.sin(yaw) * side);
  const forward = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const zone = flank.clone().multiplyScalar(15).addScaledVector(forward, 9);
  return {
    zone, formationAxis: forward,
    entry: zone.clone().addScaledVector(flank, 58),
    exit: zone.clone().addScaledVector(flank, 58).addScaledVector(forward, 10)
  };
}
function advanceDropship() {
  const siege = recoveryPhase && recoveryStage === 5 && siegeWaves < waveGoal;
  const finalBugs = recoveryPhase && recoveryStage === 7 && mechaBattle();
  const extraWave = stageTester && testerWaveRequested && time < nextMechaAssault;
  const tutorialReady = !monitoringTutorial || waves < monitoringTutorial.waveLimit && allShipsCleared();
  if (tutorialReady && !dropWave && time >= nextWave && (!recoveryPhase && (armamentPhase || waves < (workshopLevel?.waves ?? waveGoal)) || siege || finalBugs || extraWave)) {
    testerWaveRequested = false;
    const { min, max } = currentDifficulty;
    const count = monitoringTutorial ? tutorialBugs[waves] : workshopLevel?.passengers ?? min + Math.floor(Math.random() * (max - min + 1));
    nextWave = time + (workshopLevel?.secondsBetweenWaves ?? 22);
    if (siege) siegeWaves++;
    else if (!recoveryPhase && (armamentPhase || waves < (workshopLevel?.waves ?? waveGoal))) waves++;
    dropWave = { start: time, count, released: 0, ...(monitoringTutorial ? tutorialDropRoute() : lateralDropRoute()), hull: dropshipHull,
      siegeMechas: siege && siegeWaves === 1 };
    const { zone } = dropWave;
    sizeDropship(dropWave);
    const sector = (zone.z < 0 ? 'norte' : 'sur') + (Math.abs(zone.x) < 10 ? '' : zone.x < 0 ? ' oeste' : ' este');
    show('Nave hostil entrando por el sector ' + sector +
      (siege ? ' · Oleada de asedio ' + siegeWaves + '/' + waveGoal + '.' : finalBugs ? ' · Refuerzos del jefe.'
        : extraWave && recoveryPhase ? ' · Oleada de prueba.' : armamentPhase ? ' · Incursión ' + (waves - waveGoal) + ' de armamento.' : ' · Oleada ' + waves + '/' + waveGoal + '.'));
  }
  if (!dropWave) return;
  if (dropWave.crash) {
    finishDropshipCrash(dropWave);
    return;
  }
  const elapsed = time - dropWave.start;
  const departureAt = dropApproachTime + dropWave.count * dropInterval;
  const { zone, entry, exit, hoverHeight } = dropWave;
  if (elapsed < dropApproachTime) {
    const progress = T.MathUtils.smoothstep(elapsed, 0, dropApproachTime);
    dropship.position.lerpVectors(entry, zone, progress);
    dropship.position.y = T.MathUtils.lerp(hoverHeight + 7, hoverHeight, progress);
  } else if (elapsed < departureAt) {
    dropship.position.set(zone.x, hoverHeight + .28 * Math.sin(elapsed * 8), zone.z);
    if (dropWave.released < dropWave.count && elapsed >= dropApproachTime + dropWave.released * dropInterval) {
      const index = dropWave.released++;
      if (dropWave.mechaVariant) {
        const hatch = dropshipHatch();
        fieldSound('arrival', zone);
        const variant = dropWave.mechaVariant;
        const landing = variant === octopusVariant
          ? mechaLandingPoint(dropWave, index)
          : zone;
        deployEnemyMecha(variant, landing, hatch);
        return;
      }
      if (index === 0 && dropWave.siegeMechas) {
        const hatch = dropshipHatch();
        empFired = false;
        mechaVariants.slice(0, 3).forEach((variant, lane) => {
          deployEnemyMecha(variant, mechaLandingPoint(dropWave, lane), hatch);
        });
      }
      const angle = index / dropWave.count * Math.PI * 2;
      const hostile = add('enemy', zone.x + 2.8 * Math.cos(angle), zone.z + 2.8 * Math.sin(angle));
      if (index === 0) fieldSound('arrival', zone);
      hostile.variant = (waves + index) % 2 === 0 ? 'mantis' : 'beetle';
      if (workshopLevel?.enemy) {
        hostile.blueprint = workshopLevel.enemy;
        hostile.variant = hostile.blueprint.sprite;
        hostile.hp = hostile.blueprint.hp;
      }
      if (testerBugHp) hostile.hp = hostile.maxHp = testerBugHp;
      const hatch = dropshipHatch();
      hostile.drop = { start: time, origin: hatch };
      hostile.heading = Math.atan2(-pos(hostile).x, -pos(hostile).z);
      if (index === 0) show(dropWave.siegeMechas ? 'Asedio · Los tres mechas y la primera oleada han desembarcado.' : 'Desembarco enemigo · Los restos se pueden desmantelar en el laboratorio.');
    }
  } else {
    const progress = T.MathUtils.smoothstep(elapsed, departureAt, departureAt + dropDepartureTime);
    dropship.position.lerpVectors(zone, exit, progress);
    dropship.position.y = T.MathUtils.lerp(hoverHeight, hoverHeight + 9, progress);
    if (dropWave.mechaVariant) {
      if (progress === 1) { dropship.visible = false; dropWave = null; }
      return;
    }
    if (towerArmed()) {
      if (progress < 1 || dropWave.rocket) advanceOrbitalRocket(dropWave);
    } else fireOrbitalLaser(dropWave);
    if (armamentPhase && !dropWave.crash) advanceAntiAir(dropWave, progress < 1);
    if (progress === 1 && !dropWave.crash && !dropWave.rocket && !dropWave.antiAirFlights?.length) {
      dropship.visible = false;
      dropWave = null;
    }
  }
}
const facesRight = direction => direction > 0 && direction < 4;
function updateEnemySprite(obj, sprite, direction) {
  const design = enemyDesigns[obj.variant ?? 'beetle'];
  const attackFrame = Math.floor((time - (obj.attackAt ?? -1)) / .15);
  const frame = attackFrame < 3 ? 3 + Math.max(0, attackFrame) : obj.isMoving ? Math.floor((obj.stride ?? 0) * .8) % 3 : 0;
  const directions = obj.variant === 'mantis' ? mantisDirections : beetleDirections;
  if ((!obj.isMoving && attackFrame >= 3) || (direction !== 1 && direction !== 7)) {
    applyPose(sprite, directions[direction]);
    if (obj.isMoving) gaitPose(sprite, (obj.stride ?? 0) * .25);
  } else {
    sprite.material = (facesRight(direction) ? design.frames : design.mirrored)[frame];
    sprite.center.set(.5, design.ground);
    sprite.scale.set(design.size, design.size, 1);
  }
  updateDropPose(obj, sprite);
}
function updateDropPose(obj, sprite) {
  if (obj.drop) {
    const { start, origin } = obj.drop;
    const progress = T.MathUtils.clamp((time - start) / dropFallTime, 0, 1);
    const height = origin.y * (1 - progress ** 2);
    sprite.position.set((origin.x - pos(obj).x) * (1 - progress), height, (origin.z - pos(obj).z) * (1 - progress));
  } else {
    sprite.position.set(0, 0, 0);
  }
}
let switchTipShown = false;
let routerTipShown = false;
let spiderTipShown = false;
let scorpionTipShown = false;
let scorpionTipPending = false;
let networkGuideUntil = 0;
let activeFusionTip = false;
function guideFirstUnits() {
  if (ended) return;
  if (!scorpionBuilt && (!scorpionTipShown || activeFusionTip)) {
    scorpionBuilt = objects.some(unit => unit.kind === 'scorpion');
  }
  if (scorpionBuilt) {
    spiderTipShown = scorpionTipShown = true;
    scorpionTipPending = false;
    if (activeFusionTip) {
      $('network-guide').hidden = true;
      networkGuideUntil = 0;
      activeFusionTip = false;
    }
  }
  if (routerTipShown && switchTipShown && spiderTipShown && scorpionTipShown) return;
  const spiders = !spiderTipShown || !scorpionTipShown && !scorpionTipPending
    ? objects.filter(unit => unit.kind === 'spider').length : 0;
  if (!scorpionTipShown && (spiders >= 5 || repairFusions >= 2)) scorpionTipPending = true;
  const hasSwitch = objects.some(unit => unit.kind === 'relay');
  let text;
  let fusionTip = false;
  if (!routerTipShown && hasSwitch && routerCount() === 0) {
    routerTipShown = true;
    switchTipShown = true;
    text = 'Sugerencia: fusiona dos switches libres para crear un router y conéctalo a la torre E Corp, la torre grande del centro.';
  } else if (!switchTipShown && !hasSwitch && objects.filter(unit => unit.kind === 'drone').length >= 3) {
    switchTipShown = true;
    text = 'Sugerencia: reúne y selecciona tres drones cercanos. Pulsa Fusionar 3 drones para crear un switch.';
  } else if (!spiderTipShown && time >= networkGuideUntil && spiders >= 3) {
    spiderTipShown = true;
    fusionTip = true;
    text = '¡Puedes fusionar arañas! Reúne y selecciona tres arañas cercanas y pulsa Reparadora para crear una unidad que repara edificios.';
  } else if (scorpionTipPending && time >= networkGuideUntil) {
    scorpionTipPending = false;
    scorpionTipShown = true;
    fusionTip = true;
    text = '¡Puedes crear un megaescorpión! Reúne y selecciona cinco arañas cercanas y pulsa Megaescorpión para fusionarlas.';
  }
  if (!text) return;
  const guide = $('network-guide');
  guide.textContent = text;
  guide.hidden = false;
  activeFusionTip = fusionTip;
  networkGuideUntil = time + 12;
}
function startEnemyMecha() {
  if (dropWave) return;
  const variant = recoveryStage === 7 ? (octopusesRemaining ? octopusVariant : mechaVariants[3])
    : recoveryStage === 3 ? mechaVariants[mechaAssault] : null;
  if (!variant) return;
  nextMechaAssault = Infinity;
  dropWave = {
    start: time, count: variant === octopusVariant ? octopusSquadSize : 1, released: 0, ...lateralDropRoute(),
    hull: dropshipHull, mechaVariant: variant
  };
  sizeDropship(dropWave);
  empFired = false;
  show(variant === octopusVariant ? 'Nave entrante · Tres mechas pulpo araña.' : 'Nave entrante · ' + variant.name + '.');
}
function deployEnemyMecha(variant, zone, hatch) {
  if (recoveryStage === 3) mechaAssault++;
  const design = mechaDesigns[variant.design];
  const boss = add('enemy', zone.x, zone.z);
  boss.drop = { start: time, origin: hatch };
  enemyMechas.add(boss);
  boss.mecha = { ...design, hp: testerMechaHp || variant.hull, shield: variant.shield };
  boss.mechaName = variant.name;
  boss.finalBoss = variant.design === 1;
  boss.octopus = variant === octopusVariant;
  boss.hp = boss.mecha.hp;
  boss.shield = variant.shield;
  if (boss.finalBoss) {
    boss.form = 'larva';
    boss.retaliation = new Set();
    boss.missileRetaliation = new Map();
  }
  boss.salvoAt = Infinity;
  boss.salvoRemaining = 0;
  const scale = design.size / 11;
  boss.shadow.userData.footprint = [10 * scale, 7 * scale];
  const shell = new T.Mesh(geometries.ball, new T.MeshBasicMaterial({
    color: variant.armor, transparent: true, opacity: .3, wireframe: true, depthWrite: false
  }));
  boss.shieldColor = variant.armor;
  boss.mechaFrames = design.frames?.map(frame => {
    const paint = frame.clone();
    paint.color.setHex(variant.armor).lerp(new T.Color(0xffffff), .48);
    return paint;
  });
  shell.position.y = 3.2 * scale;
  shell.scale.set(6.4 * scale, 5 * scale, 5.5 * scale);
  shell.raycast = () => {};
  boss.shell = shell;
  boss.view.add(shell);
  show('Desembarco mecha · ' + variant.name + '.');
}
function drawBossAttention(boss, attacker, silo) {
  if (!boss.finalBoss || !liveContact(boss) || attacker.dead) return;
  if (attacker === rick) {
    boss.rickAttentionUntil = time + 5;
  } else if (silo ? !silo.destroyed : !isProtected(attacker)) {
    if (boss.form === 'beetle' && (silo || attacker.kind === 'antiAir')) {
      const launcher = silo ?? attacker;
      if (boss.charge?.launcher !== launcher) boss.missileRetaliation.set(launcher, { attacker, silo });
    } else if (attacker !== hall) boss.retaliation.add(attacker);
  }
}
function actBeetleCharge(boss, dt) {
  if (!boss.charge) {
    for (const [launcher, { attacker, silo }] of boss.missileRetaliation ?? []) {
      boss.missileRetaliation.delete(launcher);
      if (attacker.dead || silo?.destroyed) continue;
      boss.charge = { launcher, attacker, silo, started: time };
      boss.swingAt = undefined;
      fieldSound('charge', pos(boss));
      show('¡Embestida! El escarabajo carga contra el lanzamisiles.');
      break;
    }
  }
  const charge = boss.charge;
  if (!charge) return false;
  const { attacker, silo, started, impactAt } = charge;
  if (impactAt !== undefined) {
    if (time - impactAt < .48) return true;
  } else if (!attacker.dead && !silo?.destroyed) {
    const destination = silo ? silo.hatch.getWorldPosition(new T.Vector3()).setY(0) : pos(attacker);
    boss.heading = Math.atan2(destination.x - pos(boss).x, destination.z - pos(boss).z);
    if (time - started < .45 || walk(boss, destination, dt * 1.85, 5)) return true;
    charge.impactAt = time;
    fieldSound('impact', destination);
    const flash = new T.Sprite(orbitalFlashMaterial);
    flash.position.copy(destination).setY(2);
    flash.scale.setScalar(13);
    scene.add(flash);
    effects.push({ object: flash, until: time + .45 });
    if (silo) {
      silo.destroyed = true;
      show('El escarabajo destruyó un silo de E Corp.');
    } else resolveAttack(boss, attacker, false);
    return true;
  }
  boss.charge = undefined;
  boss.speed = 0;
  return false;
}
function actEnemyMecha(boss, dt) {
  if (bossUnavailable(boss) || time < (boss.stunnedUntil ?? 0)) return;
  if (actBeetleCharge(boss, dt) || followTowerDetour(boss, dt)) return;
  if (time >= boss.salvoAt && boss.salvoRemaining && !rick.dead) {
    const from = pos(boss).clone().add(new T.Vector3(boss.salvoRemaining === 2 ? -2.2 : 2.2, 5, 0));
    boss.heading = Math.atan2(pos(rick).x - pos(boss).x, pos(rick).z - pos(boss).z);
    boss.missilePoseUntil = time + .35;
    queueBossMissile(from, rick, maxHealth.hero / 4, 'hostile');
    boss.salvoRemaining--;
    boss.salvoAt = time + .4;
  }
  if (time < (boss.empAt ?? -2) + .8) return;
  if (boss.swingAt !== undefined) {
    const age = time - boss.swingAt;
    if (age >= .82) {
      boss.swingAt = undefined;
      boss.cooldown = 1.1;
    } else if (age >= .3 && !boss.swingHit) {
      boss.swingHit = true;
      fieldSound('swing', pos(boss));
      const arc = new T.Mesh(mechaSweepGeometry, new T.MeshBasicMaterial({
        color: 0xffb166, side: T.DoubleSide, transparent: true, opacity: .8, depthWrite: false
      }));
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = boss.heading ?? 0;
      arc.position.copy(pos(boss)).setY(.3);
      arc.scale.setScalar(boss.mecha.reach);
      arc.raycast = () => {};
      scene.add(arc);
      effects.push({ object: arc, until: time + .26, disposeMaterial: true });
      const victims = boss.finalBoss ? [boss.swingTarget] : [...objects];
      for (const victim of victims) {
        if (!victim || victim.dead || isHostile(victim) || isResource(victim) || !linkedWithin(boss, victim, boss.mecha.reach)) continue;
        resolveAttack(boss, victim, false);
        if (ended) break;
      }
    }
    return;
  }
  let target = hall;
  if (boss.finalBoss) {
    for (const attacker of boss.retaliation) {
      if (attacker.dead || isProtected(attacker)) boss.retaliation.delete(attacker);
    }
    target = time < (boss.rickAttentionUntil ?? 0) && !rick.dead
      ? rick : boss.retaliation.values().next().value ?? hall;
  } else target = nearest(boss, isStructure, boss.mecha.reach) ?? hall;
  const gap = boss.mecha.reach - .55;
  const approaching = target === hall ? approachTower(boss, dt, gap) : walk(boss, pos(target), dt, gap);
  if (approaching || boss.cooldown > 0) return;
  boss.heading = Math.atan2(pos(target).x - pos(boss).x, pos(target).z - pos(boss).z);
  boss.swingAt = time;
  boss.swingTarget = target;
  boss.swingHit = false;
}
function damageMechaShield(boss, damage) {
  if (bossUnavailable(boss) || boss.shield === 0) return;
  boss.hitAt = time;
  boss.shieldHitAt = time;
  fieldSound('hit', pos(boss));
  boss.shield = Math.max(0, boss.shield - damage);
  if (boss.shield > 0) return;
  boss.shieldBrokenAt = time;
  if (boss.octopus) return;
  empFired = true;
  fieldSound('emp', pos(boss), mechaEmpRadius + 2, .28);
  boss.empAt = time;
  const pulse = new T.Mesh(monitoringRing.geometry, new T.MeshBasicMaterial({
    color: 0x90a6ff, transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
  }));
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.copy(pos(boss));
  pulse.position.y = .26;
  scene.add(pulse);
  boss.empWave = pulse;
  const affected = objects.filter(unit => isAlliedRobot(unit) && linkedWithin(boss, unit, mechaEmpRadius));
  const switchLosses = new Map();
  let routersLost = 0;
  let robotsLost = 0;
  for (const unit of affected) {
    if (boss.finalBoss && ['spider', 'drone'].includes(unit.kind)) {
      destroyFriendlyRobot(unit);
      robotsLost++;
    } else if (unit.kind === 'relay') {
      const site = unit.stationedAt ?? unit.garrisonTarget ?? null;
      if (unit.stationedAt) unit.stationedAt.hadCommandSwitch = true;
      if (!switchLosses.has(site)) switchLosses.set(site, unit);
    } else if (unit.kind === 'router') {
      destroyFriendlyRobot(unit);
      routersLost++;
    } else {
      unit.restartUntil = time + empRestartDuration;
      unit.pendingShot = unit.burst = null;
    }
  }
  for (const relay of switchLosses.values()) destroyFriendlyRobot(relay);
  selectUnits(selection, false);
  show('¡EMP! Switches perdidos: ' + switchLosses.size + ' · Routers perdidos: ' + routersLost +
    (boss.finalBoss ? ' · Arañas y drones destruidos: ' + robotsLost : '') + '.');
}
function clearMechaPulse(boss) {
  if (!boss?.empWave) return;
  boss.empWave.removeFromParent();
  boss.empWave.material.dispose();
  boss.empWave = null;
}
function damageMechaHull(boss, damage, exposedMultiplier = 1.5) {
  if (bossUnavailable(boss)) return;
  boss.hitAt = time;
  const open = boss.shield === 0;
  if (!open) boss.shieldHitAt = time;
  boss.hp = Math.max(open ? 0 : boss.mecha.hp * .4, boss.hp - damage * (open ? exposedMultiplier : 1));
  if (boss.hp > 0) {
    fieldSound('hit', pos(boss));
    return;
  }
  fieldSound('impact', pos(boss));
  clearMechaPulse(boss);
  if (boss.finalBoss) {
    boss.shell.visible = false;
    boss.swingAt = undefined;
    boss.charge = undefined;
    boss.isMoving = false;
    if (boss.form === 'larva') {
      boss.transformAt = time;
      show('La larva se repliega dentro de una coraza.');
    } else {
      boss.deathAt = time;
      show('Escarabajo rinoceronte abatido.');
    }
    return;
  }
  boss.shell.material.dispose();
  for (const frame of boss.mechaFrames ?? []) frame.dispose();
  enemyMechas.delete(boss);
  const salvage = add('salvage', pos(boss).x, pos(boss).z);
  salvage.parts = 5;
  salvage.empCore = boss.mechaName === 'Rojo' && !empCoreRecovered;
  remove(boss);
  if (boss.octopus) {
    octopusesRemaining--;
    if (octopusesRemaining === 0) {
      nextMechaAssault = time + 6;
      show('Subjefes abatidos · La larva centinela está en camino.');
    } else show('Pulpo araña abatido · Quedan ' + octopusesRemaining + '.');
  } else if (recoveryStage === 3 && mechaAssault === 3) advanceRecoveryStage(4);
  else if (recoveryStage === 3) {
    nextMechaAssault = time + 8;
    show('Mecha ' + boss.mechaName.toLowerCase() + ' derrotado · La próxima nave está en camino.');
  }
}
function queueBossMissile(from, target, damage, kind, attacker, silo) {
  const projectile = missileSprite(kind, from);
  fieldSound('missile', from, 43, .16);
  scene.add(projectile);
  bossMissiles.push({ mesh: projectile, from, target, born: time, damage, attacker, silo });
}
function emergeBeetle(boss) {
  fieldSound('transform', pos(boss));
  const { hull, shield, size } = beetleDesign;
  boss.form = 'beetle';
  boss.mechaName = 'Escarabajo rinoceronte';
  boss.mecha = { ...beetleDesign, hp: testerMechaHp || hull };
  boss.hp = boss.mecha.hp;
  boss.shield = shield;
  boss.shieldColor = 0x6ddfff;
  boss.shieldBrokenAt = boss.shieldHitAt = boss.empAt = undefined;
  boss.stunnedUntil = boss.transformAt = undefined;
  boss.emergedAt = time;
  boss.salvoAt = time + 3;
  boss.salvoRemaining = 2;
  boss.shadow.userData.footprint = [size * .91, size * .64];
  boss.shell.scale.set(6.4 * size / 11, 5 * size / 11, 5.5 * size / 11);
  boss.shell.visible = true;
  empFired = false;
  show('¡Emergió el escarabajo rinoceronte! Protege a Rick.');
}
function advanceMechaBattle() {
  if (!mechaBattle() && time >= nextMechaAssault) startEnemyMecha();
  for (const boss of enemyMechas) {
    if (boss.deathAt !== undefined) {
      if (time - boss.deathAt >= 1.45) {
        boss.shell.material.dispose();
        enemyMechas.delete(boss);
        remove(boss);
        finishMatch(true);
        return;
      }
      continue;
    }
    if (boss.transformAt !== undefined) {
      if (time - boss.transformAt < 2.8) continue;
      emergeBeetle(boss);
    }
    const flash = Math.max(0, 1 - (time - (boss.shieldHitAt ?? -1)) / .27);
    const shell = boss.shell;
    shell.rotation.y = time * 1.5;
    shell.material.color.setHex(flash > .2 ? 0xe2ffff : boss.shieldColor);
    shell.material.opacity = .32 + flash * .57;
    if (boss.shieldBrokenAt !== undefined) {
      const progress = T.MathUtils.clamp((time - boss.shieldBrokenAt) / 1.1, 0, 1);
      shell.material.opacity *= 1 - progress;
      shell.visible = progress < 1;
      if (boss.empWave) {
        boss.empWave.scale.setScalar(T.MathUtils.lerp(1.5, mechaEmpRadius, progress));
        boss.empWave.material.opacity = .9 * (1 - progress);
        if (progress === 1) clearMechaPulse(boss);
      }
    }
  }
  for (let i = bossMissiles.length - 1; i >= 0; i--) {
    const flight = bossMissiles[i];
    const aim = pos(flight.target).clone().setY(flight.target === rick ? 1.4 : 3.1);
    const duration = flight.target === rick ? 1.7 : .62;
    const progress = T.MathUtils.clamp((time - flight.born) / duration, 0, 1);
    if (progress < 1 && !flight.target.dead) {
      flight.mesh.position.lerpVectors(flight.from, aim, progress);
      flight.mesh.position.y += Math.sin(progress * Math.PI) * (flight.target === rick ? 11 : 6);
      if (!flight.flybyHeard) flight.flybyHeard = fieldSound('missilePass', flight.mesh.position, 28, .17);
      aimMissile(flight.mesh, aim);
      continue;
    }
    scene.remove(flight.mesh);
    bossMissiles.splice(i, 1);
    if (flight.target.dead) continue;
    fieldSound('missileImpact', aim, 44, .18);
    if (flight.target === rick) {
      if (isProtected(rick)) continue;
      rick.hp = Math.max(0, rick.hp - flight.damage);
      rick.hitAt = time;
      if (rick.hp === 0) {
        spillCargo(rick);
        remove(rick);
        finishMatch(false, 'El jefe mecha abatió a Rick.', rick);
      } else show('Misil del jefe · Rick perdió ' + Math.round(flight.damage) + ' PV.');
    } else {
      if (flight.attacker) drawBossAttention(flight.target, flight.attacker, flight.silo);
      damageMechaHull(flight.target, flight.damage);
    }
    if (ended) return;
  }
  if (!mechaBattle() || ended) return;
  for (const turret of objects) {
    if (turret.kind !== 'antiAir' || turret.view.userData.powerLost || time < (turret.nextIntercept ?? 0)) continue;
    const boss = nearest(turret, unit => !!unit.mecha, specialtyDefenses.antiAir.range);
    if (!boss) continue;
    turret.nextIntercept = time + specialtyDefenses.antiAir.cycle;
    const from = turret.view.userData.turret.getWorldPosition(new T.Vector3());
    from.y += 3.2;
    queueBossMissile(from, boss, specialtyDefenses.antiAir.damage, 'interceptor', turret);
  }
  if (towerArmed() && hall.hp > maxHealth.hall * .35 && time >= (hall.nextSiloLaunch ?? 0)) {
    const boss = nearest(hall, unit => !!unit.mecha, Infinity);
    if (!boss) return;
    const silos = hall.view.userData.missileSilos.filter(silo => !silo.destroyed);
    if (!silos.length) return;
    const silo = silos[(hall.siloIndex ?? 0) % silos.length];
    hall.siloIndex = (hall.siloIndex ?? 0) + 1;
    hall.nextSiloLaunch = time + 1.3;
    silo.openUntil = time + .52;
    queueBossMissile(silo.hatch.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, .25, 0)), boss, 60, 'silo', hall, silo);
  }
}
function activeTowerRouters() {
  return stationedUnits(hall, 'router').filter(unit => unit.stationedAt === hall && routerOnline(unit));
}
function networkLinkCount(site) {
  if (site.dead) return 0;
  return site === hall ? activeTowerRouters().length
    : activeStationedRelays(site).filter(relay => networkRouter(relay)).length;
}
function readyNetworkSites(minimum) {
  return missionSites.filter(site => networkLinkCount(site) >= minimum).length;
}
function resetRestorationGarrisons() {
  let routersRecycled = 0;
  for (const unit of [...objects]) {
    if (unit.kind === 'router') {
      remove(unit);
      routersRecycled++;
    } else if (unit.stationedAt || unit.garrisonTarget) {
      releaseStationedUnit(unit);
      unit.commandRelay = unit.stationCommandSite = null;
      unit.pinnedRelay = false;
      unit.restartUntil = 0;
    }
  }
  for (const unit of objects.filter(unit => unit.kind === 'hero')) {
    if (unit.deployQueue) {
      const kept = unit.deployQueue.filter(kind => kind !== 'router');
      routersRecycled += unit.deployQueue.length - kept.length;
      unit.deployQueue = kept;
    }
    if (unit.deploying && unit.deployKind === 'router') {
      unit.deploying = false;
      unit.deployKind = null;
      routersRecycled++;
    }
  }
  for (const [resource, cost] of Object.entries(deployCosts.router)) stock[resource] += cost * routersRecycled;
  airOrder = null;
  for (const site of missionSites) site.defenseContact = null;
}
function advanceRecoveryStage(stage) {
  recoveryStage = stage;
  if (stage === 4) show('Tres mechas derrotados · Refuerza la red para el asedio.');
  if (stage === 5) {
    siegeWaves = 0;
    nextWave = time + 7;
    show('Red redundante · Prepárate para diez oleadas y tres mechas simultáneos.');
  }
  if (stage === 6) {
    restorationDeadline = undefined;
    resetRestorationGarrisons();
    show('Guarniciones vacías · Selecciona a Rick para desplegar routers nuevos y guarecerlos en la torre E.');
  }
  if (stage === 7) {
    nextMechaAssault = time + 6;
    nextWave = time + 18;
    show('Red restaurada · Una nave trae tres mechas pulpo araña.');
  }
  window.dispatchEvent(new CustomEvent('cyberops:stage', { detail: stage }));
}
function updateRecoveryStage() {
  if (!recoveryPhase || ended || $('mission-difficulty-dialog').open) return;
  if (recoveryStage === 4 && readyNetworkSites(redundancyGoal) === missionSites.length) advanceRecoveryStage(5);
  else if (recoveryStage === 5 && siegeWaves === waveGoal && !dropWave && !objects.some(isHostile)) advanceRecoveryStage(6);
  else if (recoveryStage === 6) {
    restorationDeadline ??= time + currentDifficulty.restorationSeconds;
    if (readyNetworkSites(1) === missionSites.length) advanceRecoveryStage(7);
    else if (time >= restorationDeadline)
      finishMatch(false, 'Se agotó el tiempo para restaurar el monitoreo. Reintenta la etapa desde el punto de control.');
  }
}
function detectFirstBreach() {
  if (firstBreachAt !== undefined || ended || hall.dead) return;
  if (!objects.some(unit => isHostile(unit) && !unit.drop && linkedWithin(unit, hall, telecomInfluenceRadius))) return;
  firstBreachAt = time;
  emitEffect('perimeter');
  $('bug-alert').hidden = false;
}
export function resetPerimeterAlert() {
  firstBreachAt = undefined;
  $('bug-alert').hidden = true;
}
function step(dt) {
  time += dt;
  const threat = [...enemyMechas].some(unit => unit.finalBoss) || dropWave?.mechaVariant?.design === 1 ? 'boss'
    : enemyMechas.size || dropWave?.mechaVariant || dropWave?.siegeMechas ? 'mecha'
    : dropWave || objects.some(isHostile) ? 'bugs' : 'calm';
  updateCombatMusic(threat, dt);
  advanceFactoryLaunch();
  advanceDropship();
  if ($('mission-difficulty-dialog').open) return;
  advanceMechaBattle();
  if (ended) return;
  detectFirstBreach();
  restoreUnits(dt);
  updateTacticalNetwork();
  updateInfrastructureResponse();
  for (const obj of [...objects]) {
    obj.isMoving = false;
    obj.isRepairing = false;
    obj.repairingSite = null;
    act(obj, dt);
    if (ended || $('mission-difficulty-dialog').open) break;
    if (!obj.isMoving) {
      obj.speed = 0;
      obj.gaitFrame = 0;
    }
  }
  updateTowerRepairNotice();
  detectFirstBreach();
  updateCivilians(dt);
  if (!monitoringTutorial) guideFirstUnits();
  updateRecoveryStage();
  if (!ended && workshopLevel && waves >= workshopLevel.waves && !dropWave && !objects.some(isHostile)) {
    finishMatch(true);
  } else if (!ended && !workshopLevel && !armamentPhase && waves === waveGoal && !dropWave && !objects.some(isHostile)) {
    if (monitoringTutorial) {
      monitoringTutorial = null;
      for (const resource of Object.keys(stock)) stock[resource] = Math.max(stock[resource], startingBudget);
    }
    armamentPhase = true;
    nextWave = time + 30;
    show('Armamento desbloqueado · Abre Tecnología para ver qué defensas puede construir una araña y cómo ampliar la torre E.');
    window.dispatchEvent(new CustomEvent('cyberops:stage', { detail: 2 }));
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
    if (effect.until > time) {
      if (effect.radius) {
        const progress = (time - effect.born) / (effect.until - effect.born);
        effect.object.scale.setScalar(T.MathUtils.lerp(1, effect.radius, progress));
        effect.object.material.opacity = .84 * (1 - progress);
      }
      if (effect.frames) {
        const progress = (time - effect.born) / (effect.until - effect.born);
        const frame = Math.floor(progress * effect.frames.length);
        effect.object.material = effect.frames[frame];
        if (effect.start) {
          effect.object.position.lerpVectors(effect.start, effect.end, progress);
          centerProjectile(effect.object, effect.cores[frame]);
        }
      }
      continue;
    }
    scene.remove(effect.object);
    if (effect.disposeMaterial) effect.object.material.dispose();
    if (effect.object.isLine) effect.object.geometry.dispose();
    effects.splice(i, 1);
  }
}
const topPanel = document.querySelector('.top');
const stockBar = topPanel.querySelector('.stock');
stockBar.addEventListener('click', event => {
  const counter = event.target.closest('.resource-counter');
  if (!counter) return;
  const open = counter.getAttribute('aria-expanded') === 'true';
  for (const item of stockBar.querySelectorAll('.resource-counter[aria-expanded="true"]')) item.setAttribute('aria-expanded', 'false');
  counter.setAttribute('aria-expanded', String(!open));
});
document.addEventListener('pointerdown', event => {
  if (!stockBar.contains(event.target))
    for (const item of stockBar.querySelectorAll('.resource-counter[aria-expanded="true"]')) item.setAttribute('aria-expanded', 'false');
});
stockBar.addEventListener('keydown', event => {
  if (event.key === 'Escape')
    for (const item of stockBar.querySelectorAll('.resource-counter[aria-expanded="true"]')) item.setAttribute('aria-expanded', 'false');
});
const bottomPanel = document.querySelector('.bottom');
const actionDock = document.querySelector('.actions');
const commandDock = $('command-dock');
const commandCategories = [...$('command-categories').querySelectorAll('button')].map(button => ({
  button,
  panel: $(button.getAttribute('aria-controls'))
}));
let commandCategory;
for (const { button } of commandCategories) {
  button.onclick = () => {
    commandCategory = button.dataset.category;
    closeQuantityControls();
    hideCommandTooltip();
    updateCommandCategories();
  };
}
$('command-categories').addEventListener('keydown', event => {
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  const tabs = commandCategories.map(({ button }) => button).filter(button => !button.hidden);
  const current = tabs.indexOf(event.target);
  if (current < 0) return;
  event.preventDefault();
  const target = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) :
    tabs[(current + (event.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length];
  target.click();
  target.focus();
});
function updateCommandCategories() {
  const movement = $('category-patrol');
  const movementName = $('air-patrol').hidden ? 'Protección' : 'Patrullaje';
  if (movement.textContent !== movementName) movement.textContent = movementName;
  for (const { button, panel } of commandCategories) {
    button.hidden = !Array.from(panel.children).some(group => !group.hidden);
  }
  const active = commandCategories.find(({ button }) => !button.hidden && button.dataset.category === commandCategory)
    ?? commandCategories.find(({ button }) => !button.hidden);
  commandCategory = active?.button.dataset.category;
  for (const entry of commandCategories) {
    const selected = entry === active;
    entry.panel.hidden = !selected;
    entry.button.tabIndex = selected ? 0 : -1;
    if (entry.button.getAttribute('aria-selected') !== String(selected))
      entry.button.setAttribute('aria-selected', String(selected));
  }
}
const commandTooltip = $('command-tooltip');
const inspectOrders = $('inspect-orders');
inspectOrders.dataset.commandDetail = 'Toca un icono para ver su orden y costo. Toca ⓘ otra vez para ejecutar órdenes.';
const commandHints = {
  'monitor-hall': 'Elige un punto o edificio. E Corp admite cinco drones en sus puestos de protección. La unidad mantiene el puesto y dispara si tiene armamento. Pulsa de nuevo para cancelar.',
  'recover-ship': 'Reúne carga del impacto. Las arañas llevan la chatarra al laboratorio y el resto al sitio de entrega correspondiente.',
  'open-site-lab': 'Abre Tecnología para investigar torretas, misiles y mejoras de combate.',
  'rick-heal': 'Botella de salud de Rick.',
  'rick-repair': 'Envía a los Ricks seleccionados y libres a reparar la torre E.',
  'rick-drone': 'Vuela a la posición indicada por Rick.',
  'release-router': 'Saca el router protegido en la torre E.',
  'air-patrol': 'Elige un edificio o punto. En la torre E se patrulla el anillo de fuego. Una patrulla circular acepta nuevas órdenes sin cancelar primero.',
  'air-garrison': 'Guarda cinco drones por instalación crítica o veinticinco en la torre E. El router se protege en la torre E.',
  'release-drone': 'Asigna un dron guarecido a una plaza libre de defensa del edificio.',
  'rick-emp': 'Aturde mechas a 24 unidades de Rick durante 7 segundos. Recarga en 16 segundos.',
  'release-relay': 'Saca el switch que monitorea desde esta instalación.',
  tower: 'Selecciona una araña, activa la vista previa y confirma sobre terreno libre.',
  workshop: 'Activa la vista previa y confirma sobre terreno libre.'
};
const commandCosts = { 'launch-drone': deployCosts.drone, 'rick-drone': deployCosts.drone,
  'rick-spiders': deployCosts.spider, ...constructionCosts };
const commandResourceNames = { ...labResourceNames, parts: 'piezas', rareEarth: 'tierras raras' };
const commandCost = cost => Object.entries(cost).map(([key, amount]) =>
  amount + ' ' + (key === 'parts' && amount === 1 ? 'pieza' : commandResourceNames[key])).join(' · ');
let tooltipButton;
function setCommandHint(button, detail) {
  if (button.getAttribute('aria-description') === detail) return;
  button.dataset.commandDetail = detail;
  button.setAttribute('aria-description', detail);
  button.parentElement.setAttribute('aria-description', detail);
  if (tooltipButton === button) showCommandTooltip(button);
}
const commandSlots = [...commandDock.querySelectorAll('.action-button')].map(button => {
  const slot = document.createElement('span');
  slot.className = 'command-slot';
  slot.setAttribute('role', 'group');
  slot.setAttribute('aria-label', button.getAttribute('aria-label'));
  button.before(slot);
  slot.append(button);
  const cost = commandCosts[button.id];
  if (deployButtons[button.id]) {
    slot.classList.add('quantity-slot');
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'quantity-badge';
    badge.textContent = '1';
    badge.setAttribute('aria-label', 'Ajustar cantidad: ' + button.getAttribute('aria-label'));
    badge.setAttribute('aria-expanded', 'false');
    const controls = document.createElement('span');
    controls.className = 'quantity-controls';
    controls.id = button.id + '-quantity';
    badge.setAttribute('aria-controls', controls.id);
    for (const [step, text, label] of [[-1, '−', 'Reducir cantidad'], [1, '+', 'Aumentar cantidad']]) {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = text;
      control.setAttribute('aria-label', label);
      control.onclick = () => adjustDeployCount(button, step);
      controls.append(control);
    }
    badge.onclick = () => {
      const wasOpen = slot.classList.contains('quantity-open');
      closeQuantityControls();
      if (wasOpen) return;
      slot.classList.add('quantity-open');
      badge.setAttribute('aria-expanded', 'true');
      showCommandTooltip(button);
    };
    slot.append(badge, controls);
  }
  setCommandHint(button, [commandHints[button.id], cost && commandCost(cost), button.dataset.commandDetail].filter(Boolean).join(' '));
  return slot;
});
function affordableDeployCount(kind, slotsLeft = currentDifficulty.troopLimit - troopCount()) {
  const resourceLimits = Object.entries(deployCosts[kind]).map(([resource, amount]) => Math.floor(stock[resource] / amount));
  return Math.max(0, Math.min(20, slotsLeft, ...resourceLimits));
}
function refreshCommandSlots() {
  const slotsLeft = Math.max(0, currentDifficulty.troopLimit - troopCount());
  const limits = {
    drone: affordableDeployCount('drone', slotsLeft),
    spider: affordableDeployCount('spider', slotsLeft)
  };
  for (const [kind, limit] of Object.entries(limits)) {
    deployCounts[kind] = Math.max(1, Math.min(deployCounts[kind], limit));
  }
  for (const slot of commandSlots) {
    const button = slot.firstElementChild;
    const kind = deployButtons[button.id];
    if (kind) {
      const limit = limits[kind];
      const count = Math.min(deployCounts[kind], limit);
      const badge = slot.querySelector('.quantity-badge');
      if (badge.textContent !== String(count)) badge.textContent = count;
      const [decrease, increase] = slot.querySelectorAll('.quantity-controls button');
      decrease.disabled = count <= 1;
      increase.disabled = count >= limit;
      if (!button.hidden) setCommandHint(button, [commandHints[button.id],
        count ? count + ' × · ' + commandCost(batchCost(kind, count)) : 'Costo unitario · ' + commandCost(deployCosts[kind]),
        'Máximo disponible: ' + limit + '.'].filter(Boolean).join(' '));
    }
    const tabIndex = button.disabled ? 0 : -1;
    if (slot.tabIndex !== tabIndex) slot.tabIndex = tabIndex;
  }
}
function hideCommandTooltip() {
  commandTooltip.hidden = true;
  tooltipButton = null;
}
function closeQuantityControls() {
  const slot = commandDock.querySelector('.quantity-open');
  if (!slot) return;
  slot.classList.remove('quantity-open');
  slot.querySelector('.quantity-badge').setAttribute('aria-expanded', 'false');
}
function showCommandTooltip(button) {
  tooltipButton = button;
  commandTooltip.firstElementChild.textContent = button.dataset.tooltip ?? button.getAttribute('aria-label');
  commandTooltip.lastElementChild.textContent = button.dataset.commandDetail ?? '';
  commandTooltip.hidden = false;
  const rect = button.getBoundingClientRect();
  const controls = button.parentElement.querySelector('.quantity-controls');
  if (controls) {
    const left = Math.max(6, Math.min(innerWidth - controls.offsetWidth - 6, rect.left));
    controls.style.left = (left - rect.left) + 'px';
  }
  const top = controls?.offsetHeight ? controls.getBoundingClientRect().top : rect.top;
  commandTooltip.style.left = Math.max(8, Math.min(innerWidth - commandTooltip.offsetWidth - 8, rect.left)) + 'px';
  commandTooltip.style.top = (button.dataset.tooltip
    ? rect.bottom + 6 : Math.max(8, top - commandTooltip.offsetHeight - 6)) + 'px';
}
for (const button of unitShortcuts.querySelectorAll('[data-tooltip]')) {
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showCommandTooltip(button);
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) showCommandTooltip(button);
  });
  button.addEventListener('pointerleave', () => {
    if (!button.matches(':focus-visible')) hideCommandTooltip();
  });
  button.addEventListener('blur', hideCommandTooltip);
}
const commandAt = event => event.target.closest('.command-slot')?.firstElementChild;
function adjustDeployCount(button, step) {
  const kind = deployButtons[button?.id];
  if (!kind || !step) return false;
  const limit = Math.max(1, affordableDeployCount(kind));
  deployCounts[kind] = T.MathUtils.clamp(deployCounts[kind] + step, 1, limit);
  refreshCommandSlots();
  showCommandTooltip(button);
  return true;
}
commandDock.addEventListener('wheel', event => {
  if (adjustDeployCount(commandAt(event), -Math.sign(event.deltaY))) event.preventDefault();
}, { passive: false });
commandDock.addEventListener('pointerover', event => {
  const button = commandAt(event);
  if (button && event.pointerType === 'mouse') showCommandTooltip(button);
});
commandDock.addEventListener('pointerout', event => {
  if (tooltipButton && event.pointerType === 'mouse' && !tooltipButton.parentElement.contains(event.relatedTarget)) hideCommandTooltip();
});
commandDock.addEventListener('focusin', event => {
  const button = commandAt(event);
  if (button && event.target.matches(':focus-visible')) showCommandTooltip(button);
});
commandDock.addEventListener('focusout', hideCommandTooltip);
commandDock.addEventListener('toggle', () => {
  if (commandDock.open) return;
  closeQuantityControls();
  hideCommandTooltip();
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.quantity-open')) closeQuantityControls();
});
inspectOrders.onclick = () => {
  const inspecting = inspectOrders.getAttribute('aria-pressed') === 'true';
  inspectOrders.setAttribute('aria-pressed', String(!inspecting));
  if (inspecting) hideCommandTooltip();
  else showCommandTooltip(inspectOrders);
};
commandDock.addEventListener('pointerdown', event => {
  const button = commandAt(event);
  if (button && inspectOrders.getAttribute('aria-pressed') === 'true') showCommandTooltip(button);
}, true);
commandDock.addEventListener('click', event => {
  const button = commandAt(event);
  if (!button || event.target.closest('.quantity-badge, .quantity-controls') || inspectOrders.getAttribute('aria-pressed') !== 'true') return;
  event.preventDefault();
  event.stopPropagation();
  showCommandTooltip(button);
}, true);
commandDock.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeQuantityControls();
    hideCommandTooltip();
  }
  if (['ArrowUp', 'ArrowDown'].includes(event.key) &&
      adjustDeployCount(commandAt(event), event.key === 'ArrowUp' ? 1 : -1)) event.preventDefault();
});
if (matchMedia('(max-width: 800px), (pointer: coarse) and (max-height: 480px)').matches) commandDock.open = false;
const hudResize = new ResizeObserver(() => {
  const style = document.body.style;
  const top = topPanel.getBoundingClientRect().bottom;
  const bottom = innerHeight - bottomPanel.getBoundingClientRect().top;
  style.setProperty('--hud-top', top + 'px');
  style.setProperty('--hud-bottom', bottom + 'px');
  hudCameraShift = innerWidth <= 800 ? (top - bottom) / innerHeight : 0;
});
hudResize.observe(topPanel);
hudResize.observe(bottomPanel);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  if (gaia) updatePreview();
}
addEventListener('resize', resize);
resize();
export function captureStageCheckpoint(stage) {
  const roster = objects.filter(unit => !unit.dead && !isHostile(unit));
  const ids = new Map(roster.map((unit, index) => [unit, index]));
  return {
    version: 1, stage, difficulty: 'advanced', time, waves, siegeWaves, grantedBudget: startingBudget,
    stock: { ...stock }, researchPoints, researchChips, processedWrecks, orbitalLevel, turretResearchDone,
    missileResearchDone, empCoreRecovered, empWeaponUnlocked, towerCommissioned,
    towerFusion: { ...towerFusion },
    researched: [...researched], unlockedDefenses: [...unlockedDefenses], combatLevels: { ...combatLevels },
    bonusDamage: { ...bonusDamage }, maxHealth: { ...maxHealth },
    deployment: {
      drones: [
        ...(droneFactory.launchPending ? [{ count: 1, destination: droneFactory.launchDestination }] : []),
        ...factoryQueue
      ].map(({ count, destination }) => ({ count, destination: destination?.toArray() }))
    },
    roster: roster.map(unit => ({
      kind: unit.kind, position: pos(unit).toArray(), hp: unit.hp, amount: unit.amount,
      restartUntil: unit.restartUntil, heading: unit.heading, hadCommandSwitch: unit.hadCommandSwitch,
      deployQueue: unit.kind === 'hero' ? pendingRickDeployments(unit) : undefined,
      bottleReady: unit.bottleReady, empReadyAt: unit.empReadyAt,
      parts: unit.parts, ship: unit.ship, wreckCargo: unit.wreckCargo, scrap: unit.scrap, empCore: unit.empCore,
      refund: unit.refund, cargo: unit.cargo, hauling: unit.hauling, gatherKind: unit.gatherKind,
      pinnedRelay: unit.pinnedRelay, destination: unit.destination?.toArray(),
      stationedAt: ids.get(unit.stationedAt), garrisonTarget: ids.get(unit.garrisonTarget),
      commandRelay: ids.get(unit.commandRelay), stationCommandSite: ids.get(unit.stationCommandSite),
      contingencySite: ids.get(unit.contingencySite), target: ids.get(unit.target),
      monitor: unit.monitor ? { ...unit.monitor, structure: ids.get(unit.monitor.structure) } : null,
      guard: unit.guard?.toArray(),
      airPatrol: unit.airPatrol ? { ...unit.airPatrol, point: unit.airPatrol.point.toArray() } : null
    }))
  };
}
export function restoreStageCheckpoint(state) {
  if (state?.version !== 1 || !Number.isInteger(state.stage) || state.stage < 1 || state.stage > 7 ||
      !Array.isArray(state.roster)) return false;

  const vector = value => Array.isArray(value) ? new T.Vector3().fromArray(value) : null;
  time = state.time;
  waves = state.waves;
  siegeWaves = state.siegeWaves;
  armamentPhase = state.stage >= 2;
  armamentSeen = state.stage > 2;
  recoveryPhase = state.stage >= 3;
  recoveryStage = Math.max(3, state.stage);
  mechaAssault = state.stage >= 4 ? 3 : 0;
  nextWave = time + (state.stage === 2 ? 30 : state.stage === 5 ? 7 : state.stage === 7 ? 18 : 22);
  nextMechaAssault = state.stage === 3 ? time + 7 : state.stage === 7 ? time + 6 : Infinity;
  const migrationBonus = Math.max(0, startingBudget - (state.grantedBudget ?? 5000));
  for (const key of Object.keys(stock)) stock[key] = state.stock[key] + migrationBonus;
  researchPoints = state.researchPoints;
  researchChips = state.researchChips;
  processedWrecks = state.processedWrecks;
  orbitalLevel = state.orbitalLevel;
  turretResearchDone = state.turretResearchDone;
  missileResearchDone = state.missileResearchDone;
  empCoreRecovered = state.empCoreRecovered;
  empWeaponUnlocked = state.empWeaponUnlocked;
  towerCommissioned = state.towerCommissioned;
  Object.assign(towerFusion, state.towerFusion);
  Object.assign(bonusDamage, state.bonusDamage);
  Object.assign(combatLevels, state.combatLevels);
  Object.assign(maxHealth, state.maxHealth);
  for (const value of state.researched) researched.add(value);
  for (const value of state.unlockedDefenses) unlockedDefenses.add(value);

  for (const unit of objects.filter(isResource)) remove(unit);
  let originalRestored = false;
  const roster = state.roster.map(({ kind, position, ship }) => {
    if (kind === 'hero') {
      if (originalRestored) return add(kind, position[0], position[2]);
      originalRestored = true;
      return rick;
    }
    if (siteByKind.has(kind)) return siteByKind.get(kind);
    if (!isRobot({ kind }) && !resourceSprites.has(kind) && !Object.hasOwn(constructionCosts, kind)) return null;
    return add(kind, position[0], position[2], kind === 'salvage' && ship ? dropshipWreckModel() : undefined);
  });
  for (const [index, unit] of roster.entries()) {
    if (!unit) continue;
    const entry = state.roster[index];
    pos(unit).fromArray(entry.position);
    for (const key of ['hp', 'amount', 'restartUntil', 'heading', 'hadCommandSwitch', 'parts', 'ship',
      'wreckCargo', 'scrap', 'empCore', 'refund', 'cargo', 'hauling', 'gatherKind', 'pinnedRelay']) unit[key] = entry[key];
    for (const key of ['stationedAt', 'garrisonTarget', 'commandRelay', 'stationCommandSite', 'contingencySite', 'target'])
      unit[key] = roster[entry[key]] ?? null;
    if (unit.kind === 'hero') {
      unit.deployQueue = entry.deployQueue ?? (unit === rick ? state.deployment.rick ?? [] : []);
      unit.bottleReady = entry.bottleReady ?? (unit === rick ? state.bottleReady : true);
      unit.empReadyAt = entry.empReadyAt;
    }
    unit.destination = vector(entry.destination);
    if (entry.monitor && roster[entry.monitor.structure]) {
      const structure = roster[entry.monitor.structure];
      unit.monitor = { ...entry.monitor, structure };
    }
    unit.guard = vector(entry.guard);
    if (entry.airPatrol && unit.kind !== 'spider') unit.airPatrol = { ...entry.airPatrol, point: vector(entry.airPatrol.point) };
    unit.view.visible = !unit.stationedAt;
  }
  factoryQueue.push(...state.deployment.drones.map(job => ({ count: job.count, destination: vector(job.destination) })));
  // Older checkpoints may contain a completed or prepaid allied mecha.
  const legacyMechas = state.roster.filter(unit => unit.kind === 'alliedMecha').length +
    Number(Number.isFinite(state.deployment.mecha));
  if (legacyMechas) {
    stock.alloy += 240 * legacyMechas;
    stock.chips += 150 * legacyMechas;
    stock.energy += 100 * legacyMechas;
    stock.parts += 12 * legacyMechas;
  }
  select(rick);
  show('Punto de control restaurado · Etapa ' + state.stage + '.');
  return true;
}

const barOffset = new T.Vector3();
let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = T.MathUtils.clamp((now - last) / 1000, 0, .05);
  last = now;
  if (!document.body.classList.contains('playing')) return;
  rotateCamera((Number(keys.has('e')) - Number(keys.has('q'))) * dt * 1.7);
  cameraMove.set(Number(keys.has('d')) - Number(keys.has('a')), 0, Number(keys.has('s')) - Number(keys.has('w')))
    .applyAxisAngle(verticalAxis, cameraYaw);
  center.addScaledVector(cameraMove, dt * 25);
  center.x = T.MathUtils.clamp(center.x, -44, 44);
  center.z = T.MathUtils.clamp(center.z, -44, 44);
  const aspect = innerWidth / innerHeight;
  Object.assign(camera, { left: -zoom * aspect, right: zoom * aspect, top: zoom * (1 + hudCameraShift), bottom: zoom * (hudCameraShift - 1) });
  cameraOffset.set(30, 56, 54).applyAxisAngle(verticalAxis, cameraYaw);
  camera.position.copy(center).add(cameraOffset);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (!paused && !gaia && !ended && !rickResume.open && !$('mission-difficulty-dialog').open && !$('audio-dialog').open) step(dt);
  updateRickCard();
  updateFieldOrders();
  updateMonitoringTutorial();
  updateBuildingCard();
  updateSelectionRanges();
  if (ended || time >= networkLossUntil) $('network-loss').hidden = true;
  if (ended || time >= networkGuideUntil) $('network-guide').hidden = true;
  if (ended || firstBreachAt !== undefined && time - firstBreachAt > 6) $('bug-alert').hidden = true;
  updateConstructionPreview();
  updateConstructionSignals();
  updateTelecomTower(hall);
  updateResearchSignal(now);
  updateCityAmbience();
  updateResourceSilhouette();
  ring.visible = !!selected && selected.kind !== 'hero' && !isProtected(selected);
  if (ring.visible) {
    ring.position.copy(pos(selected));
    ring.position.y = surfaceHeightAt(pos(selected).x, pos(selected).z) + .028;
    ring.scale.setScalar(selected.kind === 'hall' ? 8.4 : 1.25);
  }
  while (groupRings.length < selection.length - 1) {
    const marker = ring.clone();
    groupRings.push(marker);
    scene.add(marker);
  }
  for (const [i, marker] of groupRings.entries()) {
    const unit = selection[i + 1];
    marker.visible = !!unit && unit.kind !== 'hero' && !isProtected(unit);
    if (!marker.visible) continue;
    marker.position.copy(pos(unit));
    marker.position.y = surfaceHeightAt(pos(unit).x, pos(unit).z) + .028;
    marker.scale.setScalar(1.25);
  }
  for (const k of Object.keys(stock)) {
    const value = String(stock[k]);
    if ($(k).textContent !== value) $(k).textContent = value;
  }
  $('fragments').textContent = researchPoints;
  const researchProgress = 'Progreso del laboratorio: ' + researchChips + '/' + chipsPerResearchPoint + ' chips.';
  if ($('research-progress').textContent !== researchProgress) $('research-progress').textContent = researchProgress;
  if (lab.open) updateLab();
  updateResearchAnnouncement(now);
  const bossHud = $('mecha-status');
  const rebooting = objects.filter(systemsRestarting);
  bossHud.hidden = ended || !mechaBattle()  && !rebooting.length;
  if (rebooting.length && !ended) {
    const names = { drone: 'drones', spider: 'arañas', scorpion: 'escorpiones', repairBot: 'reparadoras' };
    const kinds = [...new Set(rebooting.map(unit => names[unit.kind]))].filter(Boolean);
    const seconds = Math.ceil(rebooting.reduce((latest, unit) => Math.max(latest, unit.restartUntil), time) - time);
    const text = 'Reiniciando sistemas de ' + kinds.join(', ') + ' · ' + seconds + ' s';
    if (bossHud.textContent !== text) bossHud.textContent = text;
  } else if (!bossHud.hidden) {
    const roster = [...enemyMechas];
    const shield = roster.reduce((total, boss) => total + boss.shield, 0);
    const hull = roster.reduce((total, boss) => total + boss.hp, 0);
    const [lead] = roster;
    const title = lead.octopus ? 'Pulpos araña · ' + octopusesRemaining + '/' + octopusSquadSize
      : recoveryStage === 5 ? 'Asedio · ' + roster.length + '/3 mechas' : lead.mechaName;
    const text = lead.transformAt !== undefined ? 'Metamorfosis · Coraza cerrada'
      : lead.deathAt !== undefined ? title + ' · Abatido'
      : title + ' · Escudo ' + shield + ' · Casco ' + hull +
        (time < (lead.stunnedUntil ?? 0) ? ' · Aturdido' : empFired ? ' · EMP descargado' : '');
    const exposed = roster.filter(boss => liveContact(boss) && boss.shield === 0);
    const tip = exposed.some(boss => !hullAcceptsShots(boss)) ? missileOnlyWarning :
      exposed.length ? 'Casco expuesto. Usa misiles o dispara con Rick.' : '';
    const report = text + (tip ? ' · ' + tip : '');
    if (bossHud.textContent !== report) bossHud.textContent = report;
  }
  $('console').disabled = ended || !objects.some(obj => obj.kind === 'hero');
  unitShortcuts.hidden = ended;
  const selectable = new Set();
  const available = new Map();
  for (const unit of objects) {
    const allowed = unit.kind === 'hero' ? !unit.dead && !isProtected(unit) : shortcutAvailable(unit);
    if (!allowed) continue;
    selectable.add(unit.kind);
    if (!hasDuty(unit) && !unit.refuge && !unit.serviceStop && !unit.deploying && !unit.construction &&
        !unit.hauling && !unit.gatherKind && !unit.recoveryOrder && !unit.repairRequest && !unit.target && !unit.destination)
      available.set(unit.kind, (available.get(unit.kind) ?? 0) + 1);
  }
  for (const button of [$('hero'), ...groupShortcuts]) {
    const kind = button.dataset.unit ?? 'hero';
    button.disabled = ended || gaia || !selectable.has(kind);
    const text = String(available.get(kind) ?? 0);
    const badge = button.querySelector('.unit-available-count');
    if (badge.textContent !== text) {
      badge.textContent = text;
      button.dataset.commandDetail = text + ' disponibles.' +
        (kind === 'hero' ? ' Doble clic para centrar la cámara.' : '');
      button.setAttribute('aria-description', button.dataset.commandDetail);
    }
  }
  $('hero').disabled ||= tutorialHeroLocked();
  $('gaia').disabled = ended;
  $('pause').disabled = ended;
  const builder = selectedBuilder();
  actionDock.hidden = !builder || ended || gaia;
  commandDock.hidden = ended;
  updateCommandCategories();
  refreshCommandSlots();
  if (tooltipButton && !tooltipButton.getClientRects().length) hideCommandTooltip();
  for (const kind of Object.keys(constructionCosts)) {
    $(kind).hidden = !builder || ended || gaia;
    $(kind).disabled = gaia || ended || !builder || !canConstruct(kind);
    if (specialtyDefenses[kind]) {
      $(kind).hidden ||= !armamentPhase;
      setCommandHint($(kind), (constructionUnlocked(kind) ? specialtyDefenses[kind].tip : 'Investiga ' + kinds[kind] + ' en Tecnología.') +
        ' ' + commandCost(constructionCosts[kind]));
    }
    if (kind === 'tower') setCommandHint($(kind), turretResearchDone
      ? 'Previsualiza sobre terreno libre. ' + commandCost(constructionCosts.tower)
      : 'Investiga Torreta automática en Tecnología. ' + commandCost(constructionCosts.tower));
    $(kind).setAttribute('aria-pressed', String(order?.kind === kind));
  }
  for (const obj of objects) {
    if (obj.kind === 'tower') updatePulseTower(obj);
    if (specialtyDefenses[obj.kind]) {
      const turret = obj.view.userData.turret;
      if (turret.material === specialtyTurretFrames[obj.kind]) turret.material = turret.material.clone();
      turret.material.color.setHex(obj.view.userData.powerLost ? 0x515666 : obj.hp < maxHealth[obj.kind] / 2 ? 0xc3a1a1 : 0xffffff);
    }
    const sprite = obj.view.userData.sprite;
    if (sprite) {
      sprite.position.y = 0;
      const direction = facingDirection(obj);
      if (obj.kind === 'spider' && obj.isRepairing) {
        sprite.material = spiderFrames[1][direction][1 + Math.floor(time * 10) % 3];
        sprite.center.y = 1 - spiderFootline[direction][0] / 96;
      } else if (obj.kind === 'spider') {
        const hitFrame = Math.floor((time - (obj.hitAt ?? -1)) / actionFrameTime);
        const walkFrame = obj.isMoving ? Math.floor(obj.gaitFrame ?? 0) : 0;
        sprite.material = hitFrame < 6 ? spiderFrames[2][direction][hitFrame] :
          spiderFrames[0][direction][walkFrame];
        sprite.center.y = 1 - spiderFootline[direction][walkFrame] / 96;
      } else if (isAircraft(obj)) {
        sprite.position.y = aircraftHeight(obj);
        if (obj.kind === 'drone') sprite.material = supportFrames[0][direction][obj.launchHoverUntil > time ? 0 : Math.floor(time / .10) % 6];
        else applyPose(sprite, aircraftPoses[obj.kind][direction]);
      } else if (obj.mecha) {
        const { size, feet } = obj.mecha;
        const stride = Math.floor((obj.stride ?? 0) * .55);
        if (obj.finalBoss) {
          const transforming = obj.transformAt !== undefined;
          const age = time - (obj.transformAt ?? obj.deathAt ?? time);
          const state = transforming || obj.deathAt !== undefined ? 3
            : time - (obj.hitAt ?? -1) < .22 ? 2
            : (obj.swingAt !== undefined && time - obj.swingAt >= .16) || time < (obj.missilePoseUntil ?? 0) ? 1 : 0;
          const cocoon = transforming && age >= .55;
          const charge = obj.charge;
          const chargeFrame = charge?.impactAt !== undefined ? 3 : charge && time - charge.started < .45 ? 0
            : 1 + Math.floor((obj.stride ?? 0) * .13) % 2;
          const pose = cocoon ? cocoonPose : charge ? chargePoses[direction][chargeFrame] : bossPoses[obj.form][direction][state];
          sprite.material = pose.material;
          const gait = state === 0 && obj.isMoving ? Math.sin((obj.stride ?? 0) * .6) : 0;
          const emerging = T.MathUtils.smoothstep(time - (obj.emergedAt ?? -2), 0, .55);
          const retract = transforming && !cocoon ? 1 - .34 * (age / .55) : 1;
          const opening = T.MathUtils.smoothstep(age, 2.3, 2.8);
          const pulse = cocoon ? 1 + (.035 + opening * .08) * Math.sin(age * 12) : 1;
          const height = cocoon ? .57 + opening * .09 : (.72 + .28 * emerging) * retract * (1 + .025 * gait);
          sprite.center.set(.5 + .014 * gait, pose.foot);
          sprite.scale.set(size * pulse * retract, size * height * pulse, 1);
        } else {
          const frame = obj.swingAt !== undefined ? 3 + Math.min(2, Math.floor((time - obj.swingAt) / .27))
            : obj.isMoving ? mechaStepSequence[stride % mechaStepSequence.length] : 1;
          sprite.material = obj.mechaFrames[frame];
          sprite.center.set(.5, feet[frame]);
        }
        if (!obj.finalBoss) sprite.scale.set(size, size, 1);
        updateDropPose(obj, sprite);
        obj.shell.position.copy(sprite.position);
        obj.shell.position.y += 3.2 * size / 11;
      } else if (obj.kind === 'enemy') {
        updateEnemySprite(obj, sprite, direction);
      } else if (crawlerDesigns[obj.kind]) {
        const design = crawlerDesigns[obj.kind];
        if (obj.isMoving && (direction === 1 || direction === 7)) {
          const gaits = direction === 1 ? crawlerGaits : crawlerGaitsLeft;
          applyPose(sprite, gaits[design.gaitStart + Math.floor((obj.stride ?? 0) * .9) % 4]);
        } else {
          applyPose(sprite, design.poses[direction]);
          if (obj.isMoving) gaitPose(sprite, (obj.stride ?? 0) * .25);
        }
      } else sprite.material = tacticalMaterial(obj, direction);
      if (obj.kind === 'hero') {
        sprite.center.y = sprite.material.userData.footAnchor ?? standingSpriteAnchor;
      }
      const x = pos(obj).x + sprite.position.x;
      const z = pos(obj).z + sprite.position.z;
      sprite.position.y += surfaceHeightAt(x, z);
      obj.shadow.visible = !isProtected(obj);
      if (obj.shadow.visible) placeContactShadow(obj.shadow, pos(obj), sprite.position, obj.heading);
    }
    if (!obj.bar) continue;
    const ratio = Math.max(0, obj.hp / (obj.mecha?.hp ?? obj.maxHp ?? obj.blueprint?.hp ?? maxHealth[obj.kind]));
    obj.fill.material = systemsRestarting(obj) ? offlineHealthFill : selection.includes(obj) ? selectedHealthFill : healthFill;
    obj.bar.visible = !obj.drop && !bossUnavailable(obj) && !isProtected(obj) && (systemsRestarting(obj) || ratio < 1 || selection.includes(obj));
    obj.bar.position.copy(pos(obj));
    if (sprite) {
      const { x, y } = healthBarAnchors[obj.kind];
      const size = obj.kind === 'hero' ? rickSpriteSize : sprite.scale.y;
      barOffset.set(x * size / 64, y * size / 64, 0);
      obj.bar.position.add(barOffset.applyQuaternion(camera.quaternion));
      obj.bar.position.add(sprite.position);
    } else if (obj.kind === 'hall') {
      obj.bar.position.add(barOffset.set(0, telecomHeight + .45, .08).applyQuaternion(camera.quaternion));
      obj.bar.position.y += telecomPlinthHeight;
    } else if (obj.view.userData.serviceSprite) {
      obj.bar.position.add(barOffset.set(0, obj.view.userData.serviceSprite.scale.y * .88, .08).applyQuaternion(camera.quaternion));
    } else {
      obj.bar.position.y = 5.9;
    }
    obj.bar.quaternion.copy(camera.quaternion);
    obj.fill.scale.set(1.5 * ratio, .12, 1);
    obj.fill.position.x = -.75 + .75 * ratio;
  }
  dropshipShadow.visible = dropship.visible;
  if (dropshipShadow.visible) placeContactShadow(dropshipShadow, sceneOrigin, dropship.position);
  repositionUnitsBehindTower(now);
  renderer.render(scene, camera);
  if (gaia && previewModel) {
    previewModel.rotation.y += dt * .7;
    previewRenderer.render(previewScene, previewCamera);
  }
});
