/* Мини-игры во время поиска: «Поймай оффер» и «Скам или норм» */
/* ---------- mini games while the radar searches: they alternate between runs ---------- */
const GAME_MS=9000,GAME_PER=10,GAME_DAY_CAP=10,CARD_MS=2600;
let game=null,popKey="";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* game 2 «Скам или норм»: real red flags of fake vacancies vs normal ones. [text, 1 = scam] */
const SCAM=[["Дизайнер · $8 000 за 2 часа в день, опыт не нужен",1],["Оплати обучение 15 000 ₽, и оффер твой",1],["HR просит паспорт и номер карты до созвона",1],["Тестовое: бесплатно перерисовать всё приложение",1],["Lead Designer · полгода стажировки без оплаты",1],["Зарплата в крипте, без договора, пиши в личку",1],["Junior · опыт от 7 лет и 15 инструментов",1],["Оффер без собеседования, нужен код из СМС",1],
 ["Product Designer · вилка €4–5k, 3 этапа интервью",0],["Senior UX · релокация в Лимасол, помощь с визой",0],["Lead Designer · удалёнка, договор, ДМС",0],["Тестовое на 3–4 часа или разбор кейса из портфолио",0],["Product Designer · финтех, английский B1+, гибрид",0],["Head of Design · команда из 6 дизайнеров",0],["UX Researcher · вилка в вакансии, оплачиваемый отпуск",0],["Senior Designer · удалёнка из любой страны, $5–6k",0]];
function popText(el,t,bad){const r=el.parentElement;if(!r)return;const f=document.createElement("span");f.className="popf"+(bad?" bad":"");f.textContent=t;f.style.left=el.style.left||"50%";f.style.top=el.style.top||"24%";r.appendChild(f);setTimeout(()=>f.remove(),800);}
function gameScore(){const g=$("#gs");if(g&&game)g.textContent=game.score;}
function scoreHit(ok,el){if(!game)return;if(ok){game.score++;popText(el,"+1");}else{game.score=Math.max(0,game.score-1);popText(el,"−1",true);}gameScore();}
function startGame(){
  const p=P();p.games=(p.games||0)+1;saveProf();
  game={score:0,end:Date.now()+GAME_MS,timer:null,mode:p.games%2?"catch":"scam",deck:[...SCAM].sort(()=>Math.random()-.5)};
  setTimeout(()=>{if(game)game.mode==="scam"?nextCard():spawn();},80);
}
function spawn(){
  if(!game||game.mode!=="catch"||Date.now()>game.end-700)return;
  const r=$("#radar");
  if(r){
    const bad=Math.random()<.3,t=document.createElement("button"),a=Math.random()*Math.PI*2,d=10+Math.random()*28;
    t.type="button";t.className="tgt"+(bad?" bad":"");t.textContent=bad?"спам":"оффер";
    t.setAttribute("aria-label",bad?"Спам, не трогай":"Поймать оффер");
    t.style.left=(50+Math.cos(a)*d).toFixed(1)+"%";t.style.top=(50+Math.sin(a)*d).toFixed(1)+"%";
    t.addEventListener("click",e=>{e.stopPropagation();if(t.dataset.hit||!game)return;t.dataset.hit="1";scoreHit(!bad,t);t.classList.add("hit");setTimeout(()=>t.remove(),260);});
    r.appendChild(t);setTimeout(()=>t.remove(),2100);
  }
  game.timer=setTimeout(spawn,850+Math.random()*450);
}
function nextCard(){
  if(!game||game.mode!=="scam")return;
  const old=$("#qcard");if(old)old.remove();
  if(Date.now()>game.end-900||!game.deck.length)return;
  const r=$("#radar");if(!r){game.timer=setTimeout(nextCard,300);return;}
  const [text,scam]=game.deck.pop();
  const c=document.createElement("div");c.className="qcard";c.id="qcard";c.dataset.scam=scam;
  c.innerHTML=`<small>Скам или норм?</small><p></p><div class="qb"><button type="button" class="no" data-q="1">${li("x",16)}Скам</button><button type="button" class="yes" data-q="0">${li("heartf",16)}Норм</button></div><i class="qt" style="animation-duration:${CARD_MS}ms"></i>`;
  c.querySelector("p").textContent=text;r.appendChild(c);
  game.timer=setTimeout(()=>{if(c.dataset.done)return;c.dataset.done="1";if(c.isConnected)c.classList.add("go-l");setTimeout(nextCard,250);},CARD_MS);
}
function answerCard(saysScam){
  const c=$("#qcard");if(!c||c.dataset.done||!game)return;c.dataset.done="1";clearTimeout(game.timer);
  scoreHit(+c.dataset.scam===saysScam,c);c.classList.add(saysScam?"go-l":"go-r");setTimeout(nextCard,260);
}
let qd=null;
document.addEventListener("pointerdown",e=>{const c=e.target.closest&&e.target.closest(".qcard");qd=c&&!e.target.closest("button")?{x:e.clientX}:null;});
document.addEventListener("pointerup",e=>{if(!qd)return;const dx=e.clientX-qd.x;qd=null;if(Math.abs(dx)>50)answerCard(dx<0?1:0);});
function endGame(){
  if(!game)return "";
  clearTimeout(game.timer);document.querySelectorAll(".tgt,.qcard").forEach(x=>x.remove());
  const p=P(),d=today();if(p.gameDay!==d){p.gameDay=d;p.gameCoins=0;p.gameHits=0;}
  if(p.gameHits==null)p.gameHits=Math.min(GAME_DAY_CAP,p.gameCoins||0)*GAME_PER;
  const score=game.score;game=null;p.gameHits=(p.gameHits||0)+score;
  const n=Math.max(0,Math.min(GAME_DAY_CAP,Math.floor(p.gameHits/GAME_PER))-(p.gameCoins||0));
  if(n>0){p.spent=(p.spent||0)-n;p.gameCoins=(p.gameCoins||0)+n;}saveProf();
  if(n>0)return ` Мини-игра: +${plural(n,"монетка","монетки","монеток")}.`;
  if(!score)return "";
  return (p.gameCoins||0)>=GAME_DAY_CAP?" Монетки за игры на сегодня уже собраны.":` Мини-игра: до монетки ещё ${GAME_PER-p.gameHits%GAME_PER}.`;
}
