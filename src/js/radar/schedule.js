/* Главная: автопоиск по расписанию */
/* ---------- schedule ---------- */
const TZ=(()=>{try{const z=Intl.DateTimeFormat().resolvedOptions().timeZone;return /^[A-Za-z_]+\/[A-Za-z0-9_\/+\-]+$/.test(z||"")?z:"Europe/Moscow";}catch(e){return "Europe/Moscow";}})();
const pad2=h=>String(h).padStart(2,"0");
let schedDraft=null,pendingDowngrade=false;
function schedText(p){const hs=p.sched||[9];return (hs.length===1?"каждый день ":"")+hs.map(h=>"к "+pad2(h)+":00").join(" и ");}
function renderSchedule(){
  const p=P();if(!schedDraft)schedDraft=[...(p.sched||[9])];
  const n=schedDraft.length,extra=n-1,e=economy(),hours=[];for(let h=7;h<=23;h++)hours.push(h);
  const RR=radars(p),rname=RR.length>1?radarName(RR.find(r=>r.id===p.ar)||RR[0],p):"";
  return sheetWrap(`<h2>Автопоиск</h2><p class="muted">${rname?`Расписание радара «${esc(rname)}». У каждого радара своё, первый поиск в день у каждого бесплатно.`:"Радар сам находит новые вакансии к выбранному часу."}</p>
  <label class="l">Сколько раз в день</label>
  <div class="seg ptabs" role="group" aria-label="Сколько раз в день">${[1,2,3].map(k=>`<button data-scount="${k}" aria-pressed="${n===k}"><span class="pn">${k}</span> <span class="pp">${k===1?`<small class="sfree">бесплатно</small>`:`${cost(k-1)}<small>/день</small>`}</span></button>`).join("")}</div>
  ${(()=>{const n2=myJobs().filter(j=>waveOf(j)>=1&&waveOf(j)<9).length;return n2?`<div class="wavebox" style="margin-top:12px"><b>Дополнительные поиски уже поймали ${plural(n2,"вакансию","вакансии","вакансий")}</b><span>На полдня раньше, чем с одним поиском.</span></div>`:`<div class="wavebox" style="margin-top:12px"><b>Зачем второй поиск</b><span>Вакансии выходят весь день. Вечерний поиск ловит дневные, и откликнуться можно в тот же день.</span></div>`;})()}
  <label class="l">К какому времени, ${esc(TZ.replace("_"," "))}</label>
  <div class="slots">${schedDraft.map((h,i)=>`<label class="slot"><span>${i===0?"Первый поиск":i===1?"Второй":"Третий"}${i===0?` <small class="sfree">бесплатно</small>`:""}</span><select class="s" data-slot="${i}" aria-label="Время ${i+1}-го поиска">${hours.map(x=>`<option value="${x}" ${x===h?"selected":""}>к ${pad2(x)}:00</option>`).join("")}</select></label>`).join("")}</div>
  <p class="small muted" style="margin-top:12px">${extra?`${plural(extra,"монетка","монетки","монеток")} в день, у тебя ${e.coins}. Кончатся монетки, и останется один бесплатный поиск.`:"Один поиск в день бесплатно."}${acc==="test"?" В тестовом аккаунте расписание демо, настоящий поиск не меняется.":""}</p>
  <div class="msg" id="schedmsg"></div>
  <div class="sbar"><button class="btn ghost" data-close>Отмена</button><button class="btn" id="schedsave">Сохранить</button></div>`);
}
function schedCron(hrs){return `CRON_TZ=${TZ} 41 ${hrs.map(h=>h-1).join(",")} * * *`;}
async function pushSchedule(hrs){
  if(!mcp)throw {code:"no_mcp"};
  await mcp.callTool("Claude Code Remote","update_trigger",{trigger_id:TRIGGER,cron_expression:schedCron(hrs)},{cache:false});
}
async function saveSchedule(btn){
  const p=P(),m=$("#schedmsg"),hrs=[...new Set(schedDraft)].sort((a,b)=>a-b);
  if(hrs.length!==schedDraft.length){if(m)m.textContent="Два поиска на одно время — выбери разное";return;}
  const extra=hrs.length-1,paidToday=p.billedDay===today()?(p.billedExtra||0):0,charge=Math.max(0,extra-paidToday);
  if(charge>economy().coins){if(m)m.textContent=`Нужно ${charge} монет на сегодня, у тебя ${economy().coins}`;return;}
  btn.disabled=true;
  if(acc==="personal"){
    try{await pushSchedule(allSchedHours(p,hrs));}
    catch(e){btn.disabled=false;if(m)m.textContent=e&&e.code==="no_mcp"?"Расписание меняется, когда приложение открыто в claude.ai":e&&e.code==="approval_required"?"Нужно разрешение: нажми ещё раз и разреши в окне claude.ai":"Не получилось поменять расписание, попробуй ещё раз";return;}
  }
  if(charge)p.spent=(p.spent||0)+charge;
  p.billedDay=extra?today():null;p.billedExtra=extra?Math.max(extra,paidToday):0;
  p.sched=hrs;saveProf();schedDraft=null;closeSheet();render();
  toast(`Автопоиск ${schedText(p)}`+(charge?`, −${charge}`:""),!!charge);
}
function billSchedule(){
  for(const a of ["personal","test"]){
    const q=profs[a];
    for(const h of schedHolders(q)){
      const extra=(h.sched||[9]).length-1;
      if(extra<=0||!h.billedDay)continue;
      const days=Math.round((new Date(today())-new Date(h.billedDay))/864e5);if(days<=0)continue;
      const cost=days*extra;
      if(economy(a).coins>=cost){q.spent=(q.spent||0)+cost;h.billedDay=today();h.billedExtra=extra;saveProf(a);}
      else{h.sched=[(h.sched||[9])[0]];h.billedDay=null;h.billedExtra=0;saveProf(a);if(a==="personal")pendingDowngrade=true;if(a===acc)toast("Монетки кончились: автопоиск снова раз в день");}
    }
  }
  if(pendingDowngrade&&mcp){pushSchedule(allSchedHours(profs.personal)).then(()=>{pendingDowngrade=false;}).catch(()=>{});}
  render();
}
