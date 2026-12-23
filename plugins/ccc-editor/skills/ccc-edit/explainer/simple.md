# Visual Explainer, style Simple: guide for the designer

**One line runs through the whole video and becomes every scene, and a small cast of simple figures acts out one idea.** The picture explains the sentence even with the sound off. No footage, no text hook: the drawing is the video.

Order of work: worksheet → the idea, the cast, the line's journey, the ending (section 3) → caption pages → `Video.tsx` (key times from words → the line's sets → cast positions and gestures → props → camera) → `--check`, look, fix, look again. Usually two rounds are enough.

## 1. Your commands

One per call, exactly in the form the brief gives you. `<name>` stands for the project name.

| Command | What it does |
|---|---|
| `ccc explainer <name>` | your worksheet: the client's choices, every word as `ID:word@start`, proposed caption pages, material, ideas this client already got |
| `ccc explainer <name> --set plan.json` | saves caption pages and emphasis, prints pages that break badly |
| `ccc explainer <name> --check` | draws the whole video as small frames, one every 0.5 s, and names broken code, a missing word or a missing picture. Read every sheet it prints |
| `ccc explainer <name> --check 3.2 7.9 12` | the same moments large (use it for the middle of transitions) |

## 2. What you write

**`<files>/plan.json`** (`<files>` is the folder in the `files:` line of the worksheet):

```json
{"idea": {"one": "one sentence: this is a story about ... that ...", "follows": "the thing or person followed", "loop": "how the end leads into frame one"},
 "pages": ["w5-w9|w10-w12", "w13-w15"],
 "emphasis": ["w8", "w14-w15"]}
```

A page is a range of word ids, `|` starts the second line. Words that were cut are not in the worksheet; a page may skip them. Captions are drawn by the engine from this plan, never by you.

**`<files>/scenes/Video.tsx`**, one file, the whole video:

```tsx
import { BRAND, END, ENDING, SECONDS, T } from './voice';
import { E, floor, lineAt, LineKey, Person, POSE, sag, Stage, Thread } from 'ccc-explainer-simple';

const L = (at: number, dur: number, to: LineKey['to'], spread = 0): LineKey => ({ at, dur, to, spread });
const LINE = [L(T('w7'), 0.8, () => sag(1060, 90))];
export const Video = () => (
  <Stage>{(t) => (<>
    <Thread pts={lineAt(t, () => floor(1060), LINE)} />
    <Person id="you" t={t} x={540} y={1060} s={1.2} pose={POSE.stand} level={1} tone="ink" />
  </>)}</Stage>
);
```

- **Time comes only from words:** `T("w12")` is the start of a word in the finished video, `END("w12")` its end, `SECONDS` the length. Never type seconds of the video: the cut can still change and the drawing must follow it.
- `./voice` is written by the engine. Never create or change it. Other imports: `react`, `remotion`, `lucide-react`, `@remotion/paths`.
- The theme, the captions, the font and the voice are already inside `Stage`.
- The last scene follows `ENDING`: `kind` is `follow`, `comment`, `link` or `none`, `word` is the text on it. The client chose it. If the voice says something else ("comment GUIDE" while the menu says Follow), draw what is said and report it.
- All text on screen is in the language of the video.

The complete finished example is `examples/explainer-simple.tsx`. Read it once for how it is put together. Never reuse its story, its order of scenes or its main object: two clients must not get the same video.

## 3. Finding the story

A viewer decides in two seconds and mostly watches without sound. So the picture has to *be* the argument. The work is translation: from what is said to something physical that can sag, open, fill up, change hands.

### The one idea

Read the whole script and finish this sentence: "This is a story about ___ that ___." Look for the hidden physical thing:

| The script is about | Physical idea |
|---|---|
| attention, rewards, praise, money | a disc that changes hands: whoever gets it grows |
| a difference between two kinds of people | the same body, solid or outline. Something drains out of the false one |
| access, authority, sales | a room, and who is inside |
| pressure, culture, burnout | something everyone stands on that gives way or lifts |
| habits, compounding | stairs or a curve; one small step repeated |
| truth nobody wants to see | a box that looks solid until you see inside; an eye that opens |
| confusion, complaints, overthinking | a tangle in the line that is later untangled into something useful |
| priorities, value | a scale |
| risk, being stuck | a padlock whose shackle is the line |

Test it: could the last scene show the *same* picture as the first, but solved? If yes, the idea is strong. (The ground gives way → the same ground lifts everyone.)

Weak ideas, and why: a new icon for every noun (nothing connects), a character per sentence (nobody to follow), a literal office (nothing changes).

### The cast

Two or three roles, fixed for the whole video, told apart by one rule:
- `tone="accent"`: the viewer ("you"), or the thing that matters
- solid ink: the person or thing the story is about
- outline (`level={0}`): everyone else, or whatever is not real
- `tone="mute"`: background people

A state change is visible in the body: it fills, drains, grows, shrinks, loses a crown, gets a badge. Never swap a person for a different icon.

### The line's journey

The line is on screen from the first frame to the last. List what it becomes, one set per thought, 8 to 14 sets in 60 seconds: floor → room → floor → step → tangle → bulb → rope. Return to the plain floor between big sets, so that the eye rests. Choose sets by meaning: a room for access, a step for authority. See `explainer/simple-vocabulary.jpg`; draw a new set with `soft([...])` whenever the script needs one, that is how this style stays fresh.

### The hook (0 to 3 s)

- Frame one is already a complete, readable picture (it is also the cover and the loop point).
- By the key word (usually 0.5 to 1.5 s) something turns: a body goes solid, a pulse dies.
- By 3 s the *whole frame* has changed: the line sags and everyone slides, the light goes out.
- The hook shows the problem. It does not introduce the topic, and shows no title card.

### Beat sheet

One row per caption page:

| Time | Words | Picture | Comes out of |
|---|---|---|---|
| 0.0 | Why does one loud grumpy teammate | five outlined people on a line; the middle one turns solid | loop |
| 1.9 | end up sinking the whole group? | the line sags under him, the others slide toward him | same line |
| 3.8 | Look closer, the loudest person | line springs flat, only he is left, large | same person |
| 5.5 | isn't the real trouble. | he drains to an outline; the real trouble, an accent disc, rolls in | new object enters on "real" |

Rules that keep it clear:
- One event per phrase. If the sentence still works without a movement, delete the movement.
- Two to four things on screen, counting a group as one.
- Every new thing comes out of an old one, or rolls, rises or walks in along the line. Nothing just appears.
- Lists: one shared picture plus the `Tracker`, not four separate worlds.
- Negations need care: people see the picture, not the "not". Show the wrong thing start and be withdrawn (a strike that begins and pulls back).
- Give the densest sentence the simplest picture.

### Call to action

- "Comment WORD": the line becomes a field, the word is typed on the word, the field fills.
- "Follow": the line becomes a button that is tapped.
- "Link in bio", "save this": `Box` or `Pill` with a `Link` or `Bookmark` icon.
- A `Checklist` of what they get, only if the script lists it.
Then 0.5 s for the line to return to frame one, while the last word is still being said.

### Two stories, told in full (never reuse them)

**One loud teammate** (the finished example, 42 s). Idea: the accent disc is your attention; whoever gets it grows. Cast: solid = the one who grumbles, outline = the group, accent = you. Line: rope sags → floor → a machine that pays out discs (press, disc, press again) → floor (eyes, energy, approval fly to him, he grows, he is a kid) → tangle (his complaint) → untangles into a bulb that the disc lights → the rope again, now it lifts all five and everyone gets a disc → Follow button → frame one.

**Busy is not progress** (a sketch, to show a different shape). Idea: the same person climbs, but on stairs that move down under him. Cast: accent = you, solid = the task, outline = tasks that only look important. Line: stairs that slide back → floor → a stack of outlined boxes that he keeps carrying → scale (one solid box outweighs ten outlined ones) → padlock on the calendar → one single step up → that step, repeated, becomes a curve → comment field → stairs again, standing still, and he is at the top.

## 4. Style rules

Each rule exists because a real viewer complained about the opposite.

### Composition
- The stage is y 300 to 1100, the floor y 1060, captions from y 1190. Nothing drawn below y 1130. The bottom third stays empty for the platform's own interface.
- **Always centred as a group.** One element stands in the middle. When a second one joins, the first glides aside and the pair is centred. Nothing waits off-centre for something that comes later.
- Main person 1.0 to 1.3, two people about 0.85 to 1.0, a group 0.55 to 0.7 (scale 1 = 455 px tall). Leave at least 40 px between standing people, arms included (a standing person takes about 90 × scale to each side, a talking arm up to 190 × scale), and 60 px to the frame edge.
- Whoever walks past someone passes behind the more important one.
- At most one large solid object at a time, besides people.

### Line and light
- One stroke width everywhere (5 px), round caps, rounded corners. Limbs are curves.
- The main line fades out at both ends.
- Depth comes from a soft gradient on solid shapes and, on light themes, a small shadow. No outlines plus glow plus shadow together, no neon.
- One accent colour. It marks one thing at a time: ask "what should they look at now?"
- In light mode the background may change mood slowly (`mood`): cooler during the problem, warm when it is solved.

### Motion
- Moves last 0.45 to 0.9 s, start 0.1 to 0.2 s before their word and land on it. Big set changes 0.7 to 1.1 s.
- Ease in and out for travelling, `E.settle` for gestures. **No bounce, no shake, no flicker, no sparks.**
- **Nothing is dead for half a second.** Fill quiet moments with what the sentence already means: he keeps grumbling, the pie of the clock fills, the wave travels. Not with decoration.
- Every movement has a reason. No orbiting dots, no idle spinning, no particles.
- Rooms and boxes rise straight out of the floor and sink back (`flat()` first, then the set). They never fold sideways.
- The camera only breathes: 1.00 to 1.05, one slow push per chapter.

### Captions
- 58 px, centred, one or two lines, unspoken words are dim. No shadow, no echo, no boxes, no animation beyond that.
- Pages break where a person breathes. A page never ends on a word that leans on the next one: "a", "the", "is", "your", "to", "you", "be", "will", "and". `--set` names such a page with its second and the word to break before.
- Two lines of similar length; about 22 characters per line at most.
- Emphasis underlines the word that carries the meaning, at most one per page and not on every page.
- Do not repeat the caption as text in the picture. Exceptions: a number that counts, one word on a box, the call to action.

### Checklist before you finish
Look at the sheets and answer honestly:
1. Is frame one a finished picture? Has the whole frame changed by 3 s?
2. With the captions covered, can you still tell what each scene says?
3. Is every group centred, with space between arms, bubbles, crowns and edges?
4. In the middle of each transition: is anything folded, cut, crossed or floating? Do feet touch the line?
5. More than four things on screen anywhere? Two solid objects fighting?
6. Does each new thing come out of something?
7. Do the last three frames lead into frame one?
8. Does any drawing touch the captions?

## 5. The kit

The exact props of everything below are in `simple-props.md`, next to this guide. Read it before you write `Video.tsx`.

Everything below is exported by `ccc-explainer-simple`. 1080×1920, 60 fps, time `t` in seconds. Look at `explainer/simple-vocabulary.jpg` for the pictures.

### Time (`core.ts`)
```ts
prog(t, at, dur, ease)                    // 0 → 1
track(t, start, [[at, target, dur, ease], ...])     // a value through the whole video
vtrack(t, startPose, [[at, pose, dur, ease], ...])  // the same for poses
hit(t, at, up, down)                      // soft accent: 0 → 1 → 0. Multiply by 0.05–0.12 for scale
E.io (travel, default) · E.settle (gestures) · E.in (leaving) · E.out · E.lin
```
A later key starts from wherever the value is, so keys may overlap. One track per thing per property, for the whole video: `x`, `s`, `level`, `rise`, `pose`.

### The line (`core.ts` + `sets.ts`)
```ts
const L = (at, dur, to, spread = 0) => ({ at, dur, to, spread });
const LINE = [ L(T("w5"), 0.7, () => room(300, 800, 470)), L(T("w9"), 0.8, (t) => tangle(t)) ];
<Thread pts={lineAt(t, () => floor(), LINE)} accent={0..1} mirrorY={y?} />
```
Sets: `floor(y)` `sag(y, d)` (d > 0 hangs, d < 0 lifts; `sagY(x, y, d)` gives the height for feet) `pulse(t, y, amp)` `room(x0, x1, top)` `doorRoom(x0, x1, top, doorY)` `block(x0, x1, top, y, r)` `step(x, top)` `stairs(n)` `beam(angle)` `curve(g)` `decline(g)` `shackle(y, lift, open)` `tangle(t, cx, y, w, h)` `bulb(cx, y, r)` `lid(open, y)` `pillTop(w, h, y)` (upper half: pass `mirrorY={y}`, only while it is a pill).
- Your own set: `soft([[x, y], [x, y, u], ...], radius)`. Start at x -40 and end at 1120 for a line across the frame. The optional `u` (0..1) pins a corner to a position along the line, which keeps morphs tidy.
- Every set that gathers the line in one place (`tangle`, `block`, `room`, your own) starts from `flat(SET, 1060)`, never straight from `floor()`: otherwise the line lifts under the feet of whoever stands beside it.
- `block` has no bottom line and `room` closes on the left only: when someone stands beside it, draw the missing edge with `Draw`.
- A box or room: `L(at - 0.35, 0.3, () => flat(SET, 1060))`, then `L(at, 0.85, () => SET)`. Leaving: `flat` again (0.5 s), then `floor()` (0.2 s).
- `waves([{ at, x0, dir, a }])(t, x)`: subtract from y of every point for a wave that travels along the line. Subtract it from people's `y` too.

### People (`Person.tsx`)
```tsx
<Person id="unique" t={t} x={540} y={1060} s={1} pose={...} level={1} tone="ink|accent|mute" rise={0..1} walk={0..1} />
```
- `rise`: 0 inside the line, 1 standing. This is how people enter and leave. `level`: 0 outline, 1 solid, in between it fills from the feet.
- `pose`: `POSE.stand proud talkR talkBoth thumbR giveR shrug pushR braceL reachL earL shock cover peek cheer`; `flip(pose)` mirrors it. A pose is `[handLx, handLy, handRx, handRy, lean°, headX, bendL, bendR]`, hands relative to the hip, y up is negative. Blend and nudge freely; add a small `Math.sin(t * 4)` to the hands of whoever is speaking.
- A hand that must touch something: `(px - x) / s` and `(py - (y - 209 * s)) / s`.
- Extras: `crown={[[at, true], [at, false, 0]]}` (0 fades, ±1 tumbles off, once per video) · `coin`, `coinLit` ($ on the chest) · `badge` · `kid` 0..1 · `opacity` · `rot` (on slopes: about the slope in degrees) · `splitX` (solid only left of this x, for a "which one?" sweep) · `front={1}` with `cover` or arms across the body.
- Feet at `y`, head top at `y - 455 * s`. Walking: move `x` and set `walk` from the speed: `clamp01(Math.abs(x(t + .02) - x(t - .02)) / 0.04 / 260)`.

### Parts (`parts.tsx`)
`Bubble` (x, y = tip of the tail, just above a head: `y - 455 * s - 26`; `p` 0..1) · `Scribble` (bad or messy speech) · `Disc` (the accent object; `icon`, `glow`, `ground` = floor y for its shadow) · `Icon n="Lightbulb"` (any PascalCase name from lucide.dev, throws on a wrong name) · `Shape pts={rrect(w, h, r)} level tone` · `Txt` · `Tracker on done o`.
Shapes that morph into each other: `morphTrack(first, [[at, shape, dur, ease], ...])(t)` with `circle rrect cylinder bubble fromPath`, drawn with `Shape`.

### Scenes (`scenes.tsx`)
Plain drawings that fit the sets: `Scale` `Growth` `Counter` `PadlockBody` `Door` `Clock` `EyeBall` `BulbLight` `Spot` `Box` `Loop` `Check` `Voice` `Checklist` `Pill` `Rings` `Draw` (draws any path on) `Flood`. They have no timing of their own: feed them `prog(...)`.

### Stage
The theme is `BRAND` from `./voice`: two locked looks plus one accent and a font. Take colours from it (`BRAND.accent`, `BRAND.ink`, `BRAND.onAccent`, `BRAND.body`), never type a hex value in a video, so that light and dark both work.
`<Stage mood={(t) => 0..1} camera={(t) => 1..1.05} over={(t) => ...}>{(t) => ...}</Stage>` (all optional). Order matters, later is on top. Usually: lights and big props → `Thread` → things on the floor → people → bubbles → call to action.

### Recipes
- Someone leaves and someone comes: one sinks (`E.in`, 0.3 s) while the line changes, the other rises as it settles.
- One thing handed over: `Disc` from hand to head height on an arc: `y = lerp(y0, y1, p) - 120 * Math.sin(Math.PI * p)`.
- Growing because of something: raise `s` in small steps exactly when the disc lands.
- Object becomes object: `morphTrack` on the same words as the line's change, position with `track`.
- Loop end: the last line key returns to the set of frame one about 0.6 s before the end, and people rise during the last 0.45 s in the poses of frame one.

### Traps
- Props that hang on the line (`Scale`, `PadlockBody`, `Door`, `EyeBall`, `BulbLight`) must wait for it: start their `p` about 0.35 s after the line's key and take them away before the line leaves. Otherwise strings and posts float for a moment.
- Two objects that share a place (the old one leaving, the new one arriving) must not cross-fade on top of each other: let one finish first.
- Each `Person` on screen at the same time needs its own `id`.
- A track key with a duration near 0 makes a jump: only while the thing is invisible.
- Accents, crowns and bubbles above a large person can leave the frame or touch the tracker: check the top of the frame too.
- A person inside a phone or a box: the talking hand goes to the side without icons, and stays inside the frame.
- The `Pill` button: empty it first (0.2 s), then close its outline, or a ghost of the word stays on the line.
- `outline` people with `opacity` under 1 are see-through; put nothing behind them.

