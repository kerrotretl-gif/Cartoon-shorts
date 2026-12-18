// "The Wish" — an "In this town..." story short in a blocky game-world look (our own avatars and town).
// three.js scene re-posed every frame from story.ts; bloom + tone map + saturation; word captions in the lower third; comic stickers.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { WishWorld } from "./world";
import { TOTAL, FPS, STICKERS, passCount } from "./story";
import WORDS from "./words.json";

export const WISH_FRAMES = TOTAL;
const fontFamily = "LilitaW";
if (typeof document !== "undefined") {
  const h = delayRender("caption font");
  const ff = new FontFace(fontFamily, `url(${staticFile("fonts/LilitaOne.woff2")}) format("woff2")`);
  ff.load().then((x) => { document.fonts.add(x); continueRender(h); }).catch(() => continueRender(h));
}
type Toggles = { bloom: boolean; captions: boolean; stickers: boolean };
const toggles = (): Toggles => ({ bloom: true, captions: true, stickers: true, ...((getInputProps() as { post?: Partial<Toggles> }).post ?? {}) });

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => new WishWorld(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => {
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.65, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, mipmapBlur: true, levels: 6, radius: 0.62 });
    const mip = bloom.mipmapBlurPass, setSize = mip.setSize.bind(mip);
    mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
    return { bloom, tone: new ToneMappingEffect({ mode: ToneMappingMode.AGX }), sat: new HueSaturationEffect({ saturation: 0.18 }), bc: new BrightnessContrastEffect({ contrast: 0.06 }) };
  }, []);
  const cam = camera as THREE.PerspectiveCamera;
  const r = world.update(f, cam, scene);
  gl.toneMappingExposure = r.exposure;
  fx.sat.saturation = r.sat;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={4}>
        {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.sat} dispose={null} />
        <primitive object={fx.bc} dispose={null} />
      </EffectComposer>
    </>
  );
};

// ---------------- captions: 1-3 words, lower third, the spoken word in yellow ----------------
type W = { w: string; s: number; e: number };
const GROUPS: W[][] = (() => {
  const out: W[][] = [];
  let cur: W[] = [];
  (WORDS as W[]).forEach((w, i, all) => {
    cur.push(w);
    const next = all[i + 1], gap = next ? next.s - w.e : 9;
    if (cur.length >= 3 || /[.,:!?]$/.test(w.w) || gap > 0.3 || (cur.length >= 2 && w.w.length + cur[0].w.length > 13)) { out.push(cur); cur = []; }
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
  const pop = interpolate(f - Math.round(g[0].s * FPS), [-2, 2, 5], [0.75, 1.07, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", top: "64%" }}>
      <div style={{ transform: `scale(${pop})`, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 20px", maxWidth: 880,
        fontFamily, fontSize: 92, lineHeight: 1.06, textAlign: "center", letterSpacing: 1 }}>
        {g.map((w, i) => {
          const active = t >= w.s - 0.04;
          return (
            <span key={i} style={{ color: active && t < w.e + 0.12 ? "#ffd84a" : "#ffffff", opacity: active ? 1 : 0,
              WebkitTextStroke: "13px #15101c", paintOrder: "stroke fill", textShadow: "0 7px 0 rgba(21,16,28,.6)" }}>
              {w.w.replace(/[,:]$/, "").toUpperCase()}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------------- comic stickers ----------------
const Stickers: React.FC = () => {
  const f = useCurrentFrame();
  const list = STICKERS.filter((s) => f >= s.a && f < s.b);
  const n = passCount(f);
  return (
    <AbsoluteFill>
      {list.map((s, i) => {
        const k = f - s.a, out = s.b - f;
        const sc = interpolate(k, [0, 3, 6], [0.2, 1.18, 1], { extrapolateRight: "clamp" }) * interpolate(out, [0, 3], [0.6, 1], { extrapolateRight: "clamp" });
        const wob = Math.sin(f * 0.35 + i) * 2;
        return (
          <div key={i} style={{ position: "absolute", left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%,-50%) rotate(${s.rot + wob}deg) scale(${sc})`,
            fontFamily, fontSize: s.size, color: s.col, whiteSpace: "nowrap", letterSpacing: 2, opacity: out < 2 ? 0.5 : 1,
            ...(s.bg ? { background: s.bg, padding: "6px 30px 10px", borderRadius: 22, boxShadow: "0 8px 0 rgba(0,0,0,.35)" } : { WebkitTextStroke: "14px #15101c", paintOrder: "stroke fill", textShadow: "0 9px 0 rgba(21,16,28,.6)" }) }}>
            {s.text}
          </div>
        );
      })}
      {n > 0 ? (
        <div style={{ position: "absolute", left: "74%", top: "20%", transform: `translate(-50%,-50%) rotate(8deg) scale(${1 + 0.15 * Math.max(0, 1 - ((f - 1189) % 7.5) / 3)})`, fontFamily, fontSize: 130, color: "#ffd84a",
          WebkitTextStroke: "14px #15101c", paintOrder: "stroke fill", textShadow: "0 9px 0 rgba(21,16,28,.6)" }}>x{n}</div>
      ) : null}
    </AbsoluteFill>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
export const WishShort: React.FC = () => {
  const on = useMemo(toggles, []);
  return (
    <AbsoluteFill style={{ background: "#0b0f20" }}>
      <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }} camera={{ fov: 50, near: 0.2, far: 2400 }}>
        <Inner />
      </ThreeCanvas>
      {on.stickers ? <Stickers /> : null}
      {on.captions ? <Captions /> : null}
    </AbsoluteFill>
  );
};
