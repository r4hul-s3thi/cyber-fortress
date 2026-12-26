import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { layers, sites, paths } from './attacks.js';
import { money } from './game.js';

const TAU = Math.PI * 2,
  V = T.Vector3;
const C = {
  grass: 0x5ec73e,
  leaf: 0x219c64,
  lime: 0x9cd84d,
  curb: 0xc0dbe4,
  road: 0x344968,
  wall: 0xe5f6ff,
  navy: 0x132d53,
  metal: 0x536d91,
  dark: 0x0c1931,
  blue: 0x1278d2,
  glass: 0x1076af,
  aqua: 0x07ecff,
  purple: 0xa36bff,
  mint: 0x22ffb8,
  gold: 0xffbc28,
};
const quality = { Low: [1, 0], Medium: [1.35, 1024], High: [1.75, 2048], Ultra: [2, 3072] };
const clamp = T.MathUtils.clamp;
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function gradient(ctx, w, h, colors) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function emblem(ctx, w, h) {
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / 100, h / 100);
  ctx.strokeStyle = '#46ffff';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(37, -30);
  ctx.lineTo(35, 5);
  ctx.quadraticCurveTo(32, 27, 0, 44);
  ctx.quadraticCurveTo(-32, 27, -35, 5);
  ctx.lineTo(-37, -30);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.fillRect(-20, -12, 10, 23);
  ctx.fillRect(-5, -25, 10, 43);
  ctx.fillRect(10, -6, 10, 17);
}

// Batch static primitives per selectable object. Moving parts stay independent.
class Kit {
  constructor() {
    this.shapes = {
      box: new T.BoxGeometry(),
      round: new T.CylinderGeometry(1, 1, 1, 48),
      tree: new T.DodecahedronGeometry(),
      cone: new T.ConeGeometry(1, 1, 8),
      ball: new T.SphereGeometry(1, 16, 12),
      plane: new T.PlaneGeometry(),
    };
    this.solid = new T.MeshStandardMaterial({ roughness: 0.72 });
    this.lit = new T.MeshBasicMaterial({ toneMapped: false });
    this.mats = new Set([this.lit, this.solid]);
    this.maps = new Set();
  }
  material(color, options = {}, basic = false) {
    const m = basic
      ? new T.MeshBasicMaterial({ color, toneMapped: false, ...options })
      : new T.MeshStandardMaterial({ color, roughness: 0.47, ...options });
    this.mats.add(m);
    if (m.map) this.maps.add(m.map);
    return m;
  }
  mesh(parent, shape, mat, x, y, z, w = 1, h = 1, d = 1) {
    const m = new T.Mesh(this.shapes[shape] || shape, mat);
    parent.add(m);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = m.receiveShadow = !!mat.isMeshStandardMaterial && !mat.transparent;
    return m;
  }
  part(parent, shape, color, x, y, z, w, h, d, bright = false) {
    const m = this.mesh(parent, shape, bright ? this.lit : this.solid, x, y, z, w, h, d);
    m.userData.tint = color;
    return m;
  }
  box(p, c, ...args) {
    return this.part(p, 'box', c, ...args);
  }
  disk(p, c, x, y, z, r, h, lit = false) {
    return this.part(p, 'round', c, x, y, z, r, h, r, lit);
  }
  ring(p, c, x, y, z, r, width = 0.04) {
    const key = 'ring' + (width / r).toFixed(3);
    this.shapes[key] ??= new T.TorusGeometry(1, width / r, 6, 64);
    const m = this.part(p, key, c, x, y, z, r, r, r, true);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  batch(parent) {
    const batches = new Map();
    for (const m of [...parent.children]) {
      if (m.userData.tint === undefined) continue;
      const key = m.material.id + '_' + m.geometry.id;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(m);
    }
    for (const objects of batches.values()) {
      const first = objects[0];
      const inst = new T.InstancedMesh(first.geometry, first.material, objects.length);
      inst.castShadow = inst.receiveShadow = first.castShadow;
      objects.forEach((obj, i) => {
        obj.updateMatrix();
        inst.setMatrixAt(i, obj.matrix);
        inst.setColorAt(i, new T.Color(obj.userData.tint));
        parent.remove(obj);
      });
      parent.add(inst);
    }
  }
}

export class World {
  constructor(canvas, game, inspect) {
    this.game = game;
    this.canvas = canvas;
    this.kit = new Kit();
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.13;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(35, 1, 0.25, 230);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.09,
      minDistance: 9,
      maxDistance: 95,
      minPolarAngle: 0.24,
      maxPolarAngle: 1.39,
      screenSpacePanning: false,
    });
    this.keys = new Set();
    this.animated = [];
    this.picks = [];
    this.labels = [];
    this.effects = [];
    this.seed = 7845;
    this.light();
    this.landscape();
    this.campus();
    this.buildings();
    this.security();
    this.traffic();
    this.bind(inspect);
    this.resize(true);
    this.setQuality(innerWidth < 750 ? 'Medium' : 'High');
  }
  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  light() {
    this.scene.fog = new T.Fog(0xaadfff, 32, 69);
    this.hemi = new T.HemisphereLight(0xfffaff, 0x9bb2ea, 1.65);
    const sun = (this.sun = new T.DirectionalLight(0xfff2d3, 2.45));
    sun.position.set(-10, 19, 9);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, bottom: -19, top: 19, near: 0.1, far: 60 });
    sun.shadow.normalBias = 0.024;
    sun.shadow.bias = -0.00018;
    this.scene.add(sun, this.hemi);
    const sky = canvasMap(4, 512, (ctx, w, h) =>
      gradient(ctx, w, h, ['#398dfa', '#a0e5ff', '#e4f9ff', '#90daff']),
    );
    this.kit.maps.add(sky);
    this.scene.background = sky;
    this.night = 0;
  }
  landscape() {
    const k = this.kit,
      background = group(this.scene);
    const rand = () => this.random();
    // A second city below the playable island, separated by waterways.
    k.box(background, 0x5bbce3, 0, -8, 0, 190, 1, 190);
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++) {
        if ((Math.abs(i) < 2 && Math.abs(j) < 2) || i === -3 || j === 3) continue;
        const x = i * 9,
          z = j * 8;
        k.box(background, 0x82b9d0, x, -7.45, z, 8.6, 0.6, 7.6);
        k.box(background, 0x97d3cd, x, -7.1, z, 7.6, 0.15, 6.6);
        const far = Math.hypot(x, z);
        for (let n = -1; n <= 1; n += 2) {
          const h = 1 + rand() * Math.min(21, Math.max(3, far * 0.49 - 6));
          const c = [0x81b4d7, 0x88b8de, 0x609ac5, 0x709fc0][Math.floor(rand() * 4)];
          k.box(background, c, x + 2 * n, h / 2 - 7, z, 3.2, h, 4.5);
          k.box(background, 0xb7dbf3, x + 2 * n, h - 7, z, 3.3, 0.22, 4.6);
          if (rand() > 0.5) k.box(background, c, x + 2 * n, h - 6.6, z, 2, 0.8, 2);
          for (let y = 1; y < h - 0.5; y += 1.35)
            k.box(background, 0x518db7, x + 2 * n, y - 7, z, 3.24, 0.56, 4.54);
        }
      }
    k.batch(background);
    background.traverse((m) => {
      m.castShadow = m.receiveShadow = false;
    });
    this.city = background;
    const clouds = group(this.scene);
    this.clouds = clouds;
    for (let i = 0; i < 36; i++) {
      const a = rand() * TAU,
        r = 28 + rand() * 46,
        y = 3 + rand() * 11;
      for (let j = -2; j <= 2; j++)
        k.part(
          clouds,
          'tree',
          0xf6feff,
          Math.cos(a) * r + j * 1.7,
          y,
          Math.sin(a) * r,
          2.6,
          2.4 - Math.abs(j) * 0.72,
          2.6,
        );
    }
    k.batch(clouds);
    clouds.children.forEach((m) => {
      m.castShadow = false;
    });
    this.animated.push((t) => (clouds.rotation.y = t * 0.002));
  }
  campus() {
    const k = this.kit,
      p = group(this.scene),
      b = (...args) => k.box(p, ...args);
    // Stepped foundation with chamfered corners.
    const corners = [
      [-11, -10],
      [11, -10],
      [13, -8],
      [13, 8],
      [11, 10],
      [-11, 10],
      [-13, 8],
      [-13, -8],
    ];
    const shape = new T.Shape(corners.map(([x, z]) => new T.Vector2(x, z)));
    const slab = (k.shapes.slab = new T.ExtrudeGeometry(shape, {
      depth: 1,
      bevelSize: 0.1,
      bevelThickness: 0.08,
      bevelSegments: 2,
    }));
    slab.rotateX(-Math.PI / 2);
    for (const [color, y, h, scale] of [
      [C.dark, -2.2, 0.75, 0.965],
      [C.blue, -1.47, 0.12, 0.98],
      [C.navy, -1.35, 1, 1],
      [C.curb, -0.36, 0.25, 1],
      [C.grass, -0.1, 0.1, 0.993],
    ]) {
      k.mesh(p, slab, k.material(color), 0, y, 0, scale, h, scale);
    }
    for (let i = -10; i <= 10; i += 2) {
      b(C.metal, i, -0.9, 10.11, 1.92, 0.85, 0.06);
      b(C.aqua, i, -0.68, 10.15, 1.35, 0.065, 0.04, true);
      if (Math.abs(i) < 8) {
        b(C.metal, 13.11, -0.9, i, 0.06, 0.85, 1.92);
        b(C.aqua, 13.15, -0.68, i, 0.04, 0.065, 1.35, true);
      }
    }
    // Perimeter streets, sidewalks, pedestrian crossings and lane markings.
    for (const sign of [-1, 1]) {
      b(C.curb, 0, 0.03, sign * 8.48, 22.6, 0.07, 2);
      b(C.road, 0, 0.075, sign * 8.48, 23.35, 0.05, 1.52);
      b(C.curb, sign * 11.25, 0.03, 0, 2, 0.07, 16.9);
      b(C.road, sign * 11.25, 0.077, 0, 1.52, 0.05, 17.25);
      for (let i = -10; i <= 10; i++) b(C.wall, i, 0.108, sign * 8.48, 0.5, 0.012, 0.045);
      for (let i = -7; i <= 7; i++) b(C.wall, sign * 11.25, 0.108, i, 0.045, 0.012, 0.5);
      for (let i = -3; i <= 3; i++)
        for (const side of [-1, 1])
          b(C.wall, side * 9.5, 0.11, sign * 8.48 + i * 0.2, 0.48, 0.015, 0.105);
      b(C.road, sign * 11.18, 0.075, 8.43, 1.63, 0.06, 1.62);
    }
    for (const { x, z } of sites.slice(1)) {
      const w = x === -1 ? 7.8 : 5.5,
        d = x === -1 ? 6 : 5;
      b(C.curb, x, 0.05, z, w, 0.15, d);
    }
    b(C.curb, 0, 0.04, 2, 20, 0.1, 1.42);
    b(C.curb, -3, 0.05, 4.6, 1.72, 0.1, 5);
    b(C.curb, 0, 0.04, 0.8, 1.6, 0.1, 2);
    for (let i = -9; i < 10; i++) b(0x97b5c8, i, 0.095, 2, 0.024, 0.01, 1.4);
    const road = (a, bp, y, w, h, color, lit = false) => {
      const dx = bp.x - a.x,
        dz = bp.z - a.z;
      b(
        color,
        (bp.x + a.x) / 2,
        y,
        (bp.z + a.z) / 2,
        w,
        h,
        Math.hypot(dx, dz) + w * 0.48,
        lit,
      ).rotation.y = Math.atan2(dx, dz);
    };
    const seen = new Set();
    for (const path of [
      ...paths.slice(1),
      [
        { x: 4, z: 2 },
        { x: 4, z: -5 },
        { x: 7, z: -5 },
      ],
    ]) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          end = path[i],
          key = [a.x, a.z, end.x, end.z].join();
        if (seen.has(key)) continue;
        seen.add(key);
        road(a, end, 0.149, 0.62, 0.13, C.navy);
        road(a, end, 0.22, 0.33, 0.02, 0x0475c2, true);
        road(a, end, 0.236, 0.125, 0.02, 0x46ffff, true);
        k.disk(p, C.navy, a.x, 0.19, a.z, 0.44, 0.1);
        k.disk(p, C.aqua, a.x, 0.251, a.z, 0.24, 0.03, true);
      }
    }
    const rand = () => this.random();
    const tree = (x, z, s = 1) => {
      b(0x674943, x, 0.52 * s, z, 0.16 * s, 1.04 * s, 0.16 * s);
      if (rand() > 0.55) {
        for (let i = 0; i < 3; i++)
          k.part(
            p,
            'cone',
            [0x138456, 0x24a95d, 0x62ce56][i],
            x,
            (0.95 + i * 0.46) * s,
            z,
            (0.78 - i * 0.14) * s,
            1.44 * s,
            (0.78 - i * 0.14) * s,
          );
      } else {
        const c = [0x54bf39, 0x1bab66, 0x83cd39, 0x2ca94b][Math.floor(rand() * 4)];
        for (const [dx, y, r] of [
          [0, 1.5, 0.82],
          [-0.43, 1.27, 0.49],
          [0.42, 1.21, 0.55],
        ])
          k.part(p, 'tree', c, x + dx * s, y * s, z, r * s, r * 1.14 * s, r * s).rotation.y = rand() * 5;
      }
      k.disk(p, 0x4eaf59, x, 0.018, z, 0.62 * s, 0.018);
    };
    for (let i = 0; i < 21; i++) {
      const x = -10 + i;
      if (x < -5 || x > 3) tree(x, -7.25 + rand() * 0.59, 0.58 + rand() * 0.68);
      if (x < -5 || x > 4) tree(x, 6.92 + rand() * 0.5, 0.45 + rand() * 0.58);
      if (i < 15) for (const sign of [-1, 1]) tree(sign * 12.48, -7 + i, 0.41 + rand() * 0.48);
    }
    for (const [x, z] of [
      [-9, -5],
      [-7, -5.7],
      [-6, -3],
      [-6, -2],
      [-9, 4],
      [-8, 5],
      [-6.6, 4.2],
      [3, -6],
      [3, -2],
      [6, -1],
      [10, -0.3],
      [5.5, 5.6],
      [-0.6, 5],
    ])
      tree(x, z, 0.8 + rand() * 0.57);
    for (let i = 0; i < 155; i++) {
      const x = rand() * 20 - 10,
        z = rand() * 14 - 7;
      if ((z > 3.2 && (x < -5.5 || (x > -0.9 && x < 4.8 && z < 5.4))) || (x < -5 && z < -4)) {
        k.part(p, 'tree', rand() > 0.4 ? C.leaf : C.lime, x, 0.16, z, 0.34, 0.32, 0.3);
        for (let n = 0; n < 3; n++)
          b(0xffed8d, x + rand() * 0.42, 0.42, z + rand() * 0.3, 0.085, 0.085, 0.085);
      }
    }
    for (const x of [-10, -5, 0, 5, 10])
      for (const z of [-7.6, 7.6]) {
        b(C.navy, x, 0.8, z, 0.075, 1.6, 0.075);
        b(C.navy, x, 1.63, z + Math.sign(z) * 0.2, 0.095, 0.1, 0.56);
        b(0xfff0b1, x, 1.56, z + Math.sign(z) * 0.35, 0.12, 0.07, 0.32, true);
      }
    for (const [x, z, c, rot] of [
      [6, 8.8, 0xffb624, 0],
      [-7, 8.2, 0xe4ffff, 0],
      [11, 1, 0x00c8ff, 1],
      [-11, -3, 0xff6668, 1],
      [2, -8.2, C.wall, 0],
    ]) {
      const car = group(p, x, 0, z);
      car.rotation.y = (rot * Math.PI) / 2;
      k.box(car, c, 0, 0.35, 0, 1.25, 0.29, 0.58);
      k.box(car, C.navy, 0, 0.54, 0, 0.78, 0.24, 0.55);
      k.box(car, c, 0, 0.68, 0, 0.73, 0.07, 0.56);
      for (const side of [-1, 1]) {
        k.disk(car, C.dark, side * 0.4, 0.28, 0, 0.155, 0.65).rotation.x = Math.PI / 2;
        k.box(car, 0xfff5bc, 0.63, 0.39, 0.19 * side, 0.04, 0.1, 0.13, true);
      }
      k.batch(car);
    }
    // Pedestrians walk between the entrance, garden and server room.
    for (const [x, z, len, color] of [
      [-8.6, 3, 3.1, 0x04a5ff],
      [0.48, 3.23, 3.38, 0xff8f27],
      [5.48, 5.95, 2.9, 0x9946f6],
    ]) {
      const walker = group(p, x, 0.13, z);
      k.box(walker, color, 0, 0.62, 0, 0.38, 0.42, 0.27);
      k.box(walker, 0xffb979, 0, 0.99, 0, 0.33, 0.33, 0.32);
      k.box(walker, C.dark, 0, 1.15, -0.03, 0.4, 0.14, 0.38);
      k.box(walker, C.wall, -0.07, 0.68, 0.15, 0.085, 0.127, 0.02);
      const limbs = [];
      for (const side of [-1, 1]) {
        const leg = group(walker, side * 0.11, 0.43, 0);
        k.box(leg, C.navy, 0, -0.19, 0, 0.14, 0.38, 0.19);
        k.box(leg, C.dark, 0, -0.38, 0.046, 0.17, 0.08, 0.23);
        const arm = group(walker, side * 0.232, 0.79, 0);
        k.box(arm, color, 0, -0.12, 0, 0.11, 0.26, 0.17);
        k.box(arm, 0xffb979, 0, -0.3, 0, 0.115, 0.16, 0.12);
        k.batch(leg);
        k.batch(arm);
        limbs.push({ arm, leg, side });
      }
      k.batch(walker);
      this.animated.push((t) => {
        const phase = (t * 0.91 + x + 20) % (2 * len);
        walker.position.x = x + Math.min(phase, len * 2 - phase);
        walker.rotation.y = phase < len ? 1.44 : -1.44;
        walker.position.y = 0.106 + Math.abs(Math.sin(t * 7 + x)) * 0.043;
        for (const { arm, leg, side } of limbs) {
          arm.rotation.x = side * Math.sin(t * 7 + x) * 0.43;
          leg.rotation.x = -arm.rotation.x;
        }
      });
    }
    k.batch(p);
  }
  selectable(obj, site, i) {
    const g = group(this.scene, obj.x, 0, obj.z);
    g.userData.pick = { site, i };
    this.picks.push(g);
    if (site) {
      const el = document.createElement('button');
      el.className = 'tag';
      el.innerHTML = '<i></i>' + obj.name;
      el.style.setProperty('--color', ['#4edfff', '#49ffb8', '#d69aff', '#ffcf57', '#3ff5ef'][i]);
      el.dataset.site = i;
      document.getElementById('labels').append(el);
      this.labels.push({ el, obj, g });
    }
    return g;
  }
  buildings() {
    const k = this.kit;
    const glazing = canvasMap(256, 256, (ctx, w, h) => {
      gradient(ctx, w, h, ['#74ddff', '#128ad3', '#164f98', '#092959']);
      ctx.fillStyle = '#d1f8ff45';
      for (const x of [20, 56, 220]) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 27, 0);
        ctx.lineTo(x - 110, h);
        ctx.lineTo(x - 137, h);
        ctx.fill();
      }
      ctx.fillStyle = '#99edff';
      ctx.fillRect(0, 0, 256, 5);
    });
    this.glass = k.material(0xffffff, {
      map: glazing,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      metalness: 0.08,
      roughness: 0.18,
    });
    this.build = sites.map((obj, i) => {
      const p = this.selectable(obj, true, i);
      if (i === 0) this.gateway(p);
      if (i === 1 || i === 2) this.office(p, i === 1);
      if (i === 3) this.vault(p);
      if (i === 4) this.server(p);
      k.batch(p);
      const additions = [];
      for (let n = 0; n < 2; n++) {
        const a = group(p);
        if (i === 0) k.ring(a, C.aqua, 0, 0.6 + n * 0.22, 0, 2.21 + n * 0.12, 0.055);
        if (i === 1) {
          const team = group(a, 1.86, 0.34 + n * 1.73, 1.65);
          this.desk(team, 0, 0, n + 2);
          k.batch(team);
          this.antenna(a, 2.4 - n * 0.55, 5.74, -1.41, 1.3 + n * 0.68);
        }
        if (i === 2) this.antenna(a, -1 + n * 0.64, 2.75, -1, 1.45 + n * 0.48);
        if (i === 3) k.ring(a, C.gold, 0, 1.42 + n * 0.65, 0, 2.17, 0.085);
        if (i === 4) this.rack(a, -0.58 + n * 1.16, 1.32);
        k.batch(a);
        a.visible = false;
        additions.push(a);
      }
      return { p, additions };
    });
  }
  antenna(p, x, y, z, h) {
    const k = this.kit;
    k.disk(p, C.navy, x, y + 0.16, z, 0.22, 0.32);
    k.disk(p, C.wall, x, y + h / 2, z, 0.048, h);
    const light = k.mesh(p, 'ball', k.material(0xff3535, {}, true), x, y + h, z, 0.11, 0.11, 0.11);
    this.animated.push((t) => {
      const alarm = this.game.alert > 0;
      light.scale.setScalar((alarm ? 0.2 : 0.091) * (1.15 + 0.38 * Math.sin(t * (alarm ? 17 : 4))));
      light.material.color.set(alarm ? 0xff0000 : 0xff5757);
    });
  }
  gateway(p) {
    const k = this.kit;
    for (const [y, r, h, c] of [
      [0.24, 2.33, 0.44, C.navy],
      [0.49, 2.2, 0.11, C.aqua],
      [0.68, 2.17, 0.32, C.metal],
      [0.86, 1.93, 0.11, C.dark],
      [0.95, 1.54, 0.12, C.blue],
    ])
      k.disk(p, c, 0, y, 0, r, h, c === C.aqua);
    for (const r of [1.1, 1.56, 1.85]) k.ring(p, C.aqua, 0, 1, 0, r, 0.04);
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16;
      k.box(p, C.wall, Math.sin(a) * 2, 0.92, Math.cos(a) * 2, 0.34, 0.1, 0.22).rotation.y = a;
    }
    const globe = group(p, 0, 2.67, 0);
    const texture = canvasMap(768, 384, (ctx, w, h) => {
      gradient(ctx, w, h, ['#55faff', '#0c99f2', '#064fb6', '#23edff']);
      ctx.strokeStyle = '#5fffff';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < w; i += 32) {
        ctx.strokeRect(i, 0, 1, h);
        ctx.strokeRect(0, i, w, 1);
      }
      ctx.fillStyle = '#9fffff';
      const continents = [
        [
          [0.06, 0.2],
          [0.2, 0.1],
          [0.36, 0.16],
          [0.34, 0.32],
          [0.23, 0.42],
          [0.24, 0.51],
          [0.13, 0.36],
        ],
        [
          [0.24, 0.49],
          [0.3, 0.47],
          [0.37, 0.56],
          [0.29, 0.83],
          [0.25, 0.62],
        ],
        [
          [0.45, 0.35],
          [0.55, 0.32],
          [0.62, 0.49],
          [0.54, 0.72],
          [0.49, 0.55],
          [0.43, 0.5],
        ],
        [
          [0.43, 0.28],
          [0.55, 0.11],
          [0.74, 0.14],
          [0.88, 0.25],
          [0.75, 0.49],
          [0.69, 0.36],
          [0.64, 0.48],
          [0.55, 0.29],
        ],
        [
          [0.78, 0.67],
          [0.85, 0.58],
          [0.91, 0.72],
          [0.79, 0.77],
        ],
      ];
      for (const points of continents) {
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x * w, y * h));
        ctx.fill();
      }
    });
    k.shapes.globe = new T.SphereGeometry(1.42, 48, 32);
    k.mesh(globe, 'globe', k.material(0xffffff, { map: texture }, true), 0, 0, 0);
    const orbit = k.ring(p, 0x85ffff, 0, 2.63, 0, 1.82, 0.026);
    orbit.rotation.x = 1.1;
    orbit.rotation.y = 0.37;
    const satellite = k.mesh(
      globe,
      'ball',
      k.material(0xffffff, {}, true),
      1.68,
      0,
      0,
      0.087,
      0.087,
      0.087,
    );
    this.animated.push((t) => {
      globe.rotation.y = t * 0.32;
      globe.position.y = 2.68 + 0.084 * Math.sin(t * 2);
      satellite.position.y = Math.sin(t) * 0.46;
    });
  }
  desk(p, x, z, n) {
    const k = this.kit;
    k.box(p, C.wall, x, 0.55, z, 1.33, 0.09, 0.62);
    for (const side of [-1, 1]) k.box(p, C.metal, x + side * 0.55, 0.27, z, 0.075, 0.54, 0.54);
    k.box(p, C.dark, x, 0.85, z + 0.16, 0.65, 0.45, 0.09);
    k.box(p, C.aqua, x, 0.85, z + 0.214, 0.54, 0.34, 0.02, true);
    for (let i = 0; i < 3; i++)
      k.box(p, C.blue, x - 0.065, 0.93 - i * 0.075, z + 0.23, 0.32 - i * 0.048, 0.027, 0.012, true);
    const worker = group(p, x, 0.38, z - 0.42);
    k.box(worker, [0x2586ff, 0xff9160, 0x7b56ee, 0x2cd89a][n % 4], 0, 0.37, 0, 0.41, 0.52, 0.34);
    k.box(worker, 0xf0ac76, 0, 0.79, 0, 0.36, 0.38, 0.35);
    k.box(worker, C.dark, 0, 0.96, -0.02, 0.4, 0.17, 0.41);
    k.box(worker, C.navy, 0, 0.1, 0, 0.46, 0.17, 0.45);
    for (const side of [-1, 1]) k.box(worker, 0xe39667, 0.23 * side, 0.38, 0.16, 0.12, 0.13, 0.49);
    k.batch(worker);
    this.animated.push((t) => (worker.rotation.x = Math.sin(t * 3 + n) * 0.086));
  }
  office(p, hq) {
    const k = this.kit,
      w = hq ? 6.3 : 4.5,
      d = hq ? 4.4 : 3.55,
      floors = hq ? 3 : 1,
      h = hq ? 1.73 : 2.23;
    const light = hq ? C.aqua : C.purple;
    k.box(p, C.navy, 0, 0.22, 0, w + 0.48, 0.28, d + 0.48);
    const top = 0.34 + h * floors;
    for (let i = 0; i < floors; i++) {
      const y = 0.34 + i * h;
      k.box(p, C.navy, 0, y + h * 0.5, -d * 0.34, w - 0.17, h, d * 0.26);
      for (let j = -1; j <= (hq ? 0 : 1); j++) {
        const desk = group(p, hq ? j * 1.92 : j * 1.26, y, hq ? 1.65 : 1.37);
        this.desk(desk, 0, 0, i + j + 1);
        k.batch(desk);
      }
      k.mesh(p, 'box', this.glass, 0, y + h / 2, 0, w, h, d);
      for (const side of [-1, 1]) {
        for (let j = 0; j <= 6; j++)
          k.box(p, C.navy, w * (j / 6 - 0.5), y + h / 2, (side * d) / 2, 0.087, h, 0.1);
        for (let j = -1; j <= 1; j++)
          k.box(p, C.navy, (side * w) / 2, y + h / 2, j * d * 0.25, 0.12, h, 0.09);
        k.box(p, C.wall, side * (w * 0.5 - 0.12), y + h / 2, d * 0.5, 0.26, h, 0.23);
      }
      k.box(p, C.metal, 0, y + h - 0.25, 0, w + 0.28, 0.23, d + 0.26);
      k.box(p, C.wall, 0, y + h - 0.04, 0, w + 0.49, 0.28, d + 0.49);
      k.box(p, light, 0, y + h - 0.18, 0, w + 0.5, 0.055, d + 0.5, true);
    }
    k.box(p, C.metal, 0, top + 0.12, 0, w - 0.04, 0.095, d - 0.04);
    for (const s of [-1, 1]) {
      k.box(p, C.wall, 0, top + 0.25, s * (d / 2 + 0.076), w + 0.34, 0.28, 0.18);
      k.box(p, C.wall, s * (w / 2 + 0.076), top + 0.25, 0, 0.18, 0.28, d + 0.3);
    }
    for (let j = 0; j < 2; j++) {
      k.box(p, C.curb, -w / 2 + 0.79, top + 0.36, -0.91 + j * 1.05, 1.1, 0.42, 0.87);
      k.disk(p, C.navy, -w / 2 + 0.79, top + 0.58, -0.91 + j * 1.05, 0.35, 0.054);
      k.disk(p, C.metal, -w / 2 + 0.79, top + 0.62, -0.91 + j * 1.05, 0.19, 0.04);
    }
    if (hq) {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
          const x = -0.84 + i * 1.06,
            z = -1.16 + j * 0.91;
          k.box(p, C.navy, x, top + 0.34, z, 0.99, 0.12, 0.84).rotation.x = 0.22;
          for (let n = -1; n <= 1; n++)
            k.box(p, 0x195dab, x + n * 0.3, top + 0.409, z, 0.26, 0.04, 0.81).rotation.x = 0.22;
        }
      this.antenna(p, -2.44, top, -1.74, 1.45);
      k.box(p, C.dark, 0, 1.12, 2.24, 1.58, 1.64, 0.15);
      for (const side of [-1, 1]) k.box(p, C.blue, 0.355 * side, 1.12, 2.33, 0.66, 1.5, 0.07);
      k.box(p, C.wall, 0, 2, 2.69, 2.75, 0.18, 1.2);
      k.box(p, C.aqua, 0, 1.92, 3.28, 2.68, 0.073, 0.046, true);
    }
    const art = hq
      ? emblem
      : (ctx, w, h) => {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'white';
          ctx.font = 'bold 108px Consolas, monospace';
          ctx.fillText('</>', w / 2, h / 2);
        };
    const tex = canvasMap(256, 256, art),
      size = hq ? 2.46 : 2.16,
      y = hq ? 4.55 : 1.64;
    k.box(p, hq ? 0x0c3367 : 0x5727bc, 0, y, d / 2 + 0.22, size + 0.16, size, 0.32);
    k.mesh(
      p,
      'plane',
      k.material(0xffffff, { map: tex, transparent: true }, true),
      0,
      y,
      d / 2 + 0.394,
      size,
      size,
    );
    for (const sign of [-1, 1])
      k.box(p, light, (size / 2 + 0.053) * sign, y, d / 2 + 0.385, 0.052, size, 0.04, true);
    if (!hq) {
      const holo = group(p, 0, 3.1, 0);
      for (let j = 0; j < 3; j++) k.box(holo, C.purple, 0, j * 0.24, 0, 1.25, 0.095, 1.25, true);
      k.batch(holo);
      this.animated.push((t) => (holo.rotation.y = t * 0.58));
    }
  }
  vault(p) {
    const k = this.kit;
    for (const [r, y, h, c] of [
      [2.4, 0.29, 0.36, C.navy],
      [2.24, 0.57, 0.24, C.metal],
      [2.13, 0.77, 0.15, C.gold],
      [2, 1.78, 1.92, C.wall],
      [2.09, 1.78, 0.97, C.navy],
      [2.16, 2.82, 0.22, C.gold],
      [2.26, 3.07, 0.35, C.metal],
      [2.15, 3.29, 0.15, C.wall],
      [1.8, 3.4, 0.12, C.navy],
      [1.5, 3.5, 0.1, C.metal],
    ]) {
      k.disk(p, c, 0, y, 0, r, h, c === C.gold);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      k.box(p, C.metal, Math.sin(a) * 2.05, 1.78, Math.cos(a) * 2.05, 0.19, 2, 0.18).rotation.y = a;
      k.box(p, C.gold, Math.sin(a) * 1.98, 3.39, Math.cos(a) * 1.98, 0.36, 0.05, 0.16, true).rotation.y =
        a;
    }
    const lock = group(p, 0, 1.81, 2.06);
    for (const [r, z, c] of [
      [1.27, 0.03, C.metal],
      [1.11, 0.16, C.gold],
      [1, 0.24, C.dark],
    ])
      k.disk(lock, c, 0, 0, z, r, 0.18, c === C.gold).rotation.x = Math.PI / 2;
    k.ring(lock, C.gold, 0, 0.21, 0.36, 0.33, 0.087).rotation.x = 0;
    k.box(lock, C.gold, 0, -0.17, 0.38, 0.96, 0.72, 0.12, true);
    k.box(lock, C.dark, 0, -0.17, 0.46, 0.12, 0.27, 0.03);
    k.batch(lock);
    k.ring(p, C.gold, 0, 3.57, 0, 1.22, 0.055);
    k.disk(p, C.gold, 0, 3.57, 0, 0.48, 0.061, true);
  }
  rack(p, x, z) {
    const k = this.kit;
    k.box(p, C.dark, x, 1.42, z, 1, 2.48, 0.86);
    for (let j = 0; j < 8; j++) {
      const y = 0.49 + j * 0.275;
      k.box(p, C.metal, x, y, z + 0.44, 0.89, 0.22, 0.04);
      k.box(p, C.mint, x - 0.12, y, z + 0.47, 0.51, 0.048, 0.04, true);
      k.box(p, j % 3 ? C.aqua : C.gold, x + 0.28, y, z + 0.47, 0.088, 0.095, 0.04, true);
    }
  }
  server(p) {
    const k = this.kit;
    k.box(p, C.navy, 0, 0.24, 0, 5, 0.28, 3.87);
    k.box(p, C.navy, 0, 1.54, -1.52, 4.67, 2.67, 0.59);
    for (let i = 0; i < 4; i++) this.rack(p, (i - 1.5) * 1.13, 0.3);
    for (const s of [-1, 1]) {
      k.box(p, C.wall, 2.37 * s, 1.57, 0, 0.23, 2.7, 3.6);
      for (let j = 0; j < 8; j++) k.box(p, C.metal, 2.49 * s, 1.52, -1.4 + j * 0.38, 0.085, 2.09, 0.19);
    }
    k.box(p, C.mint, 0, 2.85, 0, 5, 0.16, 3.8, true);
    k.box(p, C.navy, 0, 3.05, 0, 5.12, 0.31, 3.94);
    for (const x of [-1.17, 1.17]) {
      k.disk(p, C.metal, x, 3.28, 0, 0.92, 0.17);
      k.disk(p, C.dark, x, 3.38, 0, 0.82, 0.08);
      const fan = group(p, x, 3.45, 0);
      for (let i = 0; i < 4; i++)
        k.box(fan, C.metal, 0, 0, 0, 0.15, 0.04, 1.5).rotation.y = (i * TAU) / 8;
      k.disk(fan, C.mint, 0, 0.04, 0, 0.24, 0.08, true);
      k.batch(fan);
      this.animated.push((t) => (fan.rotation.y = t * 3));
    }
  }
  security() {
    const k = this.kit;
    this.defenses = layers.map((obj, i) => {
      const g = this.selectable(obj, false, i),
        c = obj.color;
      const stages = [];
      const field = k.material(
        c,
        { transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide },
        true,
      );
      const base = (x, r, h) => {
        k.disk(g, C.navy, x, h / 2, 0, r, h);
        k.disk(g, c, x, h, 0, r, 0.11, true);
      };
      if (i === 0 || i === 2) {
        for (const s of [-1, 1]) {
          const x = i === 0 ? s * 1.37 : 0,
            z = i === 0 ? 0 : s * 1.07;
          k.box(g, C.navy, x, 1.09, z, 0.44, 2.16, 0.47);
          k.box(g, c, x, 1.12, z + 0.25, 0.17, 1.75, 0.06, true);
          k.box(g, C.wall, x, 2.21, z, 0.62, 0.24, 0.65);
        }
        k.mesh(g, 'box', field, 0, 1.22, 0, i === 0 ? 2.53 : 0.16, 1.95, i === 0 ? 0.16 : 2.14);
        if (i === 0) {
          for (let row = 0; row < 4; row++)
            for (let j = -1; j <= 1; j++)
              k.box(
                g,
                c,
                j * 0.74 + ((row % 2) - 0.5) * 0.24,
                0.48 + row * 0.44,
                0,
                0.66,
                0.075,
                0.23,
                true,
              );
        } else {
          k.box(g, C.navy, 0, 2.24, 0, 0.49, 0.38, 2.22);
          k.ring(g, c, 0.28, 2.24, 0, 0.47, 0.08).rotation.y = Math.PI / 2;
        }
      }
      if (i === 1) {
        for (const s of [-1, 1]) {
          base(s * 1.14, 0.42, 0.45);
          k.disk(g, C.metal, s * 1.14, 1.39, 0, 0.2, 2.25);
          k.disk(g, c, s * 1.14, 2.41, 0, 0.4, 0.28, true);
          const aerial = group(g, s * 1.14, 2.88, 0);
          k.box(aerial, C.navy, 0, 0, 0, 1, 0.52, 0.22);
          k.box(aerial, c, 0, 0, 0.15, 0.79, 0.21, 0.09, true);
          k.batch(aerial);
          this.animated.push((t) => (aerial.rotation.y = t * 2));
        }
      }
      if (i === 3) {
        k.shapes.dome = new T.SphereGeometry(1, 36, 18, 0, TAU, 0, Math.PI / 2);
        k.mesh(g, 'dome', field, 0, 0.12, 0, 4.84, 7.5, 4.6);
        const lines = k.material(c, { transparent: true, opacity: 0.092, wireframe: true }, true);
        k.mesh(g, 'dome', lines, 0, 0.12, 0, 4.85, 7.51, 4.61);
      }
      if (i === 4 || i === 5) {
        const radius = i === 4 ? 3.18 : 2.49;
        k.mesh(g, 'round', field, 0, 1.92, 0, radius, 3.67, radius);
        for (let n = 0; n < 10; n++) {
          const angle = ((n + 0.5) * TAU) / 10;
          if (i === 5 && (n === 0 || n === 9)) continue;
          k.box(
            g,
            i === 5 ? C.metal : c,
            Math.sin(angle) * radius,
            1.91,
            Math.cos(angle) * radius,
            i === 5 ? 0.42 : 0.07,
            3.7,
            0.14,
            i === 4,
          ).rotation.y = angle;
        }
      }
      if (i === 6) {
        base(0, 1.61, 0.65);
        k.disk(g, C.dark, 0, 0.74, 0, 1.55, 0.1);
        k.mesh(g, 'round', field, 0, 1.75, 0, 1.21, 2, 1.21);
        for (let n = 0; n < 12; n++) {
          const h = 0.34 + this.random() * 1.6;
          k.box(
            g,
            c,
            ((n % 4) - 1.5) * 0.38,
            0.84 + h / 2,
            (Math.floor(n / 4) - 1) * 0.46,
            0.16,
            h,
            0.16,
            true,
          );
        }
      }
      if (i === 7) {
        k.box(g, C.navy, 0, 0.82, 0, 3, 1.61, 2.36);
        k.box(g, C.metal, 0, 1.69, 0, 3.22, 0.35, 2.5);
        k.box(g, c, 0, 1.91, 0, 1.54, 0.1, 0.44, true);
        k.box(g, c, 0, 1.91, 0, 0.44, 0.1, 1.54, true);
        k.box(g, C.dark, 0, 0.72, 1.22, 1.67, 1.36, 0.14);
        this.antenna(g, -1.25, 1.9, 0, 0.78);
      }
      k.batch(g);
      for (let n = 0; n < 3; n++) {
        const a = group(g);
        const r = [1.6, 1.66, 1.29, 4.82, 3.17, 2.52, 1.42, 1.92][i];
        const y = [2.46, 0.32, 0.32, 0.41, 2.9, 3.12, 2.45, 0.32][i] + n * 0.34;
        k.ring(a, c, 0, y, 0, r, 0.044 + n * 0.009);
        for (let j = 0; j < 4; j++)
          k.box(
            a,
            c,
            Math.sin((j * TAU) / 4) * r,
            y,
            Math.cos((j * TAU) / 4) * r,
            0.17,
            0.15,
            0.17,
            true,
          );
        k.batch(a);
        this.animated.push((t) => {
          a.rotation.y = t * (n + 1) * 0.48;
          a.position.y = Math.sin(t * 2 + i) * 0.085;
        });
        stages.push(a);
      }
      this.animated.push(
        (t) => (field.opacity = 0.13 + 0.035 * Math.sin(t * 3) + this.game.levels[i] * 0.018),
      );
      return { g, stages };
    });
  }
  traffic() {
    const k = this.kit;
    const glow = canvasMap(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'white');
      g.addColorStop(0.28, '#ffffff99');
      g.addColorStop(1, '#ffffff00');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    k.maps.add(glow);
    const sprites = [0x00eaff, 0x00ff93, 0xff3400].map((color) => {
      const mat = new T.SpriteMaterial({
        map: glow,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      k.mats.add(mat);
      return mat;
    });
    const cores = [0x9bffff, 0x89ffaf, 0xff2400].map((c) => k.material(c, {}, true));
    this.packets = this.game.pool.map((p) => {
      const g = group(this.scene);
      const orb = k.mesh(g, 'ball', cores[0], 0, 0, 0, 0.21, 0.21, 0.21);
      const halo = new T.Sprite(sprites[0]);
      halo.scale.setScalar(1.52);
      g.add(halo);
      const spikes = group(g);
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        k.part(
          spikes,
          'cone',
          0xff9021,
          0.29 * Math.sin(a),
          0.29 * Math.cos(a),
          0,
          0.13,
          0.43,
          0.13,
          true,
        ).rotation.z = -a;
      }
      k.batch(spikes);
      const trail = Array.from({ length: 6 }, () => k.mesh(this.scene, 'ball', cores[2], 0, 0, 0));
      return { g, orb, halo, spikes, trail, cores, sprites, p };
    });
    this.bits = new T.InstancedMesh(k.shapes.box, k.lit, 540);
    this.bits.frustumCulled = false;
    this.scene.add(this.bits);
    this.pool = Array.from({ length: 540 }, () => ({ life: 0, pos: new V(), velocity: new V() }));
    this.cursor = 0;
    this.dummy = new T.Object3D();
    this.beams = Array.from({ length: 36 }, () => {
      const beam = k.mesh(this.scene, 'box', k.material(0xffffff, {}, true), 0, 0, 0);
      beam.visible = false;
      return beam;
    });
    this.pulse = k.mesh(
      this.scene,
      new T.TorusGeometry(1, 0.013, 6, 80),
      k.material(C.mint, {}, true),
      0,
      0.8,
      0,
    );
    this.pulse.rotation.x = Math.PI / 2;
    this.pulse.visible = false;
  }
  burst(x, y, z, c, count, confetti = false) {
    for (let n = 0; n < count; n++) {
      const item = this.pool[this.cursor++ % this.pool.length];
      item.pos.set(x, y, z);
      item.life = confetti ? 3 + Math.random() : 0.45 + Math.random() * 0.48;
      const s = confetti ? 13 : 5;
      item.velocity.set((Math.random() - 0.5) * s, Math.random() * 5, (Math.random() - 0.5) * s);
      item.color = new T.Color(c);
      item.size = 0.045 + 0.11 * Math.random();
    }
  }
  effect(key, e) {
    if (key === 'reset') {
      this.night = 0;
      this.pool.forEach((o) => (o.life = 0));
      this.beams.forEach((b) => (b.visible = false));
      this.effects.forEach((o) => o.el.remove());
      this.effects = [];
      this.pulse.visible = false;
      this.resetCamera();
    }
    if (key === 'build') this.burst(e.obj.x, 1.9, e.obj.z, e.obj.color || C.mint, 60);
    if (key === 'fire') {
      const { from, p, level } = e,
        beam = this.beams.find((m) => !m.visible);
      if (!beam) return;
      const start = new V(from.x, from.height - 0.22, from.z),
        end = new V(p.x, p.y, p.z);
      beam.position.lerpVectors(start, end, 0.5);
      beam.lookAt(end);
      beam.scale.set(0.049 * level, 0.049 * level, start.distanceTo(end));
      beam.material.color.set(from.color);
      beam.visible = true;
      beam.life = 0.14;
      this.burst(p.x, p.y, p.z, from.color, 6);
    }
    if (key === 'block' || key === 'breach')
      this.burst(e.x, e.y, e.z, key === 'block' ? C.aqua : 0xff3d1f, 38);
    if (key === 'pulse') {
      this.pulse.visible = true;
      this.pulse.scale.setScalar(0.01);
    }
    if (key === 'income') {
      const { p, amount } = e;
      this.burst(p.x, 2.2, p.z, C.gold, 14);
      const el = document.createElement('b');
      el.className = 'gain';
      el.textContent = '+' + money(amount);
      document.getElementById('labels').append(el);
      this.effects.push({ el, pos: new V(p.x, sites[p.target].height, p.z), life: 1.2 });
    }
    if (key === 'won') {
      for (let i = 0; i < 9; i++)
        this.burst(Math.random() * 20 - 10, 7, Math.random() * 12 - 6, layers[i % 8].color, 60, true);
    }
  }
  bind(inspect) {
    const canvas = this.canvas;
    let start;
    const pointers = new Set();
    canvas.onpointerdown = (e) => {
      pointers.add(e.pointerId);
      start = pointers.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null;
    };
    canvas.onpointercancel = (e) => {
      start = null;
      pointers.delete(e.pointerId);
    };
    canvas.onpointerup = (e) => {
      pointers.delete(e.pointerId);
      if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) return;
      start = null;
      const rect = canvas.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(
        {
          x: ((e.clientX - rect.left) * 2) / rect.width - 1,
          y: 1 - ((e.clientY - rect.top) * 2) / rect.height,
        },
        this.camera,
      );
      const hits = ray.intersectObjects(this.picks.filter((p) => p.visible));
      for (const hit of hits) {
        let o = hit.object;
        while (o && !o.userData.pick) o = o.parent;
        if (o) {
          inspect(o.userData.pick);
          return;
        }
      }
      inspect(null);
    };
  }
  resize(reset = false) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    const old = this.camera.aspect;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.defaultDistance = Math.max(34.8, 50 / this.camera.aspect);
    if (reset || Math.abs(old - this.camera.aspect) > 0.2) this.resetCamera();
    this.controls.maxDistance = Math.max(90, this.defaultDistance * 1.3);
  }
  resetCamera() {
    this.controls.target.set(0, this.camera.aspect < 1.52 ? 1 : -0.46, 0);
    this.camera.position
      .set(0.46, 0.747, 1)
      .normalize()
      .multiplyScalar(this.defaultDistance)
      .add(this.controls.target);
    this.controls.update();
  }
  setQuality(name) {
    this.quality = name;
    const [ratio, res] = quality[name];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
    this.renderer.shadowMap.enabled = !!res;
    this.renderer.shadowMap.needsUpdate = true;
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.set(res, res);
    this.scene.traverse((o) => {
      if (o.material) o.material.needsUpdate = true;
    });
    this.composer?.passes.forEach((pass) => pass.dispose?.());
    this.composer?.dispose();
    this.composer = null;
    this.bloom = null;
    if (name === 'Ultra') this.enableBloom();
  }
  async enableBloom() {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] =
        await Promise.all(
          ['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass'].map(
            (name) => import('three/addons/postprocessing/' + name + '.js'),
          ),
        );
      if (this.quality !== 'Ultra' || this.composer) return;
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.18, 0.3, 0.94);
      composer.addPass(this.bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
    } catch {
      this.composer = null;
    }
  }
  move(dt) {
    const axis = (a, b) => Number(this.keys.has(a) || this.keys.has(b));
    const dx = axis('d', 'arrowright') - axis('a', 'arrowleft');
    const dz = axis('s', 'arrowdown') - axis('w', 'arrowup');
    const delta = new V(dx, 0, dz)
      .applyAxisAngle(new V(0, 1, 0), this.controls.getAzimuthalAngle())
      .multiplyScalar(12 * dt);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
    this.controls.target.clamp(new V(-15, -1, -12), new V(15, 8, 12));
    this.controls.update();
  }
  drawLabels(dt) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    const bossVisible = !document.getElementById('boss').hidden;
    const pos = new V(),
      used = [];
    const place = (el, v, offset) => {
      el.style.transform =
        'translate(-50%,-100%) translate(' +
        Math.round(((v.x + 1) * w) / 2) +
        'px,' +
        Math.round(((1 - v.y) * h) / 2 + offset) +
        'px)';
    };
    for (const { obj, el, g } of this.labels) {
      pos
        .set(
          obj.x,
          (obj.height + (obj === sites[3] || obj === sites[4] ? 0.53 : 0)) * g.scale.y + 0.38,
          obj.z,
        )
        .project(this.camera);
      const px = ((1 + pos.x) * w) / 2,
        py = ((1 - pos.y) * h) / 2;
      const underBoss = bossVisible && Math.abs(px - w / 2) < 165 && (w > 700 ? py < 94 : h - py < 112);
      el.hidden =
        underBoss ||
        pos.z > 1 ||
        pos.z < 0 ||
        Math.abs(pos.y) > 0.94 ||
        Math.abs(pos.x) > 0.95 ||
        used.some(
          (v) =>
            Math.abs(v.x - pos.x) * w < (w < 700 ? 176 : 235) &&
            Math.abs(v.y - pos.y) * h < (w < 700 ? 44 : 61),
        );
      if (!el.hidden) {
        place(el, pos, -6);
        used.push(pos.clone());
      }
    }
    this.effects = this.effects.filter((o) => {
      o.life -= dt;
      if (o.life <= 0) {
        o.el.remove();
        return false;
      }
      place(o.el, pos.copy(o.pos).project(this.camera), o.life * 36 - 105);
      o.el.style.opacity = Math.min(1, o.life * 3);
      return true;
    });
  }
  render(real, dt) {
    const game = this.game,
      t = game.time;
    this.move(real);
    this.night += (0.5 - 0.5 * Math.cos((game.wave - 1) * 0.72) - this.night) * Math.min(1, dt * 0.9);
    this.hemi.intensity = 1.58 - this.night * 0.83;
    this.sun.intensity = 2.38 - this.night * 1.87;
    this.sun.color.setRGB(1, 0.91 - this.night * 0.42, 0.77 - this.night * 0.3);
    this.scene.backgroundIntensity = 1 - this.night * 0.8;
    const distance = this.camera.position.distanceTo(this.controls.target);
    this.clouds.visible = distance < 40 && this.camera.position.y > 16;
    this.scene.fog.near = Math.max(0.1, distance - 6);
    this.scene.fog.far = distance + 38;
    this.scene.fog.color.set(0xade2fc).lerp(new T.Color(0x233b71), this.night);
    this.build.forEach(({ p, additions }, i) => {
      p.scale.y = 0.01 + 0.99 * (1 - Math.pow(1 - clamp((t - i * 0.086) / 0.76, 0, 1), 3));
      additions.forEach((a, n) => (a.visible = game.company[i] > n + 1));
    });
    this.defenses.forEach(({ g, stages }, i) => {
      g.visible = !!game.levels[i];
      stages.forEach((a, n) => (a.visible = game.levels[i] > n));
    });
    this.animated.forEach((f) => f(t));
    for (const { g, orb, halo, spikes, trail, cores, sprites, p } of this.packets) {
      g.visible = p.active;
      const kind = p.enemy ? 2 : p.id % 2;
      if (p.active) {
        g.position.set(p.x, p.y, p.z);
        g.scale.setScalar(p.type?.id === 10 ? 2.7 : p.enemy ? 1.28 : 1);
        orb.material = cores[kind];
        halo.material = sprites[kind];
        spikes.visible = p.enemy;
        spikes.rotation.set(t * 4, t * 5, t * 3);
        if (dt && p.enemy) {
          p.trail.unshift(g.position.clone());
          p.trail.length = Math.min(7, p.trail.length);
        }
      }
      trail.forEach((m, n) => {
        m.visible = !!(p.active && p.enemy && p.trail[n + 1]);
        if (m.visible) {
          m.position.copy(p.trail[n + 1]);
          m.scale.setScalar(0.17 - n * 0.022);
        }
      });
    }
    this.beams.forEach((m) => {
      if (m.visible && (m.life -= dt) <= 0) m.visible = false;
    });
    if (this.pulse.visible) {
      const r = this.pulse.scale.x + dt * 18;
      this.pulse.scale.setScalar(r);
      this.pulse.visible = r < 17;
    }
    let count = 0;
    const d = this.dummy;
    for (const bit of this.pool) {
      if (bit.life <= 0) continue;
      bit.life -= dt;
      bit.velocity.y -= dt * 6;
      bit.pos.addScaledVector(bit.velocity, dt);
      if (bit.pos.y < 0) {
        bit.life = 0;
        continue;
      }
      d.position.copy(bit.pos);
      d.scale.setScalar(bit.size * clamp(bit.life * 4, 0, 1));
      d.rotation.set(bit.life * 7, count, bit.life * 3);
      d.updateMatrix();
      this.bits.setMatrixAt(count, d.matrix);
      this.bits.setColorAt(count++, bit.color);
    }
    this.bits.count = count;
    if (count) this.bits.instanceMatrix.needsUpdate = this.bits.instanceColor.needsUpdate = true;
    this.drawLabels(dt);
    if (this.composer) {
      try {
        this.composer.render(real);
        return;
      } catch {
        this.composer.dispose();
        this.composer = null;
        this.renderer.setRenderTarget(null);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.controls.dispose();
    this.quality = null;
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    Object.values(this.kit.shapes).forEach((geometry) => geometry.dispose());
    this.kit.mats.forEach((m) => m.dispose());
    this.kit.maps.forEach((m) => m.dispose());
    this.composer?.passes.forEach((p) => p.dispose?.());
    this.composer?.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
  }
}
