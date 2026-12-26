import { layers, sites, waves, threats, difficulty, locate, randomIncident } from './attacks.js';

const clamp = (n) => Math.max(0, Math.min(100, n));
const formatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
export const money = (n) => '₹' + formatter.format(n);

export class Game {
  constructor(emit) {
    this.emit = emit;
    this.pool = Array.from({ length: 96 }, (_, id) => ({ id, active: false, trail: [] }));
    this.best = { score: 0, wave: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem('fortress.best'));
      if (saved && Number.isSafeInteger(saved.score) && Number.isSafeInteger(saved.wave))
        this.best = saved;
    } catch {}
    this.reset('Normal');
  }
  reset(mode = this.mode) {
    this.mode = mode;
    this.rules = difficulty[mode];
    Object.assign(this, {
      cash: 40000,
      health: 100,
      data: 100,
      energy: 100,
      rep: 0,
      wave: 1,
      phase: 'build',
      speed: 1,
      paused: false,
      modal: null,
      incident: null,
      time: 0,
      elapsed: 0,
      nextClient: 0,
      blocks: 0,
      breaches: 0,
      deliveries: 0,
      earned: 0,
      recovery: 0,
      score: 0,
      logs: [],
      alert: 0,
      levels: layers.map(() => 0),
      cooldowns: layers.map(() => 0),
      company: sites.map(() => 1),
    });
    for (const packet of this.pool) packet.active = false;
    // Preview traffic is cosmetic until the first contract starts.
    for (let i = 0; i < 7; i++) this.spawn(null, (i + 0.2) / 7, 1 + (i % 3));
    this.log('Company established', 'flag');
    this.log('All systems online', 'check');
    this.log('Welcome to Cyber Fortress', 'shield');
    this.emit('reset');
  }
  get count() {
    return this.levels.filter(Boolean).length;
  }
  get plan() {
    return waves[this.wave - 1];
  }
  get ended() {
    return ['won', 'lost'].includes(this.phase);
  }
  get frozen() {
    return this.paused || !!this.modal || !!this.incident || this.ended;
  }
  get active() {
    return this.pool.filter((p) => p.active && p.enemy);
  }
  log(message, icon = 'check') {
    this.logs.unshift({ message, icon, time: this.time });
    this.logs.length = Math.min(this.logs.length, 50);
    this.emit('log');
  }
  cost(i, site = false) {
    if (site) return this.company[i] === 3 ? 0 : this.company[i] * 12000;
    return Math.round((layers[i].cost * [1, 0.65, 1.1, 0][this.levels[i]]) / 100) * 100;
  }
  buy(i, site = false) {
    const levels = site ? this.company : this.levels;
    if (this.frozen || levels[i] === undefined || levels[i] >= 3 || (!site && i > this.count))
      return false;
    const price = this.cost(i, site);
    if (price > this.cash) return false;
    this.cash -= price;
    levels[i]++;
    const obj = (site ? sites : layers)[i];
    this.log(obj.name + ' · Level ' + levels[i], 'build');
    this.emit('build', { obj, site, i });
    return true;
  }
  start() {
    if (this.frozen || this.phase !== 'build') return;
    this.phase = 'wave';
    this.elapsed = 0;
    this.spawned = 0;
    this.bossSent = false;
    this.decisionAt = this.wave % 2 === 0 ? this.plan.seconds * (0.3 + 0.3 * Math.random()) : Infinity;
    this.log(
      'Wave ' +
        this.wave +
        ' · ' +
        (this.wave === 10 ? 'Mega-Breach' : threats[this.plan.types[0]].name),
      'alert',
    );
    this.emit('alarm');
    this.save();
  }
  save() {
    this.best.wave = Math.max(this.best.wave, this.wave);
    this.best.score = Math.max(this.best.score, this.score);
    try {
      localStorage.setItem('fortress.best', JSON.stringify(this.best));
    } catch {}
  }
  choose(i) {
    const option = this.incident?.options[i];
    if (!option) return;
    const [label, , delta] = option;
    if (this.cash + (delta.cash || 0) < 0) return;
    for (const [key, value] of Object.entries(delta)) {
      this[key] = key === 'cash' ? this.cash + value : clamp(this[key] + value);
    }
    this.incident = null;
    this.log(label, 'flag');
    if (!this.data || !this.health) this.finish(false);
  }
  spawn(type, progress = 0, target = 1 + Math.floor(Math.random() * 3)) {
    const p = this.pool.find((o) => !o.active);
    if (!p) return;
    const hp = type ? type.hp * this.plan.strength * this.rules.hp : 1;
    Object.assign(p, {
      type,
      enemy: !!type,
      target: type?.target ?? target,
      progress,
      hp,
      max: hp,
      duration: type ? (type.id === 10 ? 12 : 7.1 - 0.14 * this.wave) : 4.8,
    });
    p.trail.length = 0;
    p.active = true;
    locate(p);
  }
  pulse() {
    if (this.frozen || this.phase !== 'wave' || this.energy < 50 || !this.active.length) return;
    this.energy -= 50;
    this.log('Network pulse deployed', 'bolt');
    this.emit('pulse');
    for (const p of this.active) this.hit(p, 20 + this.wave * 7);
  }
  hit(p, dmg) {
    p.hp -= dmg;
    if (p.hp > 0) return;
    p.active = false;
    this.score += 100 * this.wave;
    this.blocks++;
    if (this.blocks % 4 === 1 || p.type.id === 10) this.log(p.type.name + ' blocked', 'shield');
    this.emit('block', p);
  }
  deliver(p) {
    if (this.phase !== 'wave') return;
    const amount = Math.round(
      this.rules.income *
        (1050 +
          this.rep * 2 +
          (this.company[1] - 1) * 150 +
          (p.target === 2 ? (this.company[2] - 1) * 350 : 0)),
    );
    this.cash += amount;
    this.earned += amount;
    this.rep = clamp(this.rep + 1);
    this.score += 10;
    if (++this.deliveries % 6 === 0) this.log('Customer traffic  +' + money(amount), 'coin');
    this.emit('income', { p, amount });
  }
  breach(p) {
    this.breaches++;
    this.alert = 1.8;
    const harm = Math.ceil(p.type.damage * this.rules.damage);
    this.health = clamp(this.health - harm);
    this.data = clamp(
      this.data - Math.ceil(p.type.leak * this.rules.damage * (1 - 0.2 * (this.company[3] - 1))),
    );
    this.rep = clamp(this.rep - 4);
    this.log(p.type.name + '  −' + harm + ' HP', 'alert');
    this.emit('breach', p);
    if (p.type.id === 10) {
      this.data = 0;
      this.finish(false);
      return;
    }
    if (this.levels[7] && !this.recovery) {
      this.recovery = 18;
      this.health = clamp(this.health + 6 * this.levels[7]);
      this.data = clamp(this.data + 6 * this.levels[7]);
      this.log('Emergency recovery', 'build');
      this.emit('pulse');
      for (const other of this.active) this.hit(other, 45 * this.levels[7]);
    }
    if (!this.health || !this.data) this.finish(false);
  }
  defend(dt) {
    const enemies = this.active.sort(
      (a, b) => (1 - a.progress) * a.duration - (1 - b.progress) * b.duration,
    );
    for (let i = 0; i < this.count; i++) {
      this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
      if (this.cooldowns[i] > 0) continue;
      const level = this.levels[i];
      const target = enemies.find(
        (p) => p.active && p.progress > 0.21 && p.progress < 0.77 + 0.075 * level + 0.022 * i,
      );
      if (!target) continue;
      const specialist = target.type.counters.includes(i);
      this.emit('fire', { from: layers[i], p: target, level });
      this.hit(target, (12 + 9 * (level - 1)) * (specialist ? 1.7 : 1));
      this.cooldowns[i] = 1.01 / (1 + 0.08 * this.levels[6] + 0.12 * (level - 1));
    }
  }
  complete() {
    const reward = 6000 + this.wave * 1000;
    this.cash += reward;
    this.earned += reward;
    this.score += 500 * this.wave;
    this.data = clamp(this.data + 3 * this.levels[5]);
    if (this.levels[6])
      this.log('SIEM · ' + this.blocks + ' blocked, ' + this.breaches + ' breached', 'shield');
    this.log('Wave cleared  +' + money(reward), 'coin');
    this.save();
    if (this.wave === 10) {
      this.finish(true);
      return;
    }
    this.wave++;
    this.phase = 'build';
    this.elapsed = 0;
    this.emit('clear');
  }
  finish(won) {
    this.phase = won ? 'won' : 'lost';
    if (won) this.score += (this.health + this.data) * 100;
    this.save();
    this.emit(this.phase);
  }
  step(dt) {
    if (this.frozen) return;
    this.time += dt;
    this.energy = clamp(this.energy + dt * (2 + this.company[4]));
    this.recovery = Math.max(0, this.recovery - dt);
    this.alert = Math.max(0, this.alert - dt);
    this.nextClient -= dt;
    if (this.nextClient <= 0) {
      this.spawn(null);
      this.nextClient = (this.phase === 'wave' ? 0.89 : 0.69) / (1 + 0.1 * (this.company[0] - 1));
    }
    if (this.phase === 'wave') {
      this.elapsed += dt;
      const { seconds, count, types } = this.plan;
      if (this.elapsed >= this.decisionAt) {
        this.decisionAt = Infinity;
        this.incident = randomIncident();
        if (this.levels[6])
          this.log(
            'SIEM · ' +
              (this.incident.title === 'New device login' ? '3:12 AM new login' : this.incident.title),
            'alert',
          );
        this.emit('alarm');
        return;
      }
      if (this.spawned < count && this.elapsed >= 0.35 + (this.spawned * (seconds - 7.5)) / count) {
        const type = this.spawned % 3 === 0 ? types[0] : types[Math.floor(Math.random() * types.length)];
        this.spawn(threats[type]);
        this.spawned++;
      }
      if (this.wave === 10 && !this.bossSent && this.elapsed >= seconds - 13) {
        this.bossSent = true;
        this.spawn(threats[10]);
        this.log('Mega-Breach incoming', 'alert');
        this.emit('alarm');
      }
      this.defend(dt);
    }
    for (const p of this.pool) {
      if (!p.active) continue;
      p.progress = Math.min(1, p.progress + dt / p.duration);
      locate(p);
      if (p.progress === 1) {
        p.active = false;
        if (p.enemy) this.breach(p);
        else this.deliver(p);
        if (this.ended) return;
      }
    }
    if (this.phase === 'wave' && this.elapsed >= this.plan.seconds && !this.active.length)
      this.complete();
  }
}
