/* Главная: «Что ищет радар» — страны, должности, подсказки должностей */
function countryGrid(sel){return `<div class="chips" id="cgrid">${COUNTRIES.map(c=>`<button class="chip" data-c="${esc(c[0])}" aria-pressed="${sel.includes(c[0])}"><small>${c[1]}</small>${esc(c[0])}</button>`).join("")}</div>
  <div class="row" style="margin-top:12px"><button class="chip" data-preset="reloc">Популярное для релокации</button><button class="chip" data-preset="all">Все</button><button class="chip" data-preset="none">Сбросить</button></div>`;}
const ADJ=[[/дизайн|design|ux|ui/i,["Product Designer","UX/UI Designer","Design Lead","Head of Design","Design Manager","UX Researcher","Design Systems Lead","Product Manager"]],
 [/разработ|developer|engineer|программ|frontend|backend|fullstack/i,["Software Engineer","Backend Developer","Frontend Developer","Tech Lead","Engineering Manager","Solutions Architect"]],
 [/продакт|product manager|product owner|\bpm\b|менеджер продукт/i,["Product Manager","Product Owner","Head of Product","Growth Product Manager"]],
 [/проджект|project|delivery|scrum/i,["Project Manager","Delivery Manager","Program Manager","Scrum Master"]],
 [/аналит|analyst|data/i,["Product Analyst","Data Analyst","Business Analyst","BI Analyst","Data Scientist"]],
 [/маркет|marketing|growth|smm|контент/i,["Marketing Manager","Growth Manager","Performance Marketer","Content Lead"]],
 [/qa|тестиров/i,["QA Engineer","QA Lead","Automation QA"]],
 [/hr|рекрут|recruit/i,["Recruiter","HR Business Partner","Talent Acquisition Lead"]]];
function roleIdeas(p){
  const t=((p.role||"")+" "+(p.roles||[]).join(" ")+" "+(p.resume?p.resume.text.slice(0,3000):"")).toLowerCase();
  let adj=[];for(const [re,list] of ADJ)if(re.test(t))adj=adj.concat(list);
  if(!adj.length)adj=["Product Manager","Project Manager","Аналитик","Customer Success Manager"];
  return [...new Set([...(p.roleIdeas||[]),...((p.feedback&&p.feedback.roles)||[]),...adj])].filter(r=>!(p.roles||[]).some(x=>x.toLowerCase()===r.toLowerCase()));
}
function rolesBlock(){
  const p=P(),roles=p.roles||[],ideas=roleIdeas(p).slice(0,8);
  return `<label class="l">Должности</label>
  <div class="chips">${roles.map(r=>`<button class="chip on" data-rmrole="${esc(r)}" aria-label="Убрать ${esc(r)}">${esc(r)} ×</button>`).join("")||`<span class="small muted">Пока ни одной, добавь хотя бы одну</span>`}</div>
  <form class="row" id="roleform" style="margin-top:10px"><input class="f" id="rolein" maxlength="60" placeholder="Своя должность: Product Manager, аналитик…" style="flex:1 1 200px" aria-label="Добавить должность"><button class="btn ghost" type="submit">Добавить</button></form>
  ${ideas.length?`<label class="l">Можно попробовать</label><div class="chips">${ideas.map(r=>`<button class="chip" data-addrole="${esc(r)}">+ ${esc(r)}</button>`).join("")}</div>`:""}
  ${p.resume&&sampleFn?`<div class="row" style="margin-top:10px"><button class="btn ghost" id="roleai">Подобрать должности по резюме</button><span class="small muted" id="roleaimsg"></span></div>`:""}`;
}
async function suggestRoles(btn){
  const p=P();if(!sampleFn||!p.resume)return;
  btn.disabled=true;const m=$("#roleaimsg");if(m)m.textContent="Думаю…";
  try{
    const v=await sampleFn.json(`Ты карьерный консультант. По резюме предложи 6 названий должностей на английском, на которые человеку стоит откликаться за рубежом: основная роль, смежные роли и одна неочевидная, куда переносится опыт. Не обязательно его текущая профессия. Уровень: ${p.level||""}. Текущая роль: ${p.role||""}.
Резюме:
"""${p.resume.text.slice(0,10000)}"""
Верни только JSON: {"roles":["Title", "..."]}`,{modelTier:"quick"});
    const list=(v&&Array.isArray(v.roles)?v.roles:[]).map(x=>String(x).slice(0,60)).filter(Boolean).slice(0,6);
    p.roleIdeas=list;saveProf();if(m)m.textContent=list.length?"Готово, смотри «Можно попробовать»":"Ничего не придумалось";
  }catch(e){if(m)m.textContent=e&&e.code==="rate_limited"?"Claude просит передохнуть":"Не получилось подобрать";}
  btn.disabled=false;if(sheet)renderSheet();else renderOnb();
}
function fdone(n){return `<div class="nav"><span class="muted small" style="align-self:center">${n||""}</span><button class="btn" id="cdone">Готово</button></div>`;}
function renderRolesSheet(){return sheetWrap(`<h2>Должности</h2>${rolesBlock().replace('<label class="l">Должности</label>',"")}${fdone("")}`);}
function renderGeo(){const p=P();return sheetWrap(`<h2>Страны</h2>${countryGrid(p.countries||[])}${fdone(plural((p.countries||[]).length,"страна","страны","стран"))}`);}
function renderFormats(){const p=P();return sheetWrap(`<h2>Формат</h2><p class="muted">Можно выбрать несколько</p><div class="chips">${["Удалёнка","Релокация","Офис","Гибрид"].map(x=>`<button class="chip" data-fm2="${x}" aria-pressed="${(p.formats||[]).includes(x)}">${x}</button>`).join("")}</div>${fdone((p.formats||[]).length?"":"Любой формат")}`);}
function renderCountries(){
  const p=P();
  return sheetWrap(`<h2>Что ищет радар</h2>${rolesBlock()}<label class="l">Формат</label><div class="chips">${["Удалёнка","Релокация","Офис","Гибрид"].map(x=>`<button class="chip" data-fm2="${x}" aria-pressed="${(p.formats||[]).includes(x)}">${x}</button>`).join("")}</div><label class="l">Страны</label>${countryGrid(p.countries||[])}
  <div class="nav"><span class="muted small" style="align-self:center">${plural((p.countries||[]).length,"страна","страны","стран")}</span><button class="btn" id="cdone">Готово</button></div>`);
}
