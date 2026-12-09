/* Скины радара: своя жизнь под кольцами, единорог */
/* skins: their own life under the rings. Phases come from the clock so a re-render does not restart them */
const SPK='<path d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z"/>';
function skinDeco(sk){
  const ph=(t,o=0)=>`animation-delay:${(-(((Date.now()+o)%t))/1000).toFixed(2)}s`;
  const star=(x,y,sz,t,o)=>`<svg class="sdk" viewBox="-10 -10 20 20" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;${ph(t,o)}">${SPK}</svg>`;
  if(sk==="sonar"){
    const bub=[[24,9,7,0],[36,6,11,1700],[61,8,8,3900],[70,5,12,800],[47,7,9,5200],[30,5,10,6400],[78,6,9,2600]].map(([x,s2,d,o])=>`<b class="bub" style="left:${x}%;width:${s2}px;height:${s2}px;animation-duration:${d}s;${ph(d*1000,o)}"></b>`).join("");
    return `<i class="sdeco sd-sonar" aria-hidden="true"><b class="ray"></b><b class="png" style="${ph(4200)}"></b><b class="png" style="${ph(4200,2100)}"></b>${bub}<svg class="dep" viewBox="0 0 400 400"><text x="206" y="25">200 м</text><text x="206" y="71">150 м</text><text x="206" y="118">100 м</text><text x="206" y="164">50 м</text></svg></i>`;}
  if(sk==="pink"){
    return `<i class="sdeco sd-sun" aria-hidden="true"><b class="glow" style="${ph(6000)}"></b><b class="sun"></b><b class="sea"></b>${[[0,46],[1,34],[2,24],[3,14]].map(([i,w])=>`<b class="ln" style="top:${73+i*5}%;width:${w}%;margin-left:-${w/2}%;${ph(3000,i*400)}"></b>`).join("")}${star(22,18,12,3200,0)}${star(74,14,9,3200,900)}${star(60,26,7,3200,1900)}${star(34,30,7,3200,2500)}<svg class="birds" viewBox="0 0 60 20"><path d="M4 12q5-6 10 0q5-6 10 0M34 6q4-5 8 0q4-5 8 0"/></svg></i>`;}
  if(sk==="rainbow"){
    return `<i class="sdeco sd-rbw" aria-hidden="true"><b class="spin" style="${ph(24000)}"></b><b class="gl"></b>${star(18,24,14,2600,0)}${star(80,20,10,2600,700)}${star(84,70,13,2600,1400)}${star(14,72,9,2600,2000)}${star(50,9,8,2600,1100)}<b class="cl c1" style="${ph(18000)}"></b><b class="cl c2" style="${ph(22000,9000)}"></b></i>`;}
  return "";
}
/* rainbow skin: a unicorn now and then peeks in from the bottom left */
const UNI=`<svg viewBox="0 0 140 156" aria-hidden="true"><defs><linearGradient id="unm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF6FAE"/><stop offset=".2" stop-color="#FFB36B"/><stop offset=".4" stop-color="#FFE45C"/><stop offset=".6" stop-color="#C9F04B"/><stop offset=".8" stop-color="#5CE1E6"/><stop offset="1" stop-color="#B46BFF"/></linearGradient></defs>
<path d="M54 54C32 54 22 70 28 84C12 90 10 106 18 116C4 124 2 140 8 156L34 156Z" fill="url(#unm)" stroke="#071338" stroke-width="3" stroke-linejoin="round"/>
<path d="M20 156C18 118 26 92 42 76C50 56 66 46 84 48C100 50 114 60 122 74C128 84 124 97 112 98C100 100 88 96 78 92C70 104 66 126 68 156Z" fill="#fff" stroke="#071338" stroke-width="3" stroke-linejoin="round"/>
<path d="M57 60L52 36L70 52Z" fill="#fff" stroke="#071338" stroke-width="3" stroke-linejoin="round"/><path d="M58 56L56 44L64 52Z" fill="#FFB3D6"/>
<path d="M69 50L88 10L81 51Z" fill="#FFD166" stroke="#071338" stroke-width="3" stroke-linejoin="round"/><path d="M72 42L82 39M75 33L84 30M78 25L86 22" stroke="#071338" stroke-width="2" stroke-linecap="round"/>
<path d="M60 52C62 40 74 38 78 47C72 46 67 50 65 58Z" fill="url(#unm)" stroke="#071338" stroke-width="2.6" stroke-linejoin="round"/>
<path class="ueye" d="M87 67Q93 61 99 67" fill="none" stroke="#071338" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="101" cy="80" rx="6.5" ry="4" fill="#FF6FAE" opacity=".75"/><circle cx="117" cy="86" r="2" fill="#071338"/><path d="M104 92Q109 96 114 92" fill="none" stroke="#071338" stroke-width="2.4" stroke-linecap="round"/>
<g class="usp"><path transform="translate(106 22) scale(.9)" d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z" fill="#FFE45C"/><path transform="translate(120 42) scale(.55)" d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z" fill="#fff"/><path transform="translate(97 4) scale(.5)" d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z" fill="#fff"/></g></svg>`;
let uniT=0;
function uniPlan(first){clearTimeout(uniT);if(P().skin!=="rainbow")return;uniT=setTimeout(uniShow,first?6000+Math.random()*6000:22000+Math.random()*30000);}
function uniShow(){
  if(P().skin!=="rainbow"||document.hidden||sheet||$("#uni")){uniPlan();return;}
  const u=document.createElement("button");u.id="uni";u.className="uni";u.setAttribute("aria-label","Единорог");u.innerHTML=UNI;document.body.appendChild(u);
  requestAnimationFrame(()=>u.classList.add("on"));
  const bye=()=>{u.classList.remove("on");u.classList.add("off");setTimeout(()=>u.remove(),700);uniPlan();};
  u.onclick=()=>{clearTimeout(u.t);u.classList.add("hop");toast("Единорог пожелал удачи с откликами");setTimeout(bye,700);};
  u.t=setTimeout(bye,4200);
}
let invDel=-1;
