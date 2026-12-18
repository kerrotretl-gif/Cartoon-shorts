// "The Wish" — In this town, everyone gets one wish at eighteen. Shot plan, staging and cameras, all timed to words.json.
import * as THREE from "three";
import { Avatar, Look, Pose, V3, idle, walk, run, wave, cheer, throwPose, palmUp, shrug, knock, hug, sit, pedal, whisperPose, flex, water, holdOut, lerpPose } from "./avatar";
import { Town, SQUARE, STREET_X, KITCHEN, OUR, PATEL } from "./town";
import { Face } from "./tex";

export const FPS = 30;
export const TOTAL = 2010;

export type Mood = "day" | "golden" | "gloomy" | "dusk" | "night" | "dark" | "indoor" | "indoorSad" | "indoorGold";
export type Cam = { pos: V3; look: V3; fov: number; roll?: number };

// ---------------- helpers ----------------
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const s3 = (x: number) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const ss = (f: number, a: number, b: number) => s3((f - a) / (b - a));
const L = (a: number, b: number, u: number) => a + (b - a) * u;
const LV = (a: V3, b: V3, u: number): V3 => [L(a[0], b[0], u), L(a[1], b[1], u), L(a[2], b[2], u)];
const glide = (u: number, p0: V3, p1: V3, l0: V3, l1: V3, fov0: number, fov1 = fov0, roll = 0): Cam => ({ pos: LV(p0, p1, u), look: LV(l0, l1, u), fov: L(fov0, fov1, u), roll });
const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const faceAt = (f: number, keys: [number, Face][]): Face => { let r = keys[0][1]; for (const [k, v] of keys) if (f >= k) r = v; return r; };
const orbit = (c: V3, r: number, h: number, a: number): V3 => [c[0] + Math.sin(a) * r, h, c[2] + Math.cos(a) * r];

// ---------------- cast ----------------
const SKINS = ["#f1c7a1", "#e0ac83", "#c98d63", "#a8704a", "#7d5236", "#f5d2b5"];
export const LOOKS: Record<string, Look> = {
  me: { skin: "#e8b98f", shirt: { base: "#1fb3a6", emblem: "star", emblemCol: "#ffd84a", hood: true, trim: "#178f85" }, pants: "#2b2f3a", shoes: "#ffffff", hair: { kind: "cap", col: "#ff7a2f", col2: "#ff7a2f" } },
  kid: { skin: "#e8b98f", shirt: { base: "#1fb3a6", emblem: "star", emblemCol: "#ffd84a", hood: true, trim: "#178f85" }, pants: "#3a6fd9", shoes: "#ffffff", hair: { kind: "spiky", col: "#4a2c1a" }, scale: 0.66 },
  sis: { skin: "#e8b98f", shirt: { base: "#9b5de5", emblem: "heart", emblemCol: "#ffd1f0" }, pants: "#ffffff", shoes: "#ff6fae", hair: { kind: "pony", col: "#ff6fae", col2: "#ff8fc0" }, lash: true, sleeves: "short" },
  joe: { skin: "#e3b18c", shirt: { base: "#9a6b45", emblem: "cardigan", emblemCol: "#f4e6c8" }, pants: "#6f7480", shoes: "#3a2a20", hair: { kind: "side", col: "#f2f2f2" }, glasses: true, mustache: "#f2f2f2", old: true },
  patel: { skin: "#a8704a", shirt: { base: "#ffffff", emblem: "tie", emblemCol: "#2f8f7a" }, pants: "#3a3f4a", hair: { kind: "short", col: "#1b1720" }, mustache: "#1b1720", sleeves: "short" },
  banker: { skin: "#f1c7a1", shirt: { base: "#2d3142", emblem: "tie", emblemCol: "#d9452b" }, pants: "#2d3142", hair: { kind: "short", col: "#c9a227" }, glasses: true },
  gym: { skin: "#c98d63", shirt: { base: "#ff4d4d", emblem: "stripe", emblemCol: "#ffffff" }, pants: "#1b1720", hair: { kind: "beanie", col: "#1b1720", col2: "#ff4d4d" }, sleeves: "short" },
  teen: { skin: "#7d5236", shirt: { base: "#ffd84a", emblem: "none" }, pants: "#3a6fd9", hair: { kind: "bun", col: "#1b1720" }, lash: true, sleeves: "short", party: "#3fb4e8" },
};
const EXTRA_SHIRTS = ["#ff6b6b", "#4dabf7", "#69db7c", "#ffd43b", "#b197fc", "#ff922b", "#f783ac", "#20c997", "#868e96", "#e64980", "#228be6", "#82c91e", "#fab005", "#7950f2", "#15aabf", "#fd7e14"];
const HAIRS: Look["hair"][] = [{ kind: "short", col: "#4a2c1a" }, { kind: "long", col: "#c9a227" }, { kind: "cap", col: "#2d6bd9", col2: "#2d6bd9" }, { kind: "pony", col: "#1b1720" }, { kind: "spiky", col: "#d9452b" }, { kind: "bun", col: "#6b4a2e" }, { kind: "beanie", col: "#20c997", col2: "#ffffff" }, { kind: "long", col: "#1b1720" }];
const EMB: ("star" | "heart" | "stripe" | "none" | "dollar")[] = ["none", "stripe", "heart", "star", "none", "stripe"];

export class Cast {
  root = new THREE.Group();
  me: Avatar; kid: Avatar; sis: Avatar; joe: Avatar; patel: Avatar; banker: Avatar; gym: Avatar; teen: Avatar;
  extras: Avatar[] = [];
  all: Avatar[] = [];
  constructor() {
    const mk = (l: Look) => { const a = new Avatar(l); this.root.add(a.root); this.all.push(a); return a; };
    this.me = mk(LOOKS.me); this.kid = mk(LOOKS.kid); this.sis = mk(LOOKS.sis); this.joe = mk(LOOKS.joe); this.patel = mk(LOOKS.patel);
    this.banker = mk(LOOKS.banker); this.gym = mk(LOOKS.gym); this.teen = mk(LOOKS.teen);
    for (let i = 0; i < 18; i++) {
      this.extras.push(mk({ skin: SKINS[i % SKINS.length], shirt: { base: EXTRA_SHIRTS[i % 16], emblem: EMB[i % 6], emblemCol: "#ffffff" }, pants: ["#2b2f3a", "#3a6fd9", "#6f7480", "#1b1720"][i % 4], hair: HAIRS[i % HAIRS.length], lash: i % 3 === 1, sleeves: i % 2 ? "short" : "long", scale: 0.94 + (i % 4) * 0.04 }));
    }
  }
  hideAll() { for (const a of this.all) { a.root.visible = false; a.root.scale.setScalar(a.look.scale ?? 1); a.setFace("smile"); a.la.scale.setScalar(1); a.ra.scale.setScalar(1); a.partyHat.visible = !!a.look.party; a.root.rotation.set(0, 0, 0); } }
}

const v = new THREE.Vector3();
export const handPos = (a: Avatar, side: "r" | "l" = "r", down = 1.75): V3 => {
  a.root.updateMatrixWorld(true);
  v.set(0, -down, 0.1); (side === "r" ? a.ra : a.la).localToWorld(v);
  return [v.x, v.y, v.z];
};
const put = (a: Avatar, p: V3, yaw: number, pose: Pose, face?: Face, y = 0) => { a.place(p[0], p[2], yaw, p[1] + y); a.pose(pose); if (face) a.setFace(face); };

// ---------------- staging context ----------------
export type Ctx = { f: number; t: number; u: number; a: number; b: number; town: Town; cast: Cast };
type Shot = { a: number; b: number; mood: Mood; stage: (c: Ctx) => Cam };

const F0: V3 = SQUARE;
// day walkers around the plaza
const walkers = (c: Ctx, n: number, skip: number[] = []) => {
  // they pace along arcs behind the fountain (the camera side, +z, stays clear)
  for (let i = 0; i < n; i++) {
    if (skip.includes(i)) continue;
    const e = c.cast.extras[i], r = 19 + (i % 4) * 3.6, w = 0.16 + (i % 3) * 0.04, ph = c.t * w + i * 1.7;
    const a = Math.PI + 1.25 * Math.sin(ph), da = Math.cos(ph);
    const p: V3 = [Math.sin(a) * r, 0, Math.cos(a) * r];
    put(e, p, a + (da > 0 ? Math.PI / 2 : -Math.PI / 2), Math.abs(da) < 0.15 ? idle(c.t, i) : walk(c.t, 0.8, i), i % 3 ? "smile" : "grin");
  }
};
// the town gathered around the fountain (night), facing the fountain
const gathering = (c: Ctx, n: number, mood: "cheer" | "watch" | "shock" | "idle") => {
  for (let i = 0; i < n; i++) {
    const e = c.cast.extras[i], ring = i < 9 ? 12.5 : 17, k = i < 9 ? i : i - 9, cnt = i < 9 ? 9 : 9;
    const a = Math.PI * 0.3 + (k / (cnt - 1)) * Math.PI * 1.4 + (ring > 13 ? 0.1 : 0);
    const p: V3 = [Math.sin(a) * ring, 0, Math.cos(a) * ring];
    const pose = mood === "cheer" ? cheer(c.t, i) : idle(c.t, i);
    put(e, p, yawTo(p, [0, 0, 0]) + (mood === "watch" ? 0.3 * Math.sin(i) : 0), pose, mood === "shock" ? "shock" : mood === "cheer" ? (i % 2 ? "joy" : "grin") : i % 3 ? "smile" : "wow");
  }
};
const sparkBurst = (c: Ctx, centre: V3, f0: number, dur: number, n = 18, spread = 3, rise = 8, col = "#fff3b0") => {
  const k = (c.f - f0) / dur;
  if (k < 0 || k > 1) return;
  for (let i = 0; i < n && i < c.town.sparks.length; i++) {
    const s = c.town.sparks[i], a = i * 2.39996, r = spread * (0.3 + 0.7 * ((i * 37) % 10) / 10) * (0.4 + k);
    s.visible = true; (s.material as THREE.SpriteMaterial).color.set(col);
    s.position.set(centre[0] + Math.cos(a + k * 3) * r, centre[1] + k * rise * (0.5 + ((i * 13) % 7) / 10), centre[2] + Math.sin(a + k * 3) * r);
    const sz = 0.9 * Math.sin(Math.PI * k) * (0.6 + ((i * 7) % 5) / 8) * (1 + 0.3 * Math.sin(c.f * 0.9 + i));
    s.scale.set(sz, sz, 1); (s.material as THREE.SpriteMaterial).rotation = c.f * 0.1 + i;
  }
};
const coinArc = (c: Ctx, from: V3, to: V3, f0: number, f1: number, h = 4) => {
  const k = (c.f - f0) / (f1 - f0), coin = c.town.coin;
  if (k < 0 || k > 1.0) return false;
  coin.position.set(L(from[0], to[0], k), L(from[1], to[1], k) + h * 4 * k * (1 - k), L(from[2], to[2], k));
  coin.rotation.set(c.f * 0.7, 0, c.f * 0.3);
  return true;
};
const splashAt = (c: Ctx, p: V3, f0: number) => {
  const k = (c.f - f0) / 14;
  if (k < 0 || k > 1) return;
  const g = c.town.splash; g.visible = true;
  g.children.forEach((d, i) => { const a = (i / 10) * Math.PI * 2; d.position.set(p[0] + Math.cos(a) * k * 1.6, p[1] + 2.4 * k * (1 - k) * 2 * (0.7 + (i % 3) * 0.2), p[2] + Math.sin(a) * k * 1.6); d.scale.setScalar(1 - k * 0.6); });
};
const fireworks = (c: Ctx, f0: number, centre: V3 = [0, 0, -10]) => {
  const fw = c.town.fireworks;
  for (let b = 0; b < 5; b++) {
    const start = f0 + b * 14, k = (c.f - start) / 36, cyc = Math.floor(Math.max(0, c.f - start) / 70);
    const kk = ((c.f - start) % 70) / 36;
    const kc = k < 0 ? -1 : kk;
    const cx = centre[0] + [-26, 18, -6, 30, -36][b] + cyc * 7 * (b % 2 ? 1 : -1), cy = 46 + [0, 10, 18, 4, 12][b], cz = centre[2] + [-30, -40, -55, -20, -35][b];
    for (let i = 0; i < 22; i++) {
      const s = fw[b * 22 + i];
      if (kc < 0 || kc > 1) { s.visible = false; continue; }
      const th = (i / 22) * Math.PI * 2, ph = ((i * 7) % 11) / 11 * Math.PI - Math.PI / 2, r = 16 * Math.sqrt(kc);
      s.visible = true;
      s.position.set(cx + Math.cos(th) * Math.cos(ph) * r, cy + Math.sin(ph) * r - 6 * kc * kc, cz + Math.sin(th) * Math.cos(ph) * r);
      const sz = 3.2 * (1 - kc) + 0.6; s.scale.set(sz, sz, 1);
      (s.material as THREE.SpriteMaterial).opacity = 1 - kc * kc;
    }
  }
};

// street places
const X = STREET_X;
const JOE_DOOR: V3 = [182.6, 0.8, -6.3];
const JOE_WIN: V3 = [182.2, 3.6, -11.2];
const ROCK: V3 = [188.0, 0.8, -13.2];
const LAWN: V3 = [212.6, 0, -29];
// kitchen places (world)
const K = KITCHEN;
const KT: V3 = [K[0] - 2, 3.95, K[2] + 1]; // table top centre
const KSTOVE: V3 = [K[0] + 3.5, 0, K[2] - 6.6];

// ---------------- the shots ----------------
const ME_HOOK: V3 = [-1.4, 0, 14.6];
const night18: V3 = [-5.6, 0, 9.6]; // where I stand at my birthday, facing the fountain

export const SHOTS: Shot[] = [
  // 1 "In this town, when you turn eighteen," hook: me big, flipping a coin, the fountain plaque behind
  { a: 0, b: 52, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    put(cast.me, ME_HOOK, 0.12, { ...idle(t), ra: [-1.1 - 0.15 * Math.sin(t * 6), 0, -0.1] }, faceAt(f, [[0, "smug"], [30, "grin"]]));
    const h = handPos(cast.me), b = Math.abs(Math.sin(t * 5.2));
    town.coin.position.set(h[0], h[1] + 0.3 + 1.6 * b, h[2] + 0.25); town.coin.rotation.set(f * 0.55, 0, 0.2);
    walkers(c, 12);
    put(cast.teen, [3.6, 0, 9.4], Math.PI, idle(t, 1), "smile");
    return glide(ss(f, 0, 52), [-0.6, 6.0, 26.2], [-0.9, 5.9, 24.0], [-1.2, 5.0, 12], [-1.3, 5.1, 11], 46, 44, 0.02);
  } },
  // 2 "you throw one coin into the fountain, and you get one wish."
  { a: 52, b: 135, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    const tp: V3 = [2.4, 0, 10.6];
    const u = clamp01((f - 56) / 22);
    put(cast.teen, tp, Math.PI - 0.2, f < 56 ? idle(t) : f < 100 ? throwPose(u) : cheer(t), faceAt(f, [[52, "determined"], [100, "joy"]]));
    const from = handPos(cast.teen);
    if (!coinArc(c, f < 66 ? from : [2.2, 5.4, 9.4], [0.8, 1.6, 4.2], 66, 86, 3.2) && f < 66) { town.coin.position.set(...from); }
    splashAt(c, [0.8, 1.6, 4.2], 86);
    sparkBurst(c, [0, 1.6, 0], 100, 35, 26, 4, 12);
    walkers(c, 12);
    put(cast.me, [-6.5, 0, 15], 2.6, idle(t, 2), "smile");
    return glide(ss(f, 52, 135), [7.2, 6.6, 21.5], [5.8, 9.4, 17.2], [1.2, 3.2, 5.8], [0.4, 4.6, 1.5], 52, 54, -0.02);
  } },
  // 3 "And it always comes true." drone over the square
  { a: 135, b: 176, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    walkers(c, 16);
    put(cast.teen, [2.4, 0, 10.6], Math.PI, cheer(t), "joy");
    sparkBurst(c, [0, 1.6, 0], 120, 60, 26, 5, 16);
    const a = L(0.35, 0.05, ss(f, 135, 176));
    return { pos: orbit(F0, 44, 30, a), look: [0, 2, -4], fov: 55 };
  } },
  // 4 "My sister wished for a million dollars."
  { a: 176, b: 231, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    const sp: V3 = [-3.2, 0, 12.4];
    const k = clamp01((f - 186) / 16);
    put(cast.sis, sp, 0.1, f < 186 ? idle(t) : f < 202 ? { ...idle(t), ra: [0, 0, -0.2 - 2.6 * Math.sin(Math.PI * k)] } : cheer(t), faceAt(f, [[176, "smile"], [200, "wow"]]));
    const h = handPos(cast.sis);
    if (f < 190) town.coin.position.set(h[0], h[1] + 0.3, h[2] + 0.3);
    else coinArc(c, [-3.6, 6, 12], [-1.0, 1.6, 4.5], 190, 206, 3);
    splashAt(c, [-1.0, 1.6, 4.5], 206);
    sparkBurst(c, [-3.2, 3, 12.4], 205, 26, 20, 2.5, 6, "#ffe066");
    walkers(c, 12);
    return glide(ss(f, 176, 231), [-2.2, 6.2, 22.8], [-2.6, 5.6, 20.2], [-3.2, 4.2, 12.4], [-3.2, 4.3, 12.2], 44, 42);
  } },
  // 5 "The next morning, a truck dumped a mountain of coins on our lawn."
  { a: 231, b: 308, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    const tr = town.truck; tr.visible = true; tr.position.set(X - 0.5, 0, LAWN[2]); tr.rotation.y = -Math.PI / 2;
    const tilt = ss(f, 248, 268) * 0.85; town.truckBed.rotation.x = -tilt;
    const grow = clamp01((f - 258) / 34);
    town.coins.count = Math.floor(900 * grow ** 0.8);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < town.coins.count; i++) { const p = town.coinPos[i]; e.set(Math.sin(i * 3.1) * 0.5, i, Math.cos(i * 1.7) * 0.5); q.setFromEuler(e); m4.compose(new THREE.Vector3(p[0] - OUR.lawn[0] + LAWN[0], p[1], p[2] - OUR.lawn[2] + LAWN[2]), q, new THREE.Vector3(1, 1, 1)); town.coins.setMatrixAt(i, m4); }
    town.coins.instanceMatrix.needsUpdate = true;
    // me on the sidewalk, sister pops up on top of the pile
    put(cast.me, [X + 8.4, 0.4, LAWN[2] + 10.5], -2.4, f < 262 ? idle(t) : shrug(t), faceAt(f, [[231, "closed"], [258, "shock"]]));
    if (f > 286) put(cast.sis, [LAWN[0] + 0.5, 4.6 * ss(f, 286, 296), LAWN[2]], -Math.PI / 2, cheer(t), "joy");
    return glide(ss(f, 231, 308), [X - 9, 9.5, LAWN[2] + 22], [X - 7.5, 8.2, LAWN[2] + 17], [X + 7.5, 3.0, LAWN[2] - 1], [X + 9.5, 3.6, LAWN[2]], 56, 52);
  } },
  // 6 "Mr. Patel wished to be taller."
  { a: 308, b: 356, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    const g = ss(f, 341, 354), s = L(0.74, 2.3, g);
    put(cast.patel, [3.2, 0, 12.2], -0.1, f < 341 ? idle(t) : { ...idle(t), la: [0, 0, 0.6 * g], ra: [0, 0, -0.6 * g] }, faceAt(f, [[308, "determined"], [342, "shock"]]));
    cast.patel.root.scale.set(s, s, s);
    sparkBurst(c, [3.2, 3, 12.2], 340, 22, 20, 3, 10);
    walkers(c, 10);
    const up = ss(f, 341, 354);
    return { pos: [L(1.6, 0.4, up), L(3.8, 6.8, up), L(21.0, 30.5, up)], look: [3.0, L(2.8, 7.8, up), 12.2], fov: 46 };
  } },
  // 7 "Now he waters his roof."
  { a: 356, b: 395, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    const pp: V3 = [X + 19, 0, PATEL.pos[2] + 11.5];
    put(cast.patel, pp, Math.PI, water(t), "smile"); cast.patel.root.scale.setScalar(2.3);
    const h = handPos(cast.patel);
    town.can.visible = true; town.can.position.set(...h); town.can.scale.setScalar(2.1); town.can.rotation.set(0.5, Math.PI, 0);
    // water drops from the spout onto the roof
    for (let i = 0; i < 14; i++) {
      const s = town.sparks[i], k = ((f * 0.06 + i / 14) % 1);
      s.visible = true; (s.material as THREE.SpriteMaterial).color.set("#8fd8ff");
      s.position.set(h[0] + Math.sin(i * 3) * 0.6, h[1] + 1.0 - k * k * 4.2, h[2] - 2.4 - k * 2.4);
      s.scale.set(0.45, 0.6, 1);
    }
    put(cast.extras[3], [X + 9, 0.4, PATEL.pos[2] + 16], Math.PI / 2 + 0.4, idle(t), "shock");
    return glide(ss(f, 356, 395), [X - 6, 8.0, PATEL.pos[2] + 34], [X - 4.5, 8.6, PATEL.pos[2] + 31], [X + 16, 8.0, PATEL.pos[2] + 8], [X + 16, 8.4, PATEL.pos[2] + 8], 56, 54);
  } },
  // 8 "Everybody wishes for" a queue at the fountain
  { a: 395, b: 422, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    for (let i = 0; i < 9; i++) { const e = cast.extras[i]; const p: V3 = [1.5 + (i % 2) * 0.6, 0, 10.5 + i * 2.6]; put(e, p, Math.PI + 0.1 * Math.sin(i), idle(t, i), i % 2 ? "wow" : "grin"); }
    walkers(c, 16, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    return glide(ss(f, 395, 422), [12, 7.5, 30], [10, 7.0, 26], [1.6, 3, 14], [1.4, 3, 12], 54, 52);
  } },
  // 9 "money,"
  { a: 422, b: 431, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    put(cast.banker, [-2, 0, 11], 0.25, holdOut(t, 1.1), "joy");
    const h = handPos(cast.banker); town.moneybag.visible = true; town.moneybag.position.set(h[0] - 0.9, h[1] + 0.4, h[2] + 0.5); town.moneybag.scale.setScalar(1.4);
    sparkBurst(c, [-2, 4, 11], 420, 14, 16, 2.4, 3, "#ffe066");
    return glide(ss(f, 422, 431), [0.2, 5.0, 18.6], [0.0, 5.0, 17.6], [-2, 4.2, 11], [-2, 4.3, 11], 40);
  } },
  // 10 "muscles,"
  { a: 431, b: 446, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    put(cast.gym, [2.6, 0, 11.5], -0.25, flex(t), "smug");
    const g = 1 + 0.9 * ss(f, 432, 440); cast.gym.la.scale.set(g, 1, g); cast.gym.ra.scale.set(g, 1, g);
    return glide(ss(f, 431, 446), [0.8, 5.4, 19.8], [1.0, 5.6, 18.4], [2.6, 4.4, 11.5], [2.6, 4.5, 11.5], 44);
  } },
  // 11 "or a faster car." red sports car zooms round the ring road
  { a: 446, b: 481, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    const sc = town.sports; sc.visible = true;
    const a = L(-0.9, 1.25, ss(f, 448, 476)), r = 40;
    sc.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); sc.rotation.y = a + Math.PI / 2;
    put(cast.extras[9], [Math.sin(a - 0.04) * r, 1.8, Math.cos(a - 0.04) * r], a + Math.PI / 2, { ...idle(t), la: [0, 0, 2.6], ra: [-0.6, 0, -0.2], ll: [-1.4, 0, 0], rl: [-1.4, 0, 0] }, "joy");
    cast.extras[9].root.scale.setScalar(0.85);
    walkers(c, 8);
    return { pos: [0, 4.6, 23], look: [sc.position.x * 0.5, 2.4, 40], fov: 60 };
  } },
  // 12 "Everybody except me."
  { a: 481, b: 519, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    put(cast.me, [-3.4, 0, 13.6], 0.05, f < 498 ? idle(t) : shrug(t), faceAt(f, [[481, "smile"], [496, "smug"]]));
    for (let i = 0; i < 8; i++) { const a = -1.3 + i * 0.36; const p: V3 = [Math.sin(a) * 9.6, 0, Math.cos(a) * 9.6 - 1]; put(cast.extras[i], p, yawTo(p, [0, 0, 0]), cheer(t, i), "joy"); }
    return glide(ss(f, 481, 519), [-2.4, 5.8, 22.5], [-3.0, 5.2, 18.6], [-3.4, 4.0, 12], [-3.4, 4.4, 13], 46, 42);
  } },
  // 13 "Because of my grandpa, Joe." Grandpa rocking on his porch
  { a: 519, b: 565, mood: "day", stage: (c) => {
    const { cast, f, t } = c;
    put(cast.joe, [ROCK[0] + 0.3, ROCK[1] + 0.4, ROCK[2]], Math.PI / 2, f < 546 ? sit(t, 0.08) : { ...sit(t, 0.08), la: [0, 0, 2.5 + 0.3 * Math.sin(t * 12)] }, faceAt(f, [[519, "smile"], [546, "grin"]]));
    return glide(ss(f, 519, 565), [X - 1, 8.4, ROCK[2] + 9], [X - 3.5, 7.8, ROCK[2] + 6.5], [ROCK[0], 4.2, ROCK[2]], [ROCK[0], 4.4, ROCK[2]], 44, 40);
  } },
  // 14 "Grandpa Joe taught me to ride a bike," golden memory
  { a: 565, b: 617, mood: "golden", stage: (c) => {
    const { cast, town, f, t } = c;
    const z = L(-44, -12, ss(f, 565, 617)), wob = 0.12 * Math.sin(t * 5);
    const bp: V3 = [X - 3.2, 0, z];
    town.bike.visible = true; town.bike.position.set(...bp); town.bike.rotation.set(0, wob * 0.5, wob); town.bike.scale.setScalar(0.72);
    town.bikeWheels.forEach((w) => (w.rotation.x = -f * 0.3));
    put(cast.kid, [bp[0], 0.95, z - 0.4], wob * 0.5, pedal(t, 1), faceAt(f, [[565, "nervous"], [598, "joy"]]));
    cast.kid.root.rotation.z = wob;
    put(cast.joe, [bp[0] + 1.6, 0, z - 3.2], 0.15, { ...run(t * 0.7), ra: [-1.3, 0, 0.35] }, "grin");
    return { pos: [bp[0] - 9.5, 4.2, z + 5.5], look: [bp[0], 2.4, z - 0.4], fov: 46 };
  } },
  // 15 "made me dinosaur pancakes every Sunday," kitchen: insert then wide
  { a: 617, b: 677, mood: "indoorGold", stage: (c) => {
    const { cast, town, f, t } = c;
    town.plate.visible = true; town.plate.position.set(KT[0], KT[1], KT[2]); town.plate.scale.setScalar(1);
    put(cast.kid, [KT[0], 0.6, KT[2] + 4.4], Math.PI, { ...sit(t), la: [-1.6, 0, 0.1], ra: [-1.6, 0, -0.1] }, faceAt(f, [[617, "wow"], [652, "joy"]]));
    put(cast.joe, [KSTOVE[0] - 2, 0, KSTOVE[2] + 3.2], -0.7, { ...wave(t), la: [-1.3, 0, 0.2] }, "grin");
    if (f < 646) { const k = ss(f, 617, 646); return { pos: [KT[0] + 0.4, L(11.5, 10.4, k), KT[2] + L(6.2, 5.4, k)], look: [KT[0], KT[1] + 0.6, KT[2] + 1.2], fov: 42 }; }
    return glide(ss(f, 646, 677), [K[0] + 3, 7.6, K[2] + 16], [K[0] + 1.5, 7.2, K[2] + 14], [K[0] - 1, 3.6, K[2]], [K[0] - 1, 3.8, K[2] - 1], 52, 50);
  } },
  // 16 "and once lent me twenty dollars I never paid back."
  { a: 677, b: 747, mood: "indoorGold", stage: (c) => {
    const { cast, town, f, t } = c;
    const kp: V3 = [K[0] + 0.4, 0, K[2] + 7.6], jp: V3 = [K[0] + 4.6, 0, K[2] + 5.6];
    put(cast.joe, jp, yawTo(jp, kp), f < 714 ? holdOut(t, 1.3) : idle(t), faceAt(f, [[677, "smile"], [714, "grin"]]));
    put(cast.kid, kp, yawTo(kp, jp), f < 700 ? idle(t) : f < 722 ? holdOut(t, 1.2) : { ...idle(t), ra: [0.3, 0, 0.1], la: [-0.4, 0, 0.2] }, faceAt(f, [[677, "wow"], [718, "joy"], [726, "smug"]]));
    const hj = handPos(cast.joe), hk = handPos(cast.kid);
    const k = ss(f, 700, 712), bp = LV(hj, hk, k);
    if (f < 732) { town.bill.position.set(bp[0], bp[1] + 0.25, bp[2]); town.bill.rotation.set(0, yawTo(jp, kp) + Math.PI / 2, 0.3); }
    return glide(ss(f, 677, 747), [K[0] + 1.6, 6.4, K[2] + 23], [K[0] + 2.0, 6.0, K[2] + 21], [K[0] + 2.4, 3.6, K[2] + 6.6], [K[0] + 2.4, 3.5, K[2] + 6.6], 46, 42);
  } },
  // 17 "But last year, he started forgetting things." gloomy porch
  { a: 747, b: 805, mood: "gloomy", stage: (c) => {
    const { cast, f, t } = c;
    put(cast.joe, [ROCK[0] + 0.3, ROCK[1] + 0.4, ROCK[2]], Math.PI / 2, { ...sit(t, 0.03), head: [0.1, 0.3 * Math.sin(t * 0.8), 0] }, faceAt(f, [[747, "blank"], [790, "confused"]]));
    return glide(ss(f, 747, 805), [X - 4, 5.4, ROCK[2] + 4.5], [X - 6.5, 5.0, ROCK[2] + 2.6], [ROCK[0], 4.2, ROCK[2]], [ROCK[0], 4.3, ROCK[2]], 40, 36);
  } },
  // 18 "His keys." kitchen, patting pockets
  { a: 805, b: 822, mood: "indoorSad", stage: (c) => {
    const { cast, f, t } = c;
    put(cast.joe, [K[0] + 4, 0, K[2] - 3], -0.2 + 0.5 * Math.sin(t * 4), { ...idle(t), la: [0.4, 0, 0.5 + 0.2 * Math.sin(t * 14)], ra: [0.4, 0, -0.5 - 0.2 * Math.sin(t * 14)] }, "confused");
    return glide(ss(f, 805, 822), [K[0] + 2.4, 6.0, K[2] + 7], [K[0] + 2.8, 5.8, K[2] + 6.2], [K[0] + 4, 4.2, K[2] - 3], [K[0] + 4, 4.3, K[2] - 3], 44);
  } },
  // 19 "My name." I wave, he squints
  { a: 822, b: 841, mood: "indoorSad", stage: (c) => {
    const { cast, f, t } = c;
    const mp: V3 = [K[0] - 0.8, 0, K[2] + 8.5], jp: V3 = [K[0] + 4.2, 0, K[2] + 3];
    put(cast.me, mp, yawTo(mp, jp), wave(t), "grin");
    put(cast.joe, jp, yawTo(jp, mp), idle(t), "confused");
    return glide(ss(f, 822, 841), [K[0] + 3.2, 6.6, K[2] + 19], [K[0] + 3.0, 6.4, K[2] + 17.8], [K[0] + 1.8, 4.0, K[2] + 4.5], [K[0] + 1.8, 4.1, K[2] + 4.4], 44);
  } },
  // 20 "Then, me." close on his blank face
  { a: 841, b: 863, mood: "indoorSad", stage: (c) => {
    const { cast, f, t } = c;
    const jp: V3 = [K[0] + 2.4, 0, K[2] - 1];
    put(cast.joe, jp, -0.9, idle(t), "blank");
    return glide(ss(f, 841, 863), [K[0] - 0.8, 4.9, K[2] + 2.2], [K[0] - 0.4, 4.85, K[2] + 1.6], [jp[0], 4.6, jp[2]], [jp[0], 4.6, jp[2]], 38, 34);
  } },
  // 21 "Now when I knock on his door, he just smiles and asks,"
  { a: 863, b: 943, mood: "gloomy", stage: (c) => {
    const { cast, town, f, t } = c;
    const walkK = ss(f, 863, 880);
    const mp: V3 = [L(JOE_DOOR[0] + 7, JOE_DOOR[0] + 3.0, walkK), JOE_DOOR[1], JOE_DOOR[2] + 0.8];
    put(cast.me, mp, -Math.PI / 2, f < 880 ? walk(t) : f < 897 ? knock(t) : idle(t), faceAt(f, [[863, "smile"], [897, "nervous"]]));
    const open = ss(f, 897, 910); town.door.rotation.y = -open * 1.6;
    if (f > 900) put(cast.joe, [JOE_DOOR[0] + 0.6, JOE_DOOR[1], JOE_DOOR[2] - 0.2], Math.PI / 2, idle(t), faceAt(f, [[900, "smile"], [915, "grin"]]));
    return glide(ss(f, 863, 943), [JOE_DOOR[0] + 13, 6.2, JOE_DOOR[2] + 7], [JOE_DOOR[0] + 9.5, 5.6, JOE_DOOR[2] + 5], [JOE_DOOR[0] + 2, 3.8, JOE_DOOR[2]], [JOE_DOOR[0] + 1.4, 4.0, JOE_DOOR[2]], 48, 44);
  } },
  // 22 "Who are you, kid?" over my shoulder onto him
  { a: 943, b: 984, mood: "gloomy", stage: (c) => {
    const { cast, town, f, t } = c;
    town.door.rotation.y = -1.6;
    put(cast.me, [JOE_DOOR[0] + 3.0, JOE_DOOR[1], JOE_DOOR[2] + 1.6], -Math.PI / 2, idle(t), "sad");
    put(cast.joe, [JOE_DOOR[0] + 0.6, JOE_DOOR[1], JOE_DOOR[2] - 0.2], Math.PI / 2, { ...idle(t), head: [0, 0, 0.2] }, faceAt(f, [[943, "smile"], [958, "confused"]]));
    return glide(ss(f, 943, 984), [JOE_DOOR[0] + 5.0, 5.6, JOE_DOOR[2] - 2.4], [JOE_DOOR[0] + 4.3, 5.5, JOE_DOOR[2] - 2.0], [JOE_DOOR[0] + 0.6, 5.0, JOE_DOOR[2] - 0.2], [JOE_DOOR[0] + 0.6, 5.0, JOE_DOOR[2] - 0.2], 38, 34);
  } },
  // 23 "So I tried everything." I turn to camera, determined
  { a: 984, b: 1026, mood: "gloomy", stage: (c) => {
    const { cast, town, f, t } = c;
    town.door.rotation.y = -1.6 * (1 - ss(f, 984, 996));
    const mp: V3 = [JOE_DOOR[0] + 4.2, JOE_DOOR[1], JOE_DOOR[2] + 0.8];
    put(cast.me, mp, L(-Math.PI / 2, 0.9, ss(f, 984, 996)), f < 1000 ? idle(t) : { ...idle(t), ra: [-0.5, 0, -2.2 - 0.15 * Math.sin(t * 10)] }, faceAt(f, [[984, "sad"], [998, "determined"]]));
    return glide(ss(f, 984, 1026), [JOE_DOOR[0] + 9.6, 5.6, JOE_DOOR[2] + 7.6], [JOE_DOOR[0] + 8.4, 5.4, JOE_DOOR[2] + 6.2], [mp[0], 4.4, mp[2]], [mp[0], 4.5, mp[2]], 40, 36);
  } },
  // 24 "I showed him our old photos. Nothing."
  { a: 1026, b: 1095, mood: "indoorSad", stage: (c) => {
    const { cast, town, f, t } = c;
    const jp: V3 = [KT[0], 0.6, KT[2] - 4.6], mp: V3 = [KT[0] + 3.2, 0, KT[2] - 3.8];
    put(cast.joe, jp, 0, sit(t), faceAt(f, [[1026, "smile"], [1060, "confused"], [1074, "blank"]]));
    put(cast.me, mp, yawTo(mp, jp), holdOut(t, 1.35), faceAt(f, [[1026, "grin"], [1074, "sad"]]));
    const h = handPos(cast.me); town.photo.visible = true; town.photo.position.set(h[0] - 0.6, h[1] + 0.9, h[2] + 0.1); town.photo.rotation.set(-0.2, yawTo(mp, jp) + Math.PI, 0);
    if (f < 1074) return glide(ss(f, 1026, 1074), [KT[0] + 1.6, 8.8, KT[2] + 7.0], [KT[0] + 1.6, 8.4, KT[2] + 6.0], [KT[0] + 1.6, 4.4, KT[2] - 4], [KT[0] + 1.6, 4.5, KT[2] - 4], 42, 40);
    return glide(ss(f, 1074, 1095), [KT[0] + 0.3, 5.0, KT[2] - 0.4], [KT[0] + 0.3, 5.0, KT[2] - 1.0], [jp[0], 4.9, jp[2]], [jp[0], 4.9, jp[2]], 36, 34);
  } },
  // 25 "I made him dinosaur pancakes. He said they looked like potatoes."
  { a: 1095, b: 1189, mood: "indoor", stage: (c) => {
    const { cast, town, f, t } = c;
    const jp: V3 = [KT[0], 0.6, KT[2] - 4.6], mp: V3 = [KT[0] + 5.6, 0, KT[2] - 0.6];
    put(cast.joe, jp, 0, f < 1150 ? sit(t) : { ...sit(t), ra: [-1.1, 0, 0.1] }, faceAt(f, [[1095, "smile"], [1150, "confused"]]));
    put(cast.me, mp, yawTo(mp, jp), f < 1124 ? holdOut(t, 1.3) : idle(t), faceAt(f, [[1095, "grin"], [1160, "nervous"]]));
    const slide = ss(f, 1100, 1124);
    town.plate.visible = true; town.plate.position.set(L(KT[0] + 3.6, KT[0] + 0.4, slide), KT[1] + 0.02, L(KT[2] - 0.8, KT[2] - 1.8, slide)); town.plate.scale.setScalar(0.9);
    if (f < 1140) return glide(ss(f, 1095, 1140), [KT[0] + 4.5, 8.6, KT[2] + 4.2], [KT[0] + 2.4, 8.2, KT[2] + 2.0], [KT[0] + 0.6, KT[1], KT[2] - 1.6], [KT[0], KT[1], KT[2] - 1.8], 42, 36);
    return glide(ss(f, 1140, 1189), [KT[0] + 0.6, 5.3, KT[2] + 1.2], [KT[0] + 0.5, 5.2, KT[2] + 0.4], [jp[0], 4.8, jp[2]], [jp[0], 4.85, jp[2]], 40, 36);
  } },
  // 26 "I rode my old blue bike past his window, ten times. He waved at me like a stranger."
  { a: 1189, b: 1310, mood: "day", stage: (c) => {
    const { cast, town, f, t } = c;
    // passes back and forth along the street (x = 196), each ~19 frames
    const pass = Math.floor((f - 1189) / 19), k = ((f - 1189) % 19) / 19, dir = pass % 2 ? -1 : 1;
    const z = JOE_WIN[2] + dir * L(-24, 24, k);
    const bp: V3 = [X - 4.6, 0, z];
    town.bike.visible = true; town.bike.scale.setScalar(1); town.bike.position.set(...bp); town.bike.rotation.set(0, dir > 0 ? 0 : Math.PI, 0);
    town.bikeWheels.forEach((w) => (w.rotation.x = -f * 0.5));
    put(cast.me, [bp[0], 1.05, z - 0.5 * dir], dir > 0 ? 0 : Math.PI, { ...pedal(t, 1.6), la: [-1.2, 0, 0.05], ra: f % 38 < 19 ? [0, 0, -2.6 - 0.3 * Math.sin(t * 14)] : [-1.2, 0, -0.05] }, "grin");
    const wv = f > 1262;
    put(cast.joe, [JOE_WIN[0] + 2.6, 0.8, JOE_WIN[2] + 3.2], Math.PI / 2 + 0.1, wv ? wave(t) : idle(t), faceAt(f, [[1189, "blank"], [1262, "smile"]]));
    return glide(ss(f, 1189, 1310), [X + 9, 5.4, JOE_WIN[2] + 6], [X + 8, 5.2, JOE_WIN[2] + 5], [JOE_WIN[0] + 3, 3.4, JOE_WIN[2] + 3], [JOE_WIN[0] + 3, 3.5, JOE_WIN[2] + 3], 54, 50);
  } },
  // 27 "Then, it was my birthday." dusk, lights coming on
  { a: 1310, b: 1349, mood: "dusk", stage: (c) => {
    const { cast, f, t } = c;
    const mp: V3 = [night18[0], 0, night18[2] + 3];
    put(cast.me, mp, 0.15, f < 1326 ? walk(t, 0.6) : cheer(t), faceAt(f, [[1310, "smile"], [1326, "joy"]]), 0);
    gathering(c, 6, "idle");
    return glide(ss(f, 1310, 1349), [mp[0] + 1.2, 5.0, mp[2] + 8.5], [mp[0] + 0.6, 6.0, mp[2] + 10.5], [mp[0], 4.4, mp[2]], [mp[0], 5.4, mp[2] - 3], 44, 50);
  } },
  // 28 "The whole town came to the fountain to see what I would wish for." night drone
  { a: 1349, b: 1428, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    gathering(c, 18, "watch");
    put(cast.me, night18, Math.PI, idle(t), "nervous");
    put(cast.sis, [night18[0] - 2.4, 0, night18[2] + 1.2], Math.PI - 0.3, idle(t, 2), "grin");
    put(cast.patel, [6, 0, -24], 0.2, idle(t, 3), "smile"); cast.patel.root.scale.setScalar(2.3);
    const a = L(0.85, 0.2, ss(f, 1349, 1428));
    return { pos: orbit(F0, L(42, 34, ss(f, 1349, 1428)), L(30, 22, ss(f, 1349, 1428)), a), look: [0, 2, 3], fov: 52 };
  } },
  // 29 "My sister whispered,"
  { a: 1428, b: 1463, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    const mp = night18, sp: V3 = [night18[0] - 1.6, 0, night18[2] + 0.4];
    put(cast.me, mp, -0.35 + Math.PI, idle(t), "nervous");
    put(cast.sis, sp, yawTo(sp, mp) + 0.4, whisperPose(t), "whisper");
    gathering(c, 18, "watch");
    return glide(ss(f, 1428, 1463), [mp[0] - 1.6, 5.2, mp[2] - 7.6], [mp[0] - 1.4, 5.1, mp[2] - 6.8], [mp[0] - 0.8, 4.2, mp[2]], [mp[0] - 0.8, 4.3, mp[2]], 48, 46);
  } },
  // 30 "Wish for a Lamborghini!"
  { a: 1463, b: 1504, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    const sp: V3 = [night18[0] - 1.6, 0, night18[2] + 0.4];
    put(cast.sis, sp, Math.PI - 0.15, { ...idle(t), la: [0, 0, 2.5 + 0.2 * Math.sin(t * 12)], ra: [0, 0, -2.5 - 0.2 * Math.sin(t * 12)] }, "wow");
    sparkBurst(c, [sp[0], 4.8, sp[2]], 1463, 40, 14, 1.6, 2.5, "#ffd84a");
    gathering(c, 12, "watch");
    return glide(ss(f, 1463, 1504), [sp[0] - 0.4, 5.0, sp[2] - 5.6], [sp[0] - 0.3, 4.9, sp[2] - 4.4], [sp[0], 4.6, sp[2]], [sp[0], 4.7, sp[2]], 40, 36, 0.04);
  } },
  // 31 "I threw my coin, closed my eyes,"
  { a: 1504, b: 1552, mood: "night", stage: (c) => {
    const { cast, town, f, t } = c;
    const mp = night18;
    const u = clamp01((f - 1506) / 18);
    put(cast.me, mp, Math.PI, f < 1506 ? idle(t) : f < 1532 ? throwPose(u) : idle(t), faceAt(f, [[1504, "determined"], [1532, "closed"]]));
    const h = handPos(cast.me);
    if (f < 1516) town.coin.position.set(h[0], h[1] + 0.2, h[2]); else coinArc(c, [mp[0] + 0.6, 6.2, mp[2] - 1.2], [-2.4, 1.6, 4.2], 1516, 1534, 2.6);
    splashAt(c, [-2.4, 1.6, 4.2], 1534);
    sparkBurst(c, [-2.4, 2, 4.2], 1534, 18, 12, 1.2, 4);
    gathering(c, 18, "watch");
    if (f < 1530) return glide(ss(f, 1504, 1530), [mp[0] - 2.6, 6.4, mp[2] + 7.0], [mp[0] - 2.0, 6.8, mp[2] + 6.0], [mp[0] + 1.0, 3.6, mp[2] - 3], [-1.4, 2.0, 3.4], 50, 48);
    return glide(ss(f, 1530, 1552), [mp[0] + 0.4, 5.0, mp[2] - 4.8], [mp[0] + 0.3, 5.0, mp[2] - 4.0], [mp[0], 4.6, mp[2]], [mp[0], 4.65, mp[2]], 40, 36);
  } },
  // 32 "and wished that Grandpa would remember me. Just once." glow, sparkles swirl
  { a: 1552, b: 1633, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    const mp = night18;
    put(cast.me, mp, Math.PI, { ...idle(t), la: [-0.9, 0.5, -0.3], ra: [-0.9, -0.5, 0.3] }, faceAt(f, [[1552, "closed"], [1606, "teary"]]));
    sparkBurst(c, [mp[0], 0.5, mp[2]], 1556, 76, 26, 2.2, 9, "#fff3b0");
    gathering(c, 18, "watch");
    return glide(ss(f, 1552, 1633), [mp[0] + 0.3, 5.2, mp[2] - 5.4], [mp[0] + 0.2, 4.95, mp[2] - 3.4], [mp[0], 4.6, mp[2]], [mp[0], 4.7, mp[2]], 44, 38);
  } },
  // 33 "Every light in town went out." lamps die one by one, then darkness
  { a: 1633, b: 1686, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    gathering(c, 18, f < 1650 ? "watch" : "shock");
    put(cast.me, night18, Math.PI, idle(t), faceAt(f, [[1633, "closed"], [1652, "shock"]]));
    put(cast.sis, [night18[0] - 2.4, 0, night18[2] + 1.2], Math.PI - 0.3, idle(t, 2), faceAt(f, [[1633, "grin"], [1652, "shock"]]));
    return glide(ss(f, 1633, 1686), [12, 14, 34], [10, 15, 30], [-1, 3, 4], [-1, 4, 2], 56, 54);
  } },
  // 34 "Then, a voice behind me said," dark, I turn around; a candle glow behind me
  { a: 1686, b: 1729, mood: "dark", stage: (c) => {
    const { cast, town, f, t } = c;
    const mp = night18;
    put(cast.me, mp, L(Math.PI, Math.PI - 0.9, ss(f, 1700, 1716)), idle(t), faceAt(f, [[1686, "shock"], [1712, "nervous"]]));
    const jp: V3 = [mp[0] + 1.2, 0, mp[2] + 6.5];
    put(cast.joe, jp, Math.PI, holdOut(t, 1.2), "smile");
    const h = handPos(cast.joe); town.cake.visible = true; town.cake.position.set(h[0] + 0.9, h[1] + 0.2, h[2] - 0.2);
    town.candle.intensity = 18 * ss(f, 1696, 1712); town.flame.scale.set(1, 1.6 + 0.2 * Math.sin(f * 1.3), 1);
    return glide(ss(f, 1686, 1729), [mp[0] - 0.6, 5.0, mp[2] - 4.6], [mp[0] - 0.8, 5.0, mp[2] - 5.4], [mp[0] + 0.3, 4.6, mp[2] + 1], [mp[0] + 0.6, 4.4, mp[2] + 2], 42, 46);
  } },
  // 35 "Well, happy birthday, champ." Grandpa with the dino pancake; lights snap back on, fireworks
  { a: 1729, b: 1796, mood: "night", stage: (c) => {
    const { cast, town, f, t } = c;
    const mp: V3 = [night18[0], 0, night18[2]], jp: V3 = [mp[0] + 0.8, 0, mp[2] + 4.2];
    put(cast.me, mp, yawTo(mp, jp), idle(t), faceAt(f, [[1729, "shock"], [1760, "teary"]]));
    put(cast.joe, jp, yawTo(jp, [jp[0] - 2.4, 0, jp[2] - 4]), holdOut(t, 1.2), faceAt(f, [[1729, "smile"], [1744, "grin"]]));
    const h = handPos(cast.joe); town.cake.visible = true; town.cake.position.set(h[0] - 0.6, h[1] + 0.2, h[2] - 0.5);
    town.candle.intensity = 18; town.flame.scale.set(1, 1.6 + 0.2 * Math.sin(f * 1.3), 1);
    gathering(c, 18, f < 1748 ? "shock" : "cheer");
    if (f > 1746) fireworks(c, 1746);
    return glide(ss(f, 1729, 1796), [jp[0] - 3.6, 5.4, jp[2] - 5.0], [jp[0] - 3.0, 5.3, jp[2] - 4.2], [jp[0] - 0.6, 4.4, jp[2] - 0.6], [jp[0] - 0.5, 4.5, jp[2] - 0.5], 46, 40);
  } },
  // 36 "Grandpa remembered everything. My name. The bike. The pancakes." the hug, fireworks
  { a: 1796, b: 1902, mood: "night", stage: (c) => {
    const { cast, town, f, t } = c;
    const mp: V3 = [night18[0], 0, night18[2] + 1.6], jp: V3 = [night18[0] + 0.3, 0, night18[2] + 3.4];
    const yaw = yawTo(mp, jp);
    put(cast.me, mp, yaw, hug(t), "teary");
    put(cast.joe, jp, yaw + Math.PI, hug(t + 1), "joy");
    town.cake.visible = true; town.cake.position.set(night18[0] - 1.6, 1.8, night18[2] - 0.4); town.candle.intensity = 14;
    put(cast.sis, [night18[0] - 3, 0, night18[2] + 0.8], 0.6, cheer(t), "joy");
    gathering(c, 18, "cheer");
    fireworks(c, 1746);
    const a = L(1.15, 1.65, ss(f, 1796, 1902));
    return { pos: orbit([mp[0], 0, (mp[2] + jp[2]) / 2], 7.5, L(6.2, 7.2, ss(f, 1796, 1902)), a), look: [mp[0], 4.2, (mp[2] + jp[2]) / 2], fov: 44 };
  } },
  // 37 "And the twenty dollars." palm up, smug; me sweating
  { a: 1902, b: 1949, mood: "night", stage: (c) => {
    const { cast, f, t } = c;
    const mp: V3 = [night18[0] - 1.2, 0, night18[2] + 1.6], jp: V3 = [night18[0] + 1.4, 0, night18[2] + 3.2];
    put(cast.joe, jp, yawTo(jp, mp) + 0.9, palmUp(t), "smug");
    put(cast.me, mp, yawTo(mp, jp) - 0.9, shrug(t), "nervous");
    gathering(c, 12, "cheer");
    fireworks(c, 1746);
    const k = ss(f, 1906, 1916), cx = (mp[0] + jp[0]) / 2, cz = (mp[2] + jp[2]) / 2;
    return { pos: LV([cx + 0.6, 5.8, cz + 9.0], [cx + 0.4, 5.4, cz + 6.4], k), look: [cx, 4.4, cz], fov: L(46, 42, k), roll: 0.03 * Math.sin(f * 0.4) * k };
  } },
  // 38 "What would you wish for?" crane up, fireworks, the whole town
  { a: 1949, b: 2010, mood: "night", stage: (c) => {
    const { cast, town, f, t } = c;
    const mp: V3 = [night18[0] - 1.2, 0, night18[2] + 1.6], jp: V3 = [night18[0] + 1.4, 0, night18[2] + 3.2];
    put(cast.joe, jp, 0.3, cheer(t, 1), "joy");
    put(cast.me, mp, -0.2, cheer(t), "joy");
    put(cast.sis, [night18[0] - 3, 0, night18[2] + 0.8], 0.2, cheer(t, 2), "joy");
    put(cast.patel, [6, 0, -24], 0.2, cheer(t, 3), "joy"); cast.patel.root.scale.setScalar(2.3);
    town.cake.visible = true; town.cake.position.set(night18[0] - 1.6, 1.8, night18[2] - 0.4); town.candle.intensity = 14;
    gathering(c, 18, "cheer");
    fireworks(c, 1746);
    const k = ss(f, 1949, 2010);
    return { pos: [L(2, 6, k), L(7, 24, k), L(24, 40, k)], look: [0, L(4, 14, k), L(6, -14, k)], fov: 52 };
  } },
];

export const shotAt = (f: number) => { let i = SHOTS.findIndex((s) => f >= s.a && f < s.b); if (i < 0) i = SHOTS.length - 1; return i; };

// lights-out sequence (lamp i turns off at its own frame), lights back at "happy"
export const lampOn = (f: number, order: number) => {
  if (f < 1640) return 1;
  if (f >= 1744) return ss(f, 1744 + (order % 8) * 1.5, 1748 + (order % 8) * 1.5);
  return f < 1640 + (order % 9) * 2.6 ? 1 : 0;
};

// on-screen stickers (screen %), comic labels on the words
export type Sticker = { a: number; b: number; text: string; x: number; y: number; rot: number; col: string; size: number; bg?: string };
export const STICKERS: Sticker[] = [
  { a: 34, b: 60, text: "18", x: 30, y: 22, rot: -10, col: "#ffd84a", size: 170 },
  { a: 207, b: 231, text: "$1,000,000", x: 50, y: 24, rot: -6, col: "#8cff6f", size: 110 },
  { a: 231, b: 266, text: "NEXT MORNING", x: 50, y: 14, rot: 0, col: "#ffffff", size: 80, bg: "#1b1720" },
  { a: 264, b: 300, text: "KA-CHING!", x: 64, y: 30, rot: 8, col: "#ffd84a", size: 110 },
  { a: 344, b: 360, text: "BOING!", x: 70, y: 20, rot: 10, col: "#ff9ec7", size: 110 },
  { a: 536, b: 565, text: "GRANDPA JOE", x: 50, y: 18, rot: -4, col: "#ffffff", size: 84, bg: "#c0392b" },
  { a: 565, b: 600, text: "10 YEARS AGO", x: 50, y: 14, rot: 0, col: "#ffffff", size: 74, bg: "#1b1720" },
  { a: 662, b: 677, text: "EVERY SUNDAY", x: 50, y: 18, rot: -5, col: "#ffd84a", size: 84 },
  { a: 699, b: 747, text: "$20", x: 70, y: 26, rot: 8, col: "#8cff6f", size: 140 },
  { a: 747, b: 790, text: "LAST YEAR", x: 50, y: 14, rot: 0, col: "#ffffff", size: 74, bg: "#1b1720" },
  { a: 806, b: 822, text: "KEYS?", x: 62, y: 22, rot: 8, col: "#ffd84a", size: 100 },
  { a: 826, b: 841, text: "???", x: 66, y: 22, rot: 6, col: "#ffffff", size: 130 },
  { a: 996, b: 1026, text: "MISSION: GRANDPA", x: 50, y: 18, rot: -4, col: "#ffffff", size: 74, bg: "#1fb3a6" },
  { a: 1074, b: 1095, text: "...", x: 62, y: 22, rot: 0, col: "#ffffff", size: 150 },
  { a: 1166, b: 1189, text: "POTATO?", x: 62, y: 20, rot: 8, col: "#ffd84a", size: 110 },
  { a: 1326, b: 1349, text: "HAPPY 18TH!", x: 50, y: 16, rot: -5, col: "#ff9ec7", size: 100 },
  { a: 1468, b: 1504, text: "LAMBO!!", x: 66, y: 22, rot: 10, col: "#ffd84a", size: 110 },
  { a: 1652, b: 1686, text: "!!!", x: 50, y: 20, rot: 0, col: "#ffffff", size: 140 },
  { a: 1912, b: 1949, text: "$20", x: 66, y: 22, rot: 10, col: "#8cff6f", size: 150 },
];
// cheap frame counter for the bike passes (1..10)
export const passCount = (f: number) => (f >= 1189 && f < 1262 ? Math.min(10, 1 + Math.floor((f - 1189) / 7.5)) : 0);
export const TIGHT = { X, KITCHEN: K };
void lerpPose;
