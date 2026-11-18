# Playtest guide (private itch.io page)

How to build the playtest version, put it on a private, password-protected itch.io page, and
collect what 5–10 testers think.

## 1. Build the zip

```bash
npm install
# Optional: the title screen's "Send feedback" button opens this link (hidden if unset).
VITE_FEEDBACK_URL="https://forms.gle/your-form-id" npm run build:playtest
```

This makes:

- `build/playtest/game/`: the game files (open-able from any static server);
- `build/playtest/space-mission-playtest.zip`: the same files, `index.html` at the root of the zip.

What the playtest build is:

- a normal production build: **no dev tools, no dev keys** (no G, K, H, gravity keys, debug
  overlay, tuning panel or dev menu) and **no review mode**;
- **progression locks ON**: levels and star systems unlock as in the real game;
- **offline**: it never contacts a server. Progress is saved in the tester's browser. Accounts
  and leaderboards show "Online features are unavailable right now";
- **relative paths and hash URLs** (`index.html#/galaxy`), so it works from any subfolder and
  inside itch.io's iframe;
- **"Copy my results"** on the title screen (see §4), and "Send feedback" if you gave a link.

The script also checks the output (relative paths, no dev text, the size budget) and fails if
something is wrong. `npm run smoke:offline` plays the zip from a subfolder inside an iframe, the
way itch.io shows it.

Rebuild the zip whenever the game changes, and give each upload a version note on itch.io.

## 2. Upload it to itch.io as a private page

1. Log in at <https://itch.io> → **Upload new project** (top right menu → _Upload new project_).
2. **Title:** the working title (or "Untitled space game: playtest").
   **Kind of project:** **HTML**.
3. **Uploads:** upload `space-mission-playtest.zip` and tick
   **"This file will be played in the browser"**.
4. **Embed options:**
   - viewport **1280 × 720** (the game scales to fit; 16:9);
   - tick **"Mobile friendly"** off for now (touch controls arrive in Phase 6);
   - tick **"Fullscreen button"** on;
   - leave "Automatically start on page load" off (sound needs a click anyway).
5. **Visibility & access** (bottom of the edit page):
   - choose **Restricted** → **"Password protected"** and set a password;
   - (alternatively "Draft" and share a secret URL, but the password is simpler to explain).
6. **Save**, then open **View page** in a private browser window and enter the password to
   check that it loads and plays.

Notes:

- itch.io serves the game from its own domain inside an iframe. Progress is saved in the
  tester's browser for that domain, so it survives reloads but not a different browser.
- Uploading a new zip replaces the game; testers keep their progress if the storage format
  didn't change (it hasn't in this release).

## 3. Message for testers

> Hi! Thanks for helping test my space game. It takes about 15–30 minutes.
>
> 1. Open **LINK** (password: **PASSWORD**) on a laptop or desktop computer, in Chrome, Edge,
>    Firefox or Safari. Turn the sound on if you can.
> 2. Click **Play** and play for as long as you enjoy it. Stop whenever you would normally stop.
>    There's no right or wrong way to play, and getting stuck is useful information.
> 3. When you're done, go back to the title screen, click **📋 Copy my results**, then click
>    **✉ Send feedback** and paste your results into the form along with your answers.
>
> Controls: hold ↑ / W / Space to fly up, ← → / A D to steer, P or Esc to pause, R to restart
> a level, M to mute.
>
> Please don't share the link. Thank you!

## 4. What "Copy my results" gives you

A short plain-text summary of the tester's local progress, for example:

```text
Space Mission playtest results (2026-11-21)
Furthest level reached: Jupiter · furthest completed: Mars
Total stars: 5
- Mercury (training): completed · coins 9/9 · best time 0:14.20 · attempts 1 · crashes 0
- Venus (training): completed · coins 10/10 · best time 0:21.75 · attempts 2 · crashes 3
- Earth: ★★★ · coins 15/15 · best time 0:23.10 · attempts 3 · crashes 1
- Mars: ★★☆ · coins 13/16 · best time 0:41.02 · attempts 2 · crashes 4
- Jupiter: not finished · attempts 4 · crashes 11
Totals: 12 attempts, 19 crashes
```

- **Attempts** count every run started (each "GO", including restarts with R and Retry).
- **Crashes** count every crash in every run (each one sent the ship back to a checkpoint).
- Stars, coins and time are the tester's bests.
- It contains no personal data: only level names and numbers. Nothing is sent anywhere; the
  tester pastes it themselves. If the browser blocks the clipboard (some iframes do), the text
  appears in a box to select and copy.

## 5. What to ask

Make a short form (Google Forms, Microsoft Forms or Tally all work, free, no code). Suggested
questions:

1. **Paste your results** (from "Copy my results"). _(long text)_
2. **Which level did you stop at, and why did you stop?** (finished, bored, stuck, out of time,
   something else) _(long text)_
3. **What confused you?** (controls, what to do, why you crashed, stars, unlocking…) _(long text)_
4. **What annoyed you?** _(long text)_
5. **What did you enjoy most?** _(long text)_
6. **Would you play again tomorrow?** Yes / Maybe / No, and why. _(multiple choice + text)_
7. **Did anything look broken or wrong?** (graphics, sound, text, freezing) _(long text)_
8. **How often do you play games?** Every day / Every week / Rarely / Almost never. _(multiple choice)_
9. **Which browser and computer did you use?** _(short text)_

## 6. Collecting and reading the answers

- Put the form's link in `VITE_FEEDBACK_URL` when building, so testers find it on the title
  screen. The form keeps every answer in one spreadsheet (Google Forms: "Responses → Link to
  Sheets").
- Things worth tallying from the pasted results: the furthest level per tester, stars and coins
  per level, attempts and crashes per level (where do crashes pile up?), and whether anyone was
  stuck before HR 8799 (the star thresholds are 7 / 9 / 11 / 13; see the ROADMAP).
- Note any level where most testers stop, crash a lot, or get 1 star: those are the first
  candidates for rebalancing (`npm run report:difficulty` shows the level numbers).
