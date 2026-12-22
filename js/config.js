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

/* ================= SCORING TIERS ================= */
// The one place scoring is defined, best tier first. Points, the zones on the green, the home screen
// legend, share card, sounds and effects all read from here.
//   max    how far off a guess can be, cutoff included: .15 = within 15%, 1 = within 2x, 4 = within 5x.
//          "Off" is max(guess, answer) / min(guess, answer) - 1, so half and double are both 1.
//   note   short message after the range. Keep it friendly on every tier that scores.
//   mood   mascot face: joy, grin, smile, idle, flat, frown, chatter, worried, huh
//   sound  a name from S in game.js
//   fx     particles: confetti, spark, star, puff, drop
//   shake  0 (none) to 3 (big)
// The first tier is the cup. The last must be max:Infinity: it is the water around the course.
const TIERS=[
 {name:"Hole in One", max:.01,     pts:100,color:"#ffd400",emoji:"⛳",note:"Basically psychic.", mood:"joy",    sound:"fanfare",fx:{confetti:240,spark:80,star:40},shake:3},
 {name:"Tap-In",      max:.05,     pts:75, color:"#c6f24e",emoji:"🟢",note:"Seriously close.",   mood:"grin",   sound:"triumph",fx:{spark:80,star:14},shake:2},
 {name:"On the Green",max:.15,     pts:50, color:"#6fdc6b",emoji:"🟩",note:"Great guess.",       mood:"grin",   sound:"bright", fx:{spark:40,puff:10},shake:1},
 {name:"Fringe",      max:.35,     pts:30, color:"#25a566",emoji:"🌱",note:"Right neighborhood.",mood:"smile",  sound:"warm",   fx:{spark:12,puff:10},shake:0},
 {name:"Fairway",     max:1,       pts:15, color:"#e3d95a",emoji:"🟨",note:"Right ballpark.",    mood:"idle",   sound:"soft",   fx:{puff:12},shake:0},
 {name:"Rough",       max:4,       pts:5,  color:"#c39a5b",emoji:"🟫",note:"Still in play.",     mood:"flat",   sound:"tap",    fx:{puff:7},shake:0},
 {name:"In the Water",max:Infinity,pts:0,  color:"#5cc4ff",emoji:"💧",note:"That one got wet.",  mood:"chatter",sound:"splash", fx:{drop:8},shake:0}
];
// The timer ran out with an empty box (saved as a guess of 0). The ball never leaves the tee.
const TIMEOUT={name:"Out of time",pts:0,color:"#9aa0b5",emoji:"⬛",note:"The ball never left the tee.",mood:"huh",sound:"huh",fx:{},shake:0};
