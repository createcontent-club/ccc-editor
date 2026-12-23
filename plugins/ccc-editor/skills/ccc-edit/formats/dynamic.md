# Dynamic Edit

The talking-head video that keeps moving: the whole video switches between four scenes, always with a hard cut on a word.

**From Basic:** text hook Yes/No and its styles (Card, Paper, Glass Serif, Glass, TikTok Box, Color Block, Stacked), 7 caption styles, 6 fonts, brand color, Fast/Chill pacing, camera zoom/static (the zoom only exists in scene 1).
**Locked:** the hook position follows the opening scene. Scene 1: under the captions, or above the head when a card stands under the captions from frame 0. Scene 2: on the split line, the captions start after it.
**Own elements:** the four scenes, the visuals (visual style, Light or Dark, motion, `web`, `links`, client files: like Split Screen) and sound effects (`sfx`, on by default).

## The four scenes

| Scene | On screen | Captions |
|---|---|---|
| **1 · Speaker** | the speaker full frame (zoom on cuts), alone (`talk`) or with a small card under the captions | under the chin |
| **2 · Split** | the visual on top (1080 × 960), the speaker below, exactly like Split Screen | on the split line |
| **3 · Full screen media** (templates only) | real photos, footage and b-roll, no speaker. The engine refuses anything else here | under the picture, on a dark see-through box |
| **4 · Full screen** | the whole 1080 × 1920 for a designed scene, an app, a page or an animation, no speaker | none, the screen speaks for itself (`principles.md` 73) |

Designed scenes use 2 and 4, plus `talk` in 1 (`design.md` section 3).

- **The video opens in scene 1 or 2,** never in 3 or 4, and the first scene lasts at least until the hook ends. The subject has a strong picture: open in 2. The hook is the speaker's own claim or story: open in 1.
- **The speaker is the anchor:** on screen (scenes 1 and 2) at least about 60% of the video. Alone (`talk`) about 2.5 s, at most 5 s for an opinion or a lesson.
- **Change the scene on meaning,** on the first word of a phrase. At most 3 changes in 6 s, never two 4s in a row.
- **A turn ("But", "However") can be `talk` for 0.8 to 2 s:** the visual leaves, only the face stays (`principles.md` 83).

## Sound effects

Only on real events, from the CCC library: a riser and hit on the end of the hook, a soft click on scene changes, and the sound of what happens on screen. No music, the voice stays on top, the mix stays at -14 LUFS. Designed scenes name their own (`sfx` in `design.md` section 3). Template moments get them by themselves from `at` on the word. The build prints `✓ zvučni efekti: N · …`.

## Judgment

- Same as Basic for Stacked hooks and Minimal captions (`formats/basic.md`).
- Scene 2 crops the speaker like Split Screen (`! split: vrh kose …` is allowed). `split: … obrve …` fails only when the face doesn't fit (very close to the lens): plan without scene 2 and tell the client in one line.
- In the review also check that a scene-1 card never covers the face.
- The check line `dynamic: scene (s) {…}` must pass.

## Extra changes

The rows of `formats/split-screen.md` work here too, except the last one. Also:

| Client says | Do |
|---|---|
| "more of me" / "less visuals" | more `talk`, fewer scene 4 moments → build |
| "more visuals" / "it feels slow" | a scene on sentences with something concrete, shorter `talk` → build |
| "no sounds" / "add sound effects" | `ccc choices <name> sfx=off\|on` → build |
| "no zoom" / "zoom please" | `ccc choices <name> camera=static\|zoom` → build (the zoom exists only in scene 1) |
| "put the hook somewhere else" | the hook follows the opening scene: open in the other one (1 or 2) if the content allows it |
