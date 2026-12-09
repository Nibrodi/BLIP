/* Данные: запись статусов и «Вакансия мертва/жива» в живую таблицу */
function writeSheetStatus(key,status){return writeSheet(key,{M:status});}
/* one write at a time: parallel edits fight over the sheet revision */
let wq=Promise.resolve();
function writeSheet(key,cells){const r=wq.then(()=>writeSheetNow(key,cells));wq=r.catch(()=>{});return r;}
async function writeSheetNow(key,cells){
  if(acc!=="personal"||!mcp)return false;
  const once=async()=>{
    const j=jobs.find(x=>x.key===key);if(!j||!j.row||sheetRev==null)return false;
    const edits=Object.entries(cells).map(([col,v])=>({kind:"writeCells",sheet:"Вакансии",topLeft:col+j.row,rows:[[v]]}));
    await mcp.callTool("Claude Docs","update",{ref:SHEET.ref,container:SHEET.container,engine:"workbook",payload:{kind:"applyEdits",base:sheetRev,edits}},{cache:false});
    return true;
  };
  try{if(sheetRev==null)await loadLive(false);if(await once()){loadLive(false);return true;}}catch(e){}
  try{await loadLive(false);if(await once()){loadLive(false);return true;}}catch(e){}
  return false;
}
async function reportDead(key){
  await saveMark(key,{status:"Закрыта",dead:true,deadAt:Date.now()});
  toast("Спасибо! Убрали в архив, +3",true);
  if(acc==="personal"&&mcp){const ok=await writeSheetStatus(key,"Закрыта");if(!ok)toast("В приложении скрыли, а в таблицу записать не вышло. Радар перепроверит сам");}
}
async function reportAlive(key){
  await saveMark(key,{status:"Новая",dead:false});
  if(acc==="personal"&&mcp){const j=jobs.find(x=>x.key===key);if(j&&j.status==="Закрыта")await writeSheetStatus(key,"Новая");}
  toast("Вернули в ленту");
}

/* radar settings for the scheduled search: the task reads cell R2 of «Вакансии» (Катерина 08.12: «пусть берёт из приложения»).
   Plain text, one line per radar; rewritten only when it differs from what the sheet already holds */
function likedAll(){const m=marksBy.personal;return Object.entries(m).filter(([,v])=>v.fav||APPLIED.includes(v.status)).sort((a,b)=>(b[1].t||0)-(a[1].t||0)).map(([k])=>jobs.find(x=>x.key===k)).filter(Boolean).slice(0,8).map(j=>j.role+" ("+j.c+")").join("; ");}
function settingsText(){
  const p=profs.personal;if(p.radars)syncRadar(p);const R=radars(p);
  const L=R.map((r,i)=>{const own=r.id===p.ar,g=k=>own?p[k]:r[k],roles=g("roles")||[],cs=g("countries")||[],fm=g("formats")||[],lv=g("level")||"",hs=[...(g("sched")||[9])].sort((a,b)=>a-b),cv=own?p.resume:r.resume;
    return `Радар ${i+1} [${r.id}] «${radarName(r,p)}»${i===0?" (основной, профиль Екатерины)":" (отдельный профиль, не Екатерина)"}: должности: ${roles.join(", ")||"не заданы"}; уровень: ${lv||"любой"}; страны: ${cs.join(", ")||"не выбраны, весь мир"}; формат: ${fm.join(", ")||"любой"}; поиск по расписанию к ${hs.map(h=>pad2(h)+":00").join(", ")}`+(i>0&&cv&&cv.text?`; резюме, начало: «${cv.text.replace(/\s+/g," ").slice(0,500)}»`:"")+".";});
  const lk=likedAll();
  return [`Пояс расписания: ${TZ}.`,...L,lk?"Понравилось (избранное и отклики): "+lk+".":""].filter(Boolean).join("\n");
}
let setT=null,setBusy=false,setFailAt=0;
function syncSettingsSoon(){clearTimeout(setT);setT=setTimeout(syncSettings,4000);}
async function syncSettings(){
  if(!mcp||source!=="live"||sheetSettings==null||setBusy||Date.now()-setFailAt<10*60000)return;
  const t=settingsText();if(t===sheetSettings)return;
  setBusy=true;
  try{const ok=await writeRange("R1",[["Настройки радаров из приложения (пишет Блип, не править)"],[t]]);if(!ok)setFailAt=Date.now();}
  finally{setBusy=false;}
}
function writeRange(topLeft,rows){const r=wq.then(()=>writeRangeNow(topLeft,rows));wq=r.catch(()=>{});return r;}
async function writeRangeNow(topLeft,rows){
  if(!mcp)return false;
  const once=async()=>{if(sheetRev==null)return false;await mcp.callTool("Claude Docs","update",{ref:SHEET.ref,container:SHEET.container,engine:"workbook",payload:{kind:"applyEdits",base:sheetRev,edits:[{kind:"writeCells",sheet:"Вакансии",topLeft,rows}]}},{cache:false});return true;};
  try{if(await once()){setBusy=false;await loadLive(false);return true;}}catch(e){}
  try{await loadLive(false);if(await once()){setBusy=false;await loadLive(false);return true;}}catch(e){}
  return false;
}
