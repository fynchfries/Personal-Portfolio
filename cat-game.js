import { CatRunner, SCENE } from './cat-runner.mjs';

const dialog = document.getElementById('cat-game');
const launcher = document.getElementById('cat-launcher');
const stage = document.getElementById('runner-stage');
const canvas = document.getElementById('runner-canvas');
const ctx = canvas.getContext('2d');
const prompt = document.getElementById('runner-prompt');
const status = document.getElementById('runner-status');
const score = document.getElementById('run-score');
const best = document.getElementById('run-best');
const start = document.getElementById('run-start');
const restart = document.getElementById('run-restart');
const resume = document.getElementById('run-resume');
const theme = document.getElementById('run-theme');
const duckButton = document.getElementById('mobile-duck');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const transparency = matchMedia('(prefers-reduced-transparency: reduce)');
const game = new CatRunner();
const catParts = [[0,7,2,5],[1,10,3,3],[3,11,4,3],[5,8,13,7],[13,5,5,7],[14,0,2,5],[20,0,2,5],[15,1,2,3],[19,1,2,3],[14,3,8,6],[13,4,10,3],[16,8,5,2]];
const legs = [[[5,14,2,3],[4,16,4,1],[14,14,2,3],[14,16,4,1]],[[6,14,2,2],[7,16,4,1],[13,14,2,3],[12,16,3,1]]];
let colors, frame = null, previousTime = 0, lastPhase = '', closing = false;
let generation = 0, animations = [];
ctx.imageSmoothingEnabled = false;

function readColors() {
  const css = getComputedStyle(document.body);
  colors = {ink:css.getPropertyValue('--muted').trim(),faint:css.getPropertyValue('--faint').trim(),bg:css.getPropertyValue('--bg').trim()};
  const dark = document.body.classList.contains('is-dark');
  theme.setAttribute('aria-pressed', String(dark));
  theme.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
}

function drawCat() {
  const scaleY = game.ducking && game.jumpHeight === 0 ? 1.15 : 2;
  ctx.save();
  ctx.translate(SCENE.catX, SCENE.ground - 17 * scaleY - game.jumpHeight);
  ctx.scale(2, scaleY);
  ctx.fillStyle = colors.ink;
  catParts.forEach(part => ctx.fillRect(...part));
  const stride = !motion.matches && game.phase === 'running' && game.jumpHeight === 0 ? Math.floor(game.elapsed * 12) % 2 : 0;
  legs[stride].forEach(part => ctx.fillRect(...part));
  ctx.fillStyle = colors.bg;
  ctx.fillRect(20, 4, 1, 1);
  if (game.phase === 'over') { ctx.fillRect(19, 3, 1, 1); ctx.fillRect(21, 5, 1, 1); }
  ctx.restore();
}

function drawObstacle(obstacle) {
  const x = Math.round(obstacle.x), y = obstacle.y;
  ctx.fillStyle = colors.ink;
  if (obstacle.type === 'bird') {
    const wing = !motion.matches && Math.floor(game.elapsed * 8) % 2;
    [[0,7,8,3],[7,5,19,7],[26,7,7,3],wing ? [12,9,5,9] : [12,0,5,7],wing ? [17,12,5,4] : [17,3,5,5]].forEach(part => ctx.fillRect(x + part[0], y + part[1], part[2], part[3]));
  } else {
    const stem = (offset, height) => {
      const top = SCENE.ground - height;
      ctx.fillRect(x + offset + 7, top, 6, height);
      ctx.fillRect(x + offset, top + 12, 5, 13);
      ctx.fillRect(x + offset + 4, top + 21, 4, 5);
      ctx.fillRect(x + offset + 15, top + 6, 5, 15);
      ctx.fillRect(x + offset + 12, top + 17, 4, 5);
    };
    stem(0, obstacle.h);
    if (obstacle.w > 24) stem(18, obstacle.h - 8);
  }
}

function draw() {
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, SCENE.width, SCENE.height);
  ctx.save(); ctx.globalAlpha = .38; ctx.fillStyle = colors.faint;
  for (const [base, y] of [[160,22],[350,39],[530,15]]) {
    const x = motion.matches ? base : Math.round(((base + 35 - game.distance * .12) % 635 + 635) % 635 - 35);
    [[7,0,15,1],[5,1,2,2],[22,1,3,2],[2,3,3,1],[25,3,5,1],[0,4,2,5],[30,4,2,5],[0,9,32,1]].forEach(part => ctx.fillRect(x + part[0], y + part[1], part[2], part[3]));
  }
  ctx.restore();
  ctx.fillStyle = colors.ink;
  // Nearest-neighbor downscaling can otherwise erase a one-pixel ground line.
  const groundPixels = Math.max(1, Math.ceil(SCENE.width / (canvas.clientWidth || SCENE.width)));
  ctx.fillRect(0, SCENE.ground, SCENE.width, groundPixels);
  for (let i = 0; i < 18; i++) {
    const x = ((i * 43 - (motion.matches ? 0 : game.distance)) % SCENE.width + SCENE.width) % SCENE.width;
    ctx.fillRect(Math.floor(x), SCENE.ground + 4 + i % 3 * 3, i % 4 === 0 ? 7 : 3, 1);
  }
  game.obstacles.forEach(drawObstacle);
  drawCat();
}

function syncUI() {
  score.textContent = String(game.score).padStart(5, '0');
  best.textContent = String(game.best).padStart(5, '0');
  if (lastPhase === game.phase) return;
  lastPhase = stage.dataset.state = game.phase;
  prompt.hidden = game.phase === 'running';
  start.hidden = game.phase !== 'ready';
  restart.hidden = game.phase !== 'over';
  resume.hidden = game.phase !== 'paused';
  document.getElementById('game-over-label').hidden = game.phase !== 'over';
  document.getElementById('paused-label').hidden = game.phase !== 'paused';
  const messages = {
    ready:'Ready. Press Space, Up, or tap to start.',
    running:'Running. Jump over cacti; crouch under low birds.',
    paused:'Paused. Press Space or Resume to continue.',
    over:`Game over. Score ${game.score}. Best ${game.best}. Press Space or Restart to try again.`
  };
  status.textContent = messages[game.phase];
  if (game.phase === 'over') restart.focus({preventScroll:true});
}

function stopLoop() { cancelAnimationFrame(frame); frame = null; }
function tick(now) {
  frame = null;
  if (!dialog.open || closing || game.phase !== 'running') return;
  game.update((now - previousTime) / 1000);
  previousTime = now;
  syncUI(); draw();
  if (game.phase === 'running') frame = requestAnimationFrame(tick);
}
function ensureLoop() {
  if (game.phase !== 'running' || frame !== null) return;
  previousTime = performance.now();
  frame = requestAnimationFrame(tick);
}
function refresh() { syncUI(); draw(); ensureLoop(); }
function jumpAction() {
  if (!dialog.open || closing) return;
  game.jump();
  canvas.focus({preventScroll:true});
  refresh();
}
function crouch(on) {
  if (!dialog.open || closing) return;
  game.crouch(on); refresh();
}
function reset() { stopLoop(); game.reset(); lastPhase = ''; readColors(); syncUI(); draw(); }
function pause() {
  if (!dialog.open || closing || game.phase !== 'running') return;
  stopLoop(); game.pause(); syncUI(); draw();
}

function track(animation) {
  animations.push(animation);
  animation.finished.catch(() => {});
  return animation;
}
function cancelAnimations() { animations.forEach(animation => animation.cancel()); animations = []; }
function launcherTransform() {
  const from = stage.getBoundingClientRect(), to = launcher.getBoundingClientRect();
  return `translate(${to.x + to.width / 2 - from.x - from.width / 2}px,${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.width},${Math.max(.16, to.height / from.height)})`;
}
function openGame() {
  generation++; closing = false; cancelAnimations(); reset();
  document.body.classList.add('cat-transition');
  if (!motion.matches) {
    track(stage.animate([{transform:launcherTransform(),opacity:.1,filter:'blur(2px)'},{transform:'none',opacity:1,filter:'blur(0)'}], {duration:560,easing:'cubic-bezier(.16,1,.3,1)'}));
    if (!transparency.matches) track(dialog.animate([{backgroundColor:'transparent'},{backgroundColor:colors.bg}], {duration:440,easing:'ease-out'}));
  }
  document.body.classList.add('cat-active');
}
async function closeGame() {
  if (!dialog.open || closing) return;
  const token = ++generation;
  closing = true; stopLoop(); game.pause();
  const current = getComputedStyle(stage);
  const transform = current.transform, opacity = current.opacity, backgroundColor = getComputedStyle(dialog).backgroundColor;
  cancelAnimations();
  document.body.classList.remove('cat-active');
  if (!motion.matches) {
    const shrink = track(stage.animate([{transform,opacity},{transform:launcherTransform(),opacity:0}], {duration:360,easing:'cubic-bezier(.4,0,1,1)'}));
    if (!transparency.matches) track(dialog.animate([{backgroundColor},{backgroundColor:'transparent'}], {duration:360,easing:'ease-in',fill:'forwards'}));
    await shrink.finished.catch(() => {});
  }
  if (generation === token && dialog.open) dialog.close();
}
function cleanup() {
  if (dialog.open) return; // A queued close event may belong to an already reopened game.
  generation++; stopLoop(); cancelAnimations(); game.pause(); closing = false;
  document.body.classList.remove('cat-active', 'cat-transition');
}

dialog.addEventListener('extras:open', openGame);
dialog.addEventListener('extras:request-close', event => { event.preventDefault(); closeGame(); });
dialog.addEventListener('cancel', event => { event.preventDefault(); closeGame(); });
dialog.addEventListener('close', cleanup);
for (const button of [start, restart, resume, document.getElementById('mobile-jump')]) button.addEventListener('click', jumpAction);
canvas.addEventListener('pointerdown', event => { if (event.button === 0) { event.preventDefault(); jumpAction(); } });
duckButton.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.preventDefault(); duckButton.setPointerCapture(event.pointerId);
  canvas.focus({preventScroll:true}); crouch(true);
});
for (const type of ['pointerup','pointercancel','lostpointercapture','blur']) duckButton.addEventListener(type, () => crouch(false));
for (const type of ['keydown','keyup']) duckButton.addEventListener(type, event => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault(); event.stopPropagation(); crouch(type === 'keydown');
});
dialog.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  // CloseWatcher can emit a noncancelable cancel after a programmatic/deep-link open.
  if (event.key === 'Escape') { event.preventDefault(); closeGame(); return; }
  if (closing) return;
  const space = event.code === 'Space' || event.key === ' ';
  if (space && event.target.closest('button')) return;
  if (space || event.key === 'ArrowUp') { event.preventDefault(); if (!event.repeat) jumpAction(); }
  if (event.key === 'ArrowDown') { event.preventDefault(); canvas.focus({preventScroll:true}); crouch(true); }
  if (event.key.toLowerCase() === 'r') { event.preventDefault(); reset(); start.focus({preventScroll:true}); }
});
dialog.addEventListener('keyup', event => { if (event.key === 'ArrowDown') crouch(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('blur', pause);
window.addEventListener('resize', () => { if (dialog.open && !closing) draw(); });
theme.addEventListener('click', () => document.querySelector('[data-theme-toggle]').click());
new MutationObserver(() => { readColors(); if (dialog.open && !closing) draw(); }).observe(document.body, {attributes:true,attributeFilter:['class']});
readColors(); draw(); launcher.disabled = false;
