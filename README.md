# Reckoner

A daily estimation game. Players get six number questions a day ("How long is the Nile?"), type a guess, and watch a golf ball roll toward the hole. The closer the guess, the closer it stops and the more it scores. Live at **https://playreckoner.netlify.app**.

## Project layout

```
reckoner/
├── index.html          Page markup (home screen, question card, putting green, results)
├── css/styles.css      All styles, in page order
├── js/config.js        Settings: launch date, site URL, timer length, Supabase keys
├── js/questions.js     The question bank, one row per day
├── js/game.js          Game logic: daily rotation, timer, putting green, mascot, sound, scoring, results
├── supabase/schema.sql Database setup for real player stats (not connected yet)
├── CLAUDE.md           Notes for Claude Code
└── README.md           This file
```

No build step and no dependencies. It is plain HTML, CSS and JavaScript, so any static host works.

## Run it locally

Open `index.html` in a browser, or serve the folder (some browsers limit `file://` pages):

```
npx serve .
```

Add `#replay` to the address to reset today's puzzle while testing.

## How the game works

**Home screen.** Shows the rules, the player's streak and highest score, a Start button, and a "How scoring works" legend with a small version of the green. It says Continue if they left between questions. Refreshing mid-question skips it, because that question's clock is already running, and a finished day goes straight to the results.

**Daily rotation.** `LAUNCH` in `config.js` is puzzle #1 (Dec 21, 2026). The game works out today's date in US Eastern time and picks `BANK[(puzzleNumber - 1) % BANK.length]`. The date shown next to the puzzle number comes from the number itself. It switches at midnight Eastern with no redeploy. When the bank runs out, it repeats from day 1, so keep adding days.

**Questions.** Each row in `questions.js` is:

```js
["Question text?", "unit shown under it", answer, "Short label", sourceUrl, 1]
```

The final `1` is optional and marks a niche "Deep cut" question (shows a badge). Answers must be positive numbers. Every answer should have a source link that backs it up.

**Scoring.** Guesses are scored by how many times too high or too low they are, so guessing double and guessing half score the same: `off = max(guess, answer) / min(guess, answer) - 1`. Each guess earns the points of the best tier it fits, cutoff included. A perfect day is 600.

| Tier | Range | Points |
|---|---|---|
| ⛳ Hole in One | within 1% | 100 |
| 🟢 Tap-In | within 5% | 75 |
| 🟩 On the Green | within 15% | 50 |
| 🌱 Fringe | within 35% | 30 |
| 🟨 Fairway | within 2x | 15 |
| 🟫 Rough | within 5x | 5 |
| 💧 In the Water | beyond 5x | 0 |
| ⬛ Out of time | no guess | 0 |

Tune tiers in `TIERS` in `config.js`. Names, cutoffs, points, colors, emoji, messages, sounds and effects all come from there, and so do the zones on the green and the home screen legend. If the top score changes, update the `total` limit in `supabase/schema.sql`. The table above is only documentation.

**The putt.** The hole is the real answer and each zone around it is a tier. Too low stops short (below the hole), too high rolls long (above it), and further off means further out within the zone. The last tier is the water around the course. The ball makes one smooth roll of 1.5 to 2 seconds. On a timeout it stays on the tee. "Off by" rounds up, so it never looks better than the tier earned.

**Mascot.** `brainSVG()` in `game.js` draws the brain for both the game and the home screen, and `mood()` changes its face.

**Timer.** `TIME` seconds per question (30). The clock starts when the question first appears (after Start is pressed) and is saved, so refreshing does not reset it. When it runs out, whatever is typed is locked in; an empty box scores 0 ("Out of time").

**One play per day.** Progress, results and stats (played, streak, best streak, average, best score, holes in one) are saved in the player's browser (`localStorage`). This stops casual replays; a different browser or private window can replay.

**Score curve.** The results screen draws a smoothed curve of the same scores behind "Better than X%", shaded up to the player's score.

**Crowd stats.** With no database connected, the game compares players with a statistical model of typical guesses and words it honestly ("Closer than 57% of typical guesses"). Once Supabase is connected and a question has `THRESH` (200) real guesses, it switches to real numbers ("Closer than 57% of 1,240 players today").

## Deploying

The site is on Netlify (free plan, project `playreckoner`). It was deployed by uploading files by hand. Recommended next step: put this folder in a GitHub repo and connect the repo to the Netlify project, so every push deploys itself.

Free-plan notes: 300 credits a month, hard limit; the site pauses if they run out. Each production deploy costs about 15 credits, so batch changes. The $9/month Personal plan adds credits and auto-recharge; switch before promoting the game publicly.

## Roadmap

1. **Move to GitHub + Netlify auto-deploy.**
2. **Keep the question bank ahead.** It currently covers through Jan 10, 2027 (21 days). Aim to stay 30+ days ahead. Spot-check answers against sources.
3. **Real stats (Supabase).** Create a free Supabase project, run `supabase/schema.sql` in its SQL editor, then put the project URL and the public anon key in `DB` in `config.js`. The game already sends guesses and reads counts when those are set.
4. **Own domain** (e.g. reckoner.game) — needed for Google AdSense, which rejects `*.netlify.app` addresses.
5. **Ads.** Privacy policy page, cookie consent for EU/UK visitors, AdSense application, `ads.txt`. Ads only on the results screen and below the question card, never over the green or reveal.
6. **Party mode.** Host creates a room with a 4-letter code; friends join with a name (cap ~8). Same question for everyone, 30-second timer, everyone's balls shown on the green at the reveal, live leaderboard, unlimited rounds from a larger question pool. Use Supabase Realtime for the rooms.
7. **Paid extras to consider:** archive of past puzzles, unlimited mode, themed packs.
