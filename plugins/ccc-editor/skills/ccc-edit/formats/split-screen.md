# Split Screen

The screen is split 50/50: the visuals on top, the client's talking-head video below, for the whole video.

**From Basic:** text hook Yes/No and its styles (Card, Paper, Glass Serif, Glass, TikTok Box, Color Block, Stacked), 7 caption styles, 6 fonts, brand color, Fast/Chill pacing.
**Locked:** the hook sits on the split line while the first sentence is said (1.6 to about 4 s), then the captions take the same spot (no hook: captions from the start). The camera is static, no zoom.
**Own elements:** the visuals of the top half (visual style Editorial, Interface or Classic, Light or Dark, Punchy or Calm). A horizontal recording is reframed during the build: a virtual camera follows the face with one fixed zoom, the head centered with room above it for the captions. The build prints `▶ Reframe … lice u N/M uzoraka`; when no face is found it uses a calm centered shot.

## What the design has to respect

- The scene is the top half, 1080 × 960. Every second of the video needs one, there is no moment without a visual.
- The speaker is right below, so the visual never shows them again (`principles.md` 119).
- Keep text below y 240, the app's top bar covers what is above.

## Judgment

- Same as Basic for Stacked hooks and Minimal captions (`formats/basic.md`).
- The engine picks the crop of the bottom half. Hair under the line is allowed (`! split: vrh kose …`). The check line `split: … obrve …` fails only when the face itself doesn't fit (filmed very close): a `[client]` line, the question is in SKILL.md Step 5.

## Extra changes

| Client says | Do |
|---|---|
| "show X at 0:20" / "change the visual about …" | `ccc at <name> 0:20` for the moment → change that scene (SKILL.md Step 4 "Changes") → build |
| "make it light / dark" | `ccc choices <name> top_style=light\|dark` → the designer adapts the grounds of the scenes → build |
| "the other style" | `ccc choices <name> visual_style=editorial\|interface\|classic` → a new design by the agent → build |
| "no internet stuff" / "only animations" | `ccc choices <name> web=off` → replace every `web-…` file that isn't from their links → build |
| "add real logos / photos" | `ccc choices <name> web=on` → `research.md` → put them into the scenes → build |
| "here's the link to the article I mention" | `ccc choices <name> links="<all their links, space-separated>"` (keep the old ones) → download from it → put it on the sentence → build |
| "don't show that photo" / "use a different one" | the next level in `research.md`, or their file with `ccc assets <name> --add` → swap it in that scene → build |
| "use this screenshot when I talk about X" | `ccc assets <name> --add "<path>" --note "X"` → look at its preview → put it in that scene → build |
| "where is this from?" | `<video>-sources.txt` next to the video, or `ccc report <name>` ("Real visuals used") |
| "put the hook somewhere else" / "zoom please" | fixed in Split Screen, offer Basic Edit if they want those options |
