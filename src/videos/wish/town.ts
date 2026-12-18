// The town: three places built from blocky parts with painted textures (our own build, game-like look).
//   SQUARE  (0, 0)      wishing fountain, plaza, shops, lamps, string lights
//   STREET  (200, 0)    our house (coin lawn), Mr. Patel's house, Grandpa Joe's porch house
//   KITCHEN (-200, 0)   Grandpa's kitchen (photos, pancakes)
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as T from "./tex";
import { V3 } from "./avatar";

export const SQUARE: V3 = [0, 0, 0];
export const STREET_X = 200;
export const OUR = { door: [214, 0, -30] as V3, lawn: [208.5, 0, -30] as V3 };
export const PATEL = { pos: [222, 0, 14] as V3 };
export const JOE = { porch: [186, 0, -8] as V3, door: [183.2, 0, -8] as V3, window: [183.4, 3.4, -15] as V3 };
export const KITCHEN: V3 = [-200, 0, 0];

const std = (c: string, r = 0.6, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0, ...extra });
const mapM = (t: THREE.Texture, r = 0.7, c = "#ffffff") => new THREE.MeshStandardMaterial({ map: t, roughness: r, color: c });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], p: V3 = [0, 0, 0], shadow = true) => {
  const x = new THREE.Mesh(g, m); x.position.set(...p); x.castShadow = shadow; x.receiveShadow = true; return x;
};
const boxM = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], p: V3, shadow = true) => mesh(new THREE.BoxGeometry(w, h, d), m, p, shadow);
// box UVs scaled to world size so tiled textures keep a constant density
const worldUV = (g: THREE.BoxGeometry, w: number, h: number, d: number, k = 0.125) => {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * dims[f][0] * k, uv.getY(j) * dims[f][1] * k); }
  return g;
};
const tiled = (t: THREE.Texture) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(1, 1); c.needsUpdate = true; return c; };

export type Lamp = { light: THREE.PointLight | null; bulb: THREE.MeshStandardMaterial; order: number; base: number };
export type Win = { m: THREE.MeshStandardMaterial; order: number };

export class Town {
  root = new THREE.Group();
  lamps: Lamp[] = [];
  windows: Win[] = [];
  string: THREE.MeshStandardMaterial[] = [];
  water: THREE.Texture[] = [];
  falls: THREE.Mesh[] = [];
  coins!: THREE.InstancedMesh;
  coinPos: V3[] = [];
  truck = new THREE.Group(); truckBed = new THREE.Group(); truckCoins!: THREE.InstancedMesh;
  sports = new THREE.Group();
  bike = new THREE.Group(); bikeWheels: THREE.Mesh[] = [];
  can = new THREE.Group();
  plate = new THREE.Group(); pancake!: THREE.Mesh;
  photo = new THREE.Group();
  bill = new THREE.Mesh();
  cake = new THREE.Group(); candle!: THREE.PointLight; flame!: THREE.Mesh;
  coin = new THREE.Mesh();
  splash = new THREE.Group();
  door!: THREE.Group;
  rocker = new THREE.Group();
  moneybag = new THREE.Group();
  sky!: THREE.ShaderMaterial;
  clouds = new THREE.Group();
  sparks: THREE.Sprite[] = [];
  fireworks: THREE.Sprite[] = [];

  constructor() {
    this.buildSky();
    this.buildSquare();
    this.buildStreet();
    this.buildKitchen();
    this.buildProps();
  }

  // ---------------- sky ----------------
  private buildSky() {
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color("#2f8cff") }, mid: { value: new THREE.Color("#7cc4ff") }, hor: { value: new THREE.Color("#dff3ff") }, stars: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform float stars; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        void main(){ float y = clamp(vP.y, -0.1, 1.0);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y)); c = mix(c, top, smoothstep(0.22, 0.75, y));
          vec3 q = floor(vP * 260.0); float s = step(0.9975, h(q)) * smoothstep(0.05, 0.3, y) * stars;
          gl_FragColor = vec4(c + s, 1.0); }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 16), this.sky);
    s.frustumCulled = false; s.renderOrder = -10;
    this.root.add(s);
    // fluffy blocky clouds
    const cm = std("#ffffff", 0.9, { emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.35 });
    const R = (i: number) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < 26; i++) {
      const g = new THREE.Group(), a = (i / 26) * Math.PI * 2 + R(i), r = 420 + R(i + 3) * 380;
      g.position.set(Math.cos(a) * r, 120 + R(i + 7) * 160, Math.sin(a) * r);
      for (let k = 0; k < 5; k++) {
        const w = 40 + R(i * 7 + k) * 50;
        const b = mesh(new RoundedBoxGeometry(w, w * 0.45, w * 0.7, 2, w * 0.2), cm, [(k - 2) * 28 + R(k + i) * 10, R(k * 3 + i) * 14, R(k * 5 + i) * 20], false);
        g.add(b);
      }
      g.lookAt(0, g.position.y, 0);
      this.clouds.add(g);
    }
    this.root.add(this.clouds);
  }

  // ---------------- generic builders ----------------
  private tree(p: V3, s = 1, col = "#3f9e3a") {
    const g = new THREE.Group(); g.position.set(...p); g.scale.setScalar(s);
    g.add(boxM(1.2, 5, 1.2, std("#7a4f2e", 0.8), [0, 2.5, 0]));
    const lm = std(col, 0.75), lm2 = std(new THREE.Color(col).offsetHSL(0.02, 0, 0.08).getStyle(), 0.75);
    g.add(mesh(new RoundedBoxGeometry(6, 4.2, 6, 2, 0.8), lm, [0, 6.5, 0]));
    g.add(mesh(new RoundedBoxGeometry(4.4, 3, 4.4, 2, 0.7), lm2, [0.3, 9.2, -0.2]));
    this.root.add(g);
    return g;
  }
  private lamp(p: V3, order: number, withLight: boolean) {
    const g = new THREE.Group(); g.position.set(...p);
    const iron = std("#2d2f38", 0.4);
    g.add(boxM(0.5, 9, 0.5, iron, [0, 4.5, 0]));
    g.add(boxM(1.4, 0.3, 1.4, iron, [0, 9.1, 0]));
    const bulb = std("#fff1c4", 0.3, { emissive: new THREE.Color("#ffcf7a"), emissiveIntensity: 0 });
    g.add(boxM(1.1, 1.3, 1.1, bulb, [0, 9.9, 0], false));
    g.add(boxM(1.6, 0.3, 1.6, iron, [0, 10.7, 0]));
    let light: THREE.PointLight | null = null;
    if (withLight) { light = new THREE.PointLight("#ffc77a", 0, 34, 1.6); light.position.set(0, 9.5, 0); g.add(light); }
    this.lamps.push({ light, bulb, order, base: 1 });
    this.root.add(g);
    return g;
  }
  private window_(parent: THREE.Object3D, p: V3, w: number, h: number, ry: number, order: number, frame = "#ffffff") {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry;
    const fm = std(frame, 0.5);
    g.add(boxM(w + 0.5, h + 0.5, 0.3, fm, [0, 0, 0], false));
    const glass = std("#7fb8e0", 0.15, { emissive: new THREE.Color("#ffb85c"), emissiveIntensity: 0 });
    g.add(boxM(w, h, 0.34, glass, [0, 0, 0.02], false));
    g.add(boxM(0.18, h, 0.4, fm, [0, 0, 0.04], false)); g.add(boxM(w, 0.18, 0.4, fm, [0, 0, 0.04], false));
    this.windows.push({ m: glass, order });
    parent.add(g);
    return g;
  }
  // house: front faces +z in local space, then rotated by ry
  private house(p: V3, ry: number, o: { w: number; d: number; h: number; wall: THREE.Texture; roof: string; door: string; porch?: boolean; trim?: string; name?: string; order: number }) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry;
    const wm = mapM(tiled(o.wall), 0.8);
    g.add(boxM(o.w, o.h, o.d, wm, [0, o.h / 2, 0]));
    (g.children[g.children.length - 1] as THREE.Mesh).geometry = worldUV(new THREE.BoxGeometry(o.w, o.h, o.d), o.w, o.h, o.d, 0.25);
    // gable roof
    const sh = new THREE.Shape(); sh.moveTo(-o.w / 2 - 0.8, 0); sh.lineTo(o.w / 2 + 0.8, 0); sh.lineTo(0, o.w * 0.42); sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: o.d + 1.6, bevelEnabled: false });
    rg.translate(0, 0, -(o.d + 1.6) / 2);
    const rm = mapM(tiled(T.roofTex(o.roof)), 0.75);
    const roof = mesh(rg, rm, [0, o.h, 0]);
    g.add(roof);
    g.add(boxM(1.6, 4, 1.6, mapM(tiled(T.brickTex("#9c4a3a")), 0.8), [o.w * 0.25, o.h + o.w * 0.3, -o.d * 0.2]));
    const trim = std(o.trim ?? "#ffffff", 0.5);
    g.add(boxM(o.w + 0.3, 0.5, o.d + 0.3, trim, [0, o.h, 0]));
    // door and windows on the front
    const dg = new THREE.Group(); dg.position.set(-1.6, 0, o.d / 2 + 0.05);
    const door = boxM(3, 6, 0.3, std(o.door, 0.5), [1.5, 3, 0]); dg.add(door);
    dg.add(boxM(0.3, 0.3, 0.3, std("#e8c24a", 0.3), [2.6, 3, 0.25]));
    g.add(boxM(3.8, 6.6, 0.2, trim, [0, 3.2, o.d / 2 + 0.02], false));
    g.add(dg);
    this.window_(g, [o.w * 0.3, 3.6, o.d / 2 + 0.1], 3.4, 3, 0, o.order);
    this.window_(g, [-o.w * 0.3, 3.6, o.d / 2 + 0.1], 3.4, 3, 0, o.order + 1);
    if (o.h > 11) { this.window_(g, [o.w * 0.3, 9.4, o.d / 2 + 0.1], 3, 2.6, 0, o.order + 2); this.window_(g, [-o.w * 0.3, 9.4, o.d / 2 + 0.1], 3, 2.6, 0, o.order + 3); }
    this.window_(g, [o.w / 2 + 0.1, 3.6, 0], 3, 3, Math.PI / 2, o.order + 4);
    if (o.porch) {
      const wood = mapM(tiled(T.woodTex("#a26b3d")), 0.8);
      g.add(boxM(o.w + 2, 0.8, 7, wood, [0, 0.4, o.d / 2 + 3.5]));
      for (const x of [-o.w / 2 - 0.5, o.w / 2 + 0.5]) g.add(boxM(0.5, 6.4, 0.5, trim, [x, 3.6, o.d / 2 + 6.6]));
      g.add(boxM(o.w + 2.4, 0.5, 7.6, std(o.roof, 0.7), [0, 7.0, o.d / 2 + 3.5]));
      for (const x of [-o.w / 2 + 2, o.w / 2 - 2]) {
        g.add(boxM(5, 0.25, 0.25, trim, [x, 2.4, o.d / 2 + 6.6])); for (let i = -2; i <= 2; i++) g.add(boxM(0.2, 1.6, 0.2, trim, [x + i, 1.6, o.d / 2 + 6.6]));
      }
      g.add(boxM(3.6, 0.4, 1.4, wood, [1.5 - 1.6, 0.2, o.d / 2 + 7.6]));
    }
    this.root.add(g);
    return { g, door: dg };
  }
  private car(col: string, p: V3, ry: number, sporty = false) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry;
    const body = std(col, 0.35, { metalness: 0.1 }), glass = std("#25324a", 0.1), tire = std("#1d1d22", 0.8), rim = std("#cfd3da", 0.3);
    if (sporty) {
      g.add(mesh(new RoundedBoxGeometry(4.6, 1.4, 10, 2, 0.4), body, [0, 1.3, 0]));
      const cab = mesh(new RoundedBoxGeometry(3.6, 1.2, 4, 2, 0.4), glass, [0, 2.3, -0.6]); g.add(cab);
      g.add(boxM(4.4, 0.3, 1, body, [0, 2.4, -4.6]));
    } else {
      g.add(mesh(new RoundedBoxGeometry(4.6, 2.0, 9, 2, 0.4), body, [0, 1.7, 0]));
      g.add(mesh(new RoundedBoxGeometry(4.2, 1.8, 5, 2, 0.4), body, [0, 3.4, -0.6]));
      g.add(boxM(4.3, 1.3, 4.0, glass, [0, 3.5, -0.6], false));
    }
    g.add(boxM(1.0, 0.5, 0.2, std("#fff6c8", 0.2, { emissive: new THREE.Color("#fff3b0"), emissiveIntensity: 0.6 }), [1.5, 1.6, 5.0], false));
    g.add(boxM(1.0, 0.5, 0.2, std("#fff6c8", 0.2, { emissive: new THREE.Color("#fff3b0"), emissiveIntensity: 0.6 }), [-1.5, 1.6, 5.0], false));
    for (const [x, z] of [[2.2, 3], [-2.2, 3], [2.2, -3], [-2.2, -3]]) {
      const w = mesh(new THREE.CylinderGeometry(1, 1, 0.8, 16), tire, [x, 1, z]); w.rotation.z = Math.PI / 2; g.add(w);
      const r = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.84, 12), rim, [x, 1, z]); r.rotation.z = Math.PI / 2; g.add(r);
    }
    this.root.add(g);
    return g;
  }

  // ---------------- SQUARE ----------------
  private buildSquare() {
    const [cx, , cz] = SQUARE;
    const ground = mesh(new THREE.PlaneGeometry(700, 700), mapM(T.grassTex(), 0.95), [cx, 0, cz], false);
    ground.rotation.x = -Math.PI / 2; this.root.add(ground);
    const plaza = mesh(new THREE.CircleGeometry(36, 48), mapM(T.tileTex(), 0.85), [cx, 0.03, cz], false);
    plaza.rotation.x = -Math.PI / 2; this.root.add(plaza);
    const ring = mesh(new THREE.RingGeometry(36, 44, 48), mapM(T.asphaltTex(), 0.9), [cx, 0.025, cz], false);
    ring.rotation.x = -Math.PI / 2; this.root.add(ring);
    // fountain
    const stone = mapM(tiled(T.brickTex("#b8b2a8")), 0.8), stone2 = std("#d8d2c6", 0.7);
    const basin = mesh(new THREE.CylinderGeometry(7.2, 7.6, 1.6, 8), stone, [cx, 0.8, cz]); this.root.add(basin);
    this.root.add(mesh(new THREE.CylinderGeometry(7.5, 7.5, 0.35, 8), stone2, [cx, 1.7, cz]));
    const wt = tiled(T.waterTex()); wt.repeat.set(3, 3); this.water.push(wt);
    const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.1, metalness: 0.0, transparent: true, opacity: 0.92, emissive: new THREE.Color("#1d6fa8"), emissiveIntensity: 0.25 });
    const pool = mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.2, 8), wm, [cx, 1.5, cz], false); this.root.add(pool);
    this.root.add(mesh(new THREE.CylinderGeometry(1.1, 1.4, 5.2, 8), stone2, [cx, 2.6, cz]));
    this.root.add(mesh(new THREE.CylinderGeometry(3.0, 1.6, 0.9, 8), stone2, [cx, 5.4, cz]));
    const wt2 = tiled(T.waterTex()); wt2.repeat.set(1.5, 1.5); this.water.push(wt2);
    this.root.add(mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.2, 8), new THREE.MeshStandardMaterial({ map: wt2, roughness: 0.1, transparent: true, opacity: 0.92, emissive: new THREE.Color("#1d6fa8"), emissiveIntensity: 0.25 }), [cx, 5.85, cz], false));
    this.root.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 8), stone2, [cx, 6.5, cz]));
    this.root.add(mesh(new THREE.SphereGeometry(0.75, 12, 10), std("#e8c24a", 0.3, { metalness: 0.4 }), [cx, 7.6, cz]));
    const fallM = new THREE.MeshStandardMaterial({ color: "#bfe9ff", transparent: true, opacity: 0.55, roughness: 0.1, emissive: new THREE.Color("#4fb0e6"), emissiveIntensity: 0.3, side: THREE.DoubleSide });
    const fall = mesh(new THREE.CylinderGeometry(2.75, 4.2, 4.0, 16, 1, true), fallM, [cx, 3.75, cz], false); this.root.add(fall); this.falls.push(fall);
    // coins in the pool
    const cg = new THREE.CylinderGeometry(0.28, 0.28, 0.06, 12), cmat = std("#f2c230", 0.3, { metalness: 0.6, emissive: new THREE.Color("#5a3d00"), emissiveIntensity: 0.3 });
    const pc = new THREE.InstancedMesh(cg, cmat, 70), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 2.2 + ((i * 37) % 40) / 10; e.set(0.1 * Math.sin(i), a, 0.1 * Math.cos(i)); q.setFromEuler(e); m4.compose(new THREE.Vector3(cx + Math.cos(a) * r, 1.44, cz + Math.sin(a) * r), q, new THREE.Vector3(1, 1, 1)); pc.setMatrixAt(i, m4); }
    this.root.add(pc);
    // plaque in front of the fountain (faces +z = toward the main camera side)
    const sg = new THREE.Group(); sg.position.set(cx, 0, cz + 9.6);
    sg.add(boxM(0.5, 8.4, 0.5, std("#4a3a2a", 0.7), [-2.6, 4.2, 0])); sg.add(boxM(0.5, 8.4, 0.5, std("#4a3a2a", 0.7), [2.6, 4.2, 0]));
    const plaque = mesh(new THREE.PlaneGeometry(6.4, 2.4), new THREE.MeshStandardMaterial({ map: T.signTex(["WISHING FOUNTAIN", "1 COIN = 1 WISH  (18+)"], "#2e6b3f", "#ffe28a", 768, 288, "#ffe28a"), roughness: 0.6, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.12 }), [0, 7.4, 0.3]);
    sg.add(plaque); sg.add(boxM(6.8, 2.8, 0.4, std("#4a3a2a", 0.7), [0, 7.4, 0.05]));
    this.root.add(sg);
    // lamps around the fountain and string lights between them
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 8;
      this.lamp([cx + Math.cos(a) * 17, 0, cz + Math.sin(a) * 17], i, i % 2 === 0);
    }
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / n) * Math.PI * 2 + Math.PI / 8;
      for (let k = 1; k < 8; k++) {
        const u = k / 8, a = a0 + (a1 - a0) * u, sag = Math.sin(u * Math.PI) * 1.6;
        const bm = std(["#ffe08a", "#ff9ec7", "#9fe3ff", "#b8ff9f"][k % 4], 0.3, { emissive: new THREE.Color(["#ffd060", "#ff6fae", "#6fd3ff", "#8cff6f"][k % 4]), emissiveIntensity: 0 });
        this.string.push(bm);
        this.root.add(mesh(new THREE.SphereGeometry(0.28, 8, 6), bm, [cx + Math.cos(a) * 17, 10.6 - sag, cz + Math.sin(a) * 17], false));
      }
    }
    // benches and trees
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, x = cx + Math.cos(a) * 26, z = cz + Math.sin(a) * 26;
      if (Math.abs(a - Math.PI / 2) < 0.9) continue; // keep the main camera side (+z) clear
      const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = -a - Math.PI / 2;
      const wood = mapM(tiled(T.woodTex("#b5773f")), 0.8);
      b.add(boxM(5, 0.4, 1.6, wood, [0, 1.6, 0])); b.add(boxM(5, 1.4, 0.3, wood, [0, 2.6, -0.7]));
      for (const sx of [-2, 2]) b.add(boxM(0.3, 1.6, 1.4, std("#2d2f38", 0.4), [sx, 0.8, 0]));
      this.root.add(b);
      if (Math.abs(a + 0.5 - Math.PI / 2) > 0.9) this.tree([cx + Math.cos(a + 0.5) * 31, 0, cz + Math.sin(a + 0.5) * 31], 1.1);
    }
    // shops around the plaza, facing the fountain
    const shops: [string[], string, string, string][] = [
      [["BAKERY"], "#f0a3b5", "#c94f6d", "#ffffff"], [["CAFE"], "#9ed8c9", "#2f8f7a", "#ffffff"], [["FAST CARS"], "#ffd36b", "#d9452b", "#ffffff"],
      [["BANK"], "#cfd6e6", "#2d4f8f", "#ffe28a"], [["GYM"], "#ffb36b", "#2b2b38", "#ffd84a"], [["TOYS"], "#c9b6ff", "#6b47d9", "#ffffff"],
    ];
    shops.forEach(([name, wall, awn, fg], i) => {
      const a = (i / shops.length) * Math.PI * 2 + 0.25, r = 56;
      const g = new THREE.Group(); g.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); g.lookAt(cx, 0, cz);
      const h = 15 + (i % 3) * 4, w = 20, d = 14;
      g.add(boxM(w, h, d, mapM(tiled(T.sidingTex(wall)), 0.8), [0, h / 2, 0]));
      g.add(boxM(w + 0.6, 0.8, d + 0.6, std("#ffffff", 0.5), [0, h, 0]));
      const aw = boxM(w - 2, 0.5, 4, std(awn, 0.6), [0, 7.6, d / 2 + 2]); aw.rotation.x = 0.25; g.add(aw);
      g.add(mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshStandardMaterial({ map: T.signTex(name, awn, fg, 512, 128, fg), roughness: 0.6, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.15 }), [0, 10.2, d / 2 + 0.05]));
      g.add(boxM(4, 6.5, 0.3, std("#6b4a2e", 0.6), [-5, 3.25, d / 2 + 0.05]));
      this.window_(g, [3.5, 3.8, d / 2 + 0.1], 7, 4.5, 0, 20 + i, "#ffffff");
      this.window_(g, [-5, 12.5, d / 2 + 0.1], 4, 3, 0, 26 + i); this.window_(g, [5, 12.5, d / 2 + 0.1], 4, 3, 0, 32 + i);
      this.root.add(g);
    });
    // a town hall with a clock behind the bakery side
    const th = new THREE.Group(); th.position.set(cx, 0, cz - 74);
    th.add(boxM(30, 18, 16, mapM(tiled(T.brickTex("#c9a27a")), 0.8), [0, 9, 0]));
    th.add(boxM(9, 30, 9, mapM(tiled(T.brickTex("#c9a27a")), 0.8), [0, 15, 3]));
    const roofT = mesh(new THREE.ConeGeometry(7.4, 7, 4), std("#3f5f8f", 0.6), [0, 33.5, 3]); roofT.rotation.y = Math.PI / 4; th.add(roofT);
    th.add(mesh(new THREE.CircleGeometry(3.2, 32), std("#fff8e6", 0.5, { emissive: new THREE.Color("#fff2c8"), emissiveIntensity: 0.15 }), [0, 24, 7.55]));
    this.root.add(th);
    // trees further out
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + 0.13, r = 82 + (i % 3) * 12; this.tree([cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r], 1.3 + (i % 2) * 0.4, i % 3 ? "#3f9e3a" : "#58b048"); }
  }

  // ---------------- STREET ----------------
  private buildStreet() {
    const X = STREET_X;
    const road = mesh(new THREE.PlaneGeometry(12, 400), mapM(T.asphaltTex(), 0.9), [X, 0.04, 0], false); road.rotation.x = -Math.PI / 2; this.root.add(road);
    for (let z = -190; z < 190; z += 10) { const l = mesh(new THREE.PlaneGeometry(0.4, 4.5), std("#ffd84a", 0.5), [X, 0.06, z], false); l.rotation.x = -Math.PI / 2; this.root.add(l); }
    for (const sx of [-1, 1]) {
      const sw = mesh(new THREE.BoxGeometry(4, 0.4, 400), mapM(tiled(T.sidewalkTex()), 0.9), [X + sx * 8, 0.2, 0], false);
      (sw.material as THREE.MeshStandardMaterial).map!.repeat.set(1, 100); this.root.add(sw);
    }
    // our house (east side, front faces -x toward the road)
    const ours = this.house([X + 22, 0, OUR.door[2] + 1.6], -Math.PI / 2, { w: 16, d: 12, h: 12, wall: T.sidingTex("#8fc3e8"), roof: "#c0503a", door: "#d9452b", order: 40 });
    void ours;
    // the coin lawn in front of it is plain grass (ground plane); a little fence
    for (let z = -40; z <= -20; z += 2) this.root.add(boxM(0.25, 1.4, 0.25, std("#ffffff", 0.5), [X + 10.6, 0.7, z]));
    this.root.add(boxM(0.2, 0.25, 20, std("#ffffff", 0.5), [X + 10.6, 1.2, -30]));
    // mailbox OUR
    this.mailbox([X + 10.8, 0, -36], "MILLER", "#2d6bd9");
    // Mr. Patel's house: tall and narrow, lemon
    this.house([X + 22, 0, PATEL.pos[2]], -Math.PI / 2, { w: 12, d: 11, h: 9, wall: T.sidingTex("#ffe08a"), roof: "#4f7f3f", door: "#2f8f7a", order: 50 });
    this.mailbox([X + 10.8, 0, PATEL.pos[2] + 7], "PATEL", "#2f8f7a");
    // Grandpa Joe's house (west side, faces +x): porch, rocking chair, flower boxes
    const joe = this.house([X - 24, 0, JOE.porch[2] + 1.6], Math.PI / 2, { w: 16, d: 12, h: 11, wall: T.brickTex("#b85c43"), roof: "#5a4a7a", door: "#2f5f8f", porch: true, trim: "#fff4de", order: 60 });
    this.door = joe.door;
    this.mailbox([X - 10.8, 0, JOE.porch[2] + 8], "JOE", "#c0392b");
    // neighbours and trees down the street
    const cols = ["#f3b8c8", "#bfe6a8", "#d8c4ff", "#ffd1a1", "#a8e0e6"];
    for (let i = 0; i < 6; i++) {
      const z = -110 + i * 40;
      if (Math.abs(z - -30) > 20 && Math.abs(z - 14) > 18) this.house([X + 22, 0, z], -Math.PI / 2, { w: 15, d: 12, h: 10 + (i % 2) * 2, wall: T.sidingTex(cols[i % 5]), roof: ["#c0503a", "#3f5f8f", "#4f7f3f"][i % 3], door: "#6b4a2e", order: 70 + i * 6 });
      if (Math.abs(z - -8) > 22) this.house([X - 22, 0, z + 12], Math.PI / 2, { w: 15, d: 12, h: 10 + ((i + 1) % 2) * 2, wall: T.sidingTex(cols[(i + 2) % 5]), roof: ["#3f5f8f", "#c0503a", "#4f7f3f"][i % 3], door: "#6b4a2e", order: 110 + i * 6 });
    }
    for (let z = -150; z <= 150; z += 26) {
      if (z + 6 < -48 || z + 6 > 40) this.tree([X + 12.5, 0, z + 6], 0.9);
      if (z - 7 < -40 || z - 7 > 24) this.tree([X - 12.5, 0, z - 7], 0.9, "#58b048");
    }
    // street lamps
    for (let z = -96; z <= 96; z += 48) { this.lamp([X + 10.5, 0, z + 22], 100 + z, false); this.lamp([X - 10.5, 0, z], 100 + z + 1, false); }
    this.car("#e74c3c", [X + 4.5, 0, 46], Math.PI, false);
    this.car("#3f8fd9", [X - 4.5, 0, -62], 0, false);
  }
  private mailbox(p: V3, name: string, col: string) {
    const g = new THREE.Group(); g.position.set(...p);
    g.add(boxM(0.35, 3, 0.35, std("#6b4a2e", 0.7), [0, 1.5, 0]));
    g.add(mesh(new RoundedBoxGeometry(1.2, 1.2, 2.2, 2, 0.4), std(col, 0.5), [0, 3.4, 0]));
    const lbl = mesh(new THREE.PlaneGeometry(2.0, 0.7), new THREE.MeshStandardMaterial({ map: T.signTex([name], "#ffffff", "#222222", 384, 128, col), roughness: 0.6 }), [0.62, 3.4, 0], false);
    lbl.rotation.y = p[0] > STREET_X ? -Math.PI / 2 : Math.PI / 2; lbl.position.x = p[0] > STREET_X ? -0.62 : 0.62;
    g.add(lbl);
    this.root.add(g);
  }

  // ---------------- KITCHEN ----------------
  private buildKitchen() {
    const [x, , z] = KITCHEN, W = 26, D = 22, H = 12;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const floor = mesh(new THREE.PlaneGeometry(W, D), mapM(tiled(T.woodTex("#c08a56")), 0.8), [0, 0.02, 0], false); floor.rotation.x = -Math.PI / 2;
    (floor.material as THREE.MeshStandardMaterial).map!.repeat.set(3, 12); g.add(floor);
    const wp = mapM(T.wallpaperTex(), 0.9);
    const back = boxM(W, H, 0.5, wp, [0, H / 2, -D / 2]); g.add(back);
    g.add(boxM(0.5, H, D, wp, [-W / 2, H / 2, 0])); g.add(boxM(0.5, H, D, wp, [W / 2, H / 2, 0]));
    g.add(boxM(W, 0.5, D, std("#fff8ec", 0.9), [0, H, 0], false));
    g.add(boxM(W, 1.2, 0.6, std("#8a5a3a", 0.7), [0, 0.6, -D / 2 + 0.4]));
    // window on the back wall with sunny outside
    const win = this.window_(g, [-6, 6.5, -D / 2 + 0.3], 6, 4.5, 0, 200);
    void win;
    g.add(mesh(new THREE.PlaneGeometry(7, 5.5), std("#bfe6ff", 1, { emissive: new THREE.Color("#d8f0ff"), emissiveIntensity: 0.9 }), [-6, 6.5, -D / 2 + 0.2], false));
    for (const sx of [-1, 1]) g.add(boxM(1.6, 6, 0.3, std("#e86b6b", 0.8), [-6 + sx * 4.2, 6.6, -D / 2 + 0.5]));
    // counter, stove, fridge on the right
    const cab = std("#7fc3a8", 0.6), top = std("#f2efe8", 0.4);
    g.add(boxM(12, 4, 3.4, cab, [6, 2, -D / 2 + 2])); g.add(boxM(12.2, 0.4, 3.6, top, [6, 4.2, -D / 2 + 2]));
    g.add(boxM(12, 3.6, 2.2, cab, [6, 9.4, -D / 2 + 1.3]));
    g.add(boxM(3.6, 0.2, 3, std("#2b2b30", 0.4), [3.5, 4.45, -D / 2 + 2]));
    for (const dx of [-0.8, 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 16), std("#c0392b", 0.4, { emissive: new THREE.Color("#ff4422"), emissiveIntensity: 0.4 }), [3.5 + dx, 4.6, -D / 2 + 2], false));
    const fr = mesh(new RoundedBoxGeometry(4.2, 9, 3.6, 2, 0.3), std("#e9eef2", 0.35), [W / 2 - 2.6, 4.5, -D / 2 + 2.2]); g.add(fr);
    g.add(boxM(0.3, 2.4, 0.3, std("#9aa3ad", 0.3), [W / 2 - 4.2, 6.4, -D / 2 + 4.1]));
    // table and chairs
    const tw = mapM(tiled(T.woodTex("#9b6236")), 0.7);
    g.add(boxM(9, 0.5, 6, tw, [-2, 3.6, 1])); for (const [tx, tz] of [[-6, -1.6], [2, -1.6], [-6, 3.6], [2, 3.6]]) g.add(boxM(0.5, 3.6, 0.5, tw, [tx, 1.8, tz]));
    g.add(mesh(new THREE.PlaneGeometry(10, 7), std("#e85d5d", 0.9, { side: THREE.DoubleSide }), [-2, 3.87, 1], false).rotateX(-Math.PI / 2));
    for (const [cxp, czp, ry] of [[-2, -3.6, 0]] as const) {
      const c = new THREE.Group(); c.position.set(cxp, 0, czp); c.rotation.y = ry;
      c.add(boxM(3, 0.4, 3, tw, [0, 2.2, 0])); c.add(boxM(3, 4, 0.4, tw, [0, 4.2, -1.3])); for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) c.add(boxM(0.35, 2.2, 0.35, tw, [a, 1.1, b]));
      g.add(c);
    }
    g.add(boxM(2.6, 2.0, 2.6, tw, [-2, 1.0, 5.4])); // the kid's stool
    // photo frames on the left wall (planted: Grandpa + me)
    for (let i = 0; i < 3; i++) {
      const pf = new THREE.Group(); pf.position.set(-W / 2 + 0.35, 6.8 + (i % 2) * 1.6, -5 + i * 4); pf.rotation.y = Math.PI / 2;
      pf.add(boxM(2.6, 3.2, 0.2, std("#6b4a2e", 0.6), [0, 0, 0])); pf.add(mesh(new THREE.PlaneGeometry(2.2, 2.8), mapM(T.photoTex(i), 0.8), [0, 0, 0.12], false));
      g.add(pf);
    }
    // ceiling lamp
    g.add(mesh(new THREE.CylinderGeometry(1.4, 2.2, 1.2, 16), std("#ffe9b0", 0.4, { emissive: new THREE.Color("#ffd98a"), emissiveIntensity: 0.9 }), [-2, H - 1.4, 1], false));
    const kl = new THREE.PointLight("#ffe2b0", 60, 40, 1.4); kl.position.set(-2, H - 2.5, 1); g.add(kl);
    const kl2 = new THREE.PointLight("#dff0ff", 30, 30, 1.4); kl2.position.set(-6, 7, -D / 2 + 3); g.add(kl2);
    this.root.add(g);
  }

  // ---------------- props moved per shot ----------------
  private buildProps() {
    // gold coin that gets thrown
    const gold = std("#f6c83a", 0.25, { metalness: 0.7, emissive: new THREE.Color("#7a5200"), emissiveIntensity: 0.4 });
    this.coin = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 20), gold, [0, -50, 0]);
    this.root.add(this.coin);
    // splash ring
    const sm = new THREE.MeshStandardMaterial({ color: "#e8f8ff", transparent: true, opacity: 0.8, roughness: 0.2, emissive: new THREE.Color("#8fd8ff"), emissiveIntensity: 0.4 });
    for (let i = 0; i < 10; i++) { const d = mesh(new THREE.SphereGeometry(0.25, 8, 6), sm, [0, 0, 0], false); this.splash.add(d); }
    this.splash.visible = false; this.root.add(this.splash);
    // coin mountain on our lawn
    const cg = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 12);
    this.coins = new THREE.InstancedMesh(cg, gold, 900); this.coins.castShadow = true; this.coins.receiveShadow = true;
    for (let i = 0; i < 900; i++) {
      const u = i / 900, r = 6.2 * Math.sqrt(1 - u) * (0.7 + 0.3 * Math.sin(i * 12.9)), a = i * 2.39996, h = 5.4 * u ** 0.85;
      this.coinPos.push([OUR.lawn[0] + Math.cos(a) * r, h + 0.06, OUR.lawn[2] + Math.sin(a) * r]);
    }
    this.coins.count = 0; this.root.add(this.coins);
    // dump truck (faces +z), bed tips up around its back hinge
    const tg = this.truck, yel = std("#f2b51d", 0.45), dark = std("#2b2b30", 0.6), glass = std("#25324a", 0.1);
    tg.add(mesh(new RoundedBoxGeometry(5.6, 4.6, 5, 2, 0.4), yel, [0, 3.6, 6]));
    tg.add(boxM(5.0, 2.0, 0.2, glass, [0, 4.4, 8.55], false));
    tg.add(boxM(5.8, 1.2, 15, dark, [0, 1.6, 0]));
    for (const z of [5.8, -1.5, -5]) for (const sx of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 16), dark, [sx * 2.8, 1.3, z]); w.rotation.z = Math.PI / 2; tg.add(w); }
    this.truckBed.position.set(0, 2.4, -7.4);
    const bedM = std("#e0832a", 0.5);
    const bed = new THREE.Group(); bed.position.set(0, 0, 4.6);
    bed.add(boxM(5.8, 0.4, 9.4, bedM, [0, 0.2, 0])); bed.add(boxM(0.4, 3, 9.4, bedM, [2.9, 1.7, 0])); bed.add(boxM(0.4, 3, 9.4, bedM, [-2.9, 1.7, 0])); bed.add(boxM(5.8, 3.4, 0.4, bedM, [0, 1.9, 4.7]));
    this.truckCoins = new THREE.InstancedMesh(cg, gold, 160);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 160; i++) { e.set(Math.sin(i) * 0.4, i, Math.cos(i * 1.3) * 0.4); q.setFromEuler(e); m4.compose(new THREE.Vector3(-2.4 + (i % 10) * 0.52, 2.4 + Math.floor(i / 80) * 0.4 + 0.3 * Math.sin(i * 7.1), -4.2 + (Math.floor(i / 10) % 8) * 1.15), q, new THREE.Vector3(1, 1, 1)); this.truckCoins.setMatrixAt(i, m4); }
    bed.add(this.truckCoins);
    this.truckBed.add(bed); tg.add(this.truckBed);
    tg.visible = false; this.root.add(tg);
    // red sports car
    this.sports = this.car("#ff2d2d", [0, 0, 0], 0, true); this.sports.visible = false;
    // blue bike (faces +z)
    const bm = std("#2f7fe0", 0.35, { metalness: 0.2 }), tire = std("#1d1d22", 0.8);
    for (const z of [1.7, -1.7]) { const w = mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 24), tire, [0, 1.15, z]); w.rotation.y = Math.PI / 2; this.bike.add(w); this.bikeWheels.push(w); }
    const bar = (a: V3, b: V3, r = 0.13) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb); const c = mesh(new THREE.CylinderGeometry(r, r, len, 8), bm, [0, 0, 0]); c.position.copy(va).add(vb).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); this.bike.add(c); };
    bar([0, 1.15, -1.7], [0, 2.2, -0.3]); bar([0, 2.2, -0.3], [0, 1.15, 0.2]); bar([0, 1.15, 0.2], [0, 1.15, -1.7]); bar([0, 2.2, -0.3], [0, 2.4, 1.2]); bar([0, 2.4, 1.2], [0, 1.15, 1.7]); bar([0, 2.4, 1.2], [0, 3.1, 1.25]);
    this.bike.add(boxM(1.8, 0.2, 0.2, std("#222", 0.5), [0, 3.15, 1.25])); this.bike.add(boxM(0.6, 0.25, 1.0, std("#222", 0.6), [0, 2.55, -0.4]));
    this.bike.visible = false; this.root.add(this.bike);
    // watering can (green), held at +z of the hand
    this.can.add(mesh(new THREE.CylinderGeometry(0.7, 0.8, 1.4, 14), std("#3fae5f", 0.45), [0, 0, 0]));
    const sp = mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 8), std("#3fae5f", 0.45), [0, 0.4, 1.0]); sp.rotation.x = 1.0; this.can.add(sp);
    this.can.visible = false; this.root.add(this.can);
    // plate with the dinosaur pancake
    this.plate.add(mesh(new THREE.CylinderGeometry(1.6, 1.3, 0.16, 24), std("#ffffff", 0.3), [0, 0, 0]));
    this.pancake = mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshStandardMaterial({ map: T.dinoTex(), transparent: true, alphaTest: 0.3, roughness: 0.7 }), [0, 0.1, 0], false);
    this.pancake.rotation.x = -Math.PI / 2; this.plate.add(this.pancake);
    this.plate.visible = false; this.root.add(this.plate);
    // photo frame held by me
    this.photo.add(boxM(2.0, 2.5, 0.2, std("#6b4a2e", 0.6), [0, 0, 0])); this.photo.add(mesh(new THREE.PlaneGeometry(1.7, 2.1), mapM(T.photoTex(0), 0.8), [0, 0, 0.12], false));
    this.photo.visible = false; this.root.add(this.photo);
    // twenty-dollar bill
    this.bill = mesh(new THREE.PlaneGeometry(1.8, 0.85), new THREE.MeshStandardMaterial({ map: T.bill20Tex(), roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.1 }), [0, -50, 0], false);
    this.root.add(this.bill);
    // the birthday pancake with a candle (Grandpa brings it in the dark)
    this.cake.add(mesh(new THREE.CylinderGeometry(1.4, 1.2, 0.14, 24), std("#ffffff", 0.3), [0, 0, 0]));
    const pc = mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshStandardMaterial({ map: T.dinoTex(), transparent: true, alphaTest: 0.3, roughness: 0.7 }), [0, 0.09, 0], false); pc.rotation.x = -Math.PI / 2; this.cake.add(pc);
    this.cake.add(boxM(0.14, 0.8, 0.14, std("#ff7fb0", 0.5), [0, 0.5, 0], false));
    this.flame = mesh(new THREE.SphereGeometry(0.16, 10, 8), std("#ffd36b", 0.3, { emissive: new THREE.Color("#ffb020"), emissiveIntensity: 4 }), [0, 1.05, 0], false);
    this.flame.scale.set(1, 1.6, 1); this.cake.add(this.flame);
    this.candle = new THREE.PointLight("#ffb35c", 0, 18, 1.5); this.candle.position.set(0, 1.4, 0.4); this.cake.add(this.candle);
    this.cake.visible = false; this.root.add(this.cake);
    // money bag
    this.moneybag.add(mesh(new THREE.SphereGeometry(0.9, 14, 10), std("#c8a46a", 0.8), [0, 0, 0]));
    this.moneybag.add(mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: T.signTex(["$"], "#c8a46a", "#2f7a3a", 128, 128, "#c8a46a"), transparent: true, roughness: 0.8 }), [0, 0, 0.92], false));
    this.moneybag.visible = false; this.root.add(this.moneybag);
    // rocking chair on Grandpa's porch (faces +x toward the street)
    const rw = mapM(tiled(T.woodTex("#7a4f2e")), 0.7);
    this.rocker.add(boxM(3, 0.4, 3, rw, [0, 2.2, 0])); this.rocker.add(boxM(3, 4, 0.4, rw, [0, 4.2, -1.3]));
    for (const sx of [-1.3, 1.3]) { this.rocker.add(boxM(0.3, 2.2, 0.3, rw, [sx, 1.1, 1.1])); this.rocker.add(boxM(0.3, 2.2, 0.3, rw, [sx, 1.1, -1.1])); const r = mesh(new THREE.TorusGeometry(3, 0.15, 6, 20, 0.9), rw, [sx, 3.1, 0]); r.rotation.set(0, Math.PI / 2, Math.PI + 1.12); this.rocker.add(r); }
    this.rocker.position.set(JOE.porch[0] + 2.0, 0.8, JOE.porch[2] - 5.2); this.rocker.rotation.y = Math.PI / 2;
    this.root.add(this.rocker);
    // sparkles and fireworks (sprites)
    const st = T.sparkTex();
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: "#fff3b0", transparent: true, depthWrite: false, fog: false })); s.visible = false; this.sparks.push(s); this.root.add(s); }
    const gt = T.glowTex(), fcols = ["#ff5fa8", "#ffd84a", "#5fd0ff", "#8cff6f", "#ff8a3d"];
    for (let i = 0; i < 5 * 22; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: fcols[Math.floor(i / 22)], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; this.fireworks.push(s); this.root.add(s); }
  }
}
