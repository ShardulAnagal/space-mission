# Manual checklist (about 15 minutes)

Things the automated checks can't judge. Run them before a playtest build goes out. Tick each box;
anything that feels wrong goes into [BUGS.md](BUGS.md) with the level and what you did.

Setup: `npm run build:playtest`, unzip `build/playtest/space-mission-playtest.zip` into a fresh
folder and open its `index.html` through a local static server (for example `npx serve` in that
folder) in a **private window** (fresh save, locks ON). Sound on, a normal desk volume.

## 1. First launch and unlock flow (4 min)

- [ ] Title screen: no "Dev tools" button, no "Log in" / "Create account" buttons, no server status badge.
- [ ] Galaxy map: only the Solar System is open; HR 8799 shows its star requirement.
- [ ] Mercury training: each prompt appears only after the previous step is done, and is readable.
- [ ] Finishing Mercury unlocks Venus; finishing Venus unlocks Earth (results screen says so).
- [ ] Earth: a 1-star finish unlocks Mars; the results screen explains what the next star needs.
- [ ] The first sound starts on your first click or key press (including if your first key is Esc).

## 2. Feel of the controls (4 min)

- [ ] Earth: thrust feels responsive, not floaty; steering stops in a sensible distance.
- [ ] Mars (low gravity) feels lighter and Jupiter (heavy) feels heavier, but both are controllable.
- [ ] Turning around: the ship flips at once and the side booster flame is on the correct side.
- [ ] Crash after the first checkpoint: the respawn (about 1 s) at the checkpoint isn't confusing;
      the blinking safe time is long enough to get going again.
- [ ] P / Esc pause and resume cleanly; R restarts from the countdown.
- [ ] Switch to another tab mid-level and back: the pause screen is up and the game waits; Resume
      (button) or P continues with nothing jumping. Clicking outside the window pauses too.

## 3. Readability (3 min)

- [ ] Jupiter / Neptune: wind streaks and arrows show the push direction before it hits.
- [ ] 55 Cancri b: the gravity well's swirl flows **inwards** (towards the centre it pulls to),
      and the hint "Gravity wells pull you towards their centre: steer away from it" makes sense.
- [ ] TRAPPIST-1 e–h (darkness): obstacles, coins and wells are visible early enough from their
      outlines; nothing hits you that you couldn't see.
- [ ] TRAPPIST-1 b: the flare countdown and the shelter shadows are clear.
- [ ] Kepler-90 c / g (dust without a push): the dust only floats slowly; it doesn't look like a
      strong wind.
- [ ] At 1600×900 and in a small window (about 1024×600) every menu and the results panel are
      readable, with nothing cut off.

## 4. Sound balance (2 min)

- [ ] Music vs effects: coins, the countdown and crashes are audible over the music.
- [ ] The thrust rumble isn't tiring over a whole level, and it **stops** when you leave a level
      while holding thrust (press browser Back mid-thrust).
- [ ] Mute (M or the speaker button) works in menus and in levels, and stays muted after a reload.

## 5. Milky Way complete (1 min)

Use a save with everything but Kepler-90 h done (or play there in review mode during development).

- [ ] Finishing Kepler-90 h shows the celebration once: stars, the journey and the Andromeda
      teaser read well and the sound fits; Continue goes to the results.
- [ ] Finishing it again goes straight to the results.

## 6. Playtest zip extras (1 min)

- [ ] "Copy my results" copies a readable summary (attempts and crashes look plausible).
- [ ] "Send feedback" appears only when the build was made with `VITE_FEEDBACK_URL`.
- [ ] Reload on the galaxy map, a system map and a level intro: you land on the same screen.
