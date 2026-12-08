/* Найдено: фильтрация, карточки, renderFound() */
/* ---------- found ---------- */
const TAGS=[["fin","Финтех"],["lead","Lead"],["reloc","Релокация"],["remote","Удалёнка"],["ru","Русская команда"]];
function filtered(){
  const q=st.q.toLowerCase();
  const list=myJobs().filter(j=>{
    if(st.tags.has("closed")!==isArchived(j))return false;
    if(st.tags.has("hidden")!==isHidden(j))return false;
    if(st.view==="fav"&&!isFav(j))return false;
    if(st.m&&j.m!==st.m)return false;
    for(const [t] of TAGS)if(st.tags.has(t)&&!j.t[t])return false;
    if(st.country&&!inSel(j,[st.country]))return false;
    if(q&&!(j.c+" "+j.role+" "+j.dom+" "+j.fmt).toLowerCase().includes(q))return false;
    return true;});
  const rank={"Высокое":0,"Среднее":1,"Низкое":2};
  list.sort((x,y)=>st.sort==="new"?(y.add||"").localeCompare(x.add||"")||(rank[x.m]??3)-(rank[y.m]??3):(rank[x.m]??3)-(rank[y.m]??3)||(y.add||"").localeCompare(x.add||""));
  return list;
}
function activeFilters(){const a=[];if(st.m)a.push(["m",MLL[st.m]||st.m]);for(const [t,l] of TAGS)if(st.tags.has(t))a.push(["t:"+t,l]);if(st.country)a.push(["c",st.country]);if(st.tags.has("closed"))a.push(["t:closed","Архив"]);if(st.tags.has("hidden"))a.push(["t:hidden","Скрытые"]);return a;}
function cardHTML(j){
  const s=effStatus(j),isNew=(j.add===today()||(P().justFound||[]).includes(j.key))&&!isClosed(j);
  const where=j.countries.slice(0,2).join(", ")||(j.t.remote?"Удалёнка":"");
  return `<article class="${isArchived(j)?"closed":""}"><div class="card" role="button" tabindex="0" data-open="${j.key}"><div class="cov">${cover(j)}
    <div class="badge">${j.m?`<span class="pill">${meter(j.m)}${esc(mlab(j.m))}</span>`:""}${isNew?`<span class="pill new">Новое</span>`:""}${waveOf(j)>=1&&waveOf(j)<9&&!isClosed(j)?`<span class="pill wave">${esc(waveName(waveOf(j)))}</span>`:""}${s!=="Новая"?`<span class="pill st">${esc(s)}</span>`:""}</div>
    <button class="fav ${isFav(j)?"on":""}" data-fav="${j.key}" aria-label="${isFav(j)?"Убрать из избранного":"В избранное"}" aria-pressed="${isFav(j)}">${li("heart",18)}</button></div>
    <div class="meta"><div class="role">${esc(j.role)}</div><div class="co"><span>${esc(j.c)}${where?" · "+esc(where):""}</span>${j.hasSal?`<b>${esc(j.sal.replace(/ в месяц| gross| на руки/g,"").slice(0,18))}</b>`:""}</div></div></div></article>`;
}
function renderFound(){
  const all=myJobs(),open=all.filter(visible),hidN=all.filter(j=>isHidden(j)&&!isClosed(j)).length;
  const inproc=all.filter(j=>APPLIED.slice(0,3).includes(effStatus(j))).length,favN=all.filter(isFav).length,af=activeFilters();
  let body;
  if(!all.length)body=jobs.length?`<div class="empty">${ico("radar",72)}<strong>Радар ещё не включали</strong>Выбери страны и включи радар<div style="margin-top:18px"><button class="btn" data-tab="radar">К радару</button></div></div>`:`<div class="grid" aria-busy="true" aria-label="Загружаю вакансии">${'<div class="card sk"><div class="cov"></div><div class="meta"><i></i><i></i></div></div>'.repeat(6)}</div>`;
  else if(st.view==="board")body=`<div class="board">${BOARD.map(([k,label])=>{const items=all.filter(j=>k==="fav"?isFav(j)&&effStatus(j)==="Новая":effStatus(j)===k);return `<section class="col"><h3>${esc(label)} <span class="muted">${items.length}</span></h3>${items.map(j=>`<button class="mini" data-open="${j.key}"><div class="cov">${cover(j)}</div><div><div class="role">${esc(j.role)}</div><div class="co">${esc(j.c)}</div></div></button>`).join("")||`<div class="none">${k==="fav"?"Жми сердечко на карточке, чтобы отложить":"Пока пусто"}</div>`}</section>`;}).join("")}</div>`;
  else{const list=filtered(),lay=st.view==="fav"&&st.layout==="swipe"?"list":st.layout;const tail=hidN&&!st.tags.has("hidden")?`<div class="tail"><button class="lnk" data-t="hidden">Скрытые (${hidN})</button></div>`:"";body=lay==="swipe"&&!st.tags.has("hidden")?deckHTML(list)+tail:list.length?(lay==="list"?`<div class="list">${list.map(rowHTML).join("")}</div>`:`<div class="grid">${list.map(cardHTML).join("")}</div>`)+tail:(()=>{const bare=!af.length&&!st.q,e=st.view==="fav"&&bare?["heart","В избранном пусто","Жми сердечко на карточке, чтобы отложить",""]:bare?["radar","Свежих вакансий нет",`Найденные живут ${LIFE_DAYS} дня, потом уходят в архив. Новые принесёт следующий поиск радара.`,`<button class="btn ghost" data-t="closed">Открыть архив</button>`]:["lens","Ничего не нашлось","Сними пару фильтров или поменяй запрос",af.length?`<button class="btn ghost" id="freset">Сбросить фильтры</button>`:""];return `<div class="empty">${ico(e[0],72)}<strong>${e[1]}</strong>${e[2]}${e[3]?`<div style="margin-top:18px">${e[3]}</div>`:""}</div>`;})()+tail;}
  const label=acc==="personal"?(source==="live"?`Синхронизировано в ${syncAt?hhmm(syncAt):""}`:"Снимок таблицы"):"Тестовый аккаунт · демо из общей базы";
  const compact=st.layout==="swipe"&&st.view==="feed"&&!st.tags.has("hidden");
  const freshN=open.filter(j=>j.add===today()).length,hiN=open.filter(j=>j.m==="Высокое").length;
  return `<div class="wrap fhead ${compact?"compact":""}"><div class="fhero">${ico("radar",76)}<h2>Найдено ${open.length}</h2>
    <div class="fstats">${freshN?`<span class="new"><b>+${freshN}</b> сегодня</span>`:""}<span><i style="background:${MATCH_C["Высокое"]}"></i><b>${hiN}</b> подходят</span><span><b>${favN}</b> в избранном</span><span><b>${inproc}</b> в процессе</span></div>
    <div class="sync"><span class="dot ${source==="live"&&acc==="personal"?"live":""}"></span><span>${esc(label)}</span>${syncErr&&acc==="personal"?`<span>· ${esc(syncErr)}</span>`:""}${acc==="personal"?`<button id="refresh">Обновить</button><a href="${SHEET_URL}">Таблица ↗</a>`:""}</div></div></div>
  <div class="bar"><div class="wrap">
    <div class="row"><label class="search">${li("search",18)}<input id="q" type="search" placeholder="Фильтр списка: компания, роль" value="${esc(st.q)}" autocomplete="off" aria-label="Фильтр найденного"></label>
      <div class="lay" role="group" aria-label="Вид ленты">${[["grid","Галерея","apps"],["list","Список","list"],["swipe","Свайпы","swipe"]].map(([k,l,ic])=>`<button data-lay="${k}" aria-pressed="${st.layout===k}" aria-label="${l}" title="${l}">${li(ic,18)}</button>`).join("")}</div>
      <button class="fbtn" data-sheet="filters">${li("sliders",18)}Фильтры${af.length?`<b>${af.length}</b>`:""}</button></div>
    <div class="row between"><div class="seg" role="group" aria-label="Раздел">${[["feed","Все",open.length],["fav","Избранное",favN],["board","Отклики",inproc]].map(([v,l,n])=>`<button data-v="${v}" aria-pressed="${st.view===v}">${l} <span class="n">${n}</span></button>`).join("")}</div>
</div>
    ${af.length&&st.view!=="board"?`<div class="row hs">${af.map(([k,l])=>`<button class="chip on" data-rm="${k}" aria-label="Убрать фильтр ${esc(l)}">${esc(l)} ×</button>`).join("")}</div>`:""}
  </div></div><main class="wrap">${body}</main>`;
}

