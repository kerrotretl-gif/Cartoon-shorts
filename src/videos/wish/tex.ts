// Canvas-painted textures for the wish short: faces, clothes, signs, ground materials. All our own drawings.
import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();
export const tex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const k = key + (repeat ? repeat.join("x") : "");
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  cache.set(k, t);
  return t;
};

// deterministic noise
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const reseed = (s: number) => { seed = s; };

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};

// ---------------- faces (transparent decal, 256x256, drawn on the head's front) ----------------
export type Face = "smile" | "grin" | "sad" | "shock" | "blank" | "closed" | "smug" | "determined" | "nervous" | "joy" | "confused" | "wow" | "whisper" | "teary";
export const FACES: Face[] = ["smile", "grin", "sad", "shock", "blank", "closed", "smug", "determined", "nervous", "joy", "confused", "wow", "whisper", "teary"];

export const faceTex = (face: Face, style: { lash?: boolean; old?: boolean; glasses?: boolean } = {}) => tex(`face_${face}_${style.lash ? 1 : 0}${style.old ? 1 : 0}${style.glasses ? 1 : 0}`, 256, 256, (g) => {
  const ink = "#1b1720";
  g.fillStyle = ink; g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
  const eye = (x: number, y: number, rx: number, ry: number) => {
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x - rx * 0.3, y - ry * 0.38, rx * 0.34, ry * 0.26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink;
  };
  const arc = (x: number, y: number, w: number, h: number, lw: number) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h, x + w, y); g.stroke(); };
  const brow = (x: number, y: number, a: number, lw = 9) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x - 20, y + a); g.lineTo(x + 20, y - a); g.stroke(); };
  const L = 88, R = 168, EY = 108;
  switch (face) {
    case "smile": eye(L, EY, 13, 20); eye(R, EY, 13, 20); arc(128, 168, 38, 26, 10); break;
    case "grin":
      eye(L, EY, 13, 20); eye(R, EY, 13, 20);
      g.beginPath(); g.moveTo(84, 160); g.quadraticCurveTo(128, 222, 172, 160); g.closePath(); g.fill();
      g.fillStyle = "#ffffff"; g.fillRect(96, 162, 64, 12); break;
    case "sad": eye(L, EY + 6, 12, 17); eye(R, EY + 6, 12, 17); brow(L, 74, -7); brow(R, 74, 7); arc(128, 186, 30, -18, 9); break;
    case "shock": eye(L, EY, 16, 24); eye(R, EY, 16, 24); brow(L, 66, 0); brow(R, 66, 0); g.beginPath(); g.ellipse(128, 182, 20, 26, 0, 0, Math.PI * 2); g.fill(); break;
    case "blank":
      g.fillStyle = ink; g.beginPath(); g.arc(L, EY + 4, 9, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(R, EY + 4, 9, 0, Math.PI * 2); g.fill();
      arc(128, 172, 26, 8, 8); break;
    case "closed": arc(L, EY + 4, 18, 12, 9); arc(R, EY + 4, 18, 12, 9); arc(128, 170, 26, 14, 8); break;
    case "smug":
      g.lineWidth = 9; g.beginPath(); g.moveTo(L - 18, EY); g.lineTo(L + 18, EY); g.stroke(); g.beginPath(); g.moveTo(R - 18, EY); g.lineTo(R + 18, EY); g.stroke();
      eye(L, EY + 8, 11, 9); eye(R, EY + 8, 11, 9); brow(L, 78, 6); brow(R, 70, -2);
      g.lineWidth = 9; g.beginPath(); g.moveTo(100, 172); g.quadraticCurveTo(140, 186, 166, 158); g.stroke(); break;
    case "determined": eye(L, EY + 4, 12, 16); eye(R, EY + 4, 12, 16); brow(L, 76, 9, 11); brow(R, 76, -9, 11); g.lineWidth = 9; g.beginPath(); g.moveTo(104, 174); g.lineTo(152, 174); g.stroke(); break;
    case "nervous":
      eye(L, EY, 13, 19); eye(R, EY, 13, 19); brow(L, 72, -6); brow(R, 72, 6);
      g.lineWidth = 7; g.beginPath(); g.moveTo(96, 176); for (let i = 0; i <= 8; i++) g.lineTo(96 + i * 8, 176 + (i % 2 ? -7 : 7)); g.stroke();
      g.fillStyle = "#7cc7ff"; g.beginPath(); g.moveTo(206, 62); g.quadraticCurveTo(222, 92, 206, 100); g.quadraticCurveTo(190, 92, 206, 62); g.fill(); break;
    case "joy":
      arc(L, EY + 8, 18, -16, 9); arc(R, EY + 8, 18, -16, 9);
      g.beginPath(); g.moveTo(88, 156); g.quadraticCurveTo(128, 226, 168, 156); g.closePath(); g.fill();
      g.fillStyle = "#e8657a"; g.beginPath(); g.ellipse(128, 188, 18, 9, 0, 0, Math.PI * 2); g.fill(); break;
    case "confused": eye(L, EY, 12, 18); eye(R, EY + 4, 9, 13); brow(L, 70, 8); brow(R, 80, 0); g.lineWidth = 8; g.beginPath(); g.moveTo(104, 176); g.quadraticCurveTo(122, 166, 136, 178); g.quadraticCurveTo(148, 186, 156, 172); g.stroke(); break;
    case "wow":
      for (const x of [L, R]) {
        eye(x, EY, 16, 22);
        g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(x + 4, EY - 4); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 4 : 10; g.lineTo(x + 4 + r * Math.cos(a), EY + 4 + r * Math.sin(a)); } g.fill(); g.fillStyle = ink;
      }
      g.beginPath(); g.moveTo(98, 160); g.quadraticCurveTo(128, 208, 158, 160); g.closePath(); g.fill(); break;
    case "whisper": eye(L, EY, 12, 18); eye(R, EY, 12, 18); brow(L, 74, 4); brow(R, 74, -4); g.beginPath(); g.ellipse(150, 174, 10, 8, 0, 0, Math.PI * 2); g.fill(); break;
    case "teary":
      arc(L, EY + 8, 18, -16, 9); arc(R, EY + 8, 18, -16, 9); arc(128, 166, 34, 22, 10);
      g.fillStyle = "#7cc7ff"; for (const x of [L - 10, R + 10]) { g.beginPath(); g.moveTo(x, 122); g.quadraticCurveTo(x + 10, 146, x, 152); g.quadraticCurveTo(x - 10, 146, x, 122); g.fill(); } break;
  }
  if (style.lash) {
    g.lineWidth = 6; g.strokeStyle = ink;
    for (const x of [L, R]) { const s = x === L ? -1 : 1; g.beginPath(); g.moveTo(x + s * 12, EY - 14); g.lineTo(x + s * 22, EY - 22); g.stroke(); }
  }
  if (style.glasses) {
    g.strokeStyle = ink; g.lineWidth = 7;
    for (const x of [L, R]) { rr(g, x - 30, EY - 26, 60, 50, 12); g.stroke(); }
    g.beginPath(); g.moveTo(L + 30, EY - 6); g.lineTo(R - 30, EY - 6); g.stroke();
    g.beginPath(); g.moveTo(L - 30, EY - 8); g.lineTo(L - 46, EY - 12); g.moveTo(R + 30, EY - 8); g.lineTo(R + 46, EY - 12); g.stroke();
  }
  if (style.old) {
    g.strokeStyle = "rgba(60,40,40,.45)"; g.lineWidth = 4;
    for (const x of [L, R]) { g.beginPath(); g.moveTo(x - 14, EY + 26); g.quadraticCurveTo(x, EY + 32, x + 14, EY + 26); g.stroke(); }
  }
});

// ---------------- clothes (torso front/back 256x256, pants) ----------------
export type Shirt = { base: string; trim?: string; emblem?: "star" | "heart" | "none" | "stripe" | "tie" | "suspenders" | "cardigan" | "dollar" | "apron"; emblemCol?: string; hood?: boolean };
export const shirtTex = (s: Shirt, back = false) => tex(`shirt_${s.base}_${s.trim}_${s.emblem}_${s.emblemCol}_${s.hood}_${back}`, 256, 256, (g) => {
  g.fillStyle = s.base; g.fillRect(0, 0, 256, 256);
  // fabric shading
  const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "rgba(255,255,255,.10)"); grd.addColorStop(1, "rgba(0,0,0,.14)");
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  if (s.trim) { g.fillStyle = s.trim; g.fillRect(0, 226, 256, 30); }
  if (back) {
    if (s.hood) { g.fillStyle = "rgba(0,0,0,.18)"; rr(g, 58, 0, 140, 70, 30); g.fill(); }
    return;
  }
  if (s.hood) {
    g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 6; g.beginPath(); g.moveTo(70, 0); g.quadraticCurveTo(128, 70, 186, 0); g.stroke();
    g.strokeStyle = "#f3f0ea"; g.lineWidth = 5; g.beginPath(); g.moveTo(112, 40); g.lineTo(108, 92); g.moveTo(144, 40); g.lineTo(148, 92); g.stroke();
    g.fillStyle = "rgba(0,0,0,.16)"; rr(g, 64, 160, 128, 56, 12); g.fill();
  }
  const ec = s.emblemCol ?? "#ffffff";
  switch (s.emblem) {
    case "star": {
      g.fillStyle = ec; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 18 : 42; g.lineTo(128 + r * Math.cos(a), 118 + r * Math.sin(a)); }
      g.fill(); break;
    }
    case "heart": g.fillStyle = ec; g.beginPath(); g.moveTo(128, 150); g.bezierCurveTo(70, 110, 96, 70, 128, 96); g.bezierCurveTo(160, 70, 186, 110, 128, 150); g.fill(); break;
    case "stripe": g.fillStyle = ec; for (let y = 20; y < 226; y += 52) g.fillRect(0, y, 256, 22); break;
    case "tie":
      g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 40); g.lineTo(160, 0); g.fill();
      g.fillStyle = ec; g.beginPath(); g.moveTo(120, 30); g.lineTo(136, 30); g.lineTo(146, 170); g.lineTo(128, 196); g.lineTo(110, 170); g.fill(); break;
    case "suspenders": g.fillStyle = ec; g.fillRect(70, 0, 18, 256); g.fillRect(168, 0, 18, 256); break;
    case "cardigan":
      g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.moveTo(100, 0); g.lineTo(128, 90); g.lineTo(156, 0); g.fill();
      g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(124, 90, 8, 166);
      g.fillStyle = ec; for (let y = 110; y < 240; y += 36) { g.beginPath(); g.arc(144, y, 6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "rgba(0,0,0,.15)"; rr(g, 30, 160, 60, 50, 8); g.fill(); rr(g, 166, 160, 60, 50, 8); g.fill(); break;
    case "dollar": g.fillStyle = ec; g.font = "bold 120px Arial"; g.textAlign = "center"; g.fillText("$", 128, 160); break;
    case "apron": g.fillStyle = ec; rr(g, 60, 40, 136, 216, 16); g.fill(); break;
  }
});
export const pantsTex = (col: string, shoe = "#2a2a30") => tex(`pants_${col}_${shoe}`, 64, 128, (g) => {
  g.fillStyle = col; g.fillRect(0, 0, 64, 128);
  g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 0, 64, 10);
  g.fillStyle = shoe; g.fillRect(0, 106, 64, 22);
  g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(0, 104, 64, 3);
});

// ---------------- world materials ----------------
export const grassTex = () => tex("grass", 256, 256, (g) => {
  reseed(11); g.fillStyle = "#63b548"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(40,110,40,.22)" : "rgba(160,220,110,.22)"; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 4 + rnd() * 5); }
}, [40, 40]);
export const tileTex = (a = "#d9cdb8", b = "#cbbda3") => tex(`tile_${a}_${b}`, 256, 256, (g) => {
  reseed(5);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 64, y * 64, 64, 64);
    g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`; g.fillRect(x * 64, y * 64, 64, 64);
  }
  g.strokeStyle = "rgba(90,70,50,.35)"; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
}, [24, 24]);
export const asphaltTex = () => tex("asphalt", 256, 256, (g) => {
  reseed(7); g.fillStyle = "#4a4d55"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.07)"; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
}, [8, 60]);
export const sidewalkTex = () => tex("sidewalk", 128, 128, (g) => {
  g.fillStyle = "#c9c6bf"; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(80,80,80,.35)"; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
}, [2, 60]);
export const brickTex = (base: string) => tex(`brick_${base}`, 256, 256, (g) => {
  reseed(3); g.fillStyle = "#d8cfc2"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
    const ox = (y % 2) * 16;
    g.fillStyle = base; g.globalAlpha = 0.85 + rnd() * 0.15; g.fillRect(x * 32 + ox + 1, y * 16 + 1, 30, 14);
  }
  g.globalAlpha = 1;
}, [3, 3]);
export const sidingTex = (base: string) => tex(`siding_${base}`, 128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) { g.fillStyle = "rgba(0,0,0,.13)"; g.fillRect(0, y + 13, 128, 3); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, y, 128, 3); }
}, [3, 3]);
export const roofTex = (base: string) => tex(`roof_${base}`, 128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) { g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(0, y + 13, 128, 3); for (let x = (y / 16) % 2 ? 8 : 0; x < 128; x += 16) g.fillRect(x, y, 2, 14); }
}, [4, 4]);
export const woodTex = (base = "#b07a4a") => tex(`wood_${base}`, 256, 64, (g) => {
  reseed(9); g.fillStyle = base; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(60,30,10,${0.08 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const y = rnd() * 64; g.moveTo(0, y); g.bezierCurveTo(80, y + rnd() * 8 - 4, 170, y + rnd() * 8 - 4, 256, y); g.stroke(); }
  g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 62, 256, 2);
}, [2, 10]);
export const wallpaperTex = () => tex("wallpaper", 128, 128, (g) => {
  g.fillStyle = "#f3dfb8"; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(200,120,80,.22)"; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 10, 128);
  g.fillStyle = "rgba(120,160,90,.35)"; for (let y = 16; y < 128; y += 32) for (let x = 21; x < 128; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
}, [6, 3]);
export const waterTex = () => tex("water", 256, 256, (g) => {
  reseed(21); g.fillStyle = "#3fb4e8"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,255,255,${0.25 + rnd() * 0.35})`; g.lineWidth = 2 + rnd() * 2; g.beginPath(); const x = rnd() * 256, y = rnd() * 256; g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke(); }
}, [3, 3]);

// ---------------- signs and props ----------------
export const signTex = (lines: string[], bg: string, fg = "#ffffff", w = 512, h = 192, border = "#ffffff") => tex(`sign_${lines.join("|")}_${bg}_${fg}_${w}`, w, h, (g) => {
  g.fillStyle = bg; rr(g, 4, 4, w - 8, h - 8, 22); g.fill();
  g.strokeStyle = border; g.lineWidth = 8; rr(g, 14, 14, w - 28, h - 28, 16); g.stroke();
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const fs = Math.min(h / (lines.length + 0.6), (w * 1.6) / Math.max(...lines.map((l) => l.length)) / 1.0);
  g.font = `bold ${fs}px Arial Black, Arial`;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.05));
});
export const photoTex = (kind: number) => tex(`photo_${kind}`, 128, 160, (g) => {
  g.fillStyle = "#f6f1e6"; g.fillRect(0, 0, 128, 160);
  const sky = ["#8fd0ff", "#ffcf8a", "#b9e7a5"][kind % 3]; g.fillStyle = sky; g.fillRect(10, 10, 108, 110);
  g.fillStyle = "#5db04a"; g.fillRect(10, 96, 108, 24);
  // two blocky people: tall (grandpa) and small (hero)
  g.fillStyle = "#f2c94c"; g.fillRect(36, 36, 18, 18); g.fillRect(76, 60, 14, 14);
  g.fillStyle = "#c0392b"; g.fillRect(32, 54, 26, 26); g.fillStyle = "#1e88e5"; g.fillRect(72, 74, 22, 20);
  g.fillStyle = "#33333a"; g.fillRect(34, 80, 22, 22); g.fillRect(74, 94, 18, 12);
  g.fillStyle = "#c0392b"; g.fillRect(32, 32, 26, 6);
});
export const bill20Tex = () => tex("bill20", 256, 120, (g) => {
  g.fillStyle = "#9fd29a"; rr(g, 0, 0, 256, 120, 10); g.fill();
  g.strokeStyle = "#3f7d45"; g.lineWidth = 6; rr(g, 8, 8, 240, 104, 8); g.stroke();
  g.fillStyle = "#3f7d45"; g.font = "bold 60px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$20", 128, 62);
  g.beginPath(); g.arc(36, 60, 18, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(220, 60, 18, 0, Math.PI * 2); g.stroke();
});
export const dinoTex = (burnt = false) => tex(`dino_${burnt}`, 256, 256, (g) => {
  // a dinosaur-shaped pancake seen from above
  g.fillStyle = burnt ? "#a8783e" : "#e7b25c";
  g.beginPath();
  g.ellipse(120, 150, 70, 46, 0, 0, Math.PI * 2); // body
  g.ellipse(196, 92, 26, 22, 0, 0, Math.PI * 2); // head
  g.fill();
  g.beginPath(); g.moveTo(160, 130); g.lineTo(190, 80); g.lineTo(210, 100); g.lineTo(178, 150); g.fill(); // neck
  g.beginPath(); g.moveTo(56, 150); g.quadraticCurveTo(10, 150, 12, 196); g.quadraticCurveTo(40, 170, 70, 176); g.fill(); // tail
  for (const x of [80, 104, 140, 164]) { g.fillRect(x, 180, 14, 34); }
  for (let i = 0; i < 5; i++) { g.beginPath(); const x = 70 + i * 22; g.moveTo(x, 112); g.lineTo(x + 11, 92); g.lineTo(x + 22, 112); g.fill(); } // spikes
  g.fillStyle = "rgba(120,60,20,.35)"; g.beginPath(); g.ellipse(120, 150, 50, 30, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1b1720"; g.beginPath(); g.arc(204, 86, 5, 0, Math.PI * 2); g.fill();
});
export const keyTex = () => tex("key", 128, 64, (g) => {
  g.fillStyle = "#e8c24a"; g.beginPath(); g.arc(28, 32, 22, 0, Math.PI * 2); g.fill(); g.fillRect(44, 26, 70, 12); g.fillRect(92, 36, 8, 14); g.fillRect(106, 36, 8, 10);
  g.fillStyle = "#00000000"; g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(24, 32, 8, 0, Math.PI * 2); g.fill();
});
export const cloudTex = () => tex("cloudsoft", 128, 128, (g) => {
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 62); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.6, "rgba(255,255,255,.9)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
});
export const sparkTex = () => tex("spark", 128, 128, (g) => {
  g.fillStyle = "#ffffff"; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 14 : 62; g.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a)); }
  g.fill();
});
export const glowTex = () => tex("glow", 128, 128, (g) => {
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, "rgba(255,240,200,1)"); grd.addColorStop(0.3, "rgba(255,210,140,.6)"); grd.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
});
