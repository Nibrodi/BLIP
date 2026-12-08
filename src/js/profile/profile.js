/* Профиль: прогресс, магазин, друзья, аккаунты */
let ptab="progress";
function renderProfile(){
  const e=economy(),p=P(),code="invite-"+hash(acc+(p.name||"x")).slice(1,7);
  const accBtn=(a,lab,sub)=>{const pr=profs[a],ea=economy(a);return `<button class="acc" data-acc="${a}" aria-pressed="${acc===a}"><span class="row"><span class="av fc">${faceSVG(faceSeed(pr,a),30)}</span><b>${lab}</b></span><small>${esc(pr.name||sub)}, ${ea.coins} монет</small></button>`;};
  const tabs=`<div class="seg ptabs" role="group" aria-label="Раздел профиля">${[["progress","Прогресс"],["shop","Магазин"],["friends","Друзья"]].map(([k,l])=>`<button data-ptab="${k}" aria-pressed="${ptab===k}">${l}</button>`).join("")}</div>`;
  const pct=e.to?Math.round((e.xp-e.from)/(e.to-e.from)*100):100,next=e.to?LEVELS[e.li+1][1]:"";
  let body="";
  if(ptab==="progress")body=`<div class="lvl">
    <div class="lvtop">${ico("trophy",56)}<div><small>Уровень ${e.li+1} из ${LEVELS.length}</small><b>${esc(e.level)}</b></div><button class="lvc" data-ptab="shop" aria-label="${e.coins} монет, открыть магазин"><i class="coin"></i>${e.coins}</button></div>
    <div class="lvbar" role="progressbar" aria-label="До следующего уровня" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
    <div class="lvsub"><span>${e.xp} опыта</span><span>${e.to?`до «${esc(next)}» ещё ${e.to-e.xp}`:"Максимальный уровень"}</span></div>
    <button class="lvinv" data-ptab="friends">${ico("gift",40)}<span><b>Позови друга в Блип</b><small>+50 монет тебе и другу</small></span><span class="go">${li("arrow",16)}</span></button></div>
    ${searchHistory(P())}
    <h3 class="sh">Ачивки ${e.unlocked.length} из ${ACH.length}</h3>
    <div class="achs">${ACH.map(a=>{const on=e.unlocked.includes(a);return `<div class="ach ${on?"on":""}"><span class="ic">${medal(a[1],on)}</span><b>${esc(a[2])}</b><span>${esc(a[3])}, +${a[4]}</span></div>`;}).join("")}</div>
    <h3 class="sh">Настройки</h3><div class="row"><button class="btn ghost" data-sheet="resume">Резюме</button><button class="btn ghost" data-sheet="countries">Должности и страны</button><button class="btn ghost" data-sheet="schedule">Автопоиск</button><button class="btn ghost" id="reonb">Знакомство заново</button></div>
    <h3 class="sh">Аккаунт</h3><div class="accs">${accBtn("personal","Личный","Катерина")}${accBtn("test","Тестовый","Новый пользователь")}</div>${acc==="test"?`<div class="row" style="margin-top:10px"><button class="btn ghost" id="wipe">Сбросить тестовый</button></div>`:""}`;
  else if(ptab==="shop")body=`<div class="between" style="margin-top:4px"><span class="small muted">Монетки дают за отклики, собеседования, офферы, ачивки и друзей</span><span class="price"><i class="coin"></i>${e.coins}</span></div>
  <h3 class="sh">Скины радара</h3><div class="shop">${SKINS.map(([id,name,desc,price])=>{const own=(p.owned||[]).includes(id);return `<div class="item"><span class="sw">${skinIco(id)}</span><div><b>${esc(name)}</b><span>${esc(desc)}</span></div>${p.skin===id?`<span class="small ok">Применён</span>`:own?`<button class="chip" data-skin="${id}">Применить</button>`:`<button class="chip" data-buy="${id}" data-price="${price}"><i class="coin"></i>${price}</button>`}</div>`;}).join("")}</div>
  <h3 class="sh">Полезное</h3><div class="shop">
    <div class="item"><span class="sw">${ico("bolt",52)}</span><div><b>Буст радара</b><span>Один поиск сразу, без паузы в 10 минут. Не сгорает, ждёт в запасе${p.boosts?`. Сейчас в запасе: ${p.boosts}`:""}</span></div><button class="chip" data-buy="boost" data-price="40"><i class="coin"></i>40</button></div>
    <div class="item"><span class="sw">${ico("lens",52)}</span><div><b>Глубокий разбор резюме</b><span>Правки с примерами строк</span></div><button class="chip" ${radars(p).length>1?'data-sheet="pickcv"':'data-sheet="resume" data-rt="fb"'}><i class="coin"></i>80</button></div>
    <div class="item"><span class="sw">${ico("mail",52)}</span><div><b>Сопроводительное письмо</b><span>Пишем в карточке вакансии, стоит ${cost(25)}</span></div><button class="chip" data-gofound>К вакансиям</button></div>
  </div>`;
  else body=`<div class="fhint">${ico("gift",56)}<div><b>+50 монет за друга</b><div class="small muted">Другу +50 сразу, тебе +50, когда друг пройдёт знакомство.</div></div></div>
  <form class="invf" id="invform"><label class="l" for="invname">Как зовут друга</label><div class="row"><input class="f" id="invname" maxlength="40" placeholder="Например, Маша" autocomplete="off" style="flex:1 1 200px"><button class="btn" type="submit">Создать ссылку</button></div></form>
  ${(p.invites||[]).length?`<h3 class="invh">Приглашения</h3>`:""}<div class="minis">${(p.invites||[]).slice().reverse().map(x=>{const i=p.invites.indexOf(x),c=code+hash(x.name+(x.at||"")).slice(1,3);
    if(invDel===i)return `<div class="inv del" role="group" aria-label="Удалить приглашение"><p>${esc(x.name)}: удалить приглашение?</p><div class="row"><button class="btn ghost sm" data-uninvno>Оставить</button><button class="btn sm danger" data-uninvok="${i}">Удалить</button></div></div>`;
    return `<div class="inv${i===p.invites.length-1&&Date.now()-(x.at||0)<6e4?" fresh":""}"><div class="mini" style="grid-template-columns:auto 1fr auto;cursor:default"><span class="av fc">${faceSVG("friend"+x.name,36)}</span><div><div class="role">${esc(x.name)}</div><div class="co">${x.joined?"Уже в Блипе, +50":"Ссылка ждёт, знакомство впереди"}</div></div><span class="invb">${!x.joined&&acc==="test"?`<button class="chip" data-join="${i}">Тест: пришёл</button>`:""}${x.joined?"":`<button class="ib" data-uninv="${i}" aria-label="Удалить приглашение: ${esc(x.name)}" title="Удалить">${li("trash",18)}</button>`}</span></div>${x.joined?"":`<div class="row invl"><input class="f" readonly value="${esc(APP_URL+"#"+c)}" aria-label="Ссылка-приглашение: ${esc(x.name)}"><button class="btn ghost sm" data-copy="invite" data-code="${c}" data-name="${esc(x.name)}">${li("copy",16)}Скопировать</button></div>`}</div>`;}).join("")}</div>`;
  const head=`<div class="phead"><button class="av fc xl" id="reface" aria-label="Новая мордочка" title="Новая мордочка">${faceSVG(faceSeed(p),60)}</button><div><b>${esc(p.name||"Без имени")}</b><small>${acc==="test"?"Тестовый аккаунт":"Личный аккаунт"}</small></div><button class="chip" id="reface2">${li("shuffle",16)}Новая мордочка</button></div>`;
  return sheetWrap(`<h2>Профиль</h2>${head}${tabs}${body}`,"tabbed");
}
