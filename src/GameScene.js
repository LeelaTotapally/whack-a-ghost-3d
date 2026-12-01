import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Tunable game constants
// ---------------------------------------------------------------------------
export const ROUND_SECONDS = 60;
const GOLDEN_CHANCE = 0.08;
const GOLDEN_POINTS = 5;
const NORMAL_POINTS = 1;
const NORMAL_OPACITY = 0.93;
const GOLD_OPACITY = 0.97;

// Warm-up: for the first seconds only one ghost is up and no bats appear.
export const WARMUP_SECONDS = 5;
const MAX_GHOSTS_WARMUP = 1;
const MAX_GHOSTS = 2;
const MAX_BATS = 1;
const BAT_CHANCE = 0.3; // chance that a spawn is a bat (after warm-up)
const BAT_PENALTY = 2;

const GRID_SPACING = 3.1;
const HIDDEN_Y = -1.9; // fully below ground
const UP_Y = 0.12;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t) => t * t;

/** Difficulty for a given round progress p in [0,1]. Everything speeds up. */
function difficulty(p) {
  return {
    spawnEvery: lerp(1.0, 0.38, p), // seconds between spawns
    rise: lerp(0.4, 0.17, p), // seconds to pop up
    stay: lerp(1.35, 0.55, p), // seconds fully visible
    sink: lerp(0.4, 0.2, p), // seconds to sink back
  };
}

// ---------------------------------------------------------------------------
// Ghost geometry (shared)
// ---------------------------------------------------------------------------
function buildGhostGeometry() {
  const pts = [];
  const r = 0.5;
  const bodyH = 0.9;
  pts.push(new THREE.Vector2(0.0, 0));
  pts.push(new THREE.Vector2(r * 0.85, 0));
  pts.push(new THREE.Vector2(r, 0.12));
  pts.push(new THREE.Vector2(r * 1.02, bodyH * 0.5));
  // dome
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * r, bodyH * 0.55 + Math.sin(a) * r * 0.95));
  }
  return new THREE.LatheGeometry(pts, 24);
}

function buildBat() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a1f45, roughness: 0.8, emissive: 0x1a0f33 });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x1f1636,
    roughness: 0.9,
    emissive: 0x120a24,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), bodyMat);
  body.scale.set(1, 1.1, 0.9);
  body.castShadow = true;
  group.add(body);

  const earGeo = new THREE.ConeGeometry(0.09, 0.22, 6);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, bodyMat);
    ear.position.set(side * 0.15, 0.34, 0);
    ear.rotation.z = -side * 0.2;
    group.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(side * 0.11, 0.08, 0.24);
    group.add(eye);
  });

  const shape = new THREE.Shape();
  shape.moveTo(0, 0.18);
  shape.lineTo(0.55, 0.42);
  shape.lineTo(0.95, 0.12);
  shape.lineTo(0.78, 0.02);
  shape.lineTo(0.62, 0.1);
  shape.lineTo(0.5, -0.05);
  shape.lineTo(0.3, 0.02);
  shape.lineTo(0, -0.15);
  shape.closePath();
  const wingGeo = new THREE.ShapeGeometry(shape);
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.05, 0);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.scale.x = side;
    wing.castShadow = true;
    pivot.add(wing);
    group.add(pivot);
    return { pivot, side };
  });
  group.position.y = 0.85;
  return { group, wings };
}

export class GameScene {
  /**
   * @param {HTMLElement} container element the canvas is appended to
   * @param {object} cb callbacks: onScore(score), onTime(secondsLeft),
   *   onWhack({kind, points, x, y, golden}), onEnd(finalScore), onPause(paused)
   */
  constructor(container, cb = {}) {
    this.container = container;
    this.cb = cb;

    this.running = false;
    this.score = 0;
    this.timeLeft = ROUND_SECONDS;
    this.lastShownTime = ROUND_SECONDS;
    this.spawnTimer = 0;
    this.paused = false;
    this.gameTime = 0; // advances only while not paused; drives all animation

    this.ghosts = [];
    this.particles = [];
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.disposed = false;

    this._initRenderer();
    this._initScene();
    this._buildGround();
    this._buildSky();
    this._buildGraves();
    this._buildScenery();
    this._buildGhosts();

    this._onResize = this._onResize.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    window.addEventListener('resize', this._onResize);
    this.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
    this._onResize();

    this._loop = this._loop.bind(this);
    this.renderer.setAnimationLoop(this._loop);
  }

  // ----------------------------------------------------------------- setup
  _initRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
  }

  _initScene() {
    const scene = new THREE.Scene();
    const fogColor = 0x0d0b1a;
    scene.background = new THREE.Color(fogColor);
    scene.fog = new THREE.FogExp2(fogColor, 0.034);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
    this.camBase = new THREE.Vector3(0, 8.4, 9.6);
    this.camTarget = new THREE.Vector3(0, 0.5, -0.4);

    // Moonlight: cool, shadow-casting key light.
    const moon = new THREE.DirectionalLight(0x9db8ff, 2.1);
    moon.position.set(-7, 12, 5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    const sc = moon.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 9;
    sc.bottom = -9;
    sc.near = 1;
    sc.far = 35;
    moon.shadow.bias = -0.0005;
    scene.add(moon);

    // Fill so graves/ghosts stay readable in the dark.
    scene.add(new THREE.HemisphereLight(0x6b5fb0, 0x1a1626, 0.9));

    // A faint eerie green glow low in the scene for mood.
    const eerie = new THREE.PointLight(0x4ade80, 14, 14, 2);
    eerie.position.set(0, 2.2, 2);
    scene.add(eerie);
    this.eerie = eerie;
  }

  _buildGround() {
    const geo = new THREE.PlaneGeometry(80, 80, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 1 });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Darker dirt patch under the grave field.
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(8, 48),
      new THREE.MeshStandardMaterial({ color: 0x232938, roughness: 1 })
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.005;
    patch.receiveShadow = true;
    this.scene.add(patch);
  }

  _buildSky() {
    // Moon
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xf4f1d8, fog: false })
    );
    moonMesh.position.set(-16, 17, -38);
    this.scene.add(moonMesh);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(3.6, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xbcd0ff,
        transparent: true,
        opacity: 0.18,
        fog: false,
        depthWrite: false,
      })
    );
    glow.position.copy(moonMesh.position);
    this.scene.add(glow);

    // Stars
    const n = 350;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * 0.45 * Math.PI; // upper hemisphere only
      const rad = 90;
      pos[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
      pos[i * 3 + 1] = Math.cos(phi) * rad * 0.8 + 6;
      pos[i * 3 + 2] = -Math.abs(Math.sin(theta) * Math.sin(phi) * rad) - 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.scene.add(
      new THREE.Points(
        g,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: false, fog: false })
      )
    );
  }

  _buildGraves() {
    this.graves = [];
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8d96, roughness: 0.9 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2230, roughness: 1 });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x03040a });

    const slab = new THREE.BoxGeometry(1.3, 1.1, 0.32);
    const arch = new THREE.CylinderGeometry(0.65, 0.65, 0.32, 24, 1, false, 0, Math.PI);
    const crossV = new THREE.BoxGeometry(0.28, 1.5, 0.28);
    const crossH = new THREE.BoxGeometry(0.85, 0.26, 0.28);
    const base = new THREE.BoxGeometry(1.6, 0.22, 0.6);
    const moundGeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const holeGeo = new THREE.CircleGeometry(0.62, 28);
    const ringGeo = new THREE.RingGeometry(0.62, 0.78, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.35 });

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const i = row * 3 + col;
        const x = (col - 1) * GRID_SPACING;
        const z = (row - 1) * GRID_SPACING;
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        // tiny deterministic variation so the field doesn't look cloned
        g.rotation.y = ((i * 37) % 7 - 3) * 0.03;

        const shape = i % 3;
        if (shape === 1) {
          // cross
          const v = new THREE.Mesh(crossV, stoneMat);
          v.position.set(0, 0.85, -0.5);
          const h = new THREE.Mesh(crossH, stoneMat);
          h.position.set(0, 1.15, -0.5);
          [v, h].forEach((m) => {
            m.castShadow = true;
            m.receiveShadow = true;
            g.add(m);
          });
        } else {
          const s = new THREE.Mesh(slab, stoneMat);
          s.position.set(0, 0.65, -0.5);
          s.castShadow = true;
          s.receiveShadow = true;
          g.add(s);
          if (shape === 0) {
            const a = new THREE.Mesh(arch, stoneMat);
            a.rotation.x = Math.PI / 2;
            a.position.set(0, 1.2, -0.5);
            a.castShadow = true;
            g.add(a);
          } else {
            const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.32), stoneMat);
            cap.position.set(0, 1.26, -0.5);
            cap.castShadow = true;
            g.add(cap);
          }
        }
        const b = new THREE.Mesh(base, stoneMat);
        b.position.set(0, 0.11, -0.5);
        b.castShadow = true;
        b.receiveShadow = true;
        g.add(b);

        // dirt mound behind the stone
        const mound = new THREE.Mesh(moundGeo, darkMat);
        mound.scale.set(0.9, 0.22, 1.1);
        mound.position.set(0, 0, 0.1);
        mound.receiveShadow = true;
        g.add(mound);

        // The dark hole the ghost emerges from
        const hole = new THREE.Mesh(holeGeo, holeMat);
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(0, 0.012, 0.95);
        g.add(hole);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.014, 0.95);
        g.add(ring);

        this.scene.add(g);
        this.graves.push({ index: i, x, z: z + 0.95, group: g });
      }
    }
  }

  _buildScenery() {
    // A few dead trees and a rail fence give the scene depth without clutter.
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241d2e, roughness: 1 });
    const addTree = (x, z, s) => {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.22 * s, 3.4 * s, 7), trunkMat);
      trunk.position.y = 1.7 * s;
      trunk.castShadow = true;
      t.add(trunk);
      for (let i = 0; i < 4; i++) {
        const len = (1.4 + Math.random() * 0.8) * s;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.09 * s, len, 5), trunkMat);
        const side = i % 2 ? 1 : -1;
        br.position.set(side * len * 0.35, (2.2 + i * 0.35) * s, 0);
        br.rotation.z = -side * (0.8 + Math.random() * 0.3);
        br.castShadow = true;
        t.add(br);
      }
      t.position.set(x, 0, z);
      this.scene.add(t);
    };
    addTree(-8.5, -4, 1.2);
    addTree(8, -6, 1.4);
    addTree(-6, -10, 1.6);
    addTree(10.5, 1, 1.1);
    addTree(5.5, -12, 1.7);

    // Fence along the back
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x1a1824, roughness: 0.7, metalness: 0.4 });
    const post = new THREE.BoxGeometry(0.1, 1.1, 0.1);
    for (let x = -9; x <= 9; x += 1.0) {
      const p = new THREE.Mesh(post, fenceMat);
      p.position.set(x, 0.55, -6.2);
      p.castShadow = true;
      this.scene.add(p);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.07, 0.07), fenceMat);
    rail.position.set(0, 0.85, -6.2);
    this.scene.add(rail);
    const rail2 = rail.clone();
    rail2.position.y = 0.4;
    this.scene.add(rail2);
  }

  _buildGhosts() {
    this.ghostGeo = buildGhostGeometry();
    this.eyeGeo = new THREE.SphereGeometry(0.075, 10, 10);
    this.mouthGeo = new THREE.SphereGeometry(0.07, 10, 10);
    this.crownGeo = new THREE.TorusGeometry(0.28, 0.05, 8, 20);
    this.hitGeo = new THREE.CylinderGeometry(0.8, 0.8, 2.2, 10);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x05060c });
    this.hitMat = new THREE.MeshBasicMaterial({ visible: false });

    // Each ghost gets its own materials so fading one doesn't affect the rest.
    const makeNormalMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0xe0d4ff,
        emissive: 0xa78bfa,
        emissiveIntensity: 0.6,
        roughness: 0.6,
        transparent: true,
        opacity: NORMAL_OPACITY,
      });
    const makeGoldMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.35,
        metalness: 0.5,
        transparent: true,
        opacity: GOLD_OPACITY,
      });

    this.graves.forEach((grave) => {
      const root = new THREE.Group();
      root.position.set(grave.x, HIDDEN_Y, grave.z);
      root.visible = false;

      const normalMat = makeNormalMat();
      const goldMat = makeGoldMat();
      const ghostGroup = new THREE.Group();
      root.add(ghostGroup);
      const body = new THREE.Mesh(this.ghostGeo, normalMat);
      body.castShadow = true;
      ghostGroup.add(body);

      const eyeL = new THREE.Mesh(this.eyeGeo, this.eyeMat);
      eyeL.position.set(-0.17, 0.98, 0.4);
      eyeL.scale.set(1, 1.5, 0.6);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.17;
      const mouth = new THREE.Mesh(this.mouthGeo, this.eyeMat);
      mouth.position.set(0, 0.73, 0.46);
      mouth.scale.set(1.2, 1.7, 0.5);
      ghostGroup.add(eyeL, eyeR, mouth);

      const crown = new THREE.Mesh(this.crownGeo, goldMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.62;
      crown.visible = false;
      ghostGroup.add(crown);

      const bat = buildBat();
      bat.group.visible = false;
      root.add(bat.group);

      const hit = new THREE.Mesh(this.hitGeo, this.hitMat);
      hit.position.y = 0.8;
      root.add(hit);

      this.scene.add(root);

      const ghost = {
        grave,
        root,
        body,
        normalMat,
        goldMat,
        sinkFrom: UP_Y,
        crown,
        ghostGroup,
        batGroup: bat.group,
        wings: bat.wings,
        kind: 'ghost', // ghost | bat
        hit,
        state: 'idle', // idle | rising | up | sinking | popping
        t: 0,
        dur: { rise: 0.3, stay: 1, sink: 0.3 },
        golden: false,
        phase: Math.random() * 10,
      };
      hit.userData.ghost = ghost;
      this.ghosts.push(ghost);
    });
  }

  // ------------------------------------------------------------- game flow
  start() {
    this.score = 0;
    this.timeLeft = ROUND_SECONDS;
    this.lastShownTime = ROUND_SECONDS;
    this.spawnTimer = 0.6;
    this.gameTime = 0;
    this.setPaused(false);
    this.running = true;
    this.ghosts.forEach((g) => this._resetGhost(g));
    this.cb.onScore?.(0);
    this.cb.onTime?.(ROUND_SECONDS);
  }

  /** Freezes or resumes the round (timer, spawns, ghosts, bats, particles). */
  setPaused(value) {
    if (this.paused === value) return;
    if (value && !this.running) return; // nothing to pause
    this.paused = value;
    this.cb.onPause?.(value);
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  /** Stops spawning and sends any visible ghost back down. */
  stop() {
    this.running = false;
    this.paused = false;
    this.ghosts.forEach((g) => {
      if (g.state === 'rising' || g.state === 'up') {
        g.state = 'sinking';
        g.t = 0;
        g.sinkFrom = g.root.position.y;
        g.dur.sink = 0.3;
      }
    });
  }

  _resetGhost(g) {
    g.state = 'idle';
    g.t = 0;
    g.root.visible = false;
    g.root.position.y = HIDDEN_Y;
    g.root.scale.setScalar(1);
  }

  /** Picks what to spawn (ghost or bat) and where, respecting the caps. */
  _spawnTarget(d, elapsed) {
    const free = this.ghosts.filter((g) => g.state === 'idle');
    if (!free.length) return;

    const live = this.ghosts.filter((g) => g.state !== 'idle');
    const ghostsUp = live.filter((g) => g.kind === 'ghost').length;
    const batsUp = live.filter((g) => g.kind === 'bat').length;
    const maxGhosts = elapsed < WARMUP_SECONDS ? MAX_GHOSTS_WARMUP : MAX_GHOSTS;
    const batsAllowed = elapsed >= WARMUP_SECONDS && batsUp < MAX_BATS;

    let kind = null;
    if (batsAllowed && Math.random() < BAT_CHANCE) kind = 'bat';
    else if (ghostsUp < maxGhosts) kind = 'ghost';
    else if (batsAllowed) kind = 'bat';
    if (!kind) return;

    const g = free[Math.floor(Math.random() * free.length)];
    g.kind = kind;
    g.ghostGroup.visible = kind === 'ghost';
    g.batGroup.visible = kind === 'bat';

    if (kind === 'ghost') {
      g.golden = Math.random() < GOLDEN_CHANCE;
      g.body.material = g.golden ? g.goldMat : g.normalMat;
      g.crown.visible = g.golden;
      g.dur = {
        rise: g.golden ? d.rise * 0.8 : d.rise,
        stay: g.golden ? d.stay * 0.75 : d.stay,
        sink: d.sink,
      };
    } else {
      g.golden = false;
      g.dur = { rise: d.rise, stay: d.stay, sink: d.sink };
    }
    g.state = 'rising';
    g.t = 0;
    g.root.visible = true;
    g.root.scale.setScalar(1);
    g.root.position.y = HIDDEN_Y;
  }

  _endRound() {
    this.timeLeft = 0;
    this.cb.onTime?.(0);
    this.stop();
    this.cb.onEnd?.(this.score);
  }

  // ----------------------------------------------------------------- input
  _onPointerDown(e) {
    if (!this.running || this.paused) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const targets = this.ghosts
      .filter((g) => g.state === 'rising' || g.state === 'up' || g.state === 'sinking')
      .map((g) => g.hit);
    // updateMatrixWorld is current from the last render
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return;

    const ghost = hits[0].object.userData.ghost;
    this._whack(ghost, e.clientX - rect.left, e.clientY - rect.top);
  }

  _whack(ghost, sx, sy) {
    const isBat = ghost.kind === 'bat';
    const points = isBat ? -BAT_PENALTY : ghost.golden ? GOLDEN_POINTS : NORMAL_POINTS;
    this.score = Math.max(0, this.score + points); // score never goes below 0
    ghost.state = 'popping';
    ghost.t = 0;
    this._burst(ghost);
    this.cb.onScore?.(this.score);
    this.cb.onWhack?.({ kind: ghost.kind, points, x: sx, y: sy, golden: ghost.golden });
  }

  _burst(ghost) {
    const color = ghost.kind === 'bat' ? 0xf97316 : ghost.golden ? 0xfbbf24 : 0xb4f5c8;
    const origin = ghost.root.position.clone();
    origin.y += 0.9;
    const count = ghost.golden ? 24 : 14;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(this._partGeo || (this._partGeo = new THREE.SphereGeometry(0.07, 6, 6)), mat);
      m.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const up = 1.5 + Math.random() * 2.5;
      const out = 1.2 + Math.random() * 2;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out),
        life: 0,
        max: 0.55 + Math.random() * 0.25,
      });
      this.scene.add(m);
    }
  }

  // ---------------------------------------------------------------- update
  _updateGhost(g, dt, time) {
    const { rise, stay, sink } = g.dur;
    g.t += dt;
    const sway = Math.sin(time * 3 + g.phase);

    switch (g.state) {
      case 'rising': {
        const k = clamp01(g.t / rise);
        g.root.position.y = lerp(HIDDEN_Y, UP_Y, easeOutCubic(k));
        if (k >= 1) {
          g.state = 'up';
          g.t = 0;
        }
        break;
      }
      case 'up':
        g.root.position.y = UP_Y + sway * 0.04;
        if (g.t >= stay) {
          g.state = 'sinking';
          g.t = 0;
          g.sinkFrom = g.root.position.y;
        }
        break;
      case 'sinking': {
        const k = clamp01(g.t / sink);
        g.root.position.y = lerp(g.sinkFrom, HIDDEN_Y, easeInQuad(k));
        if (k >= 1) this._resetGhost(g);
        break;
      }
      case 'popping': {
        const k = clamp01(g.t / 0.14);
        if (g.kind === 'bat') {
          g.root.scale.setScalar(1 - k * 0.9); // bats shrink away
          if (k >= 1) this._resetGhost(g);
        } else {
          g.root.scale.setScalar(1 + k * 0.35);
          g.body.material.opacity = (g.golden ? GOLD_OPACITY : NORMAL_OPACITY) * (1 - k);
          if (k >= 1) {
            g.body.material.opacity = g.golden ? GOLD_OPACITY : NORMAL_OPACITY;
            this._resetGhost(g);
          }
        }
        break;
      }
      default:
        break;
    }
    if (g.state !== 'idle' && g.state !== 'popping') {
      g.root.rotation.z = sway * 0.06;
      g.root.rotation.y = Math.sin(time * 1.5 + g.phase) * 0.25;
      if (g.golden) g.crown.rotation.z += dt * 3;
    }
    if (g.kind === 'bat' && g.state !== 'idle') {
      const flap = Math.sin(time * 24 + g.phase) * 0.7;
      g.wings.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * (0.25 + flap);
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= 9 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const k = clamp01(p.life / p.max);
      p.mesh.material.opacity = 1 - k;
      p.mesh.scale.setScalar(1 - k * 0.6);
      if (k >= 1) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  _loop() {
    // Clamp dt so a backgrounded tab does not skip the round.
    // While paused, dt is 0 and gameTime stands still, so everything freezes.
    const frameDt = Math.min(this.clock.getDelta(), 0.1);
    const dt = this.paused ? 0 : frameDt;
    this.gameTime += dt;
    const time = this.gameTime;

    if (this.running && !this.paused) {
      this.timeLeft -= dt;
      const shown = Math.max(0, Math.ceil(this.timeLeft));
      if (shown !== this.lastShownTime) {
        this.lastShownTime = shown;
        this.cb.onTime?.(shown);
      }
      if (this.timeLeft <= 0) {
        this._endRound();
      } else {
        const p = clamp01(1 - this.timeLeft / ROUND_SECONDS);
        const d = difficulty(p);
        const elapsed = ROUND_SECONDS - this.timeLeft;
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this._spawnTarget(d, elapsed);
          // small jitter so the rhythm isn't predictable
          this.spawnTimer = d.spawnEvery * (0.7 + Math.random() * 0.6);
        }
      }
    }

    this.ghosts.forEach((g) => this._updateGhost(g, dt, time));
    this._updateParticles(dt);

    // Subtle eerie flicker
    this.eerie.intensity = 12 + Math.sin(time * 2.3) * 2 + Math.sin(time * 7.1) * 1;

    this.camera.position.set(
      this.camBase.x + Math.sin(time * 0.3) * 0.15,
      this.camBase.y,
      this.camBase.z
    );
    this.camera.lookAt(this.camTarget);
    this.renderer.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------------- resize
  _onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;

    // Pull the camera back on narrow (portrait) screens so all 9 graves fit.
    const aspect = w / h;
    const scale = aspect >= 1.3 ? 1 : Math.min(2.1, 1.3 / aspect);
    this.camBase.set(0, 8.4 * scale, 9.6 * scale);
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
