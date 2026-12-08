/* Главная: радар, точки, луч, превью, правая колонка, renderRadar() */
/* ---------- radar ---------- */
function blips(){
  const p=P(),sel=p.countries||[];
  const list=acc==="personal"?myJobs().filter(j=>visible(j)&&inSel(j,sel)):myJobs().filter(visible);
  return list.slice(0,80).map(j=>{
    let h=0;for(const ch of j.key)h=(h*33+ch.charCodeAt(0))%100000;
    const ang=(h%360)*Math.PI/180;const band={"Высокое":[.27,.48],"Среднее":[.53,.73]}[j.m]||[.78,.95];
    const r=(band[0]+((h>>3)%100)/100*(band[1]-band[0]))*186;
    return {j,h,x:200+Math.cos(ang)*r,y:200+Math.sin(ang)*r,c:j.m==="Высокое"?"var(--d1)":j.m==="Среднее"?"var(--d2)":"var(--d3)",fresh:!mark(j).seen&&effStatus(j)==="Новая"&&(dayIdx(j)===0||j.add===today()||(p.justFound||[]).includes(j.key))};
  });
}
/* the server search after a manual run: on while it goes (until rows arrive or 35 min), then a short "done" card */
function runState(){const p=P(),at=p.runAt;if(acc!=="personal"||!at||scanning)return null;const now=Date.now(),el=now-at,e=runEnd[p.ar||"r1"];
  const got=e&&e.at===at?e.n:0;
  if(e&&e.at===at&&e.done)return now-e.t<15*60000?{done:true,n:e.n,t:e.t}:null;
  if(el<SEARCH_MS)return {on:true,el,n:got};if(el<SEARCH_MS+15*60000)return {done:true,n:got,t:got?e.t:at};return null;}
/* is this radar's own server search still going (for its tab) */
function radarSearching(r,p=P()){if(acc!=="personal")return false;const at=r.id===p.ar?p.runAt:r.runAt,e=runEnd[r.id];return !!at&&Date.now()-at<SEARCH_MS&&!(e&&e.at===at&&e.done);}
function runMin(el){const m=Math.floor(el/60000);return m<1?"только что начал":"идёт "+m+" мин";}
function runBox(rs){if(!rs)return "";
  if(rs.on){const fr=Math.min(.96,Math.max(.03,rs.el/RUN_TYP));return `<div class="runbox" role="status"><div class="rbh"><span class="rspin" aria-hidden="true"></span><b>${rs.n?"Уже +"+plural(rs.n,"вакансия","вакансии","вакансий")+", ищет дальше":"Радар ищет вакансии"}</b><span class="rbt" id="runel">${runMin(rs.el)}</span></div><div class="rprog" aria-hidden="true"><i style="animation-delay:-${(rs.el/1000).toFixed(1)}s;--p:${fr.toFixed(3)}"></i></div><p>${rs.el<RUN_TYP?"Обычно это 10–20 минут. Можно закрыть приложение, новые вакансии появятся здесь сами.":"Сегодня дольше обычного. Новые вакансии появятся здесь сами."}</p></div>`;}
  return `<div class="runbox done" role="status"><div class="rbh"><span class="rok" aria-hidden="true">${li("check",14)}</span><b>${rs.n?"Поиск закончен: +"+plural(rs.n,"вакансия","вакансии","вакансий"):"Новых вакансий нет"}</b><span class="rbt">${rs.n?"в "+hhmm(rs.t):"искал с "+hhmm(rs.t)}</span></div>${rs.n?`<button class="lnk" data-tab="found">Смотреть ${li("arrow",16)}</button>`:`<p>Если что-то найдётся позже, появится здесь.</p>`}</div>`;}
setInterval(()=>{const e=document.getElementById("runel");if(e&&P().runAt)e.textContent=runMin(Date.now()-P().runAt);},30000);
Object.assign(LN,{check:"<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>"});
function beam(seek){const d=scanning?2.4:seek?4:8;const dl=((Date.now()%(d*1000))/1000).toFixed(2);return `<i class="beam" aria-hidden="true" style="-webkit-animation-duration:${d}s;animation-duration:${d}s;-webkit-animation-delay:-${dl}s;animation-delay:-${dl}s"></i>`;}
function radarSVG(small){
  const b=small?[]:blips();
  return `<svg viewBox="0 0 400 400" aria-hidden="${small?"true":"false"}" role="${small?"presentation":"group"}" aria-label="Радар: ${b.length} целей">
  <defs><linearGradient id="sw${small?1:0}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--rf,var(--rs))" stop-opacity="0"/><stop offset="1" stop-color="var(--rf,var(--rs))" stop-opacity=".32"/></linearGradient></defs>
  ${small?"":`<defs><radialGradient id="zin"><stop offset="0" style="stop-color:var(--d1);stop-opacity:.3"/><stop offset=".55" style="stop-color:var(--d1);stop-opacity:.12"/><stop offset="1" style="stop-color:var(--d1);stop-opacity:.04"/></radialGradient></defs><g class="zones" aria-hidden="true"><circle cx="200" cy="200" r="116.5" fill="none" style="stroke:var(--d2)" stroke-opacity=".12" stroke-width="47"/><circle cx="200" cy="200" r="93" fill="url(#zin)"/></g>`}
  ${[186,140,93,47].map(r=>`<circle cx="200" cy="200" r="${r}" fill="none" stroke="var(--rl)" stroke-width="1.5"/>`).join("")}
  ${small?"":`<circle cx="200" cy="200" r="93" fill="none" style="stroke:var(--d1)" stroke-opacity=".45" stroke-width="1.5"/><circle cx="200" cy="200" r="140" fill="none" style="stroke:var(--d2)" stroke-opacity=".3" stroke-width="1.5"/>`}
  <path d="M200 14V386M14 200H386" stroke="var(--rl)" stroke-width="1.2"/>
  <g class="rticks" aria-hidden="true">${Array.from({length:72},(_,i)=>{const a=i*5*Math.PI/180,l=i%6?6:13,R=186;return `<path d="M${(200+R*Math.sin(a)).toFixed(1)} ${(200-R*Math.cos(a)).toFixed(1)}L${(200+(R-l)*Math.sin(a)).toFixed(1)} ${(200-(R-l)*Math.cos(a)).toFixed(1)}"/>`;}).join("")}${Array.from({length:12},(_,i)=>{const a=i*30*Math.PI/180;return `<text x="${(200+160*Math.sin(a)).toFixed(1)}" y="${(200-160*Math.cos(a)+3.5).toFixed(1)}">${String(i*30).padStart(3,"0")}</text>`;}).join("")}</g>

  <g class="sweep"><path d="M200 200 L200 14 A186 186 0 0 1 361 107 Z" fill="url(#sw${small?1:0})"/><path d="M200 200 L361 107" stroke="var(--rs)" stroke-width="2.5" stroke-linecap="round"/></g>
  ${b.map(o=>`<g class="blip${o.j.key===popKey?" pop":""}${o.j.key===peek?" on":""}" data-peek="${o.j.key}" tabindex="0" role="button" aria-label="${esc(o.j.role+", "+o.j.c)}">${o.fresh?(dl=>`<circle class="nring" cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="8" style="animation-delay:${dl}s"/><circle class="nring n2" cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="8" style="animation-delay:${(dl-1.2).toFixed(2)}s"/>`)(-(((Date.now()+o.h*7)%2400)/1000)):""}<circle class="bdot${o.fresh?" new":""}" cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="${o.fresh?8:6.5}" fill="${o.c}" stroke="#fff" stroke-width="2"/><circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="20" fill="transparent"/></g>`).join("")}
  <circle cx="200" cy="200" r="6" fill="var(--rs)"/></svg>`;
}
const PIN=`<svg class="pin" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 11s3.8-3.5 3.8-6.3a3.8 3.8 0 0 0-7.6 0C2.2 7.5 6 11 6 11z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="6" cy="4.7" r="1.3" fill="currentColor"/></svg>`;
/* company and place without a dot between them: the place gets a pin */
function cw(c,w){return esc(c)+(w?`<span class="cw">${PIN}${esc(w)}</span>`:"");}
const cost=n=>`<span class="cost"><i class="coin"></i>${n}</span>`;
function miniRow(j){return `<button class="mini" data-open="${j.key}"><div class="cov">${cover(j)}</div><div><div class="role">${esc(j.role)}</div><div class="co">${cw(j.c,j.countries[0]||"")}</div></div><i class="m" style="background:${MATCH_C[j.m]||"#aaa"}"></i></button>`;}
function fixLI(x){
  const m=String(x).split(/\s*(?:→|->)\s*/),cut=t=>t.replace(/^(было|стало)\s*:\s*/i,"").replace(/^[«"“„]+|[»"”]+$/g,"").trim();
  if(m.length===2&&cut(m[0])&&cut(m[1]))return `<li class="fx2"><span class="was">${esc(cut(m[0]))}</span><span class="now">${esc(cut(m[1]))}</span></li>`;
  return `<li>${esc(x)}</li>`;
}
function fbHTML(f){
  if(!f)return "";
  const sc=Math.max(0,Math.min(100,+f.score||0)),verdict=sc>=75?"Сильное резюме":sc>=55?"Хорошая база":"Есть что усилить";
  const sec=(cls,ic,t,inner)=>`<section class="fbs ${cls}"><h4><i aria-hidden="true">${ic}</i>${t}</h4>${inner}</section>`;
  return `<div class="fb"><div class="fbh"><div class="ring" style="--p:${sc}"><span>${esc(f.score)}</span></div><div><small>${f.local?"Быстрая проверка":f.deep?"Глубокий разбор":"Разбор резюме"}</small><b>${verdict}</b>${f.summary?`<p>${esc(f.summary)}</p>`:""}</div></div>
  ${f.strengths&&f.strengths.length?sec("good","✓","Что уже сильно",`<ul>${f.strengths.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`):""}
  ${f.fixes&&f.fixes.length?sec("fix",f.fixes.length,"Что поправить",`<ol>${f.fixes.map(fixLI).join("")}</ol>`):""}
  ${f.portfolio?sec("pf","◎","Портфолио",`<p>${esc(f.portfolio)}</p>`):""}
  ${f.roles&&f.roles.length?sec("rl","↗","Куда откликаться",`<div class="cl">${f.roles.map(x=>`<span>${esc(x)}</span>`).join("")}</div>`):""}
  ${f.keywords&&f.keywords.length?sec("kw","#","Слова для поиска",`<div class="cl">${f.keywords.map(x=>`<span>${esc(x)}</span>`).join("")}</div>`):""}</div>`;
}
function peekHTML(){
  const j=jobs.find(x=>x.key===peek);if(!j)return "";
  const where=j.countries.slice(0,2).join(", ")||(j.t.remote?"Удалёнка":"");
  return `<div class="peek" role="dialog" aria-label="${esc(j.role)}"><button class="px" data-peekx aria-label="Закрыть">×</button>
  <div class="pk"><div class="cov">${cover(j)}</div><div><b>${esc(j.role)}</b><span>${cw(j.c,where)}</span></div></div>
  <div class="pm">${meter(j.m)}<span>${esc(MLL[j.m]||"")}</span>${j.hasSal?`<em>${esc(salTxt(j))}</em>`:""}</div>
  <div class="pb"><button class="btn" data-open="${j.key}">Подробнее</button><button class="ib ${isFav(j)?"on":""}" data-fav="${j.key}" aria-label="${isFav(j)?"Убрать из избранного":"В избранное"}">${li("heart",18)}</button></div></div>`;
}
function renderRadar(){
  const p=P(),sel=p.countries||[],b=blips();
  const cooling=acc==="personal"&&p.runAt&&Date.now()-p.runAt<COOLDOWN;
  const last=p.runAt||(radars(p).length<2?p.lastScan:0);
  const fresh=myJobs().filter(visible).sort((x,y)=>(y.add||"").localeCompare(x.add||"")||({"Высокое":0,"Среднее":1}[x.m]??2)-({"Высокое":0,"Среднее":1}[y.m]??2)).slice(0,4);
  const capped=acc==="personal"&&p.runDay===today()&&(p.runN||0)>=RUN_CAP;
  const rs=runState(),seek=!!(rs&&rs.on);
  const label=scanning?(radars(p).length>1?`Ищет «${radarName(radars(p).find(r=>r.id===p.ar)||{},p)}»…`:"Радар ищет…"):capped?"Лимит поисков на сегодня":cooling?(p.boosts?"Искать сейчас с бустом":"Следующий поиск в "+hhmm(p.runAt+COOLDOWN)):p.focus?"Искать «"+esc(p.focus.slice(0,22))+"»":"Включить радар";
  const rl=p.roles||[],rtxt=rl.length?rl[0]+(rl.length>1?" и ещё\u00a0"+(rl.length-1):""):"";
  const where=sel.length||rl.length?`<span>Ищем:</span> <b>${esc([rtxt,sel.slice(0,2).join(", ")+(sel.length>2?" и ещё "+(sel.length-2):"")].filter(Boolean).join(", "))}</b>`:`<b>Выбери должности и страны</b>`;
  const e=economy(),open=myJobs().filter(visible),freshN=open.filter(j=>j.add===today()||(p.justFound||[]).includes(j.key)).length;
  const pct=e.to?Math.max(4,Math.round((e.xp-e.from)/(e.to-e.from)*100)):100;
  const bento=`<div class="bento"><button class="tile lime" data-tab="found"><span class="tl">Улов</span><span class="go" aria-hidden="true">${li("arrow",18)}</span><strong>${freshN?"+"+freshN:open.length}</strong><span class="ts">${freshN?"новых сегодня":plural(open.length,"вакансия","вакансии","вакансий").replace(/^\d+ /,"")+" в ленте"}</span></button><button class="tile lilac" data-lvl><span class="tl">Уровень ${e.li+1}</span><strong>${esc(e.level)}</strong><span class="tbar"><i style="width:${pct}%"></i></span><span class="ts">${e.to?`${e.xp} из ${e.to} опыта`:"Высший уровень"}</span></button></div>`;
  const cs=p.countries||[],fm=p.formats||[];
  const rq=`<div class="rq"><div class="rqh"><b>Что ищет радар</b>${radars(p).length>1?`<button class="lnk rmr" data-sheet="rmradar">Удалить радар</button>`:""}</div>
    <div class="rqg"><button class="rqc" data-sheet="roles"><small>Должности</small><b>${esc(rtxt||p.role||"Любая")}</b></button><button class="rqc" data-sheet="geo"><small>Страны</small><b>${esc(geoText(cs))}</b>${geoDots(cs)}</button><button class="rqc" data-sheet="formats"><small>Формат</small><b>${esc(fm.length?fm.join(", "):"Любой")}</b></button><button class="rqc" data-sheet="schedule"><small>Автопоиск</small><b>${esc(schedText(p))}</b></button><button class="rqc rqres${p.resume?"":" need"}" data-sheet="resume"><small>Резюме</small><b>${p.resume?esc(p.resume.name):"Не загружено"}</b>${p.resume?"":`<span class="rqgo">Загрузить${stats().resume?"":`<em class="trw"><i class="coin"></i>+20</em>`}</span>`}</button></div>
    </div>`;
  const rqs=`<form class="rqin rqs" id="rqform" role="search">${li("search",18)}<input id="rqq" maxlength="120" enterkeyhint="done" placeholder="Что ищем? Например, финтех или Дубай" value="${esc(p.focus||"")}" aria-label="Что ищет радар">${p.focus?`<button type="button" class="rqx" id="rqclear" aria-label="Убрать уточнение">×</button>`:""}</form>`;
  const task="";
  let cv="";
  if(!p.resume)cv="";
  else if(p.feedback)cv=`<button class="nudge bnr" data-sheet="resume" data-rt="fb"><span class="bt"><b>Разбор резюме</b><span class="small muted">${esc(p.feedback.fixes&&p.feedback.fixes[0]?"Главное: "+p.feedback.fixes[0]:p.feedback.summary)}</span><span class="pill">Открыть</span></span>${bart("file-user","p")}</button>`;
  else cv=`<button class="nudge bnr" data-sheet="resume" data-rt="fb"><span class="bt"><b>Резюме загружено</b><span class="small muted">${esc(p.resume.name)}, разбора ещё нет</span><span class="pill">Разобрать</span></span>${bart("sparkles","v")}</button>`;
  return `<div class="wrap rgrid${task?" has-task":""}">${task}${radarTabs()}
  <section class="rleft">
    <div class="hero"><div class="htop"><span>${esc((d=>d[0].toUpperCase()+d.slice(1))(new Date().toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"})))}</span><span class="hrt">${!cookieOpen()&&P().onboarded?`<button class="mcook" id="mcook" aria-label="Печенька с предсказанием"><span class="mcs" style="animation-delay:${-(Date.now()%5000)/1000}s">${cookieSVG(34)}</span><em style="animation-delay:${-(Date.now()%5000)/1000}s">открой меня</em></button>`:""}${p.boosts?`<span class="hboost" title="Буст: один поиск без паузы в 10 минут, не сгорает">${li("bolt",14)}<span class="hbw">Буст</span>${p.boosts>1?" ×"+p.boosts:""}</span>`:""}<span class="hst ${scanning||seek?"on":""}"><i></i>${scanning||seek?"Ищет":"Готов"}</span></span></div><div class="radar ${esc(p.skin||"classic")} ${scanning?"scanning":""} ${seek?"seeking":""}" id="radar" ${seek?`style="--rph:-${((Date.now()%3200)/1000).toFixed(2)}s"`:""}>${skinDeco(p.skin)}${radarSVG(false)}${beam(seek)}${peek&&!scanning?peekHTML():""}<div class="rcap">${scanning?`<strong id="gs">${game?game.score:0}</strong>${game&&game.mode==="scam"?"угадано":"поймано офферов"}`:seek?(b.length?`<strong>${b.length}</strong>на радаре, ищет ещё`:`<span class="rspin" aria-hidden="true"></span>ищет вакансии`):`<strong>${b.length}</strong>${b.length?"на радаре":"пока пусто"}`}</div></div>
    <div class="cta"><button class="btn big wide" id="scan" ${scanning||capped||cooling&&!p.boosts?"disabled":""}>${label}</button>
      ${runBox(rs)}<div class="msg" id="scanmsg">${esc(busy)}</div>${rs?"":`<div class="hlast">${last?"Последний поиск в "+hhmm(last):"Радар ещё не включали"}</div>`}</div></div>
  </section>
  <section class="rright">
    ${waveBlock(p)}
    ${rqs}
    ${rq}
    ${bento}
    ${cv}
    <div class="blk plain"><div class="between"><h3>Свежие вакансии</h3>${fresh.length?`<button class="lnk" data-tab="found">Все ${myJobs().filter(visible).length}</button>`:""}</div>
      ${fresh.length?`<div class="hscroll">${fresh.map(cardHTML).join("")}</div>`:`<div class="muted small" style="margin-top:6px">Включи радар, и здесь появятся первые вакансии.</div>`}</div>
  </section></div>`;
}

