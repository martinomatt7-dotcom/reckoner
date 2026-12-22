// Reckoner game logic: daily puzzle, timer, tube animation, sound, scoring, results.
{
/* ================= SCORING ================= */
const T=[
 {m:.01,n:"DEAD ON!",e:"🎯",c:"#ffb800",fx:"deadon",mo:"joy",t:"Within 1%. Basically psychic."},
 {m:.05,n:"Scorching!",e:"🟥",c:"#ff2a4f",fx:"scorch",mo:"grin",t:"Within 5%. Seriously close."},
 {m:.15,n:"Hot!",e:"🟥",c:"#ff5a1f",fx:"hot",mo:"grin",t:"Within 15%. Great guess."},
 {m:.35,n:"Warm",e:"🟧",c:"#ff9a1f",fx:"warm",mo:"smile",t:"Within 35%. Right neighborhood."},
 {m:1,n:"Lukewarm",e:"🟨",c:"#f2c200",fx:"luke",mo:"flat",t:"Within 2x. Right ballpark."},
 {m:4,n:"Cold",e:"🟦",c:"#3d8bff",fx:"cold",mo:"frown",t:"Off by 2x to 5x."},
 {m:1/0,n:"Way off...",e:"⬜",c:"#7cc8ff",fx:"frozen",mo:"chatter",t:"Off by more than 5x. Brr."}
];
const MOUTH={idle:"M37 58 Q45 62 53 58",worried:"M35 63 Q45 54 55 63",frown:"M30 66 Q45 50 60 66",flat:"M33 60 L57 60",smile:"M30 56 Q45 70 60 56",grin:"M27 54 Q45 78 63 54 Z",joy:"M22 52 Q45 84 68 52 Z",chatter:"M28 60 L33 55 L38 63 L43 55 L48 63 L53 55 L58 63 L62 58",oh:"M45 54 m-7 0 a7 9 0 1 0 14 0 a7 9 0 1 0 -14 0"};
const $=id=>document.getElementById(id);
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const L10=Math.log10;
const tierOf=r=>T.find(t=>r-1<=t.m);
const TO={n:"Time's up!",e:"⬛",c:"#9aa0b5",fx:"frozen",mo:"frown",t:"No guess locked in."};
const tierFor=(g,a)=>g===0?TO:tierOf(Math.max(g/a,a/g));
const errFor=(g,a)=>g===0?9:Math.abs(Math.log10(g/a));
const ptsOf=e=>(10**e-1<=.01)?150:Math.round(100*Math.max(0,1-e)**1.5);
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
$("meta").textContent=`Reckoner #${NUM} · How close can you reckon?`;

/* ================= SAVED DATA (this device) ================= */
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const DAYKEY="reckoner-day-"+NUM;
if(location.hash==="#replay"){try{localStorage.removeItem(DAYKEY)}catch{};history.replaceState(null,"",location.pathname)}
let st=LS.get(DAYKEY,{i:0,g:[],ts:[]});if(!st.ts)st.ts=[];
let stats=LS.get("reckoner-stats",{played:0,streak:0,max:0,last:0,sum:0,best:0});
const hot=window.claude?.hot;
const save=()=>{LS.set(DAYKEY,st);hot?.snapshot?.(()=>({n:NUM,...st}))};

/* ================= REAL STATS (Supabase, optional) ================= */
const live=!!(DB.url&&DB.key);
const H={apikey:DB.key,Authorization:"Bearer "+DB.key,"Content-Type":"application/json"};
const withTimeout=(p,ms=2500)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
const send=(table,row)=>{if(live)fetch(`${DB.url}/rest/v1/${table}`,{method:"POST",headers:{...H,Prefer:"return=minimal"},body:JSON.stringify(row),keepalive:true}).catch(()=>{})};
async function count(path){const r=await fetch(`${DB.url}/rest/v1/${path}`,{method:"HEAD",headers:{...H,Prefer:"count=exact"}});return +((r.headers.get("content-range")||"/0").split("/")[1])||0}
async function realQ(i,e){if(!live)return null;try{const n=await count(`guesses?puzzle=eq.${NUM}&q=eq.${i}`);if(n<THRESH)return null;const w=await count(`guesses?puzzle=eq.${NUM}&q=eq.${i}&err=gt.${e}`);return{beat:Math.round(100*w/n),n}}catch{return null}}
async function realTotals(){if(!live)return null;try{const r=await fetch(`${DB.url}/rest/v1/results?select=total&puzzle=eq.${NUM}&limit=20000`,{headers:H});const a=(await r.json()).map(x=>x.total);return a.length>=THRESH?a:null}catch{return null}}

/* ================= MODEL OF TYPICAL GUESSES ================= */
let sd=20261221+NUM*7919;const rnd=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const nrm=()=>Math.sqrt(-2*Math.log(rnd()||1e-9))*Math.cos(2*Math.PI*rnd());
const N=2000;
const crowd=Q.map(x=>{const la=L10(x.a),b=(rnd()-.5)*.6,s=.3+rnd()*.3+(x.a>1e7?.35:0);return Array.from({length:N},()=>la+b+nrm()*s)});
const cTot=Array.from({length:N},(_,k)=>Q.reduce((s,x,i)=>s+ptsOf(Math.abs(crowd[i][k]-L10(x.a))),0));

/* ================= SOUND ================= */
let ac=null,bus=null,muted=LS.get("reckoner-muted",false);
const AC=()=>{if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();const lp=ac.createBiquadFilter();lp.type="lowpass";lp.frequency.value=2600;bus=ac.createGain();bus.gain.value=.55;bus.connect(lp);lp.connect(ac.destination)}catch{}}if(ac&&ac.state==="suspended")ac.resume();return ac};
function tone(f,d,o={}){const a=AC();if(!a||muted)return;const t=a.currentTime+(o.at||0),g=a.createGain(),s=a.createOscillator();s.type=o.type||"sine";s.frequency.setValueAtTime(f,t);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,t+d);
 const v=o.v??.12;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(g);g.connect(bus);s.start(t);s.stop(t+d+.02)}
function noise(d,o={}){const a=AC();if(!a||muted)return;const t=a.currentTime+(o.at||0),b=a.createBuffer(1,a.sampleRate*d,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=Math.random()*2-1;
 const s=a.createBufferSource();s.buffer=b;const fl=a.createBiquadFilter();fl.type="lowpass";fl.frequency.setValueAtTime(o.f||800,t);if(o.to)fl.frequency.exponentialRampToValueAtTime(o.to,t+d);
 const g=a.createGain(),v=o.v??.08;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);g.connect(bus);s.start(t)}
const bell=(f,d,at=0,v=.12)=>{tone(f,d,{at,v});tone(f*2,d*.6,{at,v:v*.25})};
const S={
 click:()=>tone(520,.07,{v:.06}),
 tick:s=>tone(s<=3?660:520,.08,{v:.05}),
 fill:d=>{const n=7;for(let k=0;k<n;k++)tone(260*2**(k/n*1.2),.12,{at:k*d/n,v:.05,to:300*2**(k/n*1.2)})},
 splash:()=>{noise(.45,{f:1400,to:250,v:.1});tone(140,.3,{to:70,v:.1})},
 thunk:()=>tone(150,.22,{to:70,v:.18}),
 deadon:()=>{[523,659,784,1047].forEach((f,i)=>bell(f,.7,i*.11,.11));bell(1319,1.1,.5,.08)},
 scorch:()=>{[587,740,880].forEach((f,i)=>bell(f,.6,i*.1,.1))},
 hot:()=>{bell(523,.5,0,.1);bell(784,.6,.12,.1)},
 warm:()=>{bell(440,.45,0,.09);bell(554,.5,.1,.09)},
 luke:()=>{bell(392,.4,0,.08);bell(392,.4,.18,.06)},
 cold:()=>{bell(440,.45,0,.08);bell(349,.6,.16,.08)},
 frozen:()=>{[392,349,311].forEach((f,i)=>tone(f,.45,{at:i*.22,type:"triangle",v:.07}))}
};
$("mute").textContent=muted?"Sound off":"Sound on";
$("mute").addEventListener("click",()=>{muted=!muted;$("mute").textContent=muted?"Sound off":"Sound on";LS.set("reckoner-muted",muted);S.click()});

/* ================= TUBE ================= */
$("ticks").innerHTML=Array.from({length:11},(_,k)=>`<i style="bottom:${k*10}%;width:${k%5?10:20}px"></i>`).join("");
const pos=(g,a)=>{const r=L10(g/a);return r>=0?62+38*r:Math.max(1.5,62*(1+r/1.5))};
const face=$("face");
function mood(m){face.classList.toggle("joy",m==="joy");const mo=$("mouth");mo.setAttribute("d",MOUTH[m]||MOUTH.idle);mo.classList.toggle("fill",/grin|joy|oh/.test(m))}
const look=h=>{$("pups").style.transform=`translate(0,${h>80?-6:h>40?-2:4}px)`};
const quake=n=>{if(RM)return;const m=$("main");m.classList.remove("q1","q2","q3");void m.offsetWidth;m.classList.add("q"+n);setTimeout(()=>m.classList.remove("q"+n),950)};
const tw=c=>{const e=$("tw");e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
function dots(){$("dots").innerHTML=Q.map((_,k)=>{const g=st.g[k];const c=g!=null?tierFor(g,Q[k].a).c:"";return`<i class="${k===st.i?"on":""}" style="${c?"background:"+c:""}"></i>`}).join("")}

function showQ(){
 const x=Q[st.i];dots();
 $("qn").textContent=`Question ${st.i+1} of ${Q.length}`;$("deep").hidden=!x.n;$("q").textContent=x.q;$("unit").textContent="Answer "+x.u;
 $("form").style.display="";$("hint").style.display="";$("reveal").classList.remove("show");
 $("guess").value="";$("go").disabled=true;$("hint").textContent="Shortcuts work: 300k, 2.5m, 1.2b";
 $("liq").style.height="0";$("liq").style.background="";$("mark").classList.remove("show");$("gl").classList.remove("on");
 $("over").classList.remove("on");$("under").classList.remove("on");
 $("stage").className="stage";$("big").classList.remove("on");$("cap").textContent="The dashed line will show the real answer";
 $("tw").className="tubewrap";mood("idle");look(0);
 if(matchMedia("(min-width:761px)").matches)$("guess").focus();
 if(!st.ts[st.i]){st.ts[st.i]=Date.now();save()}
 startTimer();
}
let tmr=null,lastSec=99;
function stopTimer(){clearInterval(tmr);tmr=null;$("trow").classList.remove("hurry")}
function startTimer(){stopTimer();$("trow").hidden=false;lastSec=99;
 const upd=()=>{const left=Math.max(0,TIME-(Date.now()-st.ts[st.i])/1000),sec=Math.ceil(left);
  $("tbar").style.transform=`scaleX(${left/TIME})`;$("tsec").textContent=sec+"s";
  if(sec<=5&&sec!==lastSec&&left>0){$("trow").classList.add("hurry");S.tick(sec);if(sec<=3)quake(1)}lastSec=sec;
  if(left<=0){stopTimer();const v=parse($("guess").value);play(v||0)}};
 upd();if(tmr===null&&$("trow").hidden===false)tmr=setInterval(upd,100)}
$("guess").addEventListener("input",()=>{const v=parse($("guess").value);$("go").disabled=!v;$("hint").textContent=v?"= "+fmt(v)+" "+Q[st.i].u.replace(/^in /,""):($("guess").value?"Enter a positive number":"Shortcuts work: 300k, 2.5m, 1.2b")});

const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const anim=(d,f)=>new Promise(r=>{if(RM||!d){f(1);return r()}const s=performance.now();const step=n=>{const t=Math.min(1,(n-s)/d);f(t);t<1?requestAnimationFrame(step):r()};requestAnimationFrame(step)});
const wait=ms=>new Promise(r=>setTimeout(r,RM?0:ms));

$("form").addEventListener("submit",e=>{e.preventDefault();const g=parse($("guess").value);if(g){AC();S.click();play(g)}});
async function play(g){
 if(st.g[st.i]!=null||st.i>=Q.length)return;stopTimer();$("trow").hidden=true;
 const qi=st.i,x=Q[qi],out=g===0;st.g[qi]=g;save();
 const e1=errFor(g,x.a);send("guesses",{puzzle:NUM,q:qi,err:+e1.toFixed(5)});
 const realP=withTimeout(realQ(qi,e1.toFixed(5)));
 $("form").style.display="none";$("hint").style.display="none";
 const target=out?0:pos(g,x.a),cap=Math.min(target,100);
 if(out){$("cap").textContent="Time's up!";mood("oh");S.frozen();tw("shiver");await wait(900)}else{
 $("cap").textContent="Reckoning…";mood("worried");
 const gl=$("gl");gl.classList.add("on");$("tw").classList.add("fill");
 S.fill(2.1);let lb=0;
 await anim(2100,t=>{const k=ease(t);const h=cap*k;$("liq").style.height=h+"%";gl.style.bottom=h+"%";gl.textContent=fmt(g*k);look(h);if(t-lb>.04&&Math.random()<.5){lb=t;fx("bubble",2)}});
 $("tw").classList.remove("fill");gl.textContent=fmt(g);
 if(target>100){gl.style.bottom="100%";mood("oh");tw("boing");S.splash();quake(2);fx("drip",Math.min(90,25+(target-100)*1.6));$("cap").textContent="Overflow!";await wait(800)}
 }
 await wait(250);
 $("cap").textContent="The moment of reckoning…";await wait(700);
 $("mark").classList.add("show");await wait(380);S.thunk();quake(1);
 await anim(700,t=>{$("ans").textContent="Answer "+fmt(x.a*ease(t))});
 $("ans").textContent="Answer "+fmt(x.a);
 await wait(250);
 const tr=tierFor(g,x.a),p=out?0:ptsOf(e1);
 $("liq").style.background=tr.c;$("stage").classList.add("fx-"+tr.fx);mood(tr.mo);
 if(g>x.a*1.01)$("over").classList.add("on");else if(g<x.a*.99)$("under").classList.add("on");
 $("cap").textContent=tr.n;
 if(!out){S[tr.fx]();tierFx(tr.fx)}
 const off=g>=x.a?(g/x.a-1):(1-g/x.a);
 $("tier").textContent=tr.n;$("tier").style.color=tr.c;
 $("pts").textContent=`+${p} points · ${tr.t}`;
 $("facts").innerHTML=[["Your guess",out?"None":big(g)],["Real answer",big(x.a)],["Off by",out?"—":off<.001?"0%":(off>=10?fmt(Math.round(g/x.a))+"x":(off*100<10?(off*100).toFixed(1):Math.round(off*100))+"%")+" "+(g>x.a?"high":"low")]].map(([a,b])=>`<div><small>${a}</small><b>${esc(b)}</b></div>`).join("");
 $("src").href=x.src;
 const ce=crowd[qi].map(v=>Math.abs(v-L10(x.a)));const mb=Math.round(100*ce.filter(v=>v>e1).length/N);
 const med=10**[...crowd[qi]].sort((a,b)=>a-b)[N>>1];
 $("crowd").innerHTML=`Closer than <b>${mb}%</b> of typical guesses. A typical guess was <b>${esc(fmt(Number(med.toPrecision(2))))}</b>.`;
 $("next").textContent=qi<Q.length-1?"Next question":"See my results";
 $("reveal").classList.add("show");dots();
 $("next").focus({preventScroll:true});
 const r=await realP;if(r)$("crowd").innerHTML=`Closer than <b>${r.beat}%</b> of <b>${r.n.toLocaleString()}</b> players today.`;
}
$("next").addEventListener("click",()=>{S.click();st.i++;save();st.i>=Q.length?results(true):showQ()});

/* ================= RESULTS ================= */
const rowsOf=()=>Q.map((x,i)=>{const g=st.g[i],out=g===0,tr=tierFor(g,x.a);return{x,g,tr,out,p:out?0:ptsOf(errFor(g,x.a)),dir:out?"⏱️":g>x.a*1.01?"⬆️":g<x.a*.99?"⬇️":"🎯"}});
async function results(fresh){
 stopTimer();$("game").style.display="none";$("results").classList.add("show");dots();
 const rows=rowsOf(),tot=rows.reduce((s,r)=>s+r.p,0);
 if(fresh&&!st.done){st.done=1;save();send("results",{puzzle:NUM,total:tot});
  stats.played++;stats.streak=stats.last===NUM-1?stats.streak+1:1;stats.max=Math.max(stats.max,stats.streak);stats.last=NUM;stats.sum+=tot;stats.best=Math.max(stats.best,tot);LS.set("reckoner-stats",stats)}
 const real=await withTimeout(realTotals());
 const pool=real||cTot,beat=Math.round(100*pool.filter(v=>v<tot).length/pool.length);
 const max=Math.max(650,Math.ceil((tot+1)/50)*50),bins=Array(max/50).fill(0);pool.forEach(v=>bins[Math.min(bins.length-1,Math.floor(v/50))]++);
 const mx=Math.max(...bins),mb=Math.min(bins.length-1,Math.floor(tot/50));
 $("hist").innerHTML=bins.map((c,k)=>`<div class="${k===mb?"me":""}" style="height:${Math.max(1,c/mx*100)}%;animation-delay:${k*40}ms" title="${k*50} to ${k*50+49} pts"></div>`).join("");
 $("axmax").textContent=max+" pts";$("axlbl").textContent=real?`Today's ${real.length.toLocaleString()} players by score`:"Typical scores";
 $("list").innerHTML=rows.map(r=>`<div class="it"><i style="background:${r.tr.c}"></i><div>${esc(r.x.s)}<small>You ${r.out?"no guess":esc(big(r.g))} · Answer ${esc(big(r.x.a))} · ${r.tr.n} · <a href="${r.x.src}" target="_blank" rel="noopener">source</a></small></div><b>${r.p}</b></div>`).join("");
 const line=real?`Beat ${beat}% of players`:`Better than ${beat}% of typical scores`;
 $("share").textContent=`Reckoner #${NUM} · I reckoned ${tot} pts\n${rows.map(r=>r.tr.e).join("")}\n${rows.map(r=>r.dir).join("")}\n${line}\n${SITE}`;
 $("stats").innerHTML=[["Played",stats.played],["Streak",stats.streak],["Best streak",stats.max],["Average",stats.played?Math.round(stats.sum/stats.played):0]].map(([a,b])=>`<div><b>${b}</b><small>${a}</small></div>`).join("");
 tick();
 if(!fresh){$("total").textContent=tot+" pts";$("beat").textContent=real?`You beat ${beat}% of players today`:`Better than ${beat}% of typical scores`;return}
 $("beat").textContent="";
 await anim(1300,t=>{$("total").textContent=Math.round(tot*ease(t))+" pts"});
 $("total").textContent=tot+" pts";$("beat").textContent=real?`You beat ${beat}% of players today`:`Better than ${beat}% of typical scores`;
 if(beat>=70){S.deadon();quake(3);fx("confetti",200)}else if(beat>=40){S.warm();quake(1);fx("confetti",60)}else{S.luke();quake(1)}
}
let tickT;
function tick(){clearTimeout(tickT);const p=etParts();let s=86400-(p.hour*3600+p.minute*60+p.second);if(s>=86400)s=0;
 $("next-in").textContent=s<=1?"New puzzle is ready. Refresh!":`${String(s/3600|0).padStart(2,"0")}:${String(s/60%60|0).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;tickT=setTimeout(tick,1000)}
$("copy").addEventListener("click",async()=>{S.click();try{await navigator.clipboard.writeText($("share").textContent);$("copied").textContent="Copied. Paste it anywhere."}catch{$("copied").textContent="Copy was blocked here. Select the card text and copy it."}});

/* ================= EFFECTS ================= */
function tierFx(f){
 if(f==="deadon"){$("flash").classList.remove("on");void $("flash").offsetWidth;$("flash").classList.add("on");$("big").classList.remove("on");void $("big").offsetWidth;$("big").classList.add("on");fx("confetti",240);fx("spark",80);fx("star",40);quake(3);tw("boing")}
 else if(f==="scorch"){fx("spark",90);fx("steam",30);quake(2);tw("boing")}
 else if(f==="hot"){fx("steam",40);fx("spark",30);quake(2)}
 else if(f==="warm"){fx("bubble",45);fx("steam",12);quake(1);tw("boing")}
 else if(f==="luke"){fx("bubble",24)}
 else if(f==="cold"){fx("snow",60);tw("shiver")}
 else{fx("snow",170);tw("shiver");quake(1)}
}
const cv=$("fx"),cx=cv.getContext("2d");let P=[],run=false;const rr=Math.random;
const size=()=>{const d=devicePixelRatio||1;cv.width=innerWidth*d;cv.height=innerHeight*d;cx.setTransform(d,0,0,d,0,0)};size();addEventListener("resize",size);
function fx(type,n){
 if(RM)return;const r=$("tw").getBoundingClientRect(),s=($("stage").offsetParent?$("stage"):$("results")).getBoundingClientRect();
 const lvl=r.bottom-r.height*parseFloat($("liq").style.height||0)/100;
 const col=getComputedStyle($("liq")).backgroundColor;
 const C=["#ffd400","#ff3d8b","#2d5bff","#ff9a1f","#ffffff","#15121f","#7cc8ff"];
 for(let k=0;k<n;k++){const p={type,life:0,rot:rr()*6,vr:(rr()-.5)*.3};
  if(type==="snow")Object.assign(p,{x:s.left+rr()*s.width,y:s.top-rr()*s.height*.6,vx:(rr()-.5)*.6,vy:.6+rr()*1.3,r:2+rr()*4,max:400,c:"#ffffff",stroke:1});
  if(type==="bubble")Object.assign(p,{x:r.left+16+rr()*(r.width-32),y:r.bottom-12-rr()*20,vx:0,vy:-(.6+rr()*1.4),r:2+rr()*6,max:200,c:"#15121f",top:lvl});
  if(type==="steam")Object.assign(p,{x:r.left+r.width/2+(rr()-.5)*r.width*.7,y:Math.min(lvl,r.bottom-10),vx:(rr()-.5)*.5,vy:-(.6+rr()*1),r:7+rr()*9,max:120+rr()*60,c:"rgba(255,255,255,",delay:rr()*60});
  if(type==="spark"){const a=-Math.PI/2+(rr()-.5)*2.6,v=4+rr()*8;Object.assign(p,{x:r.left+r.width/2,y:lvl,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:2+rr()*3,max:60+rr()*40,c:C[rr()*4|0],g:.2})}
  if(type==="star"){const a=rr()*Math.PI*2,v=3+rr()*6;Object.assign(p,{x:r.left+r.width/2,y:r.top+r.height*.35,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,r:7+rr()*7,max:90,c:C[rr()*2|0],g:.08})}
  if(type==="confetti"){const a=-Math.PI/2+(rr()-.5)*2.4,v=7+rr()*12;Object.assign(p,{x:s.left+s.width/2,y:s.top+s.height*.5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,w:7+rr()*7,h:5+rr()*7,max:240,c:C[rr()*C.length|0],g:.22,drag:.985})}
  if(type==="drip"){const side=rr()<.5?-1:1;Object.assign(p,{x:r.left+r.width/2+side*(r.width/2+6),y:r.top,vx:side*(.6+rr()*2),vy:-(rr()*3),r:3+rr()*5,max:150,c:col,g:.25,delay:rr()*50,stroke:1})}
  P.push(p)}
 if(!run){run=true;requestAnimationFrame(loop)}
}
function starPath(r){cx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;cx.lineTo(Math.cos(a)*q,Math.sin(a)*q)}cx.closePath()}
function loop(){
 cx.clearRect(0,0,innerWidth,innerHeight);
 P=P.filter(p=>p.life<p.max+(p.delay||0));
 for(const p of P){p.life++;if(p.delay&&p.life<p.delay)continue;
  if(p.g)p.vy+=p.g;if(p.drag){p.vx*=p.drag;p.vy*=p.drag}
  p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;
  const k=(p.life-(p.delay||0))/p.max,a=Math.max(0,1-k);
  if(p.type==="bubble"&&p.y<p.top)p.life=p.max+99;
  if(p.type==="snow")p.vx+=Math.sin(p.life/20)*.03;
  cx.save();cx.globalAlpha=p.type==="snow"?Math.min(1,a*2):a;cx.lineWidth=2;cx.strokeStyle="#15121f";
  if(p.type==="confetti"){cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.life/8)))}
  else if(p.type==="star"){cx.translate(p.x,p.y);cx.rotate(p.rot);cx.fillStyle=p.c;starPath(p.r);cx.fill();cx.stroke()}
  else if(p.type==="bubble"){cx.beginPath();cx.arc(p.x,p.y,p.r,0,7);cx.stroke()}
  else if(p.type==="steam"){cx.fillStyle=p.c+(.55*a)+")";cx.beginPath();cx.arc(p.x,p.y,p.r*(1+k*2),0,7);cx.fill()}
  else{cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.r,0,7);cx.fill();if(p.stroke)cx.stroke()}
  cx.restore()}
 P.length?requestAnimationFrame(loop):(run=false,cx.clearRect(0,0,innerWidth,innerHeight));
}

/* ================= START ================= */
const start=d=>{if(d&&d.n===NUM&&Array.isArray(d.g))st={i:d.i|0,g:d.g,ts:d.ts||[],done:d.done};
 if(st.g[st.i]!=null&&st.i<Q.length)st.i++;
 st.i>=Q.length?results(!st.done):showQ()};
hot?.ready?hot.ready(start):start(hot?.data);
}
