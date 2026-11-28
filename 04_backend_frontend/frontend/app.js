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

