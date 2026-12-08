/* Отрисовка экрана целиком: render(), смена аккаунта, отметки вакансий */
/* ---------- render ---------- */
function render(){
  const p=P(),e=economy();
  $("#coinsN").textContent=e.coins;
  $("#meAv").textContent=((p.name||"Т")[0]||"Т").toUpperCase();$("#meAv").className="av"+(acc==="test"?" t":"");
  $("#meName").textContent=acc==="test"?"Тестовый":"Личный";
  $("#foundN").textContent=myJobs().filter(visible).length;
  $("#foundN").classList.toggle("hot",myJobs().some(j=>visible(j)&&j.add===today()));
  document.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===tab));
  $(".tabs").dataset.t=tab;document.body.classList.toggle("rt",tab==="radar");const moved=shownTab&&shownTab!==tab;shownTab=tab;
  const ae=document.activeElement,fid=ae&&ae.id&&$("#main").contains(ae)?ae.id:null,pos=fid&&ae.selectionStart;
  $("#main").innerHTML=tab==="radar"?renderRadar():renderFound();
  if(moved){const m=$("#main");m.classList.remove("in-l","in-r");void m.offsetWidth;m.classList.add(tab==="found"?"in-r":"in-l");}
  if(fid){const n=document.getElementById(fid);if(n){n.focus();try{n.setSelectionRange(pos,pos);}catch(x){}}}
  if(sheet&&sheet!=="resume"&&sheet!=="countries")renderSheet();
  checkAch();
}
function switchAcc(a){if(a===acc)return;acc=a;saveUI();closeSheet();qResults=null;busy="";onbStep=0;render();renderOnb();toast(a==="test"?"Тестовый аккаунт":"Личный аккаунт");}

async function saveMark(k,patch){
  const a=acc,m=marksBy[a];m[k]={...(m[k]||{}),...patch,t:Date.now()};render();
  const col=a==="personal"?"marks":"marks_test";
  if(db){try{await db.collection(col).doc(k).set(m[k]);const el=$("#saved");if(el)el.textContent="Сохранено";}catch(e){const el=$("#saved");if(el)el.textContent="Не сохранилось";}}
  else{try{localStorage.setItem(a==="personal"?"jr-marks":"jr-marks-test",JSON.stringify(m));}catch(e){}}
}

