# Notes for Claude Code

Read README.md first; it explains how the game works and the roadmap.

## Ground rules for this project

- Plain HTML/CSS/JS, no framework and no build step. Keep it that way unless asked; the site deploys as static files.
- Scripts load in this order: `js/config.js`, `js/questions.js`, `js/game.js`. `game.js` is wrapped in `{ }` and reads the top-level constants from the first two.
- Don't break saved player data. `localStorage` keys in use: `reckoner-day-<puzzleNumber>` (today's progress: `i`, `g` guesses, `ts` question start times, `done`), `reckoner-stats` (played, streak, max, last, sum, best), `reckoner-muted`. If the shape changes, convert old data instead of dropping it.
- A guess of `0` in saved state means the timer ran out with no guess.
- Puzzle numbers come from the date, so changing `LAUNCH` renumbers every puzzle and breaks streaks. Don't change it.
- Question answers must be positive numbers with a real source URL. Mark niche questions with a trailing `1`. Never invent a fact; if unsure, leave the question out.
- Crowd stats must stay honest: model-based numbers are worded as "typical guesses/scores", and only real data from the database may say "players".
- Respect `prefers-reduced-motion` for any new animation, and keep sounds soft (they go through a low-pass filter and a master gain).

## Testing

- Serve locally (`npx serve .`) and play through a full day.
- Add `#replay` to reset today's puzzle.
- To test another day, temporarily fake the date in the browser or with a test harness; don't edit `LAUNCH`.
- Check a timeout (let the timer run out with an empty box and with a typed value) and a refresh mid-question.

## Deploying

Netlify project `playreckoner` (https://playreckoner.netlify.app). Each production deploy costs ~15 of the free plan's 300 monthly credits, so batch changes and ask the owner before deploying.
