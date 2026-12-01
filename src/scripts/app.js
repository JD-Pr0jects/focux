import { brief, studyResults, relatedExplanation } from './research.js';
import { googleSearch, officialSearch } from './google.js';

const { saber, demo, levelBank } = JSON.parse(document.getElementById('question-bank').textContent);
const $ = s => document.querySelector(s);
const esc = (s='') => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day = (date=new Date()) => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const addDays = (n,date=new Date()) => {const d=new Date(date);d.setDate(d.getDate()+n);return day(d);};
const key='foco-v1';
let state={plan:null,saber:{scores:{},due:{}},chat:[]};
try{const saved=JSON.parse(localStorage.getItem(key));if(saved)state=saved;}catch{}
let page='inicio', practice='quiz', selected=0, session=null, feedback='', revealed=false, cardIndex=0, enabled=false, busy=false, timer, previewTopic=null;
const view=$('#view'), notice=$('#notice'), editor=$('#editor');
const menuToggle = $('.menu-toggle');
const studyNavigation = $('#study-navigation');

function setMenuExpanded(expanded) {
 menuToggle.setAttribute('aria-expanded', String(expanded));
}

menuToggle.addEventListener('click', () => {
 setMenuExpanded(menuToggle.getAttribute('aria-expanded') === 'false');
});

document.addEventListener('click', event => {
 if (!menuToggle.contains(event.target) && !studyNavigation.contains(event.target)) {
  setMenuExpanded(false);
 }
});

document.addEventListener('keydown', event => {
 if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true' && menuToggle.offsetWidth) {
  setMenuExpanded(false);
  menuToggle.focus();
 }
});

function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch{notice.textContent='El navegador no pudo guardar el progreso.';}}
function setPage(next){
 if(page==='session'&&next!=='session'&&!session.done){
  if(!confirm('¿Salir de esta práctica? Se perderán las respuestas de este intento.'))return;
  clearInterval(timer);
 }
 setMenuExpanded(false);
 page=next;feedback='';notice.textContent='';render();
}
function activity(){
 const records=state.activity||{};
 let streak=0;
 while(records[addDays(-streak)])streak++;
 return {streak, attempts:Object.values(records).reduce((a,b)=>a+b,0)};
}
function makePlan(subject,date,goal,topics,notes='',purpose='Estudio'){
 return {id:crypto.randomUUID(),created:Date.now(),subject,date,goal,topics,notes,purpose,scores:{},due:{}};
}
function activatePlan(plan){
 state.plans||={};
 if(state.plan){state.plan.id||=crypto.randomUUID();state.plans[state.plan.id]=state.plan;}
 state.plan=plan;
 state.plans[plan.id]=plan;
 selected=0;cardIndex=0;revealed=false;save();setPage('plan');
}
function localTopics(notes){
 const sections=notes.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).slice(0,24);
 const entries=sections.map((line,i)=>{
  const split=line.indexOf('::');
  return split>0&&line.slice(split+2).trim()
   ? {title:line.slice(0,split).trim(), detail:line.slice(split+2).trim()}
   : {title:'Punto '+(i+1),detail:line};
 });
 return Array.from({length:Math.ceil(entries.length/4)},(_,i)=>{
  const group=entries.slice(i*4,i*4+4);
  return {title:group.length===1?group[0].title:'Bloque '+(i+1),lesson:group.map(e=>e.title+' · '+e.detail).join('\n'),
   cards:group.map(e=>({q:'Explica '+e.title,a:e.detail})),
   quiz:group.map((e,j)=>{
    const other=entries.filter(x=>x.detail!==e.detail).map(x=>x.detail);
    if(other.length<1)return {q:'¿Esta idea figura en tus apuntes? «'+e.detail+'»',options:['Sí','No'],answer:0,why:'Coincide con el apunte de '+e.title+'.',steps:['Ubica '+e.title+' en tus apuntes.','Compara la afirmación con el texto original.'],source:e.detail};
    const options=[...new Set(other)].slice(0,3);const answer=(i+j)%(options.length+1);options.splice(answer,0,e.detail);
    return {q:'¿Qué apunte corresponde a '+e.title+'?',options,answer,why:'La opción correcta coincide con el apunte asociado. Las otras corresponden a puntos distintos.',steps:['Identifica el punto '+e.title+'.','Busca la idea que anotaste junto a ese punto.','Elige la opción que expresa ese mismo contenido.'],source:e.detail};
   })};
 });
}
function progress(scores){const values=Object.values(scores);return values.length?Math.round(100*values.reduce((a,b)=>a+b,0)/values.length):0;}
function card(title,body,action='',label='',icon='◫'){return '<article class="card"><div class="icon">'+icon+'</div><h3>'+title+'</h3>'+body+(action?'<button data-action="'+action+'">'+label+'</button>':'')+'</article>';}
function favoriteButton(plan){
 const label=plan.favorite?'Quitar de favoritos':'Agregar a favoritos';
 return '<button type="button" class="favorite" data-action="favorite" data-id="'+esc(plan.id)+'" aria-label="'+label+'" aria-pressed="'+Boolean(plan.favorite)+'" data-tooltip="'+label+'">'+(plan.favorite?'★':'☆')+'</button>';
}
const appearanceOptions = {
 style: [['cuaderno', 'Cuaderno de estudio'], ['clasico', 'Clásico']],
 mode: [['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Según el dispositivo']],
};
const appearance = {style: 'cuaderno', mode: 'light'};
try {
 const saved = JSON.parse(localStorage.getItem('focux-appearance'));
 for (const [key, options] of Object.entries(appearanceOptions)) {
  if (options.some(([value]) => value === saved?.[key])) appearance[key] = saved[key];
 }
} catch {}

function applyAppearance() {
 document.documentElement.dataset.style = appearance.style;
 document.documentElement.dataset.mode = appearance.mode;
}

function renderSettings() {
 const select = (key, label) => '<label>'+label+'<select data-appearance="'+key+'">'+
  appearanceOptions[key].map(([value, name]) => '<option value="'+value+'"'+
   (appearance[key] === value ? ' selected' : '')+'>'+name+'</option>').join('')+'</select></label>';
 view.innerHTML = '<h1>Configuración</h1><section class="card section"><h2>Apariencia</h2>'+
  select('style', 'Estilo')+select('mode', 'Modo de color')+'</section>';
}

applyAppearance();

function render(){
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===page?'page':'false'));
 const plan=state.plan;
 if(page==='configuracion')renderSettings();
 if(page==='historial')renderHistory();
 if(page==='recordatorio')renderReminder();
 if(page==='inicio'){
  view.innerHTML='<section class="hero"><div><h1>Estudia con <em>Focux.</em></h1><p>Organiza tus apuntes, practica a tu ritmo y llega al examen sabiendo qué reforzar.</p><button class="primary" data-action="saber">Preparar Saber 11° →</button></div></section><h2 class="section">Tu siguiente paso</h2><div class="grid">'+card('Saber 11°','<p>Entrena las cinco áreas del ICFES y revisa tus resultados.</p>','saber','Ver preparación','◎')+card(plan?esc(plan.subject):'Plan de estudio',plan?'<progress max="100" value="'+progress(plan.scores)+'"></progress><p>'+progress(plan.scores)+' % en prácticas registradas</p>':'<p>Convierte tus apuntes y la fecha del examen en un calendario.</p>',plan?'plan':'demo',plan?'Abrir mi plan':'Probar con Física','▤')+card('Buscar material','<p>Consulta explicaciones y fuentes de estudio.</p>','tutor','Abrir buscador','✦')+'</div>';
 }
 if(page==='inicio'){
  const stats=activity();
  const plans=Object.values(state.plans||{}).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite));
  view.insertAdjacentHTML('beforeend','<h2 class="section">Mis proyectos</h2><div class="grid">'+plans.map(p=>card(esc(p.subject),'<p>'+esc(p.purpose||'Estudio')+'</p><button data-action="resume" data-id="'+esc(p.id)+'">Abrir proyecto</button>'+favoriteButton(p))).join('')+card('Estudiar cualquier tema','<p>Prepara una exposición, un trabajo o una evaluación.</p>','new','Crear proyecto','✦')+'</div>');
  view.insertAdjacentHTML('beforeend','<h2 class="section">Actividad</h2><div class="grid">'+card('Racha actual','<p>'+stats.streak+' días seguidos</p>','','','◇')+card('Sesiones completadas','<p>'+stats.attempts+' intentos de práctica</p>','','','▤')+card('Laboratorio','<p>Explora una gráfica de movimiento y practica cálculo mental.</p>','lab','Abrir laboratorio','∿')+'</div>');
 }
 if(page==='lab')renderLab();
 if(page==='plan'){
  if(!plan){view.innerHTML='<h1>Plan de estudio</h1><div class="card section"><p>Crea un plan con tus apuntes o explora el ejemplo de Física.</p><button data-action="new">Nuevo plan</button><button data-action="demo">Abrir ejemplo</button></div>';return;}
  const remaining=plan.date?Math.max(0,Math.round((Date.parse(plan.date)-Date.parse(day()))/86400000)):null;
  view.innerHTML='<h1>'+esc(plan.subject)+'</h1><p class="section">'+esc(plan.purpose||'Estudio')+(plan.date?' · Fecha '+esc(plan.date)+' · '+remaining+' días':'')+(plan.goal?' · Meta '+esc(plan.goal):'')+'</p><progress aria-label="Progreso de práctica" max="100" value="'+progress(plan.scores)+'"></progress><div class="row section"><button data-action="mock-plan">Simulacro escrito</button><button data-action="practice">Abrir práctica</button></div><h2>Lecciones</h2><div class="stack">'+plan.topics.map((t,i)=>'<article class="card"><small>'+(remaining===null?'Lección '+(i+1):addDays(Math.floor(i*remaining/plan.topics.length)))+'</small><h3>'+esc(t.title)+'</h3><p class="lesson">'+esc(t.lesson)+'</p>'+(t.reference?'<p><a href="'+esc(t.reference.url)+'" target="_blank" rel="noopener noreferrer">Fuente · Wikipedia</a></p>':'')+'<button data-action="topic" data-index="'+i+'">Practicar tema</button></article>').join('')+'</div>';
 }
 if(page==='saber'){
  view.innerHTML='<section class="hero"><div><h1>Rumbo al <em>Saber 11°</em></h1><p>Práctica independiente para el examen de Estado de Colombia. Escoge un área o haz un simulacro mixto.</p><button class="primary" data-action="mock-saber">Iniciar minisimulacro →</button></div></section><h2 class="section">Las cinco áreas</h2><div class="grid">'+saber.map((t,i)=>'<article class="card"><h3>'+esc(t.title)+'</h3><p>'+esc(t.lesson)+'</p><p class="muted">'+(i in state.saber.scores?Math.round(state.saber.scores[i]*100)+' % de aciertos':'Sin intentos')+'</p><button data-action="saber-topic" data-index="'+i+'">Practicar área</button><p><a target="_blank" rel="noopener noreferrer" href="'+esc(t.official?.url || officialSearch(t.title))+'">'+esc(t.official?.title || 'Buscar material del área en Google')+'</a></p></article>').join('')+'</div><p class="section"><a href="https://www.icfes.gov.co/caja-de-herramientas-saber-11/practica/" target="_blank" rel="noopener noreferrer">Cuadernillos oficiales del Icfes ↗</a></p>';
  view.insertAdjacentHTML('afterbegin','<section class="card"><h2>Dificultad</h2><div class="row">'+Object.entries(levels).map(([id,[label]])=>'<button data-action="saber-level" data-level="'+id+'" aria-pressed="'+(id===difficulty)+'" class="'+(id===difficulty?'selected':'')+'">'+label+'</button>').join('')+'</div><p class="muted">'+levels[difficulty][1]+'</p></section>');
  view.insertAdjacentHTML('beforeend','<section class="card section"><h3>Material reciente del Icfes</h3><a target="_blank" rel="noopener noreferrer" href="'+esc(officialSearch())+'">Buscar guías y cuadernillos en Google</a></section>');
  view.insertAdjacentHTML('beforeend','<div class="card"><h3>Plan para Saber 11°</h3><form id="saber-plan"><div class="row"><label>Fecha del examen<input type="date" name="date" min="'+day()+'" value="'+addDays(14)+'" required></label><label>Meta personal<input name="goal" placeholder="Ej. 350 / 500" maxlength="30"></label></div><button>Crear plan con las cinco áreas</button></form></div>');
 }
 if(page==='practica')renderPractice();
 if(page==='tutor')renderTutor();
 if(page==='session')renderSession();
}
function practiceTopic(){
 const topics=state.plan?.topics||demo;
 selected=Math.min(selected,topics.length-1);
 return topics[selected];
}
function practiceProjects(){
 const projects=new Map(Object.values(state.plans||{}).map(plan=>[plan.id,plan]));
 if(state.plan)projects.set(state.plan.id,state.plan);
 return [...projects.values()].filter(plan=>plan.topics?.length);
}
function practiceOptions(){
 const options=(topics,project)=>topics.map((topic,index)=>{
  const active=(project===state.plan||!project&&!state.plan)&&index===selected;
  return '<option value="'+esc(JSON.stringify([project?.id||'',index]))+'"'+(active?' selected':'')+'>'+esc(topic.title)+'</option>';
 }).join('');
 const example=state.plan?'':'<optgroup label="Ejemplo · Física">'+options(demo,null)+'</optgroup>';
 return example+practiceProjects().map(project=>'<optgroup label="'+esc(project.subject)+'">'+options(project.topics,project)+'</optgroup>').join('');
}
function renderLab(){
 const a=3+Math.floor(Math.random()*9), b=3+Math.floor(Math.random()*9);
 view.innerHTML='<h1>Laboratorio</h1><div class="grid section"><article class="card"><h3>Movimiento rectilíneo</h3><p>Arrastra el control y observa cómo cambia la distancia recorrida en 10 s.</p><label>Velocidad <input id="speed" type="range" min="0" max="10" value="4"></label><output id="distance"></output><canvas id="graph" width="270" height="145" aria-label="Gráfica de posición contra tiempo"></canvas></article><article class="card"><h3>Cálculo mental</h3><form id="mental" data-result="'+a*b+'"><label>¿Cuánto es '+a+' × '+b+'?<input name="number" type="number" required></label><button>Comprobar</button><button type="button" data-action="lab">Otra pregunta</button></form></article></div>';
 drawMotion();
}
function drawMotion(){
 const speed=Number($('#speed').value), ctx=$('#graph').getContext('2d');
 $('#distance').textContent=speed+' m/s · '+speed*10+' metros';
 ctx.clearRect(0,0,270,145);ctx.strokeStyle='#82998a';ctx.beginPath();ctx.moveTo(24,9);ctx.lineTo(24,122);ctx.lineTo(244,122);ctx.stroke();
 ctx.fillStyle='#203e36';ctx.fillText('100 m',0,10);ctx.fillText('10 s',230,138);
 ctx.strokeStyle='#477c61';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(24,122);ctx.lineTo(244,122-speed*11);ctx.stroke();ctx.lineWidth=1;
}
function renderPractice(){
 const t=practiceTopic(), plan=state.plan, topics=plan?.topics||demo;
 const labels={quiz:'Cuestionario',cards:'Tarjetas',tf:'Verdadero o falso',gaps:'Qué reforzar',oral:'Ensayo oral',podcast:'Pódcast'};
 let content='';
 if(practice==='quiz'||practice==='tf')content='<p>Comprueba lo que recuerdas de este tema y revisa cada explicación al final.</p><button data-action="start-topic">Comenzar</button>';
 if(practice==='cards'){
  const item=t.cards[cardIndex%t.cards.length], id=selected+'-'+cardIndex%t.cards.length;
  content='<div class="flashcard '+(revealed?'flipped':'')+'"><p><small>'+(cardIndex%t.cards.length+1)+' de '+t.cards.length+(plan?.due[id]?' · Próximo repaso '+esc(plan.due[id]):'')+'</small></p>'+renderQuestionPrompt(item.q)+''+(revealed?'<p>'+esc(item.a)+'</p><button data-action="learned">La recordé</button><button data-action="again">Repasar hoy</button>':'<button class="primary" data-action="reveal">Mostrar respuesta</button>')+'<button data-action="next-card">Siguiente</button></div>';
 }
 if(practice==='gaps'){
  const weak=topics.map((item,i)=>({item,i})).filter(({i})=>!(i in (plan?.scores||{}))||plan.scores[i]<.75);
  content=weak.length?weak.map(({item,i})=>'<p>'+esc(item.title)+' · '+(i in (plan?.scores||{})?Math.round(plan.scores[i]*100)+' % de aciertos':'Por evaluar')+' <button data-action="topic" data-index="'+i+'">Practicar</button></p>').join(''):'<p>Ya alcanzaste al menos 75 % en todos los temas practicados.</p>';
 }
 if(practice==='oral')content='<p>'+esc(t.cards[0].q)+'</p><form id="oral"><label>Explica con tus palabras<textarea name="question" required maxlength="5000"></textarea></label><button type="button" data-action="dictate">Dictar</button><button>'+(enabled?'Evaluar respuesta':'Comparar con el material')+'</button></form>';
 if(practice==='podcast')content='<p>Escucha el tema y contesta una pregunta de repaso.</p><button data-action="speak">▶ Escuchar</button><button data-action="pause">Pausar / continuar</button><button data-action="stop">Detener</button><button data-action="podcast-test">Practicar el tema</button>';
 view.innerHTML='<h1>Practicar</h1><div class="section practice-modes">'+Object.entries(labels).map(([id,label])=>'<button class="'+(id===practice?'selected':'')+'" data-action="practice-mode" data-mode="'+id+'">'+label+'</button>').join('')+'</div><label>Tema<select id="topic-select">'+practiceOptions()+'</select></label><article class="card"><h3>'+esc(t.title)+'</h3>'+content+(feedback?'<p class="chat">'+esc(feedback)+'</p>':'')+'</article>';
}
function renderReminder(){
 const reminder=state.reminder;
 view.innerHTML='<h1>Lección diaria</h1><div class="card section"><p>Elige una hora para repasar. Si Focux está cerrado, importa el evento recurrente en tu calendario para recibir el aviso desde allí.</p><form id="reminder"><label>Hora local <input type="time" name="time" value="'+esc(reminder?.time||'18:00')+'" required></label><button class="primary">Guardar recordatorio</button></form>'+
 (reminder?'<p>Activo todos los días a las '+esc(reminder.time)+'.</p><button data-action="calendar">Descargar evento de calendario</button><button data-action="reminder-off">Desactivar en Focux</button>':'')+'</div>';
}
function checkReminder(){
 const reminder=state.reminder;
 if(!reminder||reminder.last===day())return;
 const time=new Date().toTimeString().slice(0,5);
 if(time<reminder.time)return;
 reminder.last=day();save();
 notice.textContent='Es hora de tu lección diaria.';
 const b=document.createElement('button');
 b.dataset.action='daily-lesson';b.textContent='Abrir lección';notice.append(' ',b);
}
function exportReminder(){
 const time=state.reminder.time, now=new Date();
 const start=(now.toTimeString().slice(0,5)>=time?addDays(1):day()).replaceAll('-','')+'T'+time.replace(':','')+'00';
 const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Focux//Estudio//ES','BEGIN:VEVENT','UID:'+state.reminder.id+'@foco.local','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT15M','RRULE:FREQ=DAILY','SUMMARY:Lección diaria de Focux','DESCRIPTION:Abre Focux y practica la lección de hoy.','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Hora de tu lección diaria en Focux','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='focux-leccion-diaria.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderTutor(){
 view.innerHTML='<h1>Buscar material de estudio</h1><form id="research" class="card section"><label>¿Qué quieres consultar?<input name="q" required maxlength="300"></label><button class="primary">Buscar aquí</button><div class="search-results" aria-live="polite"></div></form>';
}
async function showResearch(target,query){
 if(!query){target.textContent='Escribe un tema para buscar.';return;}
 const request=Symbol();
 target.searchRequest=request;
 target.textContent='Buscando material…';
 let results;
 try { results=await studyResults(query); }
 catch { if(target.searchRequest===request)target.textContent='No se pudo consultar Wikipedia. Intenta de nuevo.'; return; }
 if(target.searchRequest!==request)return;
 if(!results.length){target.textContent='No encontramos resultados para esta búsqueda.';return;}
 target.innerHTML='<details open><summary>Resumen de Wikipedia</summary>'+results.map(result=>
  '<article class="card"><h3>'+esc(result.title)+'</h3><p>'+esc(brief(result.extract))+'</p><details><summary>Leer explicación extendida</summary><p>'+esc(result.extract)+'</p><a href="'+esc(result.url)+'" target="_blank" rel="noopener noreferrer">Leer fuente original</a></details></article>'
 ).join('')+'</details>';
}
function begin(items,kind,minutes=0,sources=[]){
 if(kind==='saber'){
  const seen=new Map(seenSaber().map(q=>[questionKey(q),q]));
  for(const item of items){const k=questionKey(item.q);seen.delete(k);seen.set(k,item.q);}
  state.saber.seen=[...seen.values()].slice(-500);
  save();
 }
 clearInterval(timer);
 const title=kind==='saber'?'Saber 11°':state.plan?.subject||'Física';
 const planKey=kind==='saber'?'saber':state.plan?.id||'plan:'+title;
 const mode=minutes?'Simulacro':practice==='tf'&&kind!=='saber'?'Verdadero o falso':'Cuestionario';
 session={items,kind,sources,title,planKey,mode,scope:minutes?'mixto':items[0].topic,answers:Array(items.length).fill(null),index:0,done:false,end:minutes?Date.now()+minutes*60000:0};
 setPage('session');
 if(minutes)timer=setInterval(()=>{if(session.end<=Date.now())return finish();updateClock();},500);
}
function updateClock(){
 const el=$('#clock');if(!el)return;
 const left=Math.max(0,Math.ceil((session.end-Date.now())/1000));
 el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
}
function finish(){
 if(session.done)return;
 clearInterval(timer);session.done=true;
 const scores=session.kind==='saber'?state.saber.scores:state.plan?.scores;
 if(scores){
  const indexes=new Set(session.items.map(q=>q.topic));
  for(const idx of indexes){const group=session.items.map((q,i)=>[q,i]).filter(([q])=>q.topic===idx);scores[idx]=group.filter(([q,i])=>session.answers[i]===q.answer).length/group.length;}
 }
 const records=state.activity||={};
 records[day()]=(records[day()]||0)+1;
 const correct=session.items.filter((item,i)=>session.answers[i]===item.answer).length;
 const history=state.history||=[];
 const {title,planKey,mode,scope}=session;
 const prior=history.find(a=>a.planKey===planKey&&a.mode===mode&&a.scope===scope);
 const score=Math.round(correct/session.items.length*100);
 session.result={title,planKey,mode,scope,correct,total:session.items.length,score,date:new Date().toISOString(),delta:prior?score-prior.score:null};
 history.unshift(session.result);
 save();
 if(page==='session'){render();if(score>=70)celebrate();}
}
function trend(delta){
 return delta===null?'Primer intento comparable':delta===0?'Mismo puntaje que el intento anterior':(delta>0?'+':'')+delta+' puntos frente al intento anterior';
}
function renderHistory(){
 const rows=state.history||[];
 view.innerHTML='<h1>Mi progreso</h1><p class="section">Cada intento queda guardado con su fecha. La comparación usa el mismo plan, modo y área.</p>'+
 (rows.length?'<div class="card table-wrap"><table><thead><tr><th>Fecha</th><th>Práctica</th><th>Aciertos</th><th>Puntaje</th><th>Evolución</th></tr></thead><tbody>'+rows.map(a=>'<tr><td>'+new Date(a.date).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short'})+'</td><td>'+esc(a.title)+' · '+esc(a.mode)+'</td><td>'+a.correct+'/'+a.total+'</td><td><strong>'+a.score+'/100</strong></td><td>'+trend(a.delta)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="card"><p>Completa una práctica para ver tu primer puntaje.</p><button data-action="practice">Practicar</button></div>');
}
function celebrate(){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const burst=document.createElement('div');
 burst.className='confetti';burst.setAttribute('aria-hidden','true');
 for(let i=0;i<18;i++){
  const piece=document.createElement('i');
  const angle=i*Math.PI/9;
  piece.style.setProperty('--x',Math.cos(angle)*(90+i*5)+'px');
  piece.style.setProperty('--y',Math.sin(angle)*(80+i*3)+'px');
  piece.style.setProperty('--hue',String(55+i*19));
  burst.append(piece);
 }
 document.body.append(burst);
 setTimeout(()=>burst.remove(),950);
}
function renderQuestionPrompt(prompt){
 const paragraphs=prompt.split('\n\n');
 return paragraphs.map((paragraph,i)=>{
  const rows=paragraph.split('\n');
  if(rows.length>1&&rows.every(row=>row.includes(' | '))){
   const cells=(row,tag)=>row.split(' | ').map(cell=>'<'+tag+'>'+esc(cell)+'</'+tag+'>').join('');
   return '<div class="table-wrap"><table aria-label="Datos de la pregunta"><thead><tr>'+cells(rows[0],'th')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+cells(row,'td')+'</tr>').join('')+'</tbody></table></div>';
  }
  const tag=i===paragraphs.length-1?'h3':'p';
  return '<'+tag+' class="question-prompt">'+esc(paragraph)+'</'+tag+'>';
 }).join('');
}
function solution(item,answer,i){
 const correct=answer===item.answer, status=correct?'Correcta':answer===null?'Sin responder':'Incorrecta';
 const steps=item.steps?.length?item.steps:[...saber,...demo].flatMap(t=>t.quiz).find(q=>q.q===item.q)?.steps||[item.why];
 return '<article class="card solution '+(correct?'right':answer===null?'blank':'wrong')+'"><small>'+status+' · Pregunta '+(i+1)+'</small>'+renderQuestionPrompt(item.q)+''+
 '<p><strong>Tu respuesta</strong> · '+esc(item.options[answer]||'Sin responder')+'</p><p><strong>Respuesta esperada</strong> · '+esc(item.options[item.answer])+'</p>'+
 '<h4>Cómo se resuelve</h4><ol>'+steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol><p><strong>Lógica</strong> · '+esc(item.why)+'</p>'+
 (item.source?'<p class="muted">Apunte · '+esc(item.source)+'</p>':'')+
 (item.terms?'<h4>Palabras clave</h4><dl>'+Object.entries(item.terms).filter(([,value])=>typeof value==='string').map(([word,definition])=>'<dt>'+esc(word)+'</dt><dd>'+esc(definition)+'</dd>').join('')+'</dl>':'')+
 '<button type="button" class="primary" data-action="explain" data-index="'+i+'" aria-expanded="false" aria-controls="explanation-'+i+'">Explícame</button>'+
 '<div id="explanation-'+i+'" class="review-explanation" aria-live="polite" hidden></div></article>';
}
const levels = {
 prueba: ['Prueba','Preguntas sencillas de una sola idea o un cálculo directo.'],
 semi: ['Semirrealista','Situaciones tipo Saber 11 con interpretación y aplicación.'],
 real: ['Realista','Casos con varios datos, distractores plausibles y razonamiento de varios pasos.']
};
let difficulty=levels[state.saber.difficulty]?state.saber.difficulty:'prueba';
const questionKey=q=>q.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const seenSaber=()=>state.saber.seen||=[];
function rotateSaber(area,count){
 const history=seenSaber().map(questionKey);
 const bank=levelBank[area][difficulty];
 const unused=bank.filter(item=>!history.includes(questionKey(item.q)));
 const used=bank.filter(item=>history.includes(questionKey(item.q)));
 used.sort((a,b)=>history.indexOf(questionKey(a.q))-history.indexOf(questionKey(b.q)));
 return unused.concat(used).slice(0,count).map(item=>{
  const order=item.options.map((_,index)=>index);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  return {...item,topic:area,options:order.map(index=>item.options[index]),answer:order.indexOf(item.answer)};
 });
}
function startSaber(areas,minutes){
 begin(areas.flatMap(area=>rotateSaber(area,2)),'saber',minutes);
}
async function explainReview(button, item) {
 if (!session?.done || !item) return;
 const panel = document.getElementById(button.getAttribute('aria-controls'));
 panel.hidden = !panel.hidden;
 button.setAttribute('aria-expanded', String(!panel.hidden));
 if (panel.hidden || panel.hasChildNodes()) return;

 const correct = item.options[item.answer];
 const query = [item.q.replace(/\s+/g, ' ').slice(0, 500), correct, item.why].join(' ');
 panel.innerHTML = '<p><strong>'+esc(correct)+'</strong></p><p>'+esc(item.why)+'</p><a href="'+esc(googleSearch(query))+'" target="_blank" rel="noopener noreferrer">Ver esta pregunta y su respuesta en Google</a><div role="status">Buscando una fuente relacionada…</div>';
 const resultPanel = panel.lastElementChild;
 let result;
 try {
  result = await relatedExplanation(item, correct);
 } catch {
  resultPanel.textContent = 'No se pudo consultar la fuente complementaria. Puedes usar los pasos de la solución o abrir la búsqueda en Google.';
  return;
 }
 if (!result) {
  resultPanel.textContent = 'No se encontró una fuente suficientemente relacionada. Revisa los pasos de la solución de esta pregunta.';
  return;
 }
 resultPanel.innerHTML = '<details open><summary>Explicación relacionada de Wikipedia</summary>'+
  '<p>'+esc(brief(result.extract))+'</p><details><summary>Leer más</summary><p>'+esc(result.extract)+'</p></details>'+
  '<a href="'+esc(result.url)+'" target="_blank" rel="noopener noreferrer">'+esc(result.title)+'</a></details>';
}
function sessionSources(s){
 const links=(s.sources||[]).filter(source=>/^https:\/\//.test(source.url));
 return (s.sourceStatus?'<p class="muted">'+esc(s.sourceStatus)+'</p>':'')+
  (links.length?'<p class="muted">Fuentes de referencia · '+links.map(source=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(source.url)+'">'+esc(source.title)+'</a>').join(' · ')+'</p>':'');
}
function renderSession(){
 const s=session,q=s.items[s.index];
 if(s.done){
  const {score,correct,total,delta}=s.result;
  view.innerHTML='<h1>Resultados</h1><section class="card section score"><div><strong>'+score+'<small>/100</small></strong><p>'+correct+' de '+total+' aciertos</p></div><div><p>'+trend(delta)+'</p><button data-action="history">Ver mi progreso</button></div></section><h2>Revisión de respuestas</h2>'+sessionSources(s)+'<div class="stack">'+s.items.map((item,i)=>solution(item,s.answers[i],i)).join('')+'</div><button class="section" data-action="'+(s.kind==='saber'?'saber':'practica')+'">Volver a practicar</button>';return;
 }
 view.innerHTML='<h1>'+ (s.kind==='saber'?'Práctica Saber 11°':'Práctica guiada')+'</h1><p class="section">Pregunta '+(s.index+1)+' de '+s.items.length+(s.end?' · Tiempo <strong id="clock"></strong>':'')+'</p><div class="card"><p class="question-subject">'+esc(s.kind==='saber'?(saber[q.topic]?.title||s.title):s.title)+'</p>'+renderQuestionPrompt(q.q)+'<div class="stack">'+q.options.map((o,i)=>'<button aria-pressed="'+(s.answers[s.index]===i)+'" class="'+(s.answers[s.index]===i?'selected':'')+'" data-action="answer" data-index="'+i+'">'+String.fromCharCode(65+i)+'. '+esc(o)+'</button>').join('')+'</div><div class="row section"><button data-action="prev" '+(!s.index?'disabled':'')+'>Anterior</button>'+(s.index+1<s.items.length?'<button data-action="next">Siguiente</button>':'<button class="primary" data-action="finish">Calificar</button>')+'</div></div>';
 view.insertAdjacentHTML('beforeend',sessionSources(s));
 if(s.end)updateClock();
}
async function api(mode,text,file){
 if(!enabled)throw new Error('Activa OPENAI_API_KEY en el servidor para usar esta función.');
 const res=await fetch(new URL('api/study',location.href),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,text,file})});
 const data=await res.json();
 if(!res.ok)throw new Error(data.error);
 return data.answer;
}
function validTopics(raw){
 const list=JSON.parse(raw).topics;
 const str=x=>typeof x==='string'&&x.trim();
 if(!Array.isArray(list)||!list.length||list.length>8||!list.every(t=>t&&str(t.title)&&str(t.lesson)&&Array.isArray(t.cards)&&t.cards.length&&t.cards.length<=8&&t.cards.every(c=>c&&str(c.q)&&str(c.a))&&Array.isArray(t.quiz)&&t.quiz.length&&t.quiz.length<=8&&t.quiz.every(q=>q&&str(q.q)&&str(q.why)&&Array.isArray(q.steps)&&q.steps.length>=2&&q.steps.length<=5&&q.steps.every(str)&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(str)&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4)))throw new Error('El plan generado quedó incompleto. Intenta de nuevo.');
 return list;
}
function toData(file){
 if(file.size>7*1024*1024)throw new Error('El archivo supera 7 MB.');
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:file.name,data:r.result});r.onerror=()=>reject(new Error('No se pudo leer el archivo.'));r.readAsDataURL(file);});
}
async function run(task,status=notice,button){
 if(busy)return;
 busy=true;if(button)button.disabled=true;status.textContent='Procesando…';
 try{await task();status.textContent='';}catch(e){status.textContent=e.message;}finally{busy=false;if(button)button.disabled=false;}
}
function openNew(){$('#formStatus').textContent='';editor.showModal();}
function flat(topics){return topics.flatMap((t,i)=>t.quiz.map(q=>({...q,topic:i})));}
function dictate(){
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Rec){notice.textContent='Tu navegador no admite dictado en esta página.';return;}
 const recognition=new Rec();recognition.lang='es-CO';
 const target=$('textarea[name=question]');
 recognition.onresult=e=>{target.value+=(target.value?' ':'')+e.results[0][0].transcript;};
 recognition.onerror=()=>{notice.textContent='No se pudo iniciar el dictado. Revisa el permiso del micrófono.';};
 recognition.start();
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.page)return setPage(b.dataset.page);
 if(b.id==='new'||b.dataset.action==='new')return openNew();
 if(b.classList.contains('close'))return editor.close();
 const i=Number(b.dataset.index), action=b.dataset.action;
 switch(action){
 case 'favorite':{
  const plan=state.plans?.[b.dataset.id];
  if(plan){
   plan.favorite=!plan.favorite;
   if(state.plan?.id===plan.id)state.plan.favorite=plan.favorite;
   save();render();
   notice.textContent=plan.favorite?'Proyecto agregado a favoritos.':'Proyecto quitado de favoritos.';
   [...view.querySelectorAll('[data-action="favorite"]')].find(button=>button.dataset.id===plan.id)?.focus();
  }
  break;
 }
 case 'plan': case 'saber': case 'tutor': case 'lab':setPage(action);break;
 case 'history':setPage('historial');break;
 case 'resume':if(state.plans?.[b.dataset.id])activatePlan(state.plans[b.dataset.id]);break;
 case 'calendar':exportReminder();break;
 case 'reminder-off':delete state.reminder;save();render();break;
 case 'daily-lesson':{
  const p=state.plan;
  const elapsed=p?.created?Math.max(0,Math.floor((Date.now()-p.created)/86400000)):0;
  selected=elapsed%(p?.topics.length||demo.length);cardIndex=0;revealed=false;practice='cards';setPage('practica');break;
 }
 case 'practice':setPage('practica');break;
 case 'demo':
  activatePlan(makePlan('Física',addDays(6),'',demo));break;
 case 'topic':selected=i;practice='quiz';revealed=false;cardIndex=0;setPage('practica');break;
 case 'saber-level':if(!busy&&levels[b.dataset.level]){difficulty=b.dataset.level;state.saber.difficulty=difficulty;save();render();}break;
 case 'mock-saber':startSaber([0,1,2,3,4],15);break;
 case 'mock-plan':begin(flat(state.plan.topics),'plan',Math.max(5,state.plan.topics.length*3));break;
 case 'saber-topic':startSaber([i],0);break;
 case 'practice-mode':practice=b.dataset.mode;revealed=false;feedback='';render();break;
 case 'start-topic':{
  let qs=practiceTopic().quiz.map(q=>({...q,topic:selected}));
  if(practice==='tf')qs=qs.map((q,j)=>{const isTrue=j%2===0;return {...q,q:q.q+' La respuesta es «'+q.options[(q.answer+(isTrue?0:1))%q.options.length]+'».',options:['Verdadero','Falso'],answer:isTrue?0:1};});
  begin(qs,'plan');break;
 }
 case 'reveal':revealed=true;render();break;
 case 'again':
 case 'learned':if(state.plan){state.plan.due[selected+'-'+cardIndex%practiceTopic().cards.length]=addDays(action==='learned'?1:0);save();}
 case 'next-card':cardIndex++;revealed=false;render();break;
 case 'answer':session.answers[session.index]=i;render();break;
 case 'prev':session.index--;render();break;
 case 'next':session.index++;render();break;
 case 'finish':finish();break;
 case 'explain':await explainReview(b,session?.items[i]);break;
 case 'dictate':dictate();break;
 case 'clear-chat':state.chat=[];previewTopic=null;save();render();break;
 case 'stop':window.speechSynthesis?.cancel();break;
 case 'pause':if(window.speechSynthesis?.paused)window.speechSynthesis.resume();else window.speechSynthesis?.pause();break;
 case 'podcast-test':window.speechSynthesis?.cancel();practice='quiz';feedback='';render();break;
 case 'speak':await run(async()=>{
  if(!window.speechSynthesis)throw new Error('Tu navegador no admite lectura en voz alta.');
  const t=practiceTopic();
  const script=enabled?await api('podcast',t.title+'\n'+t.lesson):'Hoy repasamos '+t.title+'. '+t.lesson+' Ahora intenta responder con tus palabras. '+t.cards[0].q+' Haz una pausa antes de escuchar la respuesta. '+t.cards[0].a;
  const u=new SpeechSynthesisUtterance(script);u.lang='es-CO';window.speechSynthesis.cancel();window.speechSynthesis.speak(u);feedback=script;render();
 },notice,b);break;
 }
});
document.addEventListener('change',e=>{
 const key = e.target.dataset.appearance;
 if (key && appearanceOptions[key]?.some(([value]) => value === e.target.value)) {
  appearance[key] = e.target.value;
  applyAppearance();
  try { localStorage.setItem('focux-appearance', JSON.stringify(appearance)); }
  catch { notice.textContent = 'No se pudo guardar la apariencia en este navegador.'; }
  return;
 }
 if(e.target.id!=='topic-select')return;
 const [projectId,index]=JSON.parse(e.target.value);
 const project=practiceProjects().find(plan=>plan.id===projectId);
 if(project){state.plan=project;save();}
 selected=index;cardIndex=0;revealed=false;feedback='';render();
 $('#topic-select')?.focus();
});
document.addEventListener('input',e=>{if(e.target.id==='speed')drawMotion();});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target, data=new FormData(f), b=e.submitter;
 if(f.id==='research')return showResearch(f.querySelector('.search-results'),data.get('q').trim());
 if(f.id==='reminder'){
  const time=data.get('time');
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return;
  state.reminder={time,id:state.reminder?.id||crypto.randomUUID()};save();render();checkReminder();
 }
 if(f.id==='saber-plan'){
  const date=data.get('date');
  if(date<day())return;
  activatePlan(makePlan('Saber 11°',date,data.get('goal').trim(),saber,'','Evaluación'));
 }
 if(f.id==='mental')notice.textContent=Number(data.get('number'))===Number(f.dataset.result)?'¡Correcto!':'Inténtalo de nuevo.';
 if(f.id==='create'){
  await run(async()=>{
   const subject=data.get('subject').trim(), date=data.get('date'), goal=data.get('goal').trim(), purpose=data.get('purpose');
   let notes=data.get('notes').trim(), file;
   const upload=data.get('file');
   if(!subject||(date&&date<day()))throw new Error('Escribe un tema y elige una fecha desde hoy si tienes una entrega.');
   if(upload.size){
    if(/\.(txt|md)$/i.test(upload.name)){if(upload.size>160000)throw new Error('El archivo de texto es demasiado grande.');notes=(notes+'\n'+await upload.text()).trim();}
    else file=await toData(upload);
   }
   if(b?.value==='research'){
    const results=await studyResults(subject);
    if(!results.length)throw new Error('No encontramos material. Prueba con un tema más específico.');
    const topics=results.map(({title,extract,url})=>{
     const [topic]=localTopics(title+' :: '+extract.replace(/\s+/g,' '));
     return {...topic,title,lesson:extract,reference:{title,url}};
    });
    const plan=makePlan(subject,date,goal,topics,'',purpose);
    f.reset();editor.close();activatePlan(plan);return;
   }
   if(!notes&&!file)throw new Error('Pega tus apuntes o adjunta un archivo.');
   if(notes.length>40000)throw new Error('Usa hasta 40.000 caracteres de apuntes.');
   if(file&&!enabled)throw new Error('Para leer PDF o fotos necesitas OpenAI. También puedes pegar el texto o importar un TXT.');
   const topics=enabled?validTopics(await api('plan',JSON.stringify({subject,date,goal,notes,purpose}),file)):localTopics(notes);
   const plan=makePlan(subject,date,goal,topics,notes,purpose);
   f.reset();editor.close();activatePlan(plan);
  },$('#formStatus'),b);
 }
 if(f.id==='oral')await run(async()=>{
  const answer=data.get('question').trim();
  if(!answer)throw new Error('Escribe o dicta tu respuesta.');
  const c=practiceTopic().cards[0];
  feedback=enabled?await api('oral',JSON.stringify({question:c.q,correct:c.a,answer})):'Tu explicación: '+answer+'\n\nMaterial de referencia: '+c.a+'\n\nComprueba si cubriste la idea principal y si podrías dar un ejemplo.';
  if(page==='practica')render();
 },notice,b);
});
const nav = document.createElement('button');
nav.dataset.page='saber';nav.innerHTML='◎ <span>Saber 11°</span>';
$('nav').insertBefore(nav,$('nav button[data-page=tutor]'));
for(const [id,label] of [['historial','Mi progreso'],['recordatorio','Lección diaria'],['configuracion','Configuración']]){
 const link=document.createElement('button');link.dataset.page=id;link.textContent=label;$('nav').append(link);
}
$('input[name=date]').min=day();
if(state.plan&&!state.plan.id){state.plan.id=crypto.randomUUID();(state.plans||={})[state.plan.id]=state.plan;save();}
else if(state.plan)(state.plans||={})[state.plan.id]=state.plan;
render();

if(location.protocol==='http:'||location.protocol==='https:'){
 try{
  const res=await fetch(new URL('api/health',location.href));
  if(res.ok){const status=await res.json();enabled=status.openai===true;}
 }catch{}
}
$('#provider').textContent=enabled?'OpenAI disponible':'Modo de práctica local';
render();
checkReminder();
setInterval(checkReminder,30000);
