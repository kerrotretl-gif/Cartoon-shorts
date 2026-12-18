// Scene for the wish short: town + cast + one light rig re-tuned per shot mood. Everything is a pure function of the frame.
import * as THREE from "three";
import { Town } from "./town";
import { Cast, SHOTS, shotAt, lampOn, Mood, FPS, clamp01 } from "./story";

type MoodDef = {
  top: string; mid: string; hor: string; fog: string; fogNear: number; fogFar: number;
  hemiSky: string; hemiGround: string; hemi: number; sun: string; sunI: number; el: number; az: number; amb: number;
  lamps: number; windows: number; string: number; stars: number; exposure: number; sat: number; clouds: number;
};
export const MOODS: Record<Mood, MoodDef> = {
  day: { top: "#2f86f6", mid: "#78c0ff", hor: "#dcf1ff", fog: "#cfe9ff", fogNear: 140, fogFar: 700, hemiSky: "#d6ecff", hemiGround: "#88b070", hemi: 1.25, sun: "#fff1d8", sunI: 2.9, el: 52, az: 35, amb: 0.25, lamps: 0, windows: 0, string: 0, stars: 0, exposure: 1.0, sat: 0.18, clouds: 1 },
  golden: { top: "#4a6fd0", mid: "#f4ae7c", hor: "#ffd9a0", fog: "#ffd2a4", fogNear: 110, fogFar: 600, hemiSky: "#ffd9b8", hemiGround: "#8a7a5a", hemi: 1.0, sun: "#ffb46e", sunI: 3.2, el: 16, az: 60, amb: 0.2, lamps: 0, windows: 0.2, string: 0, stars: 0, exposure: 1.02, sat: 0.22, clouds: 1 },
  gloomy: { top: "#6d84a3", mid: "#9cadc1", hor: "#c8d1dc", fog: "#b9c4d0", fogNear: 60, fogFar: 420, hemiSky: "#c9d1dd", hemiGround: "#6c7569", hemi: 1.35, sun: "#e8eef7", sunI: 0.9, el: 60, az: 20, amb: 0.3, lamps: 0, windows: 0.25, string: 0, stars: 0, exposure: 0.98, sat: -0.22, clouds: 0.8 },
  dusk: { top: "#26307a", mid: "#9a5aa8", hor: "#ffa06e", fog: "#c98395", fogNear: 100, fogFar: 520, hemiSky: "#a08ad0", hemiGround: "#3a3050", hemi: 0.85, sun: "#ff9a62", sunI: 1.6, el: 8, az: 70, amb: 0.2, lamps: 1, windows: 1, string: 1, stars: 0.3, exposure: 1.0, sat: 0.22, clouds: 0.7 },
  night: { top: "#060a26", mid: "#162257", hor: "#33427f", fog: "#1d2856", fogNear: 90, fogFar: 520, hemiSky: "#4a5ba0", hemiGround: "#1c1c30", hemi: 0.75, sun: "#a9bcff", sunI: 0.75, el: 42, az: -30, amb: 0.18, lamps: 1, windows: 1, string: 1, stars: 1, exposure: 1.05, sat: 0.22, clouds: 0.15 },
  dark: { top: "#03050f", mid: "#070b1e", hor: "#0d1330", fog: "#0a0f24", fogNear: 40, fogFar: 260, hemiSky: "#4a58a0", hemiGround: "#14142a", hemi: 0.5, sun: "#8aa0ff", sunI: 0.45, el: 42, az: -30, amb: 0.12, lamps: 0, windows: 0, string: 0, stars: 1, exposure: 1.0, sat: 0.1, clouds: 0 },
  indoor: { top: "#2f86f6", mid: "#78c0ff", hor: "#dcf1ff", fog: "#f3e2c6", fogNear: 200, fogFar: 900, hemiSky: "#fff1dc", hemiGround: "#a08060", hemi: 1.05, sun: "#fff1d8", sunI: 0, el: 52, az: 35, amb: 0.35, lamps: 0, windows: 0, string: 0, stars: 0, exposure: 1.0, sat: 0.15, clouds: 1 },
  indoorGold: { top: "#2f86f6", mid: "#78c0ff", hor: "#dcf1ff", fog: "#ffd9a8", fogNear: 200, fogFar: 900, hemiSky: "#ffe2bc", hemiGround: "#a07040", hemi: 1.15, sun: "#ffb46e", sunI: 0, el: 52, az: 35, amb: 0.35, lamps: 0, windows: 0, string: 0, stars: 0, exposure: 1.04, sat: 0.24, clouds: 1 },
  indoorSad: { top: "#6d84a3", mid: "#9cadc1", hor: "#c8d1dc", fog: "#c8ccd2", fogNear: 200, fogFar: 900, hemiSky: "#dfe4ec", hemiGround: "#7a7470", hemi: 0.95, sun: "#e8eef7", sunI: 0, el: 52, az: 35, amb: 0.3, lamps: 0, windows: 0, string: 0, stars: 0, exposure: 0.96, sat: -0.25, clouds: 0.8 },
};

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
export class WishWorld {
  root = new THREE.Group();
  town = new Town();
  cast = new Cast();
  hemi = new THREE.HemisphereLight("#ffffff", "#888888", 1);
  sun = new THREE.DirectionalLight("#ffffff", 2);
  amb = new THREE.AmbientLight("#ffffff", 0.2);
  fog = new THREE.Fog("#ffffff", 100, 600);
  mood: MoodDef = MOODS.day;
  constructor() {
    this.root.add(this.town.root, this.cast.root, this.hemi, this.sun, this.sun.target, this.amb);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const i = shotAt(f), s = SHOTS[i];
    const m = (this.mood = MOODS[s.mood]);
    const { town, cast } = this;
    // reset per-shot state
    cast.hideAll();
    for (const o of [town.truck, town.sports, town.bike, town.can, town.plate, town.photo, town.cake, town.moneybag, town.splash]) o.visible = false;
    town.coins.count = 0; town.coin.position.set(0, -50, 0); town.bill.position.set(0, -50, 0); town.candle.intensity = 0;
    town.door.rotation.y = 0; town.truckBed.rotation.x = 0; town.bike.rotation.set(0, 0, 0); town.can.scale.setScalar(1);
    for (const sp of [...town.sparks, ...town.fireworks]) sp.visible = false;
    const t = f / FPS;
    const look = s.stage({ f, t, u: (f - s.a) / (s.b - s.a), a: s.a, b: s.b, town, cast });
    if (f >= 1310) cast.me.partyHat.visible = true;
    // camera
    cam.position.set(...look.pos); cam.up.set(0, 1, 0); cam.lookAt(...look.look);
    if (look.roll) cam.rotateZ(look.roll);
    cam.fov = look.fov; cam.near = 0.2; cam.far = 2400; cam.updateProjectionMatrix();
    // sky, fog, lights
    const sky = town.sky.uniforms;
    (sky.top.value as THREE.Color).set(m.top); (sky.mid.value as THREE.Color).set(m.mid); (sky.hor.value as THREE.Color).set(m.hor); sky.stars.value = m.stars;
    this.fog.color.set(m.fog); this.fog.near = m.fogNear; this.fog.far = m.fogFar; scene.fog = this.fog;
    scene.background = null;
    town.clouds.visible = m.clouds > 0.05; town.clouds.rotation.y = t * 0.004;
    // blackout between the lamps dying and "happy" (lights pop back on)
    const dk = f >= 1640 && f < 1746 ? clamp01((f - 1650) / 16) : 0;
    this.hemi.color.set(m.hemiSky); this.hemi.groundColor.set(m.hemiGround); this.hemi.intensity = m.hemi * (1 - 0.72 * dk);
    this.amb.intensity = m.amb * (1 - 0.7 * dk);
    if (dk > 0) { (sky.top.value as THREE.Color).multiplyScalar(1 - 0.6 * dk); (sky.mid.value as THREE.Color).multiplyScalar(1 - 0.6 * dk); (sky.hor.value as THREE.Color).multiplyScalar(1 - 0.6 * dk); }
    // sun: camera-relative azimuth so faces stay lit, frozen per shot (direction from the shot's mean view)
    tmpA.set(...look.look); tmpB.set(...look.pos);
    const v = tmpA.clone().sub(tmpB).setY(0).normalize();
    const base = Math.atan2(v.x, v.z) + Math.PI + (m.az * Math.PI) / 180, el = (m.el * Math.PI) / 180;
    this.sun.color.set(m.sun); this.sun.intensity = m.sunI * (1 - 0.7 * dk); this.sun.castShadow = m.sunI > 0.05;
    this.sun.target.position.copy(tmpA);
    this.sun.position.set(tmpA.x + Math.sin(base) * Math.cos(el) * 120, tmpA.y + Math.sin(el) * 120, tmpA.z + Math.cos(base) * Math.cos(el) * 120);
    this.sun.target.updateMatrixWorld();
    // practical lights
    for (const l of town.lamps) {
      const on = m.lamps * lampOn(f, l.order);
      l.bulb.emissiveIntensity = 2.6 * on;
      if (l.light) l.light.intensity = 90 * on;
    }
    for (const w of town.windows) w.m.emissiveIntensity = 1.3 * m.windows * lampOn(f, w.order);
    for (let k = 0; k < town.string.length; k++) town.string[k].emissiveIntensity = 3.2 * m.string * lampOn(f, k);
    // water motion
    town.water.forEach((w, k) => { w.offset.set((t * 0.05 * (k ? -1 : 1)) % 1, (t * 0.03) % 1); });
    town.falls.forEach((fm) => { fm.rotation.y = t * 0.6; });
    return { mood: m, exposure: m.exposure * (s.mood === "dark" ? 1 : 1), sat: m.sat, darkK: clamp01(0) };
  }
}
