/* Главная: маленькое превью при наведении на точку радара */
function blipTip(g){
  const r=$("#radar");if(!r||scanning)return;
  const j=jobs.find(x=>x.key===g.dataset.peek);if(!j||j.key===peek){hideTip();return;}
  let t=r.querySelector(".btip");
  if(!t){t=document.createElement("div");t.className="btip";t.setAttribute("aria-hidden","true");r.appendChild(t);}
  const where=j.countries.slice(0,2).join(", ")||(j.t&&j.t.remote?"Удалёнка":"");
  t.innerHTML=`<div class="cov">${cover(j)}</div><div><b>${esc(j.role)}</b><span>${esc(j.c)}${where?" · "+esc(where):""}</span><span class="bm">${meter(j.m)}${esc(mlab(j.m))}</span></div>`;
  const rr=r.getBoundingClientRect(),gr=g.getBoundingClientRect();
  const cx=gr.left+gr.width/2-rr.left,cy=gr.top+gr.height/2-rr.top,w=t.offsetWidth,h=t.offsetHeight;
  const below=cy-h-18<0;
  t.style.left=Math.max(w/2+4,Math.min(rr.width-w/2-4,cx))+"px";t.style.top=(below?cy+18:cy-h-18)+"px";
  t.classList.toggle("below",below);
  requestAnimationFrame(()=>t.classList.add("in"));
}
function hideTip(){const t=$("#radar .btip");if(t)t.classList.remove("in");}
const tipBlip=e=>e.target&&e.target.closest?e.target.closest("#radar .blip[data-peek]"):null;
document.addEventListener("pointerover",e=>{if(e.pointerType==="touch")return;const g=tipBlip(e);if(g)blipTip(g);});
document.addEventListener("pointerout",e=>{if(e.pointerType==="touch")return;const g=tipBlip(e);if(g&&!(e.relatedTarget&&g.contains(e.relatedTarget)))hideTip();});
document.addEventListener("focusin",e=>{const g=tipBlip(e);if(g&&g.matches(":focus-visible"))blipTip(g);});
document.addEventListener("focusout",e=>{if(tipBlip(e))hideTip();});
document.addEventListener("wheel",e=>{
  if(!document.body.classList.contains("rt")||sheet||e.ctrlKey)return;
  const t=e.target;if(!t||!t.closest||t.closest(".rright,#layer,#onb"))return;
  const r=$(".rright");if(r&&getComputedStyle(r).overflowY==="auto"){r.scrollTop+=e.deltaY;e.preventDefault();}
},{passive:false});
