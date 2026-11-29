const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const speedEl = document.getElementById("speed");
const wantedEl = document.getElementById("wanted");
const messageEl = document.getElementById("message");

let W=0,H=0,dpr=1;
function resize(){
  dpr=Math.min(devicePixelRatio||1,2);
  W=canvas.clientWidth; H=canvas.clientHeight;
  canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
addEventListener("resize",resize); resize();

const keys=new Set();
addEventListener("keydown",e=>{
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
});
addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll("[data-key]").forEach(btn=>{
  const k=btn.dataset.key.toLowerCase();
  const down=e=>{e.preventDefault();keys.add(k)};
  const up=e=>{e.preventDefault();keys.delete(k)};
  btn.addEventListener("pointerdown",down);
  btn.addEventListener("pointerup",up);
  btn.addEventListener("pointerleave",up);
  btn.addEventListener("pointercancel",up);
});

const world={roadW:260, block:420, lane:0};
const player={x:0,y:0,a:-Math.PI/2,v:0};
let cops=[],buildings=[],trees=[],wanted=0,elapsed=0,last=0,gameOver=false;

function rand(min,max){return min+Math.random()*(max-min)}
function reset(){
  player.x=0;player.y=0;player.a=-Math.PI/2;player.v=0;
  cops=[];wanted=0;elapsed=0;gameOver=false;
  for(let i=0;i<4;i++) cops.push({x:rand(-500,500),y:rand(550,1100),a:-Math.PI/2,v:rand(1.2,2),phase:rand(0,6)});
  messageEl.textContent="Fuja das viaturas! Use WASD / setas ou os controles.";
}
document.getElementById("restart").onclick=reset;
reset();

function roundedRect(x,y,w,h,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function drawCar(x,y,a,type="player",phase=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  // shadow and tires
  roundedRect(-17,-30,38,64,8,"#0007");
  ctx.fillStyle="#101114";
  for(const yy of [-20,18]) for(const xx of [-18,15]) ctx.fillRect(xx,yy,6,12);
  if(type==="cop"){
    roundedRect(-14,-27,28,54,7,"#f1f3f5");
    ctx.fillStyle="#152a45";ctx.fillRect(-13,-7,26,16);
    ctx.fillStyle="#111";ctx.fillRect(-10,-20,20,10);
    ctx.fillStyle="#b8d5e8";ctx.fillRect(-9,12,18,8);
    ctx.fillStyle=(Math.sin(elapsed*12+phase)>0)?"#f33":"#38f";
    ctx.fillRect(-11,-3,10,5);ctx.fillStyle=(Math.sin(elapsed*12+phase)>0)?"#38f":"#f33";
    ctx.fillRect(1,-3,10,5);
  }else{
    // BMW M3 E46, fictional tricolor livery
    roundedRect(-15,-29,30,58,7,"#0878d1");
    // white racing stripes and black center accents
    ctx.fillStyle="#f6f7f8";ctx.fillRect(-10,-27,4,54);ctx.fillRect(6,-27,4,54);
    ctx.fillStyle="#111820";ctx.fillRect(-4,-27,8,54);
    // windows
    roundedRect(-11,-17,22,15,4,"#182d3d");
    roundedRect(-11,5,22,13,4,"#182d3d");
    // headlights
    ctx.fillStyle="#fff4bd";ctx.fillRect(-12,-27,7,3);ctx.fillRect(5,-27,7,3);
    // Grêmio-inspired crest badge on hood: shield silhouette with stripes
    ctx.fillStyle="#fff";ctx.beginPath();ctx.moveTo(-8,-22);ctx.lineTo(8,-22);ctx.lineTo(7,-12);ctx.quadraticCurveTo(0,-5,-7,-12);ctx.closePath();ctx.fill();
    ctx.fillStyle="#0878d1";ctx.fillRect(-6,-20,12,3);
    ctx.fillStyle="#111";ctx.fillRect(-6,-16,12,3);
    ctx.fillStyle="#0878d1";ctx.fillRect(-5,-12,10,2);
    ctx.strokeStyle="#fff";ctx.lineWidth=1;ctx.stroke();
    // rear lights
    ctx.fillStyle="#f34";ctx.fillRect(-12,25,7,3);ctx.fillRect(5,25,7,3);
  }
  ctx.restore();
}

function drawWorld(camX,camY){
  ctx.fillStyle="#314b38";ctx.fillRect(0,0,W,H);
  const road=world.roadW, block=world.block;
  const left=Math.floor((camX-W/2)/block)-2, right=Math.ceil((camX+W/2)/block)+2;
  const top=Math.floor((camY-H/2)/block)-2, bottom=Math.ceil((camY+H/2)/block)+2;
  // grid roads
  ctx.fillStyle="#343a40";
  for(let i=left;i<=right;i++){let sx=i*block-camX+W/2;ctx.fillRect(sx-road/2,0,road,H)}
  for(let j=top;j<=bottom;j++){let sy=j*block-camY+H/2;ctx.fillRect(0,sy-road/2,W,road)}
  // road markings
  ctx.strokeStyle="#e8d99a";ctx.lineWidth=2;ctx.setLineDash([18,18]);
  for(let i=left;i<=right;i++){let sx=i*block-camX+W/2;ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx,H);ctx.stroke()}
  for(let j=top;j<=bottom;j++){let sy=j*block-camY+H/2;ctx.beginPath();ctx.moveTo(0,sy);ctx.lineTo(W,sy);ctx.stroke()}
  ctx.setLineDash([]);
  // buildings and parks, deterministic by grid
  for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
    const sx=i*block-camX+W/2, sy=j*block-camY+H/2;
    const seed=Math.abs((i*73856093)^(j*19349663))%100;
    if(seed<17){
      ctx.fillStyle="#47794c";ctx.fillRect(sx-road/2+12,sy-road/2+12,block-road-24,block-road-24);
      for(let n=0;n<5;n++){ctx.fillStyle="#245d37";ctx.beginPath();ctx.arc(sx+rand(-50,50),sy+rand(-50,50),12,0,Math.PI*2);ctx.fill()}
    }else{
      ctx.fillStyle="#202a30";ctx.fillRect(sx-road/2+12,sy-road/2+12,block-road-24,block-road-24);
      ctx.fillStyle=["#64717a","#7b6b60","#586c75"][seed%3];
      ctx.fillRect(sx-road/2+20,sy-road/2+20,block-road-40,block-road-40);
      ctx.fillStyle="#a9b6b8";
      for(let wx=sx-road/2+34;wx<sx+road/2-35;wx+=32)
        for(let wy=sy-road/2+34;wy<sy+road/2-35;wy+=32)ctx.fillRect(wx,wy,10,9);
    }
  }
}

function update(dt){
  if(gameOver)return;
  elapsed+=dt;
  const up=keys.has("arrowup")||keys.has("w");
  const down=keys.has("arrowdown")||keys.has("s");
  const left=keys.has("arrowleft")||keys.has("a");
  const right=keys.has("arrowright")||keys.has("d");
  if(up)player.v+=0.12*dt*60;
  if(down)player.v-=0.16*dt*60;
  player.v*=Math.pow(0.985,dt*60);
  player.v=Math.max(-3.5,Math.min(8,player.v));
  const steer=(left?-1:0)+(right?1:0);
  player.a+=steer*0.045*(Math.max(.35,Math.abs(player.v)/4))*dt*60*(player.v<0?-1:1);
  player.x+=Math.cos(player.a)*player.v*dt*60;
  player.y+=Math.sin(player.a)*player.v*dt*60;

  // police AI: approach the player's current position
  for(const c of cops){
    const target=Math.atan2(player.y-c.y,player.x-c.x);
    let diff=Math.atan2(Math.sin(target-c.a),Math.cos(target-c.a));
    c.a+=Math.max(-0.035*dt*60,Math.min(0.035*dt*60,diff));
    c.v=Math.min(4.2,c.v+0.012*dt*60);
    c.x+=Math.cos(c.a)*c.v*dt*60;
    c.y+=Math.sin(c.a)*c.v*dt*60;
    const d=Math.hypot(player.x-c.x,player.y-c.y);
    if(d<43){player.v*=0.97;wanted=Math.min(5,wanted+0.01)}
  }
  wanted=Math.min(5,Math.floor(elapsed/18));
  if(cops.length<Math.min(7,2+wanted) && elapsed>8) cops.push({x:player.x+rand(-500,500),y:player.y+rand(-500,500),a:rand(0,Math.PI*2),v:1.8,phase:rand(0,6)});
  speedEl.textContent=Math.round(Math.abs(player.v)*18);
  wantedEl.textContent=wanted;
}

function render(){
  const camX=player.x,camY=player.y;
  drawWorld(camX,camY);
  for(const c of cops)drawCar(c.x-camX+W/2,c.y-camY+H/2,c.a,"cop",c.phase);
  drawCar(W/2,H/2,player.a);
  // subtle vignette
  const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.72);
  g.addColorStop(0,"#0000");g.addColorStop(1,"#0004");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
}
function loop(t){
  const dt=Math.min(.04,(t-last)/1000||0);last=t;
  update(dt);render();requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
