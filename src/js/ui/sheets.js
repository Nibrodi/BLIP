/* Шторки: обёртка, открыть/закрыть, какая шторка рисуется */
/* ---------- sheets ---------- */
function sheetWrap(inner,cls=""){return `<div class="scrim" data-close></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><button class="sx" data-close aria-label="Закрыть">${li("x",20)}</button>${inner}</div>`;}
function renderSheet(){
  const L=$("#layer"),old=L.querySelector(".sheet"),top=old?old.scrollTop:0,sk=sheet+"|"+(openKey||""),k=sk+"|"+ptab+"|"+rtab,same=L.dataset.k===k,sameSheet=L.dataset.s===sk;
  const keep=document.activeElement&&document.activeElement.id==="note"?document.activeElement.value:null;
  L.innerHTML=sheet==="tshare"?renderTShare():sheet==="pickcv"?renderPickCv():sheet==="cookie"?renderCookieSheet():sheet==="newradar"?renderNewRadar():sheet==="rmradar"?renderRmRadar():sheet==="job"?renderJob():sheet==="countries"?renderCountries():sheet==="roles"?renderRolesSheet():sheet==="geo"?renderGeo():sheet==="formats"?renderFormats():sheet==="resume"?renderResume():sheet==="profile"?renderProfile():sheet==="filters"?renderFilters():sheet==="schedule"?renderSchedule():"";
  L.dataset.k=k;L.dataset.s=sk;const ns=L.querySelector(".sheet");if(ns&&same)ns.scrollTop=top;
  if(!sameSheet){const sc=L.querySelector(".scrim");if(ns)ns.classList.add("in");if(sc)sc.classList.add("in");}
  if(keep!=null){const n=$("#note");if(n){n.value=keep;n.focus();}}
}
function openSheet(k){if(k==="schedule")schedDraft=null;if(k==="job"){moreOpen=false;shareOpen=false;}sheet=k;renderSheet();const x=$(".sx");if(x)x.focus({preventScroll:true});}
function closeSheet(){invDel=-1;sheet=null;openKey=null;const L=$("#layer");L.innerHTML="";delete L.dataset.k;delete L.dataset.s;}

