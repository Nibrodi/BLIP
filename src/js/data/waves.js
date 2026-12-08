/* Данные: волны поиска (какой запуск поймал вакансию) и история поисков */
/* ---------- waves: which run caught it ---------- */
function waveOf(j,a=acc){
  const t=j.found||(profs[a].foundAt||{})[j.key]||0;if(!t)return -1;
  const d=new Date(t),mins=d.getHours()*60+d.getMinutes(),hs=profs[a].sched||[9];
  for(let i=0;i<hs.length;i++){const start=(hs[i]-1)*60+30;if(mins>=start&&mins<=start+120)return i;}
  return 9;
}
function waveName(w){return w===9?"Ручной поиск":(["Первый","Второй","Третий"][w]||(w+1)+"-й")+" поиск";}
function waveBlock(p){
  if((p.sched||[9]).length>1)return "";
  return `<button class="nudge wave2 bnr" data-sheet="schedule"><span class="bt"><b>2 поиска в день</b><span class="small muted">Утром и вечером, за 1 монетку в день</span><span class="pill">Подключить</span></span>${bart("alarm-clock","v")}</button>`;
}
function searchHistory(p){
  const week=Date.now()-7*864e5,list=myJobs().filter(j=>{const t=j.found||(p.foundAt||{})[j.key]||0;return t>week;});
  const hs=p.sched||[9],by={};list.forEach(j=>{const w=waveOf(j);by[w]=(by[w]||0)+1;});
  const rows=hs.map((h,i)=>[waveName(i)+" · к "+pad2(h)+":00",by[i]||0,i]);if(by[9])rows.push(["Ручной поиск",by[9],9]);
  if(!list.length)return "";
  const max=Math.max(1,...rows.map(r=>r[1])),extra=rows.filter(r=>r[2]>=1&&r[2]<9).reduce((t,r)=>t+r[1],0);
  return `<div class="blk hist"><div class="between"><h3>История поисков</h3><button class="lnk" data-sheet="schedule">Автопоиск</button></div><div class="small muted">Сколько вакансий принёс каждый поиск за неделю</div><div class="waves">${rows.map(([l,n,i])=>`<div class="wrow ${i>=1&&i<9?"x":""}"><span>${esc(l)}</span><i style="width:${Math.round(n/max*100)}%"></i><b>${n}</b></div>`).join("")}</div>${extra?`<div class="small" style="margin-top:8px">Дополнительные поиски поймали <b>${plural(extra,"вакансию","вакансии","вакансий")}</b> на полдня раньше.</div>`:""}</div>`;
}
