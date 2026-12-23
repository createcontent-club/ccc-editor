# Designing the visuals of one video

You design and animate the visuals for this one video, from scratch, out of what the person says. Every scene is a small React component that Remotion renders. The engine gives you exact word times, the material, a safe area, a check with pictures, and a template as a spare for every scene, so you can be bold: nothing you write can stop the video.

The bar: someone who scrolls past should think a designer spent two days on this video. Two clients who pick the same style must never get videos that look alike.

## 1. Order of work

```
ccc transcript <name> --words  what is said, every word with its id (w14:First)
ccc idea <name>                style, brand color, cards dealt for this video, what this client already got
ccc scene-assets <name>        paper, noise, the speaker cut out, people from the photos cut out, logos, photos, clips → look at every picture it names (clips: 12 frames with their second)
write plan.json                idea + moments (section 3)
ccc visuals <name> --set <files>/plan.json
ccc scenes <name>              for every scene: length, safe area, when each word is spoken
write <files>/scenes/<Scene>.tsx, one file per scene
ccc scenes <name> --check      compiles, renders 5 frames per scene, measures → look at every picture
fix, check again (ccc scenes <name> SceneA SceneB --check: only those, 10 frames each, so you see the movement between beats)
```

`<files>` is the full path that `ccc idea` prints after `files:`. Write and edit your files only there: anywhere else the client is asked to click "Allow" and the edit stops. The pictures and material you look at are where the commands say. Do not run `ccc build` or `ccc export`: the main session does that after you.

## 2. The idea comes first

Read the whole transcript and write one sentence for yourself: what does this video claim, and what changes for the viewer? Then find ONE visual idea that carries it from the first frame to the last: an object or place that starts incomplete and ends whole, or that is used for everything the person explains.

- Style Classic: the idea is the choice of pictures and the way you look at them (section 6), not an invented object. Write it as one sentence too.
- Think of three ideas, keep the one where the picture explains the sentence without sound.
- `ccc idea` deals cards: world, steps, opening, motion, ground. They are there so videos differ. Take one of each dealt set and make it specific to this subject. If the speech clearly wants another world, take it, but never one this client had recently.
- Show what the sentence DOES, not its nouns. "Thousands apply" is a wall of applications with one accepted, not an icon of a form. "Swim lanes" is a pool.
- True content only. Use words, numbers, names and examples from the speech or from the material. Example content inside a screen (a row in a table, a message) follows from what is said, stays plain, and never contains an invented result, price, quote or client name.
- **The speaker is never on screen twice.** In Split Screen and in Dynamic scene 2 the real speaker is right below, so the visual never shows them again: no cutout, portrait, eyes, thumbnail of their video or strip of their frames (`me-*`, `mec-*`, `talk-*`, `f00..f11`, `shot-*`, `Portrait`). Show the thing they talk about, other people or the real material. Those files are only for full screen scenes (Dynamic `4`), where they are strong. The check reports it as `[must]`.
- **A frame of the speaker is never a profile picture,** in any style, format or scene. Whoever comments, writes, follows or owns an account on screen is somebody else: `Face` with `i` 1 to 30. A client does not comment on their own video. Only a profile photo the client sent as a file may stand next to their own name.
- Real material first. When the video is about a real person, company, product or event, its photos, clips, headlines and logos carry the scenes: the person is seen when the name is said, and most scenes hold something real. The style decides how it is held (a printed photograph, a clipping, a post in an app, a paused video), not whether it is there. A clip or photo that is small (under about 700 px) stays small on screen: inside a phone, a post, a printed picture, never stretched over the frame.
- When the material contradicts the speech (another place, date or number), do not put the disputed fact on screen. Show the event itself and name the difference in your reply.
- Steps, principles, reasons: never a card that says "Step 1". Show progress through the idea (the "steps" card).
- One idea is not one picture: inside the same world, every scene has its own composition, scale and camera. No layout twice in one video.

## 3. The plan

```json
{"idea": {"line": "one sentence: the idea that carries the video", "world": "atlas", "steps": "long-sheet", "opening": "pull-back", "motion": "desk-camera", "ground": "ink", "style": "editorial"},
 "items": [
  {"from": "w0", "kind": "custom", "why": "what the picture shows and why it fits these words", "look": "composition in a few words, for memory",
   "data": {"scene": "OpenMap", "sfx": [{"at": "w4", "name": "mouse-click-1"}]},
   "fallback": {"kind": "key", "data": {"line1": "Short line", "icon": "zap"}}},
  {"from": "w14", "kind": "custom", "why": "…", "look": "…", "data": {"scene": "Route"}, "fallback": {"kind": "headline", "data": {"words": ["Two robots", "in one"]}}}
 ]}
```

- A moment runs from its `from` word to the next moment's `from` word. Length: 2.5 to 7 seconds, with something new on screen about every 2 seconds, on a word. Fewer, richer scenes beat many short ones: about one scene per 4 to 5 seconds of video.
- **Split Screen:** the scene is the top half (1080×960) for the whole video. Every second needs a scene.
- **Dynamic:** every moment also has `"scene"`: `2` = top half with the speaker below, `4` = full screen 1080×1920, `1` with `"kind": "talk", "data": {}` = the speaker alone (about 2.5 s, use it to breathe; on "but" or "however" 0.8 to 2 s, so the picture leaves and only the face makes the turn). Mostly 2, a 4 for the strongest two to four thoughts, never two 4s in a row.
- `fallback` is a template used only if your scene breaks. Simple ones: `key` {line1, line2?, icon?}, `headline` {words: [..]}, `stat` {value, label}, `checklist` {items: [{text, at}]}. Icons: clock, calendar, chart, money, users, message, mail, target, zap, check, x, search, star, video, lock, gift, lightbulb, filter, link, send, file, play, comment, question.
- `idea.world`, `steps`, `opening`, `motion`, `ground` hold the card names you used (your own word is fine when you left a card). Write down what the video really does, because the next video avoids it.
- `sfx` (Dynamic only, three to six in the whole video, only on a real physical event): `mouse-click-1`, `bleep-1`, `digital-counter-1` (with `"dur"`). The counter sound only where digits really run up on screen, exactly as long as they run; a number that is printed, typed or uncovered gets `bleep-1` or nothing.
- Never use the long dash character in any text.

### Moments that come back in almost every video

What each of them has to do. How it looks is yours, and different every time.

- **The hook changes phrase by phrase.** Split the spoken hook into its phrases, find the key word of each (a number, a name, the concrete thing) and change the picture ON that word: "Meta just added" / "four new features" / "to Instagram". Every brand named in it is seen in it. A picture that only settles and stands is not enough.
- **A comparison keeps both sides in the frame.** Each side's numbers and faces stand with that side and land on their word, and the losing one steps back. Or the same object turns from A into B on the word. Never two separate scenes, never a lone "6x".
- **A claim with a number about somebody real is shown with its source:** the page or post that says it, the figure marked on the word. No such material: the words carry it, draw nothing that looks like proof. Red only for confirmed facts.
- **One sentence of a page is the picture, not the page.** The camera moves to it from the first frame, it ends big and whole in the middle of the safe area, the rest of the page fades to about 20%, the marker runs over the spoken words. The site's icon and name may stand above it.
- **A search is performed:** the field with its grey placeholder, the query typed on its word, the suggestions, the right one picked.
- **What happens in a window of its own is shown alone:** writing an email is only that email window, whole, then its result. A button that is on screen gets pressed on the word and changes to its done state.
- **"Comment KEYWORD":** first the offer with its real contents, from the first words about it (its pages, its sections, the steps of this very video). Then the platform's own comment field: a viewer's photo (`Face` with `i`, never the speaker), the keyword typed in capitals on the word, the send button. It stays to the last frame.
- **"Follow":** the platform's own Follow button, tapped on the word, turning into "Following".
- **The last picture stays to the last frame.** Nothing leaves at the end.

## 4. A scene file

```tsx
import React from 'react';
import {Fit, Ground, Sheet, Draw, Svg, INK, CURVE, abs, k, keys, mix, serif, useAsset} from 'ccc-kit';
import type {SceneProps} from 'ccc-kit';

export const Scene: React.FC<SceneProps> = ({t, dur, cue, acc}) => {
  const open = k(t, cue('w14') - 0.1, 0.6);            // 0 → 1, starts just before the word
  return (
    <>
      <Ground color="#E7E2D8" t={t} />                  {/* background runs to the edges */}
      <Fit box={[0, 0, 900, 640]} t={t} dur={dur}>      {/* everything that matters lives in Fit */}
        <Sheet w={900} h={640}>…</Sheet>
      </Fit>
    </>
  );
};
```

- File name = scene name = `data.scene` (`OpenMap.tsx`), and the component is always exported as `Scene`. Import only from `react` and `ccc-kit`, plus your own `./common` for parts shared between scenes.
- `t` = seconds since the scene started, `dur` = its length, `acc` = brand color, `cue('w14')` = the moment that word is spoken. Everything is a pure function of `t`: no state, timers, CSS transitions, `Math.random` (use `rnd(i)`).
- The canvas is 1080 wide; top half 960 high, full screen 1920.
- **Safe area.** `<Fit box={[x, y, w, h]} t dur push={0.018} top={y} low={0.5}>` scales its `box` (your own coordinates: x, y, width, height of ALL content in it) into the safe area of that scene and adds a very slow push. Draw at natural size, let `Fit` place it. Outside `Fit` only the ground and things that are meant to run off the edge (a long film strip, a wall, a crop of a page): give those `data-ccc-bleed=""` (it covers everything inside that element). With a camera (`Cam`) do the framing yourself: the part being talked about ends inside the area `ccc scenes` prints.
- The engine draws the text hook (first seconds) and the captions on the split line, y 910 to 1010, with their own backing. Do not draw captions and do not darken the bottom for them. In the check pictures you see both.
- **The safe area limits what must be READ. It is not the size of the picture.** Photos, video frames, walls, pages, lists and app surfaces run past it and off the frame edges; words, numbers and faces stay inside.
- Faces: keep the whole head in the crop, eyes in the upper half of the frame.
- Size inside the area: after `Fit` scales, the words the viewer must read are at least 40 px, supporting text 28 px. Few words. Leave air: content fills about two thirds of the safe area, not all of it.

- **Camera and movement are smooth.** Whatever moves or grows does it through a transform: `Crop` with a changing `at`, `Photo` `push`, `Fit`, `Pt`, `Cam`, `glide`, `scale()`. Never animate `left`, `top`, `width`, `height` or `objectPosition`: the browser rounds them to whole points, so a slow zoom on a picture shakes. The build measures it and says "slika se trese".

### The kit

Time: `k(t, at, len, curve)` 0→1 · `keys(t, [[start, 0], [at, value, len], …])` a value that travels through several stops · `mix(a, b, p)` · `typed(text, t, at, cps)` · `press(t, at)` · `CURVE.out | move | soft | over | lin`.
Type: `serif(size)`, `sans(size, weight)`, `ui(size, weight)` (spread into style) · `abs(x, y, w, h)` for a place that does not change · `glide(x, y, w, h)` for the same thing while it moves.
Paper world: `Ground`, `Sheet` (lift 0..1), `Mark` (highlighter behind words), `Draw` (a line being drawn, inside `Svg`), `Odometer` {value, p, size, color, font: "serif" | "ui"} (digits that roll), colors `INK PAPER DESK RED`.
Screen world: `Cursor`, `Caret`, `ClaudeMark`.
Camera: `Cam` {x, y, s, r, cx, cy}: world point (x, y) lands at screen point (cx, cy) at scale s.
Material: `Portrait` {w, h, color, zoom} (cutout on brand color), `Clip` {f, w, h, from, pos, r} (muted video that fills its frame; `from` = second of the clip, `pos` = CSS object-position), `Photo` {f, w, h, t, push, pos, bw, r}, `Crop` {f, iw, at: [x, y, width], w, h, r, bw} (part of a picture in its own pixels; change `at` over time for a slow zoom or pan; `iw` = its real width from the material list; use it to cut away watermarks, subtitles, page chrome), `Hi` {box: [x, y, w, h], at, w, p, c} (highlighter over a line of a real page, child of that `Crop` with the same `at` and `w`; several lines: `bars([box, box, …])` gives their strips without overlap), `Cut` {f: "cut-….png", w, rim, bw, flip} (a person cut out of a photo, with a white scissor edge or `rim={false}`; where the photo ended the body ends in a straight line, so hide that edge behind something), `Logo` {f, w, h, white, black}, `useAsset()` for any file: `<Img src={a('me-2.png')} />`. `Talker` (the cutout SAYS a line: run `ccc scene-assets <name> --talk w12-w20` first and paste the line it prints; `at` = the first word of that range). `me-N` black and white, `mec-N` color, `fNN.jpg` face frames.

Also exported: `Img`, `useFont(family, file)`, `HOOK_FONT`, `rnd(i)`. A name that is not in this list does not exist.

Check the material before you use it: a site's watermark, burned-in subtitles or somebody else's text must be cropped out of the frame; a screenshot must really show what its file name says.

People (users, clients, a crowd): never cartoon faces, never the round grey user icon. Interface: `Face` (real profile photos; the same number is the same person through the whole video, give each a normal name). Editorial: paper silhouettes, cut out photos, printed crops of real faces (`Face` with `r={0}` inside a crop). They are stand-ins: no claims next to them that sound like a real customer's review or result.

### The Interface kit (style Interface)

Everything is drawn in app POINTS, exactly as in the real app, and enlarged once. `<Screen t tone="dark|light" at={[x, y]}>` is the root (font, out-of-focus ground from the video; `at` = which part of it, change it per scene). Inside it `<Pt t dur h={219} rx ry rz z fx fy push>`: a canvas 300 points wide and `h` high that fits the safe area by itself (top half `h` 219, full screen up to 440). `rx`, `ry` up to 5 = slight camera tilt; `z`, `fx`, `fy` = zoom on a point. No `Fit` around it.
Type: `tx(size, weight, color, lineHeight)`; 13 to 17 for app text, 18 to 21 titles, 40 to 55 for the one big number; below 12 nothing. Weight 400 to 600 only. Colors: `LT` / `DK` {bg, group, ink, mut, dim, line, fill, blue, green, red}, `pal(tone)`.
Surfaces: `Panel` {x, y, w, h, r, tone, glass, solid} · `Win` {x, y, w, h, title, url, tone, right} (Mac window, content under a 38 bar) · `Phone` {x, y, s, h, bg, tone, time} (screen 390 x 844, `h` = how much of it) · `StatusBar`.
Parts: `Face` {i 1..30 or f, s, r (corner radius, 0 = square photo), ring "story" or color, off} · `Ico` {n, s, c, w} (Phosphor icons, PascalCase names, w regular | bold | fill) · `IG` {n heart | comment | send | save | reel} · `AppIcon` {s, bg} · `Switch` {p} · `Segment` {opts, at, w} · `Btn` {c, h, fs, down} · `Tag` {c, fs, dot} · `Tap` {x, y, p, o} (finger; `p={press(t, hit)}`) · `Notif` {w, h, icon, title, text, time} · `Comment` {w, face, name, time, text, sub, right} · `ChatHead` {w, face, name, user} · `Bubble` {me, tone} · `ReelView` {w, h, face, user, text, likes, comments, like, ui} · `Area` {w, h, pts, p, c, id} (line chart that draws itself) · `Num` {v, pre, post, dec}.
Motion: `rise(p)` (spread into style: arrives from a light blur) with `p = k(t, at, 0.45, CURVE.ios)`. Rows of a list are whole: choose the row height so that whole rows fill the panel.
Material for it: `wall-dark.jpg`, `wall-light.jpg`, `shot-1..4.jpg` (upright stills of the speaker, only in full screen scenes; above the real speaker a "your video" screen shows its subject, its text or a waveform).

### The Classic kit (style Classic)

`Pic` {f, size: [w, h], t, dur, x, y, w, h, r, view, drift, from, until, play, o, bw, shadow}: a picture or clip that always fills its frame. `size` = its real size from the material list. `view={[[time, cx, cy, z, len], …]}` is the way of the camera over it: cx, cy = the point of the picture (0 to 1) in the middle of the frame, z = 1 just fills it. Two entries = one slow move. `drift` = the slow push through the scene. For clips `from` = second of the clip, `until` = the second where it stands still (before a cut or burned-in text in the source), `play` = the second of the SCENE when it starts to move (until then its first frame stands). The cut times of every clip are printed by `ccc scene-assets`: keep `from` to `until` inside one shot. Default frame 1080 x 960.
Children of `Pic` and `Page` are drawn in the picture's OWN pixels and travel with it: `Focus` {box: [x, y, w, h] or a list of such boxes, p, dark, round} (light on one or several parts, the rest darkens; for several parts use ONE `Focus` with a list, two of them darken twice) · `Lines` {lines: [{box, at, len}, …], t, c, page, rest, dimAt, o} (the page fades, each line comes back and the marker runs over it at its time; take the boxes as `ccc scene-assets` prints them, one per line of text, the strips never touch each other, `page` = the color of the site's background).
`Page` {f, size, t, dur, view: [[time, row, len], …], page, text: [left, right], y, h, at}: a screenshot as a sheet, its text column set into the safe area by itself; `row` = the pixel row of the screenshot that stands in the middle (or at height `at`). Under a photo in a full screen scene: `y` and `h` = the part of the frame it fills. Put `Plain` under it.
`Reply` {t, word, at, send, acc, face, y}: the comment field at the end, `face` = 1 to 30, a viewer, the word is typed at `at` and sent at `send`.
`Plain` {tone, color} and `Haze` {f, dim} (the same picture out of focus) are grounds · `Name` {p, x, y} small label on dark glass · `fade(t, at, len, out)` a dissolve inside one scene · `lit(p, low)` spread into style: a picture that waits dimmed and is lit when it is named · `marker(acc)` the brand color light enough to read through.

Build everything else yourself with divs and SVG: that is where the design is.

## 5. What separates designed from generated

**Composition**
- One hero per scene, clearly the largest thing. Decide what the eye sees first, second, nothing third.
- Use scale with courage: crop into an object, let one word or number be five times larger than the rest. Not everything centered in the middle at medium size.
- Never a small card floating on a pale background, never rows of icon plus label, never a lone sentence that repeats the caption.
- Objects have material and real parts: a folder has a tab and a paper inside, a window has the controls that program has. Two or three true details, no decoration.
- At most three colors: ground, ink, brand color. The brand color marks what matters and nothing else. Check contrast against the actual ground.
- Shadows: one close and one far, soft, same light in the whole video. No glow outlines, no gradient text, no colored blobs. Glass only as an app surface over a picture, emoji only inside a message somebody typed.

**Motion**
- The first frame is already a picture: the hero is there at `t = 0`. No fade up from empty.
- Something happens ON the word, because of the word: cut, turned, filled, crossed out, moved. Start 0.05 to 0.15 s before it.
- Physical causes: a cursor clicks and then the panel opens; the pencil moves and then the line exists.
- Move one thing at a time, others hold still. Ease with `CURVE.out` for arrivals, `CURVE.move` for camera and travel. `CURVE.over` only for small things.
- Nothing pops from scale 0, nothing just fades in and stays, nothing already on screen resets when the next beat starts.
- Values stay continuous: chain with `keys`, never switch a value with `t > x ? a : b` unless it is hidden.
- Text sets once and stays readable at least 0.8 s before the scene ends.
- Follow the whole path of everything that moves. It never crosses a face or a word: a frame that travels over a list goes under the text, an arm swings on the free side.
- A cursor or a new object comes in from the side edge. Below y 900 it would show from behind the caption.
- A number that rolls through a window is drawn twice, clipped at the edge (dark inside, light outside), so the window is never empty.

**Across the video**
- Scenes change by hard cut (Classic: a soft dissolve). The object may carry over (same place, new state), but then size or crop changes clearly.
- Alternate: close and wide, dense and empty, still and moving, light and dark ground if the style allows.
- Neighbours differ in at least two of: scale (close, medium, wide), surface (photo, light, dark), position (left, right, low, full), angle (straight, tilted). At most four scenes in a video are an object floating on a soft ground, never two in a row. Put the pictures of all scenes side by side with the text covered: can you tell them apart?
- The last scene closes the idea: the object is complete, or the thing the viewer should do is done on screen.

## 6. Styles

**Editorial.** Printed matter. Serif for what is said loud, small sans for the rest. Paper, ink, pencil, scissors, photographs in black and white, people and things cut out by hand (the speaker's own cutout only in a full screen scene, never above the real speaker). Light comes from the top left. No interface parts unless the subject is a screen, then it is shown as a printed figure.
**Interface.** Real app screens, filmed. `Pt` always fits its canvas into the safe area, so a video built only with `Panel` in `Pt` becomes the same floating card twenty times. In more than half of the scenes the surface or the photo fills the frame edge to edge (drawn directly in `Screen`, with `data-ccc-bleed`), and only the controls, words and numbers sit in `Pt` on top of it. No empty grey placeholder bars that wait for a word: show the picture until the value is spoken. The viewer must think it is the actual product: comments sheet, chat, calendar, screen time, payments dashboard, automation canvas, inbox, browser window. Pick the app where the spoken thing really happens and use ITS layout, not a card with a label. Real people (`Face`), real rows, real states; a finger or cursor causes the change. White or near black surfaces with a hairline and soft shadow on the out-of-focus ground, light and dark scenes alternate, slight tilt that settles. Brand color only on the active thing. Forbidden, because it looks childish: drawn people, a flat field of color behind white cards, weight 700 and up, bounce, home-made icons, giant labels, more than one accent color per scene. No serif, no paper, no pencil.

**Classic.** Only the pictures of what is being said, quietly. The photo, clip, page or post IS the scene; you choose the right one, the right crop and where the light goes. This section wins over section 5 where they differ.
- One picture, large: edge to edge, or two or three upright ones side by side when two or three things are named. Never a small picture on an empty ground, never a drawn illustration, cutout collage, paper, icon row or headline of your own.
- Every sentence gets the picture of exactly that thing. Order of choice: a real clip of it, a photo of it, the line of the page that says it. If you have no picture for a sentence, light another part of the picture that is up. A picture may return only with a clearly different crop.
- Words on screen: only what is printed in the picture, and a short `Name` for a person, product or place the viewer cannot recognize. No sentences.
- What moves: ONE slow thing at a time. A push or a travel of 1.2 to 2 s with `view`, a dissolve of 0.4 s, light with `Focus` or `lit`, the marker with `Lines`. No slides, no pops, no spins, no shake, no fast zoom, nothing that bounces. The first scene starts on the subject itself, whole and sharp.
- Scenes dissolve into each other by themselves (0.35 s; the engine does it, do not animate an entrance). For a hard cut put `"cut": true` in the item's `data`. The old scene keeps running for those 0.35 s: a clip needs that much clean footage after its end, or `until`.
- The change on the word is a change of light, crop or picture. Something new about every 2 seconds is still the rule, only soft.
- A screenshot never stands whole and unread: `Page` with one to three marked phrases (a phrase that breaks over two lines is still one), at most one page scene in four. In a full screen scene the phrases come in the first 1.5 s, or the page takes at most a third of the frame: faded text that waits is an empty half. The marked words must be what is being said at that moment.
- Interface parts only when the speech is about an app, or for the comment field (`Reply`) and Follow button at the end: from the Interface kit, still, one calm action.
- Sound (Dynamic): only where something is really pressed or sent, so one or two in the whole video, or none.
- Full screen scenes (1080 x 1920): an upright picture fills the frame; wide pictures stand two or three on top of each other edge to edge, the named one lit; a page may fill it. Never stretch one wide photo into a full screen so that its subject is cut.

`examples/editorial.tsx`, `examples/interface.tsx` and `examples/classic.tsx` (next to this file) show the level of finish and how the kit is used. Read the one for your style for craft only: its pictures (loupe on a contact sheet, newspaper notice, magazine cover, report table, comments sheet, automation canvas, a photo that shows two forms) belong to that video and must not appear in yours.

## 7. Checking

Look at every picture from `--check` as if somebody else made it. For each scene: Is the first frame already good? With no sound, do I know what is being said? Is the hero big and whole, inside the green line? Can I read every word on a phone? Is anything touching, overlapping by accident, cut, or empty? Does it look like another scene of this video, or like a template? Fix what fails; a scene that is only "fine" gets a second try with a different composition, not more details. Two or three rounds are normal.

Lines printed with `!` are measurements: "van sigurne zone" = outside the safe area, "isečen" = cut, "sitan tekst" = too small, "poluprazan" = half empty. Fix them unless the picture shows it is intended. "Pod gornjom trakom" = text above y 240, where Instagram draws its own bar.
