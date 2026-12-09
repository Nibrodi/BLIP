/* Найдено: фильтрация, карточки, renderFound() */
/* ---------- found ---------- */
const TAGS=[["ru","Русская команда"],["enok","Английский до B1"]];
/* format: any of the chosen ones; grade and domain likewise */
const FMT=[["remote","Удалёнка"],["hybrid","Гибрид"],["office","Офис"],["reloc","С релокацией"]];
const LVL=["Junior","Middle","Senior","Lead","Head","none"];
const DOM=[["fin","Финтех",/финтех|банк|плат[её]ж|BNPL|кошел|трейд|брокер|инвест|fintech|payment|e-money/i],["crypto","Крипта",/крипт|блокчейн|web3|майнинг|crypto|blockchain/i],["igaming","iGaming",/igaming|казино|беттинг|букмек|gambl|casino/i],["ecom","E-commerce",/e-?commerce|маркетплейс|ритейл|retail/i],["ai","AI",/\bAI\b|\bИИ\b|искусствен|нейросет|\bML\b|LLM/i],["saas","B2B и SaaS",/\bB2B\b|SaaS/i],["edu","Обучение",/обучен|edtech|образоват/i],["health","Медицина",/медицин|здоров|health|клиник/i],["travel","Путешествия",/travel|путешеств|туриз|отел|авиа/i]];
function lvlOf(r){return /head|director|директор|руководит|\bvp\b/i.test(r)?"Head":/lead|лид|ведущ|principal|staff/i.test(r)?"Lead":/senior|сеньор|старш|\bsr\b/i.test(r)?"Senior":/middle|мидл|\bmid\b/i.test(r)?"Middle":/junior|джун|младш|intern|стаж/i.test(r)?"Junior":"";}
const tagLabel=k=>k.startsWith("lv-")?(k==="lv-none"?"Грейд не указан":k.slice(3)):k.startsWith("dm-")?((DOM.find(d=>d[0]===k.slice(3))||[])[1]||k.slice(3)):((FMT.find(x=>x[0]===k)||TAGS.find(x=>x[0]===k)||[])[1]||k);
function filtered(){
  const q=st.q.toLowerCase();
  const list=myJobs().filter(j=>{
    if(st.tags.has("closed")!==isArchived(j))return false;
    if(st.tags.has("hidden")!==isHidden(j))return false;
    if(st.view==="fav"&&!isFav(j))return false;
    if(st.m&&j.m!==st.m)return false;
    for(const [t] of TAGS)if(st.tags.has(t)&&!j.t[t])return false;
    const fs=FMT.filter(([t])=>st.tags.has(t));if(fs.length&&!fs.some(([t])=>j.t[t]))return false;
    const ls=[...st.tags].filter(k=>k.startsWith("lv-"));if(ls.length&&!ls.includes("lv-"+(j.lv||"none")))return false;
    const ds=[...st.tags].filter(k=>k.startsWith("dm-"));if(ds.length&&!ds.some(k=>(j.dm||[]).includes(k.slice(3))))return false;
    if(st.country&&!inSel(j,[st.country]))return false;
    if(st.day!==""&&String(dayIdx(j))!==st.day)return false;
    if(st.unseen&&!unseen(j))return false;
    if(q&&!(j.c+" "+j.role+" "+j.dom+" "+j.fmt).toLowerCase().includes(q))return false;
    return true;});
  const rank={"Высокое":0,"Среднее":1,"Низкое":2};
  list.sort((x,y)=>st.sort==="new"?(y.add||"").localeCompare(x.add||"")||(rank[x.m]??3)-(rank[y.m]??3):(rank[x.m]??3)-(rank[y.m]??3)||(y.add||"").localeCompare(x.add||""));
  return list;
}
function swipeList(){const keep={m:st.m,country:st.country,day:st.day,unseen:st.unseen,q:st.q,view:st.view,tags:st.tags};Object.assign(st,{m:"",country:"",day:"",unseen:false,q:"",view:"feed",tags:new Set()});try{return filtered();}finally{Object.assign(st,keep);}}
function activeFilters(){const a=[];if(st.day!=="")a.push(["d",dayName(+st.day)]);if(st.unseen)a.push(["un","Не открытые"]);if(st.m)a.push(["m",MLL[st.m]||st.m]);for(const k of st.tags)if(k!=="closed"&&k!=="hidden")a.push(["t:"+k,tagLabel(k)]);if(st.country)a.push(["c",st.country]);if(st.tags.has("closed"))a.push(["t:closed","Архив"]);if(st.tags.has("hidden"))a.push(["t:hidden","Скрытые"]);return a;}
/* salary: "€3,400–5,100 gross в месяц" -> {amt:"3,4–5,1 тыс €",per:"/мес"}; raw text when there are no numbers */
function salShort(j){
  if(!j.hasSal)return null;
  const s=j.sal;
  const cur=/€|eur/i.test(s)?"€":/\$|usd/i.test(s)?"$":/₽|руб|rub/i.test(s)?"₽":/£|gbp/i.test(s)?"£":/₸|kzt|тенге/i.test(s)?"₸":/aed|дирх/i.test(s)?"AED":"";
  const kMul=/\d\s*[kк](?![а-яёa-z])/i.test(s);
  const nums=(s.match(/\d[\d\s,.  ]*\d|\d/g)||[]).map(x=>{x=x.trim();if(kMul&&/^\d+[.,]\d{1,2}$/.test(x))return parseFloat(x.replace(",","."))*1000;const n=+x.replace(/[\s,.  ]/g,"");return kMul&&n<1000?n*1000:n;}).filter(n=>n>=100);
  if(!nums.length)return {amt:s.replace(/ в месяц| gross| на руки/g,"").slice(0,22),per:"",raw:true};
  const a=nums.slice(0,2),thou=a.every(n=>n>=1000),k=n=>thou?String(Math.round(n/100)/10).replace(".",","):n.toLocaleString("ru-RU");
  const one=a.length<2||a[0]===a[1];
  const pre=one&&/(^|[\s(])от\s/i.test(s)?"от ":one&&/(^|[\s(])до\s/i.test(s)?"до ":"";
  const amt=pre+(one?k(a[0]):k(a[0])+"–"+k(a[1]))+(thou?" тыс":"")+(cur?" "+cur:"");
  const per=/месяц|в мес|month|\/mo\b/i.test(s)?"/мес":/в год|year|annual|годов/i.test(s)?"/год":/в час|hour|\/h\b/i.test(s)?"/час":"";
  return {amt,per};
}
function salTxt(j){const x=salShort(j);return x?x.amt+(x.per?"\u00a0"+x.per:""):"";}
function cardHTML(j){
  const s=effStatus(j),isNew=(j.add===today()||(P().justFound||[]).includes(j.key))&&!isClosed(j);
  const where=j.countries.slice(0,2).join(", ")||(j.t.remote?"Удалёнка":"");
  const un=unseen(j);
  return `<article class="${isArchived(j)?"closed":""}${un?" unseen":""}"><div class="card" role="button" tabindex="0" data-open="${j.key}"><div class="cov">${cover(j)}
    <div class="badge">${j.m?`<span class="pill">${meter(j.m)}${esc(mlab(j.m))}</span>`:""}${isNew?`<span class="pill new">Новое</span>`:""}${un?`<span class="pill un">${esc(unseenText(j))}</span>`:""}${waveOf(j)>=1&&waveOf(j)<9&&!isClosed(j)?`<span class="pill wave">${esc(waveName(waveOf(j)))}</span>`:""}${s!=="Новая"?`<span class="pill st">${esc(STL(s))}</span>`:""}</div>
    <button class="fav ${isFav(j)?"on":""}" data-fav="${j.key}" aria-label="${isFav(j)?"Убрать из избранного":"В избранное"}" aria-pressed="${isFav(j)}">${li("heart",18)}</button>${(x=>x?`<span class="salt${x.raw?" raw":""}" title="${esc(j.sal)}"><b>${esc(x.amt)}</b>${x.per?`<small>${x.per}</small>`:""}</span>`:"")(salShort(j))}</div>
    <div class="meta"><div class="role">${esc(j.role)}</div><div class="co"><span>${cw(j.c,where)}</span></div>${(x=>x?`<div class="msal">${esc(x.amt)}${x.per?`<small>${x.per}</small>`:""}</div>`:"")(salShort(j))}</div></div></article>`;
}
function gridHTML(list){
  if(st.tags.has("closed")||st.tags.has("hidden"))return `<div class="grid">${list.map(cardHTML).join("")}</div>`;
  const g=[[],[],[],[]];list.forEach(j=>g[dayIdx(j)].push(j));
  return g.map((l,i)=>l.length?`<section class="dayg">${st.day===""?`<h3 class="dayh">${dayName(i)} <span>${l.length}</span></h3>`:""}<div class="grid">${l.map(cardHTML).join("")}</div></section>`:"").join("");
}
function fopt(attr,on,label,n,kind){return `<button class="fopt ${kind}" ${attr} aria-pressed="${on}"><i aria-hidden="true"></i><span>${label}</span><small>${n}</small></button>`;}
/* filters: on the page at the left on a wide screen, in a pop-up on a phone. Few groups, counts next to each option, applied filters also shown as chips above the feed */
function filterPanel(){
  const all=myJobs(),open=all.filter(visible),af=activeFilters();
  const dayN=[0,1,2].map(i=>open.filter(j=>dayIdx(j)===i).length),mN=m=>open.filter(j=>j.m===m).length;
  const counts=COUNTRIES.map(c=>[c[0],open.filter(j=>inSel(j,[c[0]])).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  const cs=st.allC?counts:counts.slice(0,6);
  const hidN=all.filter(j=>isHidden(j)&&!isClosed(j)).length,arcN=all.filter(isArchived).length,tn=t=>open.filter(j=>j.t[t]).length;
  const fo=(attr,on,label,n,kind)=>fopt(attr,on,label,n,kind+(n||on?"":" z"));
  const lvN=LVL.map(l=>[l,open.filter(j=>(j.lv||"none")===l).length]).filter(([l,n])=>n||st.tags.has("lv-"+l));
  const dmN=DOM.map(d=>[d[0],d[1],open.filter(j=>(j.dm||[]).includes(d[0])).length]).filter(([k,,n])=>n||st.tags.has("dm-"+k)).sort((x,y)=>y[2]-x[2]);
  const moreOn=[...st.tags].filter(k=>/^(lv|dm)-/.test(k)||["ru","enok","hidden","closed"].includes(k)).length;
  return `<div class="fp">
  <div class="fph"><b>Фильтры</b>${af.length?`<button class="lnk" id="freset">Сбросить</button>`:""}</div>
  <div class="fg"><h4>Когда нашли</h4>${fo('data-day=""',st.day==="","Все дни",open.length,"rd")}${[0,1,2].map(i=>fo(`data-day="${i}"`,st.day===String(i),dayName(i),dayN[i],"rd")).join("")}</div>
  <div class="fg"><h4>Совпадение с резюме</h4>${fo('data-m=""',!st.m,"Любое",open.length,"rd")}${["Высокое","Среднее","Низкое"].map(m=>fo(`data-m="${m}"`,st.m===m,meter(m)+esc(mlab(m)),mN(m),"rd")).join("")}</div>
  ${counts.length?`<div class="fg"><h4>Страна</h4>${fopt('data-fc=""',!st.country,"Любая",open.length,"rd")}${cs.map(([c,k])=>fopt(`data-fc="${esc(c)}"`,st.country===c,esc(c),k,"rd")).join("")}${counts.length>6?`<button class="lnk fmore" data-allc>${st.allC?"Свернуть":"Ещё "+(counts.length-6)}</button>`:""}</div>`:""}
  <div class="fg"><h4>Формат</h4>${FMT.map(([t,l])=>fo(`data-t="${t}"`,st.tags.has(t),l,tn(t),"cb")).join("")}</div>
  <details class="fmx"${st.fmore||moreOn?" open":""}><summary><span>Грейд, язык и домен</span>${moreOn?`<b>${moreOn}</b>`:""}<i aria-hidden="true"></i></summary>
    ${lvN.length?`<div class="fg"><h4>Грейд</h4>${lvN.map(([l,n])=>fo(`data-t="lv-${l}"`,st.tags.has("lv-"+l),l==="none"?"Не указан":l,n,"cb")).join("")}</div>`:""}
    <div class="fg"><h4>Язык</h4>${fo('data-t="ru"',st.tags.has("ru"),"Русская команда",tn("ru"),"cb")}${fo('data-t="enok"',st.tags.has("enok"),"Английский до B1",tn("enok"),"cb")}</div>
    ${dmN.length?`<div class="fg"><h4>Домен</h4>${dmN.map(([k,l,n])=>fo(`data-t="dm-${k}"`,st.tags.has("dm-"+k),esc(l),n,"cb")).join("")}</div>`:""}
    <div class="fg arc"><h4>Архив</h4>${fopt('data-t="hidden"',st.tags.has("hidden"),"Скрытые мной",hidN,"cb")}${fopt('data-t="closed"',st.tags.has("closed"),`Старше ${LIFE_DAYS} дней и закрытые`,arcN,"cb")}</div>
  </details>
  </div>`;
}
function renderFound(){
  const all=myJobs(),open=all.filter(visible),hidN=all.filter(j=>isHidden(j)&&!isClosed(j)).length;
  const inproc=all.filter(j=>APPLIED.slice(0,3).includes(effStatus(j))).length,favN=all.filter(isFav).length,af=activeFilters();
  let body;
  if(!all.length)body=jobs.length?`<div class="empty">${ico("radar",72)}<strong>Радар ещё не включали</strong>Выбери страны и включи радар<div style="margin-top:18px"><button class="btn" data-tab="radar">К радару</button></div></div>`:loadFail?`<div class="empty">${ico("radar",72)}<strong>Не получилось загрузить вакансии</strong>Проверь интернет и попробуй ещё раз<div style="margin-top:18px"><button class="btn" id="reload">Обновить</button></div></div>`:`<div class="grid" aria-busy="true" aria-label="Загружаю вакансии">${'<div class="card sk"><div class="cov"></div><div class="meta"><i></i><i></i></div></div>'.repeat(6)}</div>`;
  else if(st.view==="board")body=`<div class="board">${BOARD.map(([k,label])=>{const items=all.filter(j=>k==="fav"?isFav(j)&&effStatus(j)==="Новая":effStatus(j)===k);return `<section class="col"><h3>${esc(label)} <span class="muted">${items.length}</span></h3>${items.map(j=>`<button class="mini" data-open="${j.key}"><div class="cov">${cover(j)}</div><div><div class="role">${esc(j.role)}</div><div class="co">${esc(j.c)}</div></div></button>`).join("")||`<div class="none">${k==="fav"?"Жми сердечко на карточке, чтобы отложить":"Пока пусто"}</div>`}</section>`;}).join("")}</div>`;
  else{const list=filtered(),lay=st.view==="fav"&&st.layout==="swipe"?"grid":st.layout==="list"?"grid":st.layout;const tail=hidN&&!st.tags.has("hidden")?`<div class="tail"><button class="lnk" data-t="hidden">Скрытые (${hidN})</button></div>`:"";body=lay==="swipe"&&!st.tags.has("hidden")?deckHTML(list)+tail:list.length?gridHTML(list)+tail:(()=>{const bare=!af.length&&!st.q,e=st.view==="fav"&&bare?["heart","В избранном пусто","Жми сердечко на карточке, чтобы отложить",""]:bare?["radar","Свежих вакансий нет",`Найденные живут ${LIFE_DAYS} дня, потом уходят в архив. Новые принесёт следующий поиск радара.`,`<button class="btn ghost" data-t="closed">Открыть архив</button>`]:["lens","Ничего не нашлось","Сними пару фильтров или поменяй запрос",af.length?`<button class="btn ghost" id="freset">Сбросить фильтры</button>`:st.q?`<button class="btn ghost" id="qreset">Очистить поиск</button>`:""];return `<div class="empty">${ico(e[0],72)}<strong>${e[1]}</strong>${e[2]}${e[3]?`<div style="margin-top:18px">${e[3]}</div>`:""}</div>`;})()+tail;}
  const label=acc==="personal"?(source==="live"?`Синхронизировано в ${syncAt?hhmm(syncAt):""}`:"Снимок таблицы"):"Тестовый аккаунт, демо из общей базы";
  const viewNav=`<div class="wrap fview"><div class="lay" role="group" aria-label="Вид ленты">${[["grid","Галерея","apps"],["swipe","Свайпы","swipe"]].map(([k,l,ic])=>`<button data-lay="${k}" aria-pressed="${st.layout===k}">${li(ic,18)}<span>${l}</span></button>`).join("")}</div></div>`;
  if(st.layout==="swipe"&&all.length)return viewNav+`<div class="wrap fswipe">${deckHTML(swipeList())}</div>`;
  const freshN=open.filter(j=>dayIdx(j)===0).length,hiN=open.filter(j=>j.m==="Высокое").length,unN=open.filter(unseen).length,side=st.view!=="board";
  const mini=(cls,n,lab,ic)=>`<div class="fmi ${cls}" role="listitem"><b>${n}</b><span>${lab}</span><i aria-hidden="true">${ic}</i></div>`;
  const pin=af;
  return `${viewNav}<div class="wrap fhead">${radars(P()).length>1?radarTabs():""}<div class="fbento">
    <div class="fbig"><div class="fbt"><h2>Найдено</h2><p class="fsum">Вакансии за ${plural(LIFE_DAYS,"день","дня","дней")}</p>${syncErr&&acc==="personal"?`<p class="ferr">${esc(syncErr)}</p>`:""}</div>
    <div class="fbn"><b>${open.length}</b><span>${plural(open.length,"вакансия","вакансии","вакансий").replace(/^\d+ /,"")}<br>в ленте</span></div>${fRings()}${foundArt()}</div>
    <div class="fminis" role="list">${mini("lime",freshN?"+"+freshN:"0",`<em class="dk">новых </em>сегодня`,li("sparkles",18))}${mini("",hiN,`<em class="dk">подходят </em>под резюме`,meter("Высокое"))}${mini("hot",unN,`<em class="dk">ещё </em>не открыты`,li("alarm-clock",18))}${mini("hot",favN,"в избранном",li("heartf",18))}</div>
  </div></div>
  <div class="bar"><div class="wrap">
    <div class="frow"><div class="seg" role="group" aria-label="Раздел">${[["feed","Все",open.length],["fav","Избранное",favN],["board","Отклики",inproc]].map(([v,l,n])=>`<button data-v="${v}" aria-pressed="${st.view===v}">${l} <span class="n">${n}</span></button>`).join("")}</div><label class="search">${li("search",18)}<input id="q" type="search" placeholder="Компания, роль" value="${esc(st.q)}" autocomplete="off" aria-label="Фильтр найденного"></label>
      <button class="fbtn" data-sheet="filters">${li("sliders",18)}<span class="fbl">Фильтры</span>${pin.length?`<b>${pin.length}</b>`:""}</button></div>
    ${pin.length&&st.view!=="board"?`<div class="row hs">${pin.map(([k,l])=>`<button class="chip on" data-rm="${k}" aria-label="Убрать фильтр ${esc(l)}">${esc(l)} ×</button>`).join("")}</div>`:""}
  </div></div><div class="wrap flay ${side?"":"noside"}"><div class="fmain">${body}</div>${side?`<aside class="fside" aria-label="Фильтры">${filterPanel()}</aside>`:""}</div>`;
}

