/* Резюме: шторка «Резюме и портфолио» (вкладки Резюме и Разбор) */
function resumeForm(){
  const p=P();
  return `<label class="drop" id="drop"><input type="file" id="cv" accept=".pdf,.docx,.txt,.md,.rtf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"><b>${p.resume?"Заменить резюме":"Загрузить резюме"}</b><span class="small muted">PDF, Word или текстовый файл</span>${p.resume?`<div class="ok small" style="margin-top:6px">${esc(p.resume.name)}, ${plural(p.resume.text.length,"символ","символа","символов")}</div>`:""}</label>
  <details class="cvpaste"><summary>Нет файла? Вставь текст резюме</summary><textarea class="f" id="cvtext" rows="6" maxlength="20000" placeholder="Скопируй текст резюме из LinkedIn, hh.ru или документа"></textarea></details>
  <label class="l" for="pf">Ссылка на портфолио</label><input class="f" id="pf" type="url" inputmode="url" placeholder="https://behance.net/…" value="${esc(p.portfolio)}">
  <label class="drop" style="margin-top:10px;padding:14px"><input type="file" id="pffile" accept=".pdf,application/pdf"><b style="font-size:15px">${p.portfolioText?"Портфолио PDF загружено, заменить":"Или PDF портфолио"}</b></label>
  <div class="msg" id="cvmsg"></div>`;
}
let rtab="cv";
function renderPickCv(){const p=P();return sheetWrap(`<h2>Чьё резюме разобрать?</h2><p class="muted">У каждого радара своё резюме. Выбери, какое смотрим.</p>
  <div class="cvp">${radars(p).map(r=>{const cv=radarCv(r,p);return `<button class="cvr" data-cvr="${r.id}" aria-pressed="${r.id===p.ar}"><span class="cvi">${li("radar",20)}</span><span><b>${esc(radarName(r,p))}</b><small>${cv?esc(cv.name):"Резюме ещё нет, загрузим"}</small></span>${li("arrow",18)}</button>`;}).join("")}</div>`);}
function renderResume(){
  const p=P();
  const tabs=`<div class="seg ptabs" role="group" aria-label="Раздел">${[["cv","Резюме"],["fb","Разбор"]].map(([k,l])=>`<button data-rtab="${k}" aria-pressed="${rtab===k}">${l}</button>`).join("")}</div>`;
  const body=rtab==="cv"?`${resumeForm()}${p.resume?`<div class="row" style="margin-top:16px"><button class="btn" id="fbgo">${p.feedback?"Обновить разбор":"Получить разбор"}</button></div>`:""}`
    :`<div id="fbout">${p.feedback?fbHTML(p.feedback):`<div class="panel fbe"><b>${p.resume?"Разбора ещё нет":"Сначала загрузи резюме"}</b><span class="muted">${p.resume?"Покажу, что уже сильно и что поправить, глазами рекрутера.":"Разбор делается по резюме."}</span></div>`}</div>
    <div class="row" style="margin-top:16px">${p.resume?`<button class="btn" id="fbgo">${p.feedback?"Обновить разбор":"Получить разбор"}</button><button class="btn ghost" id="deep">Глубокий разбор ${cost(80)}</button>`:`<button class="btn" data-rtab="cv">Загрузить резюме</button>`}</div>`;
  const R=radars(p),whose=R.length>1?`<p class="small muted cvwho">Резюме радара «${esc(radarName(R.find(r=>r.id===p.ar)||{},p))}»${R.length>1?` <button class="lnk" data-sheet="pickcv">Другой радар</button>`:""}</p>`:"";
  return sheetWrap(`<h2>Резюме и портфолио</h2>${whose}${tabs}${body}`,"tabbed");
}
