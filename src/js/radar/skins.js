/* Скины радара: своя жизнь под кольцами, единорог */
/* skins: their own life under the rings. Phases come from the clock so a re-render does not restart them */
const SPK='<path d="M0 -10C1 -3 3 -1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z"/>';
function skinDeco(sk){
  const ph=(t,o=0)=>`animation-delay:${(-(((Date.now()+o)%t))/1000).toFixed(2)}s`;
  const bg=(sk,o=0)=>`<b class="bgi" style="background-image:url(img/sk-${sk}.webp);${ph(36000,o)}"></b>`;
  const star=(x,y,sz,t,o)=>`<svg class="sdk" viewBox="-10 -10 20 20" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;${ph(t,o)}">${SPK}</svg>`;
  if(sk==="sonar"){
    const bub=[[24,9,7,0],[36,6,11,1700],[61,8,8,3900],[70,5,12,800],[47,7,9,5200],[30,5,10,6400],[78,6,9,2600]].map(([x,s2,d,o])=>`<b class="bub" style="left:${x}%;width:${s2}px;height:${s2}px;animation-duration:${d}s;${ph(d*1000,o)}"></b>`).join("");
    return `<i class="sdeco sd-sonar" aria-hidden="true"><b class="deep"></b><b class="ray"></b><b class="png" style="${ph(4200)}"></b><b class="png" style="${ph(4200,2100)}"></b>${bub}<svg class="dep" viewBox="0 0 400 400"><text x="206" y="25">200 м</text><text x="206" y="71">150 м</text><text x="206" y="118">100 м</text><text x="206" y="164">50 м</text></svg></i>`;}
  if(sk==="pink"){
    return `<i class="sdeco sd-sun" aria-hidden="true">${bg("pink")}<b class="glow" style="${ph(6000)}"></b>${star(22,18,12,3200,0)}${star(74,14,9,3200,900)}${star(60,26,7,3200,1900)}${star(34,30,7,3200,2500)}<svg class="birds" viewBox="0 0 60 20"><path d="M4 12q5-6 10 0q5-6 10 0M34 6q4-5 8 0q4-5 8 0"/></svg></i>`;}
  if(sk==="rainbow"){
    return `<i class="sdeco sd-rbw" aria-hidden="true"><b class="rbspin" style="${ph(90000)}"></b><b class="rbcore"></b><b class="rbrim"></b>${star(18,24,14,2600,0)}${star(80,20,10,2600,700)}${star(84,70,13,2600,1400)}${star(14,72,9,2600,2000)}${star(50,9,8,2600,1100)}</i>`;}
  if(sk==="neon"){return `<i class="sdeco sd-neon" aria-hidden="true">${bg("neon")}</i>`;}
  if(sk==="gradient"){
    return `<i class="sdeco sd-grad" aria-hidden="true">${bg("gradient")}<b class="aur a3" style="${ph(22000,3000)}"></b><b class="arc" style="${ph(40000)}"></b>${star(70,22,9,3400,0)}${star(26,66,7,3400,1500)}</i>`;}
  if(sk==="cyber"){
    const cont=[1,2,3,4,5].map(k=>{const r=38+k*30;let d="";for(let i=0;i<=36;i++){const a=i*10*Math.PI/180,rr=r*(1+.07*Math.sin(3*a+k*1.3)+.045*Math.cos(5*a-k));d+=(i?"L":"M")+(200+rr*Math.cos(a)).toFixed(1)+" "+(200+rr*Math.sin(a)).toFixed(1);}return `<path d="${d}Z"/>`;}).join("");
    const cross=[[22,30,0],[78,24,900],[70,78,1700],[24,70,600]].map(([x,y,o])=>`<b class="cx" style="left:${x}%;top:${y}%;${ph(2600,o)}"></b>`).join("");
    return `<i class="sdeco sd-cyb" aria-hidden="true">${bg("cyber")}<svg class="cont" viewBox="0 0 400 400" style="${ph(90000)}">${cont}</svg><b class="scan" style="${ph(5200)}"></b>${cross}</i>`;}
  if(sk==="glass"){
    return `<i class="sdeco sd-gls" aria-hidden="true">${bg("glass")}<b class="shade"></b><b class="sheen" style="${ph(16000)}"></b><b class="hi"></b><b class="lo"></b><b class="rim"></b><svg class="arcs" viewBox="0 0 400 400" style="${ph(48000)}"><path d="M60 110A170 170 0 0 1 200 30"/><path d="M340 300A170 170 0 0 1 220 368"/></svg>${star(28,26,10,3600,0)}${star(74,20,7,3600,1200)}</i>`;}
  if(sk==="city"){
    return `<i class="sdeco sd-city" aria-hidden="true">${bg("city")}<b class="sun" style="${ph(7000)}"></b><b class="shim s1" style="${ph(4000)}"></b><b class="shim s2" style="${ph(4000,1300)}"></b><b class="shim s3" style="${ph(4000,2600)}"></b><b class="haze"></b>${star(36,16,9,3200,0)}${star(64,12,7,3200,1400)}${star(20,30,6,3200,800)}</i>`;}

  if(sk==="retro"){
    return `<i class="sdeco sd-retro" aria-hidden="true">${bg("retro")}<b class="hz" style="${ph(5000)}"></b><b class="ray" style="${ph(6000)}"></b>${star(20,22,8,3000,0)}${star(80,18,10,3000,1000)}${star(62,30,6,3000,2000)}${star(42,12,7,3000,600)}</i>`;}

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
  const bye=()=>{u.classList.remove("hop");u.classList.add("off");setTimeout(()=>u.remove(),700);uniPlan();};
  u.onclick=()=>{clearTimeout(u.t);u.classList.add("hop");toast("Единорог пожелал удачи с откликами");setTimeout(bye,700);};
  u.t=setTimeout(bye,4200);
}
let invDel=-1;
