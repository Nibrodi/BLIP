/* Состояние и константы: утилиты, ссылки, лимиты, страны, скины, уровни, ачивки, профили по умолчанию, localStorage */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hash=s=>{let h=5381;for(const c of String(s))h=((h<<5)+h+c.charCodeAt(0))|0;return "j"+(h>>>0).toString(36);};
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const safeUrl=u=>/^https:\/\//.test(u||"")?u:"";
const hhmm=t=>new Date(t).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
const plural=(n,a,b,c)=>{const m=n%10,h=n%100;return n+" "+(m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c);};
const APP_URL="https://claude.ai/artifact/E7TMjC6WCR4WxFQ3zq4vo8";

const SHEET={ref:{object:"node",id:"bd943436-11bd"},container:{kind:"project",id:"9318ce4b-3fc8-4514-a5cf-8816518a7b4f"},engine:"workbook",payload:{kind:"readCells",sheet:"Вакансии",range:"A1:R3000"}};
let sheetRev=null,sheetSettings=null,sheetDone="",loadFail=false;
const SHEET_URL="https://claude.ai/artifact/KAXD2zPtBP75fDY3zMAvaS";
const TRIGGER="trig_01PuMSysDZVLHx8dAjis82r6";
const COOLDOWN=10*60*1000,SEARCH_MS=35*60*1000,RUN_TYP=20*60*1000;
const RUN_CAP=6; /* manual runs per day: protects the search task from spam clicks */
function runGate(){
  const p=P(),n=p.runDay===today()?(p.runN||0):0;
  if(n>=RUN_CAP)return `Сегодня радар включали ${RUN_CAP} раз. Дальше он ищет сам по расписанию`;
  if(p.runAt&&Date.now()-p.runAt<COOLDOWN&&!p.boosts)return "Радар ещё ищет. Следующий поиск после "+hhmm(p.runAt+COOLDOWN); /* own pause for each radar */
  return "";
}
const STATUSES=["Новая","Откликнулась","Собеседование","Оффер","Отказ","Не подходит"];
const STL=x=>x==="Откликнулась"?"Отклик":x; const APPLIED=["Откликнулась","Собеседование","Оффер","Отказ"];
const BOARD=[["fav","Избранное"],["Откликнулась","Отклик"],["Собеседование","Собеседование"],["Оффер","Оффер"]];
const LIFE_DAYS=3; /* Катерина: a found vacancy lives 3 days in the feed, then quietly goes to the archive. No manual rejections */
const MATCH_C={"Высокое":"#C9F04B","Среднее":"#B9A6FF","Низкое":"#8E9BC4"};
/* match in plain words: the sheet stores Высокое/Среднее/Низкое, people see these */
const ML={"Высокое":"Подходит","Среднее":"Частично","Низкое":"Слабо"};
const MLL={"Высокое":"Подходит под резюме","Среднее":"Подходит частично","Низкое":"Подходит слабо"};
const mlab=m=>ML[m]||m;
const meter=m=>{const n={"Высокое":3,"Среднее":2,"Низкое":1}[m]||0;return `<span class="mt" style="color:${MATCH_C[m]||"#8E9BC4"}" aria-hidden="true">${[1,2,3].map(i=>`<i${i<=n?' class="on"':""}></i>`).join("")}</span>`;};
const COUNTRIES=[
 ["Удалёнка отовсюду","WW",null],
 ["Кипр","CY",/Кипр|Лимасол|Никоси|Пафос|Ларнак/i],["Грузия","GE",/Грузи|Тбилиси|Батуми/i],["Армения","AM",/Армени|Ереван|Гюмри/i],
 ["Сербия","RS",/Серби|Белград|Нови-Сад/i],["Черногория","ME",/Черногор|Подгориц|Будв/i],["Турция","TR",/Турци|Стамбул|Анталь/i],
 ["Казахстан","KZ",/Казахстан|Алматы|Астан/i],["Узбекистан","UZ",/Ташкент|Узбек/i],["ОАЭ","AE",/ОАЭ|Дубай|Абу-Даби/i],
 ["Таиланд","TH",/Таиланд|Бангкок|Пхукет/i],["Малайзия","MY",/Малайз|Куала/i],["Вьетнам","VN",/Вьетнам|Хошимин|Ханой/i],["Индонезия","ID",/Индонез|Бали|Джакарт/i],
 ["Польша","PL",/Польш|Варшав|Познан|Краков|Вроцлав/i],["Германия","DE",/Герман|Берлин|Мюнхен/i],["Нидерланды","NL",/Нидерланд|Амстердам/i],
 ["Испания","ES",/Испани|Барселон|Мадрид|Валенси/i],["Португалия","PT",/Португал|Лиссабон|Порту\b/i],["Великобритания","GB",/Великобритан|Лондон|\bUK\b/i],
 ["США","US",/США|\bUSA\b|Нью-Йорк|Сан-Франциско/i],["Канада","CA",/Канад|Торонто|Ванкувер/i],["Россия","RU",/Росси|Москв|Петербург/i]];
const EU=new Set(["Кипр","Польша","Германия","Нидерланды","Испания","Португалия"]);
const RELOC=["Кипр","Грузия","Армения","Сербия","ОАЭ","Таиланд","Португалия","Испания"];
const PAL=[["#C9F04B","#071338","#B9A6FF","#071338"],["#B9A6FF","#071338","#FFFFFF","#071338"],["#0F1F52","#C9F04B","#96C8FF","#FFFFFF"],["#96C8FF","#071338","#C9F04B","#071338"],["#FFFFFF","#0F1F52","#FF6FAE","#071338"],["#FF6FAE","#071338","#FFD6E8","#071338"],["#182C68","#B9A6FF","#C9F04B","#FFFFFF"],["#071338","#96C8FF","#FF6FAE","#FFFFFF"],["#F2F0FF","#B9A6FF","#071338","#071338"],["#C9F04B","#96C8FF","#071338","#071338"]];
const SKINS=[["classic","Марина","Тёмно-синий с лаймом, базовый",0,"#13285E"],["gradient","Градиент","Мягкий: глубина и плавные переходы",120,"#3B2E8C"],["neon","Техно","Как настоящий: зелёный экран и шкала градусов",120,"#03140B"],["cyber","Кибер","Контуры, прицелы и глубокий контраст",120,"#5B14A8"],["glass","Стекло","Чистое синее стекло с бликами",120,"#2E7BFF"],["city","Неон-сити","Пальмы, неон и закатные цвета",120,"#FF4F9A"],["retro","Ретро","Синтвейв: сетка и ретро-солнце",120,"#4A0E8F"],["rainbow","Радуга","Все цвета по кругу",120,"#B46BFF"],["sonar","Сонар","Глубокая вода, коралловые точки",120,"#0A3F66"]];
const LEVELS=[[0,"Стажёр радара"],[60,"Разведчик"],[180,"Охотник за офферами"],[400,"Снайпер откликов"],[800,"Гроза HR"],[1500,"Легенда рынка"],[3000,"Мастер радара"]];
const ACH=[
 ["resume","CV","Резюме в деле","Загрузить резюме",20,s=>s.resume],
 ["globe","5+","Гражданин мира","Выбрать 5 стран и больше",20,s=>s.countries>=5],
 ["a1","1","Первый выстрел","Первый отклик",20,s=>s.applied>=1],
 ["a5","5","Разогрелись","5 откликов",40,s=>s.applied>=5],
 ["a10","10","Десятка","10 откликов",60,s=>s.applied>=10],
 ["a25","25","Конвейер","25 откликов",120,s=>s.applied>=25],
 ["a50","50","Машина откликов","50 откликов",250,s=>s.applied>=50],
 ["a100","100","Сотка","100 откликов",500,s=>s.applied>=100],
 ["int","Hi","Позвали на созвон","Первое собеседование",50,s=>s.interviews>=1],
 ["offer","$","Прямое попадание","Первый оффер",150,s=>s.offers>=1],
 ["friend","+1","Своя банда","Друг пришёл по приглашению",30,s=>s.friends>=1],
 ["dead","RIP","Санитар радара","Отметить мёртвую вакансию",15,s=>s.dead>=1],
 ["wave2","2×","Второе дыхание","Вакансия со второго поиска",20,s=>s.extraCaught>=1],
 ["swipe","×50","Свайп-машина","50 решений в ленте",40,s=>s.decided>=50]];
const DEF={
 personal:{name:"Катерина",role:"Product Designer",level:"Senior",roles:["Senior Product Designer","Lead Product Designer","Head of Design"],roleIdeas:[],sched:[9],billedDay:null,billedExtra:0,formats:["Удалёнка","Релокация"],countries:null,resume:null,portfolio:"",portfolioText:"",feedback:null,onboarded:true,spent:0,invites:[],skin:"classic",owned:["classic"],found:[],seenAch:null,lastScan:0,boosts:0},
 test:{name:"",role:"",level:"Middle",roles:[],roleIdeas:[],sched:[10],billedDay:null,billedExtra:0,formats:["Удалёнка"],countries:[],resume:null,portfolio:"",portfolioText:"",feedback:null,onboarded:false,spent:0,invites:[],skin:"classic",owned:["classic"],found:[],seenAch:null,lastScan:0,boosts:0}};

let acc="personal",profs={},marksBy={personal:{},test:{}},jobs=[],db=null,mcp=null,sampleFn=null;
let shownTab="",source="snap",syncAt=null,syncErr="",tab="radar",sheet=null,openKey=null,onbStep=0,scanning=false,busy="";
let lastRunR=null,runEnd={};
let onbRadar=false,peek="",lastRun=null,runTimers=[],qResults=null,qText="",retried=false,inviteFrom="";
const st={q:"",m:"",tags:new Set(),country:"",sort:"best",view:"feed",layout:"grid",day:"",unseen:false,allC:false,fmore:false};
try{acc=localStorage.getItem("jr-acc")==="test"?"test":"personal";const u=JSON.parse(localStorage.getItem("jr-ui")||"{}");if(u.view)st.view=u.view;if(u.sort)st.sort=u.sort;if(u.layout)st.layout=u.layout==="list"?"grid":u.layout;if(u.tab)tab=u.tab;}catch(e){}
for(const a of ["personal","test"]){let p={};try{p=JSON.parse(localStorage.getItem("jr-prof-"+a)||"{}");}catch(e){}profs[a]={...structuredClone(DEF[a]),...p};if(!SKINS.some(x=>x[0]===profs[a].skin))profs[a].skin="classic";}
try{marksBy.personal=JSON.parse(localStorage.getItem("jr-marks")||"{}");marksBy.test=JSON.parse(localStorage.getItem("jr-marks-test")||"{}");}catch(e){}
if(/^#invite-[a-z0-9]+$/i.test(location.hash))inviteFrom=location.hash.slice(8);
/* подарочная ссылка #gift-<код>: код из GIFTS зачисляется один раз на аккаунт */
const GIFTS={"k1209":1000};
function applyGift(){const m=/^#gift-([a-z0-9]+)$/i.exec(location.hash);if(!m)return;const code=m[1].toLowerCase(),n=GIFTS[code],p=P();if(!n||(p.gifts||[]).includes(code))return;p.gifts=[...(p.gifts||[]),code];p.giftCoins=(p.giftCoins||0)+n;saveProf();history.replaceState(null,"",location.pathname+location.search);setTimeout(()=>toast(`+${n} монет: подарок от Блипа`),900);}

const P=()=>profs[acc];
const marks=()=>marksBy[acc];
function saveUI(){try{localStorage.setItem("jr-ui",JSON.stringify({view:st.view,sort:st.sort,tab,layout:st.layout}));localStorage.setItem("jr-acc",acc);}catch(e){}}
let profTimer={};
function saveProf(a=acc){
  const p=profs[a];p.t=Date.now();if(p.radars)syncRadar(p);if(a==="personal")syncSettingsSoon();
  try{localStorage.setItem("jr-prof-"+a,JSON.stringify(p));}catch(e){}
  clearTimeout(profTimer[a]);
  if(db)profTimer[a]=setTimeout(()=>db.collection("profiles").doc(a).set(profs[a]).catch(()=>{}),600);
}

