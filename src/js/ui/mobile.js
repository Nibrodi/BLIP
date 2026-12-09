/* Телефон и веб: Telegram (развернуть, кнопка «Назад», вибрация, цвета), высота экрана и клавиатура, жест закрытия попапа, горячие клавиши, пасхалки */
/* ---------- mobile ---------- */
const TGW=()=>window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData!==undefined?Telegram.WebApp:null;
const tgVer=v=>{const w=TGW();return !!(w&&w.isVersionAtLeast&&w.isVersionAtLeast(v));};
/* one haptic call for the whole app: Telegram first, vibration on Android browsers, silence elsewhere */
function haptic(k="light"){
  const w=TGW();
  try{
    if(w&&tgVer("6.1")&&w.HapticFeedback){const h=w.HapticFeedback;if(k==="tick")h.selectionChanged();else if(k==="ok"||k==="error"||k==="warning")h.notificationOccurred(k);else h.impactOccurred(k);return;}
    if(navigator.vibrate&&matchMedia("(pointer:coarse)").matches)navigator.vibrate(k==="tick"?6:k==="heavy"?24:k==="ok"?[10,40,14]:12);
  }catch(e){}
}
/* screen height that ignores the keyboard (--vhs) and the real visible height (--vh) */
const mob={kb:false,max:0,o:""};
function setVH(){
  const r=document.documentElement.style,w=TGW(),vv=window.visualViewport;
  const full=w&&w.viewportStableHeight?w.viewportStableHeight:window.innerHeight;
  const vis=vv?vv.height:window.innerHeight;
  r.setProperty("--vhs",full+"px");r.setProperty("--vh",(w&&w.viewportHeight?Math.min(w.viewportHeight,vis):vis)+"px");
  const typing=document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&!/checkbox|radio|file|range/.test(document.activeElement.type||"");
  const o=innerWidth>innerHeight?"l":"p";if(mob.o!==o){mob.o=o;mob.max=0;}if(!typing)mob.max=Math.max(mob.max||0,innerHeight,vis);
  const kb=typing&&matchMedia("(pointer:coarse)").matches&&Math.max(mob.max||0,innerHeight)-vis>140;
  if(kb!==mob.kb){mob.kb=kb;document.body.classList.toggle("kb",kb);}
  if(w){const s=w.safeAreaInset||{},c=w.contentSafeAreaInset||{};r.setProperty("--tg-top",((s.top||0)+(c.top||0))+"px");r.setProperty("--tg-bottom",(s.bottom||0)+"px");}
}
if(window.visualViewport){visualViewport.addEventListener("resize",setVH);visualViewport.addEventListener("scroll",setVH);}
addEventListener("resize",setVH);
document.addEventListener("focusin",()=>setTimeout(setVH,300));
document.addEventListener("focusout",()=>setTimeout(setVH,120));

/* Telegram: the SDK is loaded only when the page runs inside Telegram */
function tgBoot(){
  const w=TGW();if(!w)return;document.documentElement.classList.add("tg");
  try{w.ready();w.expand();}catch(e){}
  try{if(tgVer("6.1")){w.setHeaderColor("#050C27");w.setBackgroundColor("#050C27");}if(tgVer("7.10")&&w.setBottomBarColor)w.setBottomBarColor("#050C27");}catch(e){}
  try{if(tgVer("7.7"))w.disableVerticalSwipes();}catch(e){}
  ["viewportChanged","safeAreaChanged","contentSafeAreaChanged","fullscreenChanged"].forEach(ev=>{try{w.onEvent(ev,setVH);}catch(e){}});
  if(tgVer("6.1")&&w.BackButton)w.BackButton.onClick(()=>{haptic("light");if(sheet){closeSheet();render();}else if(tab!=="radar"){tab="radar";saveUI();render();scrollTo(0,0);}tgSync();});
  /* deep link: t.me/bot/app?startapp=found opens the tab */
  const sp=w.initDataUnsafe&&w.initDataUnsafe.start_param;if(sp&&["radar","found","magic"].includes(sp)){tab=sp;render();}
  tgSync();setVH();
}
/* back button on popups and on the second and third tab; ask before closing while the radar is searching */
function tgSync(){
  const w=TGW();if(!w)return;
  try{if(tgVer("6.1")&&w.BackButton){if(sheet||tab!=="radar")w.BackButton.show();else w.BackButton.hide();}}catch(e){}
  try{if(tgVer("6.2")){if(document.body.classList.contains("rseek"))w.enableClosingConfirmation();else w.disableClosingConfirmation();}}catch(e){}
}
(function tgLoad(){
  if(window.Telegram&&Telegram.WebApp){tgBoot();return;}
  const inTg=/tgWebApp(Data|Version|Platform)/.test(location.hash+location.search)||window.TelegramWebviewProxy||window.external&&"notify" in window.external;
  if(!inTg)return;
  const s=document.createElement("script");s.src="https://telegram.org/js/telegram-web-app.js";s.onload=tgBoot;document.head.appendChild(s);
})();
new MutationObserver(tgSync).observe($("#layer"),{childList:true});
new MutationObserver(tgSync).observe(document.body,{attributes:true,attributeFilter:["class"]});
new MutationObserver(tgSync).observe($(".tabs"),{attributes:true,attributeFilter:["data-t"]});
/* a coin in the toast means a reward: a little success buzz */
new MutationObserver(()=>{const t=$("#toast");if(t&&t.querySelector(".coin"))haptic("ok");}).observe($("#toast"),{childList:true});

/* haptics on taps: tabs and chips tick, big buttons knock */
document.addEventListener("click",e=>{
  const t=e.target.closest&&e.target.closest("button,[role=button],[data-open]");if(!t||t.disabled)return;
  if(t.matches(".tab,.seg button,.chip,[aria-pressed],.rtab,.mch,.fopt"))haptic("tick");
  else if(t.matches(".btn.big,#scan,.b8,.dbtns button"))haptic("medium");
},true);

/* phone: drag a popup down by its top edge to close it */
let sDrag=null;
document.addEventListener("pointerdown",e=>{
  if(e.pointerType!=="touch")return;const s=e.target.closest&&e.target.closest("#layer .sheet");if(!s||s.scrollTop>2)return;
  if(e.clientY-s.getBoundingClientRect().top>96||e.target.closest("input,textarea,select,.hscroll,.rtabs,[draggable]"))return;
  sDrag={s,y:e.clientY,dy:0};
},{passive:true});
document.addEventListener("pointermove",e=>{
  if(!sDrag)return;sDrag.dy=Math.max(0,e.clientY-sDrag.y);
  if(sDrag.dy>6){sDrag.s.style.transition="none";sDrag.s.style.transform=`translateY(${sDrag.dy}px)`;sDrag.s.style.opacity=String(Math.max(.4,1-sDrag.dy/420));}
},{passive:true});
const sDrop=()=>{
  if(!sDrag)return;const {s,dy}=sDrag;sDrag=null;
  if(dy>110){haptic("light");s.style.transition="transform .2s,opacity .2s";s.style.transform="translateY(60vh)";s.style.opacity="0";setTimeout(()=>{closeSheet();render();},180);return;}
  s.style.transition="transform .25s cubic-bezier(.2,.9,.25,1),opacity .25s";s.style.transform="";s.style.opacity="";
};
document.addEventListener("pointerup",sDrop);document.addEventListener("pointercancel",sDrop);

/* web: 1 2 3 switch tabs, / jumps to search */
document.addEventListener("keydown",e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||sheet||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||"")||$("#onb").innerHTML)return;
  const T={"1":"radar","2":"found","3":"magic"}[e.key];
  if(T){if(tab!==T){tab=T;saveUI();render();scrollTo(0,0);}return;}
  if(e.key==="/"){const q=$("#q")||$("#rqq")||$("#tqin");if(q){e.preventDefault();q.focus();}}
  egg.k=(egg.k+","+e.key).slice(-120);if(egg.k.endsWith(KONAMI))eggUni();
});

/* ---------- easter eggs ---------- */
const KONAMI="ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a";
const egg={k:"",tabs:[],logoT:0,shook:0,land:false,owl:false};
const once=k=>{try{if(sessionStorage.getItem("egg-"+k))return false;sessionStorage.setItem("egg-"+k,"1");}catch(e){}return true;};
/* logo: hold it and the radar pings the whole screen */
document.addEventListener("pointerdown",e=>{if(!e.target.closest||!e.target.closest("#home"))return;clearTimeout(egg.logoT);egg.logoT=setTimeout(eggPing,550);});
["pointerup","pointerleave","pointercancel"].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(egg.logoT)));
document.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest("#home"))e.preventDefault();});
function eggPing(){
  haptic("heavy");egg.pinged=true;const l=$("#home");if(!l)return;const b=l.querySelector("svg").getBoundingClientRect();
  const r=document.createElement("i");r.className="ping";r.style.left=b.left+b.width/2+"px";r.style.top=b.top+b.height/2+"px";document.body.appendChild(r);setTimeout(()=>r.remove(),1400);
  l.classList.add("spin");setTimeout(()=>l.classList.remove("spin"),900);
  toast(["Пинг. Связь есть","Блип-блип","Радар на месте, капитан"][Math.floor(Math.random()*3)]);
}
/* tapping the tab you are already on, five times */
document.addEventListener("click",e=>{
  const t=e.target.closest&&e.target.closest(".tab");if(!t)return;const now=Date.now();
  egg.tabs=egg.tabs.filter(x=>now-x.t<1600&&x.k===t.dataset.tab);egg.tabs.push({t:now,k:t.dataset.tab});
  if(egg.tabs.length===5&&t.dataset.tab===tab){egg.tabs=[];haptic("warning");t.classList.add("wob");setTimeout(()=>t.classList.remove("wob"),600);toast({radar:"Ты уже на радаре",found:"Вакансии не убегут",magic:"Магия любит терпеливых"}[tab]);}
},true);
/* shake the phone: on Магия it shakes the 8-ball, on Радар the blips jump */
let shk={n:0,t:0};
function onShake(){
  if(sheet||$("#onb").innerHTML||Date.now()-egg.shook<2500)return;egg.shook=Date.now();haptic("heavy");
  if(tab==="magic"&&$("#ball")){askBall();setTimeout(()=>{const b=$("#ball");if(b)b.scrollIntoView({block:"center",behavior:"smooth"});},60);return;}
  if(tab==="radar"){const r=$(".hero .radar");if(r){r.classList.add("jolt");setTimeout(()=>r.classList.remove("jolt"),700);}if(once("shake"))toast("Радар не трясут, он и так ищет");}
}
function shakeOn(){
  addEventListener("devicemotion",e=>{const a=e.accelerationIncludingGravity||e.acceleration;if(!a)return;const g=Math.abs(a.x||0)+Math.abs(a.y||0)+Math.abs(a.z||0),now=Date.now();
    if(g>34){if(now-shk.t>900)shk.n=0;shk.n++;shk.t=now;if(shk.n>=3){shk.n=0;onShake();}}},{passive:true});
}
if(window.DeviceMotionEvent&&matchMedia("(pointer:coarse)").matches){
  if(typeof DeviceMotionEvent.requestPermission==="function"){
    /* iOS asks once: on the first tap at the ball */
    document.addEventListener("click",function ask(e){if(!e.target.closest||!e.target.closest("#ball"))return;document.removeEventListener("click",ask,true);DeviceMotionEvent.requestPermission().then(s=>{if(s==="granted")shakeOn();}).catch(()=>{});},true);
  }else shakeOn();
}
/* phone turned sideways */
function onTurn(){
  const land=matchMedia("(orientation:landscape) and (max-height:500px)").matches;
  if(land&&!egg.land&&once("land"))toast("Радар круглый, ему всё равно");egg.land=land;
}
matchMedia("(orientation:landscape)").addEventListener&&matchMedia("(orientation:landscape)").addEventListener("change",onTurn);
/* night owl */
setTimeout(()=>{const h=new Date().getHours();if(h>=0&&h<5&&P().onboarded&&once("owl"))toast("Совы тоже ищут работу. Радар не спит");},2500);
/* Konami on the web: the rainbow unicorn runs across the screen */
function eggUni(){
  if($("#uniRun"))return;haptic("ok");
  const u=document.createElement("div");u.id="uniRun";u.className="unirun";u.setAttribute("aria-hidden","true");u.innerHTML=UNI;document.body.appendChild(u);
  setTimeout(()=>u.remove(),3200);toast("↑↑↓↓←→←→BA. Единорог одобряет");
}
setVH();
