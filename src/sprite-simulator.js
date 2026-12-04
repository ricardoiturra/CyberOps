import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { enhanceGamePicker } from './game-picker.js';
import { builtinSprites, directionNames } from './sprite-simulator-assets.js';

const $ = id => document.getElementById(id);
const dialog = $('sprite-simulator');
const canvas = $('sim-canvas');
const ctx = canvas.getContext('2d');
const gallery = $('sim-gallery');
const galleryToggle = $('sim-actions-show');
const galleryList = $('sim-gallery-list');
const unitInput = $('sim-unit');
const actionInput = $('sim-action');
const directionInput = $('sim-direction');
const images = new Map();
const exhibit = { x: 480, y: 179 };
const start = { x: 175, y: 218 };
const player = { ...start };
const camera = { x: 0, y: 0 };
let selected = true;
let pan;
let results = [];
let animation = 0;
let previousTime;
let actionTime = 0;
let renderAction;
let target;
let inside = false;
let galleryVersion = 0;

function loadSheet(action) {
  if (!images.has(action.url)) {
    const image = new Image();
    image.src = action.url;
    images.set(action.url, image);
  }
  return images.get(action.url);
}

function validateSheet(unit, action) {
  const image = loadSheet(action);
  if (!image.complete || !image.naturalWidth) return false;
  const [w, h] = unit.cell;
  const width = (Math.max(...action.columns) + 1) * w;
  const height = (Math.max(...action.rows) + 1) * h;
  return image.naturalWidth >= width && image.naturalHeight >= height;
}
const getUnit = () => builtinSprites[Number(unitInput.value)] ?? builtinSprites[0];
const getDirection = () => Number(directionInput.value);
function cellRect(unit, action, frame, direction) {
  const [w, h] = unit.cell;
  return [action.columns[frame] * w, (action.rows[direction] ?? action.rows[0]) * h, w, h];
}
function animationFrame(action, time) {
  const duration = action.frameMs.reduce((total, delay) => total + delay, 0);
  let progress = action.loop ? time % duration : Math.min(time, duration - .001);
  return action.frameMs.findIndex(delay => (progress -= delay) < 0);
}

function renderFloor() {
  ctx.fillStyle = '#121318';
  ctx.fillRect(-192, -48, 1024, 480);
  ctx.strokeStyle = '#2e3441';
  ctx.lineWidth = 1;
  for (let row = -16; row <= 20; row++) {
    const offset = row * 32;
    ctx.beginPath();
    ctx.moveTo(offset, 94);
    ctx.lineTo(offset + 676, 432);
    ctx.moveTo(640 - offset, 94);
    ctx.lineTo(-36 - offset, 432);
    ctx.stroke();
  }
  ctx.fillStyle = '#18171c';
  ctx.fillRect(-192, -48, 1024, 142);
  ctx.fillStyle = '#64472d';
  ctx.fillRect(-192, 94, 1024, 2);
  ctx.strokeStyle = '#dba75f';
  ctx.beginPath();
  ctx.ellipse(exhibit.x, exhibit.y, 80, 35, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#392f29';
  ctx.fillRect(exhibit.x - 32, 104, 64, 59);
  ctx.strokeRect(exhibit.x - 32, 104, 64, 59);
  ctx.fillStyle = '#fff2cb';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CUADRO', exhibit.x, 137);
}

function spriteBounds(unit) {
  const [w, h] = unit.cell;
  const [px, py] = unit.pivot;
  const scale = Math.min(1, 150 / Math.max(w, h));
  return {
    x: Math.round(player.x - px * scale), y: Math.round(player.y - py * scale),
    width: Math.round(w * scale), height: Math.round(h * scale)
  };
}
function drawSprite(unit, action) {
  if (!validateSheet(unit, action)) return;
  const { x, y, width, height } = spriteBounds(unit);
  if (selected) {
    ctx.strokeStyle = '#ffd584';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y, Math.min(width * .3, 32), 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(loadSheet(action), ...cellRect(unit, action, animationFrame(action, actionTime), getDirection()),
    x, y, width, height);
  if ($('sim-show-pivot').checked) {
    ctx.strokeStyle = '#84f3d6';
    ctx.beginPath();
    ctx.moveTo(player.x - 5, player.y);
    ctx.lineTo(player.x + 5, player.y);
    ctx.moveTo(player.x, player.y - 5);
    ctx.lineTo(player.x, player.y + 5);
    ctx.stroke();
  }
}

const pickers = new WeakMap();
function installPicker(select, options) {
  pickers.get(select)?.destroy();
  select.replaceChildren(...options.map((label, index) => new Option(label, String(index))));
  select.selectedIndex = 0;
  const picker = enhanceGamePicker(select);
  pickers.set(select, picker);
  return picker;
}
const directionPicker = installPicker(directionInput, directionNames);
function changeUnit() {
  const unit = getUnit();
  installPicker(actionInput, unit.actions.map(action => action.name));
  directionInput.value = '0';
  directionPicker.refresh();
  for (const action of unit.actions) loadSheet(action);
  Object.assign(player, start);
  Object.assign(camera, { x: 0, y: 0 });
  selected = true;
  target = null;
  inside = false;
  closeGallery();
  restartAction();
}

function createGif(unit, action, direction) {
  const [w, h] = unit.cell;
  const scale = Math.min(1, 128 / Math.max(w, h));
  const sample = document.createElement('canvas');
  sample.width = Math.max(1, Math.round(w * scale));
  sample.height = Math.max(1, Math.round(h * scale));
  const layer = sample.getContext('2d', { willReadFrequently: true });
  layer.imageSmoothingEnabled = false;
  const gif = GIFEncoder();
  for (let frame = 0; frame < action.frameMs.length; frame++) {
    layer.fillStyle = '#171a22';
    layer.fillRect(0, 0, sample.width, sample.height);
    layer.drawImage(loadSheet(action), ...cellRect(unit, action, frame, direction), 0, 0, sample.width, sample.height);
    const rgba = layer.getImageData(0, 0, sample.width, sample.height).data;
    const palette = quantize(rgba, 128);
    gif.writeFrame(applyPalette(rgba, palette), sample.width, sample.height, {
      palette, delay: action.frameMs[frame], repeat: action.loop ? 0 : -1
    });
  }
  gif.finish();
  return URL.createObjectURL(new Blob([gif.bytes()], { type: 'image/gif' }));
}

function clearGallery() {
  galleryVersion++;
  galleryList.replaceChildren();
  for (const url of results) URL.revokeObjectURL(url);
  results = [];
}
function closeGallery() {
  gallery.hidden = true;
  galleryToggle.setAttribute('aria-expanded', 'false');
  clearGallery();
}
async function openGallery() {
  clearGallery();
  const version = galleryVersion;
  const unit = getUnit();
  const direction = getDirection();
  $('sim-gallery-title').textContent = unit.name + ' · Acciones';
  gallery.hidden = false;
  galleryToggle.setAttribute('aria-expanded', 'true');
  for (const [index, action] of unit.actions.entries()) {
    const image = loadSheet(action);
    await image.decode().catch(() => {});
    if (galleryVersion !== version) return;
    const card = document.createElement('article');
    const heading = document.createElement('strong');
    heading.textContent = action.name;
    const link = document.createElement('a');
    link.href = action.url;
    link.download = 'hoja-' + action.id + '.png';
    link.textContent = 'Hoja PNG';
    card.append(heading);
    if (validateSheet(unit, action)) {
      const thumb = document.createElement('img');
      thumb.alt = action.name + ' · ' + directionNames[direction];
      if (action.rows.length === 1 && action.columns.length === 1) thumb.src = action.url;
      else {
        const url = createGif(unit, action, direction);
        results.push(url);
        thumb.src = url;
      }
      card.append(thumb);
    } else {
      const error = document.createElement('p');
      error.textContent = 'La hoja no coincide con la cuadrícula.';
      card.append(error);
    }
    const play = document.createElement('button');
    play.type = 'button';
    play.textContent = 'Probar';
    play.setAttribute('aria-label', 'Probar ' + action.name);
    play.onclick = () => {
      target = null;
      actionInput.value = String(index);
      pickers.get(actionInput).refresh();
      restartAction();
      closeGallery();
      canvas.focus();
    };
    card.append(play, link);
    galleryList.append(card);
  }
}
function restartAction() {
  renderAction = undefined;
  actionTime = 0;
}

function tick(now) {
  if (!dialog.open) return;
  const dt = Math.min(.05, Math.max(0, (now - (previousTime ?? now)) / 1000));
  previousTime = now;
  const unit = getUnit();
  const moving = !!target;
  if (target) {
    const dx = target.x - player.x, dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    const step = Math.min(distance, dt * 175);
    if (distance > 0) {
      player.x += step * dx / distance;
      player.y += step * dy / distance;
    }
    if (step === distance) target = null;
  }
  const action = (moving ? unit.actions.find(item => item.id === 'move') : null) ?? unit.actions[Number(actionInput.value)];
  if (renderAction !== action) {
    renderAction = action;
    actionTime = 0;
  } else actionTime += dt * 1000;
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  renderFloor();
  if (target) {
    ctx.strokeStyle = '#84f3d6';
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 8, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawSprite(unit, action);
  ctx.restore();
  const near = Math.hypot((player.x - exhibit.x) / 80, (player.y - exhibit.y) / 52) <= 1;
  if (near !== inside) {
    inside = near;
    if (near) void openGallery();
    else closeGallery();
  }
  animation = requestAnimationFrame(tick);
}

function move(x, y) {
  target = { x: Math.min(765, Math.max(-125, x)), y: Math.min(398, Math.max(110, y)) };
  const direction = Math.round(Math.atan2(player.x - target.x, target.y - player.y) / (Math.PI / 4));
  directionInput.value = String((direction + 8) % 8);
  directionPicker.refresh();
}
function mapPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width + camera.x,
    y: (event.clientY - rect.top) * canvas.height / rect.height + camera.y
  };
}
canvas.oncontextmenu = event => event.preventDefault();
canvas.onauxclick = event => { if (event.button === 1) event.preventDefault(); };
canvas.onpointerdown = event => {
  if (event.button !== 1) return;
  event.preventDefault();
  pan = { id: event.pointerId, x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y };
  canvas.classList.add('sim-panning');
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove = event => {
  if (pan?.id !== event.pointerId) return;
  const rect = canvas.getBoundingClientRect();
  camera.x = Math.min(128, Math.max(-128, pan.cameraX - (event.clientX - pan.x) * canvas.width / rect.width));
  camera.y = Math.min(84, Math.max(-32, pan.cameraY - (event.clientY - pan.y) * canvas.height / rect.height));
};
function endMapPan(event) {
  if (pan?.id !== event.pointerId) return;
  pan = undefined;
  canvas.classList.remove('sim-panning');
}
canvas.onpointercancel = canvas.onlostpointercapture = endMapPan;
canvas.onpointerup = event => {
  if (event.button === 1) { endMapPan(event); return; }
  if (event.button !== 0 && event.button !== 2) return;
  const point = mapPoint(event);
  const sprite = spriteBounds(getUnit());
  const onUnit = point.x >= sprite.x && point.x <= sprite.x + sprite.width &&
    point.y >= sprite.y && point.y <= sprite.y + sprite.height;
  if (event.pointerType === 'touch' && !onUnit) {
    if (selected) move(point.x, point.y);
  } else if (event.button === 0) selected = onUnit;
  else if (selected) move(point.x, point.y);
  canvas.focus();
};
canvas.onkeydown = event => {
  const delta = { ArrowLeft: [-55, 0], ArrowRight: [55, 0], ArrowUp: [0, -44], ArrowDown: [0, 44] }[event.key];
  if (!delta) return;
  event.preventDefault();
  if (!selected) return;
  move(player.x + delta[0], player.y + delta[1]);
};
$('sim-exhibit').onclick = () => {
  selected = true;
  if (inside) void openGallery();
  else move(exhibit.x, exhibit.y);
};
galleryToggle.onclick = () => {
  if (gallery.hidden) void openGallery();
  else closeGallery();
};
$('sim-gallery-close').onclick = () => { closeGallery(); canvas.focus(); };
$('sim-replay').onclick = restartAction;
unitInput.onchange = changeUnit;
actionInput.onchange = restartAction;
directionInput.onchange = () => {
  restartAction();
  if (!gallery.hidden) void openGallery();
};

installPicker(unitInput, builtinSprites.map(unit => unit.name));
changeUnit();
dialog.addEventListener('close', () => {
  cancelAnimationFrame(animation);
  closeGallery();
  inside = false;
  target = null;
  Object.assign(player, start);
  Object.assign(camera, { x: 0, y: 0 });
  selected = true;
  pan = undefined;
  canvas.classList.remove('sim-panning');
});
export function openSpriteSimulator() {
  if (dialog.open) return;
  dialog.showModal();
  previousTime = undefined;
  animation = requestAnimationFrame(tick);
}
