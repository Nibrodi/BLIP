/* Несколько радаров: создать, переключить, удалить */
const RADAR_PRICE=50,RADAR_MAX=10;
/* each radar is its own little profile. Light fields (what it looks for) are copied into the radar on every save;
   heavy ones (resume, review, portfolio) live in the profile for the active radar and move into the radar object when another one is picked */
const RFL=["roles","countries","formats","focus","role","level","sched","billedDay","billedExtra","runAt"],RFH=["resume","feedback","portfolio","portfolioText"];
const rfDef=k=>k==="sched"?[9]:k==="billedExtra"?0:["roles","countries","formats"].includes(k)?[]:["resume","feedback","billedDay"].includes(k)?null:"";
function schedHolders(q){return [q,...(q.radars||[]).filter(r=>r.id!==q.ar&&Array.isArray(r.sched))];}
function allSchedHours(q,own){const hs=(own?[own]:[]).concat(schedHolders(q).slice(own?1:0).map(h=>h.sched||[9]));return [...new Set(hs.flat())].sort((a,b)=>a-b);}
function radars(p=P()){if(!p.radars||!p.radars.length){p.radars=[{id:"r1",roles:[...(p.roles||[])],countries:[...(p.countries||[])],formats:[...(p.formats||[])],focus:p.focus||"",role:p.role||"",level:p.level||""}];p.ar="r1";}return p.radars;}
function syncRadar(p=P()){const r=(p.radars||[]).find(x=>x.id===p.ar);if(r)RFL.forEach(k=>{r[k]=Array.isArray(p[k])?[...p[k]]:(p[k]??rfDef(k));});}
function useRadar(id){const p=P();syncRadar(p);const R=radars(p),cur=R.find(x=>x.id===p.ar),r=R.find(x=>x.id===id);if(!r||r===cur)return;
  if(cur)RFH.forEach(k=>{cur[k]=p[k]??rfDef(k);});
  p.ar=id;
  RFL.forEach(k=>{if(k in r)p[k]=Array.isArray(r[k])?[...r[k]]:r[k];else if(k!=="role"&&k!=="level")p[k]=rfDef(k);});
  if("resume" in r){RFH.forEach(k=>{p[k]=r[k]??rfDef(k);delete r[k];});}/* an older radar without its own resume keeps sharing the current one */
  saveProf();}
function radarCv(r,p=P()){return r.id===p.ar?p.resume:r.resume;}
const RSTOP=new Set(["senior","lead","head","junior","middle","principal","staff","chief","of","the","and","sr","jr","in","for","with","старший","ведущий","главный","младший","и"]),RSOFT=new Set(["product","ux","ui","digital"]);
function rtoks(roles){const t=new Set();(roles||[]).forEach(r=>String(r).toLowerCase().split(/[^a-zа-яё0-9+#]+/).forEach(w=>{if(w.length>1&&!RSTOP.has(w))t.add(w);}));return t;}
/* which radar a vacancy belongs to: remembered until any radar's roles change (the feed asks this for every card many times per screen) */
let roMemo={sig:null,tk:null,m:new Map()};
/* the sheet names the radar (column Q): trust it; a row of a deleted radar belongs to nobody ("gone") */
function radarOf(j,p=P()){const R=radars(p);if(j.rq)return R.some(r=>r.id===j.rq)?j.rq:"gone";if(R.length<2)return R[0].id;
  const sig=R.map(r=>r.id+":"+((r.id===p.ar?p.roles:r.roles)||[]).join("\u0001")).join("\u0002");
  if(roMemo.sig!==sig)roMemo={sig,tk:R.map(r=>[r.id,rtoks(r.id===p.ar?p.roles:r.roles)]),m:new Map()};
  const hit=roMemo.m.get(j.key);if(hit)return hit;
  const title=(j.role||"").toLowerCase();let best=R[0].id,bs=0;roMemo.tk.forEach(([id,tk])=>{let sc=0;tk.forEach(w=>{if(title.includes(w))sc+=RSOFT.has(w)?.4:1;});if(sc>bs){bs=sc;best=id;}});
  roMemo.m.set(j.key,best);return best;}
function radarName(r,p=P()){const x=((r.id===p.ar?p.roles:r.roles)||[])[0]||"";return x.replace(/^(senior|lead|head of|junior|middle|principal|staff)\s+/i,"").slice(0,26)||"Радар";}
function radarTabs(){const p=P(),R=radars(p);return `<div class="rtabs" role="group" aria-label="Радары">${R.map(r=>`<button class="rtab${r.id===p.ar&&R.length>1?" hasx":""}${R.length>1&&radarSearching(r,p)?" srch":""}" data-radar="${r.id}" aria-pressed="${r.id===p.ar}"><i aria-hidden="true"></i>${esc(radarName(r,p))}<small>${baseJobs().filter(j=>visible(j)&&radarOf(j,p)===r.id).length}</small></button>${r.id===p.ar&&R.length>1?`<button class="rtx" data-sheet="rmradar" aria-label="Удалить радар «${esc(radarName(r,p))}»" title="Удалить радар">${li("x",14)}</button>`:""}`).join("")}${R.length<RADAR_MAX?`<button class="rtab add" data-sheet="newradar">${li("plus",15)}Ещё радар<small><i class="coin"></i>${RADAR_PRICE}</small></button>`:""}</div>`;}
const ROLE_PICKS=["Product Manager","UX Researcher","Product Analyst","Project Manager","Design Lead","Frontend Developer","Marketing Manager","Data Analyst"];
function renderNewRadar(){const p=P(),cur=radars(p).find(r=>r.id===p.ar);return sheetWrap(`<h2>Новый радар</h2><p class="muted">Ищет отдельно от «${esc(radarName(cur,p))}», со своей лентой, резюме и странами. Дальше настроим его с нуля.</p>
  <label class="l" for="nrrole">Кого ищем</label><input class="f" id="nrrole" maxlength="60" placeholder="Например, Product Manager" autocomplete="off">
  <div class="chips" style="margin-top:10px">${ROLE_PICKS.filter(x=>!(p.roles||[]).includes(x)).slice(0,6).map(x=>`<button class="chip" data-nr="${esc(x)}">${esc(x)}</button>`).join("")}</div>
  <p class="small muted" style="margin-top:14px">Новый радар стоит ${RADAR_PRICE} монет один раз, у тебя ${economy().coins}.</p>
  <div class="msg" id="nrmsg"></div>
  <div class="sbar"><button class="btn ghost" data-close>Отмена</button><button class="btn" id="nrgo">Создать ${cost(RADAR_PRICE)}</button></div>`);}
function renderRmRadar(){const p=P(),r=radars(p).find(x=>x.id===p.ar);return sheetWrap(`<h2>Удалить радар?</h2><p class="muted">«${esc(radarName(r,p))}» перестанет искать, а вакансии, которые он нашёл, удалятся. Монеты за радар не возвращаются.</p><div class="sbar"><button class="btn ghost" data-close>Отмена</button><button class="btn danger" id="rmgo">Удалить</button></div>`);}


/* delete: the radar and its feed disappear at once, but the radar is kept 7 days so «Вернуть» brings everything back (server: deleted_at, purge after 7 days) */
const RADAR_KEEP=7*864e5;
function removeRadar(){
  const p=P(),R=radars(p);if(R.length<2){closeSheet();return;}
  const cur=p.ar,idx=R.findIndex(r=>r.id===cur),keys=baseJobs().filter(j=>radarOf(j,p)===cur).map(j=>j.key);
  useRadar(R.find(r=>r.id!==cur).id);const obj=p.radars.find(r=>r.id===cur);
  p.radars=p.radars.filter(r=>r.id!==cur);p.dropped=[...new Set([...(p.dropped||[]),...keys])];
  p.radarsGone=[...(p.radarsGone||[]).filter(g=>Date.now()-g.at<RADAR_KEEP),{r:obj,at:Date.now(),idx,keys}];
  if(p.onbPend===cur)p.onbPend=null;
  saveProf();closeSheet();st.day="";st.unseen=false;render();
  toast(keys.length?"Радар и его вакансии удалены":"Радар удалён",false,{label:"Вернуть",fn:()=>restoreRadar(cur)});
}
function restoreRadar(id){
  const p=P(),g=(p.radarsGone||[]).find(x=>x.r&&x.r.id===id);if(!g)return;
  if(radars(p).length>=RADAR_MAX){toast(`Больше ${RADAR_MAX} радаров не бывает`);return;}
  p.radars.splice(Math.min(g.idx,p.radars.length),0,g.r);p.radarsGone=p.radarsGone.filter(x=>x!==g);
  const back=new Set(g.keys||[]);p.dropped=(p.dropped||[]).filter(k=>!back.has(k));
  useRadar(id);saveProf();render();toast("Радар вернулся вместе с вакансиями");
}
