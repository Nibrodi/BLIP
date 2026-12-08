/* Несколько радаров: создать, переключить, удалить */
const RADAR_PRICE=50,RADAR_MAX=3;
function radars(p=P()){if(!p.radars||!p.radars.length){p.radars=[{id:"r1",roles:[...(p.roles||[])],countries:[...(p.countries||[])],formats:[...(p.formats||[])],focus:p.focus||""}];p.ar="r1";}return p.radars;}
function syncRadar(p=P()){const r=(p.radars||[]).find(x=>x.id===p.ar);if(r){r.roles=[...(p.roles||[])];r.countries=[...(p.countries||[])];r.formats=[...(p.formats||[])];r.focus=p.focus||"";}}
function useRadar(id){const p=P();syncRadar(p);const r=radars(p).find(x=>x.id===id);if(!r)return;p.ar=id;p.roles=[...r.roles];p.countries=[...r.countries];p.formats=[...r.formats];p.focus=r.focus||"";saveProf();}
const RSTOP=new Set(["senior","lead","head","junior","middle","principal","staff","chief","of","the","and","sr","jr","in","for","with","старший","ведущий","главный","младший","и"]),RSOFT=new Set(["product","ux","ui","digital"]);
function rtoks(roles){const t=new Set();(roles||[]).forEach(r=>String(r).toLowerCase().split(/[^a-zа-яё0-9+#]+/).forEach(w=>{if(w.length>1&&!RSTOP.has(w))t.add(w);}));return t;}
function radarOf(j,p=P()){const R=radars(p);if(R.length<2)return R[0].id;const title=(j.role||"").toLowerCase();let best=R[0].id,bs=0;R.forEach(r=>{let sc=0;rtoks(r.id===p.ar?p.roles:r.roles).forEach(w=>{if(title.includes(w))sc+=RSOFT.has(w)?.4:1;});if(sc>bs){bs=sc;best=r.id;}});return best;}
function radarName(r,p=P()){const x=((r.id===p.ar?p.roles:r.roles)||[])[0]||"";return x.replace(/^(senior|lead|head of|junior|middle|principal|staff)\s+/i,"").slice(0,26)||"Радар";}
function radarTabs(){const p=P(),R=radars(p);return `<div class="rtabs" role="group" aria-label="Радары">${R.map(r=>`<button class="rtab" data-radar="${r.id}" aria-pressed="${r.id===p.ar}"><i aria-hidden="true"></i>${esc(radarName(r,p))}<small>${baseJobs().filter(j=>visible(j)&&radarOf(j,p)===r.id).length}</small></button>`).join("")}${R.length<RADAR_MAX?`<button class="rtab add" data-sheet="newradar">${li("plus",15)}Ещё радар<small><i class="coin"></i>${RADAR_PRICE}</small></button>`:""}</div>`;}
const ROLE_PICKS=["Product Manager","UX Researcher","Product Analyst","Project Manager","Design Lead","Frontend Developer","Marketing Manager","Data Analyst"];
function renderNewRadar(){const p=P(),cur=radars(p).find(r=>r.id===p.ar);return sheetWrap(`<h2>Новый радар</h2><p class="muted">Ищет отдельно от «${esc(radarName(cur,p))}». Его вакансии живут в своей ленте и не смешиваются с другими.</p>
  <label class="l" for="nrrole">Кого ищем</label><input class="f" id="nrrole" maxlength="60" placeholder="Например, Product Manager" autocomplete="off">
  <div class="chips" style="margin-top:10px">${ROLE_PICKS.filter(x=>!(p.roles||[]).includes(x)).slice(0,6).map(x=>`<button class="chip" data-nr="${esc(x)}">${esc(x)}</button>`).join("")}</div>
  <p class="small muted" style="margin-top:14px">Страны и формат возьмём из текущего радара, потом их можно поменять. Первый радар бесплатный, каждый следующий стоит ${RADAR_PRICE} монет один раз. У тебя ${economy().coins}.</p>
  <div class="msg" id="nrmsg"></div>
  <div class="sbar"><button class="btn ghost" data-close>Отмена</button><button class="btn" id="nrgo">Создать · <i class="coin"></i>${RADAR_PRICE}</button></div>`);}
function renderRmRadar(){const p=P(),r=radars(p).find(x=>x.id===p.ar);return sheetWrap(`<h2>Снять радар?</h2><p class="muted">«${esc(radarName(r,p))}» перестанет искать. Вакансии, которые он нашёл, перейдут в ленту другого радара. Монеты за радар не возвращаются.</p><div class="sbar"><button class="btn ghost" data-close>Отмена</button><button class="btn" id="rmgo">Снять радар</button></div>`);}

