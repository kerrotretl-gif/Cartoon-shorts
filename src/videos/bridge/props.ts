// Stand-in props for Kenney kit models that are missing from public/bridge/kenney/ (the kits are CC0 but are not
// shipped with the template). Each is a small low-poly group in the kit's chunky style, base at y = 0, any scale
// (build.ts scales every kit object to the height it asks for). Materials are named like the kit's own where they
// share a colour (wood, woodDark, stone), so build.ts's RECOLOR table and two-tone shading treat them the same.
// Real GLBs always win: loadKit() only fills names that failed to load.
import * as THREE from "three";

const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (name: string, color: string) => {
  let m = mats.get(name);
  if (!m) { m = new THREE.MeshStandardMaterial({ name, color: new THREE.Color(color), roughness: 1 }); mats.set(name, m); }
  return m;
};
const WOOD = () => mat("wood", "#a8724a");
const WOOD_DARK = () => mat("woodDark", "#7a4f33");
const IRON = () => mat("propIron", "#3a3a40");
const CLOTH_CREAM = () => mat("propCream", "#efe2c4");

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  return o;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); o.forEach((c) => g.add(c)); return g; };

const flower = (petal: string) => () => {
  const stem = mat("propStem", "#4f9a3e"), p = mat("propPetal" + petal, petal), mid = mat("propFlowerMid", "#f3c84b");
  const g = group(mesh(cyl(0.025, 0.035, 0.7, 6), stem, 0, 0.35, 0),
    mesh(new THREE.SphereGeometry(0.12, 6, 4).scale(1.6, 0.5, 0.9), stem, 0.13, 0.25, 0, 0, 0, 0.5)); // leaf
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.45, 1), p, Math.cos(a) * 0.13, 0.72, Math.sin(a) * 0.13));
  }
  g.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), mid, 0, 0.75, 0));
  return g;
};

const lily = () => group(
  mesh(new THREE.CylinderGeometry(1, 1, 0.08, 18, 1, false, 0.35, Math.PI * 2 - 0.7), mat("propLily", "#5c9e48"), 0, 0.04, 0),
  mesh(new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.7, 1), mat("propLilyFlower", "#f4c6d4"), 0.35, 0.1, -0.2));

const lantern = () => group(
  mesh(cyl(0.09, 0.14, 0.25, 8), IRON(), 0, 0.12, 0),
  mesh(cyl(0.05, 0.06, 2.3, 8), IRON(), 0, 1.35, 0),
  mesh(box(0.34, 0.06, 0.34), IRON(), 0, 2.52, 0),
  mesh(box(0.26, 0.36, 0.26), mat("propLampGlass", "#ffd98a"), 0, 2.73, 0),
  mesh(new THREE.ConeGeometry(0.27, 0.22, 4).rotateY(Math.PI / 4), IRON(), 0, 3.02, 0),
  mesh(new THREE.SphereGeometry(0.04, 6, 4), IRON(), 0, 3.15, 0));

const cart = () => {
  const g = group(
    mesh(box(1.3, 0.12, 2.0), WOOD(), 0, 0.75, 0),
    mesh(box(0.08, 0.45, 2.0), WOOD(), -0.61, 1.03, 0), mesh(box(0.08, 0.45, 2.0), WOOD(), 0.61, 1.03, 0),
    mesh(box(1.3, 0.45, 0.08), WOOD(), 0, 1.03, -0.96), mesh(box(1.3, 0.45, 0.08), WOOD(), 0, 1.03, 0.96),
    mesh(box(0.06, 0.06, 1.6), WOOD_DARK(), -0.4, 0.62, 1.7, 0.18), mesh(box(0.06, 0.06, 1.6), WOOD_DARK(), 0.4, 0.62, 1.7, 0.18),
    mesh(cyl(0.05, 0.05, 1.6, 6), IRON(), 0, 0.42, -0.3, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 14), WOOD_DARK(), s * 0.75, 0.42, -0.3, 0, Math.PI / 2));
    g.add(mesh(cyl(0.1, 0.1, 0.1, 8), WOOD_DARK(), s * 0.75, 0.42, -0.3, 0, 0, Math.PI / 2));
    for (let k = 0; k < 4; k++) g.add(mesh(box(0.04, 0.7, 0.04), WOOD_DARK(), s * 0.75, 0.42, -0.3, (k / 4) * Math.PI, 0, 0));
  }
  return g;
};

const stall = (stripe: string) => () => {
  const g = group(mesh(box(2.4, 1.0, 1.1), WOOD(), 0, 0.5, 0.25), mesh(box(2.5, 0.08, 1.2), WOOD_DARK(), 0, 1.04, 0.25));
  for (const x of [-1.15, 1.15]) for (const z of [-0.3, 0.75]) g.add(mesh(box(0.1, 2.5, 0.1), WOOD_DARK(), x, 1.25, z));
  const n = 7, w = 2.7 / n; // striped canopy, sloping to the front
  for (let k = 0; k < n; k++) {
    g.add(mesh(box(w, 0.06, 1.6), k % 2 ? CLOTH_CREAM() : mat("propStripe" + stripe, stripe), -1.35 + w * (k + 0.5), 2.55, 0.3, 0.22));
    g.add(mesh(box(w, 0.28, 0.04), k % 2 ? mat("propStripe" + stripe, stripe) : CLOTH_CREAM(), -1.35 + w * (k + 0.5), 2.26, 1.08));
  }
  for (let k = 0; k < 4; k++) // goods on the counter
    g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), mat("propGoods" + (k % 2), k % 2 ? "#d9822b" : "#c8443a"), -0.8 + k * 0.5, 1.2, 0.5));
  return g;
};

const bench = () => group(
  mesh(box(1.8, 0.1, 0.45), WOOD(), 0, 0.45, 0),
  mesh(box(0.1, 0.42, 0.4), WOOD_DARK(), -0.75, 0.21, 0), mesh(box(0.1, 0.42, 0.4), WOOD_DARK(), 0.75, 0.21, 0),
  mesh(box(1.8, 0.35, 0.08), WOOD(), 0, 0.75, -0.2, -0.15));

const windmill = () => {
  const g = group(
    mesh(cyl(1.6, 2.4, 8, 8), mat("stone", "#b7b4ad"), 0, 4, 0),
    mesh(new THREE.ConeGeometry(2.0, 2.4, 8), mat("propRoof", "#8f4a36"), 0, 9.2, 0),
    mesh(box(0.9, 1.6, 0.2), WOOD_DARK(), 0, 0.8, 2.25),
    mesh(cyl(0.16, 0.16, 1.4, 8), WOOD_DARK(), 0, 8.2, 1.7, Math.PI / 2));
  const sail = mat("propSail", "#efe2c4");
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4, arm = new THREE.Group();
    arm.add(mesh(box(0.14, 5.2, 0.1), WOOD_DARK(), 0, 2.6, 0));
    arm.add(mesh(box(1.1, 4.2, 0.05), sail, 0.6, 3.0, 0.04));
    arm.position.set(0, 8.2, 2.4); arm.rotation.z = a;
    g.add(arm);
  }
  return g;
};

const canoe = () => group(
  mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.45, 0.35, 2.2), WOOD(), 0, 0.35, 0),
  mesh(new THREE.TorusGeometry(1, 0.035, 4, 24).scale(0.45, 2.2, 1).rotateX(Math.PI / 2), WOOD_DARK(), 0, 0.35, 0),
  mesh(box(0.8, 0.05, 0.2), WOOD_DARK(), 0, 0.3, 0.4), mesh(box(0.8, 0.05, 0.2), WOOD_DARK(), 0, 0.3, -0.6));

export const PROP_STANDINS: Record<string, () => THREE.Object3D> = {
  flower_redA: flower("#d9534a"), flower_yellowA: flower("#f2c94c"), flower_purpleA: flower("#9b6bc9"),
  lily_large: lily, lantern, cart, "stall-red": stall("#b8553a"), "stall-green": stall("#4f8a5a"),
  "stall-bench": bench, windmill, canoe,
};
