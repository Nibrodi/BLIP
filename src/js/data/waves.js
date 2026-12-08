/* Данные: волны поиска (какой запуск поймал вакансию) и история поисков */
/* ---------- waves: which run caught it ---------- */
function waveOf(j,a=acc){
  const t=j.found||(profs[a].foundAt||{})[j.key]||0;if(!t)return -1;
  const d=new Date(t),mins=d.getHours()*60+d.getMinutes(),hs=profs[a].sched||[9];
  for(let i=0;i<hs.length;i++){const start=(hs[i]-1)*60+30;if(mins>=start&&mins<=start+120)return i;}
  return 9;
}
function waveName(w){return w===9?"Ручной поиск":(["Первый","Второй","Третий"][w]||(w+1)+"-й")+" поиск";}
function geoText(cs){
  const ww=cs.includes("Удалёнка отовсюду"),cn=cs.filter(c=>c!=="Удалёнка отовсюду");
  if(!cs.length)return "Не выбраны";
  if(ww)return cn.length?"Удалёнка и "+plural(cn.length,"страна","страны","стран"):"Удалёнка отовсюду";
  return cn.length<=2?cn.join(", "):plural(cn.length,"страна","страны","стран");
}
function geoDots(cs){
  const cn=cs.filter(c=>c!=="Удалёнка отовсюду");if(!cn.length||(!cs.includes("Удалёнка отовсюду")&&cn.length<=2))return "";
  return `<span class="cgs" aria-hidden="true">${cn.slice(0,5).map((c,i)=>`<i class="c${i}">${(COUNTRIES.find(x=>x[0]===c)||[,"?"])[1]}</i>`).join("")}</span>`;
}
function waveBlock(p){
  const hs=p.sched||[9];if(hs.length>1)return "";
  const h1=hs[0],h2=h1<15?19:10,x=h=>((Math.min(23,Math.max(7,h))-6)/18*100).toFixed(1)+"%";
  const pt=(h,on)=>`<span class="dpt ${on?"on":"add"}" style="left:${x(h)}"><i>${on?"":li("plus",13)}</i><small>${pad2(h)}:00</small></span>`;
  return `<button class="nudge dayc" data-sheet="schedule" data-s2="${h2}" aria-label="2 поиска в день: добавить поиск к ${pad2(h2)}:00 за 1 монетку в день"><span class="dch"><b>2 поиска в день</b><span class="dcp"><i class="coin"></i>1 в день</span></span><span class="dline" aria-hidden="true"><span class="dsm s">${sg("sun",16)}</span><span class="dtr">${pt(h1,1)}${pt(h2,0)}</span><span class="dsm m">${sg("moon",15)}</span></span></button>`;
}
function searchHistory(p){
  const week=Date.now()-7*864e5,list=myJobs().filter(j=>{const t=j.found||(p.foundAt||{})[j.key]||0;return t>week;});
  const hs=p.sched||[9],by={};list.forEach(j=>{const w=waveOf(j);by[w]=(by[w]||0)+1;});
  const rows=hs.map((h,i)=>[waveName(i)+" · к "+pad2(h)+":00",by[i]||0,i]);if(by[9])rows.push(["Ручной поиск",by[9],9]);
  if(!list.length)return "";
  const max=Math.max(1,...rows.map(r=>r[1])),extra=rows.filter(r=>r[2]>=1&&r[2]<9).reduce((t,r)=>t+r[1],0);
  return `<div class="blk hist"><div class="between"><h3>История поисков</h3><button class="lnk" data-sheet="schedule">Автопоиск</button></div><div class="small muted">Сколько вакансий принёс каждый поиск за неделю</div><div class="waves">${rows.map(([l,n,i])=>`<div class="wrow ${i>=1&&i<9?"x":""}"><span>${esc(l)}</span><i style="width:${Math.round(n/max*100)}%"></i><b>${n}</b></div>`).join("")}</div>${extra?`<div class="small" style="margin-top:8px">Дополнительные поиски поймали <b>${plural(extra,"вакансию","вакансии","вакансий")}</b> на полдня раньше.</div>`:""}</div>`;
}
