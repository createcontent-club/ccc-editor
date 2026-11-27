# CCC editing principles — every format

These are how CCC thinks about visuals, learned from the owner's storyboard reviews. They apply to **every format that
shows animated or real visuals** (Split Screen today, every future format). A format file (`formats/<id>.md`) only adds
its own layout and exceptions. Read this file before planning any visuals.

Each principle: the rule, then **Why** (the thinking behind it), then where the engine checks it (`!` lines in
`ccc visuals` / the build check — fix every `[must]`; `[aim]` lines get at most 2 plan revisions, see SKILL.md Step 4).

## Index by stage of work (read this first)

Principles were written round by round, so related ones sit far apart. This map groups them by the stage of the edit.
**✓** = the engine or the templates check or apply it by themselves (`[must]`/`[aim]` lines, automatic layout); the rest
is your judgment. **→N** = extended by a later principle N: read both, N wins where they differ.

| Stage | Principles |
|---|---|
| Hook (first seconds) | 3 · 30✓ · 32 · 33 · 55✓ · 61 · 72✓ · 82✓ · 110✓ |
| What to show: meaning before templates | 1 · 2 · 4 · 5✓ · 12 · 16 · 21✓ · 35 · 36✓ · 39 · 45✓ · 47✓ · 48✓ · 49 · 54 · 64✓ · 69✓ · 88✓ · 89✓ |
| Real material, pages, people | 15✓ · 17 · 18 · 20 · 26 · 42 · 51✓ · 59→96✓ · 77✓ · 85✓ · 90✓ · 96✓ · 98✓ · 104✓ · 106✓ · 111✓ |
| Frameworks, comparisons, returning visuals | 6→76 · 7 · 31→78✓ · 38 · 40 · 46→79 · 76✓ · 78✓ · 79✓ · 86✓ · 100✓ |
| Layout and composition | 8 · 9 · 13 · 24 · 25 · 56✓ · 60✓ · 62 · 65→103✓ · 66→77✓ · 71✓ · 87✓ · 94✓ · 97✓ · 103✓ · 104✓ · 107✓ · 109✓ |
| Motion and rhythm | 19✓ · 34✓ · 37✓ · 41✓ · 44✓ · 50✓ · 58✓ · 63✓ · 68✓ · 70→75✓ · 75✓ · 83✓ · 84✓ · 101✓ · 105✓ · 108✓ |
| Text on screen and color | 10 · 14 · 27 · 57→81✓ · 67→73✓ · 73✓ · 81✓ · 93✓ |
| Captions, cuts, camera | 23✓ · 91✓ · 92✓ · 102✓ |
| CTA | 11 · 22 · 28 · 29→80 · 43→80✓ · 53→80✓ · 80✓ · 99✓ |
| Dynamic: proof under the captions | 74✓ |
| Sound | 95✓ |
| Working with the client | 52 |

## Timing — the ONE table (every other mention of seconds points here)

| What | Rule |
|---|---|
| One look (layout) on screen | 3–5 s, then the presentation changes (same people/idea may continue — principle 37) |
| New beat (a value, a line, a tag, a new card) | at least every ~3 s; never more than 5 s without anything new |
| A single moment | at least 1.2 s; every element stays long enough to read (the engine prints `[must]` when it doesn't) |
| Real video clip (subject footage, interview, ad) | may run up to 8 s on its own — it moves by itself |
| Client's own screen recording | may run up to 15 s |
| The hook | one IDEA for the whole first claim (often ~10 s), built as 2–3 consecutive moments that keep the same subjects (principles 30–34) |
| Clip downloads | ≤ 20 s each, only the part you will show |

## Meaning first — show the idea, not a picture of something related

1. **Dramatize what is said, literally.** Turn the speaker's metaphor or claim into its own little scene: "you use
   Claude like a search engine and waste 90% of its power" → a search bar with Claude's logo where a query gets typed,
   then a power meter: 10% used, 90% wasted in red, counting up on "90%" (`search` + `meter`).
   **Why:** the viewer must understand the sentence with the sound off; a related picture (a homepage, a stock image)
   adds nothing.
2. **A screenshot only when the page itself is the subject** — an article, a post, a launch page, a review the speaker
   is talking about, with the spoken words highlighted on it. Never a screenshot as decoration or as "proof the
   product exists", and never a screenshot squeezed next to text. Otherwise: logo + custom animation.
   **Why:** a random page gives no context; the eye searches it for meaning and finds none. *Engine:* screenshot whose
   highlighted text isn't what's said; screenshot used as media next to text.
3. **Every tool, platform or brand named in the hook is visibly in the hook** — its whole logo, clearly, in the
   opening animation (inside the recreated UI, a tile, a hub). *Engine:* hook mentions X without X's logo.
4. **"X does A, B and C" → X connects to A, B, C.** The actor (logo) on top, the things it does below, a line drawn to
   each on its word (`flow` `layout: "hub"`, first node = the logo `file`, no label).
   **Why:** it shows the relationship (one tool → many jobs), not three separate facts.
5. **Abstract concepts get a shape, never a lone word.** "Self-improving loop" → the system's parts connected in a
   closed loop with the dots circling and the name in the middle (`flow` `quad` + `loop` + `center`). A single word
   never stands alone in its own line (the `key` template merges it into the title).

12. **Asset fitness test — before using any real asset, ask: "with the sound off, does THIS picture explain THIS
    sentence better than a custom animation would?"** A found screenshot, photo or page that only *relates* to the
    sentence fails → build the custom animation instead (with the real logo inside it). Finding an asset is not a
    reason to use it. **The hook never uses a screenshot** — it is too static for the first seconds; the hook is real
    footage of the subject or a custom animation that dramatizes the sentence.
    *Engine:* hook is a screenshot / static page.

## Frameworks — announce once, reuse everywhere

6. *(Dopunjeno principom 76, odluke iz referenci 22.11.2026.)* **When the video announces a number of things ("4 files", "3 steps", "5 mistakes"), show it as a framework the
   moment it's announced:** N tiles with icons, content hidden ("?"), so the viewer sees the shape of what's coming
   without spoilers. A total that belongs to all of them ("took 20 minutes") joins them: tiles slide down, a bracket
   connects them, the value appears above (`steps` `active: -1` + `total`).
7. **The same framework returns for EVERY item, through the whole video** (`steps` `active: 0…n-1`), and again at
   the end when all of them are delivered (`active: n` — all revealed, e.g. "a template with all four files").
   Never cover 2 of 4 steps and switch to something else for the rest.
   **Why:** continuity — the viewer always knows where they are; a framework used halfway reads as an accident.
   *Engine:* framework covers k of N steps.

## Brand assets

8. **Logos are never cropped.** Whole, inside the neon tile or alone with a gentle float — never as a photo filling a
   frame (`cover` crops it). The engine renders logo files (`web-logo-*`, transparent PNGs) whole automatically.

## Layout and design

9. **Respect the safe zone and proximity.** Nothing touches the edges of the safe zone; related elements sit close
   together (a comparison's two cards are a pair, not two islands). Connectors (arrows, lines) are *created* over the
   elements they connect, overlapping them, on the beat — not a small symbol floating in a gap.
10. **Every mark must read as intended.** A line, stroke or shape that can be mistaken for a glitch (a strike-through
    passing between two lines of text) is worse than no mark — show "old/bad" with dimming, desaturation and the red ✗.

13. **Always breathing room between elements.** No element is ever pushed against another (a value pill touching a
    title, a label touching a line): keep at least ~40 px between separate elements and let the layout move to make
    room when something new arrives — alignment comes from consistent gaps, never from squeezing.
14. **The drawn highlight is only for text that stands alone with room around it** (a headline, a news title being
    read along). Inside diagrams, flows, cards and lists there is no drawn highlight — emphasis there comes from
    weight, color and focus (dimming the rest). Templates follow this automatically.

## Calls to action

11. **CTA moments get the most care.** When the speaker offers something (a template, a guide, a checklist, a free
    resource), show *that resource* as a custom visual — ideally the video's own framework delivered complete (all
    items revealed). "Comment KEYWORD" is a native Instagram comment: the keyword typed into "Add a comment…", posted
    as a normal comment, a heart, then the creator's reply (`comment` `platform: "instagram"` `typing: true`) —
    prominent through the size of the whole card, never plain text that can be missed (see 29: native proportions). *Engine:* "comment …" spoken without a comment visual.

## Real subject — fill the video with the real thing (review ai-actor-0 v1)

15. **A video about a concrete person, product or event is filled with REAL visuals of it, as much as possible.**
    Find several different photos/clips of the subject — one for each moment being described (her daily posts, her
    role, the ad, the backlash) — not one or two photos repeated. A template only for what is truly abstract.
    **Why:** the viewer came for that person/thing; animations about a real subject feel like filler and lower trust.
    *Engine:* real material in < 50% of moments; a person/character subject shown in < 4 different pictures.
16. **Concrete claims and numbers are proven, never drawn.** "400,000 followers", "$38,000 per ad" → the source that
    says it (article, profile, report) as a screenshot with that exact figure marked on the word. Custom stat/chart
    cards only for general numbers that have no source to show. **Why:** proof makes the video credible; a custom
    counter of a real claim looks invented. *Engine:* number in a stat/notify/checklist/… while the speaker says it in a
    video with a concrete subject.
17. **On a screenshot, mark exactly what is being said.** When a larger piece of text stays on screen (a headline,
    a paragraph), the figure or name the speaker says gets a marker in the brand color on that word — and the camera
    ends its ONE move with the marked text **in the middle of the frame and big** (a line of text ~70 px), never
    drifting to a corner or staying small. A light article page with marks is shown full-view (not in a small browser
    window) so the camera can come close. *Engine:* long highlighted part without marks; template centers all marks
    together, in the window or full-view alike.

## Never broken framing (review ai-actor-0 v1)

18. **A face inside a shape is centered on the face** — horizontally in the middle, eyes a little above the middle
    (automatic from face detection). **A picture is never cropped into a shape it doesn't fit:** a wide picture, a
    collage or a two-shot goes full-width (spotlight / photo / image) — choose the animation FROM the picture you
    found, not the picture for a planned animation. *Engine:* mediatext with a wide image without a face or with 2+
    faces → error.
19. **Never an empty frame — never more than 0.5 s with nothing on screen.** Something is on screen from the first frame
    of every scene and stays until the next thing arrives: a card with its label enters at once and the number counts up
    on its word; a list or flow starts at the moment's first word; in a `scene` the first actor is there on the moment's
    first word and the next one arrives before the previous one leaves. **Why (owner, transformer v1 s08):** "a very
    important rule: we must never have empty frames longer than half a second." *Engine:* first element later than
    0.5 s, or any gap inside a scene longer than 0.5 s → `[must]`; `stat` template shows the card immediately.
20. **Long picture scenes change pictures.** A mediatext/photo scene longer than ~5 s swaps 2–3 pictures inside the
    same shape on the words (`more: [{file, at}]`), so one image never stands for 8 seconds. *Engine:* warning.
21. **A reveal is shown on the subject itself.** "And she doesn't exist" → her photo glitches and fades to a ghost on
    the word (`spotlight` `fx: {type: "vanish", at}` + short title), not a text card.
22. **The CTA arrives exactly on its word.** The comment visual enters on "comment"; the offer before it (a report, a
    template) gets its own dynamic visual that leads into it. *Engine:* comment moment starting > 0.6 s before the word.
23. **Every cut is clean.** No visible pause, restart, laugh or wrong word left in the edit — after the editorial pass,
    look at every kept line around a retake (the frames and the words) and cut what doesn't belong.

## Precise framing and native look (review ai-actor-0 v2)

24. **Positions are measured against the SHAPE, not the screen.** The shape (frame, card, panel) is always centered
    in its area; the picture inside is cropped so the subject (the face) sits in the middle of the shape. A picture
    that already contains a frame — a portrait in the middle with blurred or flat side bars (screenshots of vertical
    videos, magazine embeds) — is first cut to its real frame, so the blurred sides never count as content.
    *Engine:* `assets.inner_panel` cuts the real frame when preparing every photo; `facePos` centers the face in the shape.
25. **Big overlay text sits low, just above the captions** (spotlight title), never in the upper part of the top half —
    safe zones of the platforms. *Template.*
26. **A picture that doesn't fit the full top half is shown whole, smaller, on a clean background** — never cropped
    to fill (full-bleed only when ≤ 12 % would be cut). Photos in a frame have no browser bar. *Template* (`picPlan`).
27. **Emphasis uses only the brand color — or red for bad/risk.** Never a third color (yellow/orange) for highlights,
    lines or tags. *Template:* `tone: "warn"` is drawn in the brand color.
28. **The CTA follows the words with visuals of the offer itself.** "Want to see China's top 25 companies? Comment …"
    → the report as an object (`resource`: pages enter, title on its word, rows fill, "FREE REPORT" badge), then the
    comment on "comment". A random template (a dot grid) next to a CTA is wrong.
29. *(Dopunjeno principom 80, odluke iz referenci 22.11.2026.)* **Native UI keeps native proportions.** An Instagram comment looks like the app: username + time, the comment in
    regular text, "Reply", the heart — clean and professional. The whole card is big enough to read; the keyword is
    not blown up.

## The hook — how to decide what goes in it (review aazar-trial-1 v1 + the owner's own answers, 13 Nov 2026)

The hook is not "the first scene". It is the first CLAIM of the video shown as one connected visual. Decide it in this
order, every time, before planning anything else:

30. **First: WHO or WHAT is this video about? Show exactly that, recognizably, from the first frame.** The faces,
    the products, the brands the video is about — the thing a viewer recognizes at a glance and that tells them what
    the video will be about. That is what stops the scroll, not speed.
    **Why (owner):** "it doesn't have to be crazy dynamic — just present what will catch the viewer's attention and
    hints at what the video will talk about." Two logo tiles were "too slow and didn't show what's adequate" because a
    logo alone doesn't say who is fighting; the founders' faces do. *Engine:* first moment without a real picture of the
    subject while research.json has one → warning.
31. *(Dopunjeno principom 78, odluke iz referenci 22.11.2026.)* **Is the video a comparison / a conflict ("X vs Y", "A did this, B did that")? Then BOTH sides are in frame at the
    same time, for the whole comparison — and the animation happens ON them** (`faceoff`: two cards side by side, VS
    in the middle, each side's numbers land on their word, the losing side in red and slightly muted). Never one side,
    then the other in a separate shot; never the two sides as separate scenes.
    **Why (owner, s03):** "they are compared the whole time, which by itself says both have to be in frame at the same
    time, and then animate what is being talked about." *Engine:* the first claim says "vs"/names two subjects that
    research has pictures of, and the opening isn't a two-sided visual → warning.
32. **The hook lasts until the first claim is complete, as ONE idea** — here "Beauty Wars … Rare did 4.2M while
    Kylie only did 740K" (~10 s), and it keeps going while the next sentences are still about the same comparison
    ("you might think Selena has a smaller audience… wrong, 430M vs 390M"). The same subjects stay on screen the
    whole time, but the look changes every 3–5 s (principle 37 and the timing table): faces face-off → their
    revenue as pillars → the question on their faces → follower pillars.
    **Why:** the opening sets up the question the video answers; cutting it into 3-second scenes breaks the setup and
    makes the opening look like scenes from the middle.
33. **Numbers of the first claim live on the subject they belong to** — Rare's revenue under Selena/Rare, Kylie's under
    Kylie — never as a separate stat card next to a picture of something else.
34. **Calm is fine; empty or abstract is not.** The hook may be still and simple (slow zoom, gentle float, values
    counting up) as long as the subject is big and clear. A plain headline, an icon, a screenshot or a lone logo is
    never the hook when the real subject exists (principles 3, 12).
35. **The speaker reading the script aloud is not content.** A title or outline read out to remind himself ("Kylie
    Cosmetics vs Rare Beauty" right after the hook line, said flatly, not to the viewer) is cut as `off-script` in the
    editorial pass — check every line in the first ~15 s against: is he telling the viewer something, or reading?

## Recreate the process — custom animation over templates (review aazar-trial-1 v3 + the owner's answers)

36. **When the speaker explains something the viewer has to IMAGINE, recreate that process as a full-screen custom
    animation (`scene`)** — the top half becomes the stage and the things being described act it out on their words:
    "running the same ad with 10 different versions, recycled over and over" → one real ad in the middle, it multiplies
    into 10 copies, the copies cycle around a recycle loop, "just pushing the product" lands as a tag. The actors are
    the REAL assets (the actual ad, product, logo, face); graphics only where no real asset exists.
    **Why (owner):** "a custom card that says one ad is duplicated 10 times means nothing to them — you catch attention
    by recreating the process being explained. Use the template cards as little as possible: custom animations that
    show something happening all the time, combined with the main assets. Templates only when there is literally no
    other solution, or for something abstract that isn't worth explaining in a custom animation."
    *Engine:* a moment with a template card while the sentence describes an action on concrete things → warning.
37. **One presentation stays on screen 3–5 s at most** — the idea and the people may continue (keep following the two
    founders), but the way the information is shown changes: faces face-off → their revenue as pillars → the question
    on their faces → follower pillars that turn into revenue pillars. Real video clips may run longer (they move on
    their own), up to ~6–8 s. This refines 32: the hook is one continuous IDEA, not one frozen layout.
    **Why (owner, s01):** "20 seconds of the same scene must never happen; after 3–5 seconds it has to change."
    *Engine:* non-clip moment longer than 5 s, or a moment whose last new beat is > 5 s before its end → warning.
38. **Numbers of two compared subjects → pillars with each subject's face on top of its own bar** (`pillars`), so the
    viewer sees whose bar is whose and the gap itself ("6x") — never a lone "6x" stat card.
    **Why (owner, s02/s27):** "two pillar charts with their pictures on top of each, so it's clear which chart belongs
    to whom."
39. **A concrete thing that is mentioned is shown with the real thing** — a type of ad ("before and after with reviews
    layered on top"), an offer ("free shipping over $40"), a fact ("it's sold out") — the actual ad, page or article,
    with animation only if it adds something. Extends 15–16 to ad formats, offers and features, not only people.
40. **A connector only connects things that are both on screen.** An arrow from left to right needs the left thing
    visible from the start; never an arrow, line or "→" pointing from empty space.
    **Why (owner, s14):** "it makes no sense that the arrow points from left to right while there is no visual on the
    left from the start."
41. **Never two similar-looking animations back to back** — not only the same template: two lists (checklist then
    notify), two card stacks, two number cards in a row read as the same thing and the viewer scrolls away.
    *Engine:* consecutive moments from the same visual family → warning.
42. **The people the video is about stay visible through the whole video**, not only in the opening — in every
    comparison and wherever the speaker describes what they do (real clips of Selena making content, telling her
    founder story, showing before/after).
    **Why (owner, s24):** "the two of them are missing a lot in the video, since the whole topic is about them."
43. *(Dopunjeno principom 80, odluke iz referenci 22.11.2026.)* **CTA: show the content of what is being sent right away** — at the first words of the CTA the resource opens and
    its real contents are visible (sections, pages, the framework of the video delivered), so the viewer waits to hear
    how to get it. That keeps them watching to the end.
    **Why (owner, s28):** "show the data of the document right away so people wait to hear what they need to do to get
    it — which increases watch time."

44. **What is already on screen never resets when something new arrives.** When the next value, set or line
    lands, only the thing that CHANGED animates; everything that stays the same (a number already counted up, a label,
    a face, a bar height) stays exactly as it was — no recount from zero, no fade-out/fade-in, no jump.
    **Why (owner, v4 s02):** "when Kylie's counter appeared, the counter above Selena that was already in frame reset —
    a random error." It reads as a glitch and breaks trust in the whole graphic. *Template:* `pillars` keeps unchanged
    values and labels still; new templates must follow the same rule (test: render a frame just after the second beat).

## Software and AI-tool videos (review test-video-petar v1, owner's answers 14 Nov 2026)

Most CCC clients talk about software (Claude, ChatGPT, Notion, Instagram...). In these videos the "real thing" is a
screen: the tool's interface doing the thing the speaker describes. v1 of this test passed every automatic check and
still failed: a lone logo as the hook, a dimmed article where only small random text was readable, and icons standing
in for actions (a video-camera icon for "record your screen", a link icon for "a random tab").

45. **The tool in action is the visual. An icon never stands for a concrete thing.** "You record your screen" → the
    tool's real interface: the recording starts (red frame, timer), the cursor does the task, a voice waveform moves on
    "you talk". "It's called Record a Skill" → the "+" menu opens and that exact menu item lights up on its word. A
    generic icon (camera, link, sparkles) is only for something truly abstract.
    **Why (owner):** the viewer must see what happens with the sound off; an icon is a label, not an action.
    *Template:* `app` (Claude, ChatGPT, Notion, Google Sheets; phase 1, 14 Nov: Instagram profile / insights / DM inbox and iPhone notifications on a phone, Gmail, n8n / Zapier / Make automations, and `web` = a real page with cursor, marker and scroll; phase 2: Gemini, Perplexity, Midjourney, Slack, Google Calendar, Stripe and Shopify dashboards, Google search; phase 3: Claude Code terminal, Cursor / VS Code, Canva, CapCut, Meta Ads Manager, YouTube Studio, TikTok; phase B: apps as data (AI chat / list / dashboard) and `custom` for any tool with its real name, color and logo; answer 2: "a real copy of the Claude interface, and of a
    few other well-known tools, so it can always be used"). *Engine:* an `app` of the video's tool counts as real
    material and carries the tool's mark in the hook.
46. *(Dopunjeno principom 79, odluke iz referenci 22.11.2026.)* **The same thing never stays through the whole video. Continuity comes from callbacks.** The interface may return,
    but every return is a new presentation (a close-up of the menu, the skill card, the comparison, the comment box),
    and the look changes every 3–5 s (principle 37). Build continuity by setting something up early and paying it off
    later: the actions the cursor does become the skill's steps; "it runs itself" = those steps tick by themselves; "a
    random tab becomes part of the job" = a new red step is added to the same card.
    **Why (owner, answer 1):** "we must never have one same thing through the whole video." A callback keeps the story
    connected without freezing the screen.
47. **A result is shown happening, not labeled.** "It runs the whole thing itself" → the steps tick ✓ one by one and
    the cursor moves with no hand on it; never a stamp that says "Runs itself" on top of a static icon. A tag or stamp
    may only name an action that is already visible.
48. **Old vs new = two objects, not two sentences.** "Before, you had to write every step by hand… this skips it" → a
    long document being typed slowly (dims with a red ✗ on "nobody was doing that") against the one record button and
    the finished skill card (✓). A `versus` card with only words is the fallback, and its labels never leave one word
    alone on a line.
49. **A warning lands as a consequence on the thing it is about.** "If you wander into a random tab, that becomes part
    of the job" → the cursor drifts to an unrelated tab and that tab appears as a red step in the skill. Not a headline
    card about the warning.
50. **A short bridge sentence (under ~2 s) gets no visual of its own.** "Most people still haven't heard about it" is
    carried by the previous moment (the menu item with its "NEW" badge stays); a filler template there (a dot grid)
    only adds noise.
51. **On a screenshot, exactly the important text is visible: big, sharp, in the middle.** The headline (or the marked
    phrase) is what the camera ends on; a frame where the readable part is small side text while the headline is dim or
    cut is a failed moment, even if the plan saved. If the focus box does not contain the whole `--find` phrase (a
    3-line headline found as one line, `⚠ … veći od ekrana`), shoot again with a phrase that fits; never deliver it.
    **Why (owner, answer 4):** "we must always make sure exactly what matters is visible on screen; last time you left
    small random text visible instead of the headline that matters." *Engine:* the phrase finder skips sticky/hidden copies and
    prefers the real headline; a cut-off focus is `[must]` and fails the build check; Split Screen builds stop at
    `CCC_REVIEW_NEEDED` with a sheet of every moment (middle + final frame) that Claude must look at before `ccc export`.
52. **Ask the client for a file only when nothing else can show it.** If the process can be recreated with a custom
    animation (with the real UI kit), recreate it. Ask only for what only the client can make: a personalized screen
    recording of their own account, dashboard or workflow. One sentence, saying exactly which moment it is for.
    **Why (owner, answer 3).** It is the one allowed exception to "no approvals in between".
53. *(Dopunjeno principom 80, odluke iz referenci 22.11.2026.)* **A CTA that asks for a comment gets the native comment UI** (extends 11): "tell me what you taught it" → the
    Instagram "Add a comment…" field opening with a blinking cursor, big and readable at once; never a small headline.

## People and events — the story kit (14 Nov 2026, phase 1)

54. **A story about people and events gets a story visual, not a card of words.** Time → `timeline` (the pointer moves
    to each date on its word, the real photo above it); "she said …" → `quote` with the person's face and the exact
    quote, highlighted as it is read; relationships → `network` (faces + the relation drawn as a line on its word);
    "who is this" → `dossier` (portrait + sourced facts); an interview/appearance → `lowerthird` on the real clip;
    a transformation → `compare` (before/after wipe); a place or spread → `map` (pins on real coordinates); breaking
    news → `breaking` (TV banner over the real footage); a number that moved with an event → `trend` (marker on that
    point); "top 5" → `ranking` with faces; a jump in time → `date` (calendar flip); a document → the real page with
    redacted phrases and a stamp; a number about someone → `stat` with their face. **Why (owner):** "make as many visual options as possible for
    scenes about characters and events" — the people stay on screen (principle 42) and every fact is visibly sourced
    (16). *Engine:* timeline 2–5 dated events, quote ≤ 160 chars with name and highlights inside the quote, network
    links between existing people, dossier with a real portrait, compare with both pictures, map pins with real coordinates, trend events on existing points, ranking 3–5 rows.

## Dynamic Edit round 1 on the Ramp video (21 Nov 2026), rules for every format

55. **The first frame is never empty.** The opening visual (real footage, photo, the hero, the first icon or logo) AND the
    text hook are on screen from frame 0: they may still animate (settle, scale), but never start invisible; the video
    starts on the picture, not on a background. (Repeated by the owner on dyn-meta v2 s01: "mora da bude kao pravilo".) **Why (owner):** an empty first frame
    looks like a glitch and loses the scroll. *Template:* the moment that starts at 0 s has no entrance (TopHalf).
56. **A visual that doesn't fill the screen sits in the middle: equal empty space above and below it.** In a full-screen
    scene the stage (and the picture that fills it) is centered vertically, the captions follow under it. **Why (owner):**
    unequal margins read as "pushed up". *Engine:* Dynamic scene 3 stage at y 480 (480 px above, 480 px below), captions 1440.
57. *(Dopunjeno principom 81, odluke iz referenci 22.11.2026.)* **Text is never the visual on its own.** A phrase on screen always comes with a visual: an icon, a logo, a face, the
    real thing it talks about. Text alone (a bare headline) is not a scene. **Why (owner):** "nema smisla da bude": the
    viewer gets nothing the captions didn't already give. *Engine:* Dynamic refuses `headline` (`[must]`; use `key` with an
    icon, a real visual, or `talk`); Split Screen gets the same rule later, with a better text+visual system.
58. **The last visual stays until the last frame.** Nothing exits at the end of the video (card, shadow, picture): the
    final frame is the full final state. *Template:* the last card and its shadow never fade out.

## Dynamic Edit round on the Meta One video (22 Nov 2026), rules for every format

59. *(Dopunjeno principom 77, odluke iz referenci 22.11.2026. Za istaknut TEKST na stranici važi 96: kamera ka rečenici, ostatak 20 %, bez lift kartice i bez zamućenja.)* **Highlighting by cut-out: the rest fades into the picture's own background, or the part lifts out.** Measure the
    background around the highlighted part. Uniform (a white article, a dark page): behind the whole picture stands a
    shape of that color and the rest lowers its opacity into it, no "cut" edge. Not uniform (a gradient, a photo, a hero
    banner): never a flat cut-out, the page blurs and darkens and the highlighted part lifts out as a card with a soft
    shadow. **Why (owner):** "nemoj boje da uzimaš zdravo za gotovo" and (v6) "bolji način za highlight scena koje nisu
    čisto bela ili crna pozadina… sistem za svaku sličnu situaciju". *Engine + template:* `dimBg` or `lift`
    (assets.around_color: share of ring pixels close to the median), PicLayer.
    **A page (screenshot) is never cropped by a camera zoom** (owner, 22.11.: "kao Dynamic (lift)"): the page stays
    whole in its window or phone, the rest blurs and darkens, and the spoken part lifts out BIG as a card in the
    middle: exactly the lines from the first to the last spoken mark, the full width of the text column, with the
    markers on them, so no line is ever cut. *Template:* Screenshot `liftBig` (Split and Dynamic scenes 2 and 4).
60. **Everything important sits inside the safe zones.** Nothing readable under the top Instagram/TikTok bar (y < 240 on
    a stage at the top of the screen) or the bottom UI. A light phone screen (Instagram) fills the stage edge to edge on
    white (no black frame or side bars), framed in the part below the top bar, which stays white. **Why (owner):**
    "biće prekriveni kada se objavi video". *Template:* AppUI `safeTop` (Split top half and Dynamic scene 2: 240,
    Dynamic scene 3: 0, its stage is already in the middle of the screen).
61. **A two-line Stacked hook on the split line sits with its seam on the line**: the join between the top and the
    bottom row is exactly on the split, not the middle of the block. *Engine:* hook.py, placement `line`.
62. **An icon card has a layout that fits the space.** Under the captions (Dynamic scene 1) the icon goes LEFT of the
    text and the text is left-aligned (`key` `layout: "row"`, lower, not pushed into the captions); in a big stage the
    icon stays above. The card is always centered as a whole (the text block is as wide as its longest line).
    *Engine:* Dynamic sets `row` for scene-1 cards by itself.
    (Also from this round: the chart card is on screen from the first frame and its bars grow on the word, principle 19.)

63. **Nothing stands still on screen for more than 2 seconds, through beats, not through floating.** A new part, a
    label, a value, a reveal on a word, or a detail that belongs to the element (the hidden "?" tiles of a framework
    scan in a wave, "typing…" before a message, "Seen" after it). Never a generic float or breathing of the whole card:
    it looks strange, especially at a cut (owner, v6: "celu ideju tog blagog pokreta bih izbacio"). *Engine:* more
    than 2.5 s between beats is an `[aim]`: add a beat in that gap or split the moment.

64. **Make the abstract concrete before reaching for a template.** For every sentence that is advice, a tip, a feature or
    a framework, first ask: where does this actually happen? On the phone (an Instagram story, the DMs, the insights,
    a reel, a payment), in a tool, or in the real world. Show THAT: the real UI acting it out, the real thing, the
    client's own material. "Spotlight puts your story in front of everyone" → the real story tray where your story
    slides to the front; "you spot who's most interested" → the story's viewer list with "watched 3×"; "comment GUIDE"
    → the DM where the guide arrives automatically. A card with an icon is the last resort, and an icon is only a detail
    inside a real context, never the hero of a scene. **Why (owner):** "videi i dalje izgledaju šablonski… ne želim da
    svim klijentima videi liče jedni na druge". *Engine:* at most 2 moments per video where an icon is the main visual
    (`[must]`; a card next to the face in Dynamic scene 1 doesn't count); at least 60% of moments real material or
    real UI, also in advice videos (`[aim]`). *UI kit:* Instagram `stories`, `story`, `reel`, `dm` next to `profile`,
    `insights`, `inbox`.
65. *(For a visual standing alone in the top area, 103 wins: it is centered, not pushed to the captions.)* **Compact: visuals are big, close to the captions and close to each other.** Gaps between the elements on screen
    (visual, captions, card) stay as small as reads well, so the eye barely moves: about 40 px of visible space
    between an element and the captions under it (owner, v7: "doslovno može duplo manji razmak"). A visual covers as
    much of its space as it can and sits toward the middle of that space, not hugging an edge with emptiness on the
    other side (owner, v6). What appears first stands near the captions (or the split line); every new part pushes
    the group up, never down into the captions. A card under the captions (Dynamic scene 1) starts right under them.
    *Template:* Dynamic `CAP4_GAP`, AppMoment measures from the visible bottom of the content.
66. *(Dopunjeno principom 77, odluke iz referenci 22.11.2026.)* **Nothing is cut, and the surroundings belong to the animation.** A UI is shown whole: either the part being talked
    about as a complete floating card (the story tray, the DM thread, the viewer list, the notification stack) or the
    whole device, never a phone or window cut at the left/right edge. In a full screen scene the background is ALWAYS
    our premade background (never plain black, never the app's own panel): the UI is drawn as its elements only
    (notification cards, story avatars, message bubbles, rows), floating on it (owner, v6). In a split the
    surroundings may take the UI's own color so the frame reads as one piece, and then the UI has NO card frame: no
    rounded corners, no shadow, no edge lines; it simply continues into its surroundings (owner, v8: "nema razloga da
    ovo bude unutar placeholdera… već da sve bude kao jedna celina"). A card frame only where the UI floats on our
    background. The surroundings take the app's exact background color (beige Claude, white Instagram, grey Meta
    Business), not plain white. A zoom into a part of a desktop app is the same card shrinking from the whole window
    to that part while everything around it fades into that color: the stage edge never cuts the window. *Template:*
    TopHalf/AppMoment `seamless`, `appBg`, fitRect zoom → card (Split Screen and Dynamic scene 2 share `SplitTop`). **Why (owner):** "nikako ne smemo da
    imamo isečene ivice". *Template:* AppMoment `fit` ('component' default, `frame: "device"` for the whole phone,
    `focus` for a named part).

67. *(Dopunjeno principom 73, odluke iz referenci 22.11.2026.)* **In full screen scenes the captions sit on a black see-through box**, whatever caption style the client chose,
    so they read over any picture or UI (owner, v6). In Dynamic scene 4 the captions follow the element: element and
    captions are one group in the middle of the screen. No shadow gradient in full screen scenes.
68. **A scene change lands on a jump cut when one is near** (within ~0.4 s): the cut and the change happen in the same
    frame, never a cut followed a moment later by a scene change (owner, v6). *Engine:* dynamic.place_captions snaps.

69. **When the point of a page is one sentence, show the sentence, not the page.** A screenshot in a phone or a window
    only earns its place when the page itself proves something (its look, the brand, several parts the speaker walks
    through). When the speaker only needs one line of it ("they put Competitive Insights behind a paywall"), that line
    is the visual: big, in the middle of the screen, the spoken words marked in the brand color, with a small source
    chip above it (the site's favicon + domain) so the text never stands alone (57). **Why (owner, v7):** "nema nikakve
    poente da bude u mockup-u telefona". *Template:* `news` with `layout: "center"`; the favicon comes from
    `ccc logo <name> <brand> --domain <site>`. *Engine:* a scene-4 screenshot with one marked phrase gets an `[aim]`.
70. *(Dopunjeno principom 75, odluke iz referenci 22.11.2026.)* **One motion system for every template.** Things enter from 24 px below while they fade in, softly, without a
    bounce, and arrive in about 0.35 s. They enter in reading order: top to bottom, left to right; a new row lands
    UNDER the previous one, never on top of it (owner, v7: "da se malo više smooth ulaze asseti, normalnim redom").
    A beat on a spoken word wins; parts without their own word follow each other 0.12 s apart. What is already on
    screen never moves, except to make room (0.3 s). No exits (hard cuts). An emphasis on a word is a short 0.25 s pop.
    *Template:* `remotion/src/motion.ts` (MOTION, enterK, staggerAt, reflowK, wordPop), used by TopHalf `prog`/`pop`/
    `beat` and by every app list (`arrivals`).
71. **Nothing on screen is ever cut, including its effects.** A glow, a shadow, a ring, a highlight that scales up: the
    frame around an element always has room for everything it draws, not only for its box. A cut glow looks like a
    bug (owner, v7: "nikad ne bi trebali da imamo tu situaciju da je bilo koji vizuelni element isečen na bilo koji
    način"). *Template:* fit frames include the effect bleed (the story tray with its spotlight glow). *Engine:* the
    geometry check measures every element's drawn box against its frame and the screen.

## Reference round: 20 CCC reels, owner's decisions (22 Nov 2026)

The 20 agency reels in `references/reels/` were analysed frame by frame (`references/analysis/`). Where they differed
from these rules, the owner decided (PLAN.md §29.6). These principles win over the older ones they name.

72. **The hook lasts as long as the first sentence or claim, not a fixed time.** It ends on the first word of the next
    phrase: at least 1.6 s, normally up to ~4 s (median in the references 2.8 s). Longer only when the visual under it
    changes on every phrase (a mini story under the hook). Where a jump cut is near the end, the hook ends on it and the
    framing changes there. Hook and captions may stay together (owner kept ours).
73. **No captions on a full screen of UI, a page or a graphic** (16 of 20 references): the screen speaks for itself
    (typing, a marker, a stream, the camera on the spoken line). Captions stay on real footage and b-roll. Replaces the
    caption box of 67 for those scenes; 67 still holds for full-screen real footage.
74. **Under the captions goes real proof, almost on every concrete noun** (16 of 20): Stripe payments, an Instagram
    header with a counting follower number, real reels with view counts, a clip, a Notion page, a tool chip, the comment
    field, a DM, a short list. An element holds 0.8 s typically (0.3 s inside a fast sequence) to 3.5 s; the speaker is
    alone ~2.5 s at most (up to 5 s on an opinion or a lesson). In a wide shot where the head sits low, the card goes
    ABOVE the head (the speaker can point up at it). The numbers on proof are always true: from the client's files,
    links or words, never invented.
75. **Things enter and leave, cleanly, never with a glitch** (owner: "ne bih radio glitch efekat… išao bih sa nekim više
    clean varijantama"). Cards enter with a bloom: present at full size at once, a soft white glow that settles in
    0.1 to 0.3 s, no slide. A block that ends leaves with a short fade + blur + slight scale down (0.2 to 0.3 s); the
    hook leaves the same way. A swap in the same frame (side A to side B, problem to promise) is a quick crossfade with
    a light flash. Lists still stagger 0.08 to 0.12 s. No glitch, RGB split or CRT effects.
76. **A framework is announced with what it is about, never with "?".** Tiles show their icons (the topic is visible,
    names come on the word) or a real list is shown blurred; the active step is sharp, done steps dim, future steps
    ghosted, every tile keeps its position.
77. **A real screen is shown as itself.** A screen recording or a real app (Instagram, Notion, a calendar, Claude) runs
    edge to edge in its own colors; our dark background is for graphics and abstract scenes. The camera may zoom into
    the spoken part (up to ~2x) when the rest blurs or dims, so the frame edge only cuts what is already out of focus;
    an article keeps the lift card (59) so no readable line is cut.
78. **A comparison can swap in the same frame**: side A, then on the word for side B the same card changes to B (a
    profile, a tool, the numbers). Both sides at once (31) stays for a side-by-side argument; the planner picks.
79. **A callback may be the identical card** when the idea comes back (17 of 20 references), with one change of state
    when it means something (a step lit, a number grown). A whole video may live on one real object whose state
    changes. The same pattern per item (title, proof, face) is allowed within a video.
80. **The default comment CTA is the input field**: the creator's avatar, a dark pill with the keyword typed in caps
    (first letter at +0.32 s, whole word by +0.6 s), the send button; it stays to the last frame. "Follow us" gets a
    follow card (avatar, name, check, Follow turning into Following). The offer before it is a callback of the tool or a
    resource whose content is either shown (43) or blurred for curiosity; the planner picks.
81. **Big text, at most twice per video, always over an image** (the speaker or a UI dimmed to ~30%), never on an empty
    background: a thesis, a number or a step title. Text alone on a plain background stays forbidden (57).
82. **The hook carries proof from frame 0, and the proof tells a mini story** (14 of 20 references): when the hook names
    something real, a card stands under the hook from the very first frame (no empty frame, no entrance). On each phrase
    of the first thought the SAME frame changes content (swap, 78): problem → promise, who → what → result (R10: logo →
    story pages → profile → payments). In Dynamic the hook then sits above the head and the card under the captions
    (owner's choice: hook and captions stay together, d02); with no room above the head a compact card stands under the
    hook and rises under the captions in one move when the hook ends (reflow, 44).
83. **A turn is shown by taking things away**: on "but" / "however" that starts a new sentence, the visual leaves and
    only the face stays for 0.8 to 2 s; the next visual comes with the next point. Contrast reads stronger than another
    card.
84. **Full screen without the speaker is short**: a UI, page or graphic over the whole screen holds 1 to 2.8 s and the
    camera ends on the spoken part; longer only while it moves by itself. A card under the captions holds 0.8 to 3.5 s.
    A result can be a fast montage of real proof (posts, numbers, clips) at 0.2 to 0.6 s per shot.
85. *(For highlighted text, 96 replaces the blur: the sentence stays full, the rest fades to 20%, the camera starts moving at once.)* **The camera moves through a real screen only on the word that names a part of it** (R19): the whole page first,
    then on "$20,000" the camera goes in (up to ~3x, ~0.45 s) to that number, the rest blurred and dimmed; on the next
    named part it travels there; "all" pulls back. Never a move on a timer.
86. **One system visual returns with a new state** (R20, R02): in a split video the top half keeps coming back to the same
    real object (a calendar, a dashboard, a profile, the framework, the tool) and each return shows what changed (an empty
    slot → block 1 → block 2 → full). Between returns the top shows the real tool doing the step. Template cards (text and
    icons) are the exception: at most 3 in a split video; a returning system counts once.
87. **Two people in the frame stay two people**: when the recording shows two people (interview, podcast, dialog), the
    speaker frame holds both faces the whole time; the reaction of the second person is part of the proof (R02, R19, R20).

88. **A spoken phrase calls for its technique** (the references' triggers): "our clients" → a fast run of the real client
    profiles; "seven-figure", "200k a month" → real payments; "N steps / things" → icon tiles that reveal the topic, then
    the same frame after every item; "X followers" → a profile header counting; "X views" → real reels with view badges;
    "Claude can…" → the tool's logo over its real result; "which is…" → a dictionary definition; "an editor" → a role
    card; "the result" → a fast montage of real results. Use the technique only with true values; with nothing real, the
    speaker alone is better than a made-up number.
89. **Every video type has a flow** (from the references): framework (announce the frame, the same pattern per item, back
    to the frame with the next item active), feature list (feature pill → its real UI in the same place → one example),
    AI skill (tool logo over the result → the pain as a message → the tool doing it on the word → fast montage of
    results → CTA), story/argument (subject from frame 0 → who/what → numbers with source → the turn on "but" → the
    consequence → the lesson → CTA). Pick the flow first, then the moments.
90. **One client, one visual package**: logos, the client's avatar and recurring systems used in earlier videos come back
    in the next ones exactly the same (recognition across a client's feed); fetch only what is new.

91. **Every caption is readable** (audit 24 Nov): a caption shorter than 0.3 s only flashes; the engine merges it with its
    neighbour (never across a cut or a scene change). The caption never lies on the chin: a punch-in that would push the
    chin into the caption is dropped for a smaller one, down to the wide shot.
92. **Zoom follows the source quality**: a sharp source gets the 15% punch-in on jump cuts; a source already enlarged
    (720p, WhatsApp, a horizontal recording turned vertical) gets 8% or 5%, so the picture never goes soft.
93. **Brand color stays readable**: text in the brand color on a light theme is darkened automatically to the same hue
    with 3:1 contrast (fills stay the brand color); the active karaoke word gets a soft dark halo (never a stroke).
94. **What is on screen is centered by what has arrived**: the first side of a comparison or a photo before its facts
    stands in the middle and moves aside (reflow) when the second part comes; a chain of swaps keeps one size and one
    place; an app enters whole and centered, and only then the camera goes to the part.
95. **Turns you can hear**: a swap in the same frame gets a soft click, a highlighted outlier a short ping, a counting
    number its counter sound (Dynamic sound effects, one hit per moment). A sound only goes with what the eye sees
    (owner, forbes 00:07): the counter sound plays only when digits actually roll, never on a word stat ("Thousands").
    *Engine:* `sfx.py` gives `stat` the counter only when its value has a digit.

## Humanoid round (24 Nov 2026), rules for every format

96. **Text on a page is read, not shown** (owner, humanoid-dyn 00:21, with a reference frame): whenever a screenshot
    highlights text, the camera moves TOWARD the highlighted sentence from the first frame (zoom and pan, never a still
    page); that sentence (whole lines, full column width) stays at full opacity and the rest of the page fades to ~20%
    with the same movement; a marker in the brand color runs over the spoken phrase on the word. The sentence ends in
    the CENTER of what is visible (top half in a split, the whole screen in full screen) and stays entirely inside the
    safe zones; the faded rest may touch or cross the edges. Several highlighted parts: the camera travels from sentence
    to sentence on the words. Shoot pages with text to highlight on mobile (`ccc shot --mobile --find … --mark …`):
    big letters, one column across the width. The engine draws this style for every screenshot with marks or a highlight
    (Split top half, Dynamic scenes 2 and 4) and the geometry probe checks the sentence is centered and in the safe zone.
97. **Never a half-empty scene** (owner, humanoid-dyn 00:32): one line of text (a title alone, a label) on a whole stage
    leaves the viewer no reason to stay. A title does not fill the frame: the main part (a side, an item, an image)
    comes at once, and while the story waits for the next visual the frame is filled with what is being said (e.g.
    "brands outside China" → the logos of 2–3 such companies under the title, lighting up on the words). The plan check
    counts a title as empty, and the geometry probe stops the build when the content covers less than 12% of the stage.
    Lists and flows that build on the words keep their slots on screen from the first frame as empty outlines (a blank
    row, a dashed tile) that fill in on the word: the frame is full, nothing is revealed early (templates do it).

## Ramp round (24 Nov 2026), rules for every format

98. **Anything concrete is shown, even in a talking-head moment** (owner, ramp-dyn 00:11): when the speaker names a
    person, a company, an event or anything a real picture can stand for, it appears on that word: in Dynamic a card
    under the captions (logo, photo), in Split the top half. "The speaker alone" is for opinions and turns, never for
    names. The planner prints `[must]` when a `talk` moment names something whose file is already downloaded (the
    logo/photo exists, use it), and `[aim]` for any other name it hears.
99. **Follow CTA = the platform's own follow animation** (owner, ramp-dyn 1:23): whenever the speaker asks to follow,
    show the native Follow button (Instagram blue, TikTok red), no profile picture needed: a finger comes in and taps it on
    the word "follow", the button presses in and turns into the grey "Following". Plan: `follow` without `name`
    (`platform`, optional `sub` = what the account is about, `at` = the word "follow"). The planner refuses any other
    kind under a follow CTA (`[must]`).
100. **Never icons joined by lines as the point** (owner, ramp-dyn 1:20): a takeaway or process is shown with the real
    material of the story, not with generic icons connected by arrows. Use the stairs of real pictures (`climb`: the
    subject at the base, then the real moments of the story climbing step by step on their words, the top glows on the
    payoff), a fast montage of real results, the real UI, or nodes that are real logos/photos. A `flow` whose nodes are
    half or more icons is `[must]` in the planner.

## test-24-10 round (26 Nov 2026), rules for every format

101. **What the speaker says or points at is readable the moment he says it** (owner, test-24-10 00:29): a teaser may hide
    a name (blurred) only until it is spoken. When he points at the tiles and names them, each name sharpens on its own
    word; a name that stays blurred while he says it makes the whole animation pointless. A part's `at` is always the
    word that part shows, never the first word of the moment. *Engine:* the `steps` intro sharpens each name on its `at`
    (2 to 3 steps get bigger tiles and names); `ccc visuals` prints `[aim]` when a label (steps, checklist, headline,
    flow, versus, climb) sits on a word where its text is not heard.
102. **Captions are bigger in every format** (owner, test-24-10 +15%, then forbes "a touch smaller" −5%): Inter SemiBold
    64 px (was 58), same look and animation, and a touch closer to the chin (center 0.25 × face height under the chin,
    was 0.30). The black plate of the Box style is lighter (owner, forbes v4: "too dark"): 62% black, was 85%.
    *Engine:* one size and `BOX_BG` in `Captions.tsx` for all formats; caption half heights and `BELOW_CHIN` in
    `captions.py` follow it.

## Forbes round (27 Nov 2026), rules for every format

103. **A visual standing alone is centered in its area, by what you actually see** (owner, forbes 00:05 and 00:46): in
    the top half of a split (Split Screen, Dynamic scene 2) every element that appears on its own (a card, a definition,
    a logo, a list, an app component, notifications) sits in the MIDDLE of the area: the empty space around it is even
    on every side. Not near the captions, not in a corner. The center is measured on the real visual (the union of
    everything drawn: cards, text, images, icons), not on the template's box, so a left-aligned definition or a narrow
    card is centered too. A list that grows re-centers smoothly as each part arrives. Cards tied to the captions in
    Dynamic scene 1 keep their place by the captions. The center is taken from the moment's FINAL look and never moves
    during the animation (owner, forbes v2 00:22 and 1:23: measuring every frame made the group jump when a name
    sharpened or "Follow" turned into "Following"). *Engine:* `TopHalf.tsx` `CenterFit` measures a hidden copy of the
    moment at its end (layout only, no entrance animations) and moves the visible one to the center of the safe area; `Stack` keeps the visible part
    centered; app components (`AppUI.tsx` fit) center their visible part the same way.
104. **Focus in a UI dims the rest, it never crops** (owner, forbes 1:04, the rule of 96 for every UI): when the camera
    moves to a part of an app (a toast, a menu, a draft), the whole app stays and the rest fades to ~20%; no frame
    shrinks around the part, so there are no cut edges and no cut shadows. The faded rest may cross the edges of the
    stage. Real app screens never bring a colored backdrop of their own into the split: iPhone notifications sit on our
    background, in the theme's colors. *Engine:* `AppUI.tsx` keeps the window as the frame and dims the rest
    (`DIM_REST`); the geometry probe ignores the faded rest; `Dynamic.tsx` gives iPhone no backdrop.
105. **A list opens at an even rhythm** (owner, forbes 00:50): rows of a list fill in one by one at a steady pace, never
    two at once and then a long wait. Rows the speaker does not name (an illustration: "look at all the categories")
    are spread evenly from the first beat to the last; named rows stay on their word and are kept at least 0.55 s
    apart. *Engine:* `visuals.py` `_even_reveals` (checklist, steps, flow, climb, ranking, pillars) prints what it moved.
106. **A search is played, not named** (owner, forbes 0:55): when the speaker describes searching (search the website,
    google it, look it up), show the search on a recreated Google: the search bar, the query typed on the word, the
    suggestions, the one she means picked. Not a logo. Nothing that is about to be typed is visible before the typing
    (owner, forbes v2 00:53): the field shows the grey placeholder until the first letter. *Engine:* `app google` with
    `screen: "home"` (logo, bar, `suggest` [{text, pick, at}]); the planner prints `[aim]` when the speaker searches on
    any other kind.
107. **A shadow or glow is never cut** (owner, forbes v2 1:03 and 1:07, "one of the main rules for animated visuals"): a
    cut shadow looks like a mistake in the edit. Whatever frames, clips or highlights a part (a component frame, the
    focus around a part of a UI, the edge of a card) leaves room for the whole shadow and has soft edges; if there is
    no reason to clip, nothing is clipped. *Engine:* the focus hole in `AppUI.tsx` is wider than the part by the
    shadow's reach (`FOCUS_PAD`) with a soft edge; iPhone notifications in a split have no clip at all (the lock screen
    is not drawn); the geometry probe measures parts in a focus hole against the hole, so a shadow leaving it is `[must]`.
108. **An action card is used, not just shown** (owner, forbes v2 1:00): a card with an action button (hire, email,
    follow, buy) gets the interaction that button invites: a cursor (desktop) or a finger (phone) comes in and presses
    the button on the word, the button presses in and turns into its done state (✓). *Engine:* `hire` does it by itself
    on `at` (cursor + click sound); `follow` already taps.
109. **An action in one window of an app shows only that window** (owner, forbes v3 1:03): when the thing happens in a
    single window or panel (writing an email in the compose window, a dialog, a card), the split shows ONLY that window,
    clean, with its whole shadow, and nothing of the app around it: no sidebar, no dimmed inbox, no frame. After the
    action the frame glides to its result (the "Message sent" toast), again alone. This refines 104: dimming the rest
    is for a part INSIDE a page or app that has to stay in context; a window of its own is shown alone. *Engine:* skin
    `soloRect` (`gmail` compose without emails): `AppUI.tsx` draws only that window, no clip, no window background.
110. **The hook is analysed phrase by phrase and the visual follows every phrase** (owner, forbes v3 00:00): a static
    element that only fades in and stands under the whole spoken hook is never enough. Split the spoken hook into its
    phrases ("Here are three principles you must follow" | "if you want to get a column in Forbes"), find the key word
    of each (a number, a name, the concrete thing) and make the frame change ON that word: parts land on the number,
    the same frame swaps to the next subject (`swap`, 78), a name lands on its word, a UI acts. The first frame is still
    full (55): the opening parts are there at frame 0 and "hit" on their word. *Engine:* `planner.hook_analysis`
    prints the phrases with their key words and ✓/✗, `[must]` when the first visual is a static kind with no beat or
    when a phrase has no visual change; `steps` at 0 s shows its tiles at frame 0 and pulses them in order; a single
    `logo` takes `name: {text, at}`.
111. **What lives in a UI is shown in that UI, not as text** (owner, forbes v3 1:12): when the speaker names something
    concrete that exists in an interface (applications, emails, pitches, DMs, comments, followers, orders, payments,
    views, notifications), recreate it there (applications flood an inbox and the unread count rolls into thousands)
    instead of a stat card or a headline. Always prefer the UI to static text. *Engine:* `planner.ui_over_text` is
    `[must]` on stat, headline, key, pill, define and checklist moments that say or show such a thing, with the UI to
    use; `gmail` `count` rolls ({start, to, at}) and shows in the list header inside a split.

112. **A counter sound lasts exactly as long as the digits move** (owner, aazar-trial-2 v1 00:16 and 00:18): the counter
    sound starts on the frame the number starts to roll and stops when it lands; never a sound with no visible roll
    (a swapped profile, a word like "Thousands", a year) and never a roll that starts after its sound. *Engine:* one
    duration for picture and sound (`counter` in `remotion/src/layout.json`): `counterK` (motion.ts) moves the digits
    from the first frame (ease-out) in stat, balance, igheader and reels views, also in a frame swap; `sfx.py` plays
    the counter for exactly that long and only when `counts()` (the same rule as countUp) says the text really rolls.
113. **Nothing already on screen jumps when something new appears** (owner, aazar-trial-2 v1 00:55, "make this kind
    of animation smooth everywhere"): a group is laid out for its FINAL content from the first frame (space for the
    value under a name is there before the value), so a new line never pushes the rest up or sideways; a deliberate
    reflow is a soft glide (principle 44). *Template:* every moment is centred on its final look (CenterFit), moments
    with video too (the hidden measuring copy keeps the video's frame, `MeasureCtx` in Vid.tsx); the measure counts
    where things are SEEN (translate, `left: 50%` + `translateX(-50%)`, fanned cards) and skips what is invisible at
    the end (owner, 1:51 and 1:57: a group centred by its transform drifted ~70 px left).
114. **Use the space low in the top half, not the top edge** (owner, aazar-trial-2 v1 00:03): the top of a vertical
    video is under the app's bar, so a visual in the split sits as low as it can, a clear gap (~46 px, `splitGap`)
    above the hook while it is on screen and above the captions after it, never pressed against them; free space
    goes mostly above. The opening visual is complete on frame 0 (principle 82) and parts that enter later come in
    quickly and whole, not as a long pale fade. *Template:* Dynamic scene 2 zone = safe top 240 → caption top minus
    `splitGap`, the hook top comes from the engine (`hookTop`), `below: 0.35`; `arrived()` for the opening moment.
115. **A repeated take hidden inside one transcribed word is still a repeated take** (owner, aazar-trial-2 v1 00:51:
    "Kylie leads, Kylie leads with" played as "Kylie leads Kylie leads"): Whisper can merge two takes into one
    sentence, taking a word from each take. Speech in the cut that is no word of the transcript is a warning, and
    after a removed take everything up to the deepest pause before the next kept word goes. *Engine:* `cut.compute`
    cuts from the end of a removed retake / false start to the deepest pause before the next kept word;
    `verify.unheard_speech` (in `ccc verify` and the build) flags ≥ 0.25 s of voice between two kept words with the
    `ccc listen` command to check it (it also found "more more connected" in the same video).
