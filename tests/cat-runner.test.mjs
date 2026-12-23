import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

assert(existsSync(new URL('../cat-runner.mjs', import.meta.url)), 'Cat Run needs its tested engine module');
const { CatRunner, SCENE } = await import('../cat-runner.mjs');
let passed = 0;
function check(name, test) {
  test();
  console.log(`✓ ${name}`);
  passed++;
}
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-8, `${actual} should be ${expected}`);
const cactus = () => ({type:'cactus',x:60,y:95,w:20,h:32});
const bird = () => ({type:'bird',x:60,y:84,w:33,h:18});

check('idle runs are stationary with the approved scene dimensions', () => {
  assert.deepEqual(SCENE, {width:600,height:150,ground:127,catX:48});
  const game = new CatRunner();
  game.update(1);
  assert.equal(game.phase, 'ready');
  assert.equal(game.distance, 0);
  assert.equal(game.score, 0);
  assert.equal(game.best, 0);
});

check('jump and acceleration match independently calculated 100ms values', () => {
  const game = new CatRunner();
  game.jump();
  game.update(.1);
  assert.equal(game.phase, 'running');
  near(game.jumpHeight, 49.25);
  near(game.velocity, 400);
  near(game.distance, 30.025);
  near(game.speed, 300.5);
  assert.equal(game.score, 3);
  game.jump();
  near(game.velocity, 400);
});

check('30FPS and 120FPS produce the same jump arc and travel', () => {
  for (const fps of [30, 120]) {
    const game = new CatRunner();
    game.jump();
    for (let i = 0; i < fps * .3; i++) game.update(1 / fps);
    near(game.jumpHeight, 92.25);
    near(game.velocity, 30);
    near(game.distance, 90.225);
  }
});

check('jumps land and Down produces a fast drop without going below ground', () => {
  const game = new CatRunner();
  game.jump();
  game.update(.1);
  game.crouch(true);
  game.update(.1);
  assert.equal(game.jumpHeight, 0);
  assert.equal(game.velocity, 0);
  assert.equal(game.ducking, true);
  game.crouch(false);
  game.jump();
  for (let i = 0; i < 8; i++) game.update(.1);
  assert.equal(game.jumpHeight, 0);
  assert.equal(game.velocity, 0);
});

check('invalid time is ignored and long frame gaps are bounded', () => {
  const game = new CatRunner();
  game.jump();
  for (const dt of [NaN, Infinity, -Infinity, -1, 0]) game.update(dt);
  assert.equal(game.distance, 0);
  assert.equal(game.jumpHeight, 0);
  game.update(10);
  near(game.distance, 30.025);
  near(game.jumpHeight, 49.25);
});

check('cactus collision freezes score and restart preserves only the session best', () => {
  const game = new CatRunner();
  game.crouch(true);
  game.crouch(false);
  game.distance = 500;
  game.obstacles = [cactus()];
  game.update(1 / 60);
  assert.equal(game.phase, 'over');
  assert.equal(game.score, 50);
  assert.equal(game.best, 50);
  const distance = game.distance;
  game.update(.1);
  assert.equal(game.distance, distance);
  game.jump();
  assert.equal(game.phase, 'running');
  assert.equal(game.best, 50);
  game.reset();
  assert.equal(game.phase, 'ready');
  assert.equal(game.score, 0);
  assert.equal(game.best, 50);
  assert.equal(new CatRunner().best, 0);
});

check('low birds hit a standing cat but pass safely over a crouching cat', () => {
  for (const crouching of [false, true]) {
    const game = new CatRunner();
    game.crouch(true);
    game.crouch(crouching);
    game.obstacles = [bird()];
    game.update(1 / 60);
    assert.equal(game.phase, crouching ? 'running' : 'over');
  }
});

check('substeps catch high-speed obstacles instead of tunneling past the cat', () => {
  const game = new CatRunner();
  game.crouch(true);
  game.crouch(false);
  game.speed = 600;
  game.obstacles = [{type:'cactus',x:92,y:95,w:20,h:32}];
  game.update(.1);
  assert.equal(game.phase, 'over');
  assert(game.distance < 30, 'Collision must stop the run during the frame, not after 60px travel');
});

check('pause clears held input and resume does not reset the run or jump', () => {
  const game = new CatRunner();
  game.crouch(true);
  game.update(.1);
  game.pause();
  const distance = game.distance;
  assert.equal(game.phase, 'paused');
  assert.equal(game.ducking, false);
  game.update(10);
  assert.equal(game.distance, distance);
  game.jump();
  assert.equal(game.phase, 'running');
  assert.equal(game.jumpHeight, 0);
  assert.equal(game.velocity, 0);
  game.pause();
  game.resume();
  assert.equal(game.phase, 'running');
  assert.equal(game.distance, distance);
});

check('speed caps at 600 and later spawns introduce pairs and birds', () => {
  const random = Math.random;
  Math.random = () => 0;
  try {
    const game = new CatRunner();
    game.crouch(true);
    const seen = new Set();
    for (let i = 0; i < 60 * 61; i++) {
      game.obstacles = [];
      game.update(1 / 60);
      for (const obstacle of game.obstacles) {
        seen.add(obstacle.type);
        if (obstacle.w > 24 && obstacle.type === 'cactus') seen.add('pair');
        if (obstacle.type === 'bird') assert(game.distance > 1800);
      }
    }
    near(game.speed, 600);
    assert.deepEqual([...seen].sort(), ['bird', 'cactus', 'pair']);
  } finally { Math.random = random; }
});

console.log(`${passed} engine checks passed.`);
