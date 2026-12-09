/* Резюме: чтение PDF, .docx и текста */
/* ---------- files ---------- */
let pdfReady=null;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s);});}
async function readPdf(file){
  if(!pdfReady)pdfReady=loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js").then(()=>loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"));
  await pdfReady;
  const doc=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  let out="";for(let i=1;i<=Math.min(doc.numPages,12);i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();out+=tc.items.map(x=>x.str+(x.hasEOL?"\n":" ")).join("")+"\n";}
  return out.replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
}
async function readDocx(file){
  const buf=await file.arrayBuffer(),dv=new DataView(buf),u8=new Uint8Array(buf),bad="Не получилось открыть файл Word: сохрани его как PDF";
  let e=-1;for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
  if(e<0)throw new Error(bad);
  let o=dv.getUint32(e+16,true);const n=dv.getUint16(e+10,true);
  for(let k=0;k<n&&o+46<=buf.byteLength;k++){
    if(dv.getUint32(o,true)!==0x02014b50)break;
    const method=dv.getUint16(o+10,true),size=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true);
    if(new TextDecoder().decode(u8.subarray(o+46,o+46+nl))==="word/document.xml"){
      const start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);
      let data=u8.slice(start,start+size);
      if(method===8){if(typeof DecompressionStream==="undefined")throw new Error(bad);data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());}
      else if(method!==0)throw new Error(bad);
      return new TextDecoder().decode(data).replace(/<w:tab\/>/g," ").replace(/<w:br[^>]*\/>/g,"\n").replace(/<\/w:p>/g,"\n").replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&").replace(/[ \t]+/g," ").replace(/ ?\n ?/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
    }
    o+=46+nl+xl+cl;
  }
  throw new Error(bad);
}
async function readFile(file){
  if(file.size>15*1024*1024)throw new Error("Файл больше 15 МБ");
  if(/\.pdf$/i.test(file.name)||file.type==="application/pdf")return readPdf(file);
  if(/\.docx$/i.test(file.name)||file.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document")return readDocx(file);
  if(/\.doc$/i.test(file.name))throw new Error("Старый формат .doc не читаю: сохрани как .docx или PDF");
  const t=(await file.text()).trim();
  return /\.rtf$/i.test(file.name)||t.startsWith("{\\rtf")?t.replace(/\\par[d]?/g,"\n").replace(/\\[a-z]+-?\d* ?|[{}]/gi,"").replace(/\n{3,}/g,"\n\n").trim():t;
}
async function onFile(input,kind){
  const file=input.files&&input.files[0];if(!file)return;
  const m=$("#cvmsg");if(m)m.textContent="Читаю "+file.name+"…";
  try{
    const text=await readFile(file);
    if(text.length<80)throw new Error("Текста почти нет. Похоже, это скан: загрузи PDF с текстом или файл Word");
    const p=P();
    if(kind==="cv"){p.resume={name:file.name,text:text.slice(0,20000)};p.feedback=null;}
    else p.portfolioText=text.slice(0,8000);
    saveProf();checkAch();
    if(sheet)renderSheet();if(!p.onboarded||onbRadar)renderOnb();
    const m2=$("#cvmsg");if(m2)m2.textContent=kind==="cv"?"Резюме прочитано":"Портфолио прочитано";
  }catch(e){const m2=$("#cvmsg");if(m2)m2.textContent=(e&&e.message)||"Не получилось прочитать файл";}
  render();
}

