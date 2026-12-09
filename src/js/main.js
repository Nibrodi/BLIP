/* Старт приложения */
{const p=P();if(p.onbPend&&p.onboarded){if(radars(p).some(r=>r.id===p.onbPend)){if(p.ar!==p.onbPend)useRadar(p.onbPend);onbRadar=true;onbStep=0;}else p.onbPend=null;}}
applyGift();render();renderOnb();boot();setTimeout(billSchedule,5000);uniPlan(true);
