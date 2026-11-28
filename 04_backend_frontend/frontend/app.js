const AI_URL = location.port === "8000" || location.protocol === "file:" ? "http://localhost:8001/chat" : "/chat";
const $ = id => document.getElementById(id);
let PLACES = [], selected = null, year = 1800, persona = "jyrau", t0 = performance.now();

const PERSONAS = {
  jyrau: {name:"Жырау Ата", color:"#e0a93b", hello:"Балам, мен — даланың жады. Қай ескерткіштің сырын тыңдағың келеді?", lead:"Балам, тыңда: ", voiceRate:.85, about:"Дана жырау, жыр ырғағымен"},
  batyr: {name:"Батыр Дала", color:"#e06a5a", hello:"Сәлем! Мен шайқастар мен ерліктерді айтамын. Қай жерге барамыз?", lead:"Қысқа айтам: ", voiceRate:1.1, about:"Батыл, қысқа, ерлік туралы"},
  ana:   {name:"Ана Ұлы Дала", color:"#2fd6c4", hello:"Қарағым, жайғас. Ертегідей етіп айтып берейін. Не білгің келеді?", lead:"Қарағым, тыңда: ", voiceRate:.95, about:"Жылы, балаларға түсінікті"}
};

function track(name, data={}) {
  const body = JSON.stringify({name, ...data, t: Math.round(performance.now()-t0)});
  try { navigator.sendBeacon ? navigator.sendBeacon("/api/events", new Blob([body],{type:"application/json"})) : 0; } catch(e){}
}

/* ---------- deректер ---------- */
fetch("/api/places").then(r=>r.json()).catch(()=>fetch("places.json").then(r=>r.json())).then(d=>{PLACES=d; drawMap(); renderChips();}).catch(()=>{$("info").innerHTML="<p>Сервер қосылмаған: <code>uvicorn main:app</code> іске қос.</p>";});

/* ---------- 3D голограмма ---------- */
function holo(color){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{t:{value:0},c:{value:new THREE.Color(color)}},
    vertexShader:"varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float t;uniform vec3 c;varying vec3 n;varying vec3 p;void main(){float f=pow(1.-abs(n.z),2.);float s=.5+.5*sin(p.y*38.-t*3.);float g=step(.96,fract(p.y*.5+t*.15));gl_FragColor=vec4(c*(.22+f*1.1+s*.25+g*1.5),.28+f*.5);}"});
}
function mausoleum(){
  const g = new THREE.Group(), m = holo(0x2fd6c4), gold = new THREE.LineBasicMaterial({color:0xe0a93b,transparent:true,opacity:.9});
  const add = (geo,x,y,z)=>{const me=new THREE.Mesh(geo,m);me.position.set(x,y,z);g.add(me);
    const l=new THREE.LineSegments(new THREE.EdgesGeometry(geo),gold);l.position.copy(me.position);g.add(l);};
  add(new THREE.BoxGeometry(6,.5,4.2),0,0,0);
  add(new THREE.BoxGeometry(5,2.6,3.4),0,1.55,0);
  add(new THREE.BoxGeometry(1.9,3.4,.7),0,1.95,1.9);           // порталь
  add(new THREE.CylinderGeometry(1.15,1.25,.9,24),0,3.3,0);
  add(new THREE.SphereGeometry(1.15,24,12,0,Math.PI*2,0,Math.PI/2),0,3.75,0);
  [-1.9,1.9].forEach(x=>{add(new THREE.CylinderGeometry(.6,.65,.5,16),x,3.1,0);add(new THREE.SphereGeometry(.6,16,8,0,Math.PI*2,0,Math.PI/2),x,3.35,0);});
  const pts=new Float32Array(600*3);for(let i=0;i<600;i++){const a=Math.random()*6.28,r=3+Math.random()*3;pts.set([Math.cos(a)*r,Math.random()*6-1,Math.sin(a)*r],i*3);}
  const pg=new THREE.BufferGeometry();pg.setAttribute("position",new THREE.BufferAttribute(pts,3));
  g.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0xe0a93b,size:.05,transparent:true,opacity:.7})));
  const ring=new THREE.Mesh(new THREE.RingGeometry(3.6,3.65,64),new THREE.MeshBasicMaterial({color:0x2fd6c4,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=-.3;g.add(ring);
  g.userData.mat=m; return g;
}
function makeScene(canvas, alpha){
  const r = new THREE.WebGLRenderer({canvas,alpha,antialias:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45,1,.1,100);
  const g = mausoleum(); scene.add(g);
  const size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.position.set(w>h?4.5:0,w>h?4:5,w>h?11:15);cam.lookAt(w>h?-2:0,2,0);g.position.x=w>h?3.5:0;cam.updateProjectionMatrix();};
  size(); addEventListener("resize",size);
  let mx=0; addEventListener("pointermove",e=>mx=(e.clientX/innerWidth-.5));
  return {r,scene,cam,g,tick(t){g.rotation.y=t*.15+mx*.8;g.userData.mat.uniforms.t.value=t;r.render(scene,cam);}};
}
const hero = makeScene($("hero3d"),true);
let ar = null;
(function loop(ms){const t=ms/1000;hero.tick(t);if(ar)ar.tick(t);requestAnimationFrame(loop);})(0);

/* ---------- карта ---------- */
const KZ=[[50,51.5],[54,51],[61,50.7],[61,54],[65,55],[69,55.3],[73,54],[76,54],[79,52.5],[83,51],[87,49.2],[85,47.2],[83,47],[80.5,45],[80.2,42.8],[77,43],[73.5,42.5],[70.5,42.3],[69.4,41.4],[66,42.5],[62,43.5],[58,45.5],[55,44.9],[56,41.3],[52.8,42],[52.5,44],[51.2,44.6],[53,47],[49,46.3],[47,47],[47,49.3],[49.5,50.5]];
const mc=$("mapc"), mx=mc.getContext("2d");
const proj=(lon,lat)=>[ (lon-46)/(88-46)*mc.width*.94+30, (55.8-lat)/(55.8-40.8)*mc.height*.9+25 ];
let parch=null;
function parchment(){
  const c=document.createElement("canvas");c.width=mc.width;c.height=mc.height;const x=c.getContext("2d");
  const g=x.createRadialGradient(500,270,80,500,270,620);g.addColorStop(0,"#ecdcb4");g.addColorStop(1,"#b99a62");x.fillStyle=g;x.fillRect(0,0,c.width,c.height);
  for(let i=0;i<9000;i++){x.fillStyle=`rgba(80,50,10,${Math.random()*.07})`;x.fillRect(Math.random()*c.width,Math.random()*c.height,2,2);}
  return c;
}
let tPulse=0;
function drawMap(){
  if(!parch)parch=parchment();
  mx.drawImage(parch,0,0);
  mx.strokeStyle="rgba(42,29,14,.15)";mx.lineWidth=1;
  for(let lon=48;lon<=88;lon+=8){const [a,b]=proj(lon,55.8),[,d]=proj(lon,40.8);mx.beginPath();mx.moveTo(a,b);mx.lineTo(a,d);mx.stroke();}
  mx.beginPath();KZ.forEach(([lo,la],i)=>{const [x,y]=proj(lo,la);i?mx.lineTo(x,y):mx.moveTo(x,y);});mx.closePath();
  mx.fillStyle="rgba(120,80,20,.12)";mx.fill();mx.setLineDash([8,6]);mx.strokeStyle="#6b4a1c";mx.lineWidth=2;mx.stroke();mx.setLineDash([]);
  mx.fillStyle="#2a1d0e";mx.font="italic 22px 'Noto Serif Display',serif";mx.fillText("Ұлы Дала",430,300);
  PLACES.forEach(p=>{
    const on=p.from<=year,[x,y]=proj(p.lon,p.lat),sel=selected&&selected.id===p.id;
    if(!on){mx.fillStyle="rgba(42,29,14,.25)";mx.beginPath();mx.arc(x,y,3,0,7);mx.fill();return;}
    const r=10+((tPulse+x)%60)/60*18;
    mx.strokeStyle=sel?"rgba(224,169,59,.6)":"rgba(47,214,196,.5)";mx.lineWidth=2;mx.beginPath();mx.arc(x,y,r,0,7);mx.stroke();
    const gr=mx.createRadialGradient(x,y,0,x,y,16);gr.addColorStop(0,sel?"#fff1c9":"#d8fff9");gr.addColorStop(.35,sel?"#e0a93b":"#2fd6c4");gr.addColorStop(1,"rgba(47,214,196,0)");
    mx.fillStyle=gr;mx.beginPath();mx.arc(x,y,16,0,7);mx.fill();
    mx.fillStyle="#2a1d0e";mx.font="15px 'PT Serif',serif";mx.fillText(p.city,x+14,y+5);
  });
}
setInterval(()=>{tPulse=(tPulse+1.2)%60;if(PLACES.length)drawMap();},40);
mc.addEventListener("click",e=>{
  const b=mc.getBoundingClientRect(),px=(e.clientX-b.left)*mc.width/b.width,py=(e.clientY-b.top)*mc.height/b.height;
  const hit=PLACES.filter(p=>p.from<=year).find(p=>{const [x,y]=proj(p.lon,p.lat);return Math.hypot(x-px,y-py)<24;});
  if(hit)selectPlace(hit);
});
function selectPlace(p){
  selected=p;track("place_open",{id:p.id});
  $("info").innerHTML=`<h3>${p.name}</h3><div class="era">${p.era} · ${p.city}</div><p>${p.desc}</p>
  <div class="photo">Үлкен тарихи фото орны<br><small>Wikimedia Commons (CC) суретін қой</small></div>
  <div class="row"><button class="ar" id="aiAsk">Гидтен сұра</button><button class="ghost" id="aiLeg">Аңызды тыңда</button></div>`;
  $("aiAsk").onclick=()=>{ask(`${p.name} туралы айтшы`,p.id)};
  $("aiLeg").onclick=()=>{ask(`${p.name} туралы аңыз айтшы`,p.id)};
}
function yearLabel(y){return y<0?`б.з.д. ${-y} ж.`:`${y} ж.`}
$("year").oninput=e=>{year=+e.target.value;$("yearOut").textContent=yearLabel(year);track("time_travel",{year});};
$("yearOut").textContent=yearLabel(year);

/* ---------- кейіпкерлер + чат ---------- */
function renderPersonas(){
  $("personas").innerHTML=Object.entries(PERSONAS).map(([k,p])=>`<button class="persona ${k===persona?"on":""}" data-k="${k}"><b>${p.name}</b><span>${p.about}</span></button>`).join("");
  document.querySelectorAll(".persona").forEach(b=>b.onclick=()=>switchPersona(b.dataset.k));
}
function switchPersona(k){
  persona=k;$("orb").style.setProperty("--c",PERSONAS[k].color);renderPersonas();track("persona",{k});
  say("g",PERSONAS[k].hello);
}
function renderChips(){
  $("chips").innerHTML=["Алтын адам кім?","Йасауи туралы аңыз","Тамғалы-Тас не?","Отырар неге танымал?"].map(q=>`<button class="ghost">${q}</button>`).join("");
  document.querySelectorAll("#chips button").forEach(b=>b.onclick=()=>ask(b.textContent));
}
function say(who,text){
  const d=document.createElement("div");d.className="m "+who;d.textContent=text;$("log").appendChild(d);$("log").scrollTop=1e9;
  if(who==="g"&&$("voice").checked&&"speechSynthesis" in window){
    const u=new SpeechSynthesisUtterance(text);u.lang="kk-KZ";u.rate=PERSONAS[persona].voiceRate;
    if(!speechSynthesis.getVoices().some(v=>v.lang.startsWith("kk")))u.lang="ru-RU";
    u.onstart=()=>$("orb").classList.add("talk");u.onend=()=>$("orb").classList.remove("talk");speechSynthesis.cancel();speechSynthesis.speak(u);
  }
}
function local(q){
  const l=q.toLowerCase(),p=PLACES.map(p=>({p,s:p.keys.filter(k=>l.includes(k)).length})).sort((a,b)=>b.s-a.s)[0];
  if(!p||!p.s)return "Мен мына орындарды білемін: "+PLACES.slice(0,4).map(x=>x.name).join(", ")+".";
  return PERSONAS[persona].lead+p.p.name+" ("+p.p.era+"). "+(/аңыз|легенд/.test(l)?p.p.legend:p.p.desc);
}
async function ask(q,pid){
  q=q.trim();if(!q)return;say("u",q);$("msg").value="";track("chat",{persona});
  document.getElementById("guide").scrollIntoView({behavior:"smooth"});
  try{
    const r=await fetch(AI_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q,persona,place_id:pid||null})});
    const d=await r.json();say("g",d.answer);
  }catch(e){say("g",local(q));}
}
$("send").onclick=()=>ask($("msg").value);
$("msg").onkeydown=e=>{if(e.key==="Enter")ask($("msg").value)};
renderPersonas();say("g",PERSONAS[persona].hello);
$("mic").onclick = () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    say("g", "Бұл браузер дауыспен сұрақ қоюды қолдамайды.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "kk-KZ";
  recognition.interimResults = false;

  recognition.onstart = () => {
    $("mic").textContent = "Тыңдап тұрмын...";
  };

  recognition.onresult = event => {
    const question = event.results[0][0].transcript;
    $("msg").value = question;
    ask(question);
  };

  recognition.onerror = () => {
    say("g", "Микрофонға рұқсат беріп, қайта көріңіз.");
  };

  recognition.onend = () => {
    $("mic").textContent = "🎙";
  };

  recognition.start();
};

/* ---------- AR ---------- */
$("openAR").onclick=async()=>{
  $("arModal").hidden=false;track("ar_open");
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
    $("cam").srcObject=s;await $("cam").play();$("arMsg").textContent="Камераны үстелге бағыттап, голограмманы көр";
  }catch(e){$("arMsg").textContent="Камера қолжетімсіз — 3D режим көрсетіліп тұр";}
  if(!ar){ar=makeScene($("ar3d"),true);ar.g.scale.setScalar(.55);ar.g.position.set(0,-1,0);ar.cam.position.set(0,3,12);ar.cam.lookAt(0,1.5,0);}
};
$("closeAR").onclick=()=>{$("arModal").hidden=true;const s=$("cam").srcObject;s&&s.getTracks().forEach(t=>t.stop());};

/* ---------- квиз ---------- */
const QS=[
 ["Алтын адам қай жылы зерттелді?",["1969","1889","1992"],0],
 ["Йасауи кесенесін салуға кім бұйрық берді?",["Әмір Темір","Шыңғыс хан","Абылай хан"],0],
 ["Тамғалы-Тас қай дәуірден?",["Қола дәуірі","XIX ғасыр","Темір ғасыры"],0],
 ["Берел қорғандарында не сақталған?",["Жылқы қаңқалары мен әбзелдер","Кітапхана","Қала қабырғасы"],0],
 ["Отырар қай жолдағы қала?",["Ұлы Жібек жолы","Шай жолы","Ұлы Қытай жолы"],0]];
let qi=0,score=0;
function quiz(){
  const box=$("quizBox");
  if(qi>=QS.length){box.innerHTML=`<p class="q">Нәтиже: ${score}/${QS.length}</p><button class="ar" id="again">Қайта өту</button>`;$("again").onclick=()=>{qi=0;score=0;quiz()};track("quiz_done",{score});return;}
  const [q,o,a]=QS[qi],order=o.map((t,i)=>[t,i]).sort(()=>Math.random()-.5);
  box.innerHTML=`<p class="q">${qi+1}/${QS.length}. ${q}</p><div class="opts">${order.map(([t,i])=>`<button data-i="${i}">${t}</button>`).join("")}</div>`;
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>{const ok=+b.dataset.i===a;b.classList.add(ok?"ok":"no");if(ok)score++;qi++;setTimeout(quiz,700);});
}
quiz();
