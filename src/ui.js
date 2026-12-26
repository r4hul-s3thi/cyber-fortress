import { sites, layers, difficulty, threats } from './attacks.js';
import { money } from './game.js';

const $ = (id) => document.getElementById(id);
const icons = {
  logo: 'M16 2 29 7v9q-1 9-13 15Q4 25 3 16V7Z M10 18v-6m6 10V8m6 10v-4',
  shield: 'M16 3 28 7v8q0 9-12 14Q4 24 4 15V7Z M10 15l4 4 8-8',
  coin: 'M4 11v12c0 7 24 7 24 0V11 M4 11C4 3 28 3 28 11S4 19 4 11M4 17c0 7 24 7 24 0',
  heart: 'M16 28 4 16C-3 6 10-1 16 9 22-1 35 6 28 16Z',
  data: 'M5 8v16c0 6 22 6 22 0V8 M5 8C5 2 27 2 27 8S5 14 5 8 M5 16c0 6 22 6 22 0',
  bolt: 'M18 2 5 19h9l-1 11 14-18H17Z',
  sound: 'M4 12h5l8-7v22l-8-7H4Z M21 11q5 5 0 10M24 6q10 10 0 20',
  mute: 'M4 12h5l8-7v22l-8-7H4Z M22 12l7 8m0-8-7 8',
  help: 'M29 16A13 13 0 1 1 3 16a13 13 0 1 1 26 0 M12 12a4 4 0 1 1 6 3.5q-2 1-2 3.5m0 4v.3',
  settings:
    'M13 3h6l1 4 3 1 4-1 3 5-3 3v3l3 3-3 5-4-2-3 2-1 4h-6l-1-4-3-2-4 2-3-5 3-3v-3l-3-3 3-5 4 1 3-1Z M21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  reset:
    'M16 2v6m0 16v6M2 16h6m16 0h6 M27 16a11 11 0 1 1-22 0 11 11 0 1 1 22 0 M18 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  pause: 'M8 6h5v20H8zM19 6h5v20h-5z',
  play: 'M7 4 27 16 7 28Z',
  close: 'M7 7l18 18m0-18L7 25',
  check: 'M5 16l7 7 15-15',
  flag: 'M6 29V5q5-3 10 0t10 0v13q-5 3-10 0T6 18',
  wave: 'M3 16h6l4-11 6 22 4-11h6',
  alert: 'M16 3 30 28H2Z M16 12v7m0 4v.3',
  build: 'M6 27 20 13m-7-5 6-5 10 10-5 6Z M6 27l-2-2L16 13',
  lock: 'M7 13h18v15H7Z M10 13V9a6 6 0 0 1 12 0v4 M16 19v4',
  feed: 'M3 16h6l4-10 6 20 4-10h6',
  star: 'M16 3 20 12 30 13 22 20 24 30 16 25 8 30 10 20 2 13 12 12Z',
  layers: 'M2 10 16 3 30 10 16 17Z M2 16l14 7 14-7M2 22l14 7 14-7',
  firewall: 'M2 6h28v21H2Z M2 13h28M2 20h28 M11 6v7m10-7v7M16 13v7M11 20v7m10-7v7',
  scan: 'M28 12a13 13 0 1 1-8-8 M24 16a8 8 0 1 1-8-8 M16 16 28 4 M18 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  identity:
    'M18 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M2 28v-3q2-8 13-6 M23 14l7 3v5q0 5-7 8-7-3-7-8v-5Z M20 21l2 2 4-4',
  endpoint: 'M15 23H3V5h25v8M7 28h8m-2-5v5M23 13l7 3v6q0 5-7 8-7-3-7-8v-6Z M20 21l2 2 4-4',
  app: 'M2 5h28v22H2ZM2 11h28M6 8h.3M10 8h.3 M11 15 7 19l4 4m10-8 4 4-4 4M18 14l-4 10',
  vault:
    'M4 8v16q0 4 11 4M27 8v5M4 8C4 2 27 2 27 8S4 14 4 8 M4 16q0 4 11 4 M17 20h13v10H17Z M20 20v-2a3.5 3.5 0 0 1 7 0v2',
  siem: 'M2 5h28v20H2Z M10 30h12m-6-5v5M8 20v-4m5 4V9m6 11v-7m5 7v-9',
  recovery: 'M5 12a12 12 0 1 1 0 9 M4 5v8h8 M16 11v11m-5-5h10',
};
const art = ['firewall', 'scan', 'identity', 'endpoint', 'app', 'vault', 'siem', 'recovery'];
function icon(name) {
  const fill = ['heart', 'bolt', 'play', 'pause', 'star'].includes(name);
  return (
    '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="' +
    icons[name] +
    '" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" fill="' +
    (fill ? 'currentColor' : 'none') +
    '"/></svg>'
  );
}
const tool = (id, name, title) =>
  `<button class="square" id="${id}" title="${title}" aria-label="${title}">${icon(name)}</button>`;
const pad = (n) => String(n).padStart(2, '0');
function set(id, html) {
  const el = $(id);
  if (el._last !== html) {
    el.innerHTML = html;
    el._last = html;
  }
}
const meter = (v, color) =>
  `<div class="meter" style="--color:${color}"><i style="width:${v}%"></i></div>`;
const close = tool('close', 'close', 'Close');

export class UI {
  constructor(game, audio) {
    this.g = game;
    this.audio = audio;
    this.guide = true;
    this.selected = null;
    set('logo', icon('logo'));
    set(
      'tools',
      tool('sound', 'sound', 'Mute (M)') +
        tool('settings', 'settings', 'Settings') +
        tool('help', 'help', 'Help'),
    );
    set(
      'stats',
      [
        ['coin', 'Budget', '#ffd561'],
        ['heart', 'Health', '#ff636e'],
        ['data', 'Integrity', '#31dcff'],
        ['bolt', 'Energy', '#ffce44'],
        ['shield', 'Security', '#ab91ff'],
      ]
        .map(
          ([img, label, color], i) =>
            `<div class="stat" style="--color:${color}">${icon(img)}<div><small>${label}</small><b id="v${i}"></b><div id="m${i}"></div></div></div>`,
        )
        .join(''),
    );
    set('history', icon('feed') + 'Live feed <i></i><span>›</span>');
    set('reset', icon('reset'));
    set('pulse', icon('bolt') + ' Pulse <small>50</small>');
    set('dockTitle', icon('layers') + 'Security layers');
    set(
      'time',
      tool('pause', 'pause', 'Pause (Space)') +
        [1, 2, 3].map((n) => `<button data-speed="${n}">${n}×</button>`).join(''),
    );
    this.buttons = layers.map((l, i) => {
      const b = document.createElement('button');
      b.className = 'card';
      b.style.setProperty('--color', l.color);
      b.onclick = () => this.inspect({ i, site: false });
      b.innerHTML = `<span class="num">${pad(i + 1)}</span>${icon(art[i])}<strong>${l.name}</strong><span class="cost"></span><span class="state"></span>`;
      $('cards').append(b);
      return b;
    });
    $('launch').onclick = () => this.launch();
    $('pause').onclick = () => this.pause();
    $('time').onclick = (e) => {
      if (e.target.dataset.speed) this.g.speed = +e.target.dataset.speed;
    };
    $('sound').onclick = () => this.mute();
    $('pulse').onclick = () => game.pulse();
    $('reset').onclick = () => this.world.resetCamera();
    for (const key of ['settings', 'help', 'history']) $(key).onclick = () => this.open(key);
    $('labels').onclick = (e) => {
      const button = e.target.closest('button');
      if (button) this.inspect({ i: +button.dataset.site, site: true });
    };
    $('inspect').onclick = (e) => {
      const b = e.target.closest('button');
      if (b?.id === 'buy') {
        const { i, site } = this.selected;
        if (game.buy(i, site)) this.inspect(null);
      }
      if (b?.id === 'dismiss') this.inspect(null);
      if (b?.dataset.other) this.inspect({ site: b.dataset.other === 'site', i: +b.dataset.index });
    };
    $('hint').onclick = () => {
      this.guide = false;
    };
    $('modal').oncancel = (e) => {
      e.preventDefault();
      this.close();
    };
    $('modal').onclick = (e) => this.modalClick(e);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('modal').open) this.inspect(null);
      if (['SELECT', 'INPUT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === ' ' || key.startsWith('arrow')) e.preventDefault();
      if (e.repeat) return;
      if (key === 'm') this.mute();
      if (key === ' ') this.pause();
      if ($('modal').open) return;
      if (['1', '2', '3'].includes(key)) game.speed = +key;
      if (key === 'r') this.world.resetCamera();
      this.world.keys.add(key);
    });
    document.addEventListener('keyup', (e) => this.world.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.world.keys.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !game.frozen && game.phase === 'wave') this.pause();
    });
  }
  launch() {
    if (this.g.phase === 'build') {
      this.inspect(null);
      this.g.start();
    } else this.open('threatInfo');
  }
  mute() {
    this.audio.mute();
    set('sound', icon(this.audio.muted ? 'mute' : 'sound'));
    $('sound').title = this.audio.muted ? 'Unmute (M)' : 'Mute (M)';
    $('sound').setAttribute('aria-label', $('sound').title);
  }
  pause() {
    if (this.g.incident || this.g.ended || this.g.modal) return;
    this.g.paused = !this.g.paused;
    this.syncModal();
  }
  inspect(selection) {
    this.selected = selection;
    $('inspect').hidden = !selection;
    if (selection) this.details();
  }
  details() {
    const { i, site } = this.selected,
      g = this.g,
      info = (site ? sites : layers)[i];
    const level = (site ? g.company : g.levels)[i],
      cost = g.cost(i, site);
    const locked = !site && i > g.count;
    const matches = site
      ? ''
      : threats
          .filter((threat) => threat.counters.includes(i))
          .map((t) => t.name)
          .join(', ');
    const other = site ? [null, 3, 4, 5, null][i] : [null, null, null, 1, 2, 3, null, null][i];
    const status = locked
      ? 'Requires ' + layers[i - 1].name
      : !cost
        ? 'Maximum level'
        : (level ? (site ? 'Expand' : 'Upgrade') : 'Build') + ' · ' + money(cost);
    const related =
      other == null
        ? ''
        : `<button data-index="${other}" data-other="${site ? 'layer' : 'site'}">${(site ? layers : sites)[other].name} ›</button>`;
    set(
      'inspect',
      `${tool('dismiss', 'close', 'Close panel')}<small>${site ? 'Company' : 'Layer ' + pad(i + 1)} · Level ${level}/3</small>
      <h3 style="color:${info.color || '#42eecb'}">${info.title || info.name}</h3>
      <p>${info.benefit || info.description}</p>
      ${site ? '' : '<p><b>Specialty</b> · ' + matches + '</p>'}
      ${!site && cost ? '<p>Next level · ' + (12 + 9 * level) + ' damage per shot · 1.7× against matching threats</p>' : ''}
      <button class="primary" id="buy" ${locked || !cost || g.cash < cost ? 'disabled' : ''}>${status}</button>
      ${related}`,
    );
  }
  open(key) {
    this.g.modal = key;
    this.syncModal();
  }
  close() {
    if (this.g.incident || this.g.ended) return;
    if (this.g.modal) this.g.modal = null;
    else this.g.paused = false;
    this.syncModal();
  }
  modalClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (['close', 'resume'].includes(b.id)) this.close();
    if (b.dataset.page) this.open(b.dataset.page);
    if (b.dataset.choice) this.g.choose(+b.dataset.choice);
    if (b.id === 'restart') {
      this.inspect(null);
      this.g.reset(this.g.mode);
      $('cards').scrollLeft = 0;
      this.guide = true;
    }
    this.syncModal();
  }
  logs(n = 50) {
    return this.g.logs
      .slice(0, n)
      .map(
        (o) =>
          `<div class="entry ${o.icon}">${icon(o.icon)}<span>${o.message}</span><time>${pad(Math.floor(o.time / 60))}:${pad(Math.floor(o.time % 60))}</time></div>`,
      )
      .join('');
  }
  syncModal() {
    const g = this.g,
      modal = $('modal');
    const key = g.ended ? g.phase : g.incident ? 'event' : g.modal || (g.paused ? 'paused' : null);
    if (key === this.dialog) return;
    this.dialog = key;
    if (!key) {
      modal.close();
      return;
    }
    this.world?.keys.clear();
    const heading = (title) => close + '<h3>' + title + '</h3>';
    const restart = '<button class="primary" id="restart">Start new company</button>';
    const records =
      '<p>Best score ' +
      g.best.score.toLocaleString('en-IN') +
      ' · Highest wave ' +
      g.best.wave +
      '/10</p>';
    const row = (a, b) => `<label>${a}<strong>${b}</strong></label>`;
    const content = {
      paused: () =>
        heading('Paused') +
        '<p>Wave ' +
        g.wave +
        ' / 10 · ' +
        g.mode +
        '</p><button class="primary" id="resume">Resume game</button><button data-page="settings">Settings</button><button data-page="confirm">Restart game</button>',
      confirm: () =>
        heading('Restart this run?') +
        '<p>Your current company will be reset. Your records will be kept.</p>' +
        restart,
      history: () => heading('Live feed') + this.logs(),
      help: () =>
        heading('How to play') +
        `<p>Survive 10 waves. Keep both company health and data integrity above zero. Stop the Mega-Breach before it reaches the vault.</p>
        <h4>Build &amp; earn</h4><p>Select the Firewall card and build it. Install layers in order, then upgrade their firepower. Tap campus buildings to expand. Traffic earns cash and reputation during waves. Reputation boosts revenue.</p>
        <h4>Defend</h4><p>Defenses fire automatically. Use Pulse for 50 energy to damage all active threats. Incidents pause the action until you decide. Change difficulty in Settings before wave 1.</p>
        <h4>Controls</h4><p>Drag to orbit, pinch or scroll to zoom. Right-drag, two-finger drag or use WASD / arrows to pan. R resets the view. Space pauses, 1–3 change speed and M toggles sound.</p>${records}`,
      threatInfo: () =>
        heading('Wave ' + g.wave) +
        '<p>Specialists deal 70% extra damage.</p>' +
        [...g.plan.types, ...(g.wave === 10 ? [10] : [])]
          .map((id) =>
            row(threats[id].name, threats[id].counters.map((i) => layers[i].name).join(' · ')),
          )
          .join(''),
      settings: () =>
        heading('Settings') +
        `<label>Difficulty<select id="mode" ${g.wave !== 1 || g.phase !== 'build' ? 'disabled' : ''}>${Object.keys(
          difficulty,
        )
          .map((x) => '<option>' + x + '</option>')
          .join('')}</select></label>
        <label>Quality<select id="quality"><option>Low</option><option>Medium</option><option>High</option><option>Ultra</option></select></label>
        ${['Music', 'SFX'].map((s, i) => '<label>' + s + '<input aria-label="' + s + '" type="range" min="0" max="1" step=".01" id="slider' + i + '" value="' + this.audio.levels[i] + '"></label>').join('')}
        <p>Difficulty locks when the first wave starts. Ultra enables bloom on supported devices.</p>${records}<button data-page="confirm">Restart game</button>`,
      event: () =>
        `<small>${g.levels[6] ? 'SIEM alert' : 'Security incident'} · ${money(g.cash)}</small><h3>${g.incident.title}</h3><p>${g.incident.body}</p>` +
        g.incident.options
          .map(
            ([label, desc, delta], i) =>
              `<button class="option" data-choice="${i}" ${g.cash + (delta.cash || 0) < 0 ? 'disabled' : ''}>${label}<span>${desc}</span></button>`,
          )
          .join(''),
    };
    modal.innerHTML = g.ended
      ? `<small>${g.phase === 'won' ? 'Victory' : 'Defeat'} · ${g.mode}</small><h3>${g.phase === 'won' ? 'Fortress secured' : g.health ? 'Data compromised' : 'Company offline'}</h3>
      ${row('Wave', g.wave + '/10') + row('Score', g.score.toLocaleString('en-IN')) + row('Revenue & bonuses', money(g.earned)) + row('Balance', money(g.cash)) + row('Blocked / breached', g.blocks + ' / ' + g.breaches) + row('Security', g.count + '/8') + records + restart}`
      : content[key]();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    if (key === 'settings') {
      $('mode').value = g.mode;
      $('mode').onchange = (e) => {
        g.mode = e.target.value;
        g.rules = difficulty[g.mode];
      };
      $('quality').value = this.world.quality;
      $('quality').onchange = (e) => this.world.setQuality(e.target.value);
      [0, 1].forEach((i) => ($('slider' + i).oninput = (e) => this.audio.volume(i, +e.target.value)));
    }
  }
  radar() {
    const ctx = $('map').getContext('2d'),
      g = this.g;
    ctx.clearRect(0, 0, 300, 300);
    ctx.save();
    ctx.translate(150, 150);
    ctx.strokeStyle = '#42dff457';
    ctx.lineWidth = 2;
    for (const r of [48, 94, 144]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#54ccff45';
      ctx.fillRect(-1, -144, 2, 288);
    }
    ctx.rotate(Math.PI + g.time * 0.92);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(19,246,203,' + i / 115 + ')';
      ctx.rotate(0.023);
      ctx.fillRect(0, -142, 2, 142);
    }
    ctx.fillStyle = '#56ffcf';
    ctx.fillRect(0, -144, 3.4, 144);
    ctx.restore();
    for (const p of [...sites, ...g.pool.filter((o) => o.active)]) {
      ctx.beginPath();
      ctx.arc(150 + p.x * 11, 150 + p.z * 11, p.enemy ? 10 : p.name ? 7 : 4, 0, Math.PI * 2);
      ctx.fillStyle = p.enemy ? '#ff5449' : p.name ? '#71daff' : '#39ffc0';
      ctx.fill();
    }
  }
  render() {
    const g = this.g,
      active = g.active,
      build = g.phase === 'build';
    $('radar').hidden = !!this.selected && innerWidth > 700;
    this.syncModal();
    if (this.selected) this.details();
    [money(g.cash), g.health, g.data + '%', Math.floor(g.energy), g.count + '<small>/8</small>'].forEach(
      (v, i) => {
        set('v' + i, String(v));
        if (i) set('m' + i, meter([0, g.health, g.data, g.energy, g.count * 12.5][i], 'inherit'));
      },
    );
    set('waveNum', icon('wave') + ' Wave ' + pad(g.wave) + ' <small>/ 10</small>');
    set('phase', build ? 'Build phase' : g.ended ? 'Finished' : 'Incoming');
    $('phase').classList.toggle('danger', !build);
    set(
      'progress',
      Array.from(
        { length: 10 },
        (_, i) =>
          '<i class="' + (i < g.wave - 1 ? 'done' : i === g.wave - 1 ? 'current' : '') + '"></i>',
      ).join(''),
    );
    set(
      'launch',
      build
        ? icon('play') + ' Start wave'
        : icon('alert') + ' Threats · ' + Math.max(0, Math.ceil(g.plan.seconds - g.elapsed)) + 's',
    );
    $('launch').classList.toggle('running', !build);
    set('threats', active.length + ' active');
    set('entries', this.logs(3));
    set('rep', icon('star') + ' Reputation <b>' + g.rep + '</b>');
    $('pulse').disabled = build || g.energy < 50 || !active.length;
    $('flash').style.opacity = g.alert * 0.44;
    document
      .querySelectorAll('[data-speed]')
      .forEach((b) => b.classList.toggle('active', +b.dataset.speed === g.speed));
    this.buttons.forEach((b, i) => {
      const level = g.levels[i];
      b.classList.toggle('locked', i > g.count);
      b.classList.toggle('ready', i === g.count);
      b.classList.toggle('owned', !!level);
      b.classList.toggle('selected', !!this.selected && !this.selected.site && this.selected.i === i);
      const state = level ? 'Lv ' + level : i > g.count ? icon('lock') : '';
      const price = level === 3 ? 'MAX' : money(g.cost(i));
      if (b._state !== state) {
        b.querySelector('.state').innerHTML = state;
        b._state = state;
      }
      if (b._price !== price) {
        b.querySelector('.cost').textContent = price;
        b._price = price;
      }
    });
    $('hint').hidden = !this.guide || g.wave !== 1 || !!this.selected || g.elapsed > 12;
    set(
      'hint',
      icon('shield') +
        (g.count
          ? build
            ? 'Start wave 1 when ready'
            : 'Use Pulse to stop incoming attacks'
          : 'Build the Firewall to protect your network') +
        icon('close'),
    );
    const boss = active.find((p) => p.type.id === 10);
    $('boss').hidden = !boss;
    if (boss) set('boss', 'Mega-Breach' + meter((boss.hp / boss.max) * 100, '#ff625a'));
    this.radar();
  }
}
