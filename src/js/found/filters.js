/* Найдено: панель «Фильтр списка» */
function renderFilters(){
  const all=myJobs(),openAll=all.filter(j=>!isArchived(j));
  const counts=COUNTRIES.map(c=>[c[0],openAll.filter(j=>inSel(j,[c[0]])).length]).filter(x=>x[1]);
  const n=filtered().length;
  return sheetWrap(`<h2>Фильтры</h2>
  <label class="l">Сортировка</label><div class="chips"><button class="chip" data-sort="best" aria-pressed="${st.sort==="best"}">Сначала лучшие</button><button class="chip" data-sort="new" aria-pressed="${st.sort==="new"}">Сначала свежие</button></div>
  <label class="l">Совпадение с резюме</label><div class="chips">${["","Высокое","Среднее","Низкое"].map(m=>`<button class="chip" data-m="${m}" aria-pressed="${st.m===m}">${m?mlab(m):"Любое"}</button>`).join("")}</div>
  <label class="l">Что важно</label><div class="chips">${TAGS.map(([t,l])=>`<button class="chip" data-t="${t}" aria-pressed="${st.tags.has(t)}">${l}</button>`).join("")}</div>
  <label class="l">Страна</label><div class="chips">${[["",openAll.length],...counts].map(([c,k])=>`<button class="chip" data-fc="${esc(c)}" aria-pressed="${st.country===c}">${esc(c||"Любая")} <small>${k}</small></button>`).join("")}</div>
  <label class="l">Архив · вакансии живут ${LIFE_DAYS} дня, потом уходят сюда</label><div class="chips"><button class="chip" data-t="hidden" aria-pressed="${st.tags.has("hidden")}">Скрытые мной</button><button class="chip" data-t="closed" aria-pressed="${st.tags.has("closed")}">Старше ${LIFE_DAYS} дней и закрытые</button></div>
  ${learnedHTML()}
  <div class="sbar"><button class="btn ghost" id="freset">Сбросить</button><button class="btn" data-close>Показать ${n}</button></div>`);
}
