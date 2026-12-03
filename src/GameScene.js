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
const EYE_HALO_OPACITY = 0.4;

// Warm-up: for the first seconds only one ghost is up and no witches appear.
export const WARMUP_SECONDS = 5;
const MAX_GHOSTS_WARMUP = 1;
const MAX_GHOSTS = 2;
const MAX_WITCHES = 2;
const WITCH_CHANCE = 0.4; // chance that a spawn is a witch (after warm-up)
const MAX_WITCHES_REVENGE = 3; // a witch that follows a missed ghost may bring the total to 3
const REVENGE_WITCH_CHANCE = 0.45; // chance of a witch after a ghost sinks unwhacked
const WITCH_NEAR_GHOST = 0.7; // chance that a new witch pops up right beside a ghost, to catch a quick tap

// Now and then a ghost and a witch that are both up trade graves.
const SWAP_CHECK_EVERY = 0.4; // seconds between swap checks
const SWAP_SECONDS = 0.35;
const SWAP_COUNT = [2, 3]; // swaps per round: 2 or 3, never more
const SWAP_FIRST = [12, 22]; // seconds into the round for the first swap
const SWAP_SPACING = [10, 16]; // seconds between planned swaps

const COMBO_THRESHOLD = 3; // consecutive ghost whacks that activate double points
const POWER_SECONDS = 10; // how long the power-up pumpkin doubles points
const PUMPKIN_FIRST = [14, 24]; // seconds into the round for the first power-up pumpkin
const PUMPKIN_GAP = [20, 32]; // seconds between power-up pumpkins

const FINALE_SECONDS = 15; // in the last N seconds the storm keeps building

const CURSE_TYPES = ['fog', 'speed', 'dark', 'flip'];
const CURSE_SECONDS = 5;
const CURSE_SPEED = 1.6; // how much faster ghosts move under the speed curse
const CURSE_FOG = 0.075; // fog density under the fog curse
const CURSE_DARK_LIGHT = 0.12; // how much light is left under the darkness curse

// Rare powered ghosts: each ghost spawn (after the warm-up) has this chance for each type, like the golden ghost.
const POWER_TYPES = ['splitter', 'bomber', 'freezer'];
const POWER_GHOST_CHANCE = 0.025;
const FREEZE_SECONDS = 3;
const MINI_SCALE = 0.7;

const BOSS_WINDOW = 10; // the boss appears in the last N seconds
const BOSS_HITS = 3;
const BOSS_POINTS = 15;
const BOSS_SCALE = 2.1;

const GRID_SPACING = 3.1;
const HIDDEN_Y = -1.9; // fully below ground
const UP_Y = 0.12;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t) => t * t;

// The game starts easy and stays steady for the first 20 seconds, then speeds up a little more
// every second until the end. In the last 15 seconds ghosts also live a bit shorter.
const SPEEDUP_START = 20; // seconds into the round when the speed-up begins
const FINAL_TRIM_SECONDS = 15; // length of the "ghosts live a little shorter" stretch at the end
const FINAL_TRIM = 0.1; // seconds taken off a ghost's time up by the very end
const GHOST_UP_START = 1.1; // seconds a ghost is up (rise + stay + sink) during the first 20 seconds
const GHOST_UP_END = 0.7; // ... and at second 60, before the final trim

/**
 * Pace for a given number of seconds into the round.
 * A ghost is up (rise + stay + sink) for about 1.1 s until second 20, then less and less until it is
 * about 0.85 s at second 45 and 0.6 s at second 60. The gap between pop-ups shrinks from 1.1 s to 0.45 s
 * over the same stretch.
 */
export function difficulty(elapsed) {
  const r = clamp01((elapsed - SPEEDUP_START) / (ROUND_SECONDS - SPEEDUP_START)); // 0 until second 20, 1 at second 60
  const trim = FINAL_TRIM * clamp01((elapsed - (ROUND_SECONDS - FINAL_TRIM_SECONDS)) / FINAL_TRIM_SECONDS);
  const total = lerp(GHOST_UP_START, GHOST_UP_END, r) - trim;
  return {
    spawnEvery: lerp(1.1, 0.45, r), // seconds between spawns
    rise: total * 0.25,
    stay: total * 0.5,
    sink: total * 0.25,
  };
}

/**
 * How scary the graveyard is, 0 (calm night) to 1 (climax), for round progress p in [0,1].
 * Calm at first, building from about a third of the way in, strong by the last 10 seconds.
 */
const FINAL_PHASE_P = (ROUND_SECONDS - 10) / ROUND_SECONDS;
export function tensionAt(p) {
  if (p < 0.3) return lerp(0, 0.1, p / 0.3);
  if (p < FINAL_PHASE_P) return lerp(0.1, 0.8, (p - 0.3) / (FINAL_PHASE_P - 0.3));
  return lerp(0.8, 1, (p - FINAL_PHASE_P) / (1 - FINAL_PHASE_P));
}

const BG_CALM = new THREE.Color(0x0d0b1a);
const BG_BLOOD = new THREE.Color(0x230710);
const BG_FROZEN = new THREE.Color(0x0a2238);
const MOON_FROZEN = new THREE.Color(0xbfe9ff);
const MOONLIGHT_PALE = new THREE.Color(0x9db8ff);
const MOONLIGHT_RED = new THREE.Color(0xff4a3a);
const HEMI_CALM = new THREE.Color(0x6b5fb0);
const HEMI_RED = new THREE.Color(0x9a2a3c);
const DISC_PALE = new THREE.Color(0xf4f1d8);
const DISC_RED = new THREE.Color(0xc4121c);
const GLOW_PALE = new THREE.Color(0xbcd0ff);
const GLOW_RED = new THREE.Color(0xff2a2a);
const FOG_LIGHT = 0.022;
const FOG_THICK = 0.056;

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

const EPITAPHS = [
  'RIP',
  'HERE LIES\nAL B. BACK',
  'I TOLD YOU\nI WAS SICK',
  'GONE TO\nGET SNACKS',
  'HERE LIES\nANNE T. DOTE',
  'OUT OF\nOFFICE\nFOREVER',
  'SEE YOU AT\nMIDNIGHT',
  'BOO!',
  'WHACK ME\nIF YOU CAN',
];

/** Engraved-looking text on a transparent canvas, used as a texture on headstones. */
function makeEpitaphTexture(text, aspect) {
  const w = 512;
  const h = Math.round(w / aspect);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  const lines = text.split('\n');
  const fontFor = (px) => `italic 700 ${px}px Georgia, 'Times New Roman', serif`;
  let size = Math.min(150, (h * 0.8) / (lines.length * 1.2));
  c.font = fontFor(size);
  const widest = Math.max(...lines.map((l) => c.measureText(l).width));
  if (widest > w * 0.88) size *= (w * 0.88) / widest;
  c.font = fontFor(size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const lineH = size * 1.2;
  const y0 = h / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => {
    const y = y0 + i * lineH;
    c.fillStyle = 'rgba(255,255,255,0.28)'; // lit lower edge of the carving
    c.fillText(line, w / 2 + 2, y + 2);
    c.fillStyle = 'rgba(28,30,42,0.92)';
    c.fillText(line, w / 2, y);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** A six-armed snowflake drawn on a canvas, for the freezer ghost. */
function makeSnowflakeTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  c.translate(size / 2, size / 2);
  c.strokeStyle = '#ffffff';
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -26);
    c.stroke();
    c.lineWidth = 3;
    [[-14, 8], [-20, 6]].forEach(([y, len]) => {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(-len, y - len * 0.8);
      c.moveTo(0, y);
      c.lineTo(len, y - len * 0.8);
      c.stroke();
    });
    c.restore();
  }
  return new THREE.CanvasTexture(canvas);
}

/** Soft round glow used for ectoplasm puffs and lantern halos. */
function makeGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** A glowing jack-o'-lantern with a flickering light inside. */
function buildPumpkin(glowTex) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.5,
    roughness: 0.7,
  });
  const geo = new THREE.SphereGeometry(0.5, 28, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rib = 1 + 0.06 * Math.cos(Math.atan2(z, x) * 10); // vertical ribs
    pos.setX(i, x * rib);
    pos.setZ(i, z * rib);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, bodyMat);
  body.scale.y = 0.82;
  body.castShadow = true;
  group.add(body);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.085, 0.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x3f5a1e, roughness: 1 })
  );
  stem.position.set(0.03, 0.46, 0);
  stem.rotation.z = -0.25;
  group.add(stem);

  // Carved face: bright, unlit shapes that read as light shining out.
  const faceMat = new THREE.MeshBasicMaterial({ color: 0xffd36a, side: THREE.DoubleSide });
  const poly = (pts) => {
    const sh = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  };
  const eyeGeo = poly([[-0.075, -0.06], [0.075, -0.06], [0, 0.09]]);
  const eyeL = new THREE.Mesh(eyeGeo, faceMat);
  eyeL.position.set(-0.17, 0.1, 0.468);
  eyeL.rotation.z = 0.12;
  const eyeR = new THREE.Mesh(eyeGeo, faceMat);
  eyeR.position.set(0.17, 0.1, 0.468);
  eyeR.rotation.z = -0.12;
  const nose = new THREE.Mesh(poly([[-0.035, -0.03], [0.035, -0.03], [0, 0.04]]), faceMat);
  nose.position.set(0, 0.0, 0.5);
  const mouth = new THREE.Mesh(
    poly([
      [-0.26, -0.07], [-0.17, -0.01], [-0.09, -0.09], [0, -0.01], [0.09, -0.09],
      [0.17, -0.01], [0.26, -0.07], [0.2, -0.19], [0.1, -0.25], [-0.1, -0.25], [-0.2, -0.19],
    ]),
    faceMat
  );
  mouth.position.set(0, -0.06, 0.465);
  group.add(eyeL, eyeR, nose, mouth);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff8a2a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(2.6, 2.6, 1);
  halo.position.set(0, 0.05, 0.6);
  group.add(halo);

  const light = new THREE.PointLight(0xff8a2a, 5, 7, 2);
  light.position.set(0, 0.1, 0.7);
  group.add(light);
  return { group, light, halo };
}

/** A witch popping out of her grave: green face, pointed hat, purple robe and a broom. A trap, not a target. */
function buildWitchBust(glowTex) {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  const robe = mat(0x3a1f66, { emissive: 0x1d0f3a });
  const hatMat = mat(0x1a1030, { emissive: 0x0c0618 });
  const skin = mat(0x9bd77a, { emissive: 0x2d5016 });
  const band = mat(0xf97316, { emissive: 0x9a3a00 });
  const wood = mat(0x6b4a2b);
  const straw = mat(0xc9a13c);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb6ff8a });
  const add = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    group.add(o);
    return o;
  };
  add(new THREE.ConeGeometry(0.46, 1.0, 14), robe, 0, 0.5, 0);
  add(new THREE.SphereGeometry(0.21, 14, 12), skin, 0, 1.12, 0);
  add(new THREE.ConeGeometry(0.05, 0.2, 8), skin, 0, 1.08, 0.24).rotation.x = Math.PI / 2; // hooked nose
  [-0.08, 0.08].forEach((x) => add(new THREE.SphereGeometry(0.035, 8, 8), eyeMat, x, 1.16, 0.19));
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), hatMat, 0, 1.3, 0); // brim
  add(new THREE.CylinderGeometry(0.23, 0.25, 0.1, 14), band, 0, 1.36, 0);
  add(new THREE.ConeGeometry(0.24, 0.8, 14), hatMat, 0.03, 1.78, 0).rotation.z = 0.22;
  // broom held upright at her side
  add(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8), wood, 0.5, 0.75, 0.12).rotation.z = -0.12;
  add(new THREE.ConeGeometry(0.17, 0.42, 10), straw, 0.58, 0.12, 0.12).rotation.z = Math.PI - 0.12;

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x4ade80,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.scale.set(2.2, 2.4, 1);
  glow.position.set(0, 1.0, -0.15);
  group.add(glow);
  return group;
}

export class GameScene {
  /**
   * @param {HTMLElement} container element the canvas is appended to
   * @param {object} cb callbacks: onScore(score), onTime(secondsLeft),
   *   onWhack({kind, points, x, y, golden}), onEnd(finalScore), onPause(paused),
   *   onLightning({golden, delay, strength}) where delay is seconds until the thunder is heard,
   *   onSwap() when a ghost and a witch trade graves,
   *   onSpawn({kind}) for ghost/golden/boss/pumpkin/witch (the witch is a trap that curses you if whacked), onCombo({streak, active, activated, broke}),
   *   onBoost({left}) seconds of double points left, onBoss({hp, max}) or null,
   *   onFreeze({left, started}) or null while time is frozen, onAtmosphere({tension, red}) as the graveyard gets scarier, onCurse({type, left, started}) or null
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
    this.nextLightning = 7 + Math.random() * 6; // seconds of game time
    this.flashT = -1; // seconds since the current lightning started, -1 = none
    this.flashScale = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
    this.pumpkins = [];
    this.curDiff = difficulty(0);
    this.lastCurse = null;
    this.darkK = 0;
    this.lightK = 1;
    this.streak = 0;
    this.boostLeft = 0;
    this.lastBoostShown = 0;
    this.bossSpawned = false;
    this.nextPumpkin = 18;
    this.sparkT = 0;
    this.tension = 0;
    this.lastReported = -1;
    this.freezeLeft = 0; // freezer ghost: the round timer and the ghosts hold still
    this.lastFreezeShown = 0;
    this.freezeK = 0;
    this.flipK = 0; // flip curse: 0 = normal view, 1 = upside down
    this.flipRate = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 30 : 4;
    this.ghostTime = 0; // like gameTime, but it stands still while time is frozen
    this.shakeT = 0;
    this.nextSwapCheck = SWAP_CHECK_EVERY;
    this.swapPlan = []; // round times (seconds) at which the swaps of this round are due
    this.forceWitch = false; // set when a swap is due but no witch is up
    this.forceGhost = false; // set when a swap is due but no ghost is up
    this.curse = null; // { type: 'speed' | 'fog', left }
    this.lastCurseShown = 0;
    this.curseFogK = 0;
    this.nextFigure = 9 + Math.random() * 6;
    this.figureT = -1;
    this.goldenPending = false;
    this.goo = [];
    this.glowTex = makeGlowTexture();
    this.snowTex = makeSnowflakeTexture();

    this.ghosts = [];
    this.particles = [];
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.disposed = false;

    this._initRenderer();
    this._initScene();
    this.baseBg = new THREE.Color(0x0d0b1a);
    this.flashCol = new THREE.Color(0x6a5fc0);
    this._buildGround();
    this._buildSky();
    this._buildGraves();
    this._buildScenery();
    this._buildGhosts();
    this._buildPower();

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
    this.moon = moon;

    // Fill so graves/ghosts stay readable in the dark.
    this.hemi = new THREE.HemisphereLight(0x6b5fb0, 0x1a1626, 0.9);
    scene.add(this.hemi);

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
    this.moonMesh = moonMesh;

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
    this.moonGlow = glow;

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

        // Epitaph: text plane on the slab, or on a small plaque for the cross style.
        const epi = EPITAPHS[i];
        if (shape === 1) {
          const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.56, 0.08), stoneMat);
          plaque.position.set(0, 0.62, -0.32);
          plaque.castShadow = true;
          g.add(plaque);
          const txt = new THREE.Mesh(
            new THREE.PlaneGeometry(0.9, 0.5),
            new THREE.MeshStandardMaterial({
              map: makeEpitaphTexture(epi, 0.9 / 0.5),
              transparent: true,
              roughness: 1,
            })
          );
          txt.position.set(0, 0.62, -0.277);
          g.add(txt);
        } else {
          const txt = new THREE.Mesh(
            new THREE.PlaneGeometry(1.1, 0.85),
            new THREE.MeshStandardMaterial({
              map: makeEpitaphTexture(epi, 1.1 / 0.85),
              transparent: true,
              roughness: 1,
            })
          );
          txt.position.set(0, 0.68, -0.337);
          g.add(txt);
        }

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
    // Bare dead trees around the edges, built from shared tapered branches.
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1b1428, roughness: 1 });
    const branchGeo = new THREE.CylinderGeometry(0.5, 1, 1, 6);
    branchGeo.translate(0, 0.5, 0);
    const grow = (len, thick, depth) => {
      const node = new THREE.Group();
      const m = new THREE.Mesh(branchGeo, trunkMat);
      m.scale.set(thick, len, thick);
      m.castShadow = depth >= 2;
      node.add(m);
      if (depth > 0) {
        const kids = 2 + (Math.random() < 0.4 ? 1 : 0);
        for (let k = 0; k < kids; k++) {
          const child = grow(len * (0.6 + Math.random() * 0.18), thick * 0.58, depth - 1);
          child.position.y = len * (0.55 + Math.random() * 0.42);
          child.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * Math.PI * 2, 0.45 + Math.random() * 0.55);
          node.add(child);
        }
      }
      return node;
    };
    const addTree = (x, z, s, depth = 3) => {
      const t = grow(3.3 * s, 0.2 * s, depth);
      t.position.set(x, 0, z);
      t.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(t);
    };
    addTree(-8.6, -1.5, 1.2);
    addTree(-7.4, 4.6, 1.0);
    addTree(-10.5, -8, 1.5);
    addTree(9.2, -2.5, 1.3);
    addTree(8.0, 4.2, 1.0);
    addTree(11.5, -9, 1.6);
    addTree(-3.5, -11, 1.5, 2);
    addTree(4.5, -12.5, 1.7, 2);

    // Glowing jack-o'-lanterns near the edges, turned toward the camera.
    [
      [-5.6, 3.4, 1.0],
      [5.7, 2.4, 1.25],
      [-5.9, -3.6, 1.15],
      [5.4, -4.8, 0.9],
    ].forEach(([x, z, sc]) => {
      const pk = buildPumpkin(this.glowTex);
      pk.group.scale.setScalar(sc);
      pk.group.position.set(x, 0.41 * sc, z);
      pk.group.lookAt(0, pk.group.position.y, 14);
      this.scene.add(pk.group);
      this.pumpkins.push({ ...pk, phase: Math.random() * 10 });
    });

    this._buildHouse();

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

  /** A dark haunted house far behind the graves: one flickering window, and a figure that passes it. */
  _buildHouse() {
    const house = new THREE.Group();
    const wall = new THREE.MeshBasicMaterial({ color: 0x07050d });
    const roofMat = new THREE.MeshBasicMaterial({ color: 0x050409 });
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      house.add(m);
      return m;
    };

    add(new THREE.BoxGeometry(5.4, 2.3, 3), wall, 0, 1.15, 0); // main block
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-3.05, 0);
    roofShape.lineTo(3.05, 0);
    roofShape.lineTo(0, 1.4);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 3.4, bevelEnabled: false });
    roofGeo.translate(0, 0, -1.7);
    add(roofGeo, roofMat, 0, 2.3, 0);
    add(new THREE.BoxGeometry(1.4, 3.3, 1.4), wall, -2.9, 1.65, 0.2); // crooked tower
    add(new THREE.ConeGeometry(1.1, 1.3, 4), roofMat, -2.9, 3.95, 0.2).rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(0.45, 1.1, 0.45), wall, 1.6, 3.1, -0.3); // chimney

    // The one lit window, on the front face.
    const WIN_Z = 1.52;
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffb347, fog: false });
    const win = add(new THREE.PlaneGeometry(0.75, 1.05), winMat, 0.9, 1.35, WIN_Z);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x050409 });
    add(new THREE.BoxGeometry(0.07, 1.05, 0.04), frameMat, 0.9, 1.35, WIN_Z + 0.02); // panes
    add(new THREE.BoxGeometry(0.75, 0.07, 0.04), frameMat, 0.9, 1.35, WIN_Z + 0.02);
    add(new THREE.BoxGeometry(0.9, 0.08, 0.05), frameMat, 0.9, 1.9, WIN_Z + 0.02); // frame
    add(new THREE.BoxGeometry(0.9, 0.08, 0.05), frameMat, 0.9, 0.8, WIN_Z + 0.02);
    add(new THREE.BoxGeometry(0.08, 1.15, 0.05), frameMat, 0.5, 1.35, WIN_Z + 0.02);
    add(new THREE.BoxGeometry(0.08, 1.15, 0.05), frameMat, 1.3, 1.35, WIN_Z + 0.02);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xff9a3c,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    halo.scale.set(3.4, 3.8, 1);
    halo.position.set(0.9, 1.35, WIN_Z + 0.05);
    house.add(halo);

    // A shadowy figure that slides past the window, in front of the glow.
    const figMat = new THREE.MeshBasicMaterial({ color: 0x030206, fog: false, side: THREE.DoubleSide });
    const torso = new THREE.Shape();
    torso.moveTo(-0.12, 0);
    torso.lineTo(0.12, 0);
    torso.lineTo(0.09, 0.4);
    torso.quadraticCurveTo(0, 0.48, -0.09, 0.4);
    torso.closePath();
    const figure = new THREE.Group();
    figure.add(new THREE.Mesh(new THREE.ShapeGeometry(torso), figMat));
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), figMat);
    head.position.y = 0.55;
    figure.add(head);
    figure.position.set(0.9, 0.9, WIN_Z + 0.01);
    figure.visible = false;
    house.add(figure);

    house.position.set(3.0, 0, -8.8);
    house.rotation.y = -0.2;
    this.scene.add(house);
    this.house = { group: house, winMat, halo, figure, winX: 0.9 };
  }

  /** Window flicker, and the figure that passes it every so often. */
  _updateHouse(dt, time) {
    const h = this.house;
    const dropout = Math.pow(Math.max(0, Math.sin(time * 0.8 + 2)), 30); // now and then the light nearly dies
    const flick = 0.5 + 0.2 * Math.sin(time * 9) * Math.sin(time * 3.7) + 0.1 * Math.sin(time * 23);
    const k = Math.min(0.85, Math.max(0.12, flick * (1 - 0.85 * dropout)));
    h.winMat.color.setRGB(k, k * 0.6, k * 0.22);
    h.halo.material.opacity = 0.42 * k;

    this.nextFigure -= dt;
    if (this.nextFigure <= 0 && this.figureT < 0) {
      this.figureT = 0;
      this.nextFigure = 12 + Math.random() * 14;
    }
    if (this.figureT >= 0) {
      this.figureT += dt;
      const dur = 3.4;
      const k2 = Math.min(1, this.figureT / dur);
      // walks across, stops for a moment in the middle as if looking out, then walks on
      const eased = k2 < 0.42 ? k2 / 0.42 * 0.5 : k2 < 0.58 ? 0.5 : 0.5 + (k2 - 0.58) / 0.42 * 0.5;
      h.figure.position.x = h.winX - 0.5 + eased;
      h.figure.position.y = 0.9 + Math.sin(this.figureT * 6) * 0.01;
      h.figure.visible = true;
      if (k2 >= 1) {
        this.figureT = -1;
        h.figure.visible = false;
      }
    }
  }

  _buildGhosts() {
    this.ghostGeo = buildGhostGeometry();
    this.eyeGeo = new THREE.SphereGeometry(0.075, 10, 10);
    this.mouthGeo = new THREE.SphereGeometry(0.07, 10, 10);
    this.crownGeo = new THREE.TorusGeometry(0.28, 0.05, 8, 20);
    this.hitGeo = new THREE.CylinderGeometry(0.8, 0.8, 2.2, 10);
    this.mouthMat = new THREE.MeshBasicMaterial({ color: 0x05060c });
    this.haloGeo = new THREE.SphereGeometry(0.075, 10, 10);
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

    // The boss: pale body with a strong red glow, shared because there is only one.
    this.bossMat = new THREE.MeshStandardMaterial({
      color: 0xffd9d9,
      emissive: 0xdc2626,
      emissiveIntensity: 1.0,
      roughness: 0.5,
      transparent: true,
      opacity: NORMAL_OPACITY,
    });

    this.graves.forEach((grave) => {
      const root = new THREE.Group();
      root.position.set(grave.x, HIDDEN_Y, grave.z);
      root.visible = false;

      const normalMat = makeNormalMat();
      const goldMat = makeGoldMat();
      const powerMat = (color, emissive, extra = {}) =>
        new THREE.MeshStandardMaterial({
          color,
          emissive,
          emissiveIntensity: 0.85,
          roughness: 0.5,
          transparent: true,
          opacity: NORMAL_OPACITY,
          ...extra,
        });
      const splitMat = powerMat(0xd6b8ff, 0x7c3aed); // purple
      const bombMat = powerMat(0xffb4b4, 0xdc2626); // red
      const freezeMat = powerMat(0xd8f4ff, 0x38bdf8, { roughness: 0.2, metalness: 0.3 }); // icy blue
      const ghostGroup = new THREE.Group();
      root.add(ghostGroup);
      const body = new THREE.Mesh(this.ghostGeo, normalMat);
      body.castShadow = true;
      ghostGroup.add(body);

      // Glowing eyes: bright core plus a soft additive halo.
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: EYE_HALO_OPACITY,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const eyeL = new THREE.Mesh(this.eyeGeo, eyeMat);
      eyeL.position.set(-0.17, 0.68, 0.44);
      eyeL.scale.set(1.15, 1.7, 0.6);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.17;
      const haloL = new THREE.Mesh(this.haloGeo, haloMat);
      haloL.position.copy(eyeL.position);
      haloL.scale.set(3, 4.2, 1.4);
      const haloR = haloL.clone();
      haloR.position.x = 0.17;
      const mouth = new THREE.Mesh(this.mouthGeo, this.mouthMat);
      mouth.position.set(0, 0.42, 0.5);
      mouth.scale.set(1.2, 1.7, 0.5);
      ghostGroup.add(eyeL, eyeR, haloL, haloR, mouth);

      const crown = new THREE.Mesh(this.crownGeo, goldMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.08;
      crown.visible = false;
      ghostGroup.add(crown);

      // Decorations that tell the powered ghosts apart at a glance.
      const deco = new THREE.Group();
      deco.visible = false;
      ghostGroup.add(deco);

      const splitDeco = new THREE.Group(); // two purple orbs circling the head: it will split in two
      const orbs = [0, 1].map(() => {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0xf0d9ff }));
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.glowTex, color: 0xa855f7, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        halo.scale.set(0.5, 0.5, 1);
        orb.add(halo);
        splitDeco.add(orb);
        return orb;
      });
      deco.add(splitDeco);

      const bombDeco = new THREE.Group(); // a black cap with a burning fuse
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.6 }));
      cap.position.set(0, 1.0, 0);
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 1 }));
      fuse.position.set(0.07, 1.2, 0);
      fuse.rotation.z = -0.35;
      const spark = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffb347, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      spark.scale.set(0.4, 0.4, 1);
      spark.position.set(0.19, 1.36, 0);
      bombDeco.add(cap, fuse, spark);
      deco.add(bombDeco);

      const iceDeco = new THREE.Group(); // ice spikes on the head and drifting snowflakes
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xbfefff, emissive: 0x38bdf8, emissiveIntensity: 0.8, roughness: 0.2, transparent: true, opacity: 0.92 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), iceMat);
        spike.position.set(Math.cos(a) * 0.2, 1.02, Math.sin(a) * 0.2);
        spike.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        iceDeco.add(spike);
      }
      const snow = Array.from({ length: 7 }, () => {
        const flake = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.snowTex, color: 0xd6f4ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        flake.scale.set(0.3, 0.3, 1);
        iceDeco.add(flake);
        return flake;
      });
      deco.add(iceDeco);

      const witch = buildWitchBust(this.glowTex);
      witch.visible = false;
      root.add(witch);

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
        splitMat,
        bombMat,
        freezeMat,
        deco,
        splitDeco,
        bombDeco,
        iceDeco,
        orbs,
        spark,
        snow,
        power: null, // splitter | bomber | freezer, for a powered ghost
        fuseT: 0,
        eyeMat,
        haloMat,
        sinkFrom: UP_Y,
        hiddenY: HIDDEN_Y,
        hp: 0,
        hitFlash: 0,
        swap: null,
        attached: null,
        crown,
        ghostGroup,
        witchGroup: witch,
        kind: 'ghost', // ghost | mini | witch | pumpkin | boss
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

  /** Shared pieces for the power-up pumpkin and the boss. They attach to a grave slot when used. */
  _buildPower() {
    const pk = buildPumpkin(this.glowTex);
    pk.group.remove(pk.light); // the light lives in the scene so the light count never changes
    pk.group.scale.setScalar(1.3);
    pk.group.position.y = 0.55;
    pk.halo.scale.set(4.4, 4.4, 1);
    pk.halo.material.color.set(0xffd36a);
    pk.halo.material.opacity = 0.8;
    this.powerGroup = pk.group;
    this.powerHalo = pk.halo;

    this.powerLight = new THREE.PointLight(0xffb347, 0, 9, 2);
    this.scene.add(this.powerLight);

    this.bossGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xff2020,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.bossGlow.scale.set(2.6, 3.2, 1);
    this.bossGlow.position.set(0, 0.55, 0.1);
  }

  _castCurse(type) {
    this.curse = { type, left: CURSE_SECONDS };
    this.lastCurseShown = CURSE_SECONDS;
    this.cb.onCurse?.({ type, left: CURSE_SECONDS, started: true });
  }

  /** A random curse, never the same one twice in a row. Returns its type. */
  _castRandomCurse() {
    const options = CURSE_TYPES.filter((c) => c !== this.lastCurse);
    const type = options[Math.floor(Math.random() * options.length)];
    this.lastCurse = type;
    this._castCurse(type);
    return type;
  }

  _endCurse() {
    if (!this.curse) return;
    this.curse = null;
    this.cb.onCurse?.(null);
  }

  /** Ghosts move this much faster while the speed curse is on. */
  _speedMul() {
    return this.curse && this.curse.type === 'speed' ? CURSE_SPEED : 1;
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
    this.tension = 0; // every round starts as a calm night
    // Plan this round's swaps: 2 or 3, spread over the round, never more.
    const count = SWAP_COUNT[0] + Math.floor(Math.random() * (SWAP_COUNT[1] - SWAP_COUNT[0] + 1));
    this.swapPlan = [];
    let due = SWAP_FIRST[0] + Math.random() * (SWAP_FIRST[1] - SWAP_FIRST[0]);
    for (let i = 0; i < count && due < ROUND_SECONDS - 8; i++) {
      this.swapPlan.push(due);
      due += SWAP_SPACING[0] + Math.random() * (SWAP_SPACING[1] - SWAP_SPACING[0]);
    }
    this.forceWitch = false;
    this.forceGhost = false;
    this.freezeLeft = 0;
    this.freezeK = 0;
    this.flipK = 0;
    this.cb.onFreeze?.(null);
    this.curse = null;
    this.cb.onCurse?.(null);
    this.lastReported = -1;
    this.streak = 0;
    this.boostLeft = 0;
    this.lastBoostShown = 0;
    this.bossSpawned = false;
    this.nextPumpkin = PUMPKIN_FIRST[0] + Math.random() * (PUMPKIN_FIRST[1] - PUMPKIN_FIRST[0]);
    this.cb.onCombo?.({ streak: 0, active: false });
    this.cb.onBoost?.({ left: 0 });
    this.cb.onBoss?.(null);
    this.cb.onScore?.(0);
    this.cb.onTime?.(ROUND_SECONDS);
  }

  /** Freezes or resumes the round (timer, spawns, ghosts, witches, particles). */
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
    if (g.attached) {
      g.root.remove(g.attached);
      g.attached = null;
    }
    g.hiddenY = HIDDEN_Y;
    g.hp = 0;
    g.hitFlash = 0;
    g.swap = null;
    g.power = null;
    g.deco.visible = false;
    g.root.position.set(g.grave.x, HIDDEN_Y, g.grave.z);
    g.root.rotation.set(0, 0, 0);
    g.root.scale.setScalar(1);
    g.eyeMat.opacity = 1;
    g.haloMat.opacity = EYE_HALO_OPACITY;
  }

  /** Distance from the point (px, pz) to the straight line segment (ax, az)-(bx, bz). */
  _segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = clamp01(((px - ax) * dx + (pz - az) * dz) / len2);
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }

  /** True if some target is standing in, sliding into, or sliding across this grave. */
  _occupied(grave) {
    return this.ghosts.some((s) => {
      if (s.state === 'idle') return false;
      const near = (x, z) => Math.abs(x - grave.x) < 1 && Math.abs(z - grave.z) < 1;
      if (near(s.root.position.x, s.root.position.z)) return true;
      return !!s.swap && (near(s.swap.toX, s.swap.toZ) || this._segDist(grave.x, grave.z, s.swap.fromX, s.swap.fromZ, s.swap.toX, s.swap.toZ) < 1.4);
    });
  }

  /** Idle slots whose own grave is really empty (a swapped target may be standing in it). */
  _freeSlots() {
    return this.ghosts.filter((g) => g.state === 'idle' && !this._occupied(g.grave));
  }

  /** Every so often, a ghost and a witch that are both up slide across and trade graves. */
  _maybeSwap() {
    // Only the planned swaps happen (2 or 3 per round), and only once one is due.
    if (!this.swapPlan.length || ROUND_SECONDS - this.timeLeft < this.swapPlan[0]) return;
    const up = (x) => (x.state === 'rising' || x.state === 'up') && !x.swap;
    const ghosts = this.ghosts.filter((x) => (x.kind === 'ghost' || x.kind === 'mini') && up(x));
    const witches = this.ghosts.filter((x) => x.kind === 'witch' && up(x));
    if (!ghosts.length || !witches.length) {
      // A swap is due but one of the pair is missing: make the next spawn the one that is missing.
      if (ghosts.length) this.forceWitch = true; // a witch, right beside a ghost
      else if (witches.length) this.forceGhost = true;
      return;
    }
    if (this.ghosts.some((x) => x.swap)) return; // one swap at a time
    const a = ghosts[Math.floor(Math.random() * ghosts.length)];
    const b = witches[Math.floor(Math.random() * witches.length)];
    // The straight path between the two graves must be clear of every other target (the boss is wide).
    const blocked = this.ghosts.some(
      (x) =>
        x !== a &&
        x !== b &&
        x.state !== 'idle' &&
        this._segDist(x.root.position.x, x.root.position.z, a.root.position.x, a.root.position.z, b.root.position.x, b.root.position.z) <
          (x.kind === 'boss' ? 2.4 : 1.5)
    );
    if (blocked) return;
    this.swapPlan.shift();
    // keep the next ones spread out, even if this one came late
    const now = ROUND_SECONDS - this.timeLeft;
    this.swapPlan = this.swapPlan.map((t, i) => Math.max(t, now + SWAP_SPACING[0] * (i + 1)));
    this.forceWitch = false;
    this.forceGhost = false;
    const ax = a.root.position.x;
    const az = a.root.position.z;
    const bx = b.root.position.x;
    const bz = b.root.position.z;
    // both bulge to the same "side" of their own direction of travel, which are opposite sides in the world
    a.swap = { fromX: ax, fromZ: az, toX: bx, toZ: bz, t: 0, side: 1 };
    b.swap = { fromX: bx, fromZ: bz, toX: ax, toZ: az, t: 0, side: 1 };
    // little puffs where they were, so the trade is easy to notice
    this._burstAt(new THREE.Vector3(ax, 0.6, az), 0xa78bfa, 8);
    this._burstAt(new THREE.Vector3(bx, 0.6, bz), 0x4ade80, 8);
    this.cb.onSwap?.();
  }

  _updateSwaps(dt) {
    this.ghosts.forEach((g) => {
      if (!g.swap) return;
      const w = g.swap;
      w.t += dt;
      const k = clamp01(w.t / SWAP_SECONDS);
      const e = k * k * (3 - 2 * k);
      // they pass each other on opposite sides (at right angles to their path) instead of walking through one another
      const dx = w.toX - w.fromX;
      const dz = w.toZ - w.fromZ;
      const len = Math.hypot(dx, dz) || 1;
      const bulge = w.side * Math.sin(k * Math.PI) * 0.9;
      g.root.position.x = lerp(w.fromX, w.toX, e) + (-dz / len) * bulge;
      g.root.position.z = lerp(w.fromZ, w.toZ, e) + (dx / len) * bulge;
      if (k >= 1) {
        g.root.position.x = w.toX;
        g.root.position.z = w.toZ;
        g.swap = null;
      }
    });
  }

  /** A free slot right beside a ghost that is up, so the witch is easy to tap by mistake. */
  _slotNearGhost(free, chance = WITCH_NEAR_GHOST) {
    if (Math.random() >= chance) return null;
    const ghosts = this.ghosts.filter((x) => (x.kind === 'ghost' || x.kind === 'mini') && (x.state === 'rising' || x.state === 'up'));
    const close = free.filter((f) => ghosts.some((x) => Math.abs(x.root.position.x - f.grave.x) < 3.3 && Math.abs(x.root.position.z - f.grave.z) < 3.3));
    return close.length ? close[Math.floor(Math.random() * close.length)] : null;
  }

  /** Picks what to spawn (ghost or witch) and where, respecting the caps. */
  _spawnTarget(d, elapsed) {
    const free = this._freeSlots();
    if (!free.length) return;

    const live = this.ghosts.filter((g) => g.state !== 'idle');
    const ghostsUp = live.filter((g) => g.kind === 'ghost').length;
    const witchesUp = live.filter((g) => g.kind === 'witch').length;
    const maxGhosts = elapsed < WARMUP_SECONDS ? MAX_GHOSTS_WARMUP : MAX_GHOSTS;
    const witchesAllowed = elapsed >= WARMUP_SECONDS && witchesUp < MAX_WITCHES;

    let kind = null;
    const forced = this.forceWitch && witchesAllowed;
    if (this.forceGhost && ghostsUp < maxGhosts) {
      kind = 'ghost';
      this.forceGhost = false;
    } else if (forced) {
      kind = 'witch';
      this.forceWitch = false;
    } else if (witchesAllowed && Math.random() < WITCH_CHANCE) kind = 'witch';
    else if (ghostsUp < maxGhosts) kind = 'ghost';
    else if (witchesAllowed) kind = 'witch';
    if (!kind) return;

    const g = (kind === 'witch' && this._slotNearGhost(free, forced ? 1 : WITCH_NEAR_GHOST)) || free[Math.floor(Math.random() * free.length)];
    g.kind = kind;
    g.ghostGroup.visible = kind === 'ghost';
    g.witchGroup.visible = kind === 'witch';
    g.hiddenY = HIDDEN_Y;

    if (kind === 'ghost') {
      g.golden = Math.random() < GOLDEN_CHANCE;
      g.power = null;
      if (!g.golden && elapsed >= WARMUP_SECONDS) {
        const idx = Math.floor(Math.random() / POWER_GHOST_CHANCE); // each power has its own slice of the dice
        if (idx < POWER_TYPES.length) g.power = POWER_TYPES[idx];
      }
      this._styleGhost(g);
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

    if (kind === 'witch') this.cb.onSpawn?.({ kind: 'witch' });
    if (kind === 'ghost') {
      this.cb.onSpawn?.({ kind: g.golden ? 'golden' : g.power || 'ghost' });
      // The golden ghost arrives with lightning and thunder.
      if (g.golden) {
        this._triggerLightning(true);
        if (this._finaleR() === 0) this.nextLightning = Math.max(this.nextLightning, 9);
      }
    }
  }

  /** Body colour, eye glow and decorations for a normal, golden or powered ghost. */
  _styleGhost(g) {
    const look = {
      golden: [g.goldMat, 0xfff0b0, 0xfbbf24],
      splitter: [g.splitMat, 0xf5d0fe, 0xa855f7],
      bomber: [g.bombMat, 0xff6a6a, 0xff2020],
      freezer: [g.freezeMat, 0xe6f8ff, 0x38bdf8],
      normal: [g.normalMat, 0x7dffb0, 0x4ade80],
    }[g.golden ? 'golden' : g.power || 'normal'];
    g.body.material = look[0];
    g.eyeMat.color.set(look[1]);
    g.haloMat.color.set(look[2]);
    g.crown.visible = g.golden;
    g.deco.visible = !!g.power;
    g.splitDeco.visible = g.power === 'splitter';
    g.bombDeco.visible = g.power === 'bomber';
    g.iceDeco.visible = g.power === 'freezer';
  }

  /** Splitter ghost: two small ghosts pop up in nearby graves (the neighbours first, then any free grave). */
  _spawnMinis(parent) {
    const i = parent.grave.index;
    const row = Math.floor(i / 3);
    const col = i % 3;
    const free = this._freeSlots();
    const shuffle = (a) => a.sort(() => Math.random() - 0.5);
    const near = shuffle(free.filter((g) => Math.abs(Math.floor(g.grave.index / 3) - row) <= 1 && Math.abs((g.grave.index % 3) - col) <= 1));
    const far = shuffle(free.filter((g) => !near.includes(g)));
    const d = this.curDiff;
    [...near, ...far].slice(0, 2).forEach((g) => {
      g.kind = 'mini';
      g.golden = false;
      g.power = null;
      g.ghostGroup.visible = true;
      g.witchGroup.visible = false;
      g.hiddenY = HIDDEN_Y;
      g.body.material = g.splitMat;
      g.eyeMat.color.set(0xf5d0fe);
      g.haloMat.color.set(0xa855f7);
      g.crown.visible = false;
      g.deco.visible = false;
      g.dur = { rise: d.rise, stay: d.stay * 1.1, sink: d.sink };
      g.state = 'rising';
      g.t = 0;
      g.root.visible = true;
      g.root.rotation.set(0, 0, 0);
      g.root.scale.setScalar(MINI_SCALE);
      g.root.position.set(g.grave.x, HIDDEN_Y, g.grave.z);
      this.cb.onSpawn?.({ kind: 'mini' });
    });
  }

  /** Bomber ghost: every other ghost that is up is blown away. Returns how many were cleared. */
  _explode(bomber) {
    let cleared = 0;
    this.ghosts.forEach((g) => {
      if (g === bomber) return;
      if (g.kind !== 'ghost' && g.kind !== 'mini') return;
      if (g.state !== 'rising' && g.state !== 'up' && g.state !== 'sinking') return;
      cleared += 1;
      g.popFrom = g.root.scale.x;
      g.state = 'popping';
      g.t = 0;
      g.deco.visible = false;
      this._burstAt(g.root.position.clone().add(new THREE.Vector3(0, 0.9 * g.root.scale.y, 0)), 0xff7a2a, 22);
      this._spawnGoo(g);
    });
    this.shakeT = 0.4;
    return cleared;
  }

  /** Freezer ghost: the round timer and all ghosts hold still for a few seconds. */
  _freeze() {
    this.freezeLeft = FREEZE_SECONDS;
    this.lastFreezeShown = FREEZE_SECONDS;
    this.cb.onFreeze?.({ left: FREEZE_SECONDS, started: true });
    // Anything on its way back down climbs up again, so every ghost stays up.
    this.ghosts.forEach((g) => {
      if (g.state !== 'sinking') return;
      const e = clamp01((g.root.position.y - g.hiddenY) / (UP_Y - g.hiddenY));
      g.state = 'rising';
      g.t = g.dur.rise * (1 - Math.pow(1 - e, 1 / 3)); // continue the rise from where it is
    });
  }

  /** Spinning orbs, a burning fuse and drifting snowflakes. */
  _animateDeco(g, dt, time) {
    if (!g.power || g.state === 'idle' || g.state === 'popping') return;
    if (g.power === 'splitter') {
      g.orbs.forEach((orb, i) => {
        const a = time * 3 + i * Math.PI;
        orb.position.set(Math.cos(a) * 0.58, 0.85 + Math.sin(time * 2 + i) * 0.08, Math.sin(a) * 0.58);
      });
    } else if (g.power === 'bomber') {
      const f = 0.4 + 0.12 * Math.sin(time * 40) + 0.06 * Math.sin(time * 23 + 1);
      g.spark.scale.set(f, f, 1);
      g.spark.material.opacity = 0.75 + 0.25 * Math.sin(time * 31);
      g.fuseT -= dt;
      if (g.fuseT <= 0 && this.freezeLeft <= 0) {
        g.fuseT = 0.08;
        const o = g.root.position.clone();
        o.y += 1.36 * g.root.scale.y;
        o.x += 0.19;
        this._addParticle(o, new THREE.Vector3((Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2), Math.random() < 0.5 ? 0xffc247 : 0xff7a2a, 0.35);
      }
    } else if (g.power === 'freezer') {
      g.snow.forEach((flake, i) => {
        const phase = (time * 0.35 + i / g.snow.length) % 1;
        const a = time * 1.2 + i * 0.9;
        const r = 0.55 + 0.15 * Math.sin(i * 1.7);
        flake.position.set(Math.cos(a) * r, 1.5 - phase * 1.5, Math.sin(a) * r);
        flake.material.rotation = time + i;
      });
    }
  }

  /** The boss: a big red-glowing ghost that needs 3 whacks. Returns false if no grave is free yet. */
  _spawnBoss() {
    const free = this._freeSlots();
    if (!free.length) return false;
    const g = free.find((x) => x.grave.index === 4) || free[Math.floor(Math.random() * free.length)];
    g.kind = 'boss';
    g.golden = false;
    g.hp = BOSS_HITS;
    g.hiddenY = -3.4; // a big body needs a deeper hiding place
    g.ghostGroup.visible = true;
    g.witchGroup.visible = false;
    g.body.material = this.bossMat;
    g.crown.visible = false;
    g.eyeMat.color.set(0xff3030);
    g.haloMat.color.set(0xff0000);
    g.haloMat.opacity = 0.8;
    g.dur = { rise: 0.7, stay: Infinity, sink: 0.4 }; // stays until beaten or the round ends
    g.state = 'rising';
    g.t = 0;
    g.root.visible = true;
    g.root.rotation.set(0, 0, 0);
    g.root.scale.setScalar(BOSS_SCALE);
    g.root.position.set(g.grave.x, g.hiddenY, g.grave.z);
    g.root.add(this.bossGlow);
    g.attached = this.bossGlow;
    this.bossSpawned = true;
    this.cb.onSpawn?.({ kind: 'boss' });
    this.cb.onBoss?.({ hp: BOSS_HITS, max: BOSS_HITS });
    return true;
  }

  /** The glowing power-up pumpkin pops up from a random free grave. */
  _spawnPumpkin(d) {
    const free = this._freeSlots();
    if (!free.length) return false;
    const g = free[Math.floor(Math.random() * free.length)];
    g.kind = 'pumpkin';
    g.golden = false;
    g.hiddenY = HIDDEN_Y;
    g.ghostGroup.visible = false;
    g.witchGroup.visible = false;
    g.dur = { rise: d.rise * 1.1, stay: d.stay * 1.6, sink: d.sink };
    g.state = 'rising';
    g.t = 0;
    g.root.visible = true;
    g.root.rotation.set(0, 0, 0);
    g.root.scale.setScalar(1);
    g.root.position.set(g.grave.x, HIDDEN_Y, g.grave.z);
    g.root.add(this.powerGroup);
    g.attached = this.powerGroup;
    this.cb.onSpawn?.({ kind: 'pumpkin' });
    return true;
  }

  /** After a ghost sinks unwhacked, a witch may pop up from the same grave. */
  _revengeWitch(g, x = g.grave.x, z = g.grave.z) {
    const elapsed = ROUND_SECONDS - this.timeLeft;
    if (!this.running || this.paused || elapsed < WARMUP_SECONDS) return;
    if (Math.random() >= REVENGE_WITCH_CHANCE) return;
    const witchesUp = this.ghosts.filter((x) => x.state !== 'idle' && x.kind === 'witch').length;
    if (witchesUp >= MAX_WITCHES_REVENGE) return;
    if (this._occupied({ x, z })) return; // something is sliding through this grave
    const d = this.curDiff;
    g.kind = 'witch';
    g.golden = false;
    g.ghostGroup.visible = false;
    g.witchGroup.visible = true;
    g.dur = { rise: d.rise, stay: d.stay, sink: d.sink };
    g.state = 'rising';
    g.t = 0;
    g.root.visible = true;
    g.root.scale.setScalar(1);
    g.root.position.set(x, HIDDEN_Y, z);
    this.cb.onSpawn?.({ kind: 'witch' });
  }

  _endRound() {
    this.timeLeft = 0;
    this._endCurse();
    if (this.freezeLeft > 0) {
      this.freezeLeft = 0;
      this.cb.onFreeze?.(null);
    }
    this.cb.onTime?.(0);
    this.boostLeft = 0;
    this.streak = 0;
    this.cb.onBoost?.({ left: 0 });
    this.cb.onBoss?.(null);
    this.cb.onCombo?.({ streak: 0, active: false });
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
      .filter((g) => ['rising', 'up', 'sinking'].includes(g.state))
      .map((g) => g.hit);
    // updateMatrixWorld is current from the last render
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) {
      this._breakStreak(); // a click on an empty grave or empty ground
      return;
    }

    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const obj = hits[0].object;
    this._whack(obj.userData.ghost, sx, sy);
  }

  /** Points are doubled (never quadrupled) by the combo OR the pumpkin power-up. */
  _multiplier() {
    return this.streak >= COMBO_THRESHOLD || this.boostLeft > 0 ? 2 : 1;
  }

  _breakStreak() {
    if (this.streak === 0) return;
    this.streak = 0;
    this.cb.onCombo?.({ streak: 0, active: false, broke: true });
  }

  _whack(ghost, sx, sy) {
    const kind = ghost.kind;
    let points = 0;
    let mult = 1;
    let defeated = false;

    let curse = null;
    let cleared = 0;

    if (kind === 'witch') {
      // Whacking a witch is a mistake: no points, the streak breaks, and she curses the round.
      this._breakStreak();
      curse = this._castRandomCurse();
    } else if (kind === 'pumpkin') {
      this.boostLeft = POWER_SECONDS;
      this.lastBoostShown = POWER_SECONDS;
      this.cb.onBoost?.({ left: POWER_SECONDS });
    } else if (kind === 'boss') {
      ghost.hp -= 1;
      if (ghost.hp > 0) {
        ghost.hitFlash = 0.28;
        this.cb.onBoss?.({ hp: ghost.hp, max: BOSS_HITS });
        this.cb.onWhack?.({ kind: 'boss', points: 0, hit: true, x: sx, y: sy, golden: false });
        return;
      }
      defeated = true;
      mult = this._multiplier();
      points = BOSS_POINTS * mult;
      this.cb.onBoss?.(null);
    } else {
      // normal or golden ghost: counts toward the combo streak
      this.streak += 1;
      const activated = this.streak === COMBO_THRESHOLD;
      mult = this._multiplier();
      let base = ghost.golden ? GOLDEN_POINTS : NORMAL_POINTS;
      if (ghost.power === 'bomber') {
        cleared = this._explode(ghost); // +1 for each ghost blown away
        base += cleared;
      }
      points = base * mult;
      this.cb.onCombo?.({ streak: this.streak, active: this.streak >= COMBO_THRESHOLD, activated });
    }

    this.score = Math.max(0, this.score + points); // score never goes below 0
    ghost.popFrom = ghost.root.scale.x;
    ghost.state = 'popping';
    ghost.t = 0;
    this._burst(ghost);
    ghost.deco.visible = false;
    if (kind !== 'witch' && kind !== 'pumpkin') this._spawnGoo(ghost);
    if (ghost.power === 'splitter') this._spawnMinis(ghost);
    else if (ghost.power === 'freezer') this._freeze();
    this.cb.onScore?.(this.score);
    this.cb.onWhack?.({ kind, points, mult, defeated, curse, power: ghost.power, cleared, x: sx, y: sy, golden: ghost.golden });
  }

  _burst(ghost) {
    const k = ghost.kind;
    const color =
      ghost.power === 'splitter' ? 0xc084fc : ghost.power === 'bomber' ? 0xff7a2a : ghost.power === 'freezer' ? 0x9be7ff : k === 'mini' ? 0xd8b4fe : k === 'witch' ? 0xa78bfa : k === 'boss' ? 0xff4a4a : k === 'pumpkin' ? 0xffd36a : ghost.golden ? 0xfbbf24 : 0xb4f5c8;
    const origin = ghost.root.position.clone();
    origin.y += 0.9 * ghost.root.scale.y;
    const count = k === 'boss' || ghost.power === 'bomber' ? 44 : ghost.golden || k === 'pumpkin' ? 24 : 14;
    this._burstAt(origin, color, count);
  }

  _burstAt(origin, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = 1.5 + Math.random() * 2.5;
      const out = 1.2 + Math.random() * 2;
      this._addParticle(
        origin,
        new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out),
        color,
        0.55 + Math.random() * 0.25
      );
    }
  }

  _addParticle(origin, vel, color, max) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const m = new THREE.Mesh(this._partGeo || (this._partGeo = new THREE.SphereGeometry(0.07, 6, 6)), mat);
    m.position.copy(origin);
    this.particles.push({ mesh: m, vel, life: 0, max });
    this.scene.add(m);
  }

  // ---------------------------------------------------------------- update
  _updateGhost(g, dt, time) {
    const { rise, stay, sink } = g.dur;
    // While time is frozen, ghosts that are up stay up. Rising ones finish rising, and popping ones finish popping.
    const hold = this.freezeLeft > 0 && g.state !== 'rising' && g.state !== 'popping';
    if (!hold) g.t += dt * (g.kind === 'boss' ? 1 : this._speedMul());
    this._animateDeco(g, dt, time);
    const sway = Math.sin(time * 3 + g.phase);

    switch (g.state) {
      case 'rising': {
        const k = clamp01(g.t / rise);
        g.root.position.y = lerp(g.hiddenY, UP_Y, easeOutCubic(k));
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
        g.root.position.y = lerp(g.sinkFrom, g.hiddenY, easeInQuad(k));
        if (k >= 1) {
          const wasGhost = g.kind === 'ghost';
          // where it really was (or was sliding to): not necessarily its own grave after a swap
          const spot = g.swap ? { x: g.swap.toX, z: g.swap.toZ } : { x: g.root.position.x, z: g.root.position.z };
          this._resetGhost(g);
          if (wasGhost) this._revengeWitch(g, spot.x, spot.z);
        }
        break;
      }
      case 'popping': {
        const k = clamp01(g.t / 0.14);
        if (g.kind === 'witch' || g.kind === 'pumpkin') {
          g.root.scale.setScalar((g.popFrom || 1) * (1 - k * 0.9)); // witches and pumpkins shrink away
          if (k >= 1) this._resetGhost(g);
        } else {
          g.root.scale.setScalar((g.popFrom || 1) * (1 + k * 0.35));
          g.eyeMat.opacity = 1 - k;
          g.haloMat.opacity = EYE_HALO_OPACITY * (1 - k);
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
    // Boss hit reaction: a quick swell and shake.
    if (g.hitFlash > 0 && g.state !== 'popping') {
      g.hitFlash = Math.max(0, g.hitFlash - dt);
      const f = g.hitFlash / 0.28;
      g.root.scale.setScalar(BOSS_SCALE * (1 + 0.14 * f));
      g.root.rotation.z += Math.sin(time * 70) * 0.18 * f;
    }
  }

  /** Glow, light and sparkles that make the power-up pumpkin easy to spot. */
  _updatePower(dt, time) {
    const g = this.ghosts.find((x) => x.kind === 'pumpkin' && x.state !== 'idle');
    if (!g) {
      this.powerLight.intensity = 0;
      return;
    }
    this.powerLight.position.set(g.root.position.x, g.root.position.y + 1, g.root.position.z + 0.8);
    this.powerLight.intensity = (14 + Math.sin(time * 14) * 3) * this.lightK;
    this.powerGroup.rotation.y = Math.sin(time * 3) * 0.3;
    this.powerHalo.material.opacity = 0.75 + Math.sin(time * 10) * 0.2;
    this.sparkT -= dt;
    if (this.sparkT <= 0 && g.state !== 'popping' && g.root.position.y > -0.4) {
      this.sparkT = 0.06;
      const o = g.root.position.clone();
      o.x += (Math.random() - 0.5) * 1.2;
      o.y += 0.4 + Math.random() * 0.8;
      this._addParticle(o, new THREE.Vector3(0, 2.2 + Math.random(), 0), Math.random() < 0.5 ? 0xffe08a : 0xffffff, 0.6);
    }
  }

  /** Fading green ectoplasm that slides down the ghost's path into its grave. */
  _spawnGoo(ghost) {
    const base = ghost.root.position;
    const top = Math.max(base.y + 1.2, 0.9);
    const n = 11;
    const color = ghost.golden ? 0xd9f99d : 0x4ade80;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(mat);
      const size = 0.55 + Math.random() * 0.45;
      sp.scale.set(size, size, 1);
      sp.position.set(base.x + (Math.random() - 0.5) * 0.3, top * (1 - f) + 0.08, base.z + (Math.random() - 0.5) * 0.3);
      sp.visible = false;
      this.scene.add(sp);
      this.goo.push({ obj: sp, mat, delay: f * 0.28, life: 0, max: 1.2 + Math.random() * 0.6, size, vy: -0.22, kind: 'puff' });
    }
    // Puddle left on the ground.
    const pMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const puddle = new THREE.Mesh(this._puddleGeo || (this._puddleGeo = new THREE.CircleGeometry(0.8, 24)), pMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(base.x, 0.02, base.z);
    puddle.visible = false;
    this.scene.add(puddle);
    this.goo.push({ obj: puddle, mat: pMat, delay: 0.25, life: 0, max: 2.2, size: 1, vy: 0, kind: 'puddle' });
  }

  _updateGoo(dt) {
    for (let i = this.goo.length - 1; i >= 0; i--) {
      const gp = this.goo[i];
      if (gp.delay > 0) {
        gp.delay -= dt;
        if (gp.delay > 0) continue;
        gp.obj.visible = true;
      }
      gp.life += dt;
      const k = clamp01(gp.life / gp.max);
      const fade = Math.pow(1 - k, 1.4);
      if (gp.kind === 'puff') {
        gp.mat.opacity = 0.7 * fade;
        gp.obj.position.y = Math.max(0.1, gp.obj.position.y + gp.vy * dt);
        const sc = gp.size * (1 + k * 0.7);
        gp.obj.scale.set(sc, sc, 1);
      } else {
        gp.mat.opacity = 0.8 * fade;
        gp.obj.scale.setScalar(0.7 + k * 0.8);
      }
      if (k >= 1) {
        this.scene.remove(gp.obj);
        gp.mat.dispose();
        this.goo.splice(i, 1);
      }
    }
  }

  _triggerLightning(golden) {
    // Never start a new flash while one is still going: strikes wait their turn (keeps flashing well under 3 per second).
    if (this.flashT >= 0 && this.flashT < 0.45) {
      if (golden) this.goldenPending = true;
      else this.nextLightning = 0.5;
      return;
    }
    this.flashT = 0;
    const r = this._finaleR();
    // In the last seconds the strikes come faster and faster.
    this.nextLightning =
      r > 0 ? lerp(6, 1.3, r) * (0.7 + Math.random() * 0.6) : (14 + Math.random() * 16) * this._lightningFactor();
    // Thunder arrives a moment after the flash; the golden entrance is nearly instant.
    const delay = golden ? 0.12 : lerp(0.4 + Math.random() * 0.9, 0.1 + Math.random() * 0.2, r);
    this.cb.onLightning?.({ golden, delay, strength: golden ? 1 : 0.7 + 0.3 * r });
  }

  /** 0 until the last 15 seconds, then rises to 1 as the timer runs out. */
  _finaleR() {
    return this.running ? 1 - clamp01(this.timeLeft / FINALE_SECONDS) : 0;
  }

  /** 1 when calm, down to 0.3 at full tension: lightning gets more frequent as the round goes on. */
  _lightningFactor() {
    return 1 - 0.7 * clamp01((this.tension - 0.3) / 0.5);
  }

  /** The graveyard gets scarier as the round goes on: fog, moon, lights and lightning rate. */
  _updateTension(dt) {
    const target = this.running ? tensionAt(clamp01((ROUND_SECONDS - this.timeLeft) / ROUND_SECONDS)) : this.tension;
    this.tension += (target - this.tension) * Math.min(1, dt * 3);
    const t = this.tension;
    const red = clamp01((t - 0.1) / 0.7); // starts reddening about a third in, fully blood-red by the last 10 s

    this.baseBg.copy(BG_CALM).lerp(BG_BLOOD, red);
    const darkTarget = this.curse && this.curse.type === 'dark' ? 1 : 0;
    this.darkK += (darkTarget - this.darkK) * Math.min(1, dt * 4);
    this.lightK = 1 - (1 - CURSE_DARK_LIGHT) * this.darkK; // darkness curse: the lights dim
    this.baseBg.multiplyScalar(0.3 + 0.7 * this.lightK);
    const fogTarget = this.curse && this.curse.type === 'fog' ? 1 : 0;
    this.curseFogK += (fogTarget - this.curseFogK) * Math.min(1, dt * 4);
    this.scene.fog.density = lerp(lerp(FOG_LIGHT, FOG_THICK, t), CURSE_FOG, this.curseFogK);
    this.moon.color.copy(MOONLIGHT_PALE).lerp(MOONLIGHT_RED, red);
    this.hemi.color.copy(HEMI_CALM).lerp(HEMI_RED, red);
    const flipTarget = this.curse && this.curse.type === 'flip' ? 1 : 0;
    this.flipK += (flipTarget - this.flipK) * Math.min(1, dt * this.flipRate);
    const freezeTarget = this.freezeLeft > 0 ? 1 : 0;
    this.freezeK += (freezeTarget - this.freezeK) * Math.min(1, dt * 5);
    this.baseBg.lerp(BG_FROZEN, 0.55 * this.freezeK); // icy tint while time is frozen
    this.moon.color.lerp(MOON_FROZEN, 0.7 * this.freezeK);
    this.moonMesh.material.color.copy(DISC_PALE).lerp(DISC_RED, red);
    this.moonGlow.material.color.copy(GLOW_PALE).lerp(GLOW_RED, red);

    // A strike never waits longer than the current maximum gap.
    this.nextLightning = Math.min(this.nextLightning, 30 * this._lightningFactor());
    if (this.goldenPending && (this.flashT < 0 || this.flashT >= 0.45)) {
      this.goldenPending = false;
      this._triggerLightning(true);
    }
    if (this._finaleR() > 0) this.nextLightning = Math.min(this.nextLightning, lerp(7, 1.8, this._finaleR()));

    if (Math.abs(t - this.lastReported) > 0.004 || (t === 0 && this.lastReported !== 0)) {
      this.lastReported = t;
      this.cb.onAtmosphere?.({ tension: t, red });
    }
    return red;
  }

  /** Moonlight flicker, pumpkin flicker and lightning flashes. */
  _updateAtmosphere(dt, time) {
    const red = this._updateTension(dt);
    // Lightning timing and flash curve (two quick pulses, then a decay).
    this.nextLightning -= dt;
    if (this.nextLightning <= 0) this._triggerLightning(false);
    let flash = 0;
    if (this.flashT >= 0) {
      this.flashT += dt;
      const t = this.flashT;
      if (t < 0.06) flash = 1;
      else if (t < 0.12) flash = 0.15;
      else if (t < 0.2) flash = 0.9;
      else flash = 0.9 * Math.exp(-(t - 0.2) * 5);
      if (t > 1.2) this.flashT = -1;
    }
    flash *= this.flashScale * (1 + 0.4 * this._finaleR());

    // Gentle dimming and flicker of the moon.
    const calm = Math.sin(time * 0.6) * 0.12;
    const flick = Math.sin(time * 11.3) * Math.sin(time * 4.1) * 0.1;
    const dip = Math.pow(Math.max(0, Math.sin(time * 0.37 + 1.3)), 18) * 0.45; // rare, slow dim
    this.moon.intensity = (1.9 + calm + flick - dip * 0.8) * (1 - 0.12 * red) * this.lightK + flash * 6;
    this.hemi.intensity = (0.8 + calm * 0.3) * this.lightK + flash * 2.2;
    this.eerie.intensity = (12 + Math.sin(time * 2.3) * 2 + Math.sin(time * 7.1)) * this.lightK;

    // Sky/fog brighten during a flash.
    this.scene.background.copy(this.baseBg).lerp(this.flashCol, flash * 0.6);
    this.scene.fog.color.copy(this.scene.background);

    this.pumpkins.forEach((pk) => {
      const f = 1 + Math.sin(time * 9 + pk.phase) * 0.12 + Math.sin(time * 23 + pk.phase * 2) * 0.08;
      pk.light.intensity = 5 * f * this.lightK;
      pk.halo.material.opacity = 0.5 * f;
    });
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

    // A freezer ghost stops the round clock and the spawning for a few seconds, but not the visuals.
    let frozen = false;
    if (this.running && !this.paused && this.freezeLeft > 0) {
      frozen = true;
      this.freezeLeft -= dt;
      const shown = Math.max(0, Math.ceil(this.freezeLeft));
      if (this.freezeLeft <= 0) {
        this.freezeLeft = 0;
        this.cb.onFreeze?.(null);
      } else if (shown !== this.lastFreezeShown) {
        this.lastFreezeShown = shown;
        this.cb.onFreeze?.({ left: shown });
      }
    }
    const gdt = frozen ? 0 : dt;
    this.ghostTime += gdt;

    if (this.running && !this.paused) {
      this.timeLeft -= gdt;
      const shown = Math.max(0, Math.ceil(this.timeLeft));
      if (shown !== this.lastShownTime) {
        this.lastShownTime = shown;
        this.cb.onTime?.(shown);
      }
      if (this.timeLeft <= 0) {
        this._endRound();
      } else {
        const elapsed = ROUND_SECONDS - this.timeLeft;
        const d = difficulty(elapsed);
        this.curDiff = d;
        if (this.curse) {
          this.curse.left -= gdt;
          const shown = Math.max(0, Math.ceil(this.curse.left));
          if (this.curse.left <= 0) this._endCurse();
          else if (shown !== this.lastCurseShown) {
            this.lastCurseShown = shown;
            this.cb.onCurse?.({ type: this.curse.type, left: shown });
          }
        }

        if (this.boostLeft > 0) {
          this.boostLeft = Math.max(0, this.boostLeft - gdt);
          const left = Math.ceil(this.boostLeft);
          if (left !== this.lastBoostShown) {
            this.lastBoostShown = left;
            this.cb.onBoost?.({ left });
          }
        }
        this.nextSwapCheck -= gdt;
        if (this.nextSwapCheck <= 0) {
          this.nextSwapCheck = SWAP_CHECK_EVERY;
          if (elapsed >= WARMUP_SECONDS) this._maybeSwap();
        }
        this.nextPumpkin -= gdt;
        if (this.nextPumpkin <= 0 && this.boostLeft <= 0 && this.timeLeft > BOSS_WINDOW + 2) {
          if (this._spawnPumpkin(d)) {
            this.nextPumpkin = PUMPKIN_GAP[0] + Math.random() * (PUMPKIN_GAP[1] - PUMPKIN_GAP[0]);
          }
        }
        if (!this.bossSpawned && this.timeLeft <= BOSS_WINDOW) this._spawnBoss();
        this.spawnTimer -= gdt * this._speedMul();
        if (this.spawnTimer <= 0) {
          this._spawnTarget(d, elapsed);
          // small jitter so the rhythm isn't predictable
          this.spawnTimer = d.spawnEvery * (0.7 + Math.random() * 0.6);
        }
      }
    }

    this._updateSwaps(gdt);
    this.ghosts.forEach((g) => this._updateGhost(g, dt, this.ghostTime));
    this._updateHouse(dt, time);
    this._updatePower(dt, time);
    this._updateParticles(dt);
    this._updateGoo(dt);
    this._updateAtmosphere(dt, time);

    // Explosions shake the camera for a moment.
    const shake = this.shakeT > 0 ? this.shakeT * 0.7 : 0;
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.camera.position.set(
      this.camBase.x + Math.sin(time * 0.3) * 0.15 + (Math.random() - 0.5) * shake,
      this.camBase.y + (Math.random() - 0.5) * shake,
      this.camBase.z
    );
    // The flip curse rolls the camera over. Because the camera itself turns, taps still hit what you see.
    const roll = Math.PI * this.flipK;
    this.camera.up.set(Math.sin(roll), Math.cos(roll), 0);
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
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          if (m.map && m.map !== this.glowTex) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.glowTex.dispose();
    this.snowTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
