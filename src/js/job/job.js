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
function shareText(j){const where=j.countries.slice(0,2).join(", ")||(j.t.remote?"Удалёнка":"");return [`${j.role} в ${j.c}`,[where,j.hasSal?j.sal:"",j.en?"английский "+j.en:""].filter(Boolean).join(" · "),safeUrl(j.url),"","Нашлась в Блипе, радаре вакансий"].filter((x,i)=>x||i===3).join("\n");}
let shareOpen=false;
function renderJob(){
  const j=jobs.find(x=>x.key===openKey);if(!j)return "";
  const mk=mark(j),s=effStatus(j),u=safeUrl(j.url),cu=careerUrl(j.url),w=waveOf(j);
  const where=j.countries.slice(0,3).join(", ")||(j.t.remote?"Удалёнка":"");
  const chips=[["Формат",j.fmt],["Зарплата",j.hasSal?j.sal:""],["Английский",j.en],["Домен",j.dom]].filter(x=>x[1]);
  const facts=[["Русский",j.ru],["Опубликована",j.pub],["Добавлена",j.add]];
  const ft=foundTime(j);
  return sheetWrap(`<div class="cov">${cover(j)}</div><div class="dbody">
    <div class="jtop">${j.m?`<span class="jm" style="--mc:${MATCH_C[j.m]||"#8E9BC4"}">${meter(j.m)}${esc(MLL[j.m]||j.m)}</span>`:""}${ft?`<span>Найдена ${esc(dayName(dayIdx(j)).toLowerCase())}${dayIdx(j)<3?" в "+hhmm(ft):""}</span>`:""}</div>
    <h2>${esc(j.role)}</h2>
    <div class="jco"><b>${esc(j.c)}</b>${where?`<span>${esc(where)}</span>`:""}</div>
    ${chips.length?`<div class="jchips">${chips.map(([k,v])=>`<span><small>${k}</small>${esc(v)}</span>`).join("")}</div>`:""}
    ${mk.dead?`<div class="warn">Отмечена как мёртвая и убрана в архив. <button class="lnk" id="alive" data-key="${j.key}">Нет, она живая</button></div>`:j.status==="Закрыта"?`<div class="warn">Радар проверил: вакансия закрыта.</div>`:""}
    <div class="jact">${u&&!isClosed(j)?`<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Открыть вакансию ↗</a>`:""}<button class="btn ghost" data-fav="${j.key}" aria-pressed="${!!mk.fav}">${li("heart",18)}${mk.fav?"В избранном":"В избранное"}</button><button class="btn ghost" id="sharebtn" aria-expanded="${shareOpen}">${li("share",18)}Переслать</button></div>
    ${shareOpen?`<div class="jshare"><label class="l" for="sharetxt">Готовое сообщение, можно поправить</label><textarea class="f" id="sharetxt" rows="5">${esc(shareText(j))}</textarea><div class="row">${u?`<a class="btn" id="sharetg" href="https://t.me/share/url?url=${encodeURIComponent(u)}" target="_blank" rel="noopener">${li("send",18)}В Telegram</a>`:""}<button class="btn ghost" id="sharecopy">Скопировать</button>${navigator.share?`<button class="btn ghost" id="sharesys">Другое приложение</button>`:""}</div></div>`:""}
    <div class="live small"><i class="${j.checked&&Date.now()-j.checked<48*3600e3?"ok":"old"}"></i>${esc(liveText(j))}</div>
    ${j.why?`<div class="jwhy"><h4>Почему подходит</h4><p>${esc(j.why)}</p><button class="chip" id="similar" data-key="${j.key}">Похожие вакансии</button></div>`:`<div class="row" style="margin-top:14px"><button class="chip" id="similar" data-key="${j.key}">Похожие вакансии</button></div>`}
    ${w>=1&&w<9?`<div class="wavebox"><b>Поймана ${["первым","вторым","третьим"][w]||"дополнительным"} поиском в ${hhmm(j.found)}</b><span>С одним утренним поиском пришла бы только завтра.</span></div>`:""}
    <label class="l">Статус · +10 за отклик, +30 за собеседование, +100 за оффер</label>
    <div class="stpick">${STATUSES.filter(x=>x!=="Не подходит"&&x!=="Отказ").map(x=>`<button data-st="${esc(x)}" aria-pressed="${x===s}">${esc(STL(x))}</button>`).join("")}</div>
    <label class="l">Сопроводительное письмо</label>
    ${mk.letter?`<div class="letter" id="letter">${esc(mk.letter)}</div><div class="row" style="margin-top:8px"><button class="btn ghost" data-copy="letter">Скопировать</button></div>`:`<div class="letter muted" id="letter">Напишем письмо под эту вакансию по твоему резюме.</div><div class="row" style="margin-top:8px"><button class="btn ink" id="mkletter" data-key="${j.key}">Написать · <i class="coin"></i> 25</button></div>`}
    <label class="l" for="note">Заметка</label><textarea class="f" id="note" placeholder="Рекрутер, дата созвона, вопросы, ожидания по деньгам">${esc(mk.note||"")}</textarea>
    <div class="small muted" id="saved">${db?"":"Сохраняется только в этом браузере"}</div>
    ${facts.some(f=>f[1])?`<dl class="facts">${facts.filter(f=>f[1]).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`:""}
    ${isClosed(j)?"":`<details class="more" id="more" ${moreOpen?"open":""}><summary>Ссылка не открывается?</summary><div class="deadbox">${ico("ghost",44)}<div><b>Пустая страница или 404</b><div class="small muted">Отметь, и вакансия уйдёт в архив.</div><div class="row" style="margin-top:10px"><button class="btn ink" id="deadbtn" data-key="${j.key}">Вакансия мертва · <i class="coin"></i> +3</button></div></div></div><div class="row alt">${cu?`<a class="chip" href="${esc(cu)}" target="_blank" rel="noopener">Все вакансии ${esc(j.c.slice(0,24))} ↗</a>`:""}<a class="chip" href="https://www.google.com/search?q=${encodeURIComponent(j.c+" "+j.role+" careers")}" target="_blank" rel="noopener">Найти в Google ↗</a></div></details>`}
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

