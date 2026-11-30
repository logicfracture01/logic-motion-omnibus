#!/usr/bin/env node
/**
 * OMNIBUS — a deliberately over-stuffed logic-motion demo.
 *
 * Uses every layer type (solid, shape, text, image, video, precomp, audio,
 * null, adjustment, camera, particles), every shape kind (rect, ellipse,
 * polygon, star, line, path), every effect, both matte modes, masks, parents,
 * blends, markers, expressions, trim paths, repeaters, text animators,
 * text-on-path, motion blur, posterize time, guide/solo layers and a camera
 * with depth of field.
 *
 *   node omnibus.mjs             # build + stills
 *   node omnibus.mjs --video     # build + stills + MP4
 *   node omnibus.mjs --fast      # 640x360 stills/video
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  addEffect,
  addLayer,
  addMarker,
  addMask,
  createProject,
  makeComp,
  makeLayer,
  setExpression,
  setKeyframe,
} from "./vendor/logic-motion/src/project.js";
import { renderStill, renderVideo } from "./vendor/logic-motion/src/render.js";
import { FFMPEG, RSVG, missingTools } from "./vendor/logic-motion/src/ffmpeg.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const fast = args.has("--fast");
const video = args.has("--video");
const dir = path.join(here, "omnibus");
const W = fast ? 640 : 960;
const H = fast ? 360 : 540;
const FPS = 30;
const DUR = 10;
const FONT = "Arvo";
const BODY = "DejaVu Sans";
const MONO = "Droid Sans Mono";

if (fs.existsSync(path.join(dir, "project.json"))) fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

const toolsMissing = missingTools();
const canMakeAssets = toolsMissing.length === 0;
const run = (bin, argv, label) => {
  const r = spawnSync(bin, argv, { encoding: "utf8" });
  if (r.status !== 0) {
    const tail = (r.stderr || r.stdout || "").trim().split("\n").slice(-3).join("\n");
    throw new Error(`${label} failed: ${tail}`);
  }
};

/* ------------------------------------------------------------------ assets */

const textureJpg = path.join(dir, "texture.jpg");
const plateMp4 = path.join(dir, "plate.mp4");
const musicWav = path.join(dir, "music.wav");
const fxWav = path.join(dir, "fx.wav");

if (canMakeAssets) {
  const textureSvg = path.join(dir, "texture.svg");
  const lines = [];
  for (let x = 0; x <= 1700; x += 85) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="960"/>`);
  for (let y = 0; y <= 960; y += 85) lines.push(`<line x1="0" y1="${y}" x2="1700" y2="${y}"/>`);
  fs.writeFileSync(textureSvg, `<svg xmlns="http://www.w3.org/2000/svg" width="1700" height="960">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="70%">
      <stop offset="0" stop-color="#24305c"/>
      <stop offset="0.55" stop-color="#0d1226"/>
      <stop offset="1" stop-color="#04050b"/>
    </radialGradient>
    <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#66ccff" stop-opacity="0.55"/>
      <stop offset="0.5" stop-color="#ff3366" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#ffcc00" stop-opacity="0.42"/>
    </linearGradient>
    <filter id="noise" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="11"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>
  <rect width="1700" height="960" fill="url(#bg)"/>
  <g stroke="#66ccff" stroke-opacity="0.16" stroke-width="1">${lines.join("")}</g>
  <g fill="none" stroke="#ff3366" stroke-opacity="0.35">
    <circle cx="1290" cy="220" r="150" stroke-width="2"/>
    <circle cx="1290" cy="220" r="240" stroke-width="1"/>
    <circle cx="300" cy="760" r="190" stroke-width="1.5"/>
    <circle cx="300" cy="760" r="90" stroke-width="2"/>
  </g>
  <rect x="900" y="580" width="760" height="380" fill="url(#sweep)" opacity="0.5"/>
  <rect width="1700" height="960" filter="url(#noise)" opacity="0.10"/>
</svg>`);
  const texturePng = path.join(dir, "texture.png");
  run(RSVG, ["-o", texturePng, textureSvg], "rsvg-convert texture");
  run(FFMPEG, ["-y", "-hide_banner", "-v", "error", "-i", texturePng, "-frames:v", "1", "-q:v", "4", textureJpg], "ffmpeg texture jpg");
  fs.rmSync(texturePng, { force: true });

  run(FFMPEG, [
    "-y", "-hide_banner", "-v", "error",
    "-f", "lavfi", "-i",
    `gradients=size=1280x720:rate=${FPS}:c0=0x0b1024:c1=0x1b2140:c2=0x66ccff:c3=0xff3366:nb_colors=4:x0=70:y0=70:x1=1210:y1=650:speed=0.012:duration=${DUR}`,
    "-vf", "eq=brightness=-0.10:saturation=0.7",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p",
    plateMp4,
  ], "ffmpeg plate");

  const pad =
    "0.055*sin(2*PI*55*t)+0.045*sin(2*PI*82.41*t)" +
    "+0.032*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*0.07*t))" +
    "+0.020*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*1.5*t))" +
    "+0.014*sin(2*PI*440*t)*(0.5+0.5*sin(2*PI*3*t))";
  run(FFMPEG, [
    "-y", "-hide_banner", "-v", "error",
    "-f", "lavfi", "-i", `aevalsrc=${pad}:d=${DUR}:s=48000`,
    "-af", `aecho=0.8:0.6:60|120:0.3|0.18,lowpass=f=2800,afade=t=in:st=0:d=1,afade=t=out:st=${DUR - 1.6}:d=1.6`,
    "-c:a", "pcm_s16le", musicWav,
  ], "ffmpeg music");

  const g1 = "((t-3.2)/0.26)";
  const g2 = "((t-6.5)/0.26)";
  const g3 = "((t-9.0)/0.28)";
  const h1 = "((t-3.2)/0.34)";
  const h2 = "((t-6.5)/0.34)";
  const h3 = "((t-9.0)/0.2)";
  const whoosh =
    `0.30*(2*random(0)-1)*(exp(-${g1}*${g1})+exp(-${g2}*${g2})+0.8*exp(-${g3}*${g3}))` +
    `+0.11*sin(2*PI*880*t)*(exp(-${h1}*${h1})+exp(-${h2}*${h2}))` +
    `+0.07*sin(2*PI*1320*t)*exp(-${h3}*${h3})`;
  run(FFMPEG, [
    "-y", "-hide_banner", "-v", "error",
    "-f", "lavfi", "-i", `aevalsrc=${whoosh}:d=${DUR}:s=48000`,
    "-af", "highpass=f=260,lowpass=f=6500,afade=t=in:st=0:d=0.2,afade=t=out:st=9.2:d=0.8,alimiter=limit=0.9",
    "-c:a", "pcm_s16le", fxWav,
  ], "ffmpeg fx");
}

/* ----------------------------------------------------------------- project */

const project = createProject(dir, { name: "OMNIBUS", width: W, height: H, fps: FPS, duration: DUR });
const comp = project.comps[0];
const S = (n) => (n * W) / 960;
const T = (n) => (n * H) / 540;

comp.background = {
  type: "radial",
  stops: [
    { at: 0, color: "#141c36" },
    { at: 0.62, color: "#080a14" },
    { at: 1, color: "#030409" },
  ],
};
comp.vignette = { amount: 0.55, start: 0.4 };
comp.grain = { amount: 0.07, seed: 9 };
comp.effects = [{ type: "contrast", amount: 1.03 }];

const add = (spec, target = comp) => {
  const layer = makeLayer(project, target, spec);
  addLayer(project, target, layer);
  return layer;
};
const shape = (spec, target = comp) =>
  add({
    ...spec,
    type: "shape",
    anchor: spec.anchor ?? [Number(spec.width ?? 400) / 2, Number(spec.height ?? 400) / 2],
  }, target);
const text = (spec, target = comp) => add({ ...spec, type: "text" }, target);

for (const m of [
  { time: 0, name: "act1", color: "#66ccff" },
  { time: 3.2, name: "act2", color: "#ff3366" },
  { time: 3.55, name: "drop", color: "#ffcc00" },
  { time: 6.5, name: "act3", color: "#ffcc00" },
  { time: 6.85, name: "drop2", color: "#ff3366" },
  { time: 9.0, name: "outro", duration: 0.6, color: "#9fe8ff" },
]) addMarker(comp, m);

/* -------------------------------------------------------------- precomp orb */

const orb = makeComp(project.data, {
  id: "orb", name: "Orb", width: 360, height: 360, fps: FPS, duration: DUR,
});
orb.background = "none";
project.data.comps.push(orb);
addMarker(orb, { time: 0, name: "pulse", color: "#66ccff" });

const orbRing = shape({
  kind: "ellipse", name: "Orb ring", width: 306, height: 306,
  fill: "none", stroke: "#66ccff", strokeWidth: 3, linecap: "round",
  trim: { start: 0, end: 0 }, position: [180, 180], solo: true,
}, orb);
setKeyframe(orbRing, "shape.trim.end", 0, 0, "expoOut");
setKeyframe(orbRing, "shape.trim.end", 1.2, 100);
setExpression(orbRing, "transform.rotation", "t * -26");

const orbStar = shape({
  kind: "star", name: "Orb star", width: 150, height: 150, sides: 8, innerRadius: 0.46,
  fill: { type: "radial", stops: [{ at: 0, color: "#fff6c9" }, { at: 0.55, color: "#ffcc00" }, { at: 1, color: "#ff3366" }] },
  position: [180, 180], solo: true,
}, orb);
setExpression(orbStar, "transform.rotation", "t * 18");
addEffect(orbStar, "glow", { radius: 16, color: "#ffcc00", opacity: 0.8 });

const orbText = text({
  name: "Orb text", text: "O R B I T A L   S Y S T E M   ·   ",
  font: MONO, size: 15, color: "#9fe8ff", letterSpacing: 3, align: "center",
  path: "M -140 0 A 140 140 0 1 1 140 0 A 140 140 0 1 1 -140 0", pathOffset: 8,
  position: [180, 180], solo: true,
}, orb);
setExpression(orbText, "text.pathOffset", "t * 5");

shape({
  kind: "ellipse", name: "Orb guide", width: 340, height: 340, fill: "none",
  stroke: "#ffffff", strokeWidth: 1, position: [180, 180], guide: true,
}, orb);

/* ------------------------------------------------------------------ camera */

const camera = add({
  type: "camera", name: "Camera", start: 0, duration: DUR,
  camera: { zoom: 1000, focus: 1000, aperture: 7 },
  position: [W / 2, H / 2], z: 1000,
});
setKeyframe(camera, "camera.zoom", 0, 1000, "easeInOut");
setKeyframe(camera, "camera.zoom", 3.2, 1060, "easeInOut");
setKeyframe(camera, "camera.zoom", 6.5, 985, "easeInOut");
setKeyframe(camera, "camera.zoom", 10, 920);
setKeyframe(camera, "transform.position", 0, [W / 2, H / 2], "easeInOut");
setKeyframe(camera, "transform.position", 3.2, [W / 2 - 12, H / 2 - 8], "easeInOut");
setKeyframe(camera, "transform.position", 6.5, [W / 2 + 14, H / 2 + 6], "easeInOut");
setKeyframe(camera, "transform.position", 10, [W / 2, H / 2]);
setExpression(camera, "camera.focus", '1000 + (compLayer("Rig").transform.position[1] - 270) * 0.6 + 36 * sin(t * 0.5)');
setExpression(camera, "camera.aperture", "6 + 4 * sin(t * 0.6)");

/* --------------------------------------------------------------- atmosphere */

add({
  type: "solid", name: "Void", solid: { width: S(2600), height: T(1500), color: "#05060c" },
  anchor: [S(1300), T(750)], position: [W / 2, H / 2], start: 0, duration: DUR, z: -900,
});

if (canMakeAssets) {
  const plate = add({
    type: "video", name: "Plasma plate", src: "plate.mp4", fit: "cover",
    width: S(1720), height: T(970), blend: "screen", opacity: 0.34,
    start: 0, duration: DUR, z: -480, posterizeTime: 12,
  });
  setExpression(plate, "transform.opacity", "0.28 + 0.08 * sin(t * 0.7)");
}

const dust = add({
  type: "particles", name: "Dust", start: 0, duration: DUR,
  position: [W / 2, H / 2], z: -420,
  particles: {
    count: 230, seed: 11, life: 7.5, size: 2.6, sizeVariance: 0.7, opacity: 0.68,
    colors: ["#ffffff", "#9fe8ff", "#ffccff", "#ffcc00"],
    velocity: [0, -6], spread: 180, gravity: [0, 1.5], emitter: [0, 0],
    jitter: 1120, shape: "star", sides: 5, innerRadius: 0.4,
  },
});
setExpression(dust, "transform.rotation", "sin(t * 0.2) * 5");

shape({
  kind: "ellipse", name: "Guide ring", width: S(760), height: S(760), fill: "none",
  stroke: "#ffffff", strokeWidth: 1, position: [W / 2, H / 2], z: -400, guide: true,
});

/* ---------------------------------------------------------------- orbit rig */

const rig = add({
  type: "null", name: "Rig", anchor: [0, 0], position: [W / 2, H / 2],
  start: 0, duration: DUR, z: -300,
});
setKeyframe(rig, "transform.position", 0, [W / 2, H / 2], "easeInOut");
setKeyframe(rig, "transform.position", 3.2, [W / 2 + 22, H / 2 - 18], "easeInOut");
setKeyframe(rig, "transform.position", 6.5, [W / 2 - 16, H / 2 + 12], "easeInOut");
setKeyframe(rig, "transform.position", 10, [W / 2, H / 2]);
setExpression(rig, "transform.rotation", "4 * sin(t * 0.7)");

const ringA = shape({
  kind: "ellipse", name: "Ring A", width: S(344), height: S(344), fill: "none",
  stroke: "#66ccff", strokeWidth: 2.5, linecap: "round",
  trim: { start: 0, end: 0 }, position: [0, 0], z: -290, parent: rig.id,
});
setKeyframe(ringA, "shape.trim.end", 0.25, 0, "expoOut");
setKeyframe(ringA, "shape.trim.end", 1.5, 100, "easeOut");
setExpression(ringA, "transform.rotation", "-t * 24");
setExpression(ringA, "shape.trim.offset", "-t * 9");

const ringB = shape({
  kind: "ellipse", name: "Ring B", width: S(258), height: S(258), fill: "none",
  stroke: "#ff3366", strokeWidth: 2, dash: "2 13", linecap: "round",
  position: [0, 0], z: -285, parent: rig.id,
});
setExpression(ringB, "transform.rotation", "t * 31");
setExpression(ringB, "transform.scale", "[1, 0.8 + 0.2 * sin(t * 3.1)]");
setExpression(ringB, "transform.opacity", "0.55 + 0.35 * sin(t * 2.2)");

const hex = shape({
  kind: "polygon", name: "Hexes", width: S(190), height: S(190), sides: 6,
  fill: "none", stroke: "#9fe8ff", strokeWidth: 1.6,
  repeat: { count: 6, offset: [0, 0], rotation: 17, scale: [0.9, 0.9], opacity: 0.55 },
  position: [0, 0], z: -280, parent: rig.id,
});
setExpression(hex, "transform.rotation", "t * 13");
setExpression(hex, "transform.opacity", "0.4 + 0.16 * sin(t * 1.7)");

const blob = shape({
  kind: "path", name: "Blob", width: S(128), height: S(128),
  path: "M50 4 C76 4 96 24 96 50 C96 78 72 96 50 96 C28 96 4 76 4 50 C4 24 24 4 50 4 Z",
  fill: { type: "linear", angle: 40, stops: [{ at: 0, color: "#66ccff" }, { at: 1, color: "#ff3366" }] },
  position: [0, 0], z: -275, parent: rig.id,
});
setExpression(blob, "transform.rotation", "-t * 36");
setExpression(blob, "transform.scale", "[1 + 0.07 * sin(t * 4), 1 + 0.07 * cos(t * 4)]");

const sun = shape({
  kind: "star", name: "Sun", width: S(168), height: S(168), sides: 12, innerRadius: 0.56,
  fill: { type: "radial", stops: [{ at: 0, color: "#fff6c9" }, { at: 0.5, color: "#ffcc00" }, { at: 1, color: "#ff3366" }] },
  position: [0, 0], z: -270, parent: rig.id,
});
setExpression(sun, "transform.rotation", "t * 9");
setExpression(sun, "transform.scale", "1 + 0.05 * sin(t * 4.2)");
addEffect(sun, "glow", { radius: 22, color: "#ffcc00", opacity: 0.85 });
addEffect(sun, "innerShadow", { dx: 0, dy: 4, blur: 8, color: "#5a0f2a", opacity: 0.5 });

const planetA = shape({
  kind: "ellipse", name: "Planet A", width: S(34), height: S(34),
  fill: { type: "linear", angle: 30, stops: [{ at: 0, color: "#e9fbff" }, { at: 1, color: "#66ccff" }] },
  position: [0, 0], z: -265, parent: rig.id,
});
setExpression(planetA, "transform.position", "[cos(t * 1.1 + 0.5) * 235, sin(t * 1.1 + 0.5) * 168]");
addEffect(planetA, "glow", { radius: 8, color: "#66ccff", opacity: 0.9 });

const planetB = shape({
  kind: "ellipse", name: "Planet B", width: S(22), height: S(22), fill: "#ffcc00",
  position: [0, 0], z: -260, parent: rig.id,
});
setExpression(planetB, "transform.position", "[cos(t * 1.1 + 3.6) * 235, sin(t * 1.1 + 3.6) * 168]");
addEffect(planetB, "shadow", { dx: 0, dy: 3, blur: 5, color: "#000000", opacity: 0.6 });

/* --------------------------------------------------------------- act 1 text */

const title = text({
  name: "Title", text: "OMNIBUS", start: 0, duration: 3.7,
  font: FONT, size: S(132), weight: "bold", color: "#ffffff",
  letterSpacing: 6, align: "center", baseline: "middle",
  position: [W / 2, T(196)], z: 0, blend: "screen",
  motionBlur: { shutter: 0.7, samples: 6 },
  shadow: { color: "#000000", dx: 0, dy: 8, blur: 18, opacity: 0.55 },
  animators: [{
    basedOn: "characters",
    range: { start: 0, end: 100, offset: 0, ease: "easeOut" },
    properties: {
      position: [0, -112], rotation: 14, opacity: 0.04,
      scale: [0.62, 0.62], blur: 4, tracking: 3, color: "#66ccff",
    },
  }],
});
addEffect(title, "outline", { width: 2, color: "#66ccff", opacity: 0.55 });
addEffect(title, "glow", { radius: 12, color: "#66ccff", opacity: 0.45 });
addMarker(title, { time: 0.9, name: "in", color: "#66ccff" });
addMarker(title, { time: 1.5, name: "slam", color: "#ffcc00" });
setKeyframe(title, "text.animators[0].range.offset", 0.45, 0, "expoOut");
setKeyframe(title, "text.animators[0].range.offset", 1.55, 100);
setExpression(title, "transform.position", "[thisComp.width / 2 + wiggle(0.9, 3), 196 + sin(t * 2.2) * 2]");
setExpression(title, "transform.scale", "pow(1 + 0.28 * (1 - clamp((t - (marker.named(\"slam\") ? marker.named(\"slam\").time : 1.5)) / 0.35, 0, 1)), 2)");
setExpression(title, "transform.opacity", "clamp((t - 0.25) / 0.35, 0, 1) * clamp((3.3 - t) / 0.45, 0, 1)");

const subtitle = text({
  name: "Subtitle", text: "A LOGIC-MOTION OMNIBUS", start: 0, duration: 3.5,
  font: BODY, size: S(19), weight: "normal", color: "#9fe8ff",
  letterSpacing: 6, align: "center", baseline: "middle",
  position: [W / 2, T(292)], z: 12,
  animators: [{
    basedOn: "words",
    range: { start: 0, end: 100, offset: 0, ease: "easeOut" },
    properties: { position: [0, 16], opacity: 0, blur: 2, tracking: -2 },
  }],
});
setKeyframe(subtitle, "text.animators[0].range.offset", 0.9, 0, "expoOut");
setKeyframe(subtitle, "text.animators[0].range.offset", 2.1, 100);
setExpression(subtitle, "transform.opacity", "clamp((t - 0.9) / 0.6, 0, 1) * clamp(((marker.named(\"act2\") ? marker.named(\"act2\").time : 3.2) - t) / 0.4, 0, 1)");

const arc = text({
  name: "Arc", text: "KINETIC  ·  COMPOSITED  ·  DETERMINISTIC  ·  LOCAL", start: 0, duration: 3.5,
  font: MONO, size: S(19), color: "#66ccff", letterSpacing: 4, align: "center",
  path: "M -360 172 Q 0 54 360 172", pathOffset: 18,
  position: [W / 2, H / 2], z: 24,
});
setKeyframe(arc, "text.pathOffset", 0.3, 18, "easeOut");
setKeyframe(arc, "text.pathOffset", 3.1, -18);
setExpression(arc, "transform.opacity", "clamp((t - 1.1) / 0.7, 0, 1) * clamp(((marker.named(\"act2\") ? marker.named(\"act2\").time : 3.2) - t) / 0.5, 0, 1)");

const act1Grade = add({
  type: "adjustment", name: "Act 1 grade", start: 0, duration: 3.6, z: 900,
  effects: [
    { type: "brightness", amount: 1.04 },
    { type: "contrast", amount: 1.06 },
    { type: "tint", color: "#66ccff", amount: 0.09 },
  ],
});
setKeyframe(act1Grade, "transform.opacity", 0.1, 0);
setKeyframe(act1Grade, "transform.opacity", 0.7, 1);
setKeyframe(act1Grade, "transform.opacity", 3.2, 0.2);

/* ------------------------------------------------------- recurring precomp */

const orbLayer = add({
  type: "precomp", name: "Orb emblem", precomp: "orb", start: 0, duration: DUR,
  position: [W / 2, H / 2], z: -40, scale: [0.9, 0.9], blend: "screen",
});
setExpression(orbLayer, "transform.rotation", "sin(t * 0.5) * 4");
setExpression(orbLayer, "transform.opacity", "0.5 + 0.16 * sin(t * 0.9)");

/* --------------------------------------------------------------- act 2 grid */

for (let r = 0; r < 4; r++) {
  const row = shape({
    kind: "rect", name: `Grid ${r + 1}`, width: S(9), height: S(9), radius: S(2),
    anchor: [S(4.5), S(4.5)],
    fill: r % 2
      ? { type: "linear", angle: 0, stops: [{ at: 0, color: "#66ccff" }, { at: 1, color: "#ff3366" }] }
      : { type: "linear", angle: 90, stops: [{ at: 0, color: "#ffcc00" }, { at: 1, color: "#9fe8ff" }] },
    position: [S(64), T(150 + r * 70)], repeat: { count: 17, offset: [S(52), 0], opacity: 0.8 },
    start: 3.15, duration: 3.9, z: -190 + r * 4, opacity: 0.45, blend: r === 3 ? "multiply" : "normal",
  });
  setKeyframe(row, "transform.scale", 3.15 + r * 0.05, [0.2, 1], "expoOut");
  setKeyframe(row, "transform.scale", 3.7 + r * 0.05, [1, 1]);
  setExpression(row, "transform.opacity", `clamp((t - ${3.15 + r * 0.05}) / 0.5, 0, 1) * (0.25 + 0.2 * sin(t * 1.3 + ${r}))`);
}

const sweepLine = shape({
  kind: "line", name: "Sweep line", width: S(260), height: 2, anchor: [S(130), 1],
  stroke: "#9fe8ff", strokeWidth: 1.5, position: [S(130), T(330)],
  start: 3.3, duration: 3.7, z: -150, blend: "screen", opacity: 0.8,
});
setKeyframe(sweepLine, "transform.position", 3.3, [S(130), T(330)], "easeInOut");
setKeyframe(sweepLine, "transform.position", 6.8, [S(830), T(330)]);

/* --------------------------------------------------------- act 2 masks card */

if (canMakeAssets) {
  const card = add({
    type: "image", name: "Texture card", src: "texture.jpg", fit: "cover",
    width: S(660), height: T(360), position: [W / 2, H / 2],
    start: 3.3, duration: 3.7, z: 10, opacity: 0.95, blend: "overlay",
    masks: [
      { kind: "ellipse", mode: "add", width: 120, height: 70, feather: 34 },
      { kind: "rect", mode: "subtract", width: S(150), height: T(120), radius: S(48), offset: [-S(215), T(92)] },
      {
        kind: "path", mode: "intersect", width: S(940), height: T(560),
        path: "M50 0 L100 22 L100 78 L50 100 L0 78 L0 22 Z",
      },
    ],
    effects: [
      { type: "outline", width: 3, color: "#66ccff", opacity: 0.8 },
      { type: "innerShadow", dx: 0, dy: 6, blur: 12, color: "#000000", opacity: 0.7 },
    ],
  });
  setKeyframe(card, "masks[0].width", 3.3, 120, "expoOut");
  setKeyframe(card, "masks[0].width", 4.15, S(760));
  setKeyframe(card, "masks[0].height", 3.3, 70, "expoOut");
  setKeyframe(card, "masks[0].height", 4.15, T(430));
  setKeyframe(card, "transform.scale", 3.3, [0.92, 0.92], "expoOut");
  setKeyframe(card, "transform.scale", 4.2, [1, 1]);
  setExpression(card, "transform.rotation", "-2 + sin(t * 1.1) * 1.5");
}

/* ---------------------------------------------- act 2 alpha and luma mattes */

const wipeStar = shape({
  kind: "star", name: "Wipe Star", width: S(260), height: S(260), sides: 7, innerRadius: 0.48,
  fill: "#ffffff", position: [S(80), H / 2], start: 3.3, duration: 3.7, z: 15,
});
setKeyframe(wipeStar, "transform.position", 3.3, [S(80), H / 2], "easeInOut");
setKeyframe(wipeStar, "transform.position", 6.6, [S(880), H / 2]);
setExpression(wipeStar, "transform.rotation", "t * 70");

const matteTitle = text({
  name: "Matte title", text: "STRUCTURE", start: 3.3, duration: 3.7,
  font: FONT, size: S(92), weight: "bold", color: "#ffffff",
  letterSpacing: 5, align: "center", baseline: "middle",
  position: [W / 2, T(252)], z: 15, blend: "screen",
});
addEffect(matteTitle, "glow", { radius: 14, color: "#ffcc00", opacity: 0.6 });
matteTitle.matte = { source: wipeStar.id, mode: "alpha" };

const lumaText = text({
  name: "Luma Text", text: "SYSTEMS", start: 3.3, duration: 3.7,
  font: FONT, size: S(62), weight: "bold", color: "#ffffff",
  letterSpacing: 10, align: "center", baseline: "middle",
  position: [W / 2, T(352)], z: 12,
});
const banner = shape({
  kind: "rect", name: "Banner", width: S(520), height: T(92), radius: T(46),
  fill: { type: "linear", angle: 20, stops: [{ at: 0, color: "#ffcc00" }, { at: 0.55, color: "#ff3366" }, { at: 1, color: "#66ccff" }] },
  position: [W / 2, T(352)], start: 3.3, duration: 3.7, z: 12, blend: "screen",
});
addEffect(banner, "glow", { radius: 18, color: "#ffcc00", opacity: 0.7 });
banner.matte = { source: lumaText.id, mode: "luma" };
setExpression(banner, "transform.scale", "[1 + 0.015 * sin(t * 3), 1]");

/* ------------------------------------------------------------- effect chips */

const chipFx = [
  ["blur", { amount: 2.5 }],
  ["shadow", { dx: 3, dy: 3, blur: 4, color: "#000000", opacity: 0.7 }],
  ["glow", { radius: 7, color: "#66ccff", opacity: 0.9 }],
  ["brightness", { amount: 1.5 }],
  ["contrast", { amount: 1.9 }],
  ["saturation", { amount: 2 }],
  ["hue", { degrees: 120 }],
  ["grayscale", { amount: 1 }],
  ["sepia", { amount: 1 }],
  ["invert", { amount: 1 }],
  ["tint", { color: "#ffcc00", amount: 0.7 }],
  ["grain", { amount: 0.55, seed: 4 }],
  ["outline", { width: 2.5, color: "#ffffff", opacity: 0.9 }],
  ["innerShadow", { dx: 2, dy: 3, blur: 4, color: "#000000", opacity: 0.8 }],
  ["posterize", { levels: 3 }],
];
const palette = ["#ff3366", "#ffcc00", "#66ccff", "#9fe8ff", "#ff8a3d", "#c46bff", "#33ffaa", "#ffffff"];
chipFx.forEach(([type, params], i) => {
  const chip = shape({
    kind: "rect", name: `FX ${type}`, width: S(38), height: S(38), radius: S(9),
    anchor: [S(19), S(19)], position: [S(132 + i * 52), T(468)],
    start: 4.55 + i * 0.035, duration: 2.4, z: 90,
    fill: {
      type: "linear", angle: 35 + i * 9,
      stops: [{ at: 0, color: palette[i % palette.length] }, { at: 1, color: palette[(i + 3) % palette.length] }],
    },
  });
  addEffect(chip, type, params);
  setKeyframe(chip, "transform.scale", 4.55 + i * 0.035, [0.2, 0.2], "backOut");
  setKeyframe(chip, "transform.scale", 4.95 + i * 0.035, [1, 1], "easeOut");
  setExpression(chip, "transform.rotation", `${i * 9 - 30} + sin(t * 2.4 + ${i}) * 7`);
});

text({
  name: "FX caption", text: "EVERY EFFECT", start: 4.6, duration: 2.3,
  font: MONO, size: S(11), color: "#8b8ba7", letterSpacing: 6,
  align: "center", baseline: "middle", position: [W / 2, T(507)], z: 90,
});

const act2Grade = add({
  type: "adjustment", name: "Act 2 grade", start: 3.2, duration: 3.8, z: 920,
  effects: [
    { type: "hue", degrees: -22 },
    { type: "saturation", amount: 1.16 },
    { type: "brightness", amount: 1.04 },
    { type: "contrast", amount: 1.07 },
  ],
});
setKeyframe(act2Grade, "transform.opacity", 3.2, 0);
setKeyframe(act2Grade, "transform.opacity", 3.8, 1);
setKeyframe(act2Grade, "transform.opacity", 6.5, 0.15);

/* ---------------------------------------------------------------- act 3 fx */

const signalRings = shape({
  kind: "ellipse", name: "Signal rings", width: S(470), height: S(470),
  fill: "none", stroke: "#ffcc00", strokeWidth: 1.8, linecap: "round",
  trim: { start: 0, end: 0 },
  repeat: { count: 4, offset: [0, 0], rotation: 11, scale: [1.12, 1.12], opacity: 0.55 },
  position: [W / 2, H / 2], start: 6.5, duration: 3.5, z: -60, blend: "lighten",
});
setKeyframe(signalRings, "shape.trim.end", 6.5, 0, "expoOut");
setKeyframe(signalRings, "shape.trim.end", 7.6, 100);
setExpression(signalRings, "transform.rotation", "-t * 28");

const signalSparks = add({
  type: "particles", name: "Signal shards", start: 6.5, duration: 3.5,
  position: [W / 2, H / 2], z: -110, posterizeTime: 15,
  particles: {
    count: 270, seed: 23, life: 2.2, size: 3.4, sizeVariance: 0.8, opacity: 0.85,
    colors: ["#ffcc00", "#ff3366", "#66ccff", "#ffffff"],
    velocity: [0, -190], spread: 155, gravity: [0, 55], emitter: [0, 0],
    jitter: 520, shape: "rect", rotation: 0,
  },
});
setExpression(signalSparks, "particles.rotation", "t * 40");

const bigText = text({
  name: "Big text", text: "SIGNAL", start: 6.5, duration: 3.5,
  font: FONT, size: S(152), weight: "bold", color: "#ffffff",
  letterSpacing: 8, align: "center", baseline: "middle",
  position: [W / 2, T(236)], z: 0, blend: "screen",
  motionBlur: { shutter: 0.75, samples: 7 },
  shadow: { color: "#000000", dx: 0, dy: 10, blur: 22, opacity: 0.6 },
  animators: [{
    basedOn: "characters",
    range: { start: 0, end: 58, offset: 0, ease: "easeOut" },
    properties: {
      position: [0, -132], rotation: -14, opacity: 0.03,
      scale: [0.55, 0.55], blur: 5, tracking: 6, color: "#ffcc00",
    },
  }, {
    basedOn: "characters",
    range: { start: 58, end: 100, offset: 0, ease: "easeOut" },
    properties: { position: [0, -20], opacity: 0.5, tracking: 2 },
  }],
});
addEffect(bigText, "outline", { width: 2.5, color: "#ffcc00", opacity: 0.75 });
addEffect(bigText, "glow", { radius: 18, color: "#ff3366", opacity: 0.6 });
setKeyframe(bigText, "text.animators[0].range.offset", 6.55, 0, "expoOut");
setKeyframe(bigText, "text.animators[0].range.offset", 7.6, 58);
setKeyframe(bigText, "text.animators[1].range.offset", 6.8, 0, "easeOut");
setKeyframe(bigText, "text.animators[1].range.offset", 8.1, 42);
setExpression(bigText, "transform.position", "[thisComp.width / 2 + wiggle(1.2, 4), 236 + sin(t * 2.3) * 5]");
setExpression(bigText, "transform.scale", "pow(1 + 0.35 * (1 - clamp((t - (marker.named(\"drop2\") ? marker.named(\"drop2\").time : 6.85)) / 0.3, 0, 1)), 2)");

const signalSub = text({
  name: "Signal sub", text: "CARRIER LOCKED  ·  CHANNEL 02  ·  ALL SYSTEMS NOMINAL",
  start: 6.8, duration: 3.2,
  font: MONO, size: S(16), color: "#ffcc00", letterSpacing: 5,
  align: "center", baseline: "middle", position: [W / 2, T(312)], z: 14,
});
setExpression(signalSub, "transform.opacity", "clamp((t - 7.0) / 0.5, 0, 1) * (1 - clamp((t - (marker.named(\"outro\") ? marker.named(\"outro\").time : 9.0)) / 0.6, 0, 1))");

const endCard = text({
  name: "End card", text: "LOGIC-MOTION\nMOTION GRAPHICS FOR MACHINES THAT THINK",
  start: 8.85, duration: 1.15,
  font: BODY, size: S(22), color: "#cfd6ff", letterSpacing: 2,
  lineHeight: 1.55, maxWidth: S(560), align: "center", baseline: "middle",
  position: [W / 2, T(430)], z: 20,
  shadow: { color: "#000000", dx: 0, dy: 4, blur: 10, opacity: 0.7 },
});
setExpression(endCard, "transform.opacity", "clamp((t - 8.95) / 0.35, 0, 1) * (1 - clamp((t - 9.55) / 0.4, 0, 1))");

const act3Grade = add({
  type: "adjustment", name: "Act 3 grade", start: 6.5, duration: 3.5, z: 940,
  effects: [
    { type: "posterize", levels: 7 },
    { type: "sepia", amount: 0.16 },
    { type: "contrast", amount: 1.08 },
    { type: "brightness", amount: 1.03 },
  ],
});
setKeyframe(act3Grade, "transform.opacity", 6.5, 0);
setKeyframe(act3Grade, "transform.opacity", 7.1, 1);

/* --------------------------------------------------------------- soundtrack */

if (canMakeAssets) {
  const music = add({
    type: "audio", name: "Music", src: "music.wav", duration: DUR,
    volume: 0.55, fadeIn: 0.5, fadeOut: 1.4,
  });
  setKeyframe(music, "audio.volume", 0, 0.55);
  setKeyframe(music, "audio.volume", 3.1, 0.45);
  setKeyframe(music, "audio.volume", 3.5, 0.8);
  setKeyframe(music, "audio.volume", 6.5, 0.48);
  setKeyframe(music, "audio.volume", 6.9, 0.85);
  setKeyframe(music, "audio.volume", 9.0, 0.7);
  setKeyframe(music, "audio.volume", 10, 0.4);

  const fx = add({
    type: "audio", name: "FX", src: "fx.wav", duration: DUR,
    volume: 0.6, fadeIn: 0.2, fadeOut: 0.8,
  });
  setExpression(fx, "audio.volume", "0.55 + 0.1 * sin(t * 3)");
}

project.save();

const layerCount = project.data.comps.reduce((n, c) => n + c.layers.length, 0);
console.log(`built ${path.relative(process.cwd(), project.file)}`);
console.log(`  ${project.data.comps.length} comps · ${layerCount} layers · ${chipFx.length} effects on chips · ${comp.markers.length} markers`);
console.log(`  assets: texture=${fs.existsSync(textureJpg)} plate=${fs.existsSync(plateMp4)} music=${fs.existsSync(musicWav)} fx=${fs.existsSync(fxWav)}`);

if (!canMakeAssets) {
  console.log(`missing ${toolsMissing.join(", ")}; install ffmpeg + librsvg to render`);
  process.exit(0);
}

const progress = (p) => {
  if (p.frame % 15 === 0 || p.frame === p.total) {
    process.stderr.write(`\r  frame ${String(p.frame).padStart(4)} / ${p.total}`);
  }
};

for (const [at, name] of [[1.6, "ignition"], [5.2, "structure"], [8.7, "signal"]]) {
  const still = await renderStill(project, comp, { at, out: path.join(dir, `frame-${name}.png`) });
  console.log(`still ${path.basename(still.out)}`);
}

if (video) {
  const out = path.join(dir, "omnibus.mp4");
  const result = await renderVideo(project, comp, {
    out,
    crf: fast ? 27 : 20,
    preset: "veryfast",
    jobs: fast ? 2 : 3,
    onProgress: progress,
  });
  console.log(`\nvideo ${path.relative(process.cwd(), result.out)} · ${result.width}x${result.height} · ${result.frames} frames · ${(result.size / 1024 / 1024).toFixed(2)} MB`);
} else {
  console.log("built stills only; pass --video for the MP4");
}
