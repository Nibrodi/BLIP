/* Данные: загрузка jobs.json и живой таблицы, подключение возможностей claude.ai, boot() */
const MCP_MSG={server_not_connected:"подключи Claude Docs в настройках claude.ai",needs_reauth:"переподключи Claude Docs",not_in_manifest:"нет доступа к таблице",approval_required:"нужно разрешение, нажми «Обновить»",blocked_by_policy:"чтение таблицы недоступно",tool_error:"таблица не ответила",response_too_large:"таблица слишком большая"};
async function loadLive(manual){
  if(!mcp){syncErr=manual?"живая синхронизация доступна в claude.ai":"";render();return;}
  try{const res=await mcp.callTool("Claude Docs","read",SHEET,{cache:false});const rows=fromSheet(res.payload);if(!rows||!rows.length)throw {code:"tool_error"};{const before=new Set(jobs.map(x=>x.key)),hadLive=source==="live";jobs=rows.map(build);if(hadLive){const fresh=jobs.filter(x=>!before.has(x.key));if(fresh.length){const pp=P();radars(pp).forEach(r=>{const at=r.id===pp.ar?pp.runAt:r.runAt;if(!at||Date.now()-at>=SEARCH_MS)return;const n=fresh.filter(x=>radarOf(x,pp)===r.id).length;if(!n)return;const e=runEnd[r.id];runEnd[r.id]={at,n:(e&&e.at===at?e.n:0)+n,t:Date.now(),done:!!(e&&e.at===at&&e.done)};});}const extra=fresh.filter(x=>waveOf(x)>=1&&waveOf(x)<9);if(extra.length)toast(`${waveName(waveOf(extra[0]))} поймал ещё ${plural(extra.length,"вакансию","вакансии","вакансий")}!`,true);else if(fresh.length)toast(`Радар поймал ${plural(fresh.length,"новую вакансию","новые вакансии","новых вакансий")}`);}}source="live";syncAt=Date.now();syncErr="";markRunsDone();seedCountries();render();syncSettingsSoon();}
  catch(e){const code=e&&e.code||"upstream_error";if(e&&e.retryable&&!retried){retried=true;setTimeout(()=>loadLive(false),(e.retryAfterMs||1500)+Math.random()*800);return;}
    if(["not_granted","capability_disabled","capability_removed","held_export"].includes(code)){syncErr="";mcp=null;}else syncErr=MCP_MSG[code]||"не удалось обновить";render();}
}
function seedCountries(){const p=profs.personal;if(p.countries==null&&jobs.length){const s=new Set();jobs.forEach(j=>{j.countries.forEach(c=>s.add(c));if(j.any)s.add("Удалёнка отовсюду");});p.countries=COUNTRIES.map(c=>c[0]).filter(c=>s.has(c));saveProf("personal");}}

async function loadSnap(){try{const r=await fetch("jobs.json");if(!r.ok)throw 0;const arr=await r.json();loadFail=false;if(!jobs.length){jobs=arr.map(build);seedCountries();}render();}catch(e){loadFail=true;render();}}
async function boot(){
  await loadSnap();
  const c=window.claude;if(!c||!c.use)return;
  c.use("db").then(d=>{
    if(!d)return;db=d;
    for(const [a,col] of [["personal","marks"],["test","marks_test"]])db.collection(col).onSnapshot(snap=>{const m={};snap.docs.forEach(doc=>{m[doc.id]=doc.data()||{};});marksBy[a]=m;render();},()=>{});
    db.collection("profiles").onSnapshot(snap=>{snap.docs.forEach(doc=>{const a=doc.id;if(!profs[a])return;const v=doc.data()||{};if((v.t||0)>(profs[a].t||0)){profs[a]={...structuredClone(DEF[a]),...v};try{localStorage.setItem("jr-prof-"+a,JSON.stringify(profs[a]));}catch(x){}}});render();renderOnb();},()=>{});
    db.collection("system").doc("manual_run").onSnapshot(d=>{const v=d.exists&&d.data();if(v&&v.at&&v.at!==lastRun){lastRun=v.at;lastRunR=v.r||null;scheduleRefresh(lastRun);render();}},()=>{});
  }).catch(()=>{});
  c.use("mcp").then(m=>{mcp=m;if(m){loadLive(false);if(pendingDowngrade)billSchedule();}}).catch(()=>{});
  c.use("sample").then(s=>{sampleFn=s;}).catch(()=>{});
  c.use("downloads").then(d=>{dlNS=d;}).catch(()=>{});
}

/* the search task writes «Готово run-<stamp>: N» into R4 when a manual run is over; until then rows may arrive in portions */
function markRunsDone(){if(!sheetDone)return;const pp=profs.personal;radars(pp).forEach(r=>{const at=r.id===pp.ar?pp.runAt:r.runAt;if(!at||!sheetDone.includes("run-"+at))return;const e=runEnd[r.id];if(e&&e.at===at&&e.done)return;const m=sheetDone.match(/:\s*(\d+)/);runEnd[r.id]={at,n:e&&e.at===at?e.n:(m?+m[1]:0),t:Date.now(),done:true};});}
