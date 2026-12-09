/* Найдено: панель «Фильтр списка» */
function renderFilters(){
  const n=filtered().length;
  return sheetWrap(`<h2>Фильтры</h2>${filterPanel()}
  <div class="sbar"><button class="btn ghost" id="freset">Сбросить</button><button class="btn" data-close>Показать ${n}</button></div>`);
}
