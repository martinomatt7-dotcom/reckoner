# Reckoner

A daily estimation game. Players get six number questions a day ("How long is the Nile?"), type a guess, and watch a glass tube fill toward the hidden answer. Closer guesses score more. Live at **https://playreckoner.netlify.app**.

## Project layout

```
reckoner/
├── index.html          Page markup (header, question card, tube, results)
├── css/styles.css      All styles, in page order
├── js/config.js        Settings: launch date, site URL, timer length, Supabase keys
├── js/questions.js     The question bank, one row per day
├── js/game.js          Game logic: daily rotation, timer, animation, sound, scoring, results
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

**Daily rotation.** `LAUNCH` in `config.js` is puzzle #1 (Dec 21, 2026). The game works out today's date in US Eastern time and picks `BANK[(puzzleNumber - 1) % BANK.length]`. It switches at midnight Eastern with no redeploy. When the bank runs out, it repeats from day 1, so keep adding days.

**Questions.** Each row in `questions.js` is:

```js
["Question text?", "unit shown under it", answer, "Short label", sourceUrl, 1]
```

The final `1` is optional and marks a niche "Deep cut" question (shows a badge). Answers must be positive numbers. Every answer should have a source link that backs it up.

**Scoring.** Guesses are scored by how many times too high or too low they are, not by raw distance, so guessing double and guessing half score the same.
- Error `e = |log10(guess / answer)|`
- Points `= round(100 × max(0, 1 − e)^1.5)`, and a guess within 1% scores 150 ("DEAD ON!")
- Tiers: Dead on (≤1%), Scorching (≤5%), Hot (≤15%), Warm (≤35%), Lukewarm (≤2x), Cold (≤5x), Way off

**Timer.** `TIME` seconds per question (30). The clock starts when the question first appears and is saved, so refreshing does not reset it. When it runs out, whatever is typed is locked in; an empty box scores 0 ("Time's up!").

**One play per day.** Progress, results and stats (played, streak, best streak, average) are saved in the player's browser (`localStorage`). This stops casual replays; a different browser or private window can replay.

**Crowd stats.** With no database connected, the game compares players with a statistical model of typical guesses and words it honestly ("Closer than 57% of typical guesses"). Once Supabase is connected and a question has `THRESH` (200) real guesses, it switches to real numbers ("Closer than 57% of 1,240 players today").

## Deploying

The site is on Netlify (free plan, project `playreckoner`). It was deployed by uploading files by hand. Recommended next step: put this folder in a GitHub repo and connect the repo to the Netlify project, so every push deploys itself.

Free-plan notes: 300 credits a month, hard limit; the site pauses if they run out. Each production deploy costs about 15 credits, so batch changes. The $9/month Personal plan adds credits and auto-recharge; switch before promoting the game publicly.

## Roadmap

1. **Move to GitHub + Netlify auto-deploy.**
2. **Keep the question bank ahead.** It currently covers through Jan 10, 2027 (21 days). Aim to stay 30+ days ahead. Spot-check answers against sources.
3. **Real stats (Supabase).** Create a free Supabase project, run `supabase/schema.sql` in its SQL editor, then put the project URL and the public anon key in `DB` in `config.js`. The game already sends guesses and reads counts when those are set.
4. **Own domain** (e.g. reckoner.game) — needed for Google AdSense, which rejects `*.netlify.app` addresses.
5. **Ads.** Privacy policy page, cookie consent for EU/UK visitors, AdSense application, `ads.txt`. Ads only on the results screen and below the question card, never over the tube or reveal.
6. **Party mode.** Host creates a room with a 4-letter code; friends join with a name (cap ~8). Same question for everyone, 30-second timer, everyone's guesses shown on the tube at the reveal, live leaderboard, unlimited rounds from a larger question pool. Use Supabase Realtime for the rooms.
7. **Paid extras to consider:** archive of past puzzles, unlimited mode, themed packs.
