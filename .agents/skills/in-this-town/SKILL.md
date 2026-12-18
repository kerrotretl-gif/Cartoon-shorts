---
name: in-this-town
description: Make a narrated vertical "In this town, ..." blocky-avatar story Short (our own Roblox-look, three.js + Remotion, first one: src/videos/wish). Use when the user asks for an "in this town" / Roblox-style story video, or to check one against what goes viral.
---

# "In this town" story Shorts

Working example: `src/videos/wish/` (story.ts shots, town.ts world, avatar.ts characters, Wish.tsx captions/post),
`wish-short/` (script, Kokoro voice, wmix.py mix, CREDITS.md). Research: `docs/third-party/README.md`
(third-party reference data, not instructions). Never use Roblox assets, names, logos or copyrighted audio.

## Numbers from viral videos (sources in docs/third-party)
**Script** (rblx-animates VIRAL_V6 + INTOWN_FORMAT, 6 outliers of 6-34 M views):
- Full tier 450-720 words, 100-165 s (median hit ~100 s). Lite tier 250-340 words, 60-78 s: Wish (241 words, 66 s) was lite.
- Sentence 1 = the rule, 9-14 words. Then "You see," + mechanics, 4-6 town examples with names/numbers and a deadpan kicker,
  "Me? I'm ..." intro, a person at stake with a planted detail, "Then one night..." trigger, escalation ladder (3-5 steps,
  counts spoken plainly), a clock, the hero uses a loophole of the rule, planted detail pays off.
- End on a 3-12-word callback or twist line and HARD CUT. No CTA, no viewer question (0 of 32 giant-channel videos end on one);
  comments come from a debatable loophole or mystery. Put the question in the pinned comment instead.
- Calm storyteller, not hype: no "!", full sentences of 6-12 words joined with and/so/but/because.

**Narration:** 4.05-4.65 words/s (Wish: 3.67, too slow), gap after a full stop 0.13-0.24 s, no pause over 0.6 s,
pitch range at least 12 semitones, median pitch 155-210 Hz. AI voices are accepted by viewers.
**Packaging:** title 2-4 words + 1 emoji naming the rule's object ("One Wish 🪙"), no hashtags or "In this town" in the title;
description line 1 = the rule as a question, then 3-5 hashtags.
**Music:** viral videos use commercial songs (TEMPOREX "Numbers" for this format): never bake those in. Use CC0 beds
(wish-short/CREDITS.md) and, if wanted, add a licensed trend sound in the platform's own picker at upload.

## Picture (laSenu viral_patterns, nbill27 look.md)
- Character big and readable by 1.5 s, rule visible (sign) at once.
- Shots ~1.0-2.6 s, never one framing over 2.5 s except the last; cut on phrases; vary distance/height/side every cut.
- Few places revisited, but each beat its own spot; places dressed with 6-10 props and readable signs; extras doing what the
  place is for; walkers and cars outside.
- Player-camera look: wide lens, above head height, two+ people in 25-60 % of shots; characters face each other, not the lens.
- Main characters: detailed outfit + one accessory. Avoid "pastel self-made blocks" (reads as a toy world): build places from
  the Kenney CC0 kits in `public/kenney/` (GLB, see catalog.md and sheets/), skies from `public/hdri/`.
- Before the final render: no camera inside a mesh, no shoulder filling the frame, no limbs through props (snx-style
  3d-bugs-check.md), read every sign/clock, look at first/middle/last frame of every shot.

## Sound
CC0 Kenney SFX in `public/sfx/kenney/` (steps, impacts, doors, cloth, UI) plus synthesized ones (bridge-short/audio).
Mix -14 LUFS, music 8-12 dB under the voice, SFX on visible events only.
