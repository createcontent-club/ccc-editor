# Detailed: exact props

Generated from the kit (`ccc-explainer-detailed`). `?` = optional. Look a part up here before you use it.

## core.ts
- `clamp01(v: number)`
- `lerp(a: number, b: number, p: number)`
- `E`
- `prog(t: number, at: number, d = 0.5, e: Ease = E.io)` 0 → 1, starting at `at`
- `on(t: number, at: number, d = 0.45)` something arrives (0 → 1) / leaves (1 → 0)
- `off(t: number, at: number, d = 0.3)`
- `bump(t: number, at: number, up = 0.16, down = 0.4)` a soft accent on a word: 0 → 1 → 0. Multiply by 0.03–0.05 for scale, or feed it to `glow`
- `track(t: number, v0: number, keys: Key[])`
- `fmt(n: number)`
- `short(n: number)` 846700 → "847K", 40500000 → "40.5M"

## theme.ts
- `lch(hex: string)`
- `hex([L, C0, H]: LCH)`
- `contrast(a: string, b: string)`
- `rgba(h: string, a: number)`
- `fitAccent(accent: string, mode: "light" | "dark")` the brand colour, moved only in lightness and only if it would not be seen
- `ThemeContext`
- `useT()`

## base.tsx
- `ST`
- `useSec()`
- `useType()` text style: ty(size, weight, colour)
- `useCard()` card surface: card(glow 0..1, radius)
- `Rect { x: number; y: number; w: number; h: number; style?: React.CSSProperties; children?: React.ReactNode }` rectangle by its top-left corner
- `C { x: number; y: number; o?: number; s?: number; style?: React.CSSProperties; children?: React.ReactNode }` anything centred on a point
- `Txt { x: number; y: number; size: number; w?: number; color?: string; o?: number; children: React.ReactNode }` text from a left edge, vertically centred on y
- `Scene { from: number; to: number; instant?: boolean; push?: number; children: (t: number) => React.ReactNode }` one idea on screen. Rises in (0.36 s), leaves upwards (0.2 s), one slow push. `instant` for things that continue from the scene before
- `Stage { theme?: Theme; pages?: Phrase[]; chapters: number[]; seconds?: number; children: React.ReactNode }` chapters: [0, start of chapter 2, ...]. Each new chapter switches the world just before its first word. Theme, caption pages and length come from the project (voice.ts): leave them out

## parts.tsx
- `Disc { x: number; y: number; r: number; icon: IconType; fill?: number; accent?: boolean; glow?: boolean; o?: number; s?: number }` round mark: outline → fill 1 = switched on, accent = brand colour
- `Pill { x: number; y: number; p: number; text: string; icon?: IconType; tone?: "active" | "accent" | "line"; size?: number; s?: number }` label that states the result of a scene. Usually centred at y 1410–1420
- `Shot { src: string; x: number; y: number; w: number; h: number; o?: number; s?: number; rot?: number; z?: number; r?: number; glow?: number; views?: string; pos?: string }` a real picture (cover, screenshot, photo). src is a path under public/. views = real number only
- `Avatar { src: string; x: number; y: number; r: number; o?: number; s?: number }`
- `Person { x: number; y: number; r: number; look?: number; lead?: boolean; o?: number; s?: number; glow?: number; tick?: number; no?: number }` a drawn person without a photo: viewer, lead, client, setter. lead = the one that is followed (brand colour), look 0..2 = hair, tick / no 0..1 = a mark for fits / does not fit
- `Logo { name: string; size: number; color?: string; rot?: number }` a brand mark: in the kit or added with `ccc explainer <name> --logo <brand>`. color "brand" (default) or any theme colour
- `LogoTile { name: string; x: number; y: number; size: number; round?: boolean; o?: number; s?: number; rot?: number }` the logo on its white tile (square or round), readable on every background
- `Line { x: number; y: number; w: number; h?: number; p?: number; tone?: "quiet" | "strong" | "accent" | "faint" }` a line of text that does not need to be read (left/top). tone: quiet | strong | accent
- `Slot { x: number; y: number; w: number; h: number; o?: number; r?: number; label?: string | number; icon?: IconType; size?: number }` the place where something will land (left/top): dashed, with a number, an icon or nothing in it
- `Tag { x: number; y: number; text: string; size?: number; solid?: boolean; o?: number }` small tag with text on the soft brand colour (left/top)
- `Struck { x: number; y: number; lines: string[]; size?: number; p?: number; cut: number }` a sentence that gets crossed out, line by line (left/top). p = text, cut 0..1 = the strike
- `Said { x: number; y: number; w: number; words: string[]; size?: number; at: (i: number) => number; color?: string }` words that arrive one by one (left/top, wraps at w). at(i) = progress of word i
- `Wave { x: number; y: number; w: number; h?: number; t: number; p?: number; played?: number }` a voice (left, centred on y). p = how much has arrived, played 0..1 = how much is coloured
- `Flow { a: [number, number]; b: [number, number]; t: number; o?: number; n?: number }` dots that travel from A to B: something is handed over
- `Ring { x: number; y: number; r: number; p: number; o?: number }` a ring that fills: something is being worked on
- `Card { x: number; y: number; w: number; h: number; p?: number; glow?: number; title?: string; icon?: IconType; size?: number; s?: number; clip?: boolean; children?: React.ReactNode }` card with a header (left/top). Children use coordinates inside the card. clip = content never sticks out while it changes size
- `Row { x: number; y: number; w: number; text: string; icon?: IconType; img?: string; size?: number; p?: number; done?: number }` one row of a list: text on the left, a tick that arrives (left/top, inside a card or on the stage)

## scenes.tsx
- `Deck { items: { src: string; views?: string }[]; u: number; side?: number; w?: number; y?: number; hide?: number }` DECK: real covers roll by. u = which one is in the middle (a track from 0 to the last), side = opacity of the neighbours
- `Scan { x: number; y: number; w: number; h: number; p: number; before: React.ReactNode; after: React.ReactNode; mark?: React.ReactNode }` SCAN: a line travels down and turns `before` into `after` (both drawn in the same box). mark rides on the line
- `Count { y: number; v: number; x?: number; icon?: IconType; pre?: string; post?: string; size?: number; o?: number; s?: number }` COUNT: one number that matters. v = value now
- `Bars { x: number; base: number; w: number; h: number; v: number[]; p: (i: number) => number; hot?: number; labels?: string[]; avg?: number; avgLabel?: string }` BARS: compare. v = heights 0..1, p(i) = growth of bar i, hot = index of the one that matters, avg = 0..1 draws the average line
- `Column { x: number; y?: number; w: number; h?: number; title: string; icon?: IconType; avatar?: string; blocks: Block[]; p?: number; glow?: number; slots?: number }`
- `Same { y: number; p: number; x?: number; icon?: IconType }` the mark between two columns: "the same"
- `Grid { items: { text: string; icon: IconType }[]; y?: number; rowH?: number; cols?: 1 | 2; p: (i: number) => number; open?: (i: number) => number; hot?: number; pulse?: (i: number) => number }` GRID: named things in two columns (or one). p(i) = the cell is there, open(i) = unlocked, hot = the one it is about
- `Field { y: number; x?: number; w?: number; h?: number; kind: "comment" | "link" | "search"; hint?: string; text: string; typed: number; sent?: number; p?: number; word?: boolean }` FIELD: a comment, a link or a search that is typed. typed 0..1, sent 0..1. Key words go on the brand colour (word)
- `Calendar { title: string; icon?: IconType; days?: number; p?: number; day: (i: number) => number; cover?: (i: number) => string | undefined; mark?: IconType; right?: React.ReactNode }` CALENDAR: a month. day(i) 0..1 = day i+1 is taken; cover(i) = a picture for that day, otherwise icon or plain number
- `accordionTops(open: number[])` ACCORDION: a plan in 2–4 cards that opens one card at a time and comes back in every chapter. open = track per card (at most one near 1), named, done 0..1. inside(i) gets a box of 836×(room) px under the header
- `Accordion { items: { name: string; sub?: string; icon: IconType }[]; open: number[]; p: (i: number) => number; named?: (i: number) => number; done?: (i: number) => number; right?: (i: number) => string | undefined; inside?: (i: number) => React.ReactNode }`
- `Range { y: number; lo: number; hi: number; ticks: string[]; loLabel?: string; hiLabel?: string; pLo?: number; pHi?: number; p?: number }` RANGE: a filter with two handles. lo, hi = 0..1 on the scale
- `Funnel { y: number; stages: { text: string; icon: IconType; value?: string }[]; p: (i: number) => number; fill: (i: number) => number; w?: number }` FUNNEL: 2–4 stages. p(i) = drawn, fill(i) = something has reached it
- `LensWall { covers: string[]; lx: number; ly: number }` LENS: looking for something among blurred covers. (lx, ly) = where the lens is now
- `Profile { y: number; avatar?: string; name: string; bio?: string; stats: [string, string][]; p?: number; ring?: number; ringOn?: number }` PROFILE: the user's own account. Real numbers only, read from the profile
- `DrawnReel { x: number; y: number; w: number; t: number; title: string[]; look?: 0 | 1 | 2; o?: number; s?: number; glow?: number }` DRAWN REEL: a video for examples when there is no real one. No real person, no invented name
- `Hearts { x: number; y: number; p: number }` hearts that rise once from (x, y). p 0..1
- `CaptionSheet { handle: string; avatar?: string; title: string; first: string; tap: number; open: number; more?: string; children?: React.ReactNode }` CAPTION SHEET: "it is in the caption / in the bio". tap 0..1 = a finger on "more", open 0..1 = the caption comes up
- `ListCard { y?: number; title: string; icon?: IconType; rows: { text: string; icon?: IconType; img?: string }[]; p?: number; row: (i: number) => number; done?: (i: number) => number; glow?: number }` a list that arrives row by row, in a card
