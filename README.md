> [!NOTE]
> **Archived.** OMNIBUS now ships with the engine at
> [logic-motion/examples/omnibus](https://github.com/logicfracture01/logic-motion/blob/main/examples/omnibus.mjs),
> with the reference render in `docs/omnibus/`. This repository is kept as a
> standalone snapshot that vendors logic-motion.

# OMNIBUS

**Ten seconds. Every feature.**

A deliberately over-stuffed motion graphics demo built with
[**logic-motion**](https://github.com/logicfracture01/logic-motion) — the
CLI-first compositor for agents. One 10-second piece, three acts, 57 layers,
2 precomps, 6 markers, 15 effects, and a camera you can feel.

[**▶ Watch the 10-second render**](media/omnibus.mp4)

| IGNITION | STRUCTURE | SIGNAL |
| :---: | :---: | :---: |
| ![Ignition](media/frame-ignition.png) | ![Structure](media/frame-structure.png) | ![Signal](media/frame-signal.png) |
| 0:00 – 0:03 | 0:03 – 0:06 | 0:06 – 0:10 |

## The film

| | |
| --- | --- |
| Format | 960 × 540, 30 fps, 10 s |
| Comps | 2 (`main` + a looping orb precomp) |
| Layers | 57 across both comps |
| Markers | 6 named markers, read by expressions |
| Effects | 15, one chip per effect |
| Audio | 2 synthesized tracks, volume keyframes + expression |
| Pipeline | JSON project → SVG frames → `rsvg-convert` → `ffmpeg` |

**IGNITION** opens on a void, a slow plasma plate and a depth-of-field orb
while the title snaps in character by character. **STRUCTURE** builds a
perspective grid, a masked card, an alpha-matted star, a luma-matted banner
and a row of fifteen effect chips. **SIGNAL** collapses into repeating rings,
shards, motion-blurred type and a final card.

## Everything in the box

- **Layer types** — solid, shape, text, image, video, precomp, audio, null,
  adjustment, camera, particles.
- **Shape kinds** — rectangle, ellipse, polygon, star, line and freeform path.
- **Effects** — blur, shadow, glow, brightness, contrast, saturation, hue,
  grayscale, sepia, invert, tint, grain, outline, inner shadow and posterize.
- **Compositing** — alpha and luma mattes, masks with add / subtract /
  intersect modes, blend modes, adjustment grades, grain, vignette.
- **Animation** — keyframes and easings, expressions with markers, parenting,
  trim paths, repeaters, text animators and text on a path.
- **Camera** — 2.5D depth, depth of field, motion blur and posterize time.
- **Workflow** — guide layers, solo layers, named markers, per-layer
  in-points and speeds, motion-blur subframes.
- **Audio** — music and FX mixed from volume keyframes, fades and an
  expression.

## Run it

Requirements: Node.js ≥ 18, `ffmpeg`, `rsvg-convert` (librsvg), and a couple
of fonts (`DejaVu Sans` for body copy).

logic-motion is vendored in `vendor/logic-motion/`, so there is nothing to
install:

```bash
node omnibus.mjs            # synthesize assets + render 3 stills
node omnibus.mjs --video    # also render media/omnibus.mp4 (300 frames)
node omnibus.mjs --fast     # 640 × 360 draft
```

All assets — the plasma plate, texture, music and FX — are synthesized
locally with `ffmpeg` and `rsvg-convert`, so the repo contains no binary
source media. Build output lands in `omnibus/` and is git-ignored. The
`media/` directory holds the reference render only.

`vendor/logic-motion/` is a snapshot of logic-motion v0.2.1
(commit `b28d447`); see `vendor/logic-motion/VENDOR.md` for how to update it.

## Project layout

```
omnibus.mjs               the entire project, one readable script
vendor/logic-motion/      snapshot of the engine (no install needed)
media/                    reference stills and the final MP4
.github/workflows/ci.yml  renders the stills on every push
```

The script is the documentation: every layer is created through the same
programmatic API an agent would use, with comments marking each act and each
feature.

## License

MIT © 2026 logicfracture01
