
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = canvas.width, H = canvas.height;
let keys = {}, sprites = {}, score = 0, lives = 3;
let gameRunning = false, muted = false;
let deferredPrompt = null;
const installBtn = document.getElementById('btnInstall');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.style.display = 'inline-block';
});

installBtn.addEventListener('click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      console.log('User accepted install');
    }
    deferredPrompt = null;
    installBtn.style.display = 'none';
  }
});

// assets
const loadImage = src => new Promise(res => {const i=new Image(); i.onload=()=>res(i); i.src=src;});
async function initAssets(){
  sprites.player = await loadImage('assets/player.png');
  sprites.enemy = await loadImage('assets/enemy.png');
  sprites.bullet = await loadImage('assets/bullet.png');
  sprites.obstacle = await loadImage('assets/obstacle.png');
  sprites.power = await loadImage('assets/power.png');
}
initAssets();

let music = new Audio('assets/bg_music.wav'); music.loop=true;

window.addEventListener('keydown', e=>keys[e.key]=true);
window.addEventListener('keyup', e=>keys[e.key]=false);

class Player {
  constructor(){ this.x=W/2; this.y=H-80; this.w=48; this.h=48; this.speed=4; this.cool=0; this.powered=0; }
  update(){
    if(keys['ArrowLeft']||keys['a']) this.x -= this.speed;
    if(keys['ArrowRight']||keys['d']) this.x += this.speed;
    if(keys[' ']||keys['Space']) this.fire();
    this.x = Math.max(24, Math.min(W-24, this.x));
    if(this.cool>0) this.cool--;
    if(this.powered>0) this.powered--;
  }
  fire(){
    if(this.cool===0){ bullets.push(new Bullet(this.x, this.y-22, -8)); if(this.powered>0) bullets.push(new Bullet(this.x-18,this.y-22,-8)); this.cool = this.powered>0?10:18; }
  }
  draw(){ if(sprites.player) ctx.drawImage(sprites.player, this.x-this.w/2, this.y-this.h/2, this.w, this.h); else {ctx.fillStyle='#4aa'; ctx.fillRect(this.x-24,this.y-24,48,48)} }
}

class Bullet { constructor(x,y,vy){ this.x=x; this.y=y; this.vy=vy; this.w=6; this.h=16; } update(){ this.y+=this.vy } draw(){ if(sprites.bullet) ctx.drawImage(sprites.bullet,this.x-8,this.y-8,16,32); else {ctx.fillStyle='#ff0'; ctx.fillRect(this.x-3,this.y-8,6,16)} } }
class Enemy { constructor(x,y){ this.x=x; this.y=y; this.w=44; this.h=44; this.vy=1+Math.random()*1.8; } update(){ this.y+=this.vy; if(Math.random()<0.01) enemyBullets.push(new Bullet(this.x,this.y+20,4)); } draw(){ if(sprites.enemy) ctx.drawImage(sprites.enemy,this.x-this.w/2,this.y-this.h/2,this.w,this.h); } }
class Obstacle { constructor(x,y){ this.x=x; this.y=y; this.w=64; this.h=64; } draw(){ if(sprites.obstacle) ctx.drawImage(sprites.obstacle,this.x-this.w/2,this.y-this.h/2,this.w,this.h); } }
class Power { constructor(x,y,type){ this.x=x; this.y=y; this.type=type; this.w=28; this.h=28; this.vy=1; } update(){ this.y+=this.vy } draw(){ if(sprites.power) ctx.drawImage(sprites.power,this.x-this.w/2,this.y-this.h/2,this.w,this.h); } }

let player = new Player();
let bullets = [], enemies = [], enemyBullets = [], obstacles = [], powerups = [];
for(let i=0;i<4;i++) obstacles.push(new Obstacle(120+i*150,H/2));
let spawn=0, powerSpawn=0;

function rects(a,b){ return Math.abs(a.x-b.x)*2 < (a.w+b.w) && Math.abs(a.y-b.y)*2 < (a.h+b.h); }

function update(){
  if(!gameRunning) return;
  player.update();
  bullets.forEach(b=>b.update());
  enemyBullets.forEach(b=>b.update());
  enemies.forEach(e=>e.update());
  powerups.forEach(p=>p.update());

  bullets = bullets.filter(b=>{
    let alive=true;
    enemies.forEach((e,ei)=>{ if(rects({x:b.x,y:b.y,w:b.w,h:b.h},{x:e.x,y:e.y,w:e.w,h:e.h})){ enemies.splice(ei,1); score+=10; alive=false; if(Math.random()<0.2) spawnPower(); } });
    obstacles.forEach(o=>{ if(rects({x:b.x,y:b.y,w:b.w,h:b.h},{x:o.x,y:o.y,w:o.w,h:o.h})){ alive=false; } });
    return alive && b.y > -60;
  });

  enemyBullets = enemyBullets.filter(b=>{ if(rects({x:b.x,y:b.y,w:b.w,h:b.h},{x:player.x,y:player.y,w:player.w,h:player.h})){ lives--; return false } return b.y < H+60; });

  enemies = enemies.filter(e=>{ if(rects({x:e.x,y:e.y,w:e.w,h:e.h},{x:player.x,y:player.y,w:player.w,h:player.h})){ lives--; return false } return e.y < H+80; });

  powerups = powerups.filter(p=>{ if(rects({x:p.x,y:p.y,w:p.w,h:p.h},{x:player.x,y:player.y,w:player.w,h:player.h})){ if(p.type==='power') player.powered=360; else if(p.type==='speed'){ player.speed=8; setTimeout(()=>player.speed=4,5000); } return false } return p.y < H+60; });

  spawn++;
  if(spawn>50){ enemies.push(new Enemy(40+Math.random()*(W-80), -40)); spawn=0; }
  powerSpawn++;
  if(powerSpawn>900){ spawnPower(); powerSpawn=0; }

  if(lives<=0){ gameRunning=false; music.pause(); alert('Game Over! Score: '+score); reset(); }

  document.getElementById('score').innerText='Score: '+score;
  document.getElementById('lives').innerText='Lives: '+lives;
}

function draw(){
  ctx.clearRect(0,0,W,H);
  // parallax star bg
  for(let y=0;y<H;y+=36){ ctx.fillStyle='rgba(255,255,255,0.02)'; ctx.fillRect(0,y,W,1); }
  player.draw();
  bullets.forEach(b=>b.draw());
  enemyBullets.forEach(b=>b.draw());
  enemies.forEach(e=>e.draw());
  obstacles.forEach(o=>o.draw());
  powerups.forEach(p=>p.draw());
}

function loop(){ update(); draw(); requestAnimationFrame(loop); }
document.getElementById('btnStart').addEventListener('click', ()=>{ if(!gameRunning){ gameRunning=true; if(!muted) music.play(); loop(); }});
document.getElementById('btnMute').addEventListener('click', ()=>{ muted = !muted; music.muted=muted; document.getElementById('btnMute').innerText = muted? 'Unmute':'Mute'; });

function spawnPower(){ powerups.push(new Power(60+Math.random()*(W-120), -20, Math.random()<0.6?'power':'speed')); }
function reset(){ score=0; lives=3; bullets=[]; enemies=[]; enemyBullets=[]; powerups=[]; player=new Player(); }

