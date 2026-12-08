/* Карточка вакансии: живая ли ссылка, renderJob(), сопроводительное письмо */
function liveText(j){
  if(isClosed(j))return "В архиве, откликнуться нельзя";
  if(isOld(j))return `В архиве: найдена больше ${LIFE_DAYS} дней назад`;
  if(!j.checked)return "Ссылку ещё не проверяли. Радар проверит при следующем поиске";
  const h=(Date.now()-j.checked)/3600e3;
  const when=h<1?"меньше часа назад":h<24?`${plural(Math.floor(h),"час","часа","часов")} назад`:`${plural(Math.floor(h/24),"день","дня","дней")} назад`;
  return `Ссылка жива: радар проверил ${when}`;
}
function careerUrl(u){
  try{const x=new URL(u),h=x.hostname,seg=x.pathname.split("/").filter(Boolean);
    if(/(^|\.)lever\.co$/.test(h))return seg[0]?x.origin+"/"+seg[0]:"";
    if(/greenhouse\.io$/.test(h)){const i=seg.indexOf("jobs"),b=i>0?seg[i-1]:seg[0];return b?"https://job-boards.greenhouse.io/"+b:"";}
    if(h==="jobs.ashbyhq.com"||h==="apply.workable.com")return seg[0]?x.origin+"/"+seg[0]:"";
    if(/careers-page\.com$/.test(h))return seg[0]?x.origin+"/"+seg[0]:"";
    if(/teamtailor\.com$/.test(h))return x.origin+"/jobs";
    if(/(^|\.)hh\.(ru|kz|uz)$|getmatch|habr\.com$/.test(h))return "";
    return x.origin;
  }catch(e){return "";}
}
let moreOpen=false;
function renderJob(){
  const j=jobs.find(x=>x.key===openKey);if(!j)return "";
  const mk=mark(j),s=effStatus(j),u=safeUrl(j.url),cu=careerUrl(j.url),w=waveOf(j);
  const facts=[["Формат",j.fmt],["Зарплата",j.sal],["Английский",j.en],["Русский",j.ru],["Домен",j.dom],["Опубликована",j.pub],["Добавлена",j.add]];
  return sheetWrap(`<div class="cov">${cover(j)}</div><div class="dbody">
    <h2>${esc(j.role)}</h2><div class="muted">${esc(j.c)}${j.m?` · ${esc((MLL[j.m]||j.m).toLowerCase())}`:""}</div>
    ${mk.dead?`<div class="warn">Отмечена как мёртвая и убрана в архив. <button class="lnk" id="alive" data-key="${j.key}">Нет, она живая</button></div>`:j.status==="Закрыта"?`<div class="warn">Радар проверил: вакансия закрыта.</div>`:""}
    <div class="row" style="margin:16px 0 8px">${u&&!isClosed(j)?`<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Открыть вакансию ↗</a>`:""}<button class="btn ghost" data-fav="${j.key}" aria-pressed="${!!mk.fav}">${li("heart",18)}${mk.fav?"В избранном":"В избранное"}</button></div>
    <div class="live small"><i class="${j.checked&&Date.now()-j.checked<48*3600e3?"ok":"old"}"></i>${esc(liveText(j))}</div>
    ${isClosed(j)?"":`<details class="more" id="more" ${moreOpen?"open":""}><summary>Ссылка не открывается?</summary><div class="deadbox">${ico("ghost",44)}<div><b>Пустая страница или 404</b><div class="small muted">Отметь, и вакансия уйдёт в архив.</div><div class="row" style="margin-top:10px"><button class="btn ink" id="deadbtn" data-key="${j.key}">Вакансия мертва · <i class="coin"></i> +3</button></div></div></div><div class="row alt">${cu?`<a class="chip" href="${esc(cu)}" target="_blank" rel="noopener">Все вакансии ${esc(j.c.slice(0,24))} ↗</a>`:""}<a class="chip" href="https://www.google.com/search?q=${encodeURIComponent(j.c+" "+j.role+" careers")}" target="_blank" rel="noopener">Найти в Google ↗</a></div></details>`}
    ${w>=1&&w<9?`<div class="wavebox"><b>Поймана ${["первым","вторым","третьим"][w]||"дополнительным"} поиском в ${hhmm(j.found)}</b><span>С одним утренним поиском пришла бы только завтра.</span></div>`:""}
    <label class="l">Почему подходит</label><div class="why">${esc(j.why)}</div>
    <div class="row" style="margin-top:10px"><button class="chip" id="similar" data-key="${j.key}">Похожие вакансии</button></div>
    <label class="l">Статус · отклик +10, собеседование +30, оффер +100 монет</label>
    <div class="stpick">${STATUSES.filter(x=>x!=="Не подходит"&&x!=="Отказ").map(x=>`<button data-st="${esc(x)}" aria-pressed="${x===s}">${esc(x)}</button>`).join("")}</div>
    <label class="l">Детали</label><dl class="facts">${facts.filter(f=>f[1]).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    <label class="l">Сопроводительное письмо</label>
    ${mk.letter?`<div class="letter" id="letter">${esc(mk.letter)}</div><div class="row" style="margin-top:8px"><button class="btn ghost" data-copy="letter">Скопировать</button></div>`:`<div class="letter muted" id="letter">Напишем письмо под эту вакансию по твоему резюме.</div><div class="row" style="margin-top:8px"><button class="btn ink" id="mkletter" data-key="${j.key}">Написать · <i class="coin"></i> 25</button></div>`}
    <label class="l" for="note">Заметка</label><textarea class="f" id="note" placeholder="Рекрутер, дата созвона, вопросы, ожидания по деньгам">${esc(mk.note||"")}</textarea>
    <div class="small muted" id="saved">${db?"":"Сохраняется только в этом браузере"}</div>
    ${isHidden(j)?`<div class="warn">Скрыта${mk.hideReason?": "+esc(mk.hideReason.toLowerCase()):""}. <button class="lnk" data-unhide="${j.key}">Вернуть в ленту</button></div>`:isClosed(j)?"":`<label class="l">Не подходит? Скрой и укажи причину</label><div class="chips">${REASONS.map(r=>`<button class="chip" data-hide="${j.key}" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>`}
  </div>`,"job");
}
async function makeLetter(key,btn){
  const j=jobs.find(x=>x.key===key),p=P();if(!j)return;
  if(!sampleFn){toast("Письма пишутся, когда приложение открыто в claude.ai");return;}
  if(!p.resume){toast("Сначала загрузи резюме");openSheet("resume");return;}
  if(!spend(25))return;
  btn.disabled=true;const el=$("#letter");
  const prompt=`Напиши короткое сопроводительное письмо (120-180 слов) от кандидата на вакансию. Язык письма: английский, если вакансия не на русскоязычном рынке, иначе русский. Без клише и выдуманных фактов: опирайся только на резюме.
Вакансия: ${j.role} в ${j.c}. Формат: ${j.fmt}. Домен: ${j.dom}. Заметки о совпадении: ${j.why}
Кандидат: ${p.name}, ${p.level} ${p.role}. Портфолио: ${p.portfolio||"нет"}
Резюме:
"""${p.resume.text.slice(0,12000)}"""
Верни только текст письма.`;
  try{
    const r=await sampleFn(prompt,{onText:({text})=>{const e2=$("#letter");if(e2){e2.classList.remove("muted");e2.textContent=text;}}});
    saveMark(key,{letter:r.text.trim()});
  }catch(e){refund(25);if(el)el.textContent=e&&e.code==="rate_limited"?"Claude просит передохнуть. Монетки вернули, попробуй через пару минут.":"Не получилось написать письмо, монетки вернули.";btn.disabled=false;}
}

