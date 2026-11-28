# Dynamic Edit

The client's talking-head video that keeps moving: the whole video switches between three scenes, always with a hard cut. It is Basic Edit and Split Screen joined into one format.

**From Basic:** text hook Yes/No and its styles (TikTok Box, Color Block, Stacked; no Editorial Serif), 4 caption styles, 4 fonts, brand color, Fast/Chill pacing, camera zoom/static (the zoom only exists in scene 1).
**Set by this format (locked):** the hook position follows the opening scene (scene 1: under the captions; scene 1 that opens with a card: above the head, so the card stands under the captions from frame 0; scene 2: on the split line, captions start after it). Scene changes are always hard cuts on a word.
**Own elements:** the four scenes below, the visuals (Dark or Light `top_style`, `web`, `links`, client files: exactly like Split Screen), and **sound effects** (`sfx`, on by default).

**Sound effects** (engine/ccc/sfx.py, automatic, no plan needed): only the moments that matter, from the CCC library: a riser + hit landing exactly on the end of the hook, a soft click on every scene change, and the real sound of what appears (a notification, a new incoming message, a checklist tick, a number counting, typing, a button). Nothing on plain entrances or slides, no music. The voice stays on top and the mix stays at -14 LUFS. The build prints `✓ zvučni efekti: N · …` with every sound and why. Plan the events with `at` on the word (notifications, messages, checklist items, `stat` value, comment `typing`) and the sounds land on them by themselves.

**Planning = the Split Screen planning + one scene per moment.** Read `formats/split-screen.md` for everything about visuals: real assets first and the research step, the story map, the visual plan rules, every kind and its data, client files. Read `../principles.md` before planning. This file adds the scene layer and wins where it differs.

## The three scenes

| Scene | On screen | Captions | Visual space |
|---|---|---|---|
| **1 · You + card** | the speaker full frame (zoom on cuts); a small card under the captions, over the body, with a soft black shadow from the bottom of the screen | under the chin (the 0.24 rule, follows the framing) | the card: from under the captions to the bottom safe line (~370 px tall on a normal framing) |
| **2 · Split** | exactly Split Screen: visual on top (1080×960), speaker below (no zoom); a soft black shadow from the line upward so the captions stand out over any visual | fixed on the split line (960) | the full Split Screen top half (keep text below y 240: the top Instagram bar covers it) |
| **3 · Full screen media** | ONLY real images, footage, b-roll (photo, video, image, spotlight, mediatext, lowerthird, breaking, compare): the stage centered (y 480–1440), edge to edge, no speaker | fixed under the stage (1440), on a black see-through box | the same stage as scene 2 |
| **4 · Full screen animation** | the whole screen is the canvas for UI, pages and animations: the element whole, never cut, in the middle of the screen; a real app is shown in its own colors edge to edge (Instagram white, a story black, Claude beige) as one piece with no card frame; pages and graphics sit on our premade background; no speaker | **none** (principles.md 73: the screen speaks for itself; the words still count for every check) | a UI part as a big card (`fit` component) or the whole device (`frame: "device"`) |

Scenes 2 and 3 use the same stage, so every template looks the same in both. Every moment in the plan gets `"scene": 1 | 2 | 3 | 4`. A scene-1 moment with only the speaker is `{"from": "w…", "scene": 1, "kind": "talk", "why": "…"}` (no data).

**What fits the scene-1 card:** `stat`, `key` (icon + 1–2 short lines), `logo`, `search`, `notify` with ONE notification, `headline` at most twice per video (big text over the speaker, `principles.md` 81; never in scenes 2–4, where it would stand on an empty background), and the **proof kit**: `reels`, `igheader`, `payments`, `comment` (the CTA field), `follow`, `balance`, `profiles`, `pill`, `hire` (see `formats/split-screen.md`; `outliers`, `calendar`, `define`, `audience` need scene 2, 3 or 4). In a wide shot where the head sits low and there is no room under the captions, the engine puts scene-1 cards ABOVE the head, close to it (`[info] širok kadar … IZNAD GLAVE`). The references put real proof under the captions on almost every concrete noun (`principles.md` 74): prefer a kit card over `talk` whenever the sentence names a real number, result, client or video, and the true value is known. Everything else has small text on a card (lists, flows, charts, chats, apps, screenshots, photos, clips): scene 2 or 3. The engine refuses other kinds in scene 1 (`[must]`). When the speaker sits low or very close in the frame (less than 300 px under the captions), the card goes lower, over the chest into the bottom UI zone (down to y 1700, `[info] krupan kadar …`); only when even that leaves less than 300 px does the engine move the card to scene 2 by itself (`[info]` line).

## Which scene, moment by moment

Ask what the moment needs: the speaker's face, the visual, or both.
- **Scene 1 `talk`:** the face carries it: a personal story, an opinion, emotion, a joke, direct address ("you"), the ask in the CTA, short transitions. It is the anchor of the video: come back to the speaker after a run of visuals.
- **Scene 1 card:** a short fact that supports what the speaker says while the face still matters: the number they say (`stat`, label first, value on the word), the tool or brand they name (`logo`), one takeaway or punch phrase with its icon (`key`), one notification, a search query. Enter on the first word of its phrase; give it at least ~1.5 s.
- **Scene 2 split:** the default for visuals that need space while the speaker stays present: frameworks and processes (`flow`, `steps`, `versus`, `checklist`), charts, chats, apps doing what is said, screenshots and news, photos with name tags, real clips, `faceoff`, `pillars`, the story kit.
- **Make it concrete first** (`principles.md` 64): a tip, feature or framework step is shown where it happens (Instagram stories/story/reel/dm/inbox/insights, payments, the tool), not as an icon card. At most 2 icon-led moments per video in scenes 2/3.
- **Phone app screens** (Instagram insights, profile, inbox, stories, story, reel, dm): they fill the stage edge to edge; scene 3 shows the whole screen in the middle of the video frame, scene 2 keeps the top of the stage white under the Instagram bar. A screen with important numbers at its top reads best in scene 3.
- **Desktop apps are small on a phone** (a chat with its input and reply, a week calendar, a terminal, a code editor): the whole window shows ~15 px text and `zoom` on a part barely helps. When the geometry check prints `[aim] … sitan tekst` on an `app` moment, show the same thing readably instead: the app's `card` with `center: true` (a skill and its steps, an approval), the kit `calendar` card for a week plan, the real page with marks (`screenshot`) for instructions, or a phone app (Instagram, iPhone) which is drawn big.
- **Scene 4 full screen animation:** an app or phone UI acting out what is said, a page/screenshot, a custom `scene` animation, when it needs the whole screen to read. The engine refuses UI or pages in scene 3 (`[must]`).
- **Scene 3 full screen media:** the visual IS the moment and the face adds nothing for a few seconds: real footage of the subject, a payoff number or reveal, a page or app close-up to read, a `scene` animation. At most ~3.5 s at a time, then back to the speaker (scene 1 or 2). A still image in scene 3 is a `spotlight` (a landscape picture fills the stage edge to edge, a portrait the full stage height; the point lands as `title` on its word): `image` and `photo` draw a small card there, which reads as an empty screen (`[aim]`). A one-sentence page in scene 4 is `news` with `layout: "center"`; highlight 1 to 3 spoken words at a time, a long highlight wraps badly (`[aim]`). Scene 2 → scene 3 with the same template continuing reads as "look closer".

**Opening (the hook):** decided with `principles.md` 30–35, then:
- the video's subject has a strong visual (real footage, a person, a comparison, a product) → **scene 2** with the hero visual, the hook sits on the line;
- the hook is the speaker's own claim, opinion or story → **scene 1**: `talk` (or a card that appears when the hook ends), the hook sits under the captions.
- **Hook + card** (`principles.md` 82): when the hook names something real (a brand, a person, a number, a result) and the video opens in scene 1, the first card starts at `w0` and is on screen from frame 0: the hook moves ABOVE the head (Petar 22.11.) and the card stands in its usual place under the captions. Only when there is no room above the head does the hook stay under the captions; then a compact card stands under the hook (`[info] … kartica ispod hooka …`) and rises under the captions when the hook ends, and a bigger card waits for the hook to end. Tell the mini story of the first thought with more scene-1 moments inside the hook, each `"swap": true` (any kind, same frame, a flash instead of an entrance): e.g. `logo` Meta → `pill` "Meta One" on its word → `logo` Instagram on "Instagram". Compact kit cards (`igheader`, `pill`, `comment`, `balance`, `profiles`, `hire`, one `notify`) fit even a tight space under the hook; when nothing fits, the card waits for the hook to end.
- Never scene 3 or 4 first. The first scene lasts at least until the hook ends (~3.4 s); the engine refuses an earlier change. If the check prints `hook (moment 1, talk): prva tvrdnja pominje …`, the hook names something real: open in scene 2 with it.

**Rhythm:**
- Change the scene on meaning, on the first word of a phrase, never on a timer. A scene usually holds 2–6 s; a scene shorter than ~1.5 s is a blink (`[aim]`).
- Something new at least every ~5 s (`principles.md` 37): the speaker alone (`talk`) is ~2.5 s typically and at most ~5 s (an opinion or a lesson); longer gets a card or a scene 2 visual on the sentence that brings something new (`[aim]`, `principles.md` 74). A moment may be as short as 0.8 s.
- When an idea comes back, its card may come back identical: `{"from": "w140", "callback": "w38"}` copies the moment that starts at w38 (same kind, scene and data, already built, no re-entrance); add `data` with only what changed (`{"value": "$41,000"}`: the number counts from the old value to the new one). It does not count as a repeat (`principles.md` 79). The same pattern per item of a list (title, proof, face) is fine.
- **A swap in the same frame** (`principles.md` 78): a comparison side A → side B, problem → promise: the second moment gets `"swap": true` (same kind right after the first, same scene). The first does not leave, the second is there at once with a short flash and its numbers shown directly. Example: `igheader` @khaby00, then on the word for the other side `{"kind": "igheader", "swap": true, "data": {"handle": "hormozi", …}}`.
- **A turn by subtraction** (`principles.md` 83): a sentence that starts with "But" / "However" gets `talk` (only the face, 0.8 to 2 s), then the next visual; the engine flags a visual that stays over the turn (`[aim] obrt …`).
- **Short full screen** (`principles.md` 84): scene 4 holds 1 to 2.8 s (an `app` that keeps moving may stay longer); a scene-1 card 0.8 to 3.5 s (`[aim]`).
- **Fast montage of results** (`montage`, scene 3 for photos/clips, scene 4 for pages): `{"items": [{"file", "at"?}, …3 to 8], "title"?: {"text", "at"}}`, one real proof per shot, 0.2 to 0.6 s each, hard cuts with a short punch; for "the result", "all of these", a list of wins. Only real material the research found.
- No ping-pong: at most 3 scene changes in 6 s. Hold a scene while one thought lasts.
- The speaker is on screen (scenes 1 + 2) at least ~60% of the video (`[aim]`).
- All Split Screen variety rules still apply to the visuals (never the same template twice in a row, no two similar-looking moments in a row in the same scene, real material first).
- When meaning allows, put a scene change on a jump cut: the hard cut hides the jump.

**CTA:** the offer as `resource` (scene 2, the speaker asks for the comment while it is on screen), then the `comment` moment in scene 2 or 3 (`principles.md` 28, 43).

## Plan format

```json
{"items": [
  {"from": "w4",  "scene": 1, "kind": "talk",  "why": "the hook is his own claim, the face sells it"},
  {"from": "w22", "scene": 1, "kind": "stat",  "why": "the number he says, while he still talks to camera", "data": {"label": "a month", "value": "$100", "at": "w24"}},
  {"from": "w31", "scene": 2, "kind": "flow",  "why": "the process needs space; he stays present", "data": {"nodes": [{"icon": "money", "label": "Small start"}, {"icon": "trending", "label": "Grows", "at": "w36"}]}},
  {"from": "w48", "scene": 3, "kind": "video", "why": "the real footage is the payoff, 3 s full screen", "data": {"file": "web-clip-launch.mp4", "start": 2}}
]}
```
The example shows the FORMAT only: its order, kinds and scenes are not a pattern.

`ccc visuals <name> --set <plan.json>` prints every moment with its scene (`S1`/`S2`/`S3`) and the format's own lines: `[must]` fix before the build, `[aim]` at most 2 revisions (SKILL.md Step 4), `[info]` only tells you what the engine did. The build check line `dynamic: scene (s) {…}` must pass.

## Judgment

- Same as Basic for Stacked hooks and Minimal captions (`formats/basic.md`).
- Scene 2 crops the speaker like Split Screen (`! split: vrh kose …` is allowed). `split: … obrve …` fails only when the face itself doesn't fit (very close to the lens): plan without scene 2 (scenes 1 and 3 only) and tell the client in one line.
- Review before export: like Split Screen, the build stops with `CCC_REVIEW_NEEDED`; the sheet shows the whole frame of every visual moment. Check the card in scene 1 never covers the face and every visual reads on a phone.

## Extra changes

| Client says | Do |
|---|---|
| "more of me" / "less visuals" | more `talk` and scene-1 cards, fewer scene 3 moments → `ccc visuals …` → build |
| "more visuals" / "it feels slow" | scene-1 cards or scene 2 on sentences with something concrete, fewer long `talk` runs → build |
| "show X at 0:20" / "change the visual about …" | edit that moment (kind and scene) → `ccc visuals …` → build |
| "make it light / dark" | `ccc choices <name> top_style=light|dark` → build |
| "no sounds" / "add sound effects" | `ccc choices <name> sfx=off|on` → build |
| "no zoom" / "zoom please" | `ccc choices <name> camera=static|zoom` → build (the zoom exists only in scene 1) |
| "put the hook somewhere else" | the hook follows the opening scene: open in the other scene (1 ↔ 2) if the content allows it |
