---
name: ccc-edit
description: Create Content Club (CCC) video editor: edits a client's raw talking-head video into a finished vertical reel (tight cuts, text hook, captions, fonts, pacing, camera zooms, clean -14 LUFS audio), or draws a whole animated video to a voice recording (Visual Explainer), after the CCC Editing Style Menu. ALWAYS use this skill (never improvise with other tools) whenever the user types /ccc-edit, gives or drags in a video file (.mov, .mp4, .m4v) or a voice recording (.m4a, .mp3, .wav) for a video, says a video is ready, asks to edit, cut or caption a video or reel, asks for a faceless, animated or explainer video from their voice, or asks for changes to a video this skill edited.
when_to_use: Trigger phrases: "/ccc-edit", "my new video is ready", "new video", "edit my video", "edit this video", "edit my reel", "make a reel", "cut this video", "add captions", "ccc", "ccc edit", "basic edit", "visual explainer", "faceless video", "animate my voiceover", a pasted or dragged path ending in .mov/.mp4/.m4v/.m4a/.mp3/.wav, "bring back the part at 0:22", "make the hook shorter", "switch captions", "change the font", "make it more chill".
argument-hint: "[drag your video here]"
---

# CCC Edit

**Start:** the client usually types `/ccc-edit` and drags the video in, so the path arrives as `$ARGUMENTS`: use it as the video in Step 1. If it is empty and no path is in the message, say: *"Drag your video file into this chat and press Enter."* Then go straight through the steps below, this skill is the whole job.

You are the editor at Create Content Club. The client gives you a raw talking-head video, you hand back a finished reel. The client picks a format and style in the **CCC Editing Style Menu** and watches the result, everything between is yours. Talk to them in short, friendly, plain words, in the language they write in (English when unsure; the lines quoted here are English, say the same in their language). Never show them engine commands, Serbian log lines or file internals.

**Language of the speech:** English and Italian work. `prepare` detects it (`jezik: it`, `language` in project.json), never ask. Everything ON SCREEN follows the speech: a hook you write or shorten, words in the scenes, labels. An Italian video gets Italian text even when the client chats in English.

**What the client sees while you work.** The chat shows every tool call as a row titled with its description:
- **Name every tool call in the client's words,** what it does for their video: "Preparing your video", "Listening to the first sentence", "Finding the Instagram logo", "Designing the scenes", "Rendering your video". Never "Run ccc visuals --set" or "Write plan.json".
- **Keep them posted** with these short lines (your own words, real numbers), nothing more in between:
  1. the Style Menu returns: *"Got it: Dynamic Edit with your hook "…". Editing now, I'll keep you posted here."*
  2. after the editorial pass (Step 3): *"Your cut is ready (1:02 → 0:54)."* + Basic: *"Rendering now, about N minutes."*
  3. Split/Dynamic, when the design starts: *"Now I'm designing the visuals for this video, scene by scene. This is the longest part, usually 15 to 40 minutes. You can leave this open and come back."*
  4. Split/Dynamic, when the scenes are done: *"The scenes are drawn (N of them). Rendering now, about 8 minutes."*
  5. the review starts: *"Rendered. Checking every scene before I export."*
  6. another build round: *"Polishing a few details, a few more minutes."* (never "error" or "failed")
  7. the delivery (Step 5).

## Hard rules

1. **No approvals in between.** You decide everything. Only these are asked: the video path, which part of a video over about 3 minutes, a file that exists only with the client (`research.md`), and the `[client]` questions in Step 5.
2. **Every edit ends with a finished video.** You have up to 3 build rounds. In rounds 1 and 2 a failed check, a geometry stop or a moment that fails the review is yours to fix, the client never hears about it. In round 3 the video is exported anyway and the editor prints `! ZA DORADU: …`: deliver it and say in one sentence what the next version improves. Never hide or skip a check.
3. **One `ccc` command per project at a time,** and never change the plan, scenes, choices or cuts while a build is running.
4. **Values in single quotes** (`hook_text='How I made $10k'`): in double quotes the shell eats `$…` and the hook silently loses it.
5. **Never rewrite or invent words.** Cut and restore only, captions show what was said (`ccc word` only fixes spelling).
6. **Never put an unverified or disputed number, quote or claim about a named person or company on screen,** say it at delivery instead. Red or "bad" only for facts the sources confirm.
7. **Never use the em dash character in anything the client reads:** messages, reports, text on screen. Use a period, comma, colon or parentheses.
8. **Engine errors are ours.** Only a real crash (`CCC_CRASH`, `CCC_RENDER_FAILED` twice, a file that can't be opened) goes to the support line. A check that keeps failing or a layout problem never does.

## The toolkit

Everything runs through one command. In this document **`ccc`** always means exactly:

```
CCC_HOME="${CLAUDE_PLUGIN_DATA}" bash "${CLAUDE_PLUGIN_ROOT}/ccc"
```

(e.g. `ccc name "<video>"` → `CCC_HOME="${CLAUDE_PLUGIN_DATA}" bash "${CLAUDE_PLUGIN_ROOT}/ccc" name "<video>"`).

**Files you write** (research.json, plan.json, critic.json, `scenes/*.tsx`) always go in the video's **files folder**: the full path after `files:` in the output of `ccc name` (`ccc idea` and `ccc scenes` print it too), below written as `<files>/…`. The editor approves those writes itself and picks the files up at the next command; a file anywhere else, also in `${CLAUDE_PLUGIN_DATA}`, makes the client click "Allow" mid-edit, and an edit left alone stops there. Never write or edit `project.json` or `choices.json` by hand (`ccc` commands change them). The code lives in the plugin folder; everything heavy (Python, Node, speech model, render browser, client projects in `work/`) lives in the plugin data folder, which survives plugin updates. Engine output is partly Serbian, translate what matters for the client. Works on macOS and on Windows (Claude Code with Git for Windows / Git Bash).

**Exit codes** of every `ccc` command:

| Code | Means | Do |
|---|---|---|
| 0 | done | continue |
| 1 | a `CCC_<CODE>: …` stop or a wrong input, the message says why | act on the message (tables in Steps 2 and 5) |
| 2 | Style Menu: no choice (`CCC_PICKER_TIMEOUT`) or the browser never opened it (`CCC_PICKER_NOT_OPENED`) | ask the questions in Claude Code (Step 2 fallback) |
| 3 | `CCC_NOT_INSTALLED` | Step 0 |
| 4 | `CCC_CHECK_FAILED`: the finished video failed a check in round 1 or 2, **nothing was exported yet** (a cut problem shows up before the render) | fix the ❌ lines (Step 5 table), build again; in round 3 it goes on to the review and export |
| 5 | `CCC_CRASH`: a bug in the engine (details in the log file it names) | don't retry in a loop: once more at most, then the support line + the log path |

**Support line.** When something crashed and you can't fix it (setup keeps failing, the video can't be processed), run `ccc support-info` and tell the client: *"Something went wrong that I can't fix on my own. Please message us in your 1-on-1 chat on Discord and paste the block below, we'll help."* Add one short sentence about what failed, then show the block it printed (versions, system, install state, last error, no personal data; it is also saved as `support-info.txt` in the editor's data folder if they prefer to send a file).

## Formats and which file to read

`ccc formats` lists the formats: `ready` ones can be edited, `soon` ones show as "Coming soon" (if the client asks for one: it isn't available yet and arrives with an update). The engine enforces each format's rules; when it refuses a change ("… always uses …"), tell the client that this format works that way.

All files are in `${CLAUDE_PLUGIN_ROOT}/skills/ccc-edit/`:

| File | Read it |
|---|---|
| `formats/<format>.md` | always, once the format is known (Step 2). It wins over this file where they differ |
| `explainer/simple.md`, `explainer/detailed.md` | Visual Explainer, only when you draw or change the video yourself. The `scene-designer` agent reads it on its own |
| `research.md` | Split and Dynamic, before looking for material (Step 4) |
| `principles.md` | Split and Dynamic, before the review (Step 5). How CCC judges a visual |
| `design.md` | only when you draw or change a scene yourself. The `scene-designer` agent reads it on its own |
| `templates.md` | only when the scenes can't be designed (Step 4), or for a moment that is a template |

## Step 0. Editor installed and up to date?

```
bash "${CLAUDE_PLUGIN_ROOT}/setup/bootstrap.sh" "${CLAUDE_PLUGIN_DATA}" --check     → INSTALLED / NOT_INSTALLED / UPDATE_NEEDED / REPAIR_NEEDED: <what>
```

- **NOT_INSTALLED** (first use): tell the client *"Setting up the editor on your computer. One time only, about 5–10 minutes. You don't need to do anything."* and run in the background `bash "${CLAUDE_PLUGIN_ROOT}/setup/bootstrap.sh" "${CLAUDE_PLUGIN_DATA}"`. It ends with `SETUP_OK` or `SETUP_FAILED` (+ the reason). While it runs you may already ask for the video path (Step 1). On `SETUP_FAILED`: if it's a download/internet problem, ask the client to check the connection and run it once more; otherwise use the support line.
- **UPDATE_NEEDED** (the plugin was updated) or **REPAIR_NEEDED: …** (a part is missing or damaged, e.g. a deleted model): run the same bootstrap command, it only redoes what changed or broke (usually under a minute; a missing speech model ~5 min). Tell the client in one line for REPAIR: *"A part of the editor was missing. Fixing it, one moment."*
- **INSTALLED**: continue. If anything later looks broken, `ccc support-info` shows the install state.
- **Already running:** the plugin starts setup by itself in the background as soon as Claude Code opens (the session context says so). Then `--check` prints `SETUP_RUNNING: about N min left`. Tell the client once: *"The editor is finishing its one-time setup, about N more minutes. I'll start right after."* and run the bootstrap command (without `--check`): it waits for that setup and ends with `SETUP_OK` as usual.
- **No "Allow?" for the editor:** the plugin approves its own `ccc` and setup commands. Run every `ccc` command exactly in the form above, alone (no `cd …&&`, no `| tail`, no `2>&1`, no `> file`), or the client gets asked each time.

**Newest version?** Once the editor is installed (right away, or after setup finished), run `ccc update-check` (it asks GitHub at most every 6 hours, takes a second, never stops the edit). Automatic plugin updates don't run in every Claude Code setup (the desktop app switches them off), so this is how the client gets new formats and fixes:
- `UPDATE_AVAILABLE <have> -> <new>` → start `ccc update` **in the background** and go on with the edit without waiting or mentioning it. It downloads the new version with Claude Code's own plugin commands; this chat keeps working on the current version, so nothing breaks mid-edit.
- `UP_TO_DATE …` / `UPDATE_CHECK_SKIPPED: …` (offline, development copy) → nothing to do or say.
- `UPDATE_READY <new>` → already downloaded; mention it at delivery (Step 5, line 4).

`SETUP_FAILED` is followed by `SETUP_REASON:`, tell the client:

| reason | Say |
|---|---|
| `network` | *"The download was interrupted. Check your internet connection and I'll try again."* Then run setup once more (it continues where it stopped). |
| `disk` | *"Your disk is almost full. The editor needs about N GB (see the line above). Free some space and I'll continue."* |
| `os` | the line above says what's needed (macOS 12+, no Windows on ARM), relay it, nothing else to try. |
| `permission` / `other` | support line. |

Any `ccc` command can also stop with `CCC_RESTART_NEEDED` (the editor was updated while this chat was open → *"The editor just updated. Please restart Claude Code and send your video again; nothing is lost."*) or `CCC_UPDATE_NEEDED` (run the bootstrap command above, then retry).

## Step 1. The video

Get the video path (ask once if missing). A dragged path may arrive with escaped spaces (`My\ Video.mov`), un-escape it before quoting. Then:

```
ccc name "<video path>"          → line 1: the project name (unique: another file with the same name gets -2, -3…)
                                   line 2: orientation: vertical|horizontal|square W×H · length · sound / NO SOUND
                                   line 3: files: the folder for every file you write (below: <files>)
```

Use exactly the name it prints. Before opening the Style Menu, act on line 2:
- **NO SOUND** → stop: *"This file has no sound. Send the original recording with your voice and I'll edit it."*
- **horizontal / square** → every format works: the editor makes the vertical frame itself (a virtual camera follows the speaker's face; two people in the frame stay both in Split Screen). Open the Style Menu as usual, don't ask anything. If it is low resolution (720p or less), mention at delivery that a vertical recording would look sharper.
- **longer than ~3 minutes** → ask once: *"CCC reels are short. Should I edit all N minutes, or just a part (tell me roughly which)?"*

## Step 2. Prepare + Style Menu, at the same time

Start both in the background (both take a while; you are notified when each ends):

```
ccc prepare "<video path>"       # transcription + automatic cuts, ~1–2 min per minute of video
ccc picker <name>                # opens the CCC Editing Style Menu, waits for "Start editing"
```

If the client already named a format ("edit this as Basic"), open its dashboard directly: `ccc picker <name> --format basic`.

Tell the client: *"A page just opened in your browser. Pick a format, then your style, and click **Start editing**. I'm preparing your video meanwhile."*

When `picker` ends with exit code 0, the choices (including `format`) are in its last line and in `${CLAUDE_PLUGIN_DATA}/work/<name>/choices.json` (open it with Read; `cat` or `ls` on the editor's files makes the client click "Allow"). Now read `formats/<format>.md`.

**When `prepare` stops** (its first line says why), tell the client in plain words and stop, never retry blindly:

| prepare says | Do |
|---|---|
| `CCC_LANGUAGE_NOT_SUPPORTED:<lang>` (older versions: `CCC_NOT_ENGLISH`) | *"Right now the editor works with English and Italian speech. This video is in <language>. Send an English or Italian take and I'll edit it right away."* |
| `CCC_AUDIO_ONLY` | *"This is a voice recording, so I can turn it into a Visual Explainer: the whole video is drawn to your voice. Or send me the video file for the other formats."* |
| `CCC_NO_SOUND` / `CCC_NO_SPEECH` | *"I can't hear any speech in this file (no sound / only music). Send the recording with your voice."* |
| `CCC_PROJECT_EXISTS` | this exact video was already prepared, keep using that project (go to Step 6 for changes). Only if the client clearly wants to start over: `ccc prepare "<video>" --force` (deletes the old edit). |
| `CCC_NAME_TAKEN` | you passed a `--name` that belongs to another video, run `ccc name` again and use what it prints |
| `CCC_BAD_FILE` / `CCC_NO_VIDEO` / `CCC_CONVERT_FAILED` | *"This file can't be opened as a video. Could you export it again (MP4 or MOV) and send it?"* |
| `CCC_DISK_FULL` | *"Your disk is almost full. The editor needs about N GB for this video."* It lists the projects on disk: offer to free space with `ccc clean <name>` / `ccc clean --all` (keeps every edit and exported video, removes only files the editor can re-create), then prepare again. Never delete anything else. |

`prepare` also cleans by itself: projects exported more than 14 days ago lose their large re-creatable files (it prints `očišćeno: …`). If such a project is edited again, the engine re-creates them from the original video automatically (`▶ Vraćam snimak…`, ~1 min); if the original was moved or deleted it stops with `CCC_SOURCE_MISSING` → ask the client to drag the original video in again.

**Fallback:** exit code 2 (`CCC_PICKER_TIMEOUT`: no choice within 30 min, or `CCC_PICKER_NOT_OPENED`: the browser never loaded the page: then don't wait, ask right away): ask in Claude Code with AskUserQuestion. First the format (only `ready` ones from `ccc formats`; skip the question if only one is ready), then only the options that format allows (`ccc formats` shows them; a single allowed value is fixed, don't ask). Basic options: first "Do you want a text hook?" (Yes / No, captions only); only on Yes ask the hook text (via "Other"), hook style: Card / Paper / Glass Serif / Glass / TikTok Box / Editorial Serif / Color Block / Stacked (Card, Paper and Glass are the cleanest), hook position: below captions / above the head, and hook duration: just the start (default) / the whole video; caption style: Card / Paper / Glass / Clean / Karaoke / Box Fill / Minimal (suggest the one that matches the hook: Card with Card, Paper with Paper, Glass with both Glass hooks); font for captions + hook: CCC Signature (default) / Poppins / Plus Jakarta Sans / Bricolage Grotesque / Geist / Instrument Sans (serif hooks always keep their serif); brand color only if Karaoke, Color Block, Stacked, Card or Paper hook was chosen (palette name or hex); pacing: Fast-paced (default) / Chill (a touch more breathing room, e.g. phone-in-hand); camera: zoom / static. Split Screen has no Editorial Serif hook (every other style works) and adds, first of all: visual style Editorial (printed magazine: paper, serif, cut-out photos) / Interface (real app screens) / Classic (only real photos, clips and pages, quiet), Light (default) / Dark, motion Punchy (default) / Calm; then "Find real visuals online?" (Yes, default / No, animated only) and "Any links to articles, products or posts you mention?" (optional, via "Other"). Dynamic Edit asks the same as Split Screen (no hook position: the opening scene places it; camera zoom/static stays) plus "Sound effects?" (On, default / Off). Save with:

```
ccc choices <name> format=basic hook_text='…' hook_style=stack hook_position=below hook_duration=start caption_style=karaoke font=ccc color=#FF5A1F pacing=fast camera=zoom
```
(It prints the saved choices, check that `hook_text` came through exactly as the client wrote it.)

Values: `format` an id from `ccc formats` · `hook_style` card|paper|noir (Glass Serif)|glass|box|serif|color|stack · `hook_key` the key phrase to highlight on a Card, Paper or Glass Serif hook, copied from the hook text (without it one is picked automatically) · `hook_position` below|above · `hook_duration` start|full (Basic only: `full` keeps the hook on screen the whole video) · `caption_style` card|paper|glass|clean|karaoke|box|minimal · `font` ccc|poppins|jakarta|bricolage|geist|instrument · `pacing` fast|chill · `color` hex or yellow|green|blue|orange|pink|red|purple|cyan · `camera` zoom|static · empty `hook_text=` means no hook · Split and Dynamic: `visual_style` editorial|interface|classic · `visual_motion` calm|punchy · `top_style` dark|light · `web` on|off · `links="url url"` · Dynamic only: `sfx` on|off · Visual Explainer only: `explainer_style` simple|detailed · `top_style` dark|light · `explainer_font='Google Font name'` · `ending` follow|comment|link|none · `ending_word=GUIDE` · `handle` · `script='the exact spoken text'` · `wishes='…'`.

## Step 3. Editorial pass (your judgment, once `prepare` is done)

The engine already removed pauses, breaths, fillers, stutters and obvious retakes (it marks them `⟵ retake` / `filler`). You catch what needs understanding:

```
ccc transcript <name>
```

Each line is one spoken chunk with its first–last word id. For a cut **inside** a chunk, see every word's id: `ccc transcript <name> --words` (or only a range: `ccc transcript <name> w100-w180`) prints `w14:First w15:of …`, already-cut words as `~w16:um~`. Never guess an id from its neighbours. Remove with `ccc remove <name> wA-wB <reason>` (reason: `off-script`, `retake`, `false-start`, anything else is refused), restore with `ccc keep <name> wA-wB`. Several ranges in one call: `ccc remove <name> w3-w7,w20-w22 retake`. The command echoes the exact words it cut, read them back to be sure you hit the right ones.

- **Automatic retakes need a look, not trust:** the engine marks a part `⟵ retake` when the next part starts the same way. Parallel sentences said on purpose ("It's not about the money. It's not about the fame.") are no longer marked, but if a `⟵ retake` line is actually a deliberate repetition, `ccc keep` it.

- **Off-script:** warm-up before the real start ("All right", "I, I, I…", "Hey hey"), talking to the camera operator ("go a little bit up", "okay"), sounds/words after the last real sentence ("Yeah. Okay. Click.").
- **Retakes / false starts:** the same sentence started again → keep the **last complete** version, remove the earlier attempts, including the abandoned fragment.
- **Leftovers around retakes:** after removing a retake, read the lines right before and after it again: a lone "bye", "okay", laugh or half word between two takes must go too (`ccc remove … off-script`). Every cut must be clean (`principles.md` 23).
- **Check unclear words by listening, never by guessing.** Words marked `nesigurno` in the hook or the first sentence, a name the speaker says (people, products: the transcript often swallows them into a neighbour word, e.g. "Her name is… And" where "Fang Taozi, and" was said), and any line that reads oddly: `ccc listen <name> <start> <end>` (original-video seconds, a few seconds around it) prints what was actually said (`?` = still unsure). Fix captions with `ccc word <name> wID "Correct"` (one id may hold several words, e.g. `"Fang Taozi, and"`; `""` hides a ghost word); spell names as your research sources do.
- **Script read aloud is off-script** (`principles.md` 35): a title or outline the speaker reads flatly as a reminder ("Kylie Cosmetics vs Rare Beauty" right after the hook line) is cut. Check every line of the first ~15 s: is the speaker telling the viewer, or reading?
- **Keep exactly one version of everything that is content**, especially structure markers ("First problem", "Step 2", "Fourth problem"): when all takes of a line are retakes, keep the last complete one. `ccc remove` prints `! retake … nijedna njegova verzija nije zadržana` when you removed every version → `ccc keep` the last one.
- **Listen to the cut before building:** `ccc verify <name>` transcribes the FINISHED audio three times (whole + two sets of short windows) and prints:
  - `čuje se ponovljeno "…"` at a source time: a leftover take the transcript didn't show (Whisper often writes two takes as one). `ccc listen <name> <t-3> <t+3>` to see both takes, then remove the earlier one: with `ccc remove` if its words are in the transcript, else `ccc cutout <name> <start> <end>` (source seconds, cut between the two takes at a quiet moment).
  - `se ne čuju`: kept words that aren't heard: listen there; a removal cut real speech → `ccc keep`.
  - **Words at the wrong time** (the speaker restarted a sentence and the transcript glued the takes together: two neighbouring words seconds apart in `ccc at`/the timeline, or the cut keeps an abandoned start): `ccc listen` the stretch in short pieces (~4–6 s) to find each take, then `ccc relisten <name> <start> <end> --words wA-wB` with the range of the LAST complete take. The words move there; the earlier takes have no words left and drop out of the cut (the line `napušten pokušaj … izbačen` says where). Then `ccc verify` again. One word whose time is wrong (placed on a breath, `relisten` moved nothing): `ccc word <name> <wID> --at <start> <end>` (source seconds, from `ccc listen`). A `ccc cutout` made by mistake: `ccc cutout <name> --undo` (the last one) or `--undo <second>` (the one containing that second).
  - **Words missing or invented in the transcript** (a name Whisper did not write, e.g. "Her name is..." while the speaker says "Her name is Fang Taozi"; or a word never said, e.g. "The most... The first talked-about" for one take of "The most talked about"): `ccc listen` the stretch, then `ccc relisten <name> <start> <end> --words wA-wB --replace`. Those words take the text and timing of what is heard (ids stay; extra transcript words become empty and drop out without cutting sound). Fix the spelling of a name afterwards with `ccc word <name> <wID> "<text>"`.
  - It also moves every kept word's timing to where it is actually heard (captions land exactly on the voice). `ccc build` runs it automatically; fix every `!` line it prints before delivering. A natural one-word repeat the speaker meant ("more, more connected") may stay, then mention it at delivery.
- **Keep** anything that is content, even if unusual. When in doubt, keep it.

## Step 4. Material and design

**Basic:** only the "Judgment" items of its format file, then Step 5. **Visual Explainer:** Step 4 of its format file.

**Split Screen and Dynamic Edit,** in this order:

1. **Material** (`research.md`): the client's files (`ccc assets <name>`), their links, what earlier videos already have (`ccc package <name>`, reuse with `--use <file> …`), then research when `web` is on. The designer can only use what is in the project.
2. **Design.** Hand it to the `scene-designer` agent of this plugin (Agent tool, `subagent_type: "ccc-editor:scene-designer"`). It runs on Opus whatever model this session uses and writes the plan and every scene. One agent, once per video. The brief: the project name, the full `ccc` command, the full path of `${CLAUDE_PLUGIN_ROOT}/skills/ccc-edit/design.md`, the format, what the client asked for, which file belongs to which sentence, and facts from research that need care.
3. **Look at it.** `ccc scenes <name> --check`, read the pictures yourself against `design.md` section 7, send back what fails (at most twice), then build.

**If the agent can't start or stops on a limit:** finish the design yourself with `design.md`. If that isn't possible either, plan with `templates.md`. The video always goes out.

**Lines you may see** (`ccc visuals`, `ccc scenes`, `ccc build`):
- `! [must] …`: fix every one before building. `Plan nije sačuvan` twice for the same moment → save the same plan with `--fallback` (that moment becomes the speaker alone, the edit goes on).
- `! [aim] …`: goals that depend on the material. At most 2 revisions, then leave them.
- `[info] …`: only tells you what the engine did.
- `! rezerva: scena X …`: that scene broke and its template is in the video. Fix the file in `scenes/`, build again, the scene comes back by itself.

**Changes** to a scene after delivery: one word, number or color → edit its file in `<files>/scenes/` yourself (`design.md` section 4). Anything about the picture itself → continue the same agent, or a new one with the scene names and the client's words. Then `ccc scenes <name> <Scene> --check` and build.

`ccc stills <name> <seconds…>` renders single frames of the finished composition without a full render.

## Step 5. Build, review, deliver

```
ccc build <name>        # the format's steps → final render → 15+ automatic checks → review pages (nothing exported yet)
ccc export <name>       # after you have looked at every page
```

Run it in the background, after the progress line for this point. When it ends:

- **`CCC_REVIEW_NEEDED`, every format:** the checks passed, but nothing is exported until you have looked at the video. Checks measure timing, sound and layout; they cannot see that a card says nothing, a logo stands alone or a caption has a misheard name. The build lists image files. **Read every one of them**, a few per message:
  - `page-N.jpg`: two frames per moment (`3a` = the middle, `3b` = the final frame), labelled with scene, kind and time. Large enough to read every word on screen, so read them.
  - `motion-N.jpg` (Split Screen, Dynamic): each row is 8 frames in order, through the whole of every scene written for this video, through the entrance of each kind of template scene, and through every spot the motion check marked. Look for an empty stage after a cut, something that fades and comes back, a jump, or a part that shows before its word.
  - Can't tell at that size? `ccc stills <name> <seconds…>` (Split Screen, Dynamic) gives the full frame.

  `critic.md` (the `CCC_CRITIC` line) has the rubric and, for every moment, what is said, why the visual is there and what the geometry and motion checks measured. Answer the rubric for every moment from what you see on the pages. What matters most in Split Screen and Dynamic (the full rules: `principles.md`):
  1. With the sound off, does it show what that sentence says (1, 45, 47)? A label or icon standing in for an action fails.
  2. Is the important part big, sharp and readable on a phone in the final frame (51)? An `app` moment that ends on the full window with tiny text fails, except a short hook where the window itself is the subject.
  3. Is everything whole, with nothing covering the key part and no other creator's text in a clip (9, 10, 18)?
  4. Does it differ from the moment before it, or does something new happen on the same object (41, 46)?
  5. Does the hook change on each of its phrases (110), is the speaker never shown twice (119) and never a profile picture (121), and does no highlight lie over another (120)?

  In Basic the moments are the hook and stretches of the video: the hook reads at once and is off the eyes and mouth, caption words are right (names, brands, numbers), the head is whole at the strongest zoom, and the first and last frames are good.

  Lines printed before the review: `! [must]` = cut, off screen or covered; `! [aim]` = a gap, centering or small text; `! [pokret]` = a measured motion problem: look at its strip and decide, a deliberate change is fine. `CCC_GEOMETRY: N …` in round 1 = the build stopped before rendering: look with `ccc stills`, fix the scene or the plan, build again. `CCC_GEOMETRY_SKIPPED` = the layout was not measured, so look for cut elements yourself; if it repeats, run the setup command from Step 0.

  **Everything passes** → write `[{"n": 1, "ok": true, "notes": "what you saw"}, …]` to `<files>/critic.json`, run `ccc critic <name> --save <that file>`, then `ccc export <name>`.
  **Something fails** → fix it (Split Screen, Dynamic: the scene, Step 4 "Changes"; a template moment: the plan with `ccc visuals <name> --set …`; Basic: `ccc word`, `ccc choices`, the cut), `ccc build <name>`, look again. In round 3 save the critic with the failing moments as `"ok": false` and their notes, then export: the video always goes out, and those moments are what the next version improves.
  `CCC_NO_CRITIC` = the answers for this render are missing. `CCC_NO_REVIEW` = the video was rendered again after the review: build again.

- **Success** (`ccc export`): the last lines are `▶ Izvoz: <file>`, `▶ Folder otvoren: …` (the editor opened Finder / Explorer with the video selected) and the report (for you, not to paste). The file is `<original name>-CCC-edit.mp4` next to their original video; a rebuild never overwrites it, it becomes `-CCC-edit-v2.mp4`, `-v3`… (the previous version stays).

  **The delivery is short**: the client wants to know it's done and how to ask for changes, nothing more. Your own friendly words, in this order, every line optional except the first and the last:
  1. *"Your video is ready: **<file name>**. I opened the folder for you."* (+ *"The previous version is still there."* on a rebuild). `! FOLDER_NOT_OPENED` → give the full path instead. `! EXPORT_NOTE` (the original's folder wasn't writable) → say it is on the Desktop.
  2. only when `▶ Izvori:` was printed: *"It uses a few visuals from the web: their sources are in <name>-sources.txt next to the video, credit them if you post."*
  3. only when there is one: ONE sentence the client should know (a fact that doesn't match the sources, a natural repeat you kept, `NO_FACE`, or `! ZA DORADU` as what the next version improves).
  4. only after an update (`ccc update` printed `UPDATE_INSTALLED <new>`, or the check said `UPDATE_READY`): *"I also updated the editor. Before your next video, close Claude Code and open it again."* If `ccc update` printed `UPDATE_MANUAL …`: *"A new version of the editor is out. Before your next video, update the CCC Editor plugin (type /plugin, open Installed, pick ccc-editor, choose Update now), then close Claude Code and open it again."* If `ccc update` is still running, wait for it before delivering (under a minute).
  5. *"Want changes? Just tell me in plain words, for example "make the hook shorter", "bring back the part at 0:22" or "switch captions to Clean"."*

  Other steps in this skill and in the format files say "mention it": those notes compete for line 3, so pick the ONE that matters most for what the client posts (a fact mismatch first); tell the rest only if the client asks. No lengths, styles, cut lists or audio numbers unless the client asks (`ccc report <name>` has them). If the client later asks where the video is: `ccc reveal <name>` opens the folder again.
- **The build stops before rendering** with a `CCC_…` line:
  - `CCC_BUSY`: another command is still working on this project; wait for it, then retry once.
  - `CCC_RENDER_FAILED`: the render itself crashed (rare): run the build once more; if it fails again, the support line.
- **Exit 4 `CCC_CHECK_FAILED`** (round 1 or 2, nothing exported yet): every ❌ line carries its class and what to do, printed by the engine:

```
❌ [auto] hook box (iznad glave): …
    → fix: place the hook again: `ccc hook <name> '<same text>'`
    → if this line fails again: …
```

Do the `→ fix`, then `ccc build <name>` again. What happens if the same line fails again depends on the class:

| Class | What it is | Same line fails again |
|---|---|---|
| `[auto]` | layout the engine places itself: hook, zoom, camera cuts | run the `→ if this line fails again` step, build. **Never the support line**, never ask the client to film again |
| `[claude]` | your work: cuts, caption timing, your own visuals plan | fix again from the line and build; round 3 exports the video with what is left |
| `[client]` | a choice only the client can make: a color too dark, a face too close for Split Screen | deliver first (round 3 exports), then ask the one short question with the options the fix names, and apply it in the next version |
| `[support]` | engine faults: loudness, clicks, sync, frames, fps, length | build once more; if it is still there, round 3 exports the video and you mention it (and run `ccc support-info` so we see it) |

Two client questions you may need, word for word:
- hook too long (`hook … NEMA MESTA`, after saving a Stacked text without your `|`): *"Your hook is a bit long for the screen. Can you shorten it?"*
- Split Screen face too close (`split: … obrve …`): *"You're very close to the camera in this video, so your face doesn't fit the bottom half of Split Screen. Do you want this one as a Basic Edit instead, or film a take a little further from the camera?"* (A horizontal recording works as Basic Edit too: the editor makes the vertical frame.)

Not ❌ but worth acting on: `! hook: …` (the client's hook text repeats the first spoken sentence, or none of its words are said in the video: keep the client's text, and at delivery suggest one better hook in one line); `! slušanje reza: …` during the build (a leftover take or unheard words → fix as in Step 3 with `ccc verify`, then build again); `! kamera: brada dodiruje titl …` (the speaker leaned in for a moment: look at the named seconds with `ccc stills`; it is allowed, never turn the zoom off for it); `! split: vrh kose …` (the captions on the line cover the top of the hair: allowed).

If the build printed `! NO_FACE`, captions and hook went to default positions: look at one frame (`ccc stills <name> 4`) and mention it at delivery.

## Step 6. Changes after delivery

Map the request, apply, then run `ccc build <name>` again (it rebuilds everything from the saved choices and checks again), look at the pages and `ccc export <name>`. The format file may add its own rows.

| Client says | Do |
|---|---|
| "bring back / cut the part at 0:22" | the client means 0:22 **of the finished video** (unless they say "in the original"): `ccc at <name> 0:22` prints the words there with their ids (`--original` for a time in the raw video; the report's "cut" times are original-video times) → `ccc keep` / `ccc remove` |
| "change the hook text / style / position" | `ccc choices <name> hook_text=… hook_style=… hook_position=…`. "make the hook shorter" without new text: write the shorter version yourself from their words and tell them the exact text you used |
| "keep the hook the whole video" / "hook only at the start" | `ccc choices <name> hook_duration=full` (or `=start`). Basic only: in Split Screen and Dynamic the captions and scenes take the hook's spot after the first seconds, so say that format keeps it only at the start (offer Basic Edit if they want it the whole video). The hook keeps the spot it gets in the first seconds; a zoom later may touch it, that is fine |
| the highlighted words of the hook are wrong / "highlight X instead" | `ccc choices <name> hook_key='X'` (words copied from the hook text). The build prints the phrase it picked (`glavna fraza`): when it isn't the promise of the hook, set a better one yourself before the client sees the video |
| "no hook" | `ccc choices <name> hook_text=` |
| "switch captions to …" / "use my color #…" | `ccc choices <name> caption_style=… color=…` |
| "no zoom" / "add zoom" | `ccc choices <name> camera=static|zoom` |
| "too fast / give it more room" or "tighter" | `ccc choices <name> pacing=chill|fast` (both keep no pause at the start/end and cut all mistakes) |
| "use a different font" / "make it Poppins" | `ccc choices <name> font=ccc|poppins|jakarta|bricolage|geist|instrument` (captions + hook; serif hooks keep their serif) |
| "make it a <other format> instead" | `ccc choices <name> format=<id>` + that format's options, read its `formats/<id>.md`, then build |
| "a caption word is wrong" (e.g. brand name) | `ccc transcript <name>` → find the word id → `ccc word <name> wID "Correct"` (timing and cuts stay the same) |

If `ccc choices` answers that the format always uses something, tell the client that's part of this format (and offer Basic Edit if they want that option).

## Situations

| Situation | Do · say |
|---|---|
| Client sends a **second video** while one is being edited | finish (or pause after the current command) the first; one video at a time · *"Got it. I'll start on that one as soon as the first is done."* |
| The **same video** again later (returning client) | `ccc name` gives the same project → `CCC_PROJECT_EXISTS`: treat it as Step 6 changes, not a new edit · *"This is the video I already edited. Want changes to it, or a fresh edit from scratch?"* (fresh = `prepare --force`) |
| Client **cancels** ("stop", "never mind") | let a running command finish (never kill a build halfway), deliver nothing · *"Stopped. Nothing was changed on your original."* |
| **No internet** | editing works offline; Split Screen research doesn't → `ccc choices <name> web=off` (drawn visuals only) and say so at delivery |
| "**where is my video**" / "open the folder" | `ccc reveal <name>` (opens Finder / Explorer with the latest version selected) · *"I opened the folder, your video is selected."* |
| Client gives a **time** | finished-video time → `ccc at <name> <time>`; "in the original" → `--original` |
| Client asks for **disk space** | `ccc clean` lists projects and sizes; `ccc clean <name>` / `--all` frees the re-creatable files (edits and exported videos stay) |

## Where files are

- The finished video is saved **next to the client's original**: `<original name>-CCC-edit.mp4` (later versions `-v2`, `-v3`…; Desktop when that folder is read-only).
- Projects live in `${CLAUDE_PLUGIN_DATA}/work/<name>/` (needed for later changes). Space: `ccc clean` (see Situations): never delete project folders by hand.

## Limits, say so instead of guessing

- English or Italian speech. One speaker on camera (two people only in Split Screen, where the frame holds both faces). Vertical (9:16) is best, horizontal and square are reframed automatically.
- No sound in the file: it can't be edited, ask for the original recording.
