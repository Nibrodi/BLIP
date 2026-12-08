/* Главная: запуск поиска (задача), ожидание, scan() */
/* ---------- scan ---------- */
const RUN_MSG={approval_required:"Нужно разрешение на запуск: нажми ещё раз и разреши в окне claude.ai.",not_in_manifest:"Запуск задач не разрешён для этой страницы.",server_not_connected:"Подключи «Claude Code Remote» в настройках claude.ai.",needs_reauth:"Переподключи «Claude Code Remote» в настройках claude.ai.",blocked_by_policy:"Запуск отсюда недоступен, напиши в чат «запусти поиск».",tool_error:"Задача не запустилась. Напиши в чат «запусти поиск».",upstream_error:"Неясно, запустился ли поиск. Подожди 15 минут и нажми «Обновить»."};
function scheduleRefresh(at){runTimers.forEach(clearTimeout);runTimers=[];for(const d of [3,5,7,9,12,15,18,22,27,35]){const ms=at+d*60000-Date.now();if(ms>0)runTimers.push(setTimeout(()=>loadLive(false),ms));}const end=at+COOLDOWN-Date.now();if(end>0)runTimers.push(setTimeout(render,end+500));const se=at+SEARCH_MS-Date.now();if(se>0)runTimers.push(setTimeout(render,se+800));}
function radarBrief(p){const R=radars(p);if(R.length<2||R[0].id===p.ar)return "";const r=R.find(x=>x.id===p.ar)||{};
  return ` Это отдельный радар «${radarName(r,p)}» для другого профиля, не для Екатерины`+(p.level?`, уровень ${p.level}`:"")+((p.formats||[]).length?`, формат: ${p.formats.join(", ")}`:"")+". «Совпадение» и «Почему подходит» оценивай по должности, уровню и резюме этого радара, а не по её опыту; правило «Middle и ниже пропускай» к нему не применяй."+(p.resume&&p.resume.text?" Резюме этого радара, начало: «"+p.resume.text.replace(/\s+/g," ").slice(0,600)+"».":" Резюме у этого радара нет.");}
/* what she liked: favourites and vacancies she applied to, newest first. The search looks for more like these */
function likedText(){const m=marks(),own=new Set(myJobs().map(j=>j.key));return Object.entries(m).filter(([k,v])=>(v.fav||APPLIED.includes(v.status))&&own.has(k)).sort((a,b)=>(b[1].t||0)-(a[1].t||0)).map(([k])=>jobs.find(x=>x.key===k)).filter(Boolean).slice(0,6).map(j=>j.role+" ("+j.c+")").join("; ");}
function mainBrief(p){const R=radars(p);if(R.length>1&&R[0].id!==p.ar)return "";const f=p.formats||[],kw=p.feedback&&p.feedback.keywords||[];return (f.length?" Формат из приложения: "+f.join(", ")+".":"")+(kw.length?" Ключевые слова из разбора резюме: "+kw.slice(0,8).join(", ")+".":"");}
async function fireTrigger(focus){
  if(!mcp)return "Живой поиск в сети работает, когда приложение открыто в claude.ai.";
  const p=P(),stamp=Date.now();
  const text="Ручной запуск радара из приложения «Блип». Лимит — до 8 новых строк за этот запуск."+(learnedText()?" Что пользователь скрыл в приложении (учти, похожее не добавляй): "+learnedText()+".":"")+((p.roles||[]).length?" Должности из приложения: "+p.roles.join(", ")+". Ищи именно их, даже если это не дизайнерские роли.":"")+((p.countries||[]).length?" Страны, выбранные в приложении: "+p.countries.join(", ")+". Начни с них"+(p.countries.includes("Удалёнка отовсюду")?" и удалённых вакансий из любой страны":"")+". Если там меньше 3 свежих открытых вакансий, ищи по всему миру: другие страны и удалёнка; такие строки в «Почему подходит и риски» начинай со слов «Вне выбранных стран: ».":" Страны не выбраны: ищи по всему миру.")+radarBrief(p)+mainBrief(p)+(likedText()?" Что пользователю понравилось (в избранном или откликнулся), ищи похожее: "+likedText()+".":"")+" Радар: "+(p.ar||"r1")+". Метка запуска: run-"+stamp+"."+(focus?" Запрос пользователя: «"+focus+"». Ищи именно по нему, даже если это другая профессия; правила проверки ссылок те же.":" Сделай всё по инструкции выше.");
  try{await mcp.callTool("Claude Code Remote","fire_trigger",{trigger_id:TRIGGER,text},{cache:false});lastRun=stamp;lastRunR=p.ar||null;p.runAt=lastRun;{const d=today();if(p.runDay!==d){p.runDay=d;p.runN=0;}p.runN=(p.runN||0)+1;saveProf();}if(db)db.collection("system").doc("manual_run").set({at:lastRun,focus,r:lastRunR}).catch(()=>{});scheduleRefresh(lastRun);return "";}
  catch(e){const c=e&&e.code||"upstream_error";return ["not_granted","capability_disabled","capability_removed"].includes(c)?"Запуск здесь недоступен, открой приложение в claude.ai.":RUN_MSG[c]||RUN_MSG.upstream_error;}
}
function paintRadar(){
  const r=$("#radar");if(!r){render();return;}
  const sv=r.querySelector("svg");if(sv)sv.outerHTML=radarSVG(false);
  $("#foundN").textContent=myJobs().filter(visible).length;
}
async function scan(focus){
  if(scanning)return;
  const p=P();
  if(!(p.countries||[]).length){toast("Сначала выбери страны");openSheet("countries");return;}
  if(acc==="personal"){const g=runGate();if(g){toast(g);return;}}
  const cooling=acc==="personal"&&p.runAt&&Date.now()-p.runAt<COOLDOWN;
  if(cooling){if(!p.boosts)return;p.boosts--;saveProf();}
  if(tab!=="radar"){tab="radar";saveUI();}
  scanning=true;busy="";peek="";startGame();render();
  toast(game.mode==="scam"?"Пока радар ищет: скам или норм? Жми или свайпай":"Пока радар ищет, лови офферы. Спам не трогай!");
  const t0=Date.now();
  if(acc==="personal"){
    const err=await fireTrigger(focus);
    await sleep(Math.max(0,GAME_MS-(Date.now()-t0)));
    scanning=false;const bonus=endGame();
    busy=((err||"")+bonus).trim();
    p.lastScan=Date.now();saveProf();loadLive(false);render();return;
  }
  const pool=jobs.filter(j=>!isClosed(j)&&inSel(j,p.countries)&&!p.found.includes(j.key));
  const fw=(focus||"").toLowerCase().split(/[\s,]+/).filter(w=>w.length>2),hit=j=>fw.length&&fw.some(w=>(j.c+" "+j.role+" "+j.dom+" "+j.countries.join(" ")).toLowerCase().includes(w))?0:1;
  const pick=pool.sort((a,b)=>hit(a)-hit(b)||({"Высокое":0,"Среднее":1}[a.m]??2)-({"Высокое":0,"Среднее":1}[b.m]??2)).slice(0,8);
  p.justFound=[];
  const step=GAME_MS/(pick.length+1);
  p.foundAt=p.foundAt||{};for(const j of pick){await sleep(step);p.found.push(j.key);p.justFound.push(j.key);p.foundAt[j.key]=Date.now();popKey=j.key;paintRadar();}
  await sleep(Math.max(0,GAME_MS-(Date.now()-t0)));
  scanning=false;popKey="";p.lastScan=p.runAt=Date.now();saveProf();const bonus=endGame();
  busy=(pick.length?`Радар поймал ${plural(pick.length,"вакансию","вакансии","вакансий")}. Демо из общей базы.`:"В этих странах новых вакансий нет. Добавь страны или попробуй завтра.")+bonus;
  render();
}

