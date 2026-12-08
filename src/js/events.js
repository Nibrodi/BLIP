/* Все клики, ввод, отправка форм, перетаскивание файлов (один общий обработчик) */
document.addEventListener("click",async e=>{
  const T=x=>e.target.closest(x);let b;
  if(mg.zpick&&!T(".zsel")){mg.zpick=false;const z=$(".zpop");if(z)z.remove();const c=$(".zcur");if(c)c.setAttribute("aria-expanded","false");}
  if(b=T("[data-rmrole]")){const p=P();p.roles=(p.roles||[]).filter(x=>x!==b.dataset.rmrole);saveProf();if(sheet)renderSheet();else renderOnb();render();return;}
  if(b=T("[data-addrole]")){const p=P();p.roles=[...new Set([...(p.roles||[]),b.dataset.addrole])];saveProf();if(sheet)renderSheet();else renderOnb();render();return;}
  if(b=T("[data-q]")){answerCard(+b.dataset.q);return;}
  if(b=T("#roleai")){suggestRoles(b);return;}
  if(b=T("[data-scount]")){const k=+b.dataset.scount,d=schedDraft||[...(P().sched||[9])];const pool=(d[0]||9)<15?[19,14,22,10,8,12,16]:[10,14,8,12,16,22,19];while(d.length<k){d.push(pool.find(x=>!d.includes(x)));}schedDraft=d.slice(0,k);renderSheet();return;}
  if(b=T("#schedsave")){saveSchedule(b);return;}
  if(b=T("#deadbtn")){reportDead(b.dataset.key);return;}
  if(T("#deadq")){const d=$("#more");if(d){d.open=true;moreOpen=true;d.scrollIntoView({behavior:reducedMo()?"auto":"smooth",block:"center"});}return;}
  if(b=T("#alive")){reportAlive(b.dataset.key);return;}
  if(b=T("#similar")){const j=jobs.find(x=>x.key===b.dataset.key);if(j){st.q=j.role.replace(/\(.*?\)/g,"").replace(/\b(senior|lead|middle|junior|principal|staff|head of|sr\.?|jr\.?)\b/gi,"").replace(/\s+/g," ").trim();st.view="feed";st.tags.delete("closed");st.tags.delete("hidden");closeSheet();tab="found";saveUI();render();window.scrollTo(0,0);}return;}
  if(b=T("[data-swipe]")){commitSwipe(b.dataset.swipe);return;}
  if(T("[data-undo]")){undoSwipe();return;}
  if(b=T("[data-reason]")){setReason(b.dataset.key,b.dataset.reason);return;}
  if(b=T("[data-hide]")){e.stopPropagation();const k=b.dataset.hide,r=b.dataset.r||"";if(sheet==="job"){closeSheet();}hideJob(k,r);return;}
  if(b=T("[data-unhide]")){e.stopPropagation();unhide(b.dataset.unhide);return;}
  if(b=T("[data-lay]")){if(st.layout===b.dataset.lay)return;st.layout=b.dataset.lay;saveUI();deckIn=st.layout==="swipe";render();revealDeck();return;}
  if(b=T("[data-fav]")){e.stopPropagation();const k=b.dataset.fav,on=!(marks()[k]||{}).fav;saveMark(k,{fav:on});if(on)document.querySelectorAll(`[data-fav="${CSS.escape(k)}"]`).forEach(x=>x.classList.add("pop"));return;}
  if(b=T("[data-open]")){const k=b.dataset.open;openKey=k;openSheet("job");if(!(marks()[k]||{}).seen)saveMark(k,{seen:1});return;}
  if(T("[data-close]")){if(sheet==="resume")grabResume(),saveProf();closeSheet();render();return;}
  if(b=T("[data-tab]")){tab=b.dataset.tab;saveUI();render();window.scrollTo(0,0);return;}
  if(b=T("[data-rtab]")){if(sheet==="resume"){grabResume();saveProf();}rtab=b.dataset.rtab;renderSheet();return;}
  if(b=T("[data-sheet]")){if(sheet==="resume")grabResume();if(b.dataset.s2){openSheet("schedule");schedDraft=[...(P().sched||[9])].slice(0,2).concat(+b.dataset.s2);renderSheet();return;}if(b.dataset.sheet==="resume")rtab=b.dataset.rt||"cv";openSheet(b.dataset.sheet);return;}
  if(b=T("[data-st]")){if(openKey){const k=openKey,s=b.dataset.st;saveMark(k,{status:s});if(acc==="personal")writeSheetStatus(k,s);}return;}
  if(b=T("[data-acc]")){switchAcc(b.dataset.acc);return;}
  if(T("#home")){e.preventDefault();tab="radar";saveUI();closeSheet();render();return;}
  if(T("#coinsBtn")){ptab="shop";openSheet("profile");return;}
  if(T("#meBtn")||T("[data-lvl]")){ptab="progress";openSheet("profile");return;}
  if(b=T("[data-ptab]")){ptab=b.dataset.ptab;renderSheet();return;}
  if(T("#qclear")){qResults=null;qText="";render();return;}
  if(T("#scan")){const i=$("#rqq");if(i){P().focus=i.value.trim().slice(0,120);saveProf();}scan(P().focus||"");return;}
  if(T("#rqclear")){P().focus="";saveProf();render();return;}
  if(b=T("[data-peek]")){peek=peek===b.dataset.peek?"":b.dataset.peek;render();return;}
  if(T("[data-peekx]")){peek="";render();return;}
  if(b=T("[data-fm2]")){const p=P(),f=b.dataset.fm2;p.formats=(p.formats||[]).includes(f)?p.formats.filter(x=>x!==f):[...(p.formats||[]),f];saveProf();if(sheet)renderSheet();render();return;}
  if(b=T("#qweb")){const g=runGate();if(g){toast(g);return;}const p=P();if(p.runAt&&Date.now()-p.runAt<COOLDOWN&&p.boosts){p.boosts--;saveProf();}b.disabled=true;const m=await fireTrigger(qText);busy=m||`Радар ищет «${qText}». Результаты появятся в «Найдено» через 10–20 минут.`;render();return;}
  if(b=T("[data-c]")){const p=P(),c=b.dataset.c;p.countries=p.countries||[];p.countries=p.countries.includes(c)?p.countries.filter(x=>x!==c):[...p.countries,c];b.setAttribute("aria-pressed",p.countries.includes(c));saveProf();if(sheet==="countries")renderSheet();render();return;}
  if(b=T("[data-preset]")){const p=P(),k=b.dataset.preset;p.countries=k==="all"?COUNTRIES.map(c=>c[0]):k==="none"?[]:[...new Set([...(p.countries||[]),...RELOC,"Удалёнка отовсюду"])];saveProf();if(sheet)renderSheet();else renderOnb();render();return;}
  if(T("#cdone")){closeSheet();render();return;}
  if(b=T("[data-lv]")){P().level=b.dataset.lv;grabOnb();renderOnb();return;}
  if(b=T("[data-fm]")){const p=P(),f=b.dataset.fm;p.formats=(p.formats||[]).includes(f)?p.formats.filter(x=>x!==f):[...(p.formats||[]),f];grabOnb();renderOnb();return;}
  if(T("#onbnext")){grabOnb();if(onbStep===0&&!P().name){toast("Как к тебе обращаться?");$("#oname").focus();return;}onbStep++;{const p=P();if(onbStep===3&&!(p.roles||[]).length&&p.role){p.roles=[[p.level,p.role].filter(Boolean).join(" ")];saveProf();}}renderOnb();$("#onb").scrollTo(0,0);return;}
  if(T("#onbback")){grabOnb();onbStep--;renderOnb();return;}
  if(b=T("[data-cvr]")){useRadar(b.dataset.cvr);rtab="fb";openSheet("resume");render();return;}
  if(T("[data-gofound]")){closeSheet();tab="found";saveUI();render();toast("Открой вакансию: письмо пишется в её карточке");return;}
  if(T("#onbskip")){onbRadar=false;onbStep=0;saveProf();renderOnb();render();return;}
  if(T("#onbgo")&&onbRadar){onbRadar=false;onbStep=0;saveProf();renderOnb();tab="radar";saveUI();render();scan("");return;}
  if(T("#onbgo")){const p=P();p.onboarded=true;if(inviteFrom&&!p.invitedBy&&inviteFrom!==hash(acc+(p.name||"x")).slice(1,7)){p.invitedBy=inviteFrom;p.spent=(p.spent||0)-50;}saveProf();renderOnb();tab="radar";saveUI();render();scan("");return;}
  if(T("#reonb")){P().onboarded=false;onbStep=0;saveProf();closeSheet();renderOnb();return;}
  if(T("#wipe")){const oldKeys=Object.keys(marksBy.test);profs.test=structuredClone(DEF.test);marksBy.test={};try{localStorage.removeItem("jr-marks-test");}catch(x){}if(db)for(const k of oldKeys)db.collection("marks_test").doc(k).delete().catch(()=>{});saveProf("test");closeSheet();onbStep=0;render();renderOnb();return;}
  if(T("#fbgo")){if(sheet==="resume"&&rtab!=="fb"){grabResume();saveProf();rtab="fb";renderSheet();}runFeedback(false);return;}
  if(T("#deep")){runFeedback(true);return;}
  if(b=T("#mkletter")){makeLetter(b.dataset.key,b);return;}
  if(b=T("[data-skin]")){P().skin=b.dataset.skin;saveProf();renderSheet();render();uniPlan(true);if(P().skin!=="rainbow"){const u=$("#uni");if(u)u.remove();}return;}
  if(b=T("[data-buy]")){const id=b.dataset.buy,pr=+b.dataset.price;if(!spend(pr))return;const p=P();if(id==="boost"){p.boosts=(p.boosts||0)+1;toast("Буст в запасе, он отмечен на радаре");}else{p.owned=[...new Set([...(p.owned||[]),id])];p.skin=id;toast("Скин надет");}saveProf();renderSheet();render();return;}
  if(b=T("[data-uninv]")){invDel=+b.dataset.uninv;renderSheet();const k=$("#layer [data-uninvno]");if(k)k.focus();return;}
  if(T("[data-uninvno]")){invDel=-1;renderSheet();return;}
  if(b=T("[data-uninvok]")){const p=P(),i=+b.dataset.uninvok;if(p.invites[i]&&!p.invites[i].joined){p.invites.splice(i,1);saveProf();toast("Приглашение удалено");}invDel=-1;renderSheet();render();return;}
  if(b=T("[data-join]")){const p=P();p.invites[+b.dataset.join].joined=true;saveProf();renderSheet();render();return;}
  if(b=T("[data-copy]")){const k=b.dataset.copy;let t="";if(k==="letter")t=$("#letter").textContent;else t=`${b.dataset.name?b.dataset.name+", м":"М"}еняю работу с Блипом: его радар сам находит вакансии по миру под резюме. Заходи, тебе +50 монет на старте: ${APP_URL}#${b.dataset.code}`;try{await navigator.clipboard.writeText(t);toast("Скопировано");}catch(x){toast("Не дали скопировать, выдели текст вручную");}return;}
  if(b=T("[data-mjob]")){mg.job=b.dataset.mjob;render();return;}
  if(T("#tarot")){dealTarot();return;}
  if(b=T("[data-zs]")){const z=b.dataset.zs,was=P().zodiac;P().zodiac=z;saveProf();mg.zpick=false;if(was===z){render();return;}mg.zanim=true;smooth(()=>{render();mg.zanim=false;});return;}
  if(b=T("[data-zstep]")){const i=(SIGNS.indexOf(P().zodiac)+(+b.dataset.zstep)+12)%12;P().zodiac=SIGNS[i];saveProf();mg.zpick=false;mg.zanim=true;smooth(()=>{render();mg.zanim=false;});return;}
  if(T("#ball")){askBall();return;}
  if(b=T("[data-bq]")){askBall(b.dataset.bq);return;}
  if(T("[data-ckopen]")){openCookie();render();mg.ckAnim=false;return;}
  if(T("#mcook")){openCookie();openSheet("cookie");render();mg.ckAnim=false;return;}
  if(T("#mhcook")){if(!cookieOpen())openCookie();openSheet("cookie");render();mg.ckAnim=false;return;}
  if(T("[data-ckmore]")){if(spend(1)){const p=P();p.cookieN=(p.cookieN||1)+1;saveProf();mg.ckAnim=true;render();mg.ckAnim=false;}return;}
  if(T("[data-zchg]")){mg.zpick=!mg.zpick;mg.zpin=mg.zpick;render();mg.zpin=false;return;}   if(b=T("[data-tq]")){if(tLocked()){toast("Сначала открой все три карты");return;}const all=!!mg.spread&&[0,1,2].every(k=>mg.open[k]);mg.tq=+b.dataset.tq;mg.tqText="";const qi=$("#tqin");if(qi)qi.value="";if(all){dealTarot();return;}render();return;}   if(b=T("[data-tflip]")){flipTarot([+b.dataset.tflip]);return;}   if(T("#topen")){flipTarot([0,1,2]);return;}   if(T("#tshare")){tShare();return;}   if(T("#tsgo")){const t=tShot;if(t&&t.blob){const f=new File([t.blob],"blip-taro.png",{type:"image/png"});navigator.share({files:[f],text:t.text}).catch(e=>{if(e&&e.name!=="AbortError")toast("Не получилось отправить, сохрани картинку");});}return;}   if(T("#tsdl")){const t=tShot;if(t&&t.blob&&dlNS)dlNS.save({filename:"blip-taro.png",data:t.blob}).then(()=>toast("Картинка сохранена")).catch(e=>{if(e&&e.code==="declined")return;toast(e&&e.code==="host_unavailable"?"Здесь сохранить нельзя, открой Блип в браузере":"Не получилось сохранить");});return;}   if(T("#tscopy")){const t=tShot;if(t)(navigator.clipboard?navigator.clipboard.writeText(t.text):Promise.reject()).then(()=>toast("Текст скопирован")).catch(()=>toast("Не получилось скопировать"));return;}   if(b=T("[data-zt]")){if(mg.zt===b.dataset.zt)return;mg.zt=b.dataset.zt;mg.zpick=false;smooth(render);return;}
  if(b=T("[data-radar]")){useRadar(b.dataset.radar);st.day="";st.unseen=false;render();return;}
  if(b=T("[data-nr]")){const i=$("#nrrole");if(i){i.value=b.dataset.nr;i.focus();}return;}
  if(T("#nrgo")){const role=(($("#nrrole")||{}).value||"").trim(),p=P();if(!role){$("#nrmsg").textContent="Напиши, кого ищет новый радар";return;}if(radars(p).length>=RADAR_MAX){closeSheet();return;}if(!spend(RADAR_PRICE))return;syncRadar(p);const id="r"+Date.now().toString(36);p.radars.push({id,roles:[role],countries:[],formats:[],focus:"",role,level:"",resume:null,feedback:null,portfolio:"",portfolioText:"",sched:[9],billedDay:null,billedExtra:0});useRadar(id);closeSheet();tab="radar";saveUI();render();onbRadar=true;onbStep=0;renderOnb();return;}
  if(T("#rmgo")){const p=P(),R=radars(p);if(R.length<2){closeSheet();return;}const cur=p.ar,gone=baseJobs().filter(j=>radarOf(j,p)===cur).map(j=>j.key);useRadar(R.find(r=>r.id!==cur).id);p.radars=p.radars.filter(r=>r.id!==cur);p.dropped=[...new Set([...(p.dropped||[]),...gone])];saveProf();closeSheet();render();toast(gone.length?"Радар и его вакансии удалены":"Радар удалён");return;}
  if(T("#reface")||T("#reface2")){const p=P();p.face=Math.random().toString(36).slice(2,10);saveProf();render();renderSheet();return;}
  if(T("#sharebtn")){shareOpen=!shareOpen;renderSheet();if(shareOpen){const t=$("#sharetxt");if(t)t.focus();}return;}
  if(b=T("#sharetg")){const t=$("#sharetxt"),j=jobs.find(x=>x.key===openKey);if(t&&j){const u=safeUrl(j.url);b.href="https://t.me/share/url?url="+encodeURIComponent(u)+"&text="+encodeURIComponent(t.value.replace(u,"").replace(/\n{3,}/g,"\n\n").trim());}return;}
  if(T("#sharecopy")){const t=$("#sharetxt");if(t){try{await navigator.clipboard.writeText(t.value);toast("Сообщение скопировано");}catch(x){t.select();try{document.execCommand("copy");toast("Сообщение скопировано");}catch(y){toast("Выдели текст и скопируй вручную");}}}return;}
  if(T("#sharesys")){const t=$("#sharetxt");if(t&&navigator.share){try{await navigator.share({text:t.value});}catch(x){}}return;}
  if(b=T("[data-day]")){const d=b.dataset.day;st.day=b.classList.contains("fst")&&st.day===d?"":d;fRender();return;}
  if(T("[data-un]")){st.unseen=!st.unseen;render();return;}
  if(T("[data-allc]")){st.allC=!st.allC;render();return;}
  if(b=T("[data-m]")){st.m=b.classList.contains("fst")&&st.m===b.dataset.m?"":b.dataset.m;fRender();return;}
  if(b=T("[data-v]")){st.view=b.dataset.v;if(st.layout==="swipe"&&st.view!=="feed")st.layout="grid";saveUI();render();return;}
  if(b=T("[data-t]")){const k=b.dataset.t;st.tags.has(k)?st.tags.delete(k):st.tags.add(k);fRender();return;}
  if(b=T("[data-fc]")){st.country=b.dataset.fc;fRender();return;}
  if(b=T("[data-sort]")){st.sort=b.dataset.sort;saveUI();render();return;}
  if(b=T("[data-rm]")){const k=b.dataset.rm;if(k==="d")st.day="";else if(k==="un")st.unseen=false;else if(k==="m")st.m="";else if(k==="c")st.country="";else st.tags.delete(k.slice(2));fRender();return;}
  if(T("#freset")){st.m="";st.country="";st.day="";st.unseen=false;st.tags.clear();fRender();return;}
  if(T("#refresh")){if(Date.now()-refAt<8000)return;refAt=Date.now();loadLive(true);return;}
});
let refAt=0;
document.addEventListener("toggle",e=>{if(e.target&&e.target.id==="more")moreOpen=e.target.open;if(e.target&&e.target.classList&&e.target.classList.contains("fmx"))st.fmore=e.target.open;},true);
document.addEventListener("submit",e=>{
  e.preventDefault();
  if(e.target.id==="roleform"){const v=$("#rolein").value.trim().slice(0,60);if(!v)return;const p=P();p.roles=[...new Set([...(p.roles||[]),v])];saveProf();if(sheet)renderSheet();else renderOnb();render();return;}
  if(e.target.id==="qform"){qText=$("#qin").value.trim();if(!qText){qResults=null;render();return;}const words=qText.toLowerCase().split(/[\s,]+/).filter(w=>w.length>2);qResults=myJobs().filter(j=>{const s=(j.c+" "+j.role+" "+j.dom+" "+j.fmt+" "+j.countries.join(" ")+" "+j.why).toLowerCase();return words.some(w=>s.includes(w.slice(0,Math.max(4,w.length-2))));}).sort((a,b)=>({"Высокое":0,"Среднее":1}[a.m]??2)-({"Высокое":0,"Среднее":1}[b.m]??2));busy="";render();}
  if(e.target.id==="rqform"){const v=$("#rqq").value.trim().slice(0,120);P().focus=v;saveProf();scan(v);return;}
  if(e.target.id==="invform"){invDel=-1;const v=$("#invname").value.trim();if(!v)return;const p=P();p.invites=[...(p.invites||[]),{name:v.slice(0,40),at:Date.now(),joined:false}];saveProf();renderSheet();setTimeout(()=>{const c=document.querySelector(".inv.fresh [data-copy]");if(c)c.focus();},60);}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&mg.zpick&&!sheet){mg.zpick=false;render();const c=$(".zcur");if(c)c.focus();return;}
  if(e.key==="Enter"&&e.target.id==="bq"){e.preventDefault();askBall(e.target.value);return;}
  if(e.key==="Enter"&&e.target.id==="tqin"){e.preventDefault();if(tLocked())return;if(mg.spread&&[0,1,2].every(k=>mg.open[k])){dealTarot();return;}tAskNow();render();const q=$("#tqin");if(q)q.focus();return;}
  if((e.key==="Enter"||e.key===" ")&&e.target.dataset&&e.target.dataset.tflip!=null){e.preventDefault();flipTarot([+e.target.dataset.tflip]);return;}
  if(game&&game.mode==="scam"&&$("#qcard")){if(e.key==="ArrowLeft"){answerCard(1);return;}if(e.key==="ArrowRight"){answerCard(0);return;}}
  if(tab==="found"&&st.layout==="swipe"&&!sheet&&!/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||""))){if(e.key==="ArrowRight"){commitSwipe("right");return;}if(e.key==="ArrowLeft"){commitSwipe("left");return;}}
  if(e.key==="Escape"&&sheet){closeSheet();render();}
  if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-peek]")){e.preventDefault();peek=e.target.dataset.peek;render();return;}
  if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-open]:not(button)")){e.preventDefault();openKey=e.target.dataset.open;openSheet("job");}
});
let noteTimer,qTimer;
document.addEventListener("input",e=>{
  if(e.target.id==="tqin"){mg.tqText=e.target.value;if(e.target.value.trim()){mg.tq=-1;document.querySelectorAll("[data-tq]").forEach(x=>x.setAttribute("aria-pressed","false"));}return;}
  if(e.target.id==="bq")mg.q=e.target.value;
  if(e.target.id==="rqq"){const b=$("#scan"),v=e.target.value.trim();if(b&&!b.disabled)b.textContent=v?"Искать «"+v.slice(0,22)+"»":"Включить радар";}
  if(e.target.id==="q"){st.q=e.target.value;clearTimeout(qTimer);qTimer=setTimeout(render,140);} /* typing: redraw the feed once the fingers pause */
  if(e.target.id==="note"){clearTimeout(noteTimer);const k=openKey,v=e.target.value;const el=$("#saved");if(el)el.textContent="…";noteTimer=setTimeout(()=>{if((marks()[k]||{}).note!==v)saveMark(k,{note:v});},700);}
});
document.addEventListener("change",e=>{
  if(e.target.dataset&&e.target.dataset.slot!=null&&schedDraft){schedDraft[+e.target.dataset.slot]=+e.target.value;}
  if(e.target.id==="cv")onFile(e.target,"cv");
  if(e.target.id==="pffile")onFile(e.target,"pf");
  if(e.target.id==="cvtext"){const v=e.target.value.trim();if(v&&v.length<80){toast("Слишком коротко: вставь резюме целиком");return;}if(v){grabResume();saveProf();}return;} /* only a toast here: change fires on blur, anything that moves the layout would eat the click on «Дальше» */
  if(e.target.id==="pf"){grabResume();saveProf();}
});
document.addEventListener("dragover",e=>{const d=e.target.closest&&e.target.closest(".drop");if(d){e.preventDefault();d.classList.add("over");}});
document.addEventListener("dragleave",e=>{const d=e.target.closest&&e.target.closest(".drop");if(d)d.classList.remove("over");});
document.addEventListener("drop",e=>{const d=e.target.closest&&e.target.closest(".drop");if(!d)return;e.preventDefault();d.classList.remove("over");const inp=d.querySelector("input[type=file]");if(inp&&e.dataTransfer.files.length){inp.files=e.dataTransfer.files;onFile(inp,inp.id==="cv"?"cv":"pf");}});

