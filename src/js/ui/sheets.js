/* Шторки: обёртка, открыть/закрыть, какая шторка рисуется */
/* ---------- sheets ---------- */
function sheetWrap(inner,cls=""){return `<div class="scrim" data-close></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><button class="sx" data-close aria-label="Закрыть">${li("x",20)}</button>${inner}</div>`;}
function renderSheet(){
  const L=$("#layer"),old=L.querySelector(".sheet"),top=old?old.scrollTop:0,sk=sheet+"|"+(openKey||""),k=sk+"|"+ptab+"|"+rtab,same=L.dataset.k===k,sameSheet=L.dataset.s===sk;
  /* a background redraw (sync, timers, billing) must not wipe what the person is typing: keep unsaved field values, focus and caret */
  const ae=document.activeElement,typed=sameSheet?[...L.querySelectorAll("input[id],textarea[id]")].filter(x=>x.type!=="file"&&x.type!=="checkbox"&&x.type!=="radio"&&x.value!==x.defaultValue).map(x=>[x.id,x.value,x.defaultValue]):[];
  const fid=sameSheet&&ae&&ae.id&&L.contains(ae)?ae.id:null,sel=fid&&typeof ae.selectionStart==="number"?[ae.selectionStart,ae.selectionEnd]:null;
  L.innerHTML=sheet==="tshare"?renderTShare():sheet==="pickcv"?renderPickCv():sheet==="cookie"?renderCookieSheet():sheet==="newradar"?renderNewRadar():sheet==="rmradar"?renderRmRadar():sheet==="job"?renderJob():sheet==="countries"?renderCountries():sheet==="roles"?renderRolesSheet():sheet==="geo"?renderGeo():sheet==="formats"?renderFormats():sheet==="resume"?renderResume():sheet==="profile"?renderProfile():sheet==="filters"?renderFilters():sheet==="schedule"?renderSchedule():"";
  L.dataset.k=k;L.dataset.s=sk;const ns=L.querySelector(".sheet");if(ns&&same)ns.scrollTop=top;
  if(!sameSheet){const sc=L.querySelector(".scrim");if(ns)ns.classList.add("in");if(sc)sc.classList.add("in");}
  typed.forEach(([id,v,d])=>{const n=document.getElementById(id);if(n&&L.contains(n)&&(n.defaultValue===d||id==="note"))n.value=v;});
  if(fid){const n=document.getElementById(fid);if(n&&L.contains(n)){n.focus({preventScroll:true});if(sel)try{n.setSelectionRange(sel[0],sel[1]);}catch(x){}}}
}
function openSheet(k){if(k==="schedule")schedDraft=null;if(k==="job"){moreOpen=false;shareOpen=false;}sheet=k;renderSheet();const x=$(".sx");if(x)x.focus({preventScroll:true});}
function closeSheet(){invDel=-1;sheet=null;openKey=null;const L=$("#layer");L.innerHTML="";delete L.dataset.k;delete L.dataset.s;}

