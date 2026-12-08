/* Отрисовка экрана целиком: render(), смена аккаунта, отметки вакансий */
/* ---------- render ---------- */
/* a filter changed: keep the page height for a moment, fade the cards in, scroll softly to the top of the feed if it is above the screen */
function fRender(){
  const m=$("#main");if(tab!=="found"||!m){render();return;}
  m.style.minHeight=m.offsetHeight+"px";render();
  const f=$("#main .fmain"),sd=$("#main .fside");if(f){f.classList.add("fx");setTimeout(()=>f.classList.remove("fx"),700);}if(sd)sd.classList.add("fxp");
  const bar=$("#main .bar"),off=(bar?bar.getBoundingClientRect().bottom:0)+12,r=f?f.getBoundingClientRect():null;
  if(r&&r.top<off-4)scrollTo({top:Math.max(0,scrollY+r.top-off),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  clearTimeout(fRender.t);fRender.t=setTimeout(()=>{m.style.minHeight="";},650);
}
function render(){
  const p=P(),e=economy();
  {document.body.classList.toggle("rseek",scanning||radars(p).some(r=>radarSearching(r,p)));}
  $("#coinsN").textContent=e.coins;
  $("#meAv").innerHTML=faceSVG(faceSeed(p),32);$("#meAv").className="av fc";
  $("#meName").textContent=acc==="test"?"Тестовый":"Личный";
  $("#foundN").textContent=myJobs().filter(visible).length;
  $("#foundN").classList.toggle("hot",myJobs().some(j=>visible(j)&&j.add===today()));
  document.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===tab));
  $(".tabs").dataset.t=tab;document.body.classList.toggle("rt",tab==="radar");const prevTab=shownTab,moved=shownTab&&shownTab!==tab;shownTab=tab;
  const ae=document.activeElement,fid=ae&&ae.id&&$("#main").contains(ae)?ae.id:null,pos=fid&&ae.selectionStart;
  const keepS=moved?[]:[".rright",".hscroll",".fside",".rtabs"].map(q=>{const el=$("#main "+q);return el?[q,el.scrollTop,el.scrollLeft]:null;}).filter(Boolean);
  if(moved&&tab==="found")deckIn=true;
  $("#main").innerHTML=tab==="radar"?renderRadar():tab==="magic"?renderMagic():renderFound();
  deckIn=false;
  keepS.forEach(([q,t,l])=>{const el=$("#main "+q);if(el){el.scrollTop=t;el.scrollLeft=l;}});
  if(moved){const m=$("#main");m.classList.remove("in-l","in-r");void m.offsetWidth;const TO={radar:0,found:1,magic:2};m.classList.add((TO[tab]||0)>(TO[prevTab]||0)?"in-r":"in-l");}
  if(fid){const n=document.getElementById(fid);if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(x){}}}
  floatCookie();
  if(sheet&&sheet!=="resume"&&sheet!=="countries")renderSheet();
  checkAch();
}

function switchAcc(a){if(a===acc)return;acc=a;saveUI();closeSheet();qResults=null;busy="";onbStep=0;onbRadar=false;{const p=P();if(p.onboarded&&p.onbPend&&radars(p).some(r=>r.id===p.onbPend)){if(p.ar!==p.onbPend)useRadar(p.onbPend);onbRadar=true;}}render();renderOnb();toast(a==="test"?"Тестовый аккаунт":"Личный аккаунт");}

async function saveMark(k,patch){
  const a=acc,m=marksBy[a],now=Date.now(),was=m[k]||{},s=patch.status,ts={};
  if(s&&APPLIED.includes(s)&&!was.appAt)ts.appAt=now;
  if((s==="Собеседование"||s==="Оффер")&&!was.intAt)ts.intAt=now;
  if(s==="Оффер"&&!was.offAt)ts.offAt=now;
  m[k]={...was,...patch,...ts,t:now};render();
  const col=a==="personal"?"marks":"marks_test";
  if(db){try{await db.collection(col).doc(k).set(m[k]);const el=$("#saved");if(el)el.textContent="Сохранено";}catch(e){const el=$("#saved");if(el)el.textContent="Не сохранилось";}}
  else{try{localStorage.setItem(a==="personal"?"jr-marks":"jr-marks-test",JSON.stringify(m));}catch(e){}}
}

