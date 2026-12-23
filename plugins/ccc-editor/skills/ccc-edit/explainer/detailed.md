# Visual Explainer, style Detailed: guide for the designer

**Big captions on top, and under them one clear picture per sentence, made of real things from the topic:** the client's covers, profile, logos, numbers, a calendar, a chart, a script. One concrete example is followed from the first second to the last, and it is always the same object that moves on.

Order of work: worksheet → the example that is followed, the chapters, the hook, one picture per caption page, the ending (section 3) → caption pages → `Video.tsx` (key times from words → chapters → one scene per sentence → what moves on into the next scene) → `--check`, look, fix, look again. Usually two rounds are enough. Draw at least one thing in every video that is not in the kit, from the words of this script.

## 1. Your commands

One per call, exactly in the form the brief gives you. `<name>` stands for the project name.

| Command | What it does |
|---|---|
| `ccc explainer <name>` | your worksheet: the client's choices, every word as `ID:word@start`, proposed caption pages, material, ideas this client already got |
| `ccc explainer <name> --set plan.json` | saves caption pages and emphasis, prints pages that break badly |
| `ccc explainer <name> --check` | draws the whole video as small frames, one every 0.5 s, and names broken code, a missing word or a missing picture. Read every sheet it prints |
| `ccc explainer <name> --check 3.2 7.9 12` | the same moments large (use it for the middle of transitions) |
| `ccc explainer <name> --files` | prepares the pictures and prints the name to use in `asset('...')`, the size and the full path. Look at every picture before you use it |
| `ccc explainer <name> --logo notion shopify` | adds brand marks for `Logo` and `LogoTile`. A brand that is not found stays a name in text. Never draw a logo yourself |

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
import { END, ENDING, SECONDS, T, asset } from './voice';
import { Card, on, Pill, Scene, Shot, Stage, useT } from 'ccc-explainer-detailed';

const Hook = ({ t }: { t: number }) => {
  const c = useT(); // colours by role: c.ink, c.accent, c.card ...
  return <Shot src={asset('my-reel.jpg')} x={540} y={1035} w={440} h={782} />;
};
export const Video = () => (
  <Stage chapters={[0, T('w21'), T('w53')]}>
    <Scene from={0} to={T('w9') - 0.15}>{(t) => <Hook t={t} />}</Scene>
    ...
  </Stage>
);
```

- **Time comes only from words:** `T("w12")` is the start of a word in the finished video, `END("w12")` its end, `SECONDS` the length. Never type seconds of the video: the cut can still change and the drawing must follow it.
- `./voice` is written by the engine. Never create or change it. Other imports: `react`, `remotion`, `lucide-react`, `@remotion/paths`.
- The theme, the captions, the font and the voice are already inside `Stage`.
- The last scene follows `ENDING`: `kind` is `follow`, `comment`, `link` or `none`, `word` is the text on it. The client chose it. If the voice says something else ("comment GUIDE" while the menu says Follow), draw what is said and report it.
- All text on screen is in the language of the video.

The complete finished example is `examples/explainer-detailed.tsx`. Read it once for how it is put together. Never reuse its story, its order of scenes or its main object: two clients must not get the same video.

**Pictures:** what the client sent comes first, then what the brief says was taken from their own profile, then logos. Everything else is drawn: `DrawnReel`, `Card`, `Line`, `Bars`, `Calendar` and your own drawings in the same language, also for "a video in your niche", "a competitor", "a client". Not allowed: photos or covers of other people taken from the web, invented views, followers, revenue or reviews beside a real name or picture, readable private data. Whoever comments or writes a message on screen is somebody else, never the client.

## 3. Finding the story

A viewer decides in two seconds and mostly watches without sound. Every caption page needs one picture that says the same thing without the words. In this style the picture is a **real object from the topic**, not a metaphor: a calendar with days that fill, a chart with one bar that shoots up, two scripts side by side.

### The one example that is followed

Read the whole script and ask: which single concrete thing could travel through all of it? A reel, a client, a post, a product, a month, a file, an amount. It enters early, and every scene does something to it: it is found, opened, measured, copied, changed, delivered. It is the *same object on screen*, with one position track, so the viewer never has to look for it.

| The script is about | Follow |
|---|---|
| a content strategy, a plan | the month: 30 days that fill, split into types, come back full |
| a tool or an AI workflow | the file: it goes in, is worked on, comes out as something else |
| finding what works | one post: among many, in the chart, taken apart |
| sales, clients, a funnel | one lead or one amount on its way through the stages |
| before and after, a mistake | one document that is crossed out and rewritten |
| a case study | the account: its numbers, its posts, its result |

If the script has a list ("three types", "five steps"), the list is a frame that returns: an accordion or a grid that shows what is done and what is next. Do not draw five separate worlds.

### Chapters

3 to 5. A chapter is a new step of the argument ("what you need", "what it does", "what you get"). Each one switches the background with the first word of its sentence. Under 20 s: 3 at most.

### The hook (0 to 3 s)

- Frame one is already full: real covers, a calendar half filled, a number running. No title, no logo, no empty stage.
- It shows the *promise* as an event: something turns into something else on the key word (reels roll, one stops, a line scans it into a script).
- At least three visible changes in the first 3 seconds, and the most dynamic part of the whole video.

### Beat sheet

One row per caption page:

| Time | Words | Picture | Comes out of | Needs |
|---|---|---|---|---|
| 0.0 | Claude can now turn any viral reel | real covers roll by, the biggest one stops | opening | 6 covers + their views |
| 1.8 | into your own script. | a line travels down the reel, above it a script appears | the same reel | logo |
| 9.7 | So this video in my niche | the reel grows out of the link card | the same reel | drawn |
| 13.9 | double check the video really outperformed | it lands on top of its bar in a chart | the same reel | generic bars |

Rules that keep it clear:
- **One step per phrase**, landing on the word that names it. "The skill **and** the link": the plus arrives on "and".
- Nothing waits on screen before it is said. Show its empty place instead (`Slot`), so the frame is composed from the start.
- **The number on screen is the number that is said.** Ten creators are ten, not six. "Seven others" are seven.
- One thing at a time is important: it gets the brand colour, everything else is white, grey or dashed.
- State the result of a scene in two or three words on a `Pill` ("Real outlier", "Your niche"), not the caption again.
- Bridge the scenes: the object flies, grows, opens or is filed away. A plain change of picture only at a new chapter.

### Text inside the pictures

Labels are 1 to 3 words. Body text that nobody needs to read is `Line`, not lorem ipsum. A quoted sentence (a hook, an answer, a bad example) may be written out when the script is about exactly that; 8 words at most, in the words of the person, and name it in your reply.

### Call to action

- "Comment WORD": `Field kind="comment"`, the word is typed on the word, then sent. Above it stays what they get.
- "It is in the caption": `CaptionSheet`, a finger on "more", the text comes up.
- "Follow": `Profile` with the ring on the followers, or their avatar with a button that is tapped.
- "Link in bio": `Field kind="link"`.
The last picture stays until the end.

### Two stories, told in full (never reuse them)

**Any reel into your script** (the finished example, 25 s). Followed: one reel with 3 million views. Reels roll → a line scans the last one into a script → a stiff sentence is crossed out, a human one is spoken → two empty places: the skill, the link → out of the link card the reel grows, views count to 3,000,000 → its transcript is pulled out sideways → it stands on its bar as the outlier → left column "The reel", right column "Your version": same hook, same structure, same length, only the value turns into the brand colour → one open skill and seven locked ones that unlock → comment SKILL.

**Plan 30 days in 30 minutes** (a sketch, to show a different shape). Followed: the month. A calendar fills with real covers while a clock runs → the 30 days part into three piles of ten → the piles become three cards → card one opens, ten places fill, and closes with 10/10 → a filter narrows creators to ten → ... → card two → card three → all three 10/10 → the result as one real number → caption sheet with the prompt.

## 4. Style rules

Each rule exists because a real viewer complained about the opposite.

### Composition
- Captions end at y 556. Pictures live in **x 90 to 990, y 620 to 1455**, centre (540, 1035). Progress bar at 1554. Below that nothing: the platform's own interface covers it.
- **Use the space.** The main thing is 700 to 900 px wide or 600 to 800 px high. A small card in the middle of an empty stage looks unfinished.
- Always centred as a group. When a second thing joins, the first glides aside. If something is still to come, its empty place is already drawn.
- Everything that must be read is at least 34 px, names and labels 40 to 80, the one number 140 to 160.
- Keep 40 px between the captions and the picture and at least 16 px between cards.

### Look
- Two backgrounds that alternate by chapter, a faint grid, cards with a thin line and a soft shadow. Colours only by role: `T.card`, `T.ink`, `T.accent`... Never a hex value in a video, so that light and dark both work.
- **The brand colour marks one thing at a time.** Ask "what should they look at now?"
- Real covers and screenshots keep their own colours, that is enough colour. No second accent, no red and green, no gradients on text.
- One line weight, rounded corners, icons from one family (lucide). No emoji, no clip art, no 3D, no particles.

### Real content
- Real pictures first, drawn ones where there is nothing real. Never a random stock photo.
- Views, followers and money next to a real account are read from the real page or left out. Never guess.
- In charts without real data: no numbers, no names, only the shape ("Average", "Last 8 posts").
- Hide e-mails, phone numbers, addresses, card numbers and other people's names, always.

### Motion
- Moves last 0.35 to 0.6 s, start about 0.05 to 0.1 s before their word and land on it. Big changes 0.6 s.
- `on()` for arriving, `E.io` for travelling. **No bounce, no shake, no flicker, no blur, no 3D tilt.**
- **Something meaningful changes at least once a second**, and no stretch of 0.5 s is dead. If a sentence is long, give it one more step (a tick, a count, a row), not decoration.
- Lists arrive one by one, spread over the words that name them, not all at once.
- Scenes leave in 0.2 s and the next one arrives in 0.36 s. Two full scenes are never on top of each other.
- The hook is the liveliest part, the call to action the calmest.

### Captions
- 68 px, one or two lines, word by word, key words on the brand pill. No other animation, no shadow.
- Pages break where a person breathes. A page never ends on "a", "the", "is", "your", "to". A number stays with what it counts ("to make $154,000").
- About 22 characters per line at most; two lines of similar length.
- Emphasis on the word that carries the meaning: one group per page, none on quiet pages.

### Checklist before you finish
Look at the sheets and answer honestly:
1. Is frame one full? Do three things change in the first 3 seconds?
2. With the captions covered, can you still tell what each picture says?
3. Does every number on screen match the number that is said?
4. Is any stage nearly empty for more than a third of a second? Is anything small, off-centre or touching something?
5. In the middle of each transition: two pictures on top of each other? A card without its content?
6. Is the followed object the same one from scene to scene?
7. Is only one thing in the brand colour that matters now?
8. Anything invented beside a real person or account? Anything private readable?
9. Does the last picture say what to do, large enough?

## 5. The kit

Everything below is exported by `ccc-explainer-detailed`. 1080×1920, 60 fps, time `t` in seconds. Look at `explainer/detailed-vocabulary.jpg` for the pictures.

### Time (`core.ts`)
```ts
on(t, at, d = .45)                           // something arrives: 0 → 1
off(t, at, d = .3)                           // something leaves: 1 → 0
prog(t, at, d, ease)                         // 0 → 1, travelling (E.io)
bump(t, at)                                  // accent on a word: 0 → 1 → 0. For glow, or × 0.03–0.05 for scale
track(t, start, [[at, target, d, ease]...])  // one value through a scene
lerp(a, b, p) · clamp01 · fmt(12400) "12,400" · short(846700) "847K"
```

### Stage (`base.tsx`)
`<Stage chapters={[0, T("w21"), T("w53")]}>` draws the two backgrounds (switching at every chapter), the progress bar and the captions, on top of whatever you put in it. Text style `ty(size, weight, color)` from `useType()`, card surface `card(glow, radius)` from `useCard()`, colours by role from `useT()`: `ink soft dim faint line card slot ghost active onActive accent accentSoft onAccent accentText deep`.

### Scenes
`<Scene from to>{(t) => ...}</Scene>`: rises in, leaves upwards. `instant` for a scene that continues with something already on screen; `push={0}` when objects must stay exactly in place across two scenes. Next scene: `from` = its first word − 0.05 to 0.12, the old one: `to` = that word − 0.12 to 0.2.

An object that travels through several scenes gets **its own `Scene`** from its birth to its end, with one set of position tracks:
```ts
const big = prog(t, T("w40") - .12, .6), chart = prog(t, T("w60") - .1, .6);
const x = lerp(lerp(840, 540, big), 870, chart);   // same for y and w
```

The exact props of everything below are in `detailed-props.md`, next to this guide. Read it before you write `Video.tsx`.

### Small parts (`parts.tsx`): x, y is the centre unless it says left/top
`Disc` round mark · `Pill` result label (`tone="accent"` for the one that counts) · `Shot` real picture with optional real `views` · `Avatar` a real photo · `Person` a drawn viewer, lead or client (`lead` = the one that is followed) · `Logo` / `LogoTile` · `Card` surface with a title, children use its own coordinates · `Line` text nobody has to read · `Slot` the empty place of something · `Tag` · `Struck` crossed-out text · `Said` words one by one · `Wave` a voice · `Flow` dots from A to B · `Ring` progress · `Row` list row with a tick.

### Large parts (`scenes.tsx`)
`Deck` rolling covers · `Scan` one thing turns into another along a line · `Count` · `Bars` + average · `Column` × 2 + `Same` comparison · `Grid` named things, locked and unlocked · `Field` comment, link, search · `Calendar` · `Accordion` a plan that returns (`accordionTops(open)` gives the places of its cards) · `Range` a filter · `Funnel` · `LensWall` searching · `Profile` · `DrawnReel` + `Hearts` · `CaptionSheet` · `ListCard`.

### Your own drawings
Every script has something that is not in the kit: a price tag, a map, a phone screen, a contract, a kitchen timer. Build it from `Rect`, `C`, `Txt`, `Line`, lucide icons and one SVG path, on a `Card`, with roles for colours and `ST` as the line weight. Give it props with progress values, like the parts.

### Recipes
- Counting on a number: `v={target * prog(t, T("wA"), T("wB") - T("wA"))}`, finished when the number has been said, then a small `bump`.
- A list on its words: `row={(i) => on(t, [T("w12"), T("w15"), T("w18")][i] - .05)}`. Without own words: spread from the first to the last word, `T("wA") + i * (T("wB") - T("wA")) / (n - 1)`.
- Empty place → thing: `Slot o={1 - p}` and the thing with `p`, same box.
- Several things become one: every thing gets `x = lerp(own, target, prog(t, at + i * .02, .6))`, and shrinks into it.
- Card becomes card: `lerp` x, y, w, h of one `Card`, cross-fade only its content.
- Marking one of many: the others go to 0.4 opacity, it gets the accent and moves to the centre.

### Traps
- Order is depth: later is on top. The travelling object usually comes last.
- `opacity` on a parent hides the children's glow too early: fade the content, then the card.
- Real covers are 9:16. In small tiles use `pos="center 30%"` so that heads and headlines stay in.
- `Shot` shows a cover sharp up to its own width in pixels (the worksheet prints it).
- Text does not wrap by itself (`whiteSpace: nowrap`): check long names against their card, especially in other languages.
- Icons are imported from `lucide-react`; a wrong name is a type error. Brand logos are not in there, use `Logo` (`ccc explainer <name> --logo notion shopify`).
- A `Card` that changes its size gets `clip`, or its rows stick out.
- The icon in a `Slot` stays visible behind what lands on it: fade the slot (`o={1 - p}`).
- Two `Scene`s that both fade at the same moment look empty: let the new one begin 0.1 s earlier, or move something across.
