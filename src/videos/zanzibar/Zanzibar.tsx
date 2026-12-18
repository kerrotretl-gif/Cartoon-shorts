// "The 38-Minute War" (Zanzibar, 27 August 1896): our original short in the flat-characters-in-a-3D-toon-world style.
// Same renderer as the bridge short (world ink -> lens blur -> bloom -> neutral tone map -> grade, MSAA 4), new world,
// cast and timeline. On top: word-by-word captions from the narration timings (words.json), 2-3 words at a time.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, loadKit } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { Kit } from "./build";
import { TOTAL, FLASH_AT, SHOTS, layersAt, dofAt, FPS } from "./story";
import WORDS from "./words.json";

export const ZANZIBAR_FRAMES = TOTAL;
// Lilita One (SIL OFL), shipped in public/fonts so renders need no network
const fontFamily = "LilitaZ";
if (typeof document !== "undefined") {
  const h = delayRender("caption font");
  const ff = new FontFace(fontFamily, `url(${staticFile("fonts/LilitaOne.woff2")}) format("woff2")`);
  ff.load().then((x) => { document.fonts.add(x); continueRender(h); }).catch(() => continueRender(h));
}

type PostToggles = { ink: boolean; lens: boolean; bloom: boolean; grade: boolean; captions: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, bloom: true, grade: true, captions: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("zanzibar kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit), [kit]);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.pre} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : null}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : null}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : null}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  const target = world.update(id, f, cam, scene);
  noInkFallback(world.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 2200 }}>
      <Inner id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

// ---------------- captions ----------------
type W = { w: string; s: number; e: number };
const GROUPS: W[][] = (() => {
  const out: W[][] = [];
  let cur: W[] = [];
  (WORDS as W[]).forEach((w, i, all) => {
    cur.push(w);
    const next = all[i + 1], gap = next ? next.s - w.e : 9;
    if (cur.length >= 3 || /[.,:!?]$/.test(w.w) || gap > 0.3 || (cur.length >= 2 && w.w.length + cur[0].w.length > 15)) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out;
})();
const Captions: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const gi = GROUPS.findIndex((g, i) => t >= g[0].s - 0.05 && t < (GROUPS[i + 1]?.[0].s ?? g[g.length - 1].e + 0.6) - 0.05);
  if (gi < 0) return null;
  const g = GROUPS[gi];
  if (t > g[g.length - 1].e + 0.6) return null;
  const pop = interpolate(f - Math.round(g[0].s * FPS), [-2, 2, 5], [0.7, 1.08, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", top: "62%" }}>
      <div style={{ transform: `scale(${pop})`, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 22px", maxWidth: 900,
        fontFamily, fontSize: 96, lineHeight: 1.08, textAlign: "center", letterSpacing: 1 }}>
        {g.map((w, i) => {
          const active = t >= w.s - 0.04;
          return (
            <span key={i} style={{ color: active && t < w.e + 0.15 ? "#ffd84a" : "#ffffff", opacity: active ? 1 : 0.0,
              WebkitTextStroke: "14px #1a1020", paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(26,16,32,.55)" }}>
              {w.w.replace(/[,:]$/, "").toUpperCase()}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const ZanzibarShort: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  const on = useMemo(toggles, []);
  if (!kit) return null;
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {on.captions ? <Captions /> : null}
    </AbsoluteFill>
  );
};
