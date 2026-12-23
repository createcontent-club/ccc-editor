# Simple: exact props

Generated from the kit (`ccc-explainer-simple`). `?` = optional. Look a part up here before you use it.

## core.ts
- `clamp01(v: number)`
- `lerp(a: number, b: number, p: number)`
- `E`
- `prog(t: number, at: number, dur = 0.5, ease: Ease = E.io)`
- `hit(t: number, at: number, up = 0.06, down = 0.3)` a soft accent on a word: up fast, down slow (multiply by 0.05–0.12 for scale)
- `track(t: number, v0: number, keys: Key[])`
- `vtrack(t: number, v0: number[], keys: VKey[])`
- `NC` --- contours ---------------------------------------------------------------------------------
- `resample(pts: Pt[], n: number, closed = true)`
- `circle(r: number)`
- `rrectPts(w: number, h: number, r: number)`
- `rrect(w: number, h: number, r: number)`
- `cylinder(w: number, h: number, ry = 26)`
- `bubble(w: number, h: number, r: number, tx: number, tipX: number, tipY: number)` speech bubble: tail foot at x = tx on the bottom edge, tip at (tipX, tipY) in local coords
- `fromPath(d: string, scale: number, cx = 12, cy = 12)`
- `align(a: Pt[], b0: Pt[])` rotate b's start point (and direction) so that a → b travels the shortest way: this is what makes morphs clean
- `morphTrack(first: Pt[], keys: Shape[])` build once at module level (alignment is cached), then sample every frame
- `toD(pts: Pt[], closed = true)`
- `NT` --- the thread -------------------------------------------------------------------------------
- `poly(v: ([number, number] | [number, number, number])[])` polyline through vertices; optional 3rd value pins that vertex to a position u (0..1) along the thread
- `lineAt(t: number, first: (t: number) => Pt[], keys: LineKey[])`
- `soft(v: ([number, number] | [number, number, number])[], r = 34)` polyline with soft corners. Pins (3rd value) work as in poly(); r = corner radius.
- `flat(r: Pt[], y: number)` the same set with zero height: morph to flat(set, y) first, then to set, and a room rises straight out of the floor
- `spread01(n: number)`

## Person.tsx
- `POSE` pose = [handL x,y, handR x,y, lean°, head x, bendL, bendR], hands relative to the hip
- `flip(p: number[])` mirror a pose left <-> right
- `Person {
  id: string;
  t: number;
  x: number;
  y?: number;
  s?: number;
  pose: number[];
  level?: number;
  splitX?: number;
  tone?: Tone;
  rise?: number;
  walk?: number;
  crown?: CrownKey[];
  coin?: number;
  coinLit?: number;
  opacity?: number;
  halo?: number;
  kid?: number;
  badge?: number;
  front?: number;
  squash?: number;
  rot?: number;
}`

## parts.tsx
- `Shape { pts: Pt[]; level?: number; tone?: "ink" | "accent"; lifted?: boolean; o?: number }` an outlined object; level 0..1 fills it (ink or accent)
- `Icon { n: string; x?: number; y?: number; size: number; stroke: string; fill?: string; w?: number; o?: number; rot?: number }` any icon from lucide.dev by its PascalCase name
- `Txt { x?: number; y?: number; size: number; fill?: string; o?: number; anchor?: "start" | "middle" | "end"; w?: number; ls?: string; children: React.ReactNode }`
- `Bubble { x: number; y: number; p: number; s?: number; o?: number; children?: React.ReactNode }`
- `Disc { x: number; y: number; r: number; icon?: string; iconO?: number; o?: number; glow?: number; ground?: number }`
- `Scribble { t: number; w?: number; h?: number; draw?: number; color?: string; o?: number }` a scribble: something said badly, a complaint, a mess. `draw` 0..1
- `Tracker { on: number[]; done: number[]; o: number; y?: number }` numbered progress for lists ("number one...")

## scenes.tsx
- `Draw { d: string; p: number; color?: string; w?: number; o?: number }` draws a path on, p 0..1
- `Scale { angle: number; p: number; left: ReactNode; right: ReactNode; cy?: number; floorY?: number; drop?: number }` SCALE (set: beam). "worth more than", "outweighs". left/right are drawn around (0,0), about 190px tall. Start p about 0.35 s after the line became the beam, end it before the beam leaves
- `Growth { reveal: number; g?: number; o?: number; dots?: { u: number; p: number }[] }` CHART (set: curve). reveal 0..1 draws the filled area and a head dot; dots = positions of milestones (0..1)
- `Counter { v: number; prefix?: string; suffix?: string; x?: number; y?: number; size?: number; o?: number }` a number that counts. v = the current value, already eased
- `PadlockBody { y: number; p: number; locked: number }` PADLOCK body (set: shackle at the same y). locked 0..1 fills it
- `Door { x: number; top: number; open: number; o?: number; floorY?: number }` DOOR (set: doorRoom, same x0 and doorY). open 0..1 swings it into the room
- `Clock { x: number; y: number; r?: number; pie: number; done?: number; p?: number }` CLOCK. pie = how much of the hour is taken 0..1, done = turns into a check mark
- `EyeBall { line: Pt[]; y: number; look?: number; pupil?: number; id?: string }` EYE (set: lid at the same y; pass the current line). look -1..1, pupil 1 = normal
- `BulbLight { lit: number; o?: number; cx?: number; y?: number; r?: number }` LIGHT BULB (set: bulb). lit 0..1 fills it from inside, with short rays
- `Spot { x?: number; y?: number; w: number; floorY?: number; o: number; id?: string }` LAMP: a light above that decides who is in focus. w = half width on the floor
- `Box { x: number; y: number; w?: number; h?: number; level: number; label?: string; icon?: string; size?: number; o?: number; children?: ReactNode }` BOX with a word or an icon: a deal, a department, a rule, a product. level 1 = solid, 0 = hollow
- `Loop { x?: number; y?: number; r?: number; p: number; turn?: number }` LOOP: cause → effect → cause. p draws it, turn in degrees
- `Check { x: number; y: number; p: number; r?: number }` a check mark badge; put it on the corner of something
- `Voice { t: number; x: number; y: number; dir?: number; on: number }` speech that travels: three small arcs. dir 0 = right, Math.PI = left
- `Checklist { items: string[]; show: number[]; done: number[]; y?: number; x?: number }` CHECKLIST: up to 4 short items, the only place where text besides captions is welcome (usually the CTA)
- `Pill { kind: "button" | "field"; word: string; y: number; w: number; h: number; show: number; lit: number; typed?: number; placeholder?: string; o?: number; r?: number }` CALL TO ACTION inside a pill (set: pillTop with Thread mirrorY = y). kind "button": the word, filled when tapped. kind "field": placeholder, then the keyword typed letter by letter
- `Rings { t: number; at: number[]; x?: number; y: number; r?: number; o?: number }` rings that leave a point: reach, influence, a notification
- `Flood { p: number; from: { y: number; w: number; h: number } }` full-frame accent flood for a loop back into an accent opening; use in Stage's `over`

## sets.ts
- `floor(y = 1060)`
- `sagY(x: number, y: number, d: number, cx = 540, w = 330)` a rope that hangs (d > 0) or a hill that lifts (d < 0) around cx
- `sag(y: number, d: number, cx = 540, w = 330)`
- `pulse(t: number, y: number, amp: number)` heartbeat running to the left; amp 0 = flatline
- `room(x0: number, x1: number, top: number, y = 1060)` a closed room standing on the floor (someone can be left outside on the left)
- `doorRoom(x0: number, x1: number, top: number, doorY: number, y = 1060)` a room whose left wall is open below doorY: draw a door there
- `block(x0: number, x1: number, top: number, y = 1060, r = 40)` a box in the middle of the floor: machine, building, desk, stage
- `step(x: number, top: number, y = 1060)` one step up (level, authority, next stage)
- `stairs(n: number, x0 = 180, x1 = 900, top = 560, y = 1060)` n stairs climbing to the right
- `beamEnd(side: -1 | 1, angle: number, cx = 540, cy = 590, arm = 320)` scale beam; angle in degrees, negative = left side heavier. beamEnd gives the hooks for the pans
- `beam(angle: number, cx = 540, cy = 590, arm = 320)`
- `curveAt(u: number, g = 1)` growth curve, g 0..1 = how much it has grown
- `curve(g = 1)`
- `decline(g = 1)` a curve that falls
- `shackle(y: number, lift = 0, open = 0, r = 84)` ───Ω─── padlock shackle; put a rounded box under it. lift 0 = locked
- `bulb(cx = 540, y = 900, r = 165)` ───💡─── a bulb standing on the line
- `loopAt(p: number, t: number, turns = 5)` ───🌀─── a tangle in the line: mess, confusion, complaint. loopAt is the same handwriting inside bubbles
- `tangle(t: number, cx = 540, y = 760, w = 250, h = 190)`
- `lid(open: number, y = 800, w = 400)` upper lid of an eye, open 0..1. Mirror it for the lower lid
- `pillTop(w: number, h: number, y: number, r = Math.min(h / 2, 60))` upper half of a pill or field centred at (540, y): give Thread mirrorY={y} for the lower half
- `waves(list: Wave[])`

## Stage.tsx
- `FLOOR_Y`
- `CAPTION_Y`
- `STROKE`
- `Thread { pts: Pt[]; accent?: number; mirrorY?: number }` the one line. accent 0..1 = how much of it is coloured
- `Stage {
  theme?: Theme;
  pages?: Phrase[];
  mood?: (t: number) => number;
  camera?: (t: number) => number;
  children: (t: number) => React.ReactNode;
  over?: (t: number) => React.ReactNode;
}`
