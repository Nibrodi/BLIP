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
  toast("Спасибо! Убрали в архив · +3",true);
  if(acc==="personal"&&mcp){const ok=await writeSheetStatus(key,"Закрыта");if(!ok)toast("В приложении скрыли, а в таблицу записать не вышло. Радар перепроверит сам");}
}
async function reportAlive(key){
  await saveMark(key,{status:"Новая",dead:false});
  if(acc==="personal"&&mcp){const j=jobs.find(x=>x.key===key);if(j&&j.status==="Закрыта")await writeSheetStatus(key,"Новая");}
  toast("Вернули в ленту");
}
