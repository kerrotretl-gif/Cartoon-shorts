// Blocky game-style avatars (our own six-block design): legs, torso, arms, rounded head with a drawn face decal.
// Units: 1 stud. Feet at y = 0, top of head at ~5.25. Faces +z.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Face, faceTex, Shirt, shirtTex, pantsTex } from "./tex";

export type V3 = [number, number, number];
export type Look = {
  skin: string; shirt: Shirt; pants: string; shoes?: string; sleeves?: "long" | "short";
  hair?: { kind: "spiky" | "short" | "long" | "bun" | "side" | "pony" | "cap" | "beanie" | "none"; col: string; col2?: string };
  glasses?: boolean; beard?: string; mustache?: string; lash?: boolean; old?: boolean; scale?: number; party?: string;
};
export type Pose = {
  la?: V3; ra?: V3; ll?: V3; rl?: V3; head?: V3; body?: V3; bob?: number;
};

const mat = (c: string, rough = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
const mats = new Map<string, THREE.MeshStandardMaterial>();
const M = (c: string, rough = 0.55) => { const k = c + rough; let m = mats.get(k); if (!m) { m = mat(c, rough); mats.set(k, m); } return m; };
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[]) => {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.castShadow = true; me.receiveShadow = true; return me;
};
const HEAD_GEO = new RoundedBoxGeometry(1.25, 1.18, 1.18, 4, 0.32);

export class Avatar {
  root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  la = new THREE.Group(); ra = new THREE.Group(); ll = new THREE.Group(); rl = new THREE.Group();
  face: THREE.Mesh;
  faceMat: THREE.MeshStandardMaterial;
  look: Look;
  extra = new THREE.Group(); // per-shot props held / attached to the body
  partyHat = new THREE.Group();
  constructor(look: Look) {
    this.look = look;
    const skin = M(look.skin), base = M(look.shirt.base);
    const front = new THREE.MeshStandardMaterial({ map: shirtTex(look.shirt), roughness: 0.6 });
    const back = new THREE.MeshStandardMaterial({ map: shirtTex(look.shirt, true), roughness: 0.6 });
    // torso: +x, -x, +y, -y, +z, -z
    const torso = box(2, 2, 1, [base, base, base, base, front, back]);
    torso.position.y = 3;
    this.body.add(torso);
    // arms: pivot at the shoulder (y 3.6), mesh from 2.0 to 4.0
    for (const [g, sx] of [[this.la, 1], [this.ra, -1]] as const) {
      g.position.set(1.5 * sx, 3.6, 0);
      const long = look.sleeves !== "short";
      const upper = box(0.98, long ? 1.6 : 0.8, 0.98, long ? base : base);
      upper.position.y = long ? -0.4 : 0;
      const lower = box(0.96, long ? 0.4 : 1.2, 0.96, skin);
      lower.position.y = long ? -1.4 : -1.0;
      if (!long) upper.position.y = 0.0;
      g.add(upper, lower);
      this.body.add(g);
    }
    // legs: pivot at the hip (y 2), mesh 0..2
    const pt = new THREE.MeshStandardMaterial({ map: pantsTex(look.pants, look.shoes), roughness: 0.65 });
    const pm = M(look.pants, 0.65);
    for (const [g, sx] of [[this.ll, 1], [this.rl, -1]] as const) {
      g.position.set(0.5 * sx, 2, 0);
      const leg = box(0.98, 2, 0.98, [pm, pm, pm, M(look.shoes ?? "#2a2a30"), pt, pt]);
      leg.position.y = -1;
      g.add(leg);
      this.body.add(g);
    }
    // head
    this.head.position.y = 4.02;
    const hm = new THREE.Mesh(HEAD_GEO, skin); hm.position.y = 0.6; hm.castShadow = true; hm.receiveShadow = true;
    this.head.add(hm);
    this.faceMat = new THREE.MeshStandardMaterial({ map: faceTex("smile", { lash: look.lash, old: look.old, glasses: look.glasses }), transparent: true, alphaTest: 0.05, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), this.faceMat);
    this.face.position.set(0, 0.58, 0.596);
    this.head.add(this.face);
    this.hair(look);
    this.body.add(this.head);
    this.body.add(this.extra);
    this.root.add(this.body);
    const s = look.scale ?? 1;
    this.root.scale.setScalar(s);
  }

  private hair(l: Look) {
    const h = this.head, add = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); h.add(m); return m; };
    if (l.beard) { add(box(1.0, 0.42, 0.3, M(l.beard)), 0, 0.12, 0.5); }
    if (l.mustache) { add(box(0.56, 0.13, 0.14, M(l.mustache)), 0, 0.36, 0.64); }
    {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 12), M(l.party ?? "#ff6fae", 0.5)); cone.castShadow = true;
      cone.position.set(0.18, 1.72, 0); cone.rotation.z = -0.25; this.partyHat.add(cone);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M("#ffffff")); pom.position.set(0.31, 2.22, 0); this.partyHat.add(pom);
      this.partyHat.visible = !!l.party; h.add(this.partyHat);
    }
    if (!l.hair || l.hair.kind === "none") return;
    const c = M(l.hair.col, 0.6);
    switch (l.hair.kind) {
      case "spiky":
        add(box(1.32, 0.3, 1.26, c), 0, 1.22, -0.02);
        for (let i = 0; i < 5; i++) { const s = add(box(0.34, 0.42, 0.9, c), -0.5 + i * 0.25, 1.42, -0.05); s.rotation.z = -0.4 + i * 0.2; }
        add(box(1.3, 0.7, 0.3, c), 0, 0.95, -0.5);
        break;
      case "short":
        add(box(1.32, 0.26, 1.26, c), 0, 1.2, -0.02); add(box(1.32, 0.55, 0.3, c), 0, 0.95, -0.5);
        add(box(0.16, 0.5, 1.0, c), 0.65, 0.95, -0.12); add(box(0.16, 0.5, 1.0, c), -0.65, 0.95, -0.12);
        break;
      case "side": // grandpa: bald top, white tufts on the sides
        add(box(0.2, 0.5, 0.9, c), 0.66, 0.78, -0.15); add(box(0.2, 0.5, 0.9, c), -0.66, 0.78, -0.15); add(box(1.3, 0.5, 0.2, c), 0, 0.78, -0.6);
        break;
      case "long":
        add(box(1.36, 0.3, 1.3, c), 0, 1.22, -0.02); add(box(1.4, 1.5, 0.36, c), 0, 0.55, -0.55);
        add(box(0.22, 1.4, 0.9, c), 0.7, 0.55, -0.1); add(box(0.22, 1.4, 0.9, c), -0.7, 0.55, -0.1);
        add(box(1.32, 0.3, 0.2, c), 0, 1.1, 0.56);
        break;
      case "pony": {
        add(box(1.36, 0.3, 1.3, c), 0, 1.22, -0.02); add(box(1.36, 0.6, 0.3, c), 0, 0.95, -0.55);
        const p = add(box(0.45, 1.1, 0.45, M(l.hair.col2 ?? l.hair.col, 0.6)), 0, 0.85, -0.95); p.rotation.x = 0.35;
        add(box(1.32, 0.3, 0.2, c), 0.15, 1.1, 0.56).rotation.z = -0.15;
        break;
      }
      case "bun": add(box(1.32, 0.26, 1.26, c), 0, 1.2, -0.02); add(box(0.6, 0.5, 0.6, c), 0, 1.5, -0.1); add(box(1.32, 0.6, 0.3, c), 0, 0.95, -0.52); break;
      case "cap":
        add(box(1.34, 0.42, 1.3, c), 0, 1.26, 0);
        add(box(1.2, 0.1, 0.62, M(l.hair.col2 ?? l.hair.col, 0.6)), 0, 1.07, 0.9);
        add(box(0.4, 0.3, 0.06, M("#ffffff")), 0, 1.26, 0.66);
        break;
      case "beanie": add(box(1.38, 0.6, 1.32, c), 0, 1.3, 0); add(box(1.42, 0.2, 1.36, M(l.hair.col2 ?? "#ffffff")), 0, 1.02, 0); break;
    }
  }

  setFace(f: Face) {
    this.faceMat.map = faceTex(f, { lash: this.look.lash, old: this.look.old, glasses: this.look.glasses });
  }

  pose(p: Pose) {
    const z: V3 = [0, 0, 0];
    this.la.rotation.set(...(p.la ?? z)); this.ra.rotation.set(...(p.ra ?? z));
    this.ll.rotation.set(...(p.ll ?? z)); this.rl.rotation.set(...(p.rl ?? z));
    this.head.rotation.set(...(p.head ?? z)); this.body.rotation.set(...(p.body ?? z));
    this.body.position.y = p.bob ?? 0;
  }

  place(x: number, z: number, yaw: number, y = 0) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.root.visible = true; }
}

// ---------------- poses ----------------
export const idle = (t: number, k = 0): Pose => {
  const s = Math.sin(t * 2.2 + k);
  return { la: [0.04 * s, 0, 0.05], ra: [-0.04 * s, 0, -0.05], head: [0.03 * Math.sin(t * 1.3 + k), 0.06 * Math.sin(t * 0.7 + k), 0], bob: 0.03 * Math.abs(s) };
};
export const walk = (t: number, speed = 1, k = 0): Pose => {
  const ph = t * 7 * speed + k, s = Math.sin(ph), a = 0.75 * Math.min(1.3, speed);
  return { la: [s * a, 0, 0.04], ra: [-s * a, 0, -0.04], ll: [-s * a, 0, 0], rl: [s * a, 0, 0], bob: 0.12 * Math.abs(Math.cos(ph)), body: [0.04 * speed, 0, 0] };
};
export const run = (t: number, k = 0): Pose => {
  const ph = t * 12 + k, s = Math.sin(ph);
  return { la: [s * 1.2 - 0.2, 0, 0.1], ra: [-s * 1.2 - 0.2, 0, -0.1], ll: [-s * 1.1, 0, 0], rl: [s * 1.1, 0, 0], bob: 0.25 * Math.abs(Math.cos(ph)), body: [0.18, 0, 0] };
};
export const wave = (t: number, both = false): Pose => {
  const w = 0.35 * Math.sin(t * 12);
  return { ...idle(t), la: [0, 0, 2.6 + w], ra: both ? [0, 0, -2.6 - w] : [0.04, 0, -0.05] };
};
export const cheer = (t: number, k = 0): Pose => {
  const j = Math.max(0, Math.sin(t * 9 + k));
  return { la: [0, 0, 2.7 + 0.2 * Math.sin(t * 9 + k)], ra: [0, 0, -2.7 - 0.2 * Math.sin(t * 9 + k)], bob: 0.5 * j, head: [-0.15, 0, 0] };
};
export const throwPose = (u: number): Pose => {
  // u 0..1: wind up (0-0.45), release (0.45-0.6), follow through
  const a = u < 0.45 ? -0.6 + (u / 0.45) * -1.8 : u < 0.6 ? -2.4 + ((u - 0.45) / 0.15) * 3.6 : 1.2 - (u - 0.6) * 1.5;
  return { la: [0, 0, 0.1], ra: [a, 0, -0.15], body: [u < 0.45 ? -0.1 : 0.15, 0, 0], ll: [0.25, 0, 0], rl: [-0.3, 0, 0] };
};
export const holdOut = (t: number, reach = 1.3): Pose => ({ ...idle(t), ra: [-reach, 0, 0.05], la: [-reach, 0, -0.05] });
export const palmUp = (t: number): Pose => ({ ...idle(t), ra: [-1.25, 0, 0.1], la: [0.05, 0, 0.05] });
export const point = (t: number): Pose => ({ ...idle(t), ra: [-1.55, 0, 0], la: [0.04, 0, 0.05] });
export const shrug = (t: number): Pose => ({ ...idle(t), la: [-0.3, 0, 1.2], ra: [-0.3, 0, -1.2], head: [0, 0, 0.15] });
export const knock = (t: number): Pose => ({ ...idle(t), ra: [-1.6 - 0.35 * Math.max(0, Math.sin(t * 16)), 0, 0.15], la: [0, 0, 0.05] });
export const hug = (t: number): Pose => ({ la: [-1.4, -0.6, 0.3], ra: [-1.4, 0.6, -0.3], bob: 0.03 * Math.sin(t * 3) });
export const sit = (t: number, rock = 0): Pose => ({ ll: [-1.5, 0, 0], rl: [-1.5, 0, 0], la: [-0.5, 0, 0.1], ra: [-0.5, 0, -0.1], body: [-0.12 + rock * Math.sin(t * 2), 0, 0], head: [0.04 * Math.sin(t * 1.1), 0, 0] });
export const pedal = (t: number, speed = 1): Pose => {
  const ph = t * 9 * speed;
  return { ll: [-1.1 + 0.6 * Math.sin(ph), 0, 0], rl: [-1.1 - 0.6 * Math.sin(ph), 0, 0], la: [-1.2, 0, 0.05], ra: [-1.2, 0, -0.05], body: [0.25, 0, 0], bob: -0.6 };
};
export const whisperPose = (t: number): Pose => ({ ...idle(t), ra: [-2.0, 0, 0.6], body: [0.15, 0, -0.12], head: [0.1, 0, -0.2] });
export const flex = (t: number, k = 0): Pose => ({ la: [0, 0, 1.6 + 0.1 * Math.sin(t * 8 + k)], ra: [0, 0, -1.6 - 0.1 * Math.sin(t * 8 + k)], bob: 0.03 * Math.sin(t * 5) });
export const water = (t: number): Pose => ({ ...idle(t), ra: [-2.4 + 0.08 * Math.sin(t * 3), 0, 0.1], la: [-1.0, 0, 0.0] });
export const lerpPose = (a: Pose, b: Pose, u: number): Pose => {
  const o: Pose = {};
  const keys = ["la", "ra", "ll", "rl", "head", "body"] as const;
  for (const k of keys) { const x = a[k] ?? [0, 0, 0], y = b[k] ?? [0, 0, 0]; o[k] = [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u]; }
  o.bob = (a.bob ?? 0) + ((b.bob ?? 0) - (a.bob ?? 0)) * u;
  return o;
};
