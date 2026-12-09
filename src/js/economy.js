/* Экономика: опыт, уровни, монетки, ачивки, тост */
/* ---------- game economy ---------- */
function stats(a=acc){
  const m=marksBy[a],p=profs[a];let applied=0,interviews=0,offers=0,dead=0,decided=0;
  for(const k in m){const s=m[k].status;if(m[k].dead)dead++;if(m[k].fav||m[k].hidden)decided++;if(APPLIED.includes(s))applied++;if(s==="Собеседование"||s==="Оффер")interviews++;if(s==="Оффер")offers++;}
  const friends=(p.invites||[]).filter(x=>x.joined).length;
  const extraCaught=(a==="personal"?jobs:jobs.filter(j=>(p.found||[]).includes(j.key))).filter(j=>{const w=waveOf(j,a);return w>=1&&w<9;}).length;
  return {applied,interviews,offers,friends,dead,decided,extraCaught,resume:!!(p.resume||(p.radars||[]).some(r=>r&&r.resume)),countries:Math.max((p.countries||[]).length,...(p.radars||[]).map(r=>(r&&r.countries||[]).length))};
}
/* coins given by hand, on top of what was earned (Катерина asked for 1000, 2026-12-08) */
const GIFT={personal:1000,test:1000};
function economy(a=acc){
  const s=stats(a),p=profs[a];
  const unlocked=ACH.filter(x=>x[5](s));
  const xp=s.applied*10+s.interviews*30+s.offers*100+s.friends*50+Math.min(s.dead,20)*3+unlocked.reduce((t,x)=>t+x[4],0);
  let li=0;LEVELS.forEach((l,i)=>{if(xp>=l[0])li=i;});
  const next=LEVELS[li+1];
  return {s,unlocked,xp,coins:Math.max(0,xp+(GIFT[a]||0)-(p.spent||0)),level:LEVELS[li][1],li,from:LEVELS[li][0],to:next?next[0]:null};
}
function checkAch(){
  const p=P(),e=economy(),ids=e.unlocked.map(x=>x[0]);
  if(p.seenAch==null){p.seenAch=ids;saveProf();return;}
  const fresh=e.unlocked.filter(x=>!p.seenAch.includes(x[0]));
  if(fresh.length){p.seenAch=ids;saveProf();const x=fresh[fresh.length-1];toast(`Ачивка «${x[2]}», +${x[4]}`,true);}
}
function spend(n){const e=economy();if(e.coins<n){toast(`Нужно ${n} монет, у тебя ${e.coins}. Откликайся, и монетки придут`);return false;}P().spent=(P().spent||0)+n;saveProf();render();return true;}
function refund(n){P().spent=Math.max(0,(P().spent||0)-n);saveProf();render();}
let toastT;
function toast(t,coin){const el=$("#toast");el.innerHTML=(coin?'<i class="coin"></i>':"")+"<span></span>";el.lastChild.textContent=t;el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop");clearTimeout(toastT);toastT=setTimeout(()=>{el.innerHTML="";},3800);}

