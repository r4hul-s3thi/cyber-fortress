import { Sound } from './audio.js';
import { Game } from './game.js';
import { UI } from './ui.js';

async function start() {
  const { World } = await import('./world.js');
  const audio = new Sound();
  let world;
  const game = new Game((name, data) => {
    audio.effect(name);
    world?.effect(name, data);
  });
  const ui = new UI(game, audio);
  world = ui.world = new World(document.getElementById('world'), game, (selection) =>
    ui.inspect(selection),
  );
  document.getElementById('boot').remove();
  for (const key of ['pointerdown', 'keydown']) {
    document.addEventListener(
      key,
      (e) => {
        audio.unlock();
        if (e.target.closest('button')) audio.effect('click');
      },
      { capture: true },
    );
  }
  const resize = new ResizeObserver(() => {
    world.resize();
    world.composer?.setSize(world.canvas.clientWidth, world.canvas.clientHeight);
  });
  resize.observe(world.canvas);
  let last = performance.now(),
    accumulator = 0,
    frame = 0;
  const fixed = 1 / 60;
  function tick(now) {
    const elapsed = Math.min(0.15, Math.max(0, (now - last) / 1000));
    last = now;
    const before = game.time;
    accumulator += elapsed * game.speed;
    while (accumulator >= fixed) {
      game.step(fixed);
      accumulator -= fixed;
    }
    audio.score(game);
    world.render(elapsed, game.phase === 'won' ? elapsed : game.time - before);
    ui.render();
    frame = requestAnimationFrame(tick);
  }
  tick(last);
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    cancelAnimationFrame(frame);
    resize.disconnect();
    audio.dispose();
    world.dispose();
  });
}
start().catch((error) => {
  console.error(error);
  const boot =
    document.getElementById('boot') || document.body.appendChild(document.createElement('div'));
  boot.id = 'boot';
  boot.textContent =
    'Could not start Cyber Fortress. Use a WebGL 2 browser and check your internet connection to jsDelivr, then refresh.';
});
