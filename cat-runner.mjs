export const SCENE = {width:600,height:150,ground:127,catX:48};

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class CatRunner {
  constructor() {
    this.best = 0;
    this.reset();
  }

  reset() {
    this.phase = 'ready';
    this.distance = this.elapsed = this.jumpHeight = this.velocity = 0;
    this.speed = 300;
    this.ducking = false;
    this.obstacles = [];
    this.spawnDistance = 430;
  }

  get score() { return Math.floor(this.distance / 10); }

  jump() {
    if (this.phase === 'paused') { this.resume(); return; }
    if (this.phase === 'over') this.reset();
    this.phase = 'running';
    if (this.jumpHeight === 0 && this.velocity === 0) {
      this.ducking = false;
      this.velocity = 585;
    }
  }

  crouch(on) {
    if (this.phase === 'over' || this.phase === 'paused') return;
    if (on && this.phase === 'ready') this.phase = 'running';
    this.ducking = on;
    if (on && this.jumpHeight > 0) this.velocity = Math.min(this.velocity, -450);
  }

  pause() {
    this.ducking = false;
    if (this.phase === 'running') this.phase = 'paused';
  }

  resume() {
    if (this.phase === 'paused') this.phase = 'running';
  }

  update(seconds) {
    if (this.phase !== 'running' || !Number.isFinite(seconds) || seconds <= 0) return;
    // Bound catch-up and substep collisions so a stalled frame cannot skip a cactus.
    for (let remaining = Math.min(seconds, .1); remaining > 1e-9 && this.phase === 'running';) {
      const dt = Math.min(remaining, 1 / 60);
      remaining -= dt;
      const nextSpeed = Math.min(600, this.speed + 5 * dt);
      const travel = (this.speed + nextSpeed) * .5 * dt;
      this.speed = nextSpeed;
      this.distance += travel;
      this.elapsed += dt;
      this.spawnDistance -= travel;
      if (this.spawnDistance <= 0) this.spawn();
      if (this.jumpHeight > 0 || this.velocity > 0) {
        this.jumpHeight += this.velocity * dt - .5 * 1850 * dt * dt;
        this.velocity -= 1850 * dt;
        if (this.jumpHeight <= 0) this.jumpHeight = this.velocity = 0;
      }
      this.obstacles.forEach(obstacle => { obstacle.x -= travel; });
      this.obstacles = this.obstacles.filter(obstacle => obstacle.x + obstacle.w > -5);
      const height = this.ducking && this.jumpHeight === 0 ? 20 : 34;
      const cat = {x:SCENE.catX + 9,y:SCENE.ground - height - this.jumpHeight + 4,w:32,h:height - 6};
      if (this.obstacles.some(obstacle => overlaps(cat, {x:obstacle.x + 3,y:obstacle.y + 3,w:obstacle.w - 5,h:obstacle.h - 3}))) {
        this.phase = 'over';
        this.best = Math.max(this.best, this.score);
      }
    }
  }

  spawn() {
    if (this.distance > 1800 && Math.random() < .28) {
      this.obstacles.push({type:'bird',x:SCENE.width + 20,y:SCENE.ground - 43,w:33,h:18});
    } else {
      const pair = this.distance > 1200 && Math.random() < .3;
      const height = Math.random() < .5 ? 32 : 39;
      this.obstacles.push({type:'cactus',x:SCENE.width + 20,y:SCENE.ground - height,w:pair ? 38 : 20,h:height});
    }
    this.spawnDistance = this.speed * (.78 + Math.random() * .6);
  }
}
