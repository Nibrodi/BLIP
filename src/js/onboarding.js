/* Онбординг: 5 шагов */
/* ---------- onboarding ---------- */
function renderOnb(){
  const O=$("#onb");const p=P();
  if(p.onboarded&&!onbRadar){O.innerHTML="";document.body.style.overflow="";return;}
  document.body.style.overflow="hidden";
  const dots=`<div class="steps">${[0,1,2,3,4].map(i=>`<i class="${i<=onbStep?"on":""}"></i>`).join("")}</div>`;
  let h="";
  if(onbStep===0&&onbRadar)h=`<h2>Кого ищем</h2><p class="muted">Настроим радар с нуля, как для нового человека: своё резюме, должности и страны.</p>
    <label class="l" for="orole">Должность</label><input class="f" id="orole" maxlength="60" placeholder="Product Manager, Data Analyst" value="${esc(p.role)}">
    <label class="l">Уровень</label><div class="chips" id="olevel">${["Junior","Middle","Senior","Lead"].map(x=>`<button class="chip" data-lv="${x}" aria-pressed="${p.level===x}">${x}</button>`).join("")}</div>
    <label class="l">Формат</label><div class="chips" id="ofmt">${["Удалёнка","Релокация","Офис","Гибрид"].map(x=>`<button class="chip" data-fm="${x}" aria-pressed="${(p.formats||[]).includes(x)}">${x}</button>`).join("")}</div>`;
  else if(onbStep===0)h=`<div class="hello"><div class="radar">${radarSVG(true)}${beam()}</div><div><h2>Привет! Это Блип</h2><div class="muted">Помогаем поменять работу: радар Блипа ищет вакансии по всему миру под твоё резюме. Знакомство займёт минуту.</div></div></div>
    ${inviteFrom?`<div class="panel" style="margin-bottom:14px"><b>Тебя позвал друг.</b> После знакомства получишь +50 монет.</div>`:""}
    <label class="l" for="oname">Как тебя зовут</label><input class="f" id="oname" maxlength="40" value="${esc(p.name)}" autocomplete="given-name">
    <label class="l" for="orole">Кем работаешь или хочешь работать</label><input class="f" id="orole" maxlength="60" placeholder="Product Designer, Backend-разработчик, PM" value="${esc(p.role)}">
    <label class="l">Уровень</label><div class="chips" id="olevel">${["Junior","Middle","Senior","Lead"].map(x=>`<button class="chip" data-lv="${x}" aria-pressed="${p.level===x}">${x}</button>`).join("")}</div>
    <label class="l">Формат</label><div class="chips" id="ofmt">${["Удалёнка","Релокация","Офис","Гибрид"].map(x=>`<button class="chip" data-fm="${x}" aria-pressed="${(p.formats||[]).includes(x)}">${x}</button>`).join("")}</div>`;
  else if(onbStep===1)h=`<h2>Резюме</h2><p class="muted">По нему радар понимает, что искать. Портфолио по желанию.</p>${resumeForm()}`;
  else if(onbStep===2)h=`<h2>Разбор резюме</h2><p class="muted">Что уже сильно и что поправить, глазами рекрутера.</p><div id="fbout">${p.feedback?fbHTML(p.feedback):`<div class="panel">${p.resume?"Читаю резюме…":"Резюме не загружено, разбор пропускаем. Вернуться к нему можно в профиле."}</div>`}</div>`;
  else if(onbStep===3)h=`<h2>Что и где ищем</h2><p class="muted">Можно выбрать несколько должностей и стран.</p>${rolesBlock()}<label class="l">Страны</label>${countryGrid(p.countries||[])}`;
  else h=`<div style="text-align:center"><div class="radar ${esc(p.skin)}" style="width:min(300px,70vw);margin:10px auto 30px">${skinDeco(p.skin)}${radarSVG(true)}${beam()}</div><h2>${onbRadar?`Радар «${esc(radarName(radars(p).find(r=>r.id===p.ar)||{},p))}» готов`:`Всё готово${p.name?", "+esc(p.name):""}`}</h2><p class="muted">${(p.countries||[]).length?plural(p.countries.length,"страна","страны","стран"):"Страны любые"}${p.resume?", резюме загружено":""}</p></div>`;
  const next=onbStep===4?`<button class="btn big" id="onbgo">Включить радар</button>`:`<button class="btn big" id="onbnext">${onbStep===1&&!P().resume?"Пропустить":"Дальше"}</button>`;
  O.innerHTML=`<div class="in"><div class="row" style="justify-content:space-between"><span class="logo"><span>${onbRadar?"Новый радар":"Знакомство"}</span></span><span class="small muted">${acc==="test"?"Тестовый аккаунт":"Личный аккаунт"}</span></div>${dots}${h}<div class="nav">${onbStep?`<button class="btn ghost" id="onbback">Назад</button>`:onbRadar?`<button class="btn ghost" id="onbskip">Настрою позже</button>`:"<span></span>"}${next}</div></div>`;
  if(onbStep===2&&p.resume&&!p.feedback)runFeedback(false);
}
function grabOnb(){
  const p=P();
  const n=$("#oname"),r=$("#orole");if(n)p.name=n.value.trim();if(r)p.role=r.value.trim();
  grabResume();saveProf();
}
function grabResume(){
  const p=P(),t=$("#cvtext"),f=$("#pf");
  if(t){const v=t.value.trim();if(v.length>=80&&(!p.resume||v!==p.resume.text.slice(0,6000))){p.resume={name:p.resume&&p.resume.text.startsWith(v.slice(0,200))?p.resume.name:"Текст из поля",text:v.slice(0,20000)};p.feedback=null;}}
  if(f){const v=f.value.trim();if(v!==p.portfolio){p.portfolio=/^https:\/\//.test(v)?v:v?"https://"+v.replace(/^\w+:\/\//,""):"";}}
}

