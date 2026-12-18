// "The 38-Minute War": timeline of our Zanzibar short (27 August 1896), shots timed to the voice
// (zanzibar-short/voice/words.json, cue sheet zanzibar-short/voice/cues.md). Same camera grammar as the bridge short:
// slow push-ins on every hold, smootherstep glides of 18-40 f, cuts on big reframes, 7-frame flip kicks on impacts.
export const FPS = 30;
export const TOTAL = 1770;
export const D0 = 2.4; // quay / street level above the harbour water (y = 0)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- places ----------------
export const PALACE = { x0: -16, x1: 16, z0: 38, z1: 52, h: 13 };          // the sultan's palace, facade on z = 38
export const TOWER: V3 = [31, D0, 35.3];                                   // clock tower front face (clock centre y below)
export const CLOCK_Y = D0 + 19.5;
export const CONSULATE: V3 = [-34, D0, 38];                                // German consulate, door at x = -34
export const GATE_Z = 37.95;
export const KHALID_AT: V3 = [0, D0, 34.4];
export const BRITS: V3[] = [[14.4, D0, 33.2], [15.6, D0, 33.6], [16.8, D0, 33.1]];
export const YACHT: V3 = [-6, 0, -22];                                     // HHS Glasgow, bow toward -x
export const SHIPS: { x: number; z: number; len: number }[] = [            // the five British warships, broadside to the town
  { x: -84, z: -104, len: 46 }, { x: -40, z: -98, len: 50 }, { x: 4, z: -104, len: 74 }, { x: 50, z: -99, len: 50 }, { x: 92, z: -106, len: 44 },
];

// ---------------- story state (pure functions of the frame) ----------------
/** palace fire 0..1 (shot 1 is a flash-forward to the bombardment) */
export const burnAt = (id: number, f: number) => (id === 1 ? 0.7 : id === 11 || id === 13 ? 0.35 : clamp01((f - 975) / 70));
/** flag on the palace: 0 up .. 1 down (shot down on "it's over") */
export const flagDownAt = (f: number) => smooth((f - 1243) / 14);
/** royal yacht: 0 afloat .. 1 sunk (masts still out of the water) */
export const sinkAt = (f: number) => (f < 1100 ? 0 : clamp01((f - 1100) / 45) ** 0.8);
/** gate leaves: 0 open .. 1 shut (slammed on "locks the gates") */
export const gateAt = (f: number) => smooth((f - 598) / 14);
/** clock tower time in minutes after midnight */
export const clockAt = (f: number) => {
  if (f < 154) return 9 * 60 + 12;
  if (f < 482) return 12 * 60 + 10;
  if (f < 591) return 16 * 60 + 5 + 1007 * smooth((f - 548) / 40); // time-lapse: 16:05 -> 8:52 next morning
  if (f < 795) return 8 * 60 + 57;
  if (f < 864) return f < 793 ? 8 * 60 + 59 : 9 * 60;
  if (f < 1209) return 9 * 60 + 2 + Math.floor((f - 864) / 60);
  if (f < 1533) return 9 * 60 + 40;
  return 9 * 60 + 2 + 38 * smooth((f - 1533) / 44);
};
/** Khalid's x on the promenade: walks to the gate in shot 3, runs to the consulate door in shot 10 */
export const khalidX = (f: number) => {
  if (f >= 1259) return -12 - 22 * clamp01((f - 1262) / 92);
  if (f >= 305 && f < 351) return -9 + 9 * clamp01((f - 300) / 52);
  return 0;
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 154, light: "day" },      // hook: the bombardment, the ships, Khalid gets the bill
  { id: 2, a: 154, b: 305, light: "day", sunAz: 120 }, // Zanzibar aerial
  { id: 3, a: 305, b: 482, light: "day" },    // Khalid moves in and crowns himself; the British frown
  { id: 4, a: 482, b: 591, light: "day" },    // the note; the clock runs to the morning
  { id: 5, a: 591, b: 795, light: "day" },    // gates, 3000 men, the yacht, five warships
  { id: 6, a: 795, b: 864, light: "day" },    // nine o'clock, nobody moves
  { id: 7, a: 864, b: 957, light: "day" },    // open fire
  { id: 8, a: 957, b: 1028, light: "day" },   // the palace on fire
  { id: 9, a: 1028, b: 1209, light: "day" },  // the yacht fires back and sinks
  { id: 10, a: 1209, b: 1376, light: "day" }, // 9:40, flag down, Khalid runs to the German consulate
  { id: 11, a: 1376, b: 1533, light: "golden" }, // the cost (sober)
  { id: 12, a: 1533, b: 1597, light: "day" }, // thirty-eight minutes on the clock
  { id: 13, a: 1597, b: TOTAL, light: "day" }, // the bill
];
export const XFADE: Record<number, number> = { 11: 10, 12: 8 };
export const FLASH_AT = 154;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- events (frames) ----------------
/** palace hits: [frame, x, y, z] on the facade */
export const HITS: [number, number, number, number][] = [
  [16, -7, D0 + 9, 37.6], [26, 6, D0 + 5, 37.6], [38, -2, D0 + 11.5, 37.6], [47, 11, D0 + 8, 37.6],
  [960, -9, D0 + 6, 37.6], [972, 4, D0 + 10, 37.6], [984, -3, D0 + 3.5, 37.6], [996, 10, D0 + 6.5, 37.6], [1008, -12, D0 + 10, 37.6], [1018, 1, D0 + 7.5, 37.6],
];
/** ship guns firing: [frame, ship index, gun 0..2] */
export const SALVOS: [number, number, number][] = [
  [56, 2, 0], [60, 1, 1], [64, 3, 0], [70, 2, 2], [77, 0, 1], [84, 4, 0], [90, 2, 1], [97, 1, 0],
  [914, 2, 0], [917, 1, 1], [921, 3, 0], [925, 2, 2], [930, 0, 1], [934, 4, 0], [939, 2, 1], [944, 1, 2], [949, 3, 2],
];
export const YACHT_FIRE = 1069, YACHT_HIT = 1100, CROWN_AT = 402, BILL_AT = 1648, HOOK_BILL = 134;

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

const E = D0 + 1.55; // eye height of a standing adult card
const K = KHALID_AT;
const CLK: V3 = [TOWER[0], CLOCK_Y, TOWER[2]];
const clockCU = (f0: number, fov = 20) => (f: number) => zoom([CLK[0] + 1.2, CLK[1] - 1.0, CLK[2] - 15], CLK, fov, pushK(f, f0, 0.003));

// shot 1: palace under fire -> the ships firing -> Khalid and the bill
const S1a = (f: number) => zoom([22, D0 + 5, -6], [-1, D0 + 8, 40], 44, pushK(f, 0, 0.003));
const S1b = (f: number) => dolly([-14, 4.5, -58], [12, 6, -102], pushK(f, 52, 0.0025), { fov: 42, roll: -0.03 });
const S1c = (f: number) => dolly([0.5, E + 0.1, 30.4], [0, E - 0.15, K[2]], pushK(f, 105, 0.0025), { fov: 38 });
const S1d = (f: number) => dolly([0.4, D0 + 1.25, 29.7], [0, D0 + 0.75, K[2]], pushK(f, 130, 0.002), { fov: 42, roll: 0.035 });
// shot 2: aerial of the town, closer on "the old sultan"
const S2a = (f: number) => zoom([64, 46, -46], [2, 8, 42], 44, pushK(f, 150, 0.0018));
const S2b = (f: number) => zoom([30, 21, -6], [0, D0 + 8, 40], 40, pushK(f, 245, 0.0022));
// shot 3: Khalid walks to the gate -> MS (crown) -> the British frown
const S3a = (f: number) => dolly([3, D0 + 2.8, 19], [-3 + 0.05 * (f - 305), D0 + 3, 36], pushK(f, 305, 0.0025), { fov: 42 });
const S3b = (f: number) => dolly([0.35, E + 0.25, 30.0], [0, E + 0.05, K[2]], pushK(f, 351, 0.0022, 0.006, 30), { fov: 38 });
const S3c = (f: number) => dolly([15.6, E + 0.05, 28.6], [15.6, E - 0.1, 33.3], pushK(f, 433, 0.0025), { fov: 42, roll: -0.04 });
// shot 4: the note -> clock time-lapse
const S4a = (f: number) => dolly([15.9, E, 30.4], [15.7, E - 0.25, 33.6], pushK(f, 482, 0.0025), { fov: 38 });
const S4b = clockCU(542, 22);
// shot 5: the gate slams -> 3000 men -> the yacht -> five warships
const S5a = (f: number) => dolly([0.8, D0 + 1.9, 30.4], [0, D0 + 2.1, 36], pushK(f, 591, 0.002, 0.005, 30), { fov: 46 });
const S5b = (f: number) => dolly([7, D0 + 8.5, 18.5], [0, D0 + 1.4, 34], pushK(f, 629, 0.0025), { fov: 46, roll: 0.03 });
const S5c = (f: number) => dolly([10, D0 + 3.2, 27], [-6, 2.5, -22], pushK(f, 699, 0.002), { fov: 40 });
const S5d = (f: number) => dolly([22, 6, 4], [-2, 4, -80], pushK(f, 744, 0.0015), { fov: 50, roll: -0.03 });
// shot 6: the clock strikes nine -> nobody moves
const S6a = clockCU(795, 16);
const S6b = (f: number) => dolly([2.4, E + 0.3, 26.8], [0, E - 0.1, 33], pushK(f, 826, 0.0018), { fov: 42 });
// shot 7: broadside, open fire (punch on "open fire")
const S7a = (f: number) => dolly([-52, 6, -40], [12, 6.5, -104], pushK(f, 864, 0.002, 0.006, 30), { fov: 44, roll: 0.03 });
// shot 8: the palace hit
const S8a = (f: number) => zoom([-20, D0 + 4, 0], [0, D0 + 7, 40], 44, pushK(f, 957, 0.003));
// shot 9: yacht fires back -> sinks -> masts
const S9a = (f: number) => dolly([15, 3.6, 2], [-6, 3.2, -22], pushK(f, 1028, 0.0025), { fov: 40 });
const S9b = (f: number) => dolly([20, 7, 0], [-6, 1.5, -23], pushK(f, 1098, 0.002), { fov: 44, roll: -0.03 });
const S9c = (f: number) => dolly([12, 2.0, -4], [-6, 4.5, -22], pushK(f, 1143, 0.0025), { fov: 42, roll: 0.03 });
// shot 10: 9:40 -> flag shot down -> Khalid runs -> into the consulate
const S10a = clockCU(1209, 18);
const S10b = (f: number) => zoom([14, D0 + 11, 12], [0, D0 + 17.5, 45], 34, pushK(f, 1240, 0.0025));
const S10c = (f: number) => { const x = khalidX(f); return { pos: [x + 2.5, E + 0.2, 27.8] as V3, look: [x - 0.8, E - 0.2, K[2]] as V3, fov: 42 }; };
const S10d = (f: number) => zoom([-25, D0 + 2.6, 22], [-33, D0 + 3, 38], 44, pushK(f, 1327, 0.0025));
// shot 11: the cost, golden, slow
const S11a = (f: number) => zoom([-34, 30, -22], [4, 8, 40], 42, pushK(f, 1370, 0.0014));
const S11b = (f: number) => zoom([24, 7, -48], [2, 6, -104], 40, pushK(f, 1462, 0.0015));
// shot 12: thirty-eight minutes
const S12a = clockCU(1529, 18);
// shot 13: the bill, then crane out over the harbour
const S13a = (f: number) => dolly([0, E + 0.1, 27.9], [0, E - 0.3, 33.5], pushK(f, 1597, 0.002), { fov: 42 });
const S13b = (f: number) => dolly([0.3, D0 + 1.35, 28.6], [0, D0 + 0.95, 33.5], pushK(f, 1645, 0.0018, 0.005, 30), { fov: 44, roll: 0.035 });
const CRANE: [V3, V3, V3] = [[6, 14, 14], [30, 30, -40], [0, 6, 40]];
const S13c = (f: number): Shot => {
  const a = S13b(1700), s = glide((f - 1700) / 70), r = 1 - s, [C, B, L] = CRANE;
  return { pos: [0, 1, 2].map((i) => r * r * a.pos[i] + 2 * s * r * C[i] + s * s * B[i]) as V3,
    look: [0, 1, 2].map((i) => a.look[i] + (L[i] - a.look[i]) * s) as V3, fov: 44, roll: 0.035 * r };
};

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 52, cut: true, s: S1b }, { f: 105, cut: true, s: S1c }, { f: 130, dur: 20, s: S1d }],
  2: [{ f: 150, s: S2a }, { f: 245, dur: 30, s: S2b }],
  3: [{ f: 300, s: S3a }, { f: 351, cut: true, s: S3b }, { f: 433, cut: true, s: S3c }],
  4: [{ f: 482, s: S4a }, { f: 542, cut: true, s: S4b }],
  5: [{ f: 591, s: S5a }, { f: 629, cut: true, s: S5b }, { f: 699, cut: true, s: S5c }, { f: 736, dur: 30, s: S5d }],
  6: [{ f: 795, s: S6a }, { f: 826, cut: true, s: S6b }],
  7: [{ f: 864, s: S7a }],
  8: [{ f: 957, s: S8a }],
  9: [{ f: 1028, s: S9a }, { f: 1098, cut: true, s: S9b }, { f: 1143, cut: true, s: S9c }],
  10: [{ f: 1209, s: S10a }, { f: 1240, cut: true, s: S10b }, { f: 1259, cut: true, s: S10c }, { f: 1327, cut: true, s: S10d }],
  11: [{ f: 1370, s: S11a }, { f: 1462, cut: true, s: S11b }],
  12: [{ f: 1529, s: S12a }],
  13: [{ f: 1597, s: S13a }, { f: 1645, dur: 22, s: S13b }, { f: 1700, cut: true, s: S13c }],
};

// impact kicks (seconds, gain): flip sign every frame, decay over 7 f
const KICKS: [number, number][] = [
  ...HITS.map(([f]) => [f / FPS, f < 154 ? 0.6 : 0.9] as [number, number]),
  [914 / FPS, 0.8], [925 / FPS, 0.5], [934 / FPS, 0.5], [944 / FPS, 0.4],
  [610 / FPS, 0.6], [YACHT_HIT / FPS, 1.4], [1577 / FPS, 0.5], [BILL_AT / FPS, 0.6], [HOOK_BILL / FPS, 0.5], [1250 / FPS, 0.5],
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const eyesAt = (p: V3) => (): V3 => [p[0], E, p[2]];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 105, cInf: 14, focus: eyesAt(K) },
  { f: 130, dur: 20, cInf: 14, focus: () => [K[0], D0 + 0.8, K[2]] },
  { f: 150, cInf: 0 },
  { f: 351, cInf: 13, focus: eyesAt(K) },
  { f: 433, cInf: 11, focus: eyesAt(BRITS[1]) },
  { f: 542, cInf: 0 },
  { f: 591, cInf: 11, focus: eyesAt(K) },
  { f: 629, cInf: 0 },
  { f: 826, cInf: 10, focus: () => [0, E, 32.2] },
  { f: 864, cInf: 0 },
  { f: 1259, cInf: 10 },
  { f: 1327, cInf: 0 },
  { f: 1597, cInf: 12, focus: () => [0, E, 33.5] },
  { f: 1700, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
