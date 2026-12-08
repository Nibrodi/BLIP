/* Вкладка Магия: таро (свои рисунки карт), гороскоп, шар, печенька */
/* ---------- magic (Катерина: a cringe-fun third tab. Pure entertainment: it must read as a joke, never as advice; no reproach, no gloom) ---------- */
/* tarot: [name, what it means here, the line]. Art is a placeholder until Катерина picks real cards: put an image URL as the 4th item */
const TAROT=[["Шут","новый старт","Отклик на позицию на ступень выше окупается чаще, чем кажется.",""],["Маг","сильное портфолио","Один кейс с понятным результатом убеждает быстрее десяти скриншотов.",""],["Жрица","первый фильтр","Резюме сначала читает система отбора. Ключевые слова из вакансии ей помогут.",""],["Императрица","достойный оффер","Рынок готов платить больше, чем кажется. Сравни вилки похожих вакансий.",""],["Император","будущий руководитель","Тимлиду важно, как ты принимаешь решения. Расскажи о них, а не только о результате.",""],["Влюблённые","взаимный интерес","Хорошее совпадение видно с обеих сторон. Ты тоже выбираешь команду.",""],["Колесница","быстрый ответ","Процесс идёт бодро. Оставь в календаре окна для созвонов на этой неделе.",""],["Отшельник","пауза","Рекрутер может быть в отпуске. Тишина пока не означает отказ.",""],["Колесо фортуны","второй шанс","Вакансию перевыложили. Значит, человека ещё ищут, и откликнуться можно снова.",""],["Сила","тестовое","Тестовое по силам. Ограничь его по времени и покажи ход мысли.",""],["Башня","перемены у них","У компании реорганизация. Это про их процессы, а не про тебя.",""],["Звезда","оффер","Хорошие новости близко. Проверь почту и папку «Спам».",""],["Луна","неопределённость","HR пока молчит. Обычно это значит, что решение ещё не принято.",""],["Солнце","да","Всё складывается. Подготовь вопросы для финального созвона.",""],["Мир","новая работа","Поиск близок к финалу. Скоро будешь рассказывать о новой команде.",""]];
const TPOS=["Что было","Что думает HR","Чем кончится"];
const SIGNS=["Овен","Телец","Близнецы","Рак","Лев","Дева","Весы","Скорпион","Стрелец","Козерог","Водолей","Рыбы"];
const SIGNG=["♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓"].map(x=>x+"︎");
const HORO=["Хороший день, чтобы обновить заголовок профиля.","Звёзды советуют откликаться утром, пока голова свежая.","Удачный день для тестового. Начни с самого понятного.","Звёзды видят приглашение на созвон в ближайшие дни.","Сатурн за качество. Три сильных кейса лучше тридцати средних.","Юпитер предлагает расширить поиск. Добавь в радар ещё одну страну.","Меркурий не ретроградный, письма дойдут вовремя.","Венера за переговоры. Хороший день, чтобы обсудить условия.","Луна советует перечитать вакансию перед откликом.","Плутон за порядок. Убери из портфолио самый старый кейс.","Звёзды видят твоё имя в чьём-то шорт-листе.","Марс за смелые отклики, даже если опыта чуть меньше, чем просят.","Нептун за отдых. Вечер без вакансий тоже часть поиска.","Солнце в доме карьеры. Хороший день, чтобы написать знакомым из индустрии."];
const ADVICE=["Откликнись на вакансию, которая кажется «не совсем про тебя».","Напиши бывшему коллеге. Просто так.","Обнови первую строчку резюме. Только её.","Добавь в кейс одну цифру: сколько, на сколько или за сколько.","Выйди на улицу на двадцать минут. Вакансии подождут.","Перечитай сопроводительное вслух и поправь место, где споткнёшься.","Сохрани в избранное три вакансии, даже если пока страшно.","Добавь в радар страну, где ещё не искали.","Не больше двух созвонов в день. Звёзды так сказали.","Похвали себя за вчерашний отклик. Можно не вслух.","Ответь на письмо, которое висит с прошлой недели.","Запиши три вещи, которые у тебя получаются лучше всего.","Сегодня никаких «я не подхожу». Это решает HR.","Подготовь минутный рассказ про любимый проект.","Ляг спать пораньше. Завтра хороший день для отклика.","Убери из резюме одно слово «ответственный»."];
const LUCKC=[["лаймовый","#C9F04B"],["лиловый","#B9A6FF"],["розовый","#FF6FAE"],["голубой","#96C8FF"],["жёлтый","#FFD166"]];
const BALL=["Да","Однозначно да","Без сомнений","Скорее да","Знаки говорят да","Да, и скоро","Смело рассчитывай","Да, откликайся","Похоже на оффер","Да, но не сегодня","Звёзды за","Ещё как","Сто процентов","Да, с хорошей вилкой","Звёзды кивают","Шар подмигивает","Спроси позже","Пока туманно","Шар на созвоне","Сейчас не скажу","Потряси ещё раз","Шар думает","Ответ во вторник","Спроси после обеда","Зависит от вилки","HR ещё читает","Шар сомневается","Не в этот раз","Шар против, радар за","Нет, но шар часто врёт"];
const BQ=["Ответят на отклик?","Позовут на собес?","Будет оффер?","Пройду тестовое?"];
const COOKIE=["Завтра кто-то откроет твоё портфолио и скажет «ого».","Твой оффер уже где-то пишется в Notion.","Лучшая вакансия недели ещё не вышла. Радар караулит.","Скоро созвон, на котором твоя шутка зайдёт.","Ответ придёт, когда ты пойдёшь в душ.","Тестовое окажется короче, чем в описании.","Рекрутер запомнит тебя по кейсу, а не по фото.","Скоро ты будешь выбирать из двух офферов.","Вилка окажется выше, чем в вакансии.","На собесе спросят то, что ты точно знаешь.","Сегодня хороший день, чтобы поправить одну строчку в резюме.","Бывший коллега вспомнит о тебе в нужный момент.","Твоё сопроводительное прочитают до конца.","Скоро будет команда, где созвоны заканчиваются раньше.","Через месяц эта неделя станет смешной историей.","В пятницу придёт письмо, которое не испортит выходные.","С будущим тимлидом найдётся общий любимый сериал.","Одна из сегодняшних вакансий окажется лучше, чем выглядит.","Удача любит тех, кто откликается до обеда.","Скоро снова будешь объяснять родственникам, кем работаешь.","Скоро у тебя будет пропуск в новый офис. Или ссылка в новый Slack.","В новой команде кофе будет лучше. Печенька проверила.","Ноутбук на новой работе будет быстрее этого.","Скоро ты скажешь «у нас в команде» про новую команду.","Звонок с незнакомого номера окажется рекрутером, а не банком.","Вакансия мечты тоже ищет тебя. Просто у неё нет радара.","На собесе спросят про любимый проект. Готовь историю.","Скоро кто-то напишет «а вы ещё в поиске?».","Первый рабочий день начнётся с хорошего настроения.","Печенька не знает, кто ответит. Но она за тебя."];
let mg={spread:null,ball:"",job:"",deal:false,busy:false,q:"",askedQ:"",asking:false,reveal:false,lastBall:"",ckAnim:false,zpick:false,zanim:false};
const reducedMo=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const seededShuffle=(a,seed)=>{const r=rng(seed),b=[...a];for(let i=b.length-1;i>0;i--){const k=Math.floor(r()*(i+1));[b[i],b[k]]=[b[k],b[i]];}return b;};
const cookieOpen=()=>P().cookieDay===today();
const cookieText=n=>seededShuffle(COOKIE,acc+"ck"+today())[(Math.max(1,n||1)-1)%COOKIE.length];
function openCookie(){const p=P();if(p.cookieDay!==today()){p.cookieDay=today();p.cookieN=1;saveProf();}mg.ckAnim=true;}
const cookieSVG=(sz=30)=>`<svg width="${sz}" height="${Math.round(sz*.8)}" viewBox="0 0 40 32" aria-hidden="true"><path d="M19.6 10.4l9.8-7.2 1.7 2.4-9.6 7.1z" fill="#fff" stroke="#071338" stroke-width="1.1" stroke-linejoin="round"/><path d="M3.5 21C3 11.8 10.6 5.4 19.6 6.6 28.6 7.8 36.6 14.4 36.5 23 31.2 19 24.6 19.6 20.6 25.8 16.6 20.4 9.6 18.6 3.5 21z" fill="#F6C25B" stroke="#071338" stroke-width="1.4" stroke-linejoin="round"/><path d="M20.6 25.8C19.8 19.4 16.4 13.8 11.4 11" fill="none" stroke="#071338" stroke-width="1.2" stroke-linecap="round"/><circle cx="29" cy="14" r="1.1" fill="#C27A1E"/><circle cx="12.4" cy="18" r="1" fill="#C27A1E"/></svg>`;
function cookieHTML(where){const p=P(),open=cookieOpen(),a=mg.ckAnim&&open;
  return `<button class="ck ${open?"open":"idle"} ${a?"crack":""}" style="animation-delay:${-(Date.now()%4500)/1000}s" ${open?'tabindex="-1" aria-hidden="true"':`data-ckopen aria-label="Открыть печеньку"`}><i class="ckl"></i><i class="ckr"></i></button>
    <p class="ckt ${a?"pop":""} ${open?"":"hint"}">${open?esc(cookieText(p.cookieN)):"Нажми на печеньку"}</p>
    ${open?`<button class="btn ghost ckmore" data-ckmore>Ещё одна · 1 <i class="coin"></i></button>`:""}`;}
function renderCookieSheet(){return sheetWrap(`<h2>Печенька дня</h2><div class="ckpop">${cookieHTML("pop")}</div><p class="small muted ckfoot">Это шутка, а не прогноз 🙂</p>`,"cookie");}
/* ---------- tarot art: own cards in the spirit of an old printed deck ---------- */
const TI="#071338",TPA="#F4EEDD",TY="#FFD166",TL="#C9F04B",TV="#B9A6FF",TP="#FF6FAE",TB="#96C8FF",TW="#FFFFFF";
const tS=(w=1.5)=>`stroke="${TI}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const tLn=(d,w=1.5,c=TI)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const tF=(d,fill,w=1.5)=>`<path d="${d}" fill="${fill}" ${tS(w)}/>`;
const tC=(x,y,r,fill,w=1.4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${w?tS(w):""}/>`;
const tBl=(x,y,r=2.3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${TL}" stroke="${TI}" stroke-width="1"/>`;
const tSp=(x,y,s,fill=TW,w=0)=>`<path d="M${x} ${y-s}Q${x} ${y} ${x+s} ${y}Q${x} ${y} ${x} ${y+s}Q${x} ${y} ${x-s} ${y}Q${x} ${y} ${x} ${y-s}Z" fill="${fill}" ${w?tS(w):""}/>`;
function tStar(x,y,R,r,n,fill,w=1.3){let d="";for(let i=0;i<n*2;i++){const a=Math.PI*i/n-Math.PI/2,q=i%2?r:R;d+=(i?"L":"M")+(x+q*Math.cos(a)).toFixed(1)+" "+(y+q*Math.sin(a)).toFixed(1);}return tF(d+"Z",fill,w);}
function tRays(x,y,r1,r2,n,w=1.3,from=0,to=360){let d="";for(let i=0;i<n;i++){const a=(from+(to-from)*i/(n-(to-from===360?0:1)))*Math.PI/180;d+=`M${(x+r1*Math.cos(a)).toFixed(1)} ${(y+r1*Math.sin(a)).toFixed(1)}L${(x+r2*Math.cos(a)).toFixed(1)} ${(y+r2*Math.sin(a)).toFixed(1)}`;}return tLn(d,w);}
function tHatch(x,y,n,dx,dy,len,w=1){let d="";for(let i=0;i<n;i++)d+=`M${x+i*dx} ${y+i*dy}l${len[0]} ${len[1]}`;return tLn(d,w);}
/* a head in the style of the app's funny faces */
function tHd(x,y,r,fill,mood="smile",lk=0){
  const ex=r*.4,ey=y-r*.1,er=Math.max(.95,r*.14),cx=x+lk;let e="",m="";
  if(mood==="sleep")e=tLn(`M${cx-ex-1.5} ${ey}q1.5 1.4 3 0M${cx+ex-1.5} ${ey}q1.5 1.4 3 0`,1.1);
  else if(mood==="cool")e=`<path d="M${cx-ex-2.6} ${ey-1.5}h${ex*2+5.2}v1.2q-.2 2.6-2.6 2.6h-.4q-2.2 0-2.2-2.4h-${ex*2-4.4}q0 2.4-2.2 2.4h-.4q-2.4 0-2.6-2.6z" fill="${TI}"/>`;
  else if(mood==="happy")e=tLn(`M${cx-ex-1.5} ${ey+.6}q1.5-1.6 3 0M${cx+ex-1.5} ${ey+.6}q1.5-1.6 3 0`,1.1);
  else e=`<circle cx="${cx-ex}" cy="${ey}" r="${er}" fill="${TI}"/><circle cx="${cx+ex}" cy="${ey}" r="${er}" fill="${TI}"/>`;
  if(mood==="wow")m=`<ellipse cx="${cx}" cy="${y+r*.42}" rx="${r*.15}" ry="${r*.2}" fill="${TI}"/>`;
  else if(mood==="flat")m=tLn(`M${cx-r*.22} ${y+r*.42}h${r*.44}`,1.1);
  else m=tLn(`M${cx-r*.3} ${y+r*.3}q${r*.3} ${r*.32} ${r*.6} 0`,1.1);
  const bl=r>5?`<circle cx="${cx-r*.62}" cy="${y+r*.25}" r="${r*.16}" fill="${TP}" opacity=".6"/><circle cx="${cx+r*.62}" cy="${y+r*.25}" r="${r*.16}" fill="${TP}" opacity=".6"/>`:"";
  return tC(x,y,r,fill)+bl+e+m;
}
const tRobe=(x,top,bot,wt,wb,fill)=>tF(`M${x-wt} ${top+2}Q${x} ${top-3} ${x+wt} ${top+2}L${x+wb} ${bot}Q${x} ${bot+2} ${x-wb} ${bot}Z`,fill);
const tArm=(d,w=2.6)=>tLn(d,w+1.6)+tLn(d,w-.2,TW);
const tHand=(x,y)=>tC(x,y,1.7,TW,1.1);
const tCloud=(x,y,s=1,f=TW)=>`<g transform="translate(${x} ${y}) scale(${s})">${tF("M-10 4q-5 0-5-4.5t5-4.5q1-6 7-6 4.5 0 6.5 3.5 1.5-1 3.5-1 5 0 5 5 4.5.5 4.5 4t-5 3.5z",f,1.3/s)}</g>`;

const TROM=["0","I","II","III","IV","VI","VII","IX","X","VIII","XVI","XVII","XVIII","XIX","XXI"];
const TART=[
/* 0 Шут: смелый отклик */
{bg:TL,a:()=>
  tRays(79,22,11.5,19,14,1.2)+tC(79,22,9,"#FFF6CF")+
  tF("M6 94L17 81L24 87L35 72L46 85L57 75L68 87L80 77L94 86V125H6Z",TV)+
  tF("M32.5 76L35 72L37.8 76L36 75.2L34.2 77Z",TW,1)+tF("M54.6 78L57 75L59.6 78.4L57.8 77.4Z",TW,1)+
  tF("M6 100C22 97 44 96.5 59 98.5C63 99.5 63.5 102.5 61 105L55 125H6Z",TW)+
  tHatch(12,107,6,7,1,[3,4],1)+tHatch(16,116,5,7,0,[3,4],1)+
  tLn("M41 89L38.5 98.5",3.2)+tLn("M48.5 89L55 95.5",3.2)+
  tRobe(44,64,91,8,10.5,TP)+[[39,71],[47,70],[42,78],[50,79],[38,85],[46,86]].map(([x,y])=>tC(x,y,1.25,TW,.8)).join("")+
  tArm("M39 67.5L31.5 76")+tHand(31,76.5)+
  tArm("M49.5 67L59 58.5")+tHand(59.5,58)+
  tLn("M58 56Q60 51 63.5 51",1,TI).replace('fill="none"','fill="none" stroke-dasharray="1.6 2.2"')+
  tF("M63 51.5L81 41L71 55.5L69 49.5Z",TW,1.3)+tLn("M69 49.5L81 41",1)+
  tHd(44,55,7.2,TW,"smile",1)+tF("M38.6 50.6L46.5 37.5L50.6 49.4Q45 47.4 38.6 50.6Z",TV,1.3)+tBl(46.6,37.2,2.2)},
/* I Маг: портфолио */
{bg:TY,a:()=>
  tLn("M50 21.5C47 17.5 42 17.5 42 21.5S47 25.5 50 21.5 58 17.5 58 21.5 53 25.5 50 21.5Z",1.6)+
  tRobe(50,46,92,10,15,TP)+tF("M46.5 46.5H53.5L55.5 92H44.5Z",TW,1.2)+tLn("M42 66H58",1.4)+
  tArm("M58 50L64.5 34")+tLn("M63 37L69 16",3.4)+tLn("M63 37L69 16",1.6,TW)+tHand(64.3,35)+tSp(69.5,14,5,TL,1)+
  tArm("M42 50L33 65")+tHand(32.6,65.6)+
  tHd(50,38,7.8,TW,"smile")+
  tF("M12 84H88V96H12Z",TW,1.5)+tLn("M18 96V113M82 96V113",2.4)+
  tF("M21 70.5H37V81.5H21Z",TI,1.4)+tSp(29,76,3.4,TL)+tF("M18.5 84L21 81.5H37L39.5 84Z",TV,1.2)+
  tF("M65 74H73.5V84H65Z",TV,1.3)+tLn("M73.5 76.5Q77 77 76.5 79.5T73.5 82",1.3)+tLn("M67.5 71Q66.5 69 68 67.5M71 71Q70 69 71.5 67.5",1)+
  [14,23,32,41,50,59,68,77,86].map((x,i)=>tF(`M${x-2.4} ${119.5}q-2.6-4 0-6`,TL,.9)+tC(x,116.5+(i%2)*2,3.1,i%3?TP:TW,1.2)+tC(x,116.5+(i%2)*2,1,TY,.7)).join("")},
/* II Жрица: тайный робот (буквы на колоннах: H и R) */
{bg:"#6446F0",a:()=>
  [[30,16],[70,20],[86,40],[14,46],[60,12]].map(([x,y])=>tSp(x,y,2.2,TW)).join("")+
  tF("M21 30H79V112H21Z",TV,1.4)+[[29,40],[43,40],[57,40],[71,40],[36,52],[64,52],[29,64],[71,64],[36,76],[64,76],[29,88],[71,88],[36,100],[64,100]].map(([x,y])=>tC(x,y,2,TP,.9)+tLn(`M${x} ${y-2}v-1.4`,.9)).join("")+
  tF("M6 112H94V125H6Z","#3B26AE",1.4)+
  tF("M8 18H23V25H8Z",TI,1.2)+tF("M9.5 25H21.5V112H9.5Z",TI,1.2)+`<text x="15.5" y="64" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="8" fill="${TPA}">H</text>`+
  tF("M77 18H92V25H77Z",TPA,1.2)+tF("M78.5 25H90.5V112H78.5Z",TPA,1.2)+`<text x="84.5" y="64" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="8" fill="${TI}">R</text>`+
  tRobe(50,64,112,13,19,TB)+tLn("M50 66V108M44 80H56",2.2,TW)+
  tF("M41 78.5H59V90H41Z",TW,1.2)+`<text x="50" y="87" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="6" fill="${TI}">CV</text>`+
  tHand(40.6,84)+tHand(59.4,84)+
  tLn("M50 37V30",1.4)+tBl(50,28.8,2.4)+
  tF("M35.5 44H38.5V52H35.5ZM61.5 44H64.5V52H61.5Z",TV,1)+
  tF("M38 37H62V60Q62 62 60 62H40Q38 62 38 60Z",TPA,1.5)+tF("M41.5 41.5H58.5V53Q58.5 55 56.5 55H43.5Q41.5 55 41.5 53Z",TI,1)+
  `<rect x="44.5" y="45" width="3.4" height="4.2" rx="1" fill="${TL}"/><rect x="52.1" y="45" width="3.4" height="4.2" rx="1" fill="${TL}"/>`+tLn("M46.5 52H53.5",1,TL)+
  tF("M34 114Q50 124.5 66 114Q50 119 34 114Z",TL,1.2)},
/* III Императрица: щедрая вилка */
{bg:TL,a:()=>
  tF("M6 70Q22 58 40 66T74 60 94 64V125H6Z",TV,1.4)+
  tF("M21 56Q21 50 27 50H63Q69 50 69 56V100H21Z",TP,1.5)+
  tRobe(45,54,104,10.5,17,TW)+[[40,66],[49,64],[44,74],[52,77],[38,84],[47,88],[55,92],[36,97]].map(([x,y])=>tC(x,y,1.5,TP,.8)).join("")+
  tLn("M61 22V38M64.6 21V38M68.4 21V38M72 22V38",3.2)+tLn("M61 22V38M64.6 21V38M68.4 21V38M72 22V38",1.4,TW)+
  tF("M59.5 37H73.5V40.5Q66.5 46 59.5 40.5Z",TW,1.3)+tLn("M66.5 44V108",3.6)+tLn("M66.5 44V108",1.8,TW)+
  tArm("M53 60L65 69")+tHand(66.5,69.5)+
  tHd(45,44,7.8,TW,"happy")+
  tStar(38,33,2.6,1.1,5,TY,.8)+tStar(45,30.5,3,1.2,5,TY,.8)+tStar(52,33,2.6,1.1,5,TY,.8)+tBl(45,24.6,1.8)+
  [9,16,23,30,77,84,91].map((x,i)=>tLn(`M${x} 125V${104+(i%2)*3}`,1.1)+[0,3.4,6.8].map(o=>`<ellipse cx="${x}" cy="${103+(i%2)*3+o}" rx="1.6" ry="2.3" fill="${TY}" stroke="${TI}" stroke-width=".8"/>`).join("")).join("")+
  tC(26,116,5,TY,1.2)+tC(34,119,4.4,TY,1.2)+`<text x="26" y="118" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="5" fill="${TI}">$</text>`},
/* IV Император: будущий тимлид */
{bg:TP,a:()=>
  tF("M6 74L20 54L30 64L44 44L58 62L70 50L94 72V125H6Z",TV,1.4)+tF("M41.6 47.3L44 44L46.6 47.7L44.8 47Z",TW,1)+
  tF("M30 34Q30 26 38 26H62Q70 26 70 34V86H30Z",TY,1.5)+tHatch(34,30,5,8,0,[0,4],1)+
  tLn("M50 92V105",4.4)+tLn("M30 110L50 104L70 110M38 113L50 104L62 113",2.4)+[[30,110],[70,110],[38,113],[62,113]].map(([x,y])=>tC(x,y+1.4,2.3,TI,0)).join("")+
  tRobe(50,52,90,11,15,TW)+tLn("M50 54V88",1.6,"#3B26AE")+tLn("M39.6 70H60.4",1.6,"#3B26AE")+
  tF("M24 86Q24 82 28 82H72Q76 82 76 86V92H24Z",TY,1.5)+
  tLn("M43 92V101M57 92V101",4.4)+
  tArm("M60 56L66 64")+tF("M62.5 61H70V69.5Q70 71 68.5 71H64Q62.5 71 62.5 69.5Z",TW,1.2)+tLn("M70 63Q73 63.5 72.6 66T70 68.6",1.1)+tLn("M64.6 58Q63.6 56 65 54.5M67.8 58Q66.8 56 68.2 54.5",1)+
  tArm("M40 56L34 64")+tC(33.4,66,3.6,TL,1.2)+
  tHd(50,43,7.8,TW,"cool")+
  tF("M42.4 37L43.4 29.5L47 33.5L50 28L53 33.5L56.6 29.5L57.6 37Q50 35 42.4 37Z",TY,1.2)+tBl(50,26.4,2)},
/* VI Влюблённые: мэтч */
{bg:TB,a:()=>
  tRays(50,30,16.5,22,16,1.3)+tC(50,30,14,TL,1.5)+tF("M50 37.5L44.2 31.8A3.5 3.5 0 1 1 50 27.3 3.5 3.5 0 1 1 55.8 31.8Z",TP,1.3)+
  tF("M6 102Q50 90 94 102V125H6Z",TV,1.4)+tHatch(16,110,8,9,0,[3,3],1)+
  tLn("M24 104V95M32 104V95",3)+tRobe(28,78,96,7,9,TP)+tArm("M33 82L40 87")+tHand(40.6,87.4)+
  tHd(28,69,7.2,TW,"happy",1.3)+tF("M22 64Q28 57 35 63Q29 61.4 22 64Z",TY,1.1)+
  tLn("M66 92V104M76 92V104",3)+
  tF("M59 59H77L83 65V92H59Z",TW,1.5)+tF("M77 59V65H83Z",TV,1.1)+tLn("M64 78H78M64 82.5H78M64 87H73",1.1)+
  tC(66.5,67.5,1.1,TI,0)+tC(74.5,67.5,1.1,TI,0)+tLn("M67.6 71.2q3 2.6 5.8 0",1.1)+tC(64.6,70.2,1,TP,0)+tC(76.4,70.2,1,TP,0)+
  tArm("M59 80L52 85")+tHand(51.6,85.6)+
  tF("M46 80.5L42.6 77.2A2.1 2.1 0 1 1 46 74.6 2.1 2.1 0 1 1 49.4 77.2Z",TP,1)+tSp(41,70,1.8)+tSp(52,71,1.4)},
/* VII Колесница: быстрый ответ */
{bg:TY,a:()=>
  tF("M6 6H94V22Q88 27 82 22T70 22 58 22 46 22 34 22 22 22 10 22 6 22Z",TI,1.2)+[[14,12],[28,16],[44,11],[60,15],[76,11],[88,16]].map(([x,y])=>tStar(x,y,2.2,.9,5,TY,0)).join("")+
  tF("M6 92V66H14V60H24V70H32V56H40V92Z",TV,1.2)+tF("M64 92V62H72V54H80V66H88V58H94V92Z",TV,1.2)+
  tF("M6 92H94V125H6Z",TW,1.4)+tHatch(10,98,9,10,0,[6,0],1)+tHatch(14,108,8,10,0,[6,0],1)+
  tLn("M8 72H24M12 80H28M6 88H22",1.6,TI)+
  tF("M34 58Q34 54 38 54Q41 54 41.5 58L44 82H36.5Z",TP,1.4)+
  tF("M37 79H63Q66 79 66 82V85H37Z",TP,1.4)+tLn("M51 86V97",3.6)+tLn("M37 100H65",2.4)+[37,51,65].map(x=>tC(x,103,2.6,TI,0)).join("")+
  tRobe(49,60,82,7,8,TW)+tLn("M54 80H66V95",3.4)+tLn("M66 95H70",3)+
  tLn("M40 46H32M41 50H34M41 42H35",1.1)+
  tArm("M54 64L66 58")+tF("M65.5 48H72.5Q74 48 74 49.5V58.5Q74 60 72.5 60H65.5Q64 60 64 58.5V49.5Q64 48 65.5 48Z",TI,1)+`<rect x="65.6" y="49.8" width="6.8" height="8" rx=".8" fill="${TL}"/>`+tHand(66,60.5)+
  tHd(48.5,50,7.3,TW,"wow",1.2)+
  tF("M68 28H88Q92 28 92 32V37Q92 41 88 41H74L70 44.5V41Q68 41 68 37V32Q68 28 68 28Z",TW,1.3)+tLn("M72 32.6H86M72 36.6H81",1.1)+tC(90.5,28.5,3.6,TP,1.1)+`<text x="90.5" y="30.4" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="5" fill="${TW}">1</text>`},
/* IX Отшельник: HR в отпуске */
{bg:"#2A2470",a:()=>
  [[14,14],[30,24],[78,14],[88,32],[20,40],[64,22]].map(([x,y],i)=>i%2?tC(x,y,.9,TW,0):tSp(x,y,2,TW)).join("")+tC(84,20,5,TPA,1.1)+tC(86.6,18.6,4.4,"#2A2470",0)+
  tF("M6 98L24 84L36 92L54 76L70 88L94 74V125H6Z",TV,1.3)+tF("M51.4 78.4L54 76L56.6 78.6L55 78.4L53 80Z",TW,.9)+
  tF("M6 112Q30 102 52 108T94 104V125H6Z",TPA,1.4)+tHatch(14,116,7,11,0,[4,-1],1)+
  tLn("M31 58L26.5 114",3.6)+tLn("M31 58L26.5 114",1.8,TY)+
  tF("M32 56Q44 42 56 56L64 112H25Z",TV,1.5)+tLn("M44 60V110",1.1)+
  tF("M35.5 52Q44 34 53 52Q44 47 35.5 52Z",TV,1.4)+
  tArm("M55 62L66 58")+tLn("M68 52V57",1)+
  `<circle cx="68.5" cy="64" r="11" fill="${TL}" opacity=".28"/>`+tF("M64 57H73L74.5 59.5V68.5L73 71H64L62.5 68.5V59.5Z",TY,1.3)+tStar(68.5,64,3.6,1.5,6,TL,.8)+tHand(66.6,58)+
  tHand(31,60)+
  tHd(44,47,7.4,TW,"cool")},
/* X Колесо фортуны: перевыложили */
{bg:TV,a:$=>
  tCloud(17,17,1)+tCloud(82,16,.9)+tCloud(16,112,.9)+tCloud(84,110,1)+
  tC(50,64,30,TY,1.6)+`<defs><path id="tw${$}" d="M50 64m-25.6 0a25.6 25.6 0 1 1 51.2 0a25.6 25.6 0 1 1-51.2 0"/></defs><text font-family="Unbounded,sans-serif" font-weight="700" font-size="4.3" fill="${TI}" letter-spacing=".25"><textPath href="#tw${$}">НОВАЯ ВАКАНСИЯ ✦ НОВАЯ ВАКАНСИЯ ✦ НОВАЯ ВАКАНСИЯ ✦</textPath></text>`+
  tC(50,64,21,TW,1.4)+tRays(50,64,7,21,8,1.4)+tC(50,64,7,TP,1.4)+tBl(50,64,2.4)+
  tLn("M14 46Q8 66 18 86",1.8)+tF("M14.2 82.8L19 88.6L20.8 81.4Z",TI,1)+
  tLn("M86 82Q92 62 82 42",1.8)+tF("M85.8 45.2L81 39.4L79.2 46.6Z",TI,1)+
  tHd(50,28,4.4,TW,"happy")},
/* VIII Сила: тестовое */
{bg:TL,a:()=>
  tF("M6 80L22 64L36 74L54 58L72 72L94 60V125H6Z",TV,1.3)+
  tLn("M33 23.5C30.6 20.4 26.6 20.4 26.6 23.5S30.6 26.6 33 23.5 39.4 20.4 39.4 23.5 35.4 26.6 33 23.5Z",1.5)+
  tRobe(33,48,114,9,14,TW)+tLn("M24 76Q33 79 42 76",1.2)+
  tArm("M27 52L20 63")+tF("M14.5 61H22.5L21.5 67.5Q18.5 69.5 15.5 67.5Z",TV,1.1)+tLn("M17 58.6Q16 57 17.4 55.4M20 58.6Q19 57 20.4 55.4",.9)+tHand(21.6,64)+
  tHd(33,38,7.4,TW,"happy",.8)+[[27,32.4],[30.6,30.4],[35.4,30.4],[39,32.4]].map(([x,y])=>tC(x,y,1.5,TP,.8)).join("")+
  `<ellipse cx="70" cy="100" rx="20" ry="11" fill="${TY}" stroke="${TI}" stroke-width="1.5"/>`+tLn("M58 108V116M66 110V117M76 110V117M84 107V115",3)+
  tLn("M89 97Q95 90 90 84",2)+tC(90,83,2.2,"#F4A93B",1)+
  tC(54,86,11,"#F4A93B",1.5)+tC(54,87,7,TY,1.3)+tC(51.2,85.4,1,TI,0)+tC(56.8,85.4,1,TI,0)+tF("M53 88.4H55L54 89.6Z",TI,.8)+tLn("M51.8 90.6q2.2 1.8 4.4 0",1)+
  tArm("M40 60L50 78")+tHand(50.4,78.6)+
  tF("M64 66L80 64L82 80L66 82Z",TW,1.3)+tLn("M68 70.5L76 69.5M68.6 75L73.6 74.4",1)+tLn("M74 78L76.4 80.4L81 74",1.6,"#3B26AE")},
/* XVI Башня: реорг */
{bg:"#1C2266",a:()=>
  tCloud(18,44,1.1,"#3B4590")+tCloud(84,58,1,"#3B4590")+tCloud(76,100,.9,"#3B4590")+
  tF("M24 125L30 106L42 101H58L70 106L76 125Z",TV,1.4)+tHatch(32,112,5,7,0,[3,5],1)+
  tF("M38 36H62V104H38Z",TPA,1.5)+
  [0,1,2].map(c=>[0,1,2,3,4,5].map(r=>`<rect x="${41.5+c*6.6}" y="${42+r*10}" width="4" height="5.6" rx=".6" fill="${(c+r)%4===1?TP:TI}"/>`).join("")).join("")+
  tF("M43 36Q44 30 48 31Q49 26 53 29Q56 27 57 36Z",TP,1.1)+
  tF("M84 6H94L80 19H87L62 38L71 24H64Z",TY,1.2)+
  `<g transform="translate(3 22) rotate(26 74 18)">${tF("M65 22L66.5 14L70.5 18.5L74 12L77.5 18.5L81.5 14L83 22Q74 20 65 22Z",TL,1.2)}</g>`+
  `<g transform="rotate(-22 18 72)">${tF("M13 62H23V67H13Z",TW,1)+tLn("M18 67V70M11 70H25M11 70V73M25 70V73",1)+tF("M7 73H15V78H7ZM21 73H29V78H21Z",TW,1)}</g>`+
  `<g transform="rotate(18 82 84)">${tF("M78 76H86V80H78Z",TW,1)+tLn("M82 80V82.5M77 82.5H87M77 82.5V84.5M87 82.5V84.5",.9)+tF("M73.5 84.5H80.5V88.5H73.5ZM83.5 84.5H90.5V88.5H83.5Z",TW,.9)}</g>`+
  [[30,30],[26,50],[70,46],[88,40],[30,90],[86,70],[16,98]].map(([x,y])=>tF(`M${x} ${y-2.4}Q${x+1.8} ${y} ${x} ${y+2}Q${x-1.8} ${y} ${x} ${y-2.4}Z`,TY,.7)).join("")},
/* XVII Звезда: оффер */
{bg:"#3B26AE",a:()=>
  tStar(50,27,15,6,8,TY,1.4)+[[18,16],[82,14],[14,40],[86,38],[30,50],[72,48],[66,12]].map(([x,y])=>tStar(x,y,3.2,1.3,8,TW,.8)).join("")+
  tF("M6 92Q28 86 50 90T94 88V125H6Z",TB,1.4)+tLn("M18 100Q24 98 30 100M60 104Q66 102 72 104M36 114Q42 112 48 114M76 116Q82 114 88 116",1.1)+
  tF("M6 98Q14 90 34 94L38 104Q22 108 6 108Z",TV,1.3)+
  tLn("M26 99L32 104",3.4)+tRobe(33,74,99,7.5,11,TP)+
  tArm("M38 78L47 70")+tArm("M30 79L40 72")+
  tHd(31,64,7.2,TW,"wow",1.3)+
  tF("M50 56H78Q80 56 80 58V74Q80 76 78 76H50Q48 76 48 74V58Q48 56 50 56Z",TW,1.4)+tLn("M48.6 57L64 67.6L79.4 57",1.2)+tStar(64,67.6,3.4,1.4,5,TL,1)+tHand(47.4,70)+tHand(40.6,72)+
  tLn("M62 88Q64 92 62 96M68 86Q70 90 68 94",1,TW)},
/* XVIII Луна: тишина */
{bg:"#1A2560",a:()=>
  tRays(50,29,16.5,22,20,1.2).replace(`stroke="${TI}"`,`stroke="${TY}"`)+tC(50,29,14,TY,1.5)+tF("M50 15A14 14 0 0 0 50 43A10 14 0 0 1 50 15Z","#F4C04B",0)+
  tLn("M53 26.5q2 1.6 4 0",1.2)+tLn("M54 34q1.6.8 3 0",1.1)+tC(46.5,32.5,1.6,TP,0)+
  [[34,46],[42,52],[58,50],[66,44],[50,56]].map(([x,y])=>tF(`M${x} ${y-2.2}Q${x+1.7} ${y} ${x} ${y+1.8}Q${x-1.7} ${y} ${x} ${y-2.2}Z`,TY,.7)).join("")+
  tF("M8 104V64H10V60H13V64H16V60H19V64H22V104Z",TV,1.2)+tF("M13 70H17V76H13Z",TI,.8)+
  tF("M78 104V64H80V60H83V64H86V60H89V64H92V104Z",TV,1.2)+tF("M83 70H87V76H83Z",TI,.8)+
  tF("M6 100Q50 92 94 100V125H6Z","#3B26AE",1.4)+
  tF("M46 100Q50 96 54 100L60 125H40Z",TPA,1.1)+
  tF("M6 112Q50 105 94 112V125H6Z",TB,1.4)+
  `<ellipse cx="28" cy="96" rx="6.5" ry="4.6" fill="${TPA}" stroke="${TI}" stroke-width="1.3"/>`+tC(25,88.5,4.2,TPA,1.3)+tF("M21.6 86.4L22 81.6L25 84.6ZM28.4 86.4L28 81.6L25 84.6Z",TPA,1)+tC(24,88,.8,TI,0)+tC(26.6,88,.8,TI,0)+tLn("M34 97Q39 94 37 89",1.6)+
  tF("M44 104H56Q57.5 104 57.5 105.5V122H42.5V105.5Q42.5 104 44 104Z",TI,1.2)+`<rect x="44.4" y="106.2" width="11.2" height="10" rx="1" fill="${TB}"/>`+
  tF("M57 92H73Q77 92 77 96Q77 100 73 100H62L58.5 103V100Q57 100 57 96Z",TW,1.2)+[63.5,67.5,71.5].map(x=>tC(x,96,1.1,TI,0)).join("")},
/* XIX Солнце: да! */
{bg:TB,a:()=>{let r="";for(let i=0;i<16;i++){const a=i*Math.PI/8,b=a+Math.PI/16,c=a-Math.PI/16,R=i%2?22:25;r+=`M${(50+17*Math.cos(c)).toFixed(1)} ${(33+17*Math.sin(c)).toFixed(1)}L${(50+R*Math.cos(a)).toFixed(1)} ${(33+R*Math.sin(a)).toFixed(1)}L${(50+17*Math.cos(b)).toFixed(1)} ${(33+17*Math.sin(b)).toFixed(1)}`;}
  return tF(r,TY,1.1)+tC(50,33,16,TY,1.6)+tLn("M43 30.5q2.2-2.4 4.4 0M52.6 30.5q2.2-2.4 4.4 0",1.3)+tLn("M44.5 37q5.5 5.4 11 0",1.4)+tC(42,36,1.8,TP,0)+tC(58,36,1.8,TP,0)+
  [16,30,70,84].map((x,i)=>tLn(`M${x} 80V${64+(i%2)*4}`,1.6)+tC(x,62+(i%2)*4,5.6,TY,1.2)+tC(x,62+(i%2)*4,2.4,"#8C5A2B",1)).join("")+
  tF("M6 78H94V96H6Z",TPA,1.4)+tLn("M6 87H94M18 78V87M34 78V87M50 78V87M66 78V87M82 78V87M10 87V96M26 87V96M42 87V96M58 87V96M74 87V96M90 87V96",.9)+
  tF("M6 108Q50 102 94 108V125H6Z",TL,1.4)+
  tLn("M40 110V119M48 110V119",3)+tRobe(44,92,112,7,9,TP)+
  tArm("M49 96L57 84")+tLn("M58 66V112",1.8)+tF("M58 66L85 68.5L80 74.5L85 80.5L58 80Z",TW,1.3)+`<text x="69" y="77" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="7" fill="${TI}">ДА!</text>`+tHand(57.4,85)+
  tArm("M39 96L33 103")+tHand(32.6,103.6)+
  tHd(44,83,7.2,TW,"happy")}},
/* XXI Мир: новая работа */
{bg:TV,a:()=>{let lv="";for(let i=0;i<28;i++){const a=i*Math.PI*2/28,x=50+23.5*Math.cos(a),y=66+35*Math.sin(a);lv+=`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.6" ry="1.8" transform="rotate(${(a*180/Math.PI+90+(i%2?30:-30)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${TL}" stroke="${TI}" stroke-width=".9"/>`;}
  return lv+
  tF("M45 30L50 33L55 30V36L50 33L45 36Z",TP,1.1)+tF("M45 99L50 102L55 99V105L50 102L45 105Z",TP,1.1)+
  tF("M37 66H63Q65 66 65 68V82H35V68Q35 66 37 66Z",TP,1.4)+tF("M40 56H60V66H40Z",TW,1.4)+tLn("M40 60Q43 63 46 60T52 60 58 60 60 60",1)+tLn("M35 74Q41 77 47 74T59 74 65 74",1.1)+tLn("M32 82H68",1.8)+
  tF("M49 46H51V56H49Z",TY,1)+tF("M50 39.5Q53 43 50 45.6Q47 43 50 39.5Z",TL,1)+
  [[16,16,TL,"happy"],[84,16,TW,"cool"],[16,112,TY,"smile"],[84,112,TP,"wow"]].map(([x,y,f,m])=>tHd(x,y,7,f,m)).join("")}}
];
let tUid=0;
function tSvg(i){const A=TART[i],u=++tUid,n=TAROT[i][0].toUpperCase(),L=n.length>9;
  return `<svg class="tsvg" viewBox="0 0 100 154" aria-hidden="true"><defs><clipPath id="tc${u}"><rect x="6" y="6" width="88" height="119" rx="2"/></clipPath></defs>
  <rect width="100" height="154" rx="8" fill="${TPA}"/><g clip-path="url(#tc${u})"><rect x="6" y="6" width="88" height="119" fill="${A.bg}"/>${A.a(u)}</g>
  <rect x="6" y="6" width="88" height="119" rx="2" fill="none" stroke="${TI}" stroke-width="1.6"/>
  <rect x="${50-TROM[i].length*2.6-4}" y="6" width="${TROM[i].length*5.2+8}" height="10" fill="${TPA}" stroke="${TI}" stroke-width="1.2"/><text x="50" y="13.6" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="6" fill="${TI}">${TROM[i]}</text>
  <rect x="6" y="129.5" width="88" height="18.5" rx="2" fill="${TPA}" stroke="${TI}" stroke-width="1.3"/><text x="50" y="141.6" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="${L?6.2:7.2}" letter-spacing="${L?0:.4}" fill="${TI}" ${n.length>12?'textLength="80" lengthAdjust="spacingAndGlyphs"':""}>${n}</text></svg>`;}
function tBack(){const u=++tUid;let st="";[[18,20],[82,22],[16,104],[84,100],[26,62],[74,64]].forEach(([x,y])=>st+=tSp(x,y,2.4,TV));
  return `<svg class="tsvg" viewBox="0 0 100 154" aria-hidden="true"><rect width="100" height="154" rx="8" fill="${TPA}"/><rect x="6" y="6" width="88" height="142" rx="3" fill="#0F1F52" stroke="${TI}" stroke-width="1.6"/>
  <rect x="10" y="10" width="80" height="134" rx="2" fill="none" stroke="${TV}" stroke-width=".8" stroke-dasharray="2 2.4"/>${st}
  <g fill="none" stroke="${TV}" stroke-width=".9" opacity=".75"><circle cx="50" cy="70" r="11"/><circle cx="50" cy="70" r="20"/><circle cx="50" cy="70" r="29"/><path d="M50 41V99M21 70H79"/></g>
  <path d="M50 70L50 41A29 29 0 0 1 75.1 55.5Z" fill="${TL}" opacity=".35"/><path d="M50 70L75.1 55.5" stroke="${TL}" stroke-width="1.4"/>
  <circle cx="61" cy="58" r="2.6" fill="${TL}"/><circle cx="37" cy="80" r="1.8" fill="${TV}"/><circle cx="58" cy="88" r="1.5" fill="${TW}"/>
  <circle cx="50" cy="70" r="3.2" fill="${TL}" stroke="${TI}" stroke-width="1"/>
  <text x="50" y="126" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="700" font-size="7.4" letter-spacing=".6" fill="${TPA}">БЛИП</text><text x="50" y="134.5" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="4.6" letter-spacing="1.4" fill="${TV}">ТАРО</text></svg>`;}

function tcard(i,k,has,deal){const c=TAROT[i];return `<div class="tslot" style="--d:${(deal?.15:0)+k*(deal?.38:.12)}s;--k:${k}"><small>${TPOS[k]}</small><div class="tcard ${has&&!deal?"open":""}" ${deal?"data-flip":""} ${has?`role="img" aria-label="${esc(c[0])}"`:""}><div class="tback">${tBack()}</div><div class="tface">${c[3]?`<img src="${esc(c[3])}" alt="">`:tSvg(i)}</div></div>${has?`<div class="cap ${deal?"late":""}"><b class="tm">${esc(c[1])}</b><p>${esc(c[2])}</p></div>`:""}</div>`;}

function dealTarot(){
  if(mg.busy)return;
  const go=()=>{const d=[...TAROT.keys()];for(let i=d.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[d[i],d[k]]=[d[k],d[i]];}
    mg.spread=d.slice(0,3);mg.busy=false;mg.deal=!reducedMo();render();
    if(mg.deal){mg.deal=false;requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll(".tcard[data-flip]").forEach(c=>c.classList.add("open"))));}};
  const sp=$(".tspread");if(reducedMo()||!sp){go();return;}
  mg.busy=true;const btn=$("#tarot");if(btn)btn.disabled=true;
  const shuffle=()=>{sp.classList.add("shuf");setTimeout(go,560);};
  const opened=sp.querySelectorAll(".tcard.open");
  if(opened.length){sp.classList.add("back");opened.forEach(c=>c.classList.remove("open"));document.querySelectorAll(".tslot .cap,.tverdict").forEach(x=>x.classList.add("fade"));setTimeout(shuffle,480);}
  else shuffle();
}
function askBall(q){
  q=(q||"").trim();
  if(!q){const i=$("#bq");if(i){i.focus();i.classList.remove("need");void i.offsetWidth;i.classList.add("need");}toast("Сначала задай вопрос");return;}
  if(mg.asking)return;
  mg.q=q;mg.asking=true;mg.ball="";render();
  setTimeout(()=>{let a;do{a=BALL[Math.floor(Math.random()*BALL.length)];}while(a===mg.lastBall);mg.lastBall=a;mg.ball=a;mg.askedQ=q;mg.q="";mg.asking=false;mg.reveal=true;if(tab==="magic")render();mg.reveal=false;},reducedMo()?200:1100);
}
function renderMagic(){
  const p=P(),pool=myJobs().filter(visible).sort((a,b)=>(isFav(b)-isFav(a))||((APPLIED.includes(effStatus(b))?1:0)-(APPLIED.includes(effStatus(a))?1:0))).slice(0,4);
  const job=mg.job&&jobs.find(j=>j.key===mg.job),sp=mg.spread,good=sp&&![7,10,12].includes(sp[2]);
  const verdict=sp?(good?`ответ${job?" от "+esc(job.c):""} будет, и, похоже, хороший.`:`ответ${job?" от "+esc(job.c):""} будет, но понадобится терпение.`):"";
  const sign=p.zodiac||"",si=SIGNS.indexOf(sign),rn=((p.roles||[])[0]||p.role||"твоя работа").replace(/^(senior|lead|head of|junior|middle)\s+/i,"");
  const rr=rng(sign+rn+today()),pct=sign?71+Math.floor(rng(sign+rn)()*28):0,bars=["Дедлайны","Созвоны","Команда","Удача"].map(x=>[x,35+Math.floor(rr()*65)]);
  const horo=sign?HORO[Math.floor(rng(sign+today())()*HORO.length)]:"",adv=sign?ADVICE[Math.floor(rng(sign+today()+"adv")()*ADVICE.length)]:"";
  const lr=rng(sign+today()+"luck"),lh=9+Math.floor(lr()*9),lm=["05","10","15","20","25","30","40","45","50","55"][Math.floor(lr()*10)],lc=LUCKC[Math.floor(lr()*LUCKC.length)];
  const za=mg.zanim?"anim":"",zword=pct>=90?"Звёздный мэтч":pct>=80?"Отличная пара":"Сработаетесь";
  const picker=`<div class="chips zs">${SIGNS.map((x,k)=>`<button class="chip" data-zs="${x}" aria-pressed="${sign===x}"><i>${SIGNG[k]}</i>${x}</button>`).join("")}</div>`;
  return `<div class="wrap mgrid">
  <section class="mhero"><h2>Магия</h2><p>Таро, гороскоп и печеньки про работу. Всё понарошку.</p></section>
  <section class="mcard tarot"><div class="mh"><div><b>Ответит ли HR?</b><span>Три карты про отклик</span></div></div>
    ${pool.length?`<div class="chips mjobs"><span class="small muted">Гадаем про</span><button class="chip" data-mjob="" aria-pressed="${!mg.job}">любую вакансию</button>${pool.map(j=>`<button class="chip" data-mjob="${j.key}" aria-pressed="${mg.job===j.key}">${esc(j.c.slice(0,22))}</button>`).join("")}</div>`:""}
    <div class="tspread ${mg.deal?"deal":""}">${(sp||[0,1,2]).map((i,k)=>tcard(i,k,!!sp,mg.deal)).join("")}</div>
    ${sp?`<div class="tverdict ${mg.deal?"late":""}"><b>Вердикт карт:</b> ${verdict}</div>`:""}
    <div class="row"><button class="btn" id="tarot" ${mg.busy?"disabled":""}>${sp?"Перетасовать":"Разложить карты"}</button></div></section>
  <section class="mcard zod"><div class="mh"><div><b>Знак и работа</b><span>Ты и профессия по звёздам</span></div></div>
    ${sign?`<div class="zhead"><span class="zg">${SIGNG[si]}</span><div><b>${esc(sign)}</b><small>× ${esc(rn)}</small></div><button class="zchg" data-zchg aria-expanded="${mg.zpick}">${mg.zpick?"Готово":"Сменить"}</button></div>${mg.zpick?picker:""}
    <div class="zrow"><div class="zring ${za}" style="--p:${pct}"><b>${pct}%</b></div><div class="zbars ${za}"><b class="zw">${zword}</b>${bars.map(([k,v])=>`<div class="zbar"><span>${k}</span><i><em style="width:${v}%"></em></i><small>${v}%</small></div>`).join("")}</div></div>
    <div class="zline"><small>Гороскоп на сегодня</small><p>${esc(horo)}</p></div>
    <div class="zadv"><small>Напутствие дня</small><p>${esc(adv)}</p></div>
    <div class="zluck"><span>Время для отклика <b>${lh}:${lm}</b></span><span>Цвет дня <b><i style="background:${lc[1]}"></i>${lc[0]}</b></span></div>`:`<p class="small muted">Выбери знак.</p>${picker}`}</section>
  <section class="mcard ball"><div class="mh"><div><b>Шар судьбы</b><span>Задай вопрос и потряси</span></div></div>
    <div class="bqf"><input id="bq" type="text" maxlength="80" autocomplete="off" placeholder="Твой вопрос" value="${esc(mg.q)}" aria-label="Вопрос шару"><button class="btn" id="ball" ${mg.asking?"disabled":""}>Спросить</button></div>
    <div class="chips bqs">${BQ.map(q=>`<button class="chip" data-bq="${esc(q)}">${esc(q)}</button>`).join("")}</div>
    <div class="b8box"><div class="b8 ${mg.asking?"shake":""}" aria-live="polite"><span class="b8w ${mg.asking?"dark":mg.ball?"ans":""} ${mg.reveal?"rev":""}">${mg.asking?`<i class="b8d"></i>`:mg.ball?`<em>${esc(mg.ball)}</em>`:`<b>8</b>`}</span></div><i class="b8sh"></i></div>
    ${mg.ball&&!mg.asking&&mg.askedQ?`<p class="b8q">${esc(mg.askedQ)}</p>`:""}</section>
  <section class="mcard cookie"><div class="mh"><div><b>Печенька дня</b><span>Первая за день бесплатно</span></div></div>
    ${cookieHTML("m")}</section>
  <p class="mfoot">Это развлечение. Карты, звёзды и печеньки не знают, кто ответит, а радар знает, где вакансии 🙂</p>
  </div>`;
}

