// The whole place as one three.js scene: sky, harbour water, quay, the sultan's palace, the clock tower, the town,
// five British warships and the royal yacht, smoke, flags and the cast. update(id, f, camera) poses everything for
// shot `id` at frame f (a pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, Kit, Ray, buildHarbour, shipGroup, flagTexOf } from "./build";
import { ctex, stoneHD, cobbleHD, waterNear, waterFar, cloudHD } from "./paint";
import { Pen, fxBurst, fxSmoke, fxFlame, fxMuzzle, fxSplash, fxRing } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, untone } from "./shade";
import { NOINK } from "./ink";
import { PROP_STANDINS } from "./props";
import { Pool, Actor, Fx, stage, Stage } from "./cast";
import {
  FPS, D0, SHOTS, camAt, V3, ShotDef, PALACE, TOWER, CLOCK_Y, CONSULATE, YACHT, SHIPS, HITS, SALVOS, YACHT_FIRE, YACHT_HIT,
  burnAt, flagDownAt, sinkAt, gateAt, clockAt, clamp01,
} from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "tree-high-round", "tree", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "lantern", "cart", "stall-red", "stall-green", "stall-bench"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => {
        const kit = Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit;
        for (const [n, make] of Object.entries(PROP_STANDINS)) if (!kit[n]) kit[n] = make();
        return kit;
      });
  }
  return kitP;
};

/** sun disc (solid, soft rim) and the flat golden halo (lighting.md 6 / depth.md 6.4: r50 13-26 % of the frame width) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#cfc8c0"], [150, 120, 70, "#e2dcd5"], [170, 165, 55, "#c6beb6"], [120, 100, 50, "#efe9e2"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});

/** every lens position of the film looking at its subject: centre, sides and top of frame (houses there are left out) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 2) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

type Mats = Record<string, THREE.Material>;
const q = (v: number, n = 30) => Math.round(v * n) / n;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private smoke: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; top: V3; k: number; s: number }[] = [];
  private gate: THREE.Mesh[] = [];
  private hands: THREE.Mesh[] = [];
  private flags: { m: THREE.Mesh; w: number; h: number; base: V3; kind: string }[] = [];
  private ships: { g: THREE.Group; guns: [number, number, number][] }[] = [];
  private yacht: { g: THREE.Group; guns: [number, number, number][]; fb: number };
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    // sky: 5 colour stops by elevation (textures.md 5.2 #5 + depth.md 2/6.5), written as tone-map-inverted linear values
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- quay, promenade, streets (static batch) ----
    const b = new Batch();
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.sandy = lam("sandStreet", () => ({ color: "#e3cfa6" }));
    M.wall = lam("wallHD", () => ({ map: stoneHD("wallHD", ["#d9c9ae", "#cfbea2", "#e0d2b8", "#c8b799"], "#a39278") }));
    M.cope = lam("copeHD", () => ({ map: stoneHD("copeHD", ["#ece2d1", "#e3d8c6", "#f1e8da", "#ddd1be"], "#b3a796") }));
    b.add(quadUp(-900, 900, 30, 38.5, 450, 4.25, 0.012), M.cobble);
    b.add(quadUp(-900, 900, 38.5, 900, 300, 287, 0.0), M.sandy);
    b.add(wallQuad(900, -900, 30, -1), M.wall);
    b.add(boxGeo(V(-900, D0, 29.6), V(900, D0 + 0.22, 30.4), 2), M.cope);
    // a stone jetty out to the yacht's mooring
    b.add(boxGeo(V(10, -0.6, 14), V(14, D0 - 0.4, 30), 2), M.wall);
    b.add(boxGeo(V(9.8, D0 - 0.4, 13.8), V(14.2, D0 - 0.2, 30), 2), M.cope);
    b.build(R);
    buildHarbour(R, kit, sightLines());

    // ---- harbour water ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "harbour1";
    const wm = new THREE.Mesh(quadUp(-1100, 1100, -1100, 30, 1, 1, -D0), waterM);
    wm.receiveShadow = true;
    R.add(wm);

    // ---- gate leaves (hinged at the arch sides), clock hands, flags ----
    const leafM = lam("gateLeaf", () => ({ map: ctex("gateLeafTex", 256, 512, (g) => {
      g.fillStyle = "#7a4a2c"; g.fillRect(0, 0, 256, 512);
      g.strokeStyle = "rgba(36,23,38,.9)"; g.lineWidth = 8; g.strokeRect(14, 14, 228, 484);
      for (let y = 60; y < 512; y += 64) for (let x = 48; x < 256; x += 64) { g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    }) }));
    for (const s of [-1, 1]) {
      const geo = new THREE.BoxGeometry(1.6, 3.9, 0.14); geo.translate(-s * 0.8, 1.95, 0);
      const m = new THREE.Mesh(geo, leafM); m.position.set(s * 1.6, D0, PALACE.z0 - 0.12); m.castShadow = true; m.receiveShadow = true;
      this.gate.push(m); R.add(m);
    }
    const handM = lam("hand", () => ({ color: "#241726" }));
    for (const [len, w] of [[1.05, 0.2], [1.55, 0.13]] as const) {
      const g = new THREE.BoxGeometry(w, len, 0.06); g.translate(0, len / 2 - 0.15, 0);
      const m = new THREE.Mesh(g, handM); m.position.set(TOWER[0], CLOCK_Y, TOWER[2] - 0.08); R.add(m); this.hands.push(m);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12).rotateX(Math.PI / 2), lam("pin", () => ({ color: "#c8323a" })));
    pin.position.set(TOWER[0], CLOCK_Y, TOWER[2] - 0.14); R.add(pin);
    const mkFlag = (kind: "red" | "german", w: number, h: number, base: V3) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 12, 1), lam("flagM_" + kind, () => ({ map: flagTexOf(kind), side: THREE.DoubleSide })));
      m.castShadow = true; m.frustumCulled = false; R.add(m); this.flags.push({ m, w, h, base, kind });
    };
    mkFlag("red", 4.2, 2.6, [0, D0 + PALACE.h + 9, 45]);
    const cpole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 7.5, 8).translate(0, 3.75, 0), lam("pole", () => ({ color: "#8a6a4a" })));
    cpole.position.set(CONSULATE[0] + 3.2, D0, CONSULATE[2] - 1.2); R.add(cpole);
    mkFlag("german", 2.0, 1.25, [CONSULATE[0] + 3.2, D0 + 7.4, CONSULATE[2] - 1.2]);

    // ---- ships ----
    const ens = flagTexOf("ensign");
    SHIPS.forEach((s, i) => {
      const sh = shipGroup(s.len, { hull: "#24272f", band: "#f2eee4", upper: "#f2eee4", funnels: s.len > 60 ? 2 : 1, masts: 2, flag: ens });
      sh.g.position.set(s.x, 0, s.z); sh.g.rotation.y = i % 2 ? Math.PI * 0 : 0;
      R.add(sh.g); this.ships.push(sh);
    });
    const y = shipGroup(30, { hull: "#f4f0e6", band: "#f4f0e6", upper: "#efe6cf", funnels: 1, masts: 2, stripe: "#d9a93c", flag: flagTexOf("red") });
    y.g.position.set(...YACHT); y.g.rotation.y = Math.PI;
    R.add(y.g); this.yacht = y;

    // ---- smoke columns over the palace (battle smoke) ----
    const smokeT = smokeTex();
    for (const [top, n, s] of [[[-6, D0 + 13, 44], 7, 1.3], [[7, D0 + 13, 46], 7, 1.1], [[-12, D0 + 11, 40], 5, 0.9]] as const)
      for (let k = 0; k < n; k++) {
        const mat = new THREE.MeshBasicMaterial({ map: smokeT, transparent: true, depthWrite: false, fog: false, color: new THREE.Color("#857a70") });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n, s }); R.add(m);
      }
    void M;
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  /** world position of a gun muzzle on ship i (or the yacht when i < 0) */
  private muzzle(i: number, gun: number) {
    const s = i < 0 ? this.yacht : this.ships[i];
    s.g.updateMatrixWorld();
    return V(...s.guns[gun]).applyMatrix4(s.g.matrixWorld);
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK); // sky, clouds, smoke and sun sprites live on the no-ink layer but are still rendered
    // ---- light rig (lighting.md 9.4): camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30); // el 7: 2 m cards throw ~16 m shadows, houses much longer
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0; // not used by the two-tone shading
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (colour = horizon colour, linear fogNear -> fogFar), sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    // ---- harbour colours ----
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t;
    // ---- gate, clock, flags, yacht ----
    const shut = gateAt(f);
    this.gate.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * (1 - shut) * 1.75; });
    const mins = clockAt(f);
    this.hands[0].rotation.z = ((mins / 60) % 12) * (Math.PI / 6); // dial faces -z: clockwise seen from the lens
    this.hands[1].rotation.z = (mins % 60) * (Math.PI / 30);
    const down = id >= 10 && id !== 12 ? flagDownAt(f) : 0;
    for (const fl of this.flags) {
      const p = fl.m.geometry.attributes.position as THREE.BufferAttribute, dn = fl.kind === "red" ? down : 0;
      for (let i = 0; i < p.count; i++) {
        const u = (i % 13) / 12, yy = i < 13 ? fl.h / 2 : -fl.h / 2;
        p.setXYZ(i, u * fl.w, yy + 0.08 * u * Math.sin(t * 4 - u * 3), 0.3 * u * Math.sin(t * 5.5 - u * 5 + fl.base[0]));
      }
      p.needsUpdate = true;
      // drop down the pole and go limp, hinged at its top-left corner (stays on the pole)
      const a = dn * 1.35, topY = fl.base[1] - dn * 4.5;
      fl.m.position.set(fl.base[0] + 0.1 - (fl.h / 2) * Math.sin(a), topY - (fl.h / 2) * Math.cos(a), fl.base[2]);
      fl.m.rotation.set(0, 0, -a);
    }
    const sink = id >= 9 && id !== 12 ? sinkAt(f) : 0;
    this.yacht.g.position.set(YACHT[0], -5.2 * sink + 0.08 * Math.sin(t * 1.4), YACHT[2]);
    this.yacht.g.rotation.set(0.04 * Math.sin(t * 1.1) * (1 - sink), Math.PI, 0.16 * sink);
    for (const [i, sh] of this.ships.entries()) { sh.g.position.y = 0.1 * Math.sin(t * 0.9 + i); sh.g.rotation.x = 0.012 * Math.sin(t * 0.8 + i * 2); }
    const burn = burnAt(id, f);
    for (const sm of this.smoke) {
      const u = (t * 0.09 + sm.k) % 1, sz = (4 + u * 11) * sm.s;
      sm.m.visible = burn > 0.05;
      sm.m.position.set(sm.top[0] - u * 10, sm.top[1] + u * 26 * sm.s, sm.top[2] + u * 4);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = Math.min(1, 1.6 * burn) * (1 - u) ** 0.7;
    }
    // ---- cast + battle effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, f, { pos: cam.position, right });
    this.battle(id, f, st, burn, sink);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yaw !== undefined) e.mesh.rotation.set(0, p.yaw, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

  /** muzzle flashes and gun smoke on the ships, shell bursts and flames on the palace, the yacht's shot and the hit */
  private battle(id: number, f: number, st: Stage, burn: number, sink: number) {
    const burst = (key: string, u: number, x: number, y: number, z: number, w: number, col?: string) =>
      st.fx.push({ key: `${key}${q(u)}`, cw: 500, ch: 500, draw: (p) => (col ? fxBurst(p, q(u), col, 12, 50, 240) : fxMuzzle(p, q(u))), x, y, z, w, h: w });
    const puff = (key: string, u: number, x: number, y: number, z: number, w: number, col?: string) =>
      st.fx.push({ key: `${key}${q(u)}${col ?? ""}`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, q(u), col), x, y, z, w, h: w, soft: true });
    if (id === 1 || id === 7 || id === 5)
      for (const [f0, si, gun] of SALVOS) {
        const n = f - f0;
        if (n < 0 || n > 40) continue;
        const m = this.muzzle(si, gun);
        if (n < 6) burst("muz", n / 6, m.x, m.y, m.z + 1.2, 4.5);
        puff("gunsmoke", n / 40, m.x - n * 0.05, m.y + 0.5 + n * 0.06, m.z + 2.2 + n * 0.05, 4 + n * 0.12, "#e8e4dc");
      }
    if (id === 1 || id === 8)
      for (const [f0, x, y, z] of HITS) {
        const n = f - f0;
        if (n < 0 || n > 45) continue;
        if (n < 8) burst("hit", n / 8, x, y, z - 1, 5.5, "#fff1a8");
        puff("hitsmoke", n / 45, x, y + n * 0.05, z - 1.6, 3.5 + n * 0.1);
      }
    if (burn > 0.05 && (id === 1 || id === 8 || id === 10 || id === 11)) {
      const spots: [number, number, number][] = [[-9, D0 + 6.3, 37.4], [4, D0 + 10.6, 37.4], [-3, D0 + 2.2, 37.4], [10, D0 + 6.6, 37.4], [-12, D0 + 10.6, 37.4], [1, D0 + 6.6, 37.4], [13, D0 + 2.2, 37.4]];
      spots.forEach(([x, y, z], i) => {
        const on = clamp01(burn * 7 - i);
        if (on <= 0) return;
        const u = q(((f / 30) * 1.7 + i * 0.37) % 1, 12);
        st.fx.push({ key: `flame${u}`, cw: 300, ch: 400, draw: (p) => fxFlame(p, u), x, y: y + 0.9 * on, z, w: 1.9 * on, h: 2.5 * on });
      });
    }
    if (id === 9) {
      const n = f - YACHT_FIRE;
      if (n >= 0 && n < 40) {
        const m = this.muzzle(-1, 1);
        if (n < 6) burst("ymuz", n / 6, m.x, m.y, m.z - 1, 3);
        puff("ysmoke", n / 40, m.x, m.y + 0.4 + n * 0.04, m.z - 1.5, 2.5 + n * 0.08, "#e8e4dc");
      }
      const h = f - YACHT_HIT;
      if (h >= 0 && h < 10) burst("yhit", h / 10, YACHT[0] + 3, 3.5, YACHT[2] + 3, 9, "#fff1a8");
      if (h >= 0 && h < 33) st.fx.push({ key: `ysplash${q(h / 33)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(h / 33)), x: YACHT[0] - 2, y: 3.5, z: YACHT[2] + 4, w: 14, h: 14 });
      if (h >= 0) puff("ysink", ((h / 60) % 1), YACHT[0] + 1, 3 + ((h / 60) % 1) * 4, YACHT[2] + 2, 6, "#4b4650");
    }
    if (sink > 0.5 && id !== 12) {
      for (const [i, dx] of [[0, -9], [1, 10]] as const) {
        const u = q(((f / 30) * 0.4 + i * 0.5) % 1);
        st.fx.push({ key: `ring${u}`, cw: 600, ch: 600, draw: (p) => fxRing(p, u), x: YACHT[0] + dx * (i ? -1 : 1), y: 0.05, z: YACHT[2], w: 3.5, h: 3.5, flat: true });
      }
    }
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));       // depression angle of the view ray
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);         // 1 at the horizon .. 0 at 24 deg down
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.0);           // slow river along +x
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;

/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1 (z0 < z1) */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
/** embankment wall from the river bed to the bank top at z, facing +z (dir 1) or -z (dir -1) */
function wallQuad(x0: number, x1: number, z: number, dir: number) {
  const g = new THREE.BufferGeometry(), y0 = -0.6, y1 = D0;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 0, dir]).flat(), 3));
  const u = Math.abs(x1 - x0) / 4, v = (y1 - y0) / 4;
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
