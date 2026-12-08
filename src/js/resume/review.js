/* Резюме: разбор (простой без ИИ и полный через Claude) */
/* ---------- Claude ---------- */
function localFeedback(text){
  const t=text||"",words=t.split(/\s+/).filter(Boolean).length,nums=(t.match(/\d+\s?%|\$\s?\d|\d+[ ,.]?\d*\s?(k|к|млн|тыс|x|раз)/gi)||[]).length;
  const fixes=[],str=[];
  if(words<200)fixes.push("Мало текста: добавь 3–5 проектов с задачей, решением и результатом");else str.push("Хватает материала, чтобы понять опыт");
  if(nums<3)fixes.push("Добавь цифры: конверсия, деньги, время, масштаб аудитории");else str.push("Есть измеримые результаты");
  if(!/[a-z]{4,}/i.test(t))fixes.push("Для зарубежных вакансий нужна английская версия");else str.push("Есть английские термины, это поможет в поиске");
  if(!/@|t\.me|linkedin|telegram/i.test(t))fixes.push("Не видно контактов: почта, Telegram или LinkedIn");
  if(!P().portfolio&&!P().portfolioText)fixes.push("Приложи ссылку на портфолио");
  const score=Math.max(30,Math.min(85,40+str.length*12+Math.min(words/40,15)-fixes.length*4))|0;
  return {local:true,score,summary:"Без ИИ, по простым признакам. Полный разбор работает, когда приложение открыто в claude.ai.",strengths:str,fixes,roles:[],keywords:[]};
}
let fbBusy=false,fbAt=0;
async function runFeedback(deep){
  if(fbBusy)return;
  if(!deep&&Date.now()-fbAt<20000){toast("Разбор только что был, подожди немного");return;}
  const p=P();grabResume();
  const out=$("#fbout");
  if(!p.resume){if(out)out.innerHTML=`<div class="panel">Сначала загрузи резюме.</div>`;return;}
  if(deep&&!sampleFn){toast("Глубокий разбор работает только в claude.ai");return;}
  if(deep&&!spend(80))return;
  if(out)out.innerHTML=`<div class="panel">${deep?"Делаю глубокий разбор…":"Читаю резюме…"}</div>`;
  if(!sampleFn){p.feedback=localFeedback(p.resume.text);saveProf();if(out)out.innerHTML=fbHTML(p.feedback);render();return;}
  fbBusy=true;fbAt=Date.now();
  const prompt=`Ты опытный рекрутер и карьерный консультант, который нанимает по всему миру. Разбери резюме кандидата.
Кандидат: ${p.name||"без имени"}, ${p.level||""} ${p.role||""}. Форматы: ${(p.formats||[]).join(", ")}. Страны поиска: ${(p.countries||[]).join(", ")||"не выбраны"}.
Портфолио: ${p.portfolio||"нет ссылки"}${p.portfolioText?"\nТекст портфолио:\n"+p.portfolioText.slice(0,4000):""}
Резюме:
"""${p.resume.text.slice(0,15000)}"""
Верни только JSON без пояснений: {"score": число 0-100, "summary": "1-2 предложения", "strengths": ["..."], "fixes": ["конкретная правка"], "roles": ["роли, на которые стоит откликаться"], "keywords": ["слова для поиска вакансий, на английском"], "portfolio": "одна фраза про портфолио или пустая строка"}.
Пиши по-русски, на «ты», честно, конкретно и дружелюбно, без воды. ${deep?"Глубокий разбор: 6-8 правок, в каждой покажи, как переписать строку (было → стало), отметь, что мешает пройти ATS и зарубежных рекрутеров.":"3-5 правок, 3 сильные стороны."}`;
  try{
    let v;
    try{v=await sampleFn.json(prompt,{modelTier:deep?"complex":"default"});}
    catch(e){if(e&&e.code)throw e;const r=await sampleFn(prompt,{modelTier:deep?"complex":"default"});v=JSON.parse((r.text.match(/\{[\s\S]*\}/)||["{}"])[0]);}
    const arr=x=>Array.isArray(x)?x.map(String).slice(0,10):[];
    p.feedback={score:Math.round(+v.score||0),summary:String(v.summary||""),strengths:arr(v.strengths),fixes:arr(v.fixes),roles:arr(v.roles),keywords:arr(v.keywords),portfolio:String(v.portfolio||""),deep:!!deep,at:Date.now()};
  }catch(e){
    if(deep)refund(80);
    if(e&&e.code==="not_granted")sampleFn=null;
    p.feedback=localFeedback(p.resume.text);
    if(e&&e.code==="rate_limited")p.feedback.summary="Claude просит передохнуть, вот быстрая проверка. Повтори разбор через пару минут.";
  }
  fbBusy=false;saveProf();const o2=$("#fbout");if(o2)o2.innerHTML=fbHTML(p.feedback);render();
}
