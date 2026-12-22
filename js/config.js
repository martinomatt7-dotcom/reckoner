// Reckoner settings. Loaded first; game.js reads these.
/* ================= SETTINGS ================= */
// Day 1 of Reckoner (Eastern time). Puzzle numbers count up from here.
const LAUNCH="2026-12-21";
const SITE="playreckoner.netlify.app";
// Real stats: paste your Supabase project URL and public "anon" key here when ready.
// Until then, the game compares players with a model of typical guesses.
const DB={url:"",key:""};
// How many real guesses a question needs before the game shows real player stats.
const THRESH=200;
// Seconds per question. When it runs out, whatever is typed is locked in; an empty box scores 0.
const TIME=30;
