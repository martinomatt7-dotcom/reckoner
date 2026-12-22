// Reckoner game logic: daily puzzle, timer, putting green, mascot, sound, scoring, results.
{
/* ================= SCORING ================= */
// The tiers themselves are in config.js (TIERS and TIMEOUT).
const EPS=1e-9; // 101 / 100 - 1 comes out a hair over .01, so cutoffs need a little slack
const offOf=(g,a)=>g===0?Infinity:Math.max(g,a)/Math.min(g,a)-1;
const tierOf=off=>TIERS.find(t=>off<=t.max+EPS);
const tierFor=(g,a)=>g===0?TIMEOUT:tierOf(offOf(g,a));
const MAXDAY=n=>TIERS[0].pts*n;
// "within 15%", "within 2x", "beyond 5x"
const cutoff=m=>m<1?+(m*100).toFixed(2)+"%":+(m+1).toFixed(2)+"x";
const rangeOf=t=>t.max===Infinity?"beyond "+cutoff(TIERS[TIERS.length-2].max):"within "+cutoff(t.max);
// "3% short", "2x long". Rounds up, so the number shown never looks better than the tier it earned.
function offText(g,a){
 if(g===0)return"No guess";const off=offOf(g,a);if(off<EPS)return"Exact";
 const up=(v,d)=>Math.ceil((v-1e-7)*10**d)/10**d,p=off*100;
 const n=off+1>=2-EPS?(off+1<10?up(off+1,1):fmt(Math.ceil(off+1-1e-7)))+"x":(p<10?Math.max(.1,up(p,1)):up(p,0))+"%";
 return n+(g>a?" long":" short");
}
const MOUTH={idle:"M37 58 Q45 62 53 58",worried:"M35 63 Q45 54 55 63",frown:"M30 66 Q45 50 60 66",flat:"M33 60 L57 60",smile:"M30 56 Q45 70 60 56",grin:"M27 54 Q45 78 63 54 Z",joy:"M22 52 Q45 84 68 52 Z",huh:"M36 63 Q41 55 46 60 T56 57",chatter:"M28 60 L33 55 L38 63 L43 55 L48 63 L53 55 L58 63 L62 58",oh:"M45 54 m-7 0 a7 9 0 1 0 14 0 a7 9 0 1 0 -14 0"};
const $=id=>document.getElementById(id);
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const L10=Math.log10;
const fmt=n=>{if(n>=1e13){const p=n.toExponential(2).split("e+");return p[0]+" × 10^"+p[1]}return n.toLocaleString("en-US",{maximumFractionDigits:n<10?2:n<100?1:0})};
const big=n=>n>=1e12?fmt(n)+(n<1e15?" ("+(n/1e12).toLocaleString("en-US",{maximumFractionDigits:2})+" trillion)":""):fmt(n);
function parse(s){s=s.trim().toLowerCase().replace(/[,_\s$]/g,"");const m=s.match(/^(\d*\.?\d+)(k|m|b|t|thousand|million|billion|trillion|quadrillion|quintillion)?$/);if(!m)return null;const k={k:1e3,thousand:1e3,m:1e6,million:1e6,b:1e9,billion:1e9,t:1e12,trillion:1e12,quadrillion:1e15,quintillion:1e18}[m[2]]||1;const v=parseFloat(m[1])*k;return v>0?v:null}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

/* ================= TODAY ================= */
const etParts=()=>{const o={};new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).forEach(p=>o[p.type]=+p.value||p.value);return o};
const today=()=>{const p=etParts();return Date.UTC(+p.year,p.month-1,+p.day)};
const [ly,lm,ld]=LAUNCH.split("-").map(Number);
const NUM=Math.max(1,Math.round((today()-Date.UTC(ly,lm-1,ld))/864e5)+1);
const Q=BANK[(NUM-1)%BANK.length].map(([q,u,a,s,src,n])=>({q,u,a,s,src,n:!!n}));
// The date belongs to the puzzle number, so the two can never disagree.
const DAY=new Date(Date.UTC(ly,lm-1,ld)+(NUM-1)*864e5),dayText=o=>DAY.toLocaleDateString("en-US",{timeZone:"UTC",month:"short",day:"numeric",...o});
const TITLE=`Reckoner #${NUM} · ${dayText({year:"numeric"})}`;
$("meta").textContent=$("res-title").textContent=TITLE;

/* ================= SAVED DATA (this device) ================= */
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const DAYKEY="reckoner-day-"+NUM;
if(location.hash==="#replay"){try{localStorage.removeItem(DAYKEY)}catch{};history.replaceState(null,"",location.pathname)}
let st=LS.get(DAYKEY,{i:0,g:[],ts:[]});if(!st.ts)st.ts=[];
const daySum=(q,g)=>q.reduce((s,x,i)=>s+(g[i]==null?0:tierFor(g[i],x.a).pts),0);
const dayAces=(q,g)=>q.filter((x,i)=>g[i]!=null&&tierFor(g[i],x.a)===TIERS[0]).length;
let stats=LS.get("reckoner-stats",null)||{v:2,played:0,streak:0,max:0,last:0,sum:0,best:0,aces:0};
// v2 = tier scoring. Older stats used a 900-point day, so re-score every finished day still saved here.
// Any day whose guesses are gone is estimated by scaling its old points to the new maximum.
if(stats.v!==2||stats.aces==null){
 let n=0,sum=0,best=0,aces=0;
 for(let k=1;k<=NUM;k++){const d=LS.get("reckoner-day-"+k,null);if(!d||!d.done||!Array.isArray(d.g))continue;
  const q=BANK[(k-1)%BANK.length].map(x=>({a:x[2]})),t=daySum(q,d.g);n++;sum+=t;best=Math.max(best,t);aces+=dayAces(q,d.g)}
 const played=stats.played||0,lost=Math.max(0,played-n),scale=stats.v===2?1:MAXDAY(Q.length)/900;
 if(lost){sum+=Math.round((stats.sum||0)/played*lost*scale);best=Math.max(best,Math.round((stats.best||0)*scale))}
 stats={v:2,played,streak:stats.streak||0,max:stats.max||0,last:stats.last||0,sum,best,aces};
 LS.set("reckoner-stats",stats);
}
const hot=window.claude?.hot;
const save=()=>{LS.set(DAYKEY,st);hot?.snapshot?.(()=>({n:NUM,...st}))};

/* ================= REAL STATS (Supabase, optional) ================= */
const live=!!(DB.url&&DB.key);
const H={apikey:DB.key,Authorization:"Bearer "+DB.key,"Content-Type":"application/json"};
const withTimeout=(p,ms=2500)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
const send=(table,row)=>{if(live)fetch(`${DB.url}/rest/v1/${table}`,{method:"POST",headers:{...H,Prefer:"return=minimal"},body:JSON.stringify(row),keepalive:true}).catch(()=>{})};
async function count(path){const r=await fetch(`${DB.url}/rest/v1/${path}`,{method:"HEAD",headers:{...H,Prefer:"count=exact"}});return +((r.headers.get("content-range")||"/0").split("/")[1])||0}
// err in the database is the same "off" used for tiers (.15 = 15% off), capped; the cap also marks a timeout.
const ERRMAX=1e6,errOf=off=>+Math.min(ERRMAX,off).toFixed(5);
async function realQ(i,e){if(!live)return null;try{const n=await count(`guesses?puzzle=eq.${NUM}&q=eq.${i}`);if(n<THRESH)return null;const w=await count(`guesses?puzzle=eq.${NUM}&q=eq.${i}&err=gt.${e}`);return{beat:Math.floor(100*w/n),n}}catch{return null}}
async function realTotals(){if(!live)return null;try{const r=await fetch(`${DB.url}/rest/v1/results?select=total&puzzle=eq.${NUM}&limit=20000`,{headers:H});const a=(await r.json()).map(x=>x.total);return a.length>=THRESH?a:null}catch{return null}}

/* ================= MODEL OF TYPICAL GUESSES ================= */
let sd=20261221+NUM*7919;const rnd=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const nrm=()=>Math.sqrt(-2*Math.log(rnd()||1e-9))*Math.cos(2*Math.PI*rnd());
const N=2000;
const crowd=Q.map(x=>{const la=L10(x.a),b=(rnd()-.5)*.6,s=.3+rnd()*.3+(x.a>1e7?.35:0);return Array.from({length:N},()=>la+b+nrm()*s)});
const cTot=Array.from({length:N},(_,k)=>Q.reduce((s,x,i)=>s+tierOf(10**Math.abs(crowd[i][k]-L10(x.a))-1).pts,0));

/* ================= SOUND ================= */
let ac=null,bus=null,muted=LS.get("reckoner-muted",false);
// Everything goes through one quiet master gain and a gentle low-pass, so nothing is loud or sharp.
const AC=()=>{if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();const lp=ac.createBiquadFilter();lp.type="lowpass";lp.frequency.value=2000;lp.Q.value=-3;bus=ac.createGain();bus.gain.value=.27;bus.connect(lp);lp.connect(ac.destination)}catch{}}if(ac&&ac.state==="suspended")ac.resume();return ac};
// One soft note. at = delay, to = slide to this pitch, v = volume, a = attack. Sine or triangle only.
function tone(f,d,o={}){const c=AC();if(!c||muted)return;const t=c.currentTime+(o.at||0),g=c.createGain(),s=c.createOscillator();s.type=o.type||"sine";s.frequency.setValueAtTime(f,t);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,t+d);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(o.v??.1,t+(o.a??.02));g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(g);g.connect(bus);s.start(t);s.stop(t+d+.01)}
// The tiny "contact" part of the putt: a few milliseconds of muffled noise.
function tap(d,f,v){const c=AC();if(!c||muted)return;const n=Math.ceil(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n)**2;
 const s=c.createBufferSource(),lp=c.createBiquadFilter(),g=c.createGain();s.buffer=b;lp.type="lowpass";lp.frequency.value=f;g.gain.value=v;s.connect(lp);lp.connect(g);g.connect(bus);s.start()}
const notes=(fs,gap,d,v)=>fs.forEach((f,i)=>tone(f,d,{at:i*gap,v}));
const S={
 // the game itself
 putt:()=>{tone(1050,.05,{to:900,type:"triangle",v:.2,a:.002});tap(.012,1200,.12)},
 cup:()=>tone(170,.16,{to:105,v:.26,a:.005}),
 tick:()=>tone(440,.06,{v:.03,a:.01}),
 // tier results (named in config.js)
 fanfare:()=>notes([523,659,784,1047],.13,.5,.1),
 triumph:()=>notes([523,659,784],.1,.27,.09),
 bright:()=>notes([523,659],.12,.3,.085),
 warm:()=>notes([440,523],.12,.3,.08),
 soft:()=>notes([392,440],.12,.28,.07),
 tap:()=>tone(349,.28,{v:.07}),
 splash:()=>{tone(330,.2,{to:262,v:.07});tone(262,.3,{at:.16,to:196,v:.07})},
 huh:()=>{tone(294,.18,{v:.06});tone(330,.26,{at:.18,to:370,v:.06})}
};
$("mute").textContent=muted?"Sound off":"Sound on";
$("mute").addEventListener("click",()=>{muted=!muted;$("mute").textContent=muted?"Sound off":"Sound on";LS.set("reckoner-muted",muted)});

/* ================= PUTTING GREEN ================= */
// Drawn in units from the hole at 0,0. Every tier with a cutoff is a zone, the first one being the cup.
// The last tier is the water that fills the rest of the picture.
const ZONES=TIERS.slice(0,-1),WATER=TIERS[TIERS.length-1],CUP=13,EDGE=110,BALL=6,TEE={x:0,y:149};
const zoneR=i=>CUP+(EDGE-CUP)*i/(ZONES.length-1); // outer edge of zone i
const zonesSVG=()=>ZONES.map((t,i)=>`<circle class="zone" data-i="${i}" r="${zoneR(i)}" fill="${t.color}" style="--c:${t.color}"/>`).reverse().join("")+`<circle class="cup" r="${CUP-3.5}"/>`;
// Names curve along the upper left, clear of the line the ball takes.
const namesSVG=()=>TIERS.map((t,i)=>{if(!i)return"";
 const r=(i<ZONES.length?(zoneR(i)+zoneR(i-1))/2:EDGE+11)-3.3,p=d=>[r*Math.sin(d*Math.PI/180),-r*Math.cos(d*Math.PI/180)].join(" ");
 return`<path id="arc${i}" d="M${p(-143)}A${r} ${r} 0 0 1 ${p(27)}" fill="none"/><text class="zname"><textPath href="#arc${i}" startOffset="50%">${esc(t.name)}</textPath></text>`}).join("");
const wavesSVG=()=>[[-146,-116],[128,-112],[146,-58],[-150,-30],[142,22],[-148,48],[118,98],[-60,-128]].map(([x,y])=>`<path class="wave" d="M${x-9} ${y}q4.5 -5 9 0t9 0"/>`).join("");
$("course").innerHTML=`${wavesSVG()}
 <g class="ink"><path d="M-700 134Q-520 120 -340 130T-90 130Q-40 126 0 128T110 130T330 128T700 134V900H-700Z" fill="${ZONES[Math.min(2,ZONES.length-1)].color}"/>
 <rect x="-14" y="98" width="28" height="35" rx="2" fill="#d9a066"/><path d="M-14 116H14M-14 124H14"/>
 <rect x="-20" y="140" width="40" height="19" rx="6" fill="#fffaf0"/></g>
 <g id="zones">${zonesSVG()}</g><g class="znames">${namesSVG()}</g>
 <g id="flag" class="ink"><path d="M0 0L20 -36" fill="none"/><path d="M20 -36H${28+ZONES[0].name.length*6.6}l-6 8l6 8H11.200Z" fill="${ZONES[0].color}"/><text class="zname" x="${20+ZONES[0].name.length*3.2}" y="-24.700">${esc(ZONES[0].name)}</text></g>`;
$("stage").style.setProperty("--water",WATER.color);

// Where a guess ends up. Too low stops short of the hole (below), too high rolls long (above).
// The distance is placed proportionally inside the tier's own zone, with the whole ball in it.
// Long putts also stop a little to one side, so a straight roll passes beside the cup and not over it.
function landing(g,a){
 const off=offOf(g,a),i=TIERS.indexOf(tierOf(off)),t=TIERS[i],long=g>a,side=Math.random()<.5?-1:1;
 if(!i)return{i,x:0,y:0,long};
 const lo=TIERS[i-1].max;
 if(t===WATER){const f=Math.min(1,L10((off+1)/(lo+1))/2);return long?at(EDGE+9+7*f):{i,x:side*(33+13*Math.random()),y:113+4*f,long}}
 return at(zoneR(i-1)+BALL+.5+(zoneR(i)-zoneR(i-1)-2*BALL-1)*Math.min(1,(off-lo)/(t.max-lo)));
 function at(r){// (and a short one stays narrow enough to be on the footbridge as it crosses the water)
  const an=Math.asin(long?Math.min(.84,(17+Math.random()*9)/r):Math.min(Math.sin((4+Math.random()*18)*Math.PI/180),(TEE.y-r)*.31/r));
  return{i,x:side*r*Math.sin(an),y:(long?-1:1)*r*Math.cos(an),long}}
}
const mix=(a,b,t)=>a+(b-a)*t;
let spot={...TEE};
function ball(x,y,s=1,o=1){spot={x,y};$("ball").setAttribute("transform",`translate(${x} ${y}) scale(${s})`);$("ball").style.opacity=o;look((x+112)/45,(y-118)/42)}
// The line of the putt from tee to e: straight, with a slight natural bend. Returns a function from
// 0-1 to a point, measured by distance along the line so the ball's speed is exactly what putt() asks for.
function line(e){
 const dx=e.x-TEE.x,dy=e.y-TEE.y,wet=TIERS[e.i]===WATER&&!e.long,side=Math.sign(dx),x2=e.long&&e.i?side*Math.max(Math.abs(dx)*.8,27):dx*.67+(wet?0:side*2);
 const p=[TEE,{x:TEE.x+dx*.33-(wet?0:dx*.2),y:TEE.y+dy*.33},{x:TEE.x+x2,y:TEE.y+dy*.67},e];
 const at=t=>{const k=1-t,w=[k*k*k,3*k*k*t,3*k*t*t,t*t*t];return["x","y"].map(c=>p.reduce((s,q,n)=>s+q[c]*w[n],0))};
 const N=80,pts=Array.from({length:N+1},(_,n)=>at(n/N)),len=[0];for(let n=1;n<=N;n++)len[n]=len[n-1]+Math.hypot(pts[n][0]-pts[n-1][0],pts[n][1]-pts[n-1][1]);
 const go=u=>{const d=Math.min(1,u)*len[N];let n=1;while(n<N&&len[n]<d)n++;const f=(d-len[n-1])/(len[n]-len[n-1]);return[0,1].map(c=>mix(pts[n-1][c],pts[n][c],f))};
 return{go,len:len[N]};
}
const ripples=()=>{$("ripples").setAttribute("transform",`translate(${spot.x} ${spot.y})`);$("ripples").style.display=""};
async function putt(e){
 const wet=TIERS[e.i]===WATER,ace=!e.i;
 $("flag").style.opacity=0;
 if(RM){ball(e.x,e.y,ace?.8:1,wet?.6:1);if(wet)ripples();if(ace)S.cup();return}
 // One roll that slows down evenly, like a real putt. It stops dead still, except that a ball going
 // into the cup or the water still has a little speed when it gets there.
 const path=line(ace?{...e,y:5}:e),left=ace||wet?.3:0;
 await anim(Math.min(2000,1400+path.len*2.2),t=>ball(...path.go((2-left)*t-(1-left)*t*t)));
 if(ace){S.cup();await anim(180,t=>ball(0,mix(5,0,t),1-.6*t,1-t))}
 else if(wet){ripples();await anim(260,t=>ball(e.x,e.y,1-.4*t,1-t))}
}
function resetGreen(){
 ball(TEE.x,TEE.y);$("ripples").style.display="none";$("flag").style.opacity=1;busy=false;
 $("zones").classList.remove("landed");$("zones").querySelectorAll(".hit").forEach(e=>e.classList.remove("hit"));
}
// Tap or hover a zone to see what it is worth.
let capText="",capT,busy=false;
function cap(s){clearTimeout(capT);capText=s;$("cap").textContent=s}
const peek=e=>{const i=e.target.classList.contains("cup")?0:e.target.dataset?.i;if(i==null||busy)return;const t=ZONES[i];clearTimeout(capT);$("cap").textContent=`${t.name}: ${rangeOf(t)}, ${t.pts} pts`;capT=setTimeout(()=>$("cap").textContent=capText,2200)};
$("zones").addEventListener("pointerover",peek);$("zones").addEventListener("click",peek);

/* ================= MASCOT ================= */
// A brain who caddies. The lumps are circles: an ink copy behind, a coral copy in front.
const LUMPS=[[55,47,33],[29,30,16],[46,19,16],[66,18,16],[84,30,16],[93,48,15],[84,65,15],[17,48,15],[26,65,15],[45,72,15],[66,72,15]];
const brainSVG=()=>{const lumps=LUMPS.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");return`
 <g class="ink limb"><path d="M43 84V103M67 84V103"/><path d="M97 60Q116 60 117 70"/><path d="M14 58Q-7 60 -9 42"/></g>
 <g class="ink"><path d="M46 109H33Q32 101 43 101H46ZM70 109H57Q56 101 67 101H70Z" fill="#fff"/><path d="M117 50V104" stroke-width="4"/><path d="M114 104H129Q130 110 123 110H114Z" fill="#c9d2de"/><path d="M117 47V63" stroke="#ff3d8b" stroke-width="6"/><circle cx="117" cy="71" r="5.5" fill="#ff8c82"/><circle cx="-9" cy="39" r="5.5" fill="#ff8c82"/></g>
 <g class="lumps-ink">${lumps}</g><g class="lumps">${lumps}</g>
 <path class="folds" d="M55 5Q50 13 56 19T55 33M34 18Q42 21 39 30M22 32Q30 31 32 38M9 47Q17 44 20 51M75 14Q68 20 73 28M89 26Q81 28 80 36M102 45Q94 43 91 50M44 11Q45 16 42 19M66 9Q65 13 67 16M20 66Q26 62 30 67M91 66Q85 62 81 67"/>
 <g class="facebits" transform="translate(22.600 31) scale(.72)">
  <path class="brows" d="M14 10Q26 1 38 9M52 16Q64 13 76 17"/>
  <circle class="eye" cx="27" cy="30" r="13"/><circle class="eye" cx="63" cy="30" r="13"/>
  <g class="pups"><circle class="pup" cx="27" cy="30" r="6"/><circle class="pup" cx="63" cy="30" r="6"/></g>
  <g class="lids"><rect x="13" y="16" width="28" height="28" rx="14"/><rect x="49" y="16" width="28" height="28" rx="14"/></g>
  <path class="happy" d="M15 34Q27 18 39 34M51 34Q63 18 75 34"/>
  <circle class="cheek" cx="9" cy="50" r="6"/><circle class="cheek" cx="81" cy="50" r="6"/>
  <path class="mouth" d="${MOUTH.idle}"/>
 </g>
 <path class="sweat ink" d="M88 16Q95 26 88 30Q81 26 88 16Z" fill="#bfe8ff"/><text class="huh disp" x="88" y="10">?</text>`};
$("mascot").innerHTML=$("home-mascot").innerHTML=brainSVG();
function mood(m,el=$("mascot")){el.dataset.mood=m;const mo=el.querySelector(".mouth");mo.setAttribute("d",MOUTH[m]||MOUTH.idle);mo.classList.toggle("fill",/grin|joy|oh/.test(m))}
const look=(x,y)=>{const c=v=>Math.max(-6,Math.min(6,v));$("mascot").querySelector(".pups").style.transform=`translate(${c(x)}px,${c(y)}px)`};
mood("smile",$("home-mascot"));
const quake=n=>{if(RM)return;const m=$("main");m.classList.remove("q1","q2","q3");void m.offsetWidth;m.classList.add("q"+n);setTimeout(()=>m.classList.remove("q"+n),950)};
const wig=(id,c)=>{const e=$(id);e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
function dots(){$("dots").innerHTML=Q.map((_,k)=>{const g=st.g[k];const c=g!=null?tierFor(g,Q[k].a).color:"";return`<i class="${k===st.i?"on":""}" style="${c?"background:"+c:""}"></i>`}).join("")}

function showQ(){
 const x=Q[st.i];dots();
 $("qn").textContent=`Question ${st.i+1} of ${Q.length}`;$("deep").hidden=!x.n;$("q").textContent=x.q;$("unit").textContent="Answer "+x.u;
 $("form").style.display="";$("hint").style.display="";$("reveal").classList.remove("show");
 $("guess").value="";$("go").disabled=true;$("hint").textContent="Shortcuts work: 300k, 2.5m, 1.2b";
 resetGreen();$("big").classList.remove("on");$("mascot").classList.remove("boing","shiver");
 cap("Stop the ball close to the hole");mood("idle");look(4,-2);
 if(matchMedia("(min-width:761px)").matches)$("guess").focus();
 if(!st.ts[st.i]){st.ts[st.i]=Date.now();save()}
 startTimer();
}
let tmr=null,lastSec=99;
function stopTimer(){clearInterval(tmr);tmr=null;$("trow").classList.remove("hurry")}
function startTimer(){stopTimer();$("trow").hidden=false;lastSec=99;
 const upd=()=>{const left=Math.max(0,TIME-(Date.now()-st.ts[st.i])/1000),sec=Math.ceil(left);
  $("tbar").style.transform=`scaleX(${left/TIME})`;$("tsec").textContent=sec+"s";
  if(sec<=5&&sec!==lastSec&&left>0){$("trow").classList.add("hurry");if(sec<=3){S.tick();quake(1)}}lastSec=sec;
  if(left<=0){stopTimer();const v=parse($("guess").value);play(v||0)}};
 upd();if(tmr===null&&$("trow").hidden===false)tmr=setInterval(upd,100)}
$("guess").addEventListener("input",()=>{const v=parse($("guess").value);$("go").disabled=!v;$("hint").textContent=v?"= "+fmt(v)+" "+Q[st.i].u.replace(/^in /,""):($("guess").value?"Enter a positive number":"Shortcuts work: 300k, 2.5m, 1.2b")});

const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const anim=(d,f)=>new Promise(r=>{if(RM||!d){f(1);return r()}const s=performance.now();const step=n=>{const t=Math.min(1,(n-s)/d);f(t);t<1?requestAnimationFrame(step):r()};requestAnimationFrame(step)});
const wait=ms=>new Promise(r=>setTimeout(r,RM?0:ms));

$("form").addEventListener("submit",e=>{e.preventDefault();const g=parse($("guess").value);if(g){AC();play(g)}});
async function play(g){
 if(st.g[st.i]!=null||st.i>=Q.length)return;stopTimer();$("trow").hidden=true;
 const qi=st.i,x=Q[qi],out=g===0;if(!out)S.putt();st.g[qi]=g;save();
 const off=offOf(g,x.a),err=errOf(off),tr=tierFor(g,x.a);send("guesses",{puzzle:NUM,q:qi,err});
 const realP=withTimeout(realQ(qi,err));
 $("form").style.display="none";$("hint").style.display="none";busy=true;
 // On a phone the player may have scrolled down to type, so bring the green back into view.
 if($("stage").getBoundingClientRect().top<0)$("stage").scrollIntoView({block:"start",behavior:RM?"auto":"smooth"});
 if(out){cap(tr.name);mood(tr.mood);await wait(700)}
 else{cap("Rolling…");mood("worried");await putt(landing(g,x.a));
  $("zones").classList.add("landed");$("zones").querySelector(`[data-i="${TIERS.indexOf(tr)}"]`)?.classList.add("hit")}
 if(tr===TIERS[0])$("flag").style.opacity=1;
 mood(tr.mood);cap(tr.name);busy=false;S[tr.sound]?.();celebrate(tr);
 $("tier").textContent=tr.name;$("tier").style.color=tr.color;
 $("pts").textContent=`${tr.pts?"+":""}${tr.pts} points · ${out?"":rangeOf(tr)[0].toUpperCase()+rangeOf(tr).slice(1)+". "}${tr.note}`;
 $("facts").innerHTML=[["Your guess",out?"None":big(g)],["Real answer",big(x.a)],["Off by",out?"—":offText(g,x.a)]].map(([a,b])=>`<div><small>${a}</small><b>${esc(b)}</b></div>`).join("");
 $("src").href=x.src;
 const mb=Math.floor(100*crowd[qi].filter(v=>10**Math.abs(v-L10(x.a))-1>off).length/N);
 const med=10**[...crowd[qi]].sort((a,b)=>a-b)[N>>1];
 $("crowd").innerHTML=`${out?"":`Closer than <b>${mb}%</b> of typical guesses. `}A typical guess was <b>${esc(fmt(Number(med.toPrecision(2))))}</b>.`;
 $("next").textContent=qi<Q.length-1?"Next question":"See my results";
 $("reveal").classList.add("show");dots();
 $("next").focus({preventScroll:true});
 const r=await realP;if(r&&!out&&st.i===qi)$("crowd").innerHTML=`Closer than <b>${r.beat}%</b> of <b>${r.n.toLocaleString()}</b> players today.`;
}
$("next").addEventListener("click",()=>{st.i++;save();st.i>=Q.length?results(true):showQ()});

/* ================= RESULTS ================= */
const rowsOf=()=>Q.map((x,i)=>{const g=st.g[i],out=g===0,tr=tierFor(g,x.a);return{x,g,tr,out,p:tr.pts,dir:out?"⏱️":tr===TIERS[0]?"⛳":g>x.a?"⬆️":"⬇️"}});
async function results(fresh){
 stopTimer();$("game").style.display="none";$("results").classList.add("show");dots();
 const rows=rowsOf(),tot=daySum(Q,st.g);
 if(fresh&&!st.done){st.done=1;save();send("results",{puzzle:NUM,total:tot});
  stats.played++;stats.streak=stats.last===NUM-1?stats.streak+1:1;stats.max=Math.max(stats.max,stats.streak);stats.last=NUM;stats.sum+=tot;stats.best=Math.max(stats.best,tot);stats.aces+=dayAces(Q,st.g);LS.set("reckoner-stats",stats)}
 const real=await withTimeout(realTotals());
 const pool=real||cTot,beat=Math.floor(100*pool.filter(v=>v<tot).length/pool.length);
 drawCurve(pool,tot,real?`Scores of ${real.length.toLocaleString()} players today`:"Typical scores");
 $("list").innerHTML=rows.map(r=>`<div class="it"><i style="background:${r.tr.color}"></i><div>${esc(r.x.s)}<small>You ${r.out?"no guess":esc(big(r.g))} · Answer ${esc(big(r.x.a))} ${r.out?"":"· "+offText(r.g,r.x.a)+" "}· ${esc(r.tr.name)} · <a href="${r.x.src}" target="_blank" rel="noopener">source</a></small></div><b>${r.p}</b></div>`).join("");
 const line=real?`Beat ${beat}% of players`:`Better than ${beat}% of typical scores`;
 $("share").textContent=`Reckoner #${NUM} · ${dayText()} · ${tot} pts\n${rows.map(r=>r.tr.emoji).join("")}\n${rows.map(r=>r.dir).join("")}\n${line}\n${SITE}`;
 $("stats").innerHTML=[["Played",stats.played],["Streak",stats.streak],["Best streak",stats.max],["Average",stats.played?Math.round(stats.sum/stats.played):0],["Best score",stats.best],["Holes in One",stats.aces]].map(([a,b])=>`<div><b>${b}</b><small>${a}</small></div>`).join("");
 tick();
 if(!fresh){$("total").textContent=tot+" pts";$("beat").textContent=real?`You beat ${beat}% of players today`:`Better than ${beat}% of typical scores`;return}
 $("beat").textContent="";
 await anim(1300,t=>{$("total").textContent=Math.round(tot*ease(t))+" pts"});
 $("total").textContent=tot+" pts";$("beat").textContent=real?`You beat ${beat}% of players today`:`Better than ${beat}% of typical scores`;
 if(beat>=70){S.fanfare();quake(3);fx("confetti",200)}else if(beat>=40){S.warm();quake(1);fx("confetti",60)}else{S.soft();quake(1)}
}
// Smooth curve of how scores are spread out. Everything left of the player's line is what they beat.
function drawCurve(pool,tot,label){
 const max=MAXDAY(Q.length),W=600,H=200,n=150,bw=17,count=new Map();pool.forEach(v=>count.set(v,(count.get(v)||0)+1));
 // Each score is spread into a small bell; tails past 0 or the max fold back in, so nothing is lost.
 const bell=d=>Math.exp(-.5*(d/bw)**2),dens=x=>{let s=0;for(const[v,c]of count)s+=c*(bell(x-v)+bell(x+v)+bell(2*max-x-v));return s};
 const xs=Array.from({length:n+1},(_,k)=>k*max/n),ys=xs.map(dens),top=Math.max(...ys),X=v=>v/max*W,Y=d=>H-3-d/top*(H-16),f=v=>v.toFixed(1);
 const dot=Math.min(tot,max),dy=Y(dens(dot)),pts=xs.map((x,k)=>[X(x),Y(ys[k])]),path=a=>a.map(([x,y])=>`${f(x)} ${f(y)}`).join("L");
 const won=[...pts.filter(([x])=>x<X(dot)),[X(dot),dy]];
 $("curve-svg").innerHTML=`<path class="under" d="M0 ${H}L${path(pts)}L${W} ${H}Z"/><path class="won" d="M0 ${H}L${path(won)}L${f(X(dot))} ${H}Z"/><path class="ln" d="M${path(pts)}"/>`;
 const pc=100*dot/max,you=$("curve-you");
 $("curve-line").style.left=$("curve-dot").style.left=pc+"%";$("curve-dot").style.top=100*dy/H+"%";
 you.textContent=`You · ${tot} pts`;you.style.left=pc+"%";you.style.transform=`translateX(${-Math.max(8,Math.min(92,pc))}%)`;
 $("axmid").textContent=max/2+" pts";$("axmax").textContent=max+" pts";$("axlbl").textContent=label;
}
let tickT;
function tick(){clearTimeout(tickT);const p=etParts();let s=86400-(p.hour*3600+p.minute*60+p.second);if(s>=86400)s=0;
 $("next-in").textContent=s<=1?"New puzzle is ready. Refresh!":`${String(s/3600|0).padStart(2,"0")}:${String(s/60%60|0).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;tickT=setTimeout(tick,1000)}
$("copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("share").textContent);$("copied").textContent="Copied. Paste it anywhere."}catch{$("copied").textContent="Copy was blocked here. Select the card text and copy it."}});

/* ================= EFFECTS ================= */
function celebrate(t){
 for(const k in t.fx)fx(k,t.fx[k]);
 if(t.shake)quake(t.shake);
 if(t===WATER)wig("mascot","shiver");else if(t.pts)wig("mascot","boing");
 if(t===TIERS[0]){for(const id of["flash","big"]){$(id).classList.remove("on");void $(id).offsetWidth;$(id).classList.add("on")}}
}
$("big").textContent=TIERS[0].name+"!";
const cv=$("fx"),cx=cv.getContext("2d");let P=[],run=false;const rr=Math.random;
const size=()=>{const d=devicePixelRatio||1;cv.width=cv.clientWidth*d;cv.height=cv.clientHeight*d;cx.setTransform(d,0,0,d,0,0)};size();addEventListener("resize",size);
function fx(type,n){
 if(RM)return;const b=$("ball").getBoundingClientRect(),ox=b.left+b.width/2,oy=b.top+b.height/2,s=($("stage").offsetParent?$("stage"):$("results")).getBoundingClientRect();
 const C=["#ffd400","#ff3d8b","#2d5bff","#ff9a1f","#ffffff","#15121f","#7cc8ff"];
 for(let k=0;k<n;k++){const p={type,life:0,rot:rr()*6,vr:(rr()-.5)*.3};
  if(type==="puff")Object.assign(p,{x:ox+(rr()-.5)*30,y:oy+(rr()-.5)*16,vx:(rr()-.5)*.5,vy:-(.6+rr()*1),r:7+rr()*9,max:120+rr()*60,c:"rgba(255,255,255,",delay:rr()*25});
  if(type==="spark"){const a=-Math.PI/2+(rr()-.5)*2.6,v=4+rr()*8;Object.assign(p,{x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:2+rr()*3,max:60+rr()*40,c:C[rr()*4|0],g:.2})}
  if(type==="star"){const a=rr()*Math.PI*2,v=3+rr()*6;Object.assign(p,{x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,r:7+rr()*7,max:90,c:C[rr()*2|0],g:.08})}
  if(type==="confetti"){const a=-Math.PI/2+(rr()-.5)*2.4,v=7+rr()*12;Object.assign(p,{x:s.left+s.width/2,y:s.top+s.height*.5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,w:7+rr()*7,h:5+rr()*7,max:240,c:C[rr()*C.length|0],g:.22,drag:.985})}
  if(type==="drop"){const a=-Math.PI/2+(rr()-.5)*1.5,v=2+rr()*4.5;Object.assign(p,{x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:2+rr()*3.5,max:70+rr()*30,c:rr()<.5?"#ffffff":WATER.color,g:.2,stroke:1})}
  P.push(p)}
 if(!run){run=true;requestAnimationFrame(loop)}
}
function starPath(r){cx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;cx.lineTo(Math.cos(a)*q,Math.sin(a)*q)}cx.closePath()}
function loop(){
 cx.clearRect(0,0,cv.clientWidth,cv.clientHeight);
 P=P.filter(p=>p.life<p.max+(p.delay||0));
 for(const p of P){p.life++;if(p.delay&&p.life<p.delay)continue;
  if(p.g)p.vy+=p.g;if(p.drag){p.vx*=p.drag;p.vy*=p.drag}
  p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;
  const k=(p.life-(p.delay||0))/p.max,a=Math.max(0,1-k);
  cx.save();cx.globalAlpha=a;cx.lineWidth=2;cx.strokeStyle="#15121f";
  if(p.type==="confetti"){cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.life/8)))}
  else if(p.type==="star"){cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillStyle=p.c;starPath(p.r);cx.fill();cx.stroke()}
  else if(p.type==="puff"){cx.fillStyle=p.c+(.55*a)+")";cx.beginPath();cx.arc(p.x,p.y,p.r*(1+k*2),0,7);cx.fill()}
  else{cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.r,0,7);cx.fill();if(p.stroke)cx.stroke()}
  cx.restore()}
 P.length?requestAnimationFrame(loop):(run=false,cx.clearRect(0,0,cv.clientWidth,cv.clientHeight));
}

/* ================= HOME ================= */
// Legend: a small copy of the same green, with a line from each zone to its name, range and points.
$("legend").setAttribute("viewBox","-74 -98 300 196");
$("legend").innerHTML=(()=>{
 const k=62/EDGE,gap=26,mid=(TIERS.length-1)/2;
 const rows=TIERS.map((t,i)=>{
  const r=(i?(i<ZONES.length?(zoneR(i)+zoneR(i-1))/2:EDGE+8):0)*k,an=(-24+i*60/(TIERS.length-1))*Math.PI/180,x=r*Math.cos(an),y=r*Math.sin(an),ry=(i-mid)*gap;
  return`<path class="lead" d="M${x} ${y}L77 ${ry}H82"/><circle class="leaddot" cx="${x}" cy="${y}" r="2.200"/><circle class="key" cx="88" cy="${ry}" r="6" fill="${t.color}"/>
   <text class="lname" x="99" y="${ry-1}">${esc(t.name)}</text><text class="lrange" x="99" y="${ry+9.500}">${rangeOf(t)}</text><text class="lpts" x="225" y="${ry+4}">${t.pts} pts</text>`}).join("");
 return`<circle class="lwater" r="${(EDGE+17)*k}" fill="${WATER.color}"/><g transform="scale(${k})">${zonesSVG()}</g>${rows}`})();
$("home-top").textContent=`${TIERS[0].pts} points for a ${TIERS[0].name}`;
function home(){
 document.body.classList.add("at-home");
 $("home-time").textContent=TIME;
 // A streak only counts if the last finished puzzle was today's or yesterday's.
 $("home-streak").textContent=stats.last>=NUM-1?stats.streak:0;
 $("home-best").textContent=stats.played?stats.best:"–";
 const label=st.i?"Continue":"Start";
 $("start").textContent=label;
 $("home-hint").textContent=st.i?`Question ${st.i+1} of ${Q.length} is next. The clock starts when you press ${label}.`:`The clock starts when you press ${label}.`;
 if(st.i)dots();
}
$("start").addEventListener("click",()=>{
 // Left open past midnight Eastern: load the new day's puzzle instead of the old one.
 if(Math.round((today()-Date.UTC(ly,lm-1,ld))/864e5)+1>NUM)return location.reload();
 AC();document.body.classList.remove("at-home");scrollTo(0,0);showQ()});

/* ================= START ================= */
const start=d=>{if(d&&d.n===NUM&&Array.isArray(d.g))st={i:d.i|0,g:d.g,ts:d.ts||[],done:d.done};
 if(st.g[st.i]!=null&&st.i<Q.length)st.i++;
 // If a question's clock is already running, go straight back to it.
 st.i>=Q.length?results(!st.done):st.ts[st.i]?showQ():home()};
hot?.ready?hot.ready(start):start(hot?.data);
}
