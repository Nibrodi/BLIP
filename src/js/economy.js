/* Экономика: опыт, уровни, монетки, ачивки, тост */
/* ---------- game economy ---------- */
function stats(a=acc){
  const m=marksBy[a],p=profs[a];let dead=0,decided=0;const ap=[],iv=[],of=[];
  for(const k in m){const x=m[k],s=x.status;if(x.dead)dead++;if(x.fav||x.hidden)decided++;
    if(APPLIED.includes(s))ap.push(x.appAt||x.t||0);if(s==="Собеседование"||s==="Оффер")iv.push(x.intAt||x.t||0);if(s==="Оффер")of.push(x.offAt||x.t||0);}
  /* rewards have ceilings (mirrored on the server): 10 applications and 3 interviews a day, one offer a week */
  const perDay=(ts,cap)=>{const d={};ts.forEach(t=>{const k=new Date(t).toDateString();d[k]=(d[k]||0)+1;});return Object.values(d).reduce((s,n)=>s+Math.min(n,cap),0);};
  const perWeek=ts=>{let n=0,last=-Infinity;ts.sort((x,y)=>x-y).forEach(t=>{if(t-last>=7*864e5){n++;last=t;}});return n;};
  const applied=perDay(ap,ECO_CAP.applied),interviews=perDay(iv,ECO_CAP.interviews),offers=perWeek(of);
  const friends=(p.invites||[]).filter(x=>x.joined).length;
  const extraCaught=(a==="personal"?jobs:jobs.filter(j=>(p.found||[]).includes(j.key))).filter(j=>{const w=waveOf(j,a);return w>=1&&w<9;}).length;
  return {applied,interviews,offers,friends,dead,decided,extraCaught,resume:!!(p.resume||(p.radars||[]).some(r=>r&&r.resume)),countries:Math.max((p.countries||[]).length,...(p.radars||[]).map(r=>(r&&r.countries||[]).length))};
}
const ECO_CAP={applied:10,interviews:3};
/* coins given by hand, on top of what was earned (Катерина asked for 1000, 2026-12-08) */
const GIFT={personal:1000,test:1000};
function economy(a=acc){
  const s=stats(a),p=profs[a];
  const unlocked=ACH.filter(x=>x[5](s));
  const xp=s.applied*10+s.interviews*30+s.offers*100+s.friends*50+Math.min(s.dead,20)*3+unlocked.reduce((t,x)=>t+x[4],0);
  let li=0;LEVELS.forEach((l,i)=>{if(xp>=l[0])li=i;});
  const next=LEVELS[li+1];
  return {s,unlocked,xp,coins:Math.max(0,xp+(GIFT[a]||0)+(p.giftCoins||0)-(p.spent||0)),level:LEVELS[li][1],li,from:LEVELS[li][0],to:next?next[0]:null};
}
function checkAch(){
  const p=P(),e=economy(),ids=e.unlocked.map(x=>x[0]);
  if(p.seenAch==null){p.seenAch=ids;saveProf();return;}
  const fresh=e.unlocked.filter(x=>!p.seenAch.includes(x[0]));
  if(fresh.length){p.seenAch=ids;saveProf();const x=fresh[fresh.length-1];toast(`Ачивка «${x[2]}», +${x[4]}`,true);}
}
function spend(n){const e=economy();if(e.coins<n){toast(`Нужно ${n} монет, у тебя ${e.coins}`,true,{label:"Как заработать",fn:()=>{ptab="progress";openSheet("profile");}});return false;}P().spent=(P().spent||0)+n;saveProf();render();return true;}
function refund(n){P().spent=Math.max(0,(P().spent||0)-n);saveProf();render();}
let toastT;
let toastAct=null;
function toast(t,coin,act){const el=$("#toast");toastAct=act||null;el.innerHTML=(coin?'<i class="coin"></i>':"")+"<span></span>"+(act?`<button class="tact" data-toastact>${esc(act.label)}</button>`:"");el.querySelector("span").textContent=t;el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop");clearTimeout(toastT);toastT=setTimeout(()=>{el.innerHTML="";toastAct=null;},act?7000:3800);}

