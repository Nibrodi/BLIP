/* Данные: как строка таблицы превращается в вакансию, статусы, архив через 3 дня, обложки */
/* ---------- jobs ---------- */
function cellText(c){if(c==null)return "";if(typeof c!=="object")return String(c);if(c.markdown!=null)return String(c.markdown);if(c.date)return c.date;if(c.dateTime)return c.dateTime.slice(0,10);if(c.shown!=null)return String(c.shown);if(c.value!=null)return cellText(c.value);if(c.number!=null)return String(c.number);return "";}
function urlOf(c){const t=cellText(c);const m=t.match(/\((https:\/\/[^)\s]+)\)/)||t.match(/https:\/\/\S+/);return m?(m[1]||m[0]):"";}
function build(r){
  const [c,role,m,fmt,en,ru,sal,dom,why,pub,add,url,status,checked,foundAt,,rq]=r.map(x=>String(x??""));
  const all=[role,fmt,dom].join(" ");
  const j={c,role,m,fmt,en,ru,sal,dom,why,pub,add,url,status:status||"Новая",row:r.row||null};
  const ct=checked?new Date(checked.trim().replace(" ","T")):null;j.checked=ct&&!isNaN(ct)?ct.getTime():0;
  const ft=foundAt?new Date(foundAt.trim().replace(" ","T")):null;j.found=ft&&!isNaN(ft)?ft.getTime():0;
  j.key=hash(url||c+role);j.rq=(rq||"").trim(); /* Q: id of the radar whose search found it */
  j.countries=COUNTRIES.filter(x=>x[2]&&x[2].test(fmt)).map(x=>x[0]);
  j.any=/любая страна|любой точки|любой страны/i.test(fmt);
  j.eu=/\bЕС\b|Европ/i.test(fmt);
  j.t={fin:/финтех|банк|плат[её]ж|BNPL|кошел|трейд|брокер|крипт|инвест|fintech|payment|e-money/i.test(all),lead:/lead|лид|head|руковод/i.test(role),reloc:/релокац|переезд|перевоз|переехать/i.test(fmt),remote:/удал/i.test(fmt),ru:/^да|на русском/i.test(ru),hybrid:/гибрид|hybrid/i.test(fmt),office:/офис|office|on-?site/i.test(fmt),enok:/не обязат|не нуж|не требу|плюс|желател|\bA[12]\b|\bB1\b(?!\+)/i.test(en)};
  j.lv=lvlOf(role);j.dm=DOM.filter(d=>d[2].test(role+" "+dom)).map(d=>d[0]);
  j.hasSal=sal&&!/^не указан/i.test(sal);
  return j;
}
function checkedText(c){if(c&&typeof c==="object"&&c.dateTime)return c.dateTime;if(c&&typeof c==="object"&&c.value&&c.value.dateTime)return c.value.dateTime;return cellText(c).trim();}
function fromSheet(payload){
  let p=payload;if(typeof p==="string"){try{p=JSON.parse(p);}catch(e){return null;}}
  const v=p&&(p.value||p);if(!v||!v.rows)return null;
  const out=[];
  for(const [n,row] of Object.entries(v.rows)){if(n==="1"||!row)continue;const r=Array.from({length:17},(_,i)=>i===11?urlOf(row[i]):i===13||i===14?checkedText(row[i]):cellText(row[i]).trim());if(!r[0]&&!r[1])continue;r.row=+n;out.push(r);}
  if(v.revision!=null)sheetRev=v.revision;
  {const r2=v.rows["2"],r4=v.rows["4"];sheetSettings=r2?cellText(r2[17]).trim():"";sheetDone=r4?cellText(r4[17]).trim():"";}
  return out;
}
const mark=j=>marks()[j.key]||{};
const effStatus=j=>mark(j).status||j.status;
const isClosed=j=>j.status==="Закрыта"||effStatus(j)==="Закрыта";
const isFav=j=>!!mark(j).fav;
const isHidden=j=>!!mark(j).hidden||effStatus(j)==="Не подходит";
const foundTime=j=>j.found||(P().foundAt||{})[j.key]||(/^\d{4}-\d\d-\d\d$/.test(j.add||"")?new Date(j.add+"T12:00").getTime():0);
const isOld=j=>{const t=foundTime(j);return !!t&&effStatus(j)==="Новая"&&!isFav(j)&&Date.now()-t>LIFE_DAYS*864e5;};
const isArchived=j=>isClosed(j)||isOld(j);
const visible=j=>!isArchived(j)&&!isHidden(j);
/* day the radar found it: 0 today, 1 yesterday, 2 the day before, 3 earlier */
const dayIdx=j=>{const t=foundTime(j);if(!t)return 3;const a=new Date(),b=new Date(t);a.setHours(0,0,0,0);b.setHours(0,0,0,0);return Math.min(3,Math.max(0,Math.round((a-b)/864e5)));};
const dayName=i=>["Сегодня","Вчера","Позавчера"][i]||"Раньше";
/* Катерина: highlight vacancies I have not opened when a day has passed since the radar found them */
const unseen=j=>!mark(j).seen&&visible(j)&&effStatus(j)==="Новая"&&dayIdx(j)>=1;
function unseenText(j){const left=LIFE_DAYS*864e5-(Date.now()-foundTime(j));return left>0&&left<864e5?"Уйдёт через "+Math.max(1,Math.round(left/36e5))+"\u00a0ч":"Не открыта";}
function inSel(j,sel){return j.countries.some(c=>sel.includes(c))||(j.any&&sel.includes("Удалёнка отовсюду"))||(j.eu&&sel.some(c=>EU.has(c)));}
function baseJobs(){const p=P(),b=acc==="personal"?jobs:jobs.filter(j=>p.found.includes(j.key));if(!(p.dropped||[]).length)return b;const dr=new Set(p.dropped);return b.filter(j=>!dr.has(j.key));}
function myJobs(){const b=baseJobs(),p=P();return (p.radars&&p.radars.length>1)||b.some(j=>j.rq)?b.filter(j=>radarOf(j,p)===(p.ar||radars(p)[0].id)):b;}
/* several radars (Катерина: a designer radar and a product-manager radar side by side, not in one pile; extra radars for coins).
   The active radar's settings live in p.roles/countries/formats/focus as before, so search and the task keep working; p.radars keeps each radar's copy.
   A vacancy belongs to the radar whose roles match its title best. */
function initials(name){if(/скрыта|NDA|рекрутер/i.test(name))return "NDA";const w=name.replace(/\(.*?\)/g,"").replace(/[«»".]/g," ").trim().split(/[\s\-]+/).filter(Boolean);if(!w.length)return "?";return (w.length>1&&w[0].length<=6?w[0][0]+w[1][0]:w[0].slice(0,2)).toUpperCase();}
/* a cover is the same picture every time for a vacancy: draw it once, reuse the string */
const COVERS=new Map();
function cover(j){const ck=j.c+"\u0001"+j.role;let v=COVERS.get(ck);if(!v){v=coverRaw(j);COVERS.set(ck,v);}return v;}
function coverRaw(j){
  let s=0;for(const ch of j.c+j.role)s=(s*31+ch.charCodeAt(0))%2147483647;s=s||7;
  const rnd=()=>(s=s*16807%2147483647)/2147483647;
  const [bg,a,b,ink]=PAL[Math.floor(rnd()*PAL.length)];const kind=Math.floor(rnd()*5);let g="";
  if(kind===0){const cx=60+rnd()*280,cy=40+rnd()*220;for(let i=9;i>0;i--)g+=`<circle cx="${cx}" cy="${cy}" r="${i*34}" fill="${i%2?a:bg}"/>`;}
  else if(kind===1){for(let i=-8;i<14;i++)g+=`<rect x="${i*36}" y="-80" width="18" height="460" fill="${i%3?a:b}" transform="rotate(${25+rnd()*20} 200 150)"/>`;}
  else if(kind===2){for(let y=0;y<9;y++)for(let x=0;x<12;x++){const r=3+((x+y)%4)*3*rnd()+(x/12)*9;g+=`<circle cx="${x*36+18}" cy="${y*36+12}" r="${r.toFixed(1)}" fill="${(x+y)%5?a:b}"/>`;}}
  else if(kind===3){g+=`<circle cx="${rnd()*400}" cy="320" r="${180+rnd()*60}" fill="${a}"/><circle cx="${rnd()*400}" cy="-30" r="${110+rnd()*50}" fill="${b}"/><rect x="${rnd()*300}" y="${40+rnd()*120}" width="${80+rnd()*80}" height="${80+rnd()*80}" fill="${bg}" stroke="${ink}" stroke-width="3" transform="rotate(${rnd()*40-20} 200 150)"/>`;}
  else{for(let i=0;i<5;i++)g+=`<rect x="${-20+i*30}" y="${-20+i*30}" width="${440-i*60}" height="${340-i*60}" rx="${40+i*20}" fill="${i%2?a:b}" opacity="${i%2?1:.9}"/>`;}
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="300" fill="${bg}"/>${g}</svg>`;
}

