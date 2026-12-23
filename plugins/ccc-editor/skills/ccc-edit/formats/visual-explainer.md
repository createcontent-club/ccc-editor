# Visual Explainer

A video without a camera: the client sends only a voice (or a video whose sound is used), and the whole picture is drawn to it. Two styles, the client picks one in the Style Menu:

| Style | What it is | Good for |
|---|---|---|
| **Simple** (`explainer_style=simple`) | one line becomes every scene, simple figures act out one idea | ideas, habits, psychology, stories |
| **Detailed** (`explainer_style=detailed`) | cards, charts, lists, logos and the client's own pictures, one example followed through the video | strategies, steps, tools, numbers |

**From Basic:** the tight cut (start, end, pauses, breaths, retakes, off-script: all of Step 3) and the −14 LUFS voice. **Not here:** text hook, caption styles, camera, web research. Captions belong to the style.

## The file

A voice memo or any audio (`.m4a .mp3 .wav .aac .flac .ogg`) goes through the same `ccc name` → `ccc prepare` + `ccc picker` as a video. `! AUDIO_ONLY` means this is the only format that fits: open the menu with `ccc picker <name> --format visual-explainer`. `CCC_AUDIO_ONLY` = the client picked a format that needs a picture: say it in one line and offer this one, or ask for the video.

## Step 3, cut

As in every format. Listen to every number and every name (`ccc listen`): here they are drawn large. When the client pasted the spoken text (`script` in the choices), the captions take its spelling by themselves.

## Step 4, design

1. **What the end says.** The last sentence and the menu must agree. The voice says "comment AUDIT" and the menu says Follow → the voice wins: `ccc choices <name> ending=comment ending_word=AUDIT`.
2. **Pictures, only Detailed.** The client's files are already in the project. With a `handle` in the choices and browser tools in this session: their own public profile, see below. Never pictures of other people from the web.
3. **The designer.** Agent tool, `subagent_type: "ccc-editor:scene-designer"`, one agent, once. The brief: project name, the full `ccc` command, **the guide** `${CLAUDE_PLUGIN_ROOT}/skills/ccc-edit/explainer/simple.md` (or `…/explainer/detailed.md`) instead of `design.md`, **the example** `${CLAUDE_PLUGIN_ROOT}/skills/ccc-edit/examples/explainer-simple.tsx` (or `…/explainer-detailed.tsx`), both as full paths (they exist, never search for them), what the client asked for, facts that need care (a sum that doesn't add up, a claim about a real person), which picture is what.
   Tell the client: *"Your cut is ready (1:20 → 0:56). Now I'm drawing the video, scene by scene. This usually takes 10 to 25 minutes. You can leave this open and come back."*
4. **Look at it:** `ccc explainer <name> --check`, read every sheet yourself against the checklist in the guide, send back what fails (at most twice), then build.

If the agent can't start or stops on a limit, write `Video.tsx` yourself with the guide. If that isn't possible either, build: the editor draws a plain built-in version, so the video always goes out.

## Step 5, build

`ccc build <name>` → `ccc critic <name> --save …` → `ccc export <name>`, as in every format. Lines of this format:

| Line | Means |
|---|---|
| `CCC_SCENE_BROKEN` | round 1: `Video.tsx` doesn't draw, nothing was rendered. Send the message to the designer or fix it, build again |
| `! rezerva: …` | the built-in drawing is in the video. Fix `Video.tsx`, build again, it comes back by itself |
| `! [must] … pojas titla` | the drawing touches the captions at that second: move or shrink it |
| `! [aim] … ništa se ne menja` | nothing moves for half a second or more: give that sentence one more meaningful step. A call to action held at the very end is fine |
| `! titl: …` | a caption page breaks badly or is too long: fix `pages` in `plan.json`, `ccc explainer <name> --set plan.json` |
| `FONT_NOT_FOUND` / `COLOR_ADJUSTED` | tell the client in half a sentence |

At delivery the one sentence that matters most is **every name, number or example you made up**, or a fact the client should check.

## The client's Instagram profile (Detailed, optional)

Only their own public profile, only with browser tools in this session, only when they typed the handle. Say in one sentence that you are opening it.

1. Open `https://www.instagram.com/<handle>/reels/`. A login wall, a check or a private profile: stop there and go on with drawn pictures (or ask once for 3 to 6 screenshots). Never log in for them, never work around it.
2. Choose 3 to 9 clear covers with their real view counts. Show three side by side over the page and capture that area with the browser's zoom screenshot.
3. `ccc explainer <name> --tiles "<capture.png>" launch-40k,tips-22k,story-18k` cuts the capture into equal columns and saves them as pictures of the project. No saved file from the browser → skip it, ask for screenshots.
4. Close the tab you opened. View counts on screen are the real ones or none.

## Changes

| Client says | Do |
|---|---|
| "make it dark" / another color / another font | `ccc choices <name> top_style=dark` · `color=#…` · `explainer_font='Poppins'` (any Google Font), build. The drawing stays |
| "the other style" | `ccc choices <name> explainer_style=…`, then a new design from Step 4 |
| "slower at 0:12", "less busy" | longer and fewer moves on the same words, side events out. Never a simplified remake, never a slower voice |
| "more dynamic" | more steps on the words that are already there, not faster or decorative motion |
| "different ending" | `ccc choices <name> ending=follow|comment|link|none ending_word=…`, then the last scene |
| a word in the captions is wrong | `ccc word <name> wID "Correct"`, build |
| "cut the part at 0:22" | `ccc at`, `ccc remove`, then `ccc explainer <name> --check`: scenes are tied to words, look whether that scene still makes sense |
| another background, other characters | this look is fixed on purpose: offer what can change (light or dark, color, font, story, pace, ending) |
