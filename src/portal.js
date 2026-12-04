import { bindWorkshop, getCreation } from './workshop.js';
import { enemyTrial } from './workshop-specs.js';
import { testerLimits, testerSettings } from './tester-settings.js';
import { emitEffect } from './sound-effects.js';
import './style.css';
import { setAudioTesterMode, setMusic } from './audio.js';
import { enhanceGamePicker } from './game-picker.js';

const $ = selector => document.querySelector(selector);
const compactHud = matchMedia('(max-width: 980px)');
const fieldTools = $('#field-tools');
const fieldHelp = $('#help');
const fieldMenu = fieldHelp.closest('details');
function layoutFieldTools() {
  if (compactHud.matches) fieldHelp.prepend(fieldTools);
  else $('.top .tools').append(fieldTools);
}
compactHud.addEventListener('change', layoutFieldTools);
layoutFieldTools();
fieldTools.addEventListener('click', event => {
  if (compactHud.matches && event.target.closest('button')) fieldMenu.open = false;
});
let launch;
let testerEntry = 0;
let testerConfig;
let workshopEntry;
let workshopLevel;
const practiceMode = () => testerEntry > 0;
let missionStarted = false;
enhanceGamePicker($('#object'));
const difficultyDialog = $('#mission-difficulty-dialog');
const stages = {
  1: ['Tutorial de monitoreo', 'Sigue las instrucciones del investigador para desplegar una red de defensa y resistir diez oleadas con un presupuesto limitado.'],
  2: ['Armamento', 'Abre Tecnología y procesa restos enemigos para desbloquear defensas. Usa arañas para construir torretas o integra unidades en la torre E para instalar silos. Derriba una nave durante su retirada.'],
  3: ['Los tres mechas', 'Derrota a los mechas amarillo, naranja y rojo en orden. Puedes recoger los restos para obtener investigación y recursos.'],
  4: ['Redundancia', 'Guarece dos routers en la torre E y dos switches en cada instalación crítica. La torre admite cinco routers y las demás instalaciones admiten tres switches.'],
  5: ['Asedio', 'Resiste diez oleadas de bugs y elimina a los tres mechas que desembarcan juntos.'],
  6: ['Restaurar monitoreo', 'Las guarniciones arrancan vacías. Fusiona dos switches para crear un router y guárdalo en la torre E y guarece un switch conectado en cada instalación crítica antes de que se agote el tiempo.'],
  7: ['Jefe final', 'Derrota a tres mechas pulpo araña para que llegue la larva centinela. Dispara con Rick para atraer al jefe durante cinco segundos y proteger la torre E. Tras la metamorfosis, el escarabajo embiste las misileras que lo alcanzan.']
};
const testerDialog = $('#tester-dialog');
const testerStage = $('#tester-stage');
const testerForm = $('#tester-form');
for (const [stage, [title]] of Object.entries(stages))
  testerStage.add(new Option(stage + ' · ' + title, stage));
const testerControl = enhanceGamePicker(testerStage);
const testerFields = Object.keys(testerLimits);
for (const [name, [min, max]] of Object.entries(testerLimits)) {
  const input = testerForm.elements.namedItem(name);
  input.min = min;
  input.max = max;
  input.step = 1;
}
function setTesterFields(values) {
  for (const name of testerFields) testerForm.elements.namedItem(name).value = values[name];
}
setTesterFields(testerSettings(1));
testerStage.addEventListener('change', () => {
  const { router, relay } = testerSettings(Number(testerStage.value));
  testerForm.elements.namedItem('router').value = router;
  testerForm.elements.namedItem('relay').value = relay;
});
function openTester() {
  if (testerEntry && !testerDialog.dataset.restored) {
    testerStage.value = String(pendingStage);
    setTesterFields(testerConfig);
    testerDialog.dataset.restored = 'true';
  }
  testerControl.close();
  testerControl.refresh();
  testerDialog.showModal();
}
$('#cancel-tester').onclick = () => testerDialog.close();
testerForm.onsubmit = event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(testerForm));
  openMissionEntry('tester', Number(testerStage.value), values);
};
bindWorkshop({
  test: openTester,
  play: id => openMissionEntry('workshop', 1, undefined, id),
  music: () => {
    setAudioTesterMode(true);
    const dialog = $('#audio-dialog');
    const back = $('#audio-dialog-close');
    back.textContent = 'Volver';
    dialog.addEventListener('close', () => {
      setAudioTesterMode(false);
      back.textContent = 'Cerrar';
    }, { once: true });
    dialog.showModal();
  }
});
const campaignKey = 'cyberops-campaign-v1';
let campaignCheckpoint;
try {
  const savedCampaign = JSON.parse(localStorage.getItem(campaignKey));
  if (savedCampaign?.version === 1 && Object.hasOwn(stages, savedCampaign.stage)) campaignCheckpoint = savedCampaign;
} catch {}
function updateCheckpointControls() {
  const status = $('#saved-stage');
  const reset = $('#reset-campaign');
  status.hidden = reset.hidden = !campaignCheckpoint;
  if (!campaignCheckpoint) return;
  status.textContent = campaignCheckpoint.completed
    ? 'Campaña completada. Puedes repetir la etapa final.'
    : 'Etapa guardada: ' + stages[campaignCheckpoint.stage][0] + '.';
  $('#play').textContent = 'Continuar campaña';
}
function writeCheckpoint(checkpoint) {
  campaignCheckpoint = checkpoint;
  try {
    localStorage.setItem(campaignKey, JSON.stringify(checkpoint));
    updateCheckpointControls();
  } catch {
    updateCheckpointControls();
    const status = $('#saved-stage');
    status.textContent = 'El navegador no permitió guardar el punto de control.';
  }
}
function saveStage(mission, stage) {
  if (!practiceMode()) writeCheckpoint(mission.captureStageCheckpoint(stage));
}
const resetDialog = $('#reset-campaign-dialog');
const resetError = $('#reset-campaign-error');
$('#reset-campaign').onclick = () => {
  resetError.hidden = true;
  resetDialog.showModal();
};
$('#cancel-reset-campaign').onclick = () => resetDialog.close();
$('#reset-campaign-form').onsubmit = event => {
  event.preventDefault();
  try { localStorage.removeItem(campaignKey); } catch {
    resetError.textContent = 'El navegador no permitió borrar el progreso.';
    resetError.hidden = false;
    return;
  }
  campaignCheckpoint = null;
  location.reload();
};
updateCheckpointControls();
let pendingStage = 1;
function askDifficulty(stage) {
  pendingStage = stage;
  const [name, objective] = workshopLevel ? [workshopLevel.name, workshopLevel.description] : stages[stage];
  difficultyDialog.dataset.stage = String(stage);
  $('#stage-number').textContent = workshopLevel ? 'Nivel vibecodeado' : 'Etapa ' + stage + ' de ' + Object.keys(stages).length;
  $('#difficulty-title').textContent = name;
  $('#stage-objective').textContent = objective;
  if (!difficultyDialog.open) difficultyDialog.showModal();
}
window.addEventListener('cyberops:stage', event => {
  const stage = event.detail;
  askDifficulty(stage);
  launch?.then(mission => saveStage(mission, stage));
});
window.addEventListener('cyberops:victory', () => {
  if (!practiceMode() && campaignCheckpoint) writeCheckpoint({ ...campaignCheckpoint, completed: true });
});
difficultyDialog.oncancel = event => {
  if (pendingStage !== 1 && !testerEntry) event.preventDefault();
  else {
    event.preventDefault();
    difficultyDialog.close();
    returnToMenu();
  }
};
$('#mission-difficulty-form').onsubmit = async event => {
  event.preventDefault();
  const start = $('#start-stage');
  if (start.disabled) return;
  start.disabled = true;
  try {
    const mission = await launch;
    const firstHire = !missionStarted;
    if (firstHire && !await mission.reviewInitialRickHire()) return;
    if (firstHire && pendingStage === 1 && !practiceMode()) mission.beginMonitoringTutorial();
    missionStarted = true;
    const stage = pendingStage;
    setMusic('battle', stage);
    mission.resetPerimeterAlert();
    emitEffect('stage');
    saveStage(mission, stage);
    difficultyDialog.close();
    mission.announceSecurityBriefing($('#difficulty-title').textContent, $('#stage-objective').textContent, firstHire);
    setAudioTesterMode(testerEntry > 0);
  } finally {
    start.disabled = false;
  }
};
function openMissionEntry(mode, stage = 0, options = testerConfig, creation) {
  const url = new URL(location.href);
  url.searchParams.set('mission', mode);
  if (creation) url.searchParams.set('creation', creation);
  else url.searchParams.delete('creation');
  url.searchParams.delete('difficulty');
  if (mode === 'tester') {
    url.searchParams.set('stage', String(stage));
    for (const [name, value] of Object.entries(testerSettings(stage, options))) url.searchParams.set(name, value);
  } else {
    url.searchParams.delete('stage');
    for (const name of testerFields) url.searchParams.delete(name);
  }
  location.replace(url);
}
async function play() {
  const trigger = $(testerEntry ? '#play-tester' : '#play');
  trigger.disabled = true;
  trigger.textContent = 'Cargando distrito…';
  try {
    const existingGame = !!launch;
    const mission = await (launch ??= import('./main.js'));
    let stage = testerEntry || 1;
    if (!existingGame && workshopLevel) mission.enableWorkshopLevel(workshopLevel);
    else if (!existingGame && testerEntry) mission.enableStageTester(testerEntry, testerConfig);
    if (!existingGame && !practiceMode() && campaignCheckpoint && mission.restoreStageCheckpoint(campaignCheckpoint)) {
      stage = campaignCheckpoint.stage;
    }
    document.body.classList.add('playing');
    setAudioTesterMode(existingGame && missionStarted && testerEntry > 0);
    setMusic('battle', existingGame ? pendingStage : stage);
    if (!existingGame || !missionStarted) askDifficulty(stage);
  } catch {
    launch = null;
    trigger.textContent = 'Reintentar sector 3D';
    trigger.disabled = false;
  }
}
$('#play').onclick = () => practiceMode() ? openMissionEntry('1') : play();
function returnToMenu() {
  document.body.classList.remove('playing');
  setAudioTesterMode(false);
  setMusic('menu');
  const trigger = $(testerEntry ? '#play-tester' : '#play');
  trigger.disabled = false;
  trigger.textContent = testerEntry ? 'Modo desarrollador'
    : (missionStarted || campaignCheckpoint) ? 'Continuar campaña' : 'Jugar campaña';
  trigger.focus();
}
$('#portal-return').onclick = returnToMenu;
$('#restart-mission').textContent = 'Reintentar etapa';
$('#restart-mission').onclick = () => workshopEntry ? openMissionEntry('workshop', 1, undefined, workshopEntry.id)
  : openMissionEntry(testerEntry ? 'tester' : '1', pendingStage);
$('#victory-menu').onclick = $('#leave-mission').onclick = () => location.reload();
const entry = new URL(location.href);
const missionEntry = entry.searchParams.get('mission');
workshopEntry = missionEntry === 'workshop' ? getCreation(entry.searchParams.get('creation')) : null;
if (workshopEntry) workshopLevel = workshopEntry.kind === 'enemy' ? enemyTrial(workshopEntry.spec) : workshopEntry.spec;
const requestedTesterStage = Number(entry.searchParams.get('stage'));
if (missionEntry === '1' || workshopEntry ||
    missionEntry === 'tester' && Object.hasOwn(stages, requestedTesterStage)) {
  testerEntry = workshopEntry ? 1 : missionEntry === 'tester' ? requestedTesterStage : 0;
  if (testerEntry) testerConfig = testerSettings(testerEntry, Object.fromEntries(entry.searchParams));
  for (const name of testerFields) entry.searchParams.delete(name);
  entry.searchParams.delete('creation');
  entry.searchParams.delete('mission');
  entry.searchParams.delete('difficulty');
  entry.searchParams.delete('stage');
  history.replaceState(history.state, '', entry);
  play();
}
