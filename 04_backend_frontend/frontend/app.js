const $ = id => document.getElementById(id);
const PLACES = window.PLACES || [];
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const LOCAL = ["localhost","127.0.0.1"].includes(location.hostname);
const AI_URL = window.AI_URL || (LOCAL ? "http://localhost:8001/chat" : null);

const PERSONAS = {
  jyrau:{name:"Жырау Ата", hex:0xe0a93b, color:"#e0a93b", about:"Дана жырау, домбыра қолында", rate:.85, pitch:.8,
    hello:"Балам, мен — даланың жады. Қай ескерткіштің сырын тыңдағың келеді?", lead:"Балам, тыңда. ", end:" Бұл — даланың жады, балам."},
  batyr:{name:"Батыр Дала", hex:0xe06a5a, color:"#e06a5a", about:"Батыл, қысқа, ерлік туралы", rate:1.05, pitch:.7,
    hello:"Сәлем! Мен ерлік пен шайқас туралы айтамын. Қай жерге барамыз?", lead:"Қысқа айтам. ", end:" Ел қорғаған — ер, ел сақтаған — мәдениет."},
  ana:{name:"Ана Ұлы Дала", hex:0x2fd6c4, color:"#2fd6c4", about:"Жылы, балаларға түсінікті", rate:.95, pitch:1.15,
    hello:"Қарағым, жайғас. Ертегідей етіп айтып берейін. Не білгің келеді?", lead:"Қарағым, тыңда. ", end:" Ұқтың ба, қарағым?"}
};
let persona = store.get("persona","jyrau"); if(!PERSONAS[persona]) persona = "jyrau";
let year = 1800, selected = null, voiceOn = store.get("voice", true), talking = false;

function track(name, d={}){
  const ev = store.get("events", []); ev.push({name, ...d, ts: Date.now()}); store.set("events", ev.slice(-500));
  if(LOCAL){ try{ navigator.sendBeacon("/api/events", new Blob([JSON.stringify({name, ...d})], {type:"application/json"})); }catch(e){} }
}
function toast(t){ const el=$("toast"); el.textContent=t; el.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>el.hidden=true,3200); }

/* ================= ДАУЫС ================= */
let voices = [];
function loadVoices(){
  voices = ("speechSynthesis" in window) ? speechSynthesis.getVoices() : [];
  const kk = voices.some(v=>v.lang.toLowerCase().startsWith("kk"));
  const ru = voices.some(v=>v.lang.toLowerCase().startsWith("ru"));
  $("vinfo").textContent = !("speechSynthesis" in window) ? "Бұл браузер дауыс шығармайды."
    : kk ? "Қазақ дауысы табылды." : ru ? "Қазақ дауысы жоқ: орыс дауысымен оқиды (телефон баптауында қазақ TTS қос)." : "Телефонда дауыс табылмады: мәтін экранда көрінеді.";
}
if("speechSynthesis" in window){ loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function setTalk(on){ talking = on; $("orb").classList.toggle("talk", on); }
function speak(text, onend){
  if(!voiceOn || !("speechSynthesis" in window)){ onend && onend(); return; }
  speechSynthesis.cancel();
  const v = voices.find(v=>v.lang.toLowerCase().startsWith("kk")) || voices.find(v=>v.lang.toLowerCase().startsWith("ru"));
  const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
  parts.forEach((p,i)=>{
    const u = new SpeechSynthesisUtterance(p.trim());
    if(v){ u.voice = v; u.lang = v.lang; } else u.lang = "kk-KZ";
    u.rate = PERSONAS[persona].rate; u.pitch = PERSONAS[persona].pitch;
    if(i === 0) u.onstart = ()=>setTalk(true);
    if(i === parts.length-1){ u.onend = u.onerror = ()=>{ setTalk(false); onend && onend(); }; }
    speechSynthesis.speak(u);
  });
}
function updateVoiceBtn(){ $("vt").textContent = voiceOn ? "Дауыс: қосулы" : "Дауыс: өшірулі"; $("vt").classList.toggle("off", !voiceOn); }
$("vt").onclick = ()=>{ voiceOn = !voiceOn; store.set("voice", voiceOn); if(!voiceOn) speechSynthesis.cancel(); updateVoiceBtn(); };
updateVoiceBtn();

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen(onText){
  if(!SR){ toast("Бұл браузер микрофонды тыңдамайды. Android Chrome қолдан немесе жазып сұра."); return; }
  speechSynthesis && speechSynthesis.cancel();
  const r = new SR(); r.lang = "kk-KZ"; r.interimResults = false;
  $("mic").classList.add("on"); $("mic").textContent = "Тыңдап тұрмын…";
  const done = ()=>{ $("mic").classList.remove("on"); $("mic").textContent = "Басып сұра"; };
  r.onresult = e => onText(e.results[0][0].transcript);
  r.onerror = ()=>{ done(); toast("Дыбыс естілмеді. Қайта көр."); };
  r.onend = done;
  try{ r.start(); }catch(e){ done(); }
}

/* ================= 3D: ғимарат + адам тұлғасы ================= */
const goldLine = new THREE.LineBasicMaterial({color:0xe0a93b, transparent:true, opacity:.9});
function holo(color){
  return new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    uniforms:{t:{value:0}, c:{value:new THREE.Color(color)}},
    vertexShader:"varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float t;uniform vec3 c;varying vec3 n;varying vec3 p;void main(){float f=pow(1.-abs(n.z),2.);float s=.5+.5*sin(p.y*38.-t*3.);float g=step(.96,fract(p.y*.5+t*.15));gl_FragColor=vec4(c*(.22+f*1.1+s*.25+g*1.5),.28+f*.5);}"});
}
function addTo(g, m, geo, x, y, z, rot){
  const me = new THREE.Mesh(geo, m), l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), goldLine);
  [me, l].forEach(o=>{ o.position.set(x,y,z); if(rot) o.rotation.set(...rot); g.add(o); });
}
function building(model){
  const g = new THREE.Group(), m = holo(0x2fd6c4); g.userData.mat = m;
  const A = (geo,x,y,z,rot)=>addTo(g,m,geo,x,y,z,rot);
  if(model === "stone"){
    A(new THREE.BoxGeometry(2.2,3,1.2),0,1.5,0,[0,.2,.08]); A(new THREE.BoxGeometry(1.6,2,1),-2,1,.4,[0,-.3,-.1]); A(new THREE.BoxGeometry(1.3,1.5,.9),1.9,.75,.5,[0,.4,.1]);
    A(new THREE.TorusGeometry(.45,.04,8,24),0,1.9,.65,[0,.2,0]); A(new THREE.CylinderGeometry(.1,.1,.05,12),0,1.9,.68,[Math.PI/2,.2,0]);
  } else if(model === "kurgan"){
    A(new THREE.SphereGeometry(2.8,28,10,0,Math.PI*2,0,Math.PI/2),0,0,0); 
    for(let i=0;i<14;i++){ const a=i/14*6.283; A(new THREE.BoxGeometry(.4,.55,.4),Math.cos(a)*3.3,.27,Math.sin(a)*3.3,[0,a,0]); }
    A(new THREE.TorusGeometry(1.1,.05,8,32),0,2.6,0,[Math.PI/2,0,0]);
  } else {
    A(new THREE.BoxGeometry(6,.5,4.2),0,0,0); A(new THREE.BoxGeometry(5,2.6,3.4),0,1.55,0); A(new THREE.BoxGeometry(1.9,3.4,.7),0,1.95,1.9);
    A(new THREE.CylinderGeometry(1.15,1.25,.9,24),0,3.3,0); A(new THREE.SphereGeometry(1.15,24,12,0,Math.PI*2,0,Math.PI/2),0,3.75,0);
    [-1.9,1.9].forEach(x=>{ A(new THREE.CylinderGeometry(.6,.65,.5,16),x,3.1,0); A(new THREE.SphereGeometry(.6,16,8,0,Math.PI*2,0,Math.PI/2),x,3.35,0); });
  }
  const pts = new Float32Array(500*3);
  for(let i=0;i<500;i++){ const a=Math.random()*6.28, r=3.2+Math.random()*3; pts.set([Math.cos(a)*r, Math.random()*6-1, Math.sin(a)*r], i*3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pts,3));
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({color:0xe0a93b, size:.05, transparent:true, opacity:.7})));
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.7,3.75,64), new THREE.MeshBasicMaterial({color:0x2fd6c4, side:THREE.DoubleSide}));
  ring.rotation.x = -Math.PI/2; ring.position.y = -.3; g.add(ring);
  return g;
}
function figure(k){   // адам тұлғалы голограмма кейіпкер
  const g = new THREE.Group(), m = holo(PERSONAS[k].hex); g.userData.mat = m;
  const A = (geo,x,y,z,rot)=>addTo(g,m,geo,x,y,z,rot);
  A(new THREE.ConeGeometry(.55,1.7,16),0,.85,0);                 // шапан
  A(new THREE.SphereGeometry(.25,16,12),0,1.95,0);               // бас
  A(new THREE.CylinderGeometry(.07,.07,.85,8),-.52,1.2,.1,[0,0,.5]);
  A(new THREE.CylinderGeometry(.07,.07,.85,8),.52,1.2,.1,[0,0,-.5]);
  if(k === "jyrau"){
    A(new THREE.ConeGeometry(.24,.38,12),0,2.3,0); A(new THREE.CylinderGeometry(.27,.27,.06,16),0,2.14,0);   // тымақ
    A(new THREE.SphereGeometry(.28,12,10),.25,1.15,.45); A(new THREE.CylinderGeometry(.025,.025,1.1,6),.45,1.55,.45,[0,0,-.5]); // домбыра
  } else if(k === "batyr"){
    A(new THREE.SphereGeometry(.28,14,10,0,Math.PI*2,0,Math.PI/2),0,2.0,0); A(new THREE.ConeGeometry(.05,.3,8),0,2.38,0); // дулыға
    A(new THREE.BoxGeometry(.06,1.3,.03),.6,1.3,.35,[0,0,-.15]); A(new THREE.CylinderGeometry(.45,.45,.05,16),-.55,1.15,.3,[Math.PI/2,0,0]); // қылыш, қалқан
  } else {
    A(new THREE.ConeGeometry(.2,.75,12),0,2.5,0); A(new THREE.TorusGeometry(.22,.04,8,16),0,1.78,0,[Math.PI/2,0,0]); // сәукеле
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(.05,8,8), new THREE.MeshBasicMaterial({color:0xffffff}));
  mouth.position.set(0,1.88,.24); g.add(mouth); g.userData.mouth = mouth;
  return g;
}
function makeScene(canvas, layout){
  const r = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45,1,.1,100), root = new THREE.Group(); scene.add(root);
  const S = {building:null, fig:null, mx:0};
  S.setBuilding = model => { if(S.building) root.remove(S.building); S.building = model ? building(model) : null; if(S.building) root.add(S.building); };
  S.setFigure = k => { if(S.fig) root.remove(S.fig); S.fig = k ? figure(k) : null; if(S.fig){ S.fig.position.set(-2,0,3); root.add(S.fig); } };
  S.size = ()=>{
    const w = canvas.clientWidth||innerWidth, h = canvas.clientHeight||innerHeight, wide = w > h;
    r.setSize(w,h,false); cam.aspect = w/h;
    if(layout === "scan"){ cam.position.set(0,2.6,10.5); cam.lookAt(0,1.4,0); root.scale.setScalar(wide?.8:.62); root.position.set(wide?2:.4, wide?-1:-.9, 0); }
    else { cam.position.set(0,4,wide?12:15); cam.lookAt(0,1.8,0); root.position.set(wide?3.5:0, wide?0:1.6, 0); }
    cam.updateProjectionMatrix();
  };
  S.size(); addEventListener("resize", S.size);
  if(layout !== "scan") addEventListener("pointermove", e=>S.mx = e.clientX/innerWidth-.5);
  S.tick = t => {
    if(S.building){ S.building.rotation.y = t*.15 + S.mx*.8; S.building.userData.mat.uniforms.t.value = t; }
    if(S.fig){
      S.fig.userData.mat.uniforms.t.value = t;
      S.fig.position.y = talking ? Math.sin(t*6)*.05 : 0;
      S.fig.userData.mouth.scale.setScalar(talking ? 1+Math.abs(Math.sin(t*14))*1.6 : 1);
      S.fig.rotation.y = Math.sin(t*.6)*.25;
    }
    r.render(scene, cam);
  };
  return S;
}
const hero = makeScene($("hero3d")); hero.setBuilding("mausoleum");
let scanScene = null;
(function loop(ms){ const t = ms/1000; hero.tick(t); if(scanScene && !$("scan").hidden) scanScene.tick(t); requestAnimationFrame(loop); })(0);

/* ================= КАРТА ================= */
const KZ=[[50,51.5],[54,51],[61,50.7],[61,54],[65,55],[69,55.3],[73,54],[76,54],[79,52.5],[83,51],[87,49.2],[85,47.2],[83,47],[80.5,45],[80.2,42.8],[77,43],[73.5,42.5],[70.5,42.3],[69.4,41.4],[66,42.5],[62,43.5],[58,45.5],[55,44.9],[56,41.3],[52.8,42],[52.5,44],[51.2,44.6],[53,47],[49,46.3],[47,47],[47,49.3],[49.5,50.5]];
const mc = $("mapc"), mx = mc.getContext("2d");
const proj = (lon,lat)=>[(lon-46)/(88-46)*mc.width*.94+30, (55.8-lat)/(55.8-40.8)*mc.height*.9+25];
let parch = null, tPulse = 0;
function parchment(){
  const c = document.createElement("canvas"); c.width = mc.width; c.height = mc.height; const x = c.getContext("2d");
  const g = x.createRadialGradient(500,270,80,500,270,620); g.addColorStop(0,"#ecdcb4"); g.addColorStop(1,"#b99a62"); x.fillStyle = g; x.fillRect(0,0,c.width,c.height);
  for(let i=0;i<9000;i++){ x.fillStyle = `rgba(80,50,10,${Math.random()*.07})`; x.fillRect(Math.random()*c.width, Math.random()*c.height, 2, 2); }
  return c;
}
function drawMap(){
  if(!parch) parch = parchment(); mx.drawImage(parch,0,0);
  mx.strokeStyle = "rgba(42,29,14,.15)"; mx.lineWidth = 1;
  for(let lon=48;lon<=88;lon+=8){ const [a,b]=proj(lon,55.8), [,d]=proj(lon,40.8); mx.beginPath(); mx.moveTo(a,b); mx.lineTo(a,d); mx.stroke(); }
  mx.beginPath(); KZ.forEach(([lo,la],i)=>{ const [x,y]=proj(lo,la); i ? mx.lineTo(x,y) : mx.moveTo(x,y); }); mx.closePath();
  mx.fillStyle = "rgba(120,80,20,.12)"; mx.fill(); mx.setLineDash([8,6]); mx.strokeStyle = "#6b4a1c"; mx.lineWidth = 2; mx.stroke(); mx.setLineDash([]);
  mx.fillStyle = "#2a1d0e"; mx.font = "italic 22px 'Noto Serif Display',serif"; mx.fillText("Ұлы Дала",430,300);
  PLACES.forEach(p=>{
    const on = p.from <= year, [x,y] = proj(p.lon,p.lat), sel = selected && selected.id === p.id;
    if(!on){ mx.fillStyle = "rgba(42,29,14,.25)"; mx.beginPath(); mx.arc(x,y,3,0,7); mx.fill(); return; }
    const r = 10 + ((tPulse+x)%60)/60*18;
    mx.strokeStyle = sel ? "rgba(224,169,59,.6)" : "rgba(47,214,196,.5)"; mx.lineWidth = 2; mx.beginPath(); mx.arc(x,y,r,0,7); mx.stroke();
    const gr = mx.createRadialGradient(x,y,0,x,y,16); gr.addColorStop(0, sel?"#fff1c9":"#d8fff9"); gr.addColorStop(.35, sel?"#e0a93b":"#2fd6c4"); gr.addColorStop(1,"rgba(47,214,196,0)");
    mx.fillStyle = gr; mx.beginPath(); mx.arc(x,y,16,0,7); mx.fill();
    mx.fillStyle = "#2a1d0e"; mx.font = "15px 'PT Serif',serif"; mx.fillText(p.city, x+14, y+5);
  });
}
setInterval(()=>{ tPulse = (tPulse+1.2)%60; drawMap(); }, 40);
mc.addEventListener("click", e=>{
  const b = mc.getBoundingClientRect(), px = (e.clientX-b.left)*mc.width/b.width, py = (e.clientY-b.top)*mc.height/b.height;
  const hit = PLACES.filter(p=>p.from<=year).find(p=>{ const [x,y]=proj(p.lon,p.lat); return Math.hypot(x-px,y-py) < 34; });
  if(hit) selectPlace(hit);
});
function selectPlace(p){
  selected = p; track("place_open",{id:p.id});
  $("info").innerHTML = `<h3>${p.name}</h3><div class="era">${p.era} · ${p.city}</div><p>${p.desc}</p>
  <div class="photo">Үлкен тарихи фото орны<br><small>Wikimedia Commons (CC) суретін қой</small></div>
  <div class="row"><button class="ar" id="aiAsk">Гидтен сұра</button><button class="ghost" id="aiLeg">Аңызды тыңда</button></div>`;
  $("aiAsk").onclick = ()=>{ goGuide(); ask(`${p.name} туралы айтшы`, p.id); };
  $("aiLeg").onclick = ()=>{ goGuide(); ask(`${p.name} туралы аңыз айтшы`, p.id); };
}
const yl = y => y<0 ? `б.з.д. ${-y} ж.` : `${y} ж.`;
$("year").oninput = e=>{ year = +e.target.value; $("yearOut").textContent = yl(year); track("time_travel",{year}); };
$("yearOut").textContent = yl(year);
function goGuide(){ $("guide").scrollIntoView({behavior:"smooth"}); }

/* ================= ЧАТ ================= */
function renderPersonas(){
  $("personas").innerHTML = Object.entries(PERSONAS).map(([k,p])=>`<button class="persona ${k===persona?"on":""}" data-k="${k}"><b>${p.name}</b><span>${p.about}</span></button>`).join("");
  document.querySelectorAll(".persona").forEach(b=>b.onclick=()=>switchPersona(b.dataset.k, true));
}
function switchPersona(k, talk){
  persona = k; store.set("persona",k); $("orb").style.setProperty("--c", PERSONAS[k].color); renderPersonas(); track("persona",{k});
  if(scanScene && !$("scan").hidden){ scanScene.setFigure(k); if(selected) narrate(selected); }
  else if(talk){ say("g", PERSONAS[k].hello); speak(PERSONAS[k].hello); }
}
function say(who, text){ const d = document.createElement("div"); d.className = "m "+who; d.textContent = text; $("log").appendChild(d); $("log").scrollTop = 1e9; }
function renderChips(){
  $("chips").innerHTML = ["Алтын адам кім?","Йасауи туралы аңыз","Тамғалы-Тас не?","Отырар неге танымал?"].map(q=>`<button class="ghost">${q}</button>`).join("");
  document.querySelectorAll("#chips button").forEach(b=>b.onclick=()=>ask(b.textContent));
}
function findPlace(q, pid){
  if(pid) return PLACES.find(p=>p.id===pid);
  const l = q.toLowerCase(); let best = null, sc = 0;
  PLACES.forEach(p=>{ const s = p.keys.filter(k=>l.includes(k)).length; if(s > sc){ best = p; sc = s; } });
  return best || selected;
}
function local(q, pid){
  const l = q.toLowerCase(), P = PERSONAS[persona];
  if(/сәлем|салем|привет/.test(l)) return P.hello;
  if(/кімсің|кимсин|кто ты/.test(l)) return `Мен — ${P.name}. ${P.about}.`;
  const p = findPlace(q, pid);
  if(!p) return "Мен мына орындарды білемін: " + PLACES.slice(0,4).map(x=>x.name).join(", ") + ". Қайсысын айтайын?";
  if(/аңыз|легенд|ертегі/.test(l)) return P.lead + p.legend;
  if(/қашан|жыл|ғасыр|дәуір/.test(l)) return P.lead + `${p.name} — ${p.era}.`;
  return P.lead + `${p.name}. ${p.desc}`;
}
async function ask(q, pid){
  q = q.trim(); if(!q) return; say("u", q); $("msg").value = ""; track("chat",{persona});
  let a = null;
  if(AI_URL){ try{ const r = await fetch(AI_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q,persona,place_id:pid||(selected&&selected.id)||null})}); a = (await r.json()).answer; }catch(e){} }
  if(!a) a = local(q, pid || (selected && !$("scan").hidden ? selected.id : null));
  say("g", a); if(!$("scan").hidden) $("sAns").textContent = a;
  speak(a); return a;
}
$("send").onclick = ()=>ask($("msg").value);
$("msg").onkeydown = e=>{ if(e.key === "Enter") ask($("msg").value); };
$("mic").onclick = ()=>listen(t=>ask(t));
$("talkNow").onclick = ()=>{ goGuide(); setTimeout(()=>listen(t=>ask(t)), 700); };
renderPersonas(); renderChips(); $("orb").style.setProperty("--c", PERSONAS[persona].color); say("g", PERSONAS[persona].hello);

/* ================= СКАНЕР + КЕЙІПКЕР ================= */
let stream = null, qrTimer = null;
const story = p => PERSONAS[persona].lead + `${p.name}. ${p.era}. ${p.desc} ${p.legend}` + PERSONAS[persona].end;
function narrate(p){ $("sAns").textContent = story(p); speak(story(p)); }
const setStatus = t => $("sStatus").textContent = t;
function renderScanChips(){
  $("sChips").innerHTML = PLACES.map(p=>`<button data-id="${p.id}">${p.city}</button>`).join("");
  document.querySelectorAll("#sChips button").forEach(b=>b.onclick=()=>reveal(PLACES.find(p=>p.id===b.dataset.id), "pick"));
}
async function openScan(){
  $("scan").hidden = false; track("scan_open");
  if(!scanScene) scanScene = makeScene($("scan3d"), "scan");
  scanScene.size(); renderScanChips(); setStatus("Камераны ашып жатыр…");
  try{
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}, audio:false});
    $("cam").srcObject = stream; await $("cam").play();
    setStatus("Ескерткішті рамкаға ал, QR көрсет немесе төменнен таңда"); startQR();
  }catch(e){ setStatus("Камера жоқ (рұқсат бер, https керек). Төменнен орынды таңда."); }
}
function startQR(){
  if(!("BarcodeDetector" in window)) return;
  const det = new BarcodeDetector({formats:["qr_code"]});
  qrTimer = setInterval(async()=>{ try{
    const c = await det.detect($("cam")); const m = c[0] && /^mura:(\w+)/.exec(c[0].rawValue);
    const p = m && PLACES.find(x=>x.id === m[1]); if(p) reveal(p, "qr");
  }catch(e){} }, 600);
}
const km = (a,b,c,d)=>{ const R=6371,t=x=>x*Math.PI/180,h=Math.sin(t(c-a)/2)**2+Math.cos(t(a))*Math.cos(t(c))*Math.sin(t(d-b)/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
function gps(){
  setStatus("Орын анықталып жатыр…"); $("hud").classList.add("busy");
  if(!navigator.geolocation){ setStatus("GPS жоқ. Төменнен орынды таңда."); return; }
  navigator.geolocation.getCurrentPosition(pos=>{
    const {latitude:la, longitude:lo} = pos.coords;
    const best = PLACES.map(p=>({p, d:km(la,lo,p.lat,p.lon)})).sort((a,b)=>a.d-b.d)[0];
    if(best.d <= 60) reveal(best.p, "gps");
    else setStatus(`Маңайда орын жоқ. Ең жақыны: ${best.p.city}, ${Math.round(best.d)} км. Төменнен таңда.`);
  }, ()=>setStatus("Орынға рұқсат берілмеді. Төменнен таңда."), {timeout:8000});
}
function reveal(p, how){
  if(!p) return; clearInterval(qrTimer); selected = p;
  scanScene.setBuilding(p.model); scanScene.setFigure(persona); $("hud").classList.add("done");
  $("sCard").hidden = false; $("sCard").innerHTML = `<b>${p.name}</b><small>${p.era} · ${p.city}</small>`; $("sBtns").hidden = false;
  setStatus("Кейіпкер сөйлеп тұр"); stamp(p.id); narrate(p); track("scan_reveal",{id:p.id,how});
}
function closeScan(){
  $("scan").hidden = true; clearInterval(qrTimer); speechSynthesis && speechSynthesis.cancel(); setTalk(false);
  stream && stream.getTracks().forEach(t=>t.stop()); stream = null; $("hud").classList.remove("done");
  $("sBtns").hidden = true; $("sCard").hidden = true; $("sAns").textContent = "";
  if(scanScene){ scanScene.setBuilding(null); scanScene.setFigure(null); }
}
$("openScan").onclick = $("tabScan").onclick = openScan;
$("sClose").onclick = closeScan;
$("doScan").onclick = ()=> selected && !$("sBtns").hidden ? narrate(selected) : gps();
$("sReplay").onclick = ()=> selected && narrate(selected);
$("sSwap").onclick = ()=>{ const ks = Object.keys(PERSONAS); switchPersona(ks[(ks.indexOf(persona)+1)%ks.length]); };
$("sAsk").onclick = ()=>listen(t=>ask(t, selected && selected.id));

/* ================= ТӨЛҚҰЖАТ + БҮГІНГІ АҢЫЗ ================= */
function stamp(id){
  const s = store.get("stamps", []); if(s.includes(id)) return;
  s.push(id); store.set("stamps", s); renderPassport(); toast("Мөр алынды: " + PLACES.find(p=>p.id===id).name);
  if(s.length === PLACES.length) setTimeout(()=>toast("Сен — Даланың сақшысысың!"), 3400);
}
function renderPassport(){
  const s = store.get("stamps", []);
  $("pp").innerHTML = PLACES.map(p=>`<div class="stamp ${s.includes(p.id)?"on":""}"><i></i><span>${p.city}</span></div>`).join("");
  $("ppN").textContent = `${s.length}/${PLACES.length}`;
}
renderPassport();
const daily = PLACES[Math.floor(Date.now()/864e5) % PLACES.length];
$("dTxt").textContent = `${daily.name}. ${daily.legend}`;
$("dPlay").onclick = ()=>{ speak(PERSONAS[persona].lead + daily.legend + PERSONAS[persona].end); track("daily_play"); };
$("dShare").onclick = async()=>{
  const text = `Бүгінгі аңыз: ${daily.name}. ${daily.legend}`;
  try{ if(navigator.share) await navigator.share({title:"MURA AI", text, url:location.href}); else { await navigator.clipboard.writeText(text+" "+location.href); toast("Көшірілді"); } }catch(e){}
};

/* ================= КВИЗ ================= */
const QS = [["Алтын адам қай жылы зерттелді?",["1969","1889","1992"],0],["Йасауи кесенесін салуға кім бұйрық берді?",["Әмір Темір","Шыңғыс хан","Абылай хан"],0],["Тамғалы-Тас қай дәуірден?",["Қола дәуірі","XIX ғасыр","Темір ғасыры"],0],["Берел қорғандарында не сақталған?",["Жылқы қаңқалары мен әбзелдер","Кітапхана","Қала қабырғасы"],0],["Отырар қай жолдағы қала?",["Ұлы Жібек жолы","Шай жолы","Ұлы Қытай жолы"],0]];
let qi = 0, score = 0;
function quiz(){
  const box = $("quizBox");
  if(qi >= QS.length){ box.innerHTML = `<p class="q">Нәтиже: ${score}/${QS.length}</p><button class="ar" id="again">Қайта өту</button>`; $("again").onclick = ()=>{ qi=0; score=0; quiz(); }; track("quiz_done",{score}); return; }
  const [q,o,a] = QS[qi], order = o.map((t,i)=>[t,i]).sort(()=>Math.random()-.5);
  box.innerHTML = `<p class="q">${qi+1}/${QS.length}. ${q}</p><div class="opts">${order.map(([t,i])=>`<button data-i="${i}">${t}</button>`).join("")}</div>`;
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>{ const ok = +b.dataset.i === a; b.classList.add(ok?"ok":"no"); if(ok) score++; qi++; setTimeout(quiz,700); });
}$("mic").onclick = () => {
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
quiz();
if("serviceWorker" in navigator && (location.protocol === "https:" || LOCAL)) navigator.serviceWorker.register("sw.js").catch(()=>{});
