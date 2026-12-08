/* Мордочки вместо буквы в аватарке */
/* ---------- funny faces (Катерина: random funny faces instead of a letter) ---------- */
function rng(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return ((h>>>0)%10007)/10007;};}
const faceSeed=(p,a=acc)=>p.face||a+(p.name||"");
function faceSVG(seed,sz=32){
  const r=rng(seed),pick=a=>a[Math.floor(r()*a.length)],N="#071338",L=`stroke="${N}" stroke-width="1.6" stroke-linecap="round" fill="none"`;
  const bg=pick(["#C9F04B","#B9A6FF","#96C8FF","#FF6FAE","#FFFFFF","#FFD166"]);
  const head=pick([`<circle cx="20" cy="21" r="14" fill="${bg}"/>`,`<rect x="6.5" y="7.5" width="27" height="27" rx="10" fill="${bg}"/>`,`<path d="M20 6c8.5 0 14 5.8 14 14.5S28.5 35 20 35 6 29.2 6 20.5 11.5 6 20 6z" fill="${bg}"/>`,`<path d="M8 22c0-9 5-15 12-15s12 6 12 15c0 7-5 12-12 12S8 29 8 22z" fill="${bg}"/>`]);
  const eyes=pick([
    `<circle cx="15" cy="19" r="1.9" fill="${N}"/><circle cx="25" cy="19" r="1.9" fill="${N}"/>`,
    `<circle cx="15" cy="19" r="3.4" fill="#fff" stroke="${N}" stroke-width="1.3"/><circle cx="25" cy="19" r="3.4" fill="#fff" stroke="${N}" stroke-width="1.3"/><circle cx="16.1" cy="19.7" r="1.5" fill="${N}"/><circle cx="23.9" cy="18.3" r="1.5" fill="${N}"/>`,
    `<path d="M12.5 19.8q2.5-2.8 5 0M22.5 19.8q2.5-2.8 5 0" ${L}/>`,
    `<path d="M12.5 18.6q2.5 2.4 5 0M22.5 18.6q2.5 2.4 5 0" ${L}/>`,
    `<circle cx="15" cy="19" r="1.9" fill="${N}"/><path d="M22.5 19.2h5" ${L}/>`,
    `<circle cx="15" cy="19" r="3.6" ${L} stroke-width="1.3"/><circle cx="25" cy="19" r="3.6" ${L} stroke-width="1.3"/><path d="M18.6 19h2.8" ${L} stroke-width="1.3"/><circle cx="15" cy="19" r="1.2" fill="${N}"/><circle cx="25" cy="19" r="1.2" fill="${N}"/>`,
    `<path d="M15 21.4l-2.4-2.3a1.45 1.45 0 1 1 2.4-1.6 1.45 1.45 0 1 1 2.4 1.6zM25 21.4l-2.4-2.3a1.45 1.45 0 1 1 2.4-1.6 1.45 1.45 0 1 1 2.4 1.6z" fill="#F0186F"/>`]);
  const mouth=pick([
    `<path d="M15 25.5q5 4.6 10 0" ${L}/>`,
    `<path d="M15 25h10q-.8 5.2-5 5.2T15 25z" fill="${N}"/><path d="M17.4 28.9q2.6-1.7 5.2 0" fill="#FF6FAE"/>`,
    `<circle cx="20" cy="27" r="2.1" fill="${N}"/>`,
    `<path d="M15.5 27q1.5-1.6 3 0t3 0 3 0" ${L} stroke-width="1.5"/>`,
    `<path d="M15.5 26.5h9" ${L}/><path d="M19 26.6v2.1h2.1v-2.1" fill="#fff" stroke="${N}" stroke-width="1"/>`,
    `<path d="M15 25.5q5 4.6 10 0" ${L}/><path d="M19 27.5q1.1 3.2 2.7 0" fill="#FF6FAE" stroke="${N}" stroke-width="1"/>`]);
  const extra=pick(["",
    `<circle cx="11.5" cy="24" r="2.1" fill="#FF6FAE" opacity=".55"/><circle cx="28.5" cy="24" r="2.1" fill="#FF6FAE" opacity=".55"/>`,
    `<path d="M20 8V4" ${L} stroke-width="1.5"/><circle cx="20" cy="3.2" r="2" fill="#C9F04B" stroke="${N}" stroke-width="1"/>`,
    `<path d="M15 8.6q2-4 5-1.5 3-3.5 5 1" ${L}/>`,
    `<path d="M12.6 15.2l4-1.1M27.4 15.2l-4-1.1" ${L} stroke-width="1.5"/>`,
    `<circle cx="13" cy="24.4" r=".75" fill="${N}"/><circle cx="15" cy="25.5" r=".75" fill="${N}"/><circle cx="27" cy="24.4" r=".75" fill="${N}"/><circle cx="25" cy="25.5" r=".75" fill="${N}"/>`]);
  return `<svg class="face" width="${sz}" height="${sz}" viewBox="0 0 40 40" aria-hidden="true">${head}${extra}${eyes}${mouth}</svg>`;
}

