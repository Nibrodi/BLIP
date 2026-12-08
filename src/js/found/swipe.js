/* Найдено: скрытие с причиной, свайпы, чему научился радар */
/* ---------- hide, swipe, learn ---------- */
const REASONS=["Не та страна","Мало денег","Не та роль","Не тот домен","Нужен язык","Просто не моё"];
let lastSwipe=null,reasonT=null,deckIn=false;
function learned(){
  const m=marks(),by={};
  for(const k in m){if(!m[k].hidden)continue;const r=m[k].hideReason||"Без причины";const j=jobs.find(x=>x.key===k);(by[r]=by[r]||{n:0,ex:new Set()}).n++;if(j){if(r==="Не та страна")(j.countries[0]&&by[r].ex.add(j.countries[0]));else if(r==="Не тот домен")by[r].ex.add(j.dom.split(/[:,(]/)[0].trim());else by[r].ex.add(j.c);}}
  return Object.entries(by).sort((a,b)=>b[1].n-a[1].n).map(([r,o])=>[r,o.n,[...o.ex].filter(Boolean).slice(0,3)]);
}
function learnedText(){return learned().map(([r,n,ex])=>`${r.toLowerCase()} ×${n}${ex.length?" ("+ex.join(", ")+")":""}`).join("; ");}
function learnedHTML(){const L=learned();if(!L.length)return "";return `<div class="learn"><b>Радар запомнил</b>${L.slice(0,4).map(([r,n,ex])=>`<div class="lrow"><span>${esc(r)}${ex.length?` <i>${esc(ex.join(", "))}</i>`:""}</span><b>×${n}</b></div>`).join("")}<span class="small muted">Радар учтёт это в следующих поисках</span></div>`;}
async function hideJob(key,reason){
  const prev={...(marks()[key]||{})};lastSwipe={key,prev};
  await saveMark(key,{status:"Не подходит",hidden:true,hideReason:reason||"",fav:false,hidAt:Date.now()});
  writeSheet(key,{M:"Не подходит",P:reason||"Скрыта в приложении"});
  showReasonBar(key,reason);
}
async function setReason(key,reason){await saveMark(key,{hideReason:reason});writeSheet(key,{P:reason});const b=$("#rbar");if(b){b.innerHTML=`<span>Запомнили: ${esc(reason.toLowerCase())}</span><button class="lnk" data-undo>Вернуть</button>`;clearTimeout(reasonT);reasonT=setTimeout(()=>b.remove(),2500);}}
async function unhide(key){await saveMark(key,{status:"Новая",hidden:false,hideReason:""});writeSheet(key,{M:"Новая",P:null});toast("Вернули в ленту");}
async function undoSwipe(){
  if(!lastSwipe)return;const {key,prev}=lastSwipe;lastSwipe=null;const rb=$("#rbar");if(rb)rb.remove();
  const wasHidden=!!(marks()[key]||{}).hidden;
  await saveMark(key,{status:prev.status||"Новая",hidden:!!prev.hidden,hideReason:prev.hideReason||"",fav:!!prev.fav});
  if(wasHidden&&!prev.hidden)writeSheet(key,{M:prev.status||"Новая",P:null});
}
function showReasonBar(key,reason){
  let b=$("#rbar");if(b)b.remove();
  b=document.createElement("div");b.id="rbar";b.className="rbar";b.setAttribute("role","status");
  b.innerHTML=reason?`<span>Скрыли: ${esc(reason.toLowerCase())}</span><button class="lnk" data-undo>Вернуть</button>`:`<div class="rtop"><b>Почему не подошла?</b><button class="lnk" data-undo>Вернуть</button></div><div class="chips">${REASONS.map(r=>`<button class="chip" data-reason="${esc(r)}" data-key="${key}">${esc(r)}</button>`).join("")}</div>`;
  document.body.appendChild(b);clearTimeout(reasonT);reasonT=setTimeout(()=>{const x=$("#rbar");if(x)x.remove();},reason?3000:7000);
}
function rowHTML(j){
  const s=effStatus(j),where=j.countries.slice(0,2).join(", ")||(j.t.remote?"Удалёнка":"");
  return `<div class="lrowj ${isArchived(j)?"closed":""}" data-open="${j.key}" role="button" tabindex="0"><div class="cov">${cover(j)}</div>
  <div class="lmain"><div class="role">${esc(j.role)}</div><div class="co">${cw(j.c,where)}${j.hasSal?`<b class="lsal">${esc(salTxt(j))}</b>`:""}</div>
  <div class="ltags">${j.m?`<span>${meter(j.m)}${esc(mlab(j.m))}</span>`:""}${waveOf(j)>=1&&waveOf(j)<9?`<span class="w">${esc(waveName(waveOf(j)))}</span>`:""}${s!=="Новая"?`<span class="s">${esc(STL(s))}</span>`:""}</div></div>
  <div class="lact"><button class="ib ${isFav(j)?"on":""}" data-fav="${j.key}" aria-label="В избранное" aria-pressed="${isFav(j)}">${li("heart",18)}</button>${isHidden(j)?`<button class="ib" data-unhide="${j.key}" aria-label="Вернуть">${li("undo",18)}</button>`:`<button class="ib" data-hide="${j.key}" aria-label="Скрыть">${li("x",18)}</button>`}</div></div>`;
}
function deckHTML(list){
  const deck=list.filter(j=>!isFav(j)&&effStatus(j)==="Новая"&&!isClosed(j));
  if(!deck.length)return `<div class="empty">${ico("broom",72)}<strong>Лента разобрана!</strong>В избранном ${myJobs().filter(isFav).length}. Новые придут со следующим поиском.<div style="margin-top:18px" class="row" ><button class="btn" data-v="fav">Открыть избранное</button>${lastSwipe?`<button class="btn ghost" data-undo>Вернуть последнюю</button>`:""}</div>${learned().length?`<div style="max-width:420px;margin:24px auto 0;text-align:left">${learnedHTML()}</div>`:""}</div>`;
  const top=deck[0];
  return `<div class="swipe"><div class="deck${deckIn&&!reducedMo()?" in":""}" id="deck">${deck.slice(0,3).reverse().map((j,i,arr)=>{const isTop=j===top,depth=arr.length-1-i;return `<article class="dcard ${isTop?"top":""}" data-key="${j.key}" style="--d:${depth}" ${isTop?'tabindex="0" aria-label="'+esc(j.role+", "+j.c)+'"':'aria-hidden="true"'}>
    <div class="cov">${cover(j)}<div class="badge">${j.m?`<span class="pill">${meter(j.m)}${esc(mlab(j.m))}</span>`:""}${waveOf(j)>=1&&waveOf(j)<9?`<span class="pill wave">${esc(waveName(waveOf(j)))}</span>`:""}</div><span class="stamp yes">Хочу</span><span class="stamp no">Не моё</span></div>
    <div class="dinfo"><h3>${esc(j.role)}</h3><div class="muted">${cw(j.c,j.countries.slice(0,2).join(", "))}${j.hasSal?`<b class="lsal">${esc(salTxt(j))}</b>`:""}</div><p>${esc(j.why)}</p></div></article>`;}).join("")}</div>
  <div class="dbtns"><button class="db undo" data-undo aria-label="Вернуть последнюю" ${lastSwipe?"":"disabled"}>${li("undo",20)}</button><button class="db no" data-swipe="left" aria-label="Не моё">${li("x",26)}</button><button class="db info" data-open="${top.key}" aria-label="Подробнее">${li("info",20)}</button><button class="db yes" data-swipe="right" aria-label="В избранное">${li("heartf",26)}</button></div>
  <div class="swhint"><span class="swk"><kbd>←</kbd>не моё</span><span class="swc"><b>${deck.length}</b>в колоде</span><span class="swk">хочу<kbd>→</kbd></span></div></div>`;
}
function commitSwipe(dir){
  const c=$(".dcard.top:not(.gone)");if(!c)return;c.classList.add("gone");const key=c.dataset.key;try{navigator.vibrate&&navigator.vibrate(10);}catch(e){}
  c.style.transition="transform .28s ease, opacity .28s";c.style.transform=`translateX(${dir==="right"?140:-140}%) rotate(${dir==="right"?18:-18}deg)`;c.style.opacity="0";
  setTimeout(()=>{if(dir==="right"){lastSwipe={key,prev:{...(marks()[key]||{})}};saveMark(key,{fav:true});toast("В избранном");}else hideJob(key,"");},230);
}
let drag=null;
document.addEventListener("pointerdown",e=>{const c=e.target.closest(".dcard.top");if(!c||e.button>0)return;drag={c,x:e.clientX,y:e.clientY,dx:0,id:e.pointerId};c.setPointerCapture(e.pointerId);c.style.transition="none";});
document.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;drag.dx=e.clientX-drag.x;const r=drag.dx/18;drag.c.style.transform=`translateX(${drag.dx}px) rotate(${r}deg)`;drag.c.style.setProperty("--yes",Math.max(0,Math.min(1,drag.dx/110)));drag.c.style.setProperty("--no",Math.max(0,Math.min(1,-drag.dx/110)));});
document.addEventListener("pointerup",e=>{if(!drag||e.pointerId!==drag.id)return;const {c,dx}=drag;drag=null;
  if(Math.abs(dx)>100){commitSwipe(dx>0?"right":"left");return;}
  c.style.transition="transform .2s";c.style.transform="";c.style.setProperty("--yes",0);c.style.setProperty("--no",0);
  if(Math.abs(dx)<6){openKey=c.dataset.key;openSheet("job");}});
document.addEventListener("pointercancel",()=>{if(drag){drag.c.style.transform="";drag=null;}});
